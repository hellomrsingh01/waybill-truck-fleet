/** Office roles that may set a rate and approve a driver's trip or edit. */
export function isOffice(role: string | null | undefined) {
  return role === "owner" || role === "partner" || role === "operations";
}

/** Owner, partner, operations, and driver. Accountant and mechanic cannot. */
export function canCreateTrip(role: string | null | undefined) {
  return isOffice(role) || role === "driver";
}

export function isDriver(role: string | null | undefined) {
  return role === "driver";
}

export function isMechanic(role: string | null | undefined) {
  return role === "mechanic";
}

export function isAccountant(role: string | null | undefined) {
  return role === "accountant";
}

export function isOperations(role: string | null | undefined) {
  return role === "operations";
}

/** The accountant may raise an invoice from a delivered trip. */
export function canInvoice(role: string | null | undefined) {
  return isOffice(role) || isAccountant(role);
}

/**
 * Yard and sales writes — vehicles, work orders, fills, stock, customers,
 * quotations, employees. The accountant reads these for the books but does
 * not operate them. Finance pages keep their own writers.
 */
export function canWriteOps(role: string | null | undefined) {
  return !isAccountant(role);
}

/** Journal, chart of accounts, receipts, payroll. Not dispatch. */
export function canWriteBooks(role: string | null | undefined) {
  return role === "owner" || role === "partner" || isAccountant(role);
}

/** Rates, invoices and the ledger are not for these roles. */
export function hidesMoney(role: string | null | undefined) {
  return isDriver(role) || isMechanic(role);
}

/**
 * Pages a driver may open. Everything else stays in the catalogue for the
 * office — the sidebar is a view of that catalogue, not a second one.
 *
 * Fuel, expenses, documents, compliance and fines are here because RLS already
 * scopes those rows to this driver. Rates, invoices, the ledger and payroll
 * are not.
 */
export const DRIVER_NAV = [
  "/",
  "/assistant",
  "/trips",
  "/documents",
  "/compliance",
  "/fines",
  "/fuel",
  "/expenses",
] as const;

/**
 * Workshop, fleet and fuel. Trips are readable so a mechanic can see which
 * truck is out; they cannot create, advance or see the rate. Invoices, the
 * ledger, payroll and customers stay with the office.
 */
export const MECHANIC_NAV = [
  "/",
  "/assistant",
  "/trips",
  "/fleet",
  "/documents",
  "/compliance",
  "/maintenance",
  "/garage",
  "/inventory",
  "/fuel",
] as const;

/**
 * The books, and every page that feeds them. Garage, compliance chasing and
 * tenant settings have no amounts on them — those stay with the office.
 * `/quotations/new` is a write, so it is refused even though `/quotations` is
 * allowed (see `canAccessPath`).
 */
export const ACCOUNTANT_NAV = [
  "/",
  "/assistant",
  "/trips",
  "/fleet",
  "/customers",
  "/documents",
  "/fines",
  "/maintenance",
  "/inventory",
  "/fuel",
  "/operating-costs",
  "/drivers",
  "/timesheets",
  "/payroll",
  "/projects",
  "/quotations",
  "/invoices",
  "/revenue",
  "/expenses",
  "/vendors",
  "/purchase-orders",
  "/bills",
  "/accounting",
  "/journal",
  "/partners",
  "/financial-reports",
  "/reports",
  "/audit",
] as const;

/**
 * The yard, and every page that feeds a trip. The books, the partner ledger
 * and tenant settings stay with accounts and the partners.
 */
export const OPERATIONS_NAV = [
  "/",
  "/assistant",
  "/trips",
  "/fleet",
  "/customers",
  "/documents",
  "/compliance",
  "/fines",
  "/maintenance",
  "/garage",
  "/inventory",
  "/fuel",
  "/operating-costs",
  "/drivers",
  "/timesheets",
  "/projects",
  "/quotations",
  "/invoices",
  "/revenue",
  "/expenses",
  "/vendors",
  "/purchase-orders",
  "/bills",
  "/reports",
  "/audit",
] as const;

/** Catalogue hrefs this role may see. `null` means the full catalogue. */
export function navHrefsFor(role: string | null | undefined): string[] | null {
  if (isDriver(role)) return [...DRIVER_NAV];
  if (isMechanic(role)) return [...MECHANIC_NAV];
  if (isAccountant(role)) return [...ACCOUNTANT_NAV];
  if (isOperations(role)) return [...OPERATIONS_NAV];
  return null;
}

/** Direct URL access, including nested trip pages and the `/dashboard` alias. */
export function canAccessPath(role: string | null | undefined, pathname: string) {
  const allowed = navHrefsFor(role);
  if (!allowed) return true;
  if (pathname === "/dashboard") return true;
  if (isAccountant(role) && pathname === "/quotations/new") return false;
  if (allowed.includes(pathname)) return true;
  for (const href of allowed) {
    if (href !== "/" && pathname.startsWith(`${href}/`)) return true;
  }
  return false;
}
