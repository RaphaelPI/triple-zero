import { findUnprocessedPreOrders } from "@/lib/pending-pre-orders"
import { describe, expect, it } from "vitest"

const preOrder = (email: string, date: string, status: "processed" | "pending") => ({
  email,
  date,
  status,
})

describe("findUnprocessedPreOrders", () => {
  it("returns only pending pre-orders not followed by a processed one for the same email", () => {
    const preOrders = [
      preOrder("soda.preiss@wanadoo.fr", "2026-12-16T10:14:00Z", "processed"),
      preOrder("laura.la@orange.fr", "2026-12-15T22:50:00Z", "pending"),
      preOrder("BOUSSUGE.YOHAN@GMAIL.COM", "2026-12-14T20:40:00Z", "processed"),
      preOrder("bernard.angelin@gmail.com", "2026-12-14T12:52:00Z", "processed"),
      preOrder("bernard.angelin@gmail.com", "2026-12-14T12:48:00Z", "pending"),
      preOrder("sabine.schiex@gmail.com", "2026-12-13T11:49:00Z", "processed"),
      preOrder("sabine.schiex@gmail.com", "2026-12-13T11:48:00Z", "pending"),
    ]

    expect(findUnprocessedPreOrders(preOrders)).toEqual([
      preOrder("laura.la@orange.fr", "2026-12-15T22:50:00Z", "pending"),
    ])
  })

  it("matches emails case-insensitively", () => {
    const preOrders = [
      preOrder("John@Example.com ", "2026-12-14T10:00:00Z", "pending"),
      preOrder("john@example.com", "2026-12-14T11:00:00Z", "processed"),
    ]

    expect(findUnprocessedPreOrders(preOrders)).toEqual([])
  })

  it("keeps a pending pre-order when the processed one is older", () => {
    const preOrders = [
      preOrder("a@b.fr", "2026-12-10T10:00:00Z", "processed"),
      preOrder("a@b.fr", "2026-12-14T10:00:00Z", "pending"),
    ]

    expect(findUnprocessedPreOrders(preOrders)).toHaveLength(1)
  })
})
