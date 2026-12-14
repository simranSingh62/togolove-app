import type { Href } from "expo-router";

// Contract §12B: "Routing by status" (what the app shows after login)
export function routeForStatus(status: string): Href {
  switch (status) {
    case "draft":
      return "/application";
    case "pending":
    case "active":
      return "/matches";
    case "rejected":
    case "approved":
    case "payment_pending":
    case "suspended":
    default:
      return "/status";
  }
}
