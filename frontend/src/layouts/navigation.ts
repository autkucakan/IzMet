import type { User } from "../types";

const under = (path: string) => (p: string) => p === path || p.startsWith(`${path}/`);

/** Every destination of the shell, with the sidebar group it belongs to. */
export const NAV = [
  { to: "/", key: "dashboard", group: "daily", icon: "dashboard", match: (p: string) => p === "/" },
  { to: "/devices", key: "devices", group: "inventory", icon: "precision_manufacturing", match: under("/devices") },
  { to: "/categories", key: "categories", group: "inventory", icon: "category", match: under("/categories") },
  { to: "/assignments", key: "assignments", group: "daily", icon: "assignment_ind", match: under("/assignments") },
  { to: "/calibrations", key: "calibrations", group: "daily", icon: "verified", match: under("/calibrations") },
  { to: "/service-orders", key: "orders", group: "daily", icon: "build", match: under("/service-orders") },
  { to: "/companies", key: "companies", group: "customers", icon: "domain", match: under("/companies") },
  { to: "/people", key: "people", group: "customers", icon: "group", match: under("/people") },
  { to: "/database", key: "database", group: "system", icon: "database", match: under("/database") },
  { to: "/users", key: "users", group: "system", icon: "manage_accounts", match: under("/users") }
] as const;

export const NAV_GROUPS = ["daily", "inventory", "customers", "system"] as const;
export type NavItem = (typeof NAV)[number];

export function groupNav(items: readonly NavItem[]) {
  return NAV_GROUPS.map((group) => ({ group, items: items.filter((item) => item.group === group) })).filter((g) => g.items.length > 0);
}

/** The destinations in the phone's bottom bar; the rest is one tap away. */
export const MOBILE_TABS: string[] = ["dashboard", "devices", "assignments", "calibrations"];

export function visibleNavFor(user: Pick<User, "role"> | null | undefined) {
  return NAV.filter((item) => item.key !== "users" || user?.role === "admin");
}
