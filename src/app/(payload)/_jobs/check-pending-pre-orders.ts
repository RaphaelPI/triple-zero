import { env } from "@/env"
import { logger } from "@/lib/logger"
import { sendEmail } from "@/lib/mailjet.server"
import { findUnprocessedPreOrders } from "@/lib/pending-pre-orders"
import { PreOrder } from "@/payload-types"
import { format, subHours } from "date-fns"
import { TaskConfig } from "payload"

export const CHECK_PENDING_PRE_ORDERS_QUEUE = "daily"

/** Pre-orders get this much time to be processed before being reported. */
const GRACE_PERIOD_HOURS = 24
/** The job runs daily, so each pre-order is reported exactly once. */
const WINDOW_HOURS = 24

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")

const renderEmail = (preOrders: PreOrder[]) => {
  const rows = preOrders
    .map(
      (preOrder) => `
        <tr>
          <td style="padding:6px 12px;border-bottom:1px solid #eee">${format(new Date(preOrder.date), "dd/MM/yyyy HH:mm")}</td>
          <td style="padding:6px 12px;border-bottom:1px solid #eee">${escapeHtml(preOrder.customer)}</td>
          <td style="padding:6px 12px;border-bottom:1px solid #eee">${escapeHtml(preOrder.email)}</td>
          <td style="padding:6px 12px;border-bottom:1px solid #eee;text-align:right">${preOrder.amount} €</td>
          <td style="padding:6px 12px;border-bottom:1px solid #eee"><a href="${env.NEXT_PUBLIC_URL}/admin/collections/pre-order/${preOrder.id}">Voir</a></td>
        </tr>`,
    )
    .join("")

  return `
    <p>${preOrders.length} pré-commande(s) n'ont pas été suivies d'une pré-commande traitée :</p>
    <table style="border-collapse:collapse;font-family:sans-serif;font-size:14px">
      <thead>
        <tr>
          <th style="padding:6px 12px;text-align:left">Date</th>
          <th style="padding:6px 12px;text-align:left">Client</th>
          <th style="padding:6px 12px;text-align:left">Email</th>
          <th style="padding:6px 12px;text-align:right">Montant</th>
          <th></th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`
}

export const checkPendingPreOrders: TaskConfig<"checkPendingPreOrders"> = {
  slug: "checkPendingPreOrders",
  label: "Vérification des pré-commandes non traitées",
  // Server timezone (UTC): 07:00 UTC = 08:00/09:00 in Paris.
  schedule: [{ cron: "0 7 * * *", queue: CHECK_PENDING_PRE_ORDERS_QUEUE }],
  retries: 2,
  outputSchema: [{ name: "count", type: "number", required: true }],
  handler: async ({ req }) => {
    const now = new Date()
    const windowEnd = subHours(now, GRACE_PERIOD_HOURS)
    const windowStart = subHours(windowEnd, WINDOW_HOURS)

    // Fetch everything since the window start: a pre-order placed in the window
    // may have been followed by a processed one at any time until now.
    const { docs } = await req.payload.find({
      collection: "pre-order",
      where: { date: { greater_than_equal: windowStart.toISOString() } },
      pagination: false,
      depth: 0,
      req,
    })

    const unprocessed = findUnprocessedPreOrders(docs)
      .filter((preOrder) => new Date(preOrder.date) < windowEnd)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    logger.log(`[checkPendingPreOrders] ${unprocessed.length} unprocessed pre-order(s)`)

    if (unprocessed.length > 0) {
      const sent = await sendEmail({
        to: [{ Email: env.NEXT_PUBLIC_EMAIL, Name: "Triple Zero" }],
        subject: `${unprocessed.length} pré-commande(s) non traitée(s)`,
        html: renderEmail(unprocessed),
      })

      if (!sent) {
        throw new Error("Failed to send unprocessed pre-orders email")
      }
    }

    return { output: { count: unprocessed.length } }
  },
}
