import type { Option } from "@/components/ui/entity-form";

/** Enum options that mirror the database types, kept in one place so a form
 *  and a badge never disagree about what a status is called. */
export const VEHICLE_KINDS: Option[] = [
  { value: "truck", label: "Truck" },
  { value: "trailer", label: "Trailer" },
  { value: "pickup", label: "Pickup" },
  { value: "van", label: "Van" },
  { value: "equipment", label: "Equipment" },
];

export const VEHICLE_STATUS: Option[] = [
  { value: "available", label: "Available" },
  { value: "on_trip", label: "On trip" },
  { value: "idle", label: "Idle" },
  { value: "workshop", label: "In maintenance" },
  { value: "breakdown", label: "Breakdown" },
  { value: "document_expiry", label: "Document expiry" },
  { value: "out_of_service", label: "Out of service" },
  { value: "returned", label: "Returned to lessor" },
  { value: "inactive", label: "Inactive" },
  { value: "sold", label: "Sold" },
];

/** `available` and `on_trip` are written by the trip state machine, so a
 *  person setting a status by hand should not be able to claim either. */
export const VEHICLE_STATUS_MANUAL: Option[] = VEHICLE_STATUS.filter(
  (o) => o.value !== "on_trip",
);

export const FUEL_TYPES: Option[] = [
  { value: "diesel", label: "Diesel" },
  { value: "petrol", label: "Petrol" },
  { value: "electric", label: "Electric" },
  { value: "hybrid", label: "Hybrid" },
  { value: "cng", label: "CNG" },
  { value: "lpg", label: "LPG" },
];

export const EQUIPMENT_TYPES: Option[] = [
  "Tanker", "Flat", "Curtainside", "Lowbed", "Hiab", "Tipper", "Reefer",
  "Pickup", "Sedan", "SUV", "Bus", "Van", "Crane", "Excavator", "Loader",
  "Compressor", "Generator", "Forklift",
].map((v) => ({ value: v, label: v }));

export const OWNERSHIP: Option[] = [
  { value: "owned", label: "Owned" },
  { value: "leased", label: "Leased" },
  { value: "financed", label: "Financed" },
];

export const VISA_STATUS: Option[] = [
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
  { value: "Expired", label: "Expired" },
  { value: "Cancelled", label: "Cancelled" },
];

export const DRIVER_STATUS: Option[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "on_leave", label: "On Leave" },
  { value: "terminated", label: "Terminated" },
];

export const MONTHS: Option[] = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

export const PAYROLL_BRANCHES: Option[] = [
  { value: "All Branches", label: "All Branches" },
  { value: "Main branch", label: "Main branch" },
  { value: "Camel race", label: "Camel race" },
];

export const DEDUCTION_TYPES: Option[] = [
  "Housing",
  "Transport",
  "Food Allowance",
  "Insurance",
  "Fine",
  "Loan Repayment",
  "Damage",
  "Absence Deduction",
  "Late Deduction",
  "Other",
].map((label) => ({ value: label, label }));

export const BONUS_TYPES: Option[] = [
  "Performance",
  "Annual Bonus",
  "Holiday Bonus",
  "Project Completion",
  "Overtime Bonus",
  "Other",
].map((label) => ({ value: label, label }));

