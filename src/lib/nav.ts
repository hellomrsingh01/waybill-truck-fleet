/* ---------------------------------------------------------------------------
   The navigation catalogue.

   Every page in the product appears here exactly once, with the group it
   belongs to until someone moves it. A person's saved layout is merged onto
   this rather than replacing it, so a page added next month shows up in
   everyone's sidebar instead of being invisible to everyone who has ever
   dragged anything.

   Icons are named, not imported. This module is read on the server (to hydrate
   the sidebar without a flash) and a lucide icon is a function, which must
   never cross into a Client Component — the nav resolves the name itself.
   --------------------------------------------------------------------------- */

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  /** Rendered above the groups and never movable. */
  pinned?: boolean;
};

export type NavGroupKey =
  | "fleet"
  | "garage"
  | "people"
  | "finance"
  | "analytics"
  | "admin";

export const GROUPS: { key: NavGroupKey; label: string }[] = [
  { key: "fleet", label: "Fleet Operations" },
  { key: "garage", label: "Maintenance & Garage" },
  { key: "people", label: "HR & Workforce" },
  { key: "finance", label: "Finance & Accounting" },
  { key: "analytics", label: "Analytics & Reports" },
  { key: "admin", label: "Administration" },
];

/** Always at the top, always visible, never dragged. */
export const PINNED: NavItem[] = [
  { href: "/", label: "Dashboard", icon: "dashboard", pinned: true },
  { href: "/assistant", label: "AI Assistant", icon: "sparkles", pinned: true },
];

export const CATALOGUE: Record<NavGroupKey, NavItem[]> = {
  fleet: [
    { href: "/trips", label: "Trips", icon: "route" },
    { href: "/fleet", label: "Vehicles", icon: "truck" },
    { href: "/customers", label: "Customers", icon: "building" },
    { href: "/documents", label: "Documents", icon: "folder" },
    { href: "/compliance", label: "Compliance", icon: "shield" },
    { href: "/fines", label: "Traffic fines", icon: "gavel" },
  ],
  garage: [
    { href: "/maintenance", label: "Maintenance", icon: "wrench" },
    { href: "/garage", label: "Garage", icon: "warehouse" },
    { href: "/inventory", label: "Inventory", icon: "package" },
    { href: "/fuel", label: "Fuel", icon: "fuel" },
    { href: "/operating-costs", label: "Operating costs", icon: "coins" },
  ],
  people: [
    { href: "/drivers", label: "Employees", icon: "users" },
    { href: "/timesheets", label: "Timesheets", icon: "calendar" },
    { href: "/payroll", label: "Payroll", icon: "wallet" },
  ],
  finance: [
    { href: "/projects", label: "Projects", icon: "briefcase" },
    { href: "/quotations", label: "Quotations", icon: "signature" },
    { href: "/invoices", label: "Invoices", icon: "file" },
    { href: "/revenue", label: "Revenue", icon: "trending" },
    { href: "/expenses", label: "Expenses", icon: "receipt" },
    { href: "/vendors", label: "Suppliers", icon: "store" },
    { href: "/purchase-orders", label: "Purchase orders", icon: "clipboard" },
    { href: "/bills", label: "Supplier bills", icon: "fileinput" },
    { href: "/accounting", label: "Chart of accounts", icon: "book" },
    { href: "/journal", label: "Journal", icon: "booktext" },
    { href: "/partners", label: "Partner ledger", icon: "scale" },
  ],
  analytics: [
    { href: "/financial-reports", label: "Financial reports", icon: "landmark" },
    { href: "/reports", label: "Fleet reports", icon: "chart" },
  ],
  admin: [
    { href: "/settings", label: "Settings", icon: "settings" },
    { href: "/audit", label: "Audit trail", icon: "scroll" },
  ],
};

export const ALL_ITEMS: NavItem[] = [
  ...PINNED,
  ...GROUPS.flatMap((g) => CATALOGUE[g.key]),
];

const BY_HREF = new Map(ALL_ITEMS.map((i) => [i.href, i]));
export const itemFor = (href: string) => BY_HREF.get(href);

/* ------------------------------ saved shape ------------------------------ */

export type SavedGroup = { key: string; open: boolean; items: string[] };
export type NavLayout = { favourites: string[]; groups: SavedGroup[] };

export type ResolvedGroup = {
  key: NavGroupKey;
  label: string;
  open: boolean;
  items: NavItem[];
};
export type ResolvedNav = { favourites: NavItem[]; groups: ResolvedGroup[] };

export const DEFAULT_LAYOUT: NavLayout = {
  favourites: [],
  groups: GROUPS.map((g) => ({
    key: g.key,
    open: true,
    items: CATALOGUE[g.key].map((i) => i.href),
  })),
};

const isGroupKey = (k: string): k is NavGroupKey =>
  GROUPS.some((g) => g.key === k);

/**
 * Merge a person's saved layout onto the catalogue.
 *
 * The saved layout decides order, grouping and what is open. The catalogue
 * decides what exists. Anything saved that no longer exists is dropped;
 * anything that exists but was never saved is appended to the group it was
 * born in — which is how a page shipped after someone customised their
 * sidebar still reaches them.
 */
export function resolveNav(
  saved: unknown,
  allowed: ReadonlySet<string> | null = null,
): ResolvedNav {
  const layout = (saved ?? {}) as Partial<NavLayout>;
  const savedGroups = Array.isArray(layout.groups) ? layout.groups : [];
  const placed = new Set<string>();
  const allow = (href: string) => !allowed || allowed.has(href);

  const groups: ResolvedGroup[] = [];

  for (const g of savedGroups) {
    if (!g || typeof g.key !== "string" || !isGroupKey(g.key)) continue;
    if (groups.some((x) => x.key === g.key)) continue; // a duplicate key
    const items: NavItem[] = [];
    for (const href of Array.isArray(g.items) ? g.items : []) {
      const item = BY_HREF.get(href);
      if (!item || item.pinned || placed.has(href)) continue;
      placed.add(href);
      items.push(item);
    }
    groups.push({
      key: g.key,
      label: GROUPS.find((x) => x.key === g.key)!.label,
      open: g.open !== false,
      items,
    });
  }

  // Groups never saved (a new heading) keep their catalogue position rather
  // than being dumped at the end.
  for (const [index, g] of GROUPS.entries()) {
    if (groups.some((x) => x.key === g.key)) continue;
    groups.splice(Math.min(index, groups.length), 0, {
      key: g.key,
      label: g.label,
      open: true,
      items: [],
    });
  }

  // Pages the saved layout has never seen go home.
  for (const g of GROUPS) {
    for (const item of CATALOGUE[g.key]) {
      if (placed.has(item.href)) continue;
      placed.add(item.href);
      groups.find((x) => x.key === g.key)?.items.push(item);
    }
  }

  const favourites: NavItem[] = [];
  const seen = new Set<string>();
  for (const href of Array.isArray(layout.favourites) ? layout.favourites : []) {
    const item = BY_HREF.get(href);
    if (!item || item.pinned || seen.has(href) || !allow(href)) continue;
    seen.add(href);
    favourites.push(item);
  }

  return {
    favourites,
    groups: groups
      .map((g) => ({ ...g, items: g.items.filter((i) => allow(i.href)) }))
      .filter((g) => g.items.length > 0),
  };
}

/** The shape written back to the database. */
export function toLayout(nav: ResolvedNav): NavLayout {
  return {
    favourites: nav.favourites.map((i) => i.href),
    groups: nav.groups.map((g) => ({
      key: g.key,
      open: g.open,
      items: g.items.map((i) => i.href),
    })),
  };
}
