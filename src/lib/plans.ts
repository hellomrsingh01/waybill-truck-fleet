/**
 * Plan → entitlements.
 *
 * The tenant row stores `plan` and `vehicle_limit`. Feature gates read the plan;
 * the vehicle cap reads `vehicle_limit` (set from the plan default when an
 * operator changes plan, and overridable per company).
 *
 * Role RBAC still applies on top — a driver on Enterprise does not see the
 * ledger just because the plan unlocked it for the office.
 */

export type TenantPlan = "trial" | "starter" | "growth" | "fleet" | "enterprise";

export const PLANS: TenantPlan[] = [
  "trial",
  "starter",
  "growth",
  "fleet",
  "enterprise",
];

export type PlanFeature =
  | "assistant"
  | "partners"
  | "financialReports"
  | "payroll"
  | "projects"
  | "accounting"
  | "purchaseOrders";

export type PlanEntitlements = {
  label: string;
  /** Default vehicle cap applied when the plan is selected. */
  vehicleLimit: number;
  features: Record<PlanFeature, boolean>;
};

/**
 * Paths locked when a feature is off. Nested routes under these prefixes are
 * refused the same way role nav is.
 */
export const FEATURE_HREFS: Record<PlanFeature, readonly string[]> = {
  assistant: ["/assistant"],
  partners: ["/partners"],
  financialReports: ["/financial-reports"],
  payroll: ["/payroll"],
  projects: ["/projects"],
  accounting: ["/accounting", "/journal"],
  purchaseOrders: ["/purchase-orders"],
};

export const PLAN_ENTITLEMENTS: Record<TenantPlan, PlanEntitlements> = {
  trial: {
    label: "Trial",
    vehicleLimit: 3,
    features: {
      assistant: false,
      partners: false,
      financialReports: false,
      payroll: false,
      projects: false,
      accounting: false,
      purchaseOrders: false,
    },
  },
  starter: {
    label: "Starter",
    vehicleLimit: 5,
    features: {
      assistant: false,
      partners: false,
      financialReports: false,
      payroll: false,
      projects: true,
      accounting: true,
      purchaseOrders: true,
    },
  },
  growth: {
    label: "Growth",
    vehicleLimit: 25,
    features: {
      assistant: true,
      partners: true,
      financialReports: true,
      payroll: true,
      projects: true,
      accounting: true,
      purchaseOrders: true,
    },
  },
  fleet: {
    label: "Fleet",
    vehicleLimit: 100,
    features: {
      assistant: true,
      partners: true,
      financialReports: true,
      payroll: true,
      projects: true,
      accounting: true,
      purchaseOrders: true,
    },
  },
  enterprise: {
    label: "Enterprise",
    vehicleLimit: 9999,
    features: {
      assistant: true,
      partners: true,
      financialReports: true,
      payroll: true,
      projects: true,
      accounting: true,
      purchaseOrders: true,
    },
  },
};

export function isTenantPlan(value: string | null | undefined): value is TenantPlan {
  return !!value && (PLANS as string[]).includes(value);
}

export function entitlementsFor(plan: string | null | undefined): PlanEntitlements {
  return PLAN_ENTITLEMENTS[isTenantPlan(plan) ? plan : "trial"];
}

/** Href prefixes this plan may not open. */
export function planDeniedHrefs(plan: string | null | undefined): string[] {
  const features = entitlementsFor(plan).features;
  const denied: string[] = [];
  for (const [feature, hrefs] of Object.entries(FEATURE_HREFS) as [PlanFeature, readonly string[]][]) {
    if (!features[feature]) denied.push(...hrefs);
  }
  return denied;
}

export function planAllowsPath(plan: string | null | undefined, pathname: string): boolean {
  for (const href of planDeniedHrefs(plan)) {
    if (pathname === href || pathname.startsWith(`${href}/`)) return false;
  }
  return true;
}

export function planHasFeature(
  plan: string | null | undefined,
  feature: PlanFeature,
): boolean {
  return entitlementsFor(plan).features[feature];
}

export function defaultVehicleLimit(plan: string | null | undefined): number {
  return entitlementsFor(plan).vehicleLimit;
}