export const PROJECT_STATUS: Option[] = [
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export const PROJECT_BILLING: Option[] = [
  "Fixed Price",
  "Time and Material",
  "Daily",
  "Monthly",
  "Hourly",
].map((label) => ({ value: label, label }));

export const REPAYMENT_METHODS: Option[] = [
  { value: "Full Salary Deduction", label: "Full Salary Deduction" },
  { value: "Monthly Installments", label: "Monthly Installments" },
];

export const DEDUCTION_FREQUENCIES: Option[] = [
  { value: "One Time", label: "One Time" },
  { value: "Monthly", label: "Monthly" },
];

export const PAYMENT_MODES: Option[] = [
  { value: "WPS", label: "WPS" },
  { value: "Cash", label: "Cash" },
  { value: "Bank transfer", label: "Bank transfer" },
];

export const LANGUAGES: Option[] = [
  { value: "en", label: "English" },
  { value: "ar", label: "Arabic" },
  { value: "hi", label: "Hindi" },
  { value: "ur", label: "Urdu" },
  { value: "pa", label: "Punjabi" },
  { value: "ml", label: "Malayalam" },
  { value: "bn", label: "Bengali" },
];

export const RATE_BASIS: Option[] = [
  { value: "per_trip", label: "Per trip" },
  { value: "per_tonne", label: "Per tonne" },
  { value: "per_km", label: "Per kilometre" },
  { value: "daily", label: "Daily hire" },
];

export const PAY_METHODS: Option[] = [
  { value: "cash_float", label: "Driver cash float" },
  { value: "company_card", label: "Company card" },
  { value: "bank", label: "Bank transfer" },
  { value: "credit", label: "On account" },
  { value: "owner_paid", label: "Paid by partner" },
];

export const MAINT_KINDS: Option[] = [
  { value: "service", label: "Scheduled service" },
  { value: "repair", label: "Repair" },
  { value: "inspection", label: "Inspection" },
  { value: "tyres", label: "Tyres" },
  { value: "breakdown", label: "Breakdown" },
  { value: "accident", label: "Accident" },
];

export const SERVICE_SPECIALIZATIONS: Option[] = [
  { value: "general", label: "General" },
  { value: "heavy_equipment", label: "Heavy equipment" },
  { value: "trucks", label: "Trucks" },
];

export const SERVICE_TYPES: Option[] = [
  { value: "Oil change", label: "Oil change" },
  { value: "General service", label: "General service" },
  { value: "Major service", label: "Major service" },
  { value: "Tyres", label: "Tyres" },
  { value: "Brakes", label: "Brakes" },
  { value: "Inspection", label: "Inspection" },
];

export const RECURRENCE_TYPES: Option[] = [
  { value: "distance", label: "Distance" },
  { value: "time", label: "Time" },
];

export const RECURRENCE_UNITS: Option[] = [
  { value: "km", label: "Kilometres" },
  { value: "miles", label: "Miles" },
];

export const PART_CATEGORIES: Option[] = [
  { value: "engine", label: "Engine" },
  { value: "transmission", label: "Transmission" },
  { value: "brake", label: "Brake" },
  { value: "electrical", label: "Electrical" },
  { value: "hydraulic", label: "Hydraulic" },
  { value: "tire", label: "Tire" },
  { value: "filter", label: "Filter" },
  { value: "body", label: "Body" },
  { value: "suspension", label: "Suspension" },
  { value: "other", label: "Other" },
];

export const PART_UNITS: Option[] = [
  { value: "piece", label: "Piece" },
  { value: "liter", label: "Liter" },
  { value: "kg", label: "Kg" },
  { value: "set", label: "Set" },
  { value: "meter", label: "Meter" },
  { value: "pair", label: "Pair" },
];

export const PART_STATUSES: Option[] = [
  { value: "in", label: "In stock" },
  { value: "below", label: "Below min" },
  { value: "out", label: "Out of stock" },
];

export const MAINT_STATUS: Option[] = [
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export const DOC_OWNERS: Option[] = [
  { value: "driver", label: "Driver" },
  { value: "vehicle", label: "Vehicle" },
  { value: "tenant", label: "The company" },
];

export const DRIVER_DOC_TYPES: Option[] = [
  { value: "Residence Visa", label: "Residence visa" },
  { value: "Work Permit", label: "Work permit" },
  { value: "Labour Card", label: "Labour card" },
  { value: "Passport", label: "Passport" },
  { value: "Driving Licence", label: "Driving licence" },
  { value: "Medical Fitness", label: "Medical fitness" },
  { value: "Emirates ID", label: "Emirates ID" },
];

/** The papers a vehicle needs before a gate will open. The first eleven mirror
 *  `vehicle_doc_types` in the database, which is what the compliance matrix
 *  scores against — the two lists must not drift. The rest are tracked but
 *  unscored, because not every fleet runs cross-border. */
export const VEHICLE_DOC_TYPES: Option[] = [
  { value: "Vehicle Registration", label: "Vehicle registration" },
  { value: "Insurance", label: "Insurance" },
  { value: "Periodic Inspection", label: "Periodic inspection" },
  { value: "Third Party Certification", label: "Third party certification" },
  { value: "CICPA Pass", label: "CICPA pass" },
  { value: "Gate Pass", label: "Gate pass" },
  { value: "ZII Permit", label: "ZII permit" },
  { value: "Spark Arrestor Certificate", label: "Spark arrestor certificate" },
  { value: "Valve Certificate", label: "Valve certificate" },
  { value: "IVMS Certificate", label: "IVMS certificate" },
  { value: "Safety Contract", label: "Safety contract" },
  { value: "Route Permit", label: "Route permit" },
  { value: "Cross-border Permit", label: "Cross-border permit" },
];

export const FINE_STATUS: Option[] = [
  { value: "open", label: "Open" },
  { value: "assigned", label: "Assigned to driver" },
  { value: "disputed", label: "Disputed" },
  { value: "paid", label: "Paid" },
  { value: "waived", label: "Waived" },
];

export const VENDOR_CATEGORIES: Option[] = [
  { value: "workshop", label: "Workshop" },
  { value: "tyres", label: "Tyres" },
  { value: "parts", label: "Parts" },
  { value: "fuel", label: "Fuel" },
  { value: "carrier", label: "Subcontract carrier" },
  { value: "insurance", label: "Insurance" },
  { value: "agent", label: "PRO / visa agent" },
  { value: "general", label: "General" },
];

export const PARTNER_TXN_KINDS: Option[] = [
  { value: "capital_in", label: "Capital introduced" },
  { value: "capital_out", label: "Capital withdrawn" },
  { value: "drawing", label: "Drawing" },
  { value: "adjustment", label: "Adjustment" },
];

export const FLOAT_KINDS: Option[] = [
  { value: "advance", label: "Cash advance out" },
  { value: "return", label: "Cash returned" },
  { value: "adjustment", label: "Adjustment" },
  { value: "deduction", label: "Deduction" },
];

export const PAYMENT_METHODS: Option[] = [
  { value: "bank", label: "Bank transfer" },
  { value: "cheque", label: "Cheque" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
];

export { isoDate as today } from "@/lib/format";
export const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export const ACCOUNT_TYPES: Option[] = [
  { value: "asset", label: "Asset" },
  { value: "liability", label: "Liability" },
  { value: "equity", label: "Equity" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
];

export const NORMAL_SIDES: Option[] = [
  { value: "debit", label: "Debit" },
  { value: "credit", label: "Credit" },
];

export const BILL_STATUS: Option[] = [
  { value: "draft", label: "Draft" },
  { value: "pending", label: "Pending approval" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

export const PO_STATUS: Option[] = [
  { value: "inquiry", label: "Inquiry" },
  { value: "submitted", label: "Submitted" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "ordered", label: "Ordered" },
  { value: "partial", label: "Partially received" },
  { value: "received", label: "Received" },
  { value: "cancelled", label: "Cancelled" },
];

export const QUOTE_STATUS: Option[] = [
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "approved", label: "Approved" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "expired", label: "Expired" },
  { value: "revised", label: "Revised" },
];

export const JOURNAL_SOURCES: Option[] = [
  { value: "manual", label: "Manual" },
  { value: "invoice", label: "Invoice" },
  { value: "supplier_bill", label: "Supplier bill" },
  { value: "payment_received", label: "Payment received" },
  { value: "payment_made", label: "Payment made" },
  { value: "expense", label: "Expense" },
  { value: "fuel", label: "Fuel" },
  { value: "payroll", label: "Payroll" },
  { value: "depreciation", label: "Depreciation" },
  { value: "opening_balance", label: "Opening balance" },
  { value: "adjustment", label: "Adjustment" },
  { value: "partner", label: "Partner" },
];
