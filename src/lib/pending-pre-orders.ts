import { PreOrder } from "@/payload-types"

type PreOrderLike = Pick<PreOrder, "email" | "date" | "status">

const normalizeEmail = (email: string) => email.trim().toLowerCase()

/**
 * A pending pre-order is considered "unprocessed" when no processed pre-order
 * with the same email (case-insensitive) was placed after it.
 */
export const findUnprocessedPreOrders = <T extends PreOrderLike>(preOrders: T[]): T[] => {
  const latestProcessedByEmail = new Map<string, number>()

  for (const preOrder of preOrders) {
    if (preOrder.status !== "processed") continue

    const email = normalizeEmail(preOrder.email)
    const time = new Date(preOrder.date).getTime()
    const latest = latestProcessedByEmail.get(email)

    if (latest == null || time > latest) {
      latestProcessedByEmail.set(email, time)
    }
  }

  return preOrders.filter((preOrder) => {
    if (preOrder.status === "processed") return false

    const latestProcessed = latestProcessedByEmail.get(normalizeEmail(preOrder.email))

    return latestProcessed == null || latestProcessed < new Date(preOrder.date).getTime()
  })
}
