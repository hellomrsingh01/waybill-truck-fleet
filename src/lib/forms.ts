import type { Field, Option } from "@/components/ui/entity-form";
import * as O from "@/lib/options";

/* Field definitions live here so the create form and the edit form on every
   page are necessarily the same shape — they are literally the same list. */

export const vehicleFields = (): Field[] => [
  { name: "plate", label: "Plate number", required: true, section: "Identity", placeholder: "DXB 12345" },
  { name: "company_vehicle_id", label: "Company vehicle ID", section: "Identity", placeholder: "CV-1007", hint: "Your own internal number for this unit" },
  { name: "code", label: "Fleet number", required: true, section: "Identity", placeholder: "TRK-07" },
  { name: "asset_id", label: "Asset ID", section: "Identity", hint: "As it appears on the fixed asset register" },
  { name: "kind", label: "Type", type: "select", options: O.VEHICLE_KINDS, required: true, section: "Identity" },
  {
    name: "status", label: "Status", type: "select", options: O.VEHICLE_STATUS_MANUAL,
    required: true, section: "Identity",
    hint: "Applies from today. On trip is set by dispatch, not here.",
  },
  { name: "make", label: "Make", required: true, section: "Specification", placeholder: "Volvo" },
  { name: "model", label: "Model", section: "Specification", placeholder: "FH16" },
  { name: "year", label: "Year", type: "number", section: "Specification" },
  { name: "vin", label: "Chassis number", section: "Specification", hint: "VIN" },
  { name: "engine_no", label: "Engine number", section: "Specification" },
  { name: "fuel", label: "Fuel type", type: "select", options: O.FUEL_TYPES, section: "Specification" },
  { name: "equipment_type", label: "Equipment type", type: "combo", options: O.EQUIPMENT_TYPES, section: "Specification", hint: "What the unit actually is — a tanker and a lowbed are not interchangeable" },
  { name: "axle_config", label: "Axle configuration", section: "Specification", placeholder: "6x4" },
  { name: "capacity_tons", label: "Capacity (tonnes)", type: "number", section: "Specification" },
  { name: "gvw_kg", label: "Gross weight (kg)", type: "number", section: "Specification" },
  { name: "seats", label: "Seats", type: "number", section: "Specification" },
  { name: "tank_litres", label: "Tank (litres)", type: "number", section: "Specification" },
  {
    name: "baseline_l_per_100km", label: "Fuel baseline", type: "number", step: "0.1",
    section: "Specification", hint: "Litres per 100 km. Fills that deviate by 15% are flagged.",
  },
  { name: "ownership", label: "Ownership", type: "select", options: O.OWNERSHIP, section: "Commercials" },
  { name: "purchase_cost", label: "Purchase cost", type: "money", section: "Commercials" },
  { name: "purchase_date", label: "Purchased on", type: "date", section: "Commercials" },
  { name: "odometer", label: "Current odometer", type: "number", section: "Commercials" },
  {
    name: "monthly_depreciation", label: "Depreciation / month", type: "money",
    section: "Commercials", hint: "Apportioned into each trip's margin",
  },
  { name: "monthly_insurance", label: "Insurance / month", type: "money", section: "Commercials" },
  { name: "tag", label: "Reporting tag", section: "Commercials", hint: "Carried onto supplier bill lines when costs are exported to your accounts" },
  { name: "notes", label: "Notes", type: "textarea", span: 2, section: "Commercials" },
];

export const driverFields = (): Field[] => [
  { name: "code", label: "Employee number", required: true, section: "Personal information", placeholder: "e.g. EMP-001" },
  { name: "full_name", label: "Full name", required: true, section: "Personal information", placeholder: "Full name in English" },
  { name: "full_name_ar", label: "Full name (Arabic)", section: "Personal information", placeholder: "الاسم الكامل بالعربية", dir: "rtl" },
  { name: "date_of_birth", label: "Date of birth", type: "date", section: "Personal information" },
  { name: "nationality", label: "Nationality", section: "Personal information", placeholder: "e.g. Indian" },
  { name: "position", label: "Position", section: "Personal information", placeholder: "e.g. Driver" },
  { name: "status", label: "Employment status", type: "select", options: O.DRIVER_STATUS, required: true, section: "Employment information" },
  { name: "join_date", label: "Joining date", type: "date", section: "Employment information" },
  { name: "employee_type", label: "Employee type", section: "Employment information", placeholder: "e.g. Full-time" },
  { name: "classification", label: "Employee classification", section: "Employment information", placeholder: "e.g. Skilled" },
  { name: "visa_designation", label: "Visa designation", section: "Employment information", placeholder: "Visa designation" },
  { name: "sponsor_entity", label: "Sponsor name", section: "Employment information", placeholder: "Sponsor name" },
  { name: "emirates_id", label: "Emirates ID number", section: "Document information", placeholder: "784-XXXX-XXXXXXX-X" },
  { name: "emirates_id_expires", label: "Emirates ID expiry date", type: "date", section: "Document information" },
  { name: "visa_number", label: "Visa number", section: "Document information", placeholder: "Visa number", span: 3 },
  { name: "visa_status", label: "Visa status", type: "select", options: O.VISA_STATUS, section: "Document information", placeholder: "Select status", span: 3 },
  { name: "visa_expires", label: "Visa expiry date", type: "date", section: "Document information", span: 3 },
  { name: "passport_number", label: "Passport number", section: "Document information", placeholder: "Passport number" },
  { name: "passport_expires", label: "Passport expiry date", type: "date", section: "Document information" },
  { name: "insurance_type", label: "Medical insurance type", section: "Document information", placeholder: "e.g. Basic, Enhanced, Premium" },
  { name: "insurance_expires", label: "Medical insurance expiry", type: "date", section: "Document information" },
  { name: "work_permit_status", label: "Work permit status", section: "Document information", placeholder: "Work permit status", span: 2 },
  { name: "accommodation_provided", label: "Accommodation provided", type: "checkbox", section: "Accommodation" },
];

export const customerFields = (): Field[] => [
  { name: "code", label: "Account code", required: true, section: "Account", placeholder: "CUS-07" },
  { name: "name", label: "Trading name", required: true, section: "Account" },
  { name: "legal_name", label: "Legal name", span: 2, section: "Account" },
  { name: "tax_number", label: "Tax registration number", section: "Account" },
  { name: "phone", label: "Phone", type: "tel", section: "Account" },
  { name: "email", label: "Email", type: "email", section: "Account" },
  { name: "address", label: "Address", type: "textarea", span: 2, section: "Account" },
  { name: "payment_terms_days", label: "Payment terms (days)", type: "number", section: "Terms" },
  { name: "credit_limit", label: "Credit limit", type: "money", section: "Terms" },
  {
    name: "free_hours", label: "Free waiting hours", type: "number", step: "0.5", section: "Terms",
    hint: "Beyond this, detention is charged automatically",
  },
  { name: "detention_rate", label: "Detention per hour", type: "money", section: "Terms" },
  { name: "is_active", label: "Active", type: "checkbox", section: "Terms", hint: "Available for new trips" },
  { name: "notes", label: "Notes", type: "textarea", span: 2, section: "Terms" },
];

export const rateCardFields = (customers: Option[]): Field[] => [
  { name: "customer_id", label: "Customer", type: "select", options: customers, required: true, span: 2 },
  { name: "origin", label: "From", required: true, placeholder: "Jebel Ali" },
  { name: "destination", label: "To", required: true, placeholder: "Abu Dhabi" },
  { name: "basis", label: "Charged", type: "select", options: O.RATE_BASIS, required: true },
  { name: "rate", label: "Rate", type: "money", required: true },
  { name: "min_charge", label: "Minimum charge", type: "money" },
  { name: "effective_from", label: "Effective from", type: "date" },
  { name: "effective_to", label: "Effective to", type: "date", hint: "Leave blank while current" },
  { name: "is_active", label: "Active", type: "checkbox" },
];

export const tripFields = (
  customers: Option[], vehicles: Option[], trailers: Option[], drivers: Option[],
): Field[] => [
  { name: "trip_no", label: "Trip number", required: true, section: "Job", hint: "Leave as suggested unless you number differently" },
  { name: "planned_for", label: "Date", type: "date", required: true, section: "Job" },
  { name: "customer_id", label: "Customer", type: "select", options: customers, required: true, section: "Job" },
  { name: "cargo_type", label: "Cargo", section: "Job", placeholder: "Steel coils" },
  { name: "origin", label: "Load at", required: true, section: "Route" },
  { name: "destination", label: "Deliver to", required: true, section: "Route" },
  { name: "distance_km", label: "Distance (km)", type: "number", section: "Route" },
  { name: "weight_tons", label: "Weight (tonnes)", type: "number", step: "0.01", section: "Route" },
  { name: "vehicle_id", label: "Truck", type: "select", options: vehicles, section: "Assignment", hint: "Trucks with expired documents are refused" },
  { name: "trailer_id", label: "Trailer", type: "select", options: trailers, section: "Assignment" },
  { name: "driver_id", label: "Driver", type: "select", options: drivers, section: "Assignment" },
  { name: "seal_no", label: "Seal number", section: "Assignment" },
  { name: "agreed_rate", label: "Agreed rate", type: "money", required: true, section: "Commercials" },
  { name: "card_rate", label: "Rate card price", type: "money", section: "Commercials", hint: "Billing below this is flagged" },
  { name: "other_charges", label: "Other charges", type: "money", section: "Commercials" },
  { name: "subcontracted", label: "Subcontracted", type: "checkbox", section: "Commercials", hint: "Run by an outside carrier" },
  { name: "carrier_cost", label: "Carrier cost", type: "money", section: "Commercials", showWhen: { field: "subcontracted", equals: ["true"] } },
  { name: "notes", label: "Notes", type: "textarea", span: 2, section: "Commercials" },
  {
    name: "attachments", label: "Paperwork", type: "files", span: 2, section: "Paperwork",
    hint: "Delivery note, load photos, weighbridge ticket. Uploaded once the trip is created.",
  },
];

export const expenseFields = (
  categories: Option[], trips: Option[], vehicles: Option[], drivers: Option[], vendors: Option[],
): Field[] => [
  { name: "spent_on", label: "Date", type: "date", required: true, section: "Expense" },
  { name: "category_id", label: "Category", type: "select", options: categories, required: true, section: "Expense" },
  { name: "description", label: "Description", required: true, span: 2, section: "Expense" },
  { name: "amount", label: "Amount", type: "money", required: true, section: "Expense" },
  { name: "method", label: "Paid by", type: "select", options: O.PAY_METHODS, required: true, section: "Expense" },
  { name: "trip_id", label: "Against trip", type: "select", options: trips, section: "Allocation", hint: "Leave blank for overheads" },
  { name: "vehicle_id", label: "Against vehicle", type: "select", options: vehicles, section: "Allocation" },
  { name: "driver_id", label: "Driver", type: "select", options: drivers, section: "Allocation" },
  { name: "vendor_id", label: "Supplier", type: "select", options: vendors, section: "Allocation" },
  {
    name: "receipt_path", label: "Receipt reference", span: 2, section: "Allocation",
    hint: "Required above the threshold before this can be approved",
  },
];

export const fuelFields = (vehicles: Option[], drivers: Option[], trips: Option[]): Field[] => [
  { name: "vehicle_id", label: "Truck", type: "select", options: vehicles, required: true },
  { name: "filled_at", label: "Filled at", type: "datetime", required: true },
  { name: "litres", label: "Litres", type: "number", step: "0.1", required: true },
  { name: "unit_price", label: "Price per litre", type: "money", step: "0.001" },
  {
    name: "full_tank", label: "Tank was filled", type: "checkbox",
    hint: "Tick only when this fill took the tank to full. The date is this fill's time.",
  },
  {
    name: "odometer", label: "Odometer", type: "number",
    hint: "Consumption is measured between this reading and the previous fill",
  },
  { name: "station", label: "Station" },
  { name: "driver_id", label: "Driver", type: "select", options: drivers },
  { name: "trip_id", label: "Against trip", type: "select", options: trips },
  { name: "receipt_path", label: "Receipt reference", span: 2 },
];

export const maintenanceFields = (vehicles: Option[]): Field[] => [
  { name: "vehicle_id", label: "Vehicle", type: "select", options: vehicles, required: true, section: "Job" },
  { name: "kind", label: "Kind", type: "select", options: O.MAINT_KINDS, required: true, section: "Job" },
  { name: "title", label: "Job", required: true, span: 2, section: "Job", placeholder: "15,000 km major service" },
  { name: "description", label: "Detail", type: "textarea", span: 2, section: "Job" },
  { name: "status", label: "Status", type: "select", options: O.MAINT_STATUS, section: "Schedule" },
  { name: "scheduled_for", label: "Scheduled for", type: "date", section: "Schedule" },
  { name: "started_at", label: "Started", type: "datetime", section: "Schedule" },
  { name: "completed_at", label: "Completed", type: "datetime", section: "Schedule" },
  { name: "odometer", label: "Odometer at service", type: "number", section: "Schedule" },
  { name: "downtime_hours", label: "Downtime (hours)", type: "number", step: "0.5", section: "Schedule" },
  { name: "workshop", label: "Workshop", section: "Cost" },
  { name: "in_house", label: "In-house", type: "checkbox", section: "Cost", hint: "Done by our own mechanics" },
  { name: "parts_cost", label: "Parts", type: "money", section: "Cost" },
  { name: "labour_cost", label: "Labour", type: "money", section: "Cost" },
];

export const serviceCenterFields = (): Field[] => [
  { name: "name", label: "Name", required: true, section: "Center", placeholder: "Service center name" },
  { name: "specialization", label: "Specialization", type: "select", options: O.SERVICE_SPECIALIZATIONS, section: "Center" },
  { name: "location", label: "Location", section: "Place", placeholder: "Location / area" },
  { name: "city", label: "City", section: "Place", placeholder: "Abu Dhabi" },
  { name: "address", label: "Address", span: 2, section: "Place", placeholder: "Full address" },
  { name: "contact_name", label: "Contact person", section: "Contact", placeholder: "Primary contact name" },
  { name: "phone", label: "Phone", type: "tel", section: "Contact", placeholder: "+971 XX XXX XXXX" },
  { name: "email", label: "Email", type: "email", section: "Contact", placeholder: "contact@servicecenter.ae" },
  { name: "bay_count", label: "Service bay count", type: "number", section: "Contact" },
  { name: "is_active", label: "Active", type: "checkbox", section: "Contact" },
];

export const serviceScheduleFields = (vehicles: Option[]): Field[] => [
  { name: "vehicle_id", label: "Vehicle", type: "select", options: vehicles, required: true, section: "Service" },
  { name: "label", label: "Service type", type: "select", options: O.SERVICE_TYPES, required: true, section: "Service" },
  { name: "description", label: "Description", type: "textarea", span: 2, section: "Service", placeholder: "Optional description for this schedule" },
  { name: "recurrence_type", label: "Recurrence type", type: "select", options: O.RECURRENCE_TYPES, required: true, section: "Recurrence settings" },
  { name: "recurrence_value", label: "Recurrence value", type: "number", required: true, section: "Recurrence settings" },
  { name: "recurrence_unit", label: "Recurrence unit", type: "select", options: O.RECURRENCE_UNITS, required: true, section: "Recurrence settings" },
  { name: "last_done_on", label: "Last service date", type: "date", section: "Last service" },
  { name: "last_done_km", label: "Last service km", type: "number", section: "Last service" },
  { name: "next_due_on", label: "Next service date", type: "date", section: "Next service" },
  { name: "next_due_km", label: "Next service km", type: "number", section: "Next service" },
  { name: "remind_days", label: "Remind days before", type: "number", section: "Reminder" },
  { name: "remind_km", label: "Remind km before", type: "number", section: "Reminder" },
  { name: "is_active", label: "Active", type: "checkbox", section: "Reminder" },
];

export const partFields = (suppliers: Option[]): Field[] => [
  { name: "sku", label: "Product number", required: true, section: "Part details", placeholder: "e.g. PRT-001" },
  { name: "name", label: "Product name", required: true, section: "Part details", placeholder: "Product name" },
  { name: "category", label: "Category", type: "select", options: O.PART_CATEGORIES, required: true, section: "Part details" },
  { name: "unit", label: "Unit of measure", type: "select", options: O.PART_UNITS, section: "Part details" },
  { name: "description", label: "Description", type: "textarea", span: 2, section: "Part details", placeholder: "Part description…" },
  { name: "compatible_makes", label: "Compatible makes", section: "Part details", placeholder: "e.g. Toyota, Caterpillar, Komatsu", hint: "Comma-separated list of vehicle makes" },
  { name: "compatible_models", label: "Compatible models", section: "Part details", placeholder: "e.g. D6R, 320D, WA380", hint: "Comma-separated list of vehicle models" },
  { name: "quantity", label: "Quantity in stock", type: "number", section: "Stock & pricing" },
  { name: "reorder_level", label: "Reorder level", type: "number", section: "Stock & pricing" },
  { name: "reorder_qty", label: "Reorder quantity", type: "number", section: "Stock & pricing" },
  { name: "unit_cost", label: "Unit cost", type: "money", required: true, section: "Stock & pricing" },
  { name: "selling_price", label: "Selling price", type: "money", section: "Stock & pricing" },
  { name: "vendor_id", label: "Supplier", type: "select", options: suppliers, required: true, section: "Supplier & storage" },
  { name: "supplier_sku", label: "Supplier product number", section: "Supplier & storage", placeholder: "Supplier product number" },
  { name: "supplier_contact", label: "Supplier contact", span: 2, section: "Supplier & storage", placeholder: "Phone or email" },
  { name: "location", label: "Storage location", section: "Supplier & storage", placeholder: "e.g. Warehouse A" },
  { name: "shelf", label: "Shelf number", section: "Supplier & storage", placeholder: "e.g. S1-R3" },
  { name: "is_active", label: "Active", type: "checkbox", section: "Supplier & storage" },
  { name: "notes", label: "Notes", type: "textarea", span: 2, section: "Supplier & storage", placeholder: "Additional notes…" },
];

export const employeeDocumentFields = (employees: Option[], types: Option[]): Field[] => [
  { name: "driver_id", label: "Employee", type: "select", options: employees, required: true, placeholder: "Select an employee" },
  { name: "doc_type", label: "Document type", type: "select", options: types, required: true },
  { name: "number", label: "Document number", span: 2, placeholder: "e.g. AB1234567" },
  { name: "issued_on", label: "Issue date", type: "date" },
  { name: "expires_on", label: "Expiry date", type: "date" },
  { name: "issuing_authority", label: "Issuing authority", span: 2, placeholder: "e.g. Ministry of Interior" },
  { name: "file", label: "File", type: "files", required: true, span: 2, single: true },
  { name: "notes", label: "Notes", type: "textarea", span: 2, placeholder: "Optional notes…" },
];

export const employeeTrainingFields = (employees: Option[], types: Option[], categories: Option[]): Field[] => [
  { name: "driver_id", label: "Employee", type: "select", options: employees, required: true, placeholder: "Select an employee" },
  { name: "doc_type", label: "Training type", type: "select", options: types, required: true },
  { name: "training_category", label: "Category", type: "select", options: categories, span: 2, placeholder: "— Select category —" },
  { name: "title", label: "Training name", required: true, placeholder: "e.g. Defensive Driving Course" },
  { name: "issuing_authority", label: "Training provider", placeholder: "e.g. National Safety Council" },
  { name: "issued_on", label: "Training date", type: "date", required: true },
  { name: "expires_on", label: "Expiry date", type: "date" },
  { name: "file", label: "Certificate (optional)", type: "files", single: true },
  { name: "renewal_cost", label: "Cost (AED)", type: "money", placeholder: "0.00" },
  { name: "notes", label: "Notes", type: "textarea", span: 2, placeholder: "Additional notes about this training record" },
];

export function without(fields: Field[], names: string[]): Field[] {
  const skip = new Set(names);
  return fields.filter((f) => !skip.has(f.name));
}

export const documentFields = (
  drivers: Option[],
  vehicles: Option[],
  mode: "all" | "vehicle" = "all",
): Field[] => {
  const fields: Field[] = [
  { name: "owner_kind", label: "Belongs to", type: "select", options: O.DOC_OWNERS, required: true, section: "Document" },
  { name: "driver_id", label: "Driver", type: "select", options: drivers, section: "Document", showWhen: { field: "owner_kind", equals: ["driver"] } },
  { name: "vehicle_id", label: "Vehicle", type: "select", options: vehicles, section: "Document", showWhen: { field: "owner_kind", equals: ["vehicle"] } },
  {
    name: "doc_type", label: "Document type", type: "combo", required: true, section: "Document",
    options: [...O.VEHICLE_DOC_TYPES, ...O.DRIVER_DOC_TYPES], placeholder: "Residence Visa",
    hint: "The eleven vehicle types are scored on the compliance matrix. Anything else is tracked but not scored.",
  },
  { name: "number", label: "Number", section: "Document" },
  { name: "issuing_authority", label: "Issued by", section: "Document" },
  { name: "issued_on", label: "Issued on", type: "date", section: "Validity" },
  {
    name: "expires_on", label: "Expires on", type: "date", required: true, section: "Validity",
    hint: "Alerts fire at 60, 30, 15 and 7 days. An expired document blocks dispatch.",
  },
  { name: "renewal_cost", label: "Renewal cost", type: "money", section: "Validity" },
  { name: "file_path", label: "File reference", section: "Validity" },
  { name: "notes", label: "Notes", type: "textarea", span: 2, section: "Validity" },
  ];
  if (mode !== "vehicle") return fields;
  return without(fields, ["owner_kind", "driver_id", "renewal_cost"]).map((f) => {
    if (f.name === "vehicle_id") return { ...f, required: true, showWhen: undefined };
    if (f.name === "doc_type") {
      return { ...f, options: O.VEHICLE_DOC_TYPES, placeholder: "Vehicle Registration" };
    }
    return f;
  });
};

export const fineFields = (vehicles: Option[], drivers: Option[]): Field[] => [
  { name: "reference", label: "Fine number", required: true, section: "Violation" },
  { name: "occurred_at", label: "Date and time", type: "datetime", required: true, section: "Violation", hint: "Used to match the fine to a trip and therefore a driver" },
  { name: "plate", label: "Plate", required: true, section: "Violation" },
  { name: "location", label: "Location", section: "Violation" },
  { name: "offence", label: "Offence", span: 2, section: "Violation" },
  { name: "amount", label: "Amount", type: "money", required: true, section: "Penalty" },
  { name: "black_points", label: "Black points", type: "number", section: "Penalty" },
  { name: "status", label: "Status", type: "select", options: O.FINE_STATUS, section: "Penalty" },
  { name: "deduct_from_driver", label: "Recover from driver", type: "checkbox", section: "Penalty", hint: "Deduct from the driver's pay" },
  { name: "vehicle_id", label: "Vehicle", type: "select", options: vehicles, section: "Attribution", hint: "Matched from the plate if left blank" },
  { name: "driver_id", label: "Driver", type: "select", options: drivers, section: "Attribution", hint: "Matched from the trip running at that moment" },
];

export const vendorFields = (): Field[] => [
  { name: "code", label: "Supplier code", required: true, placeholder: "VEN-07" },
  { name: "name", label: "Name", required: true },
  { name: "category", label: "Category", type: "select", options: O.VENDOR_CATEGORIES, required: true },
  { name: "is_carrier", label: "Subcontract carrier", type: "checkbox", hint: "We hire their trucks" },
  { name: "contact_name", label: "Contact" },
  { name: "phone", label: "Phone", type: "tel" },
  { name: "email", label: "Email", type: "email" },
  { name: "tax_number", label: "Tax number" },
  { name: "payment_terms_days", label: "Payment terms (days)", type: "number" },
  { name: "notes", label: "Notes", type: "textarea", span: 2 },
];

export const partnerFields = (): Field[] => [
  { name: "name", label: "Name", required: true },
  { name: "ownership_pct", label: "Ownership %", type: "number", step: "0.001", required: true },
  { name: "email", label: "Email", type: "email" },
  { name: "phone", label: "Phone", type: "tel" },
  {
    name: "monthly_salary", label: "Salary before split", type: "money",
    hint: "Taken out before profit is divided by ownership",
  },
  { name: "joined_on", label: "Joined on", type: "date" },
  { name: "is_active", label: "Active", type: "checkbox", span: 2 },
];

export const partnerTxnFields = (partners: Option[]): Field[] => [
  { name: "partner_id", label: "Partner", type: "select", options: partners, required: true },
  { name: "kind", label: "Entry", type: "select", options: O.PARTNER_TXN_KINDS, required: true },
  { name: "amount", label: "Amount", type: "money", required: true },
  { name: "occurred_on", label: "Date", type: "date", required: true, hint: "A closed month will refuse this" },
  { name: "note", label: "Note", type: "textarea", span: 2 },
];

export const floatFields = (drivers: Option[], trips: Option[]): Field[] => [
  { name: "driver_id", label: "Driver", type: "select", options: drivers, required: true },
  { name: "kind", label: "Movement", type: "select", options: O.FLOAT_KINDS, required: true },
  { name: "amount", label: "Amount", type: "money", required: true },
  { name: "occurred_on", label: "Date", type: "date", required: true },
  { name: "trip_id", label: "Against trip", type: "select", options: trips },
  { name: "note", label: "Note", type: "textarea", span: 2 },
];

export const paymentFields = (invoices: Option[]): Field[] => [
  { name: "invoice_id", label: "Invoice", type: "select", options: invoices, required: true, span: 2 },
  { name: "received_on", label: "Received on", type: "date", required: true },
  { name: "amount", label: "Amount", type: "money", required: true },
  { name: "method", label: "Method", type: "select", options: O.PAYMENT_METHODS },
  { name: "reference", label: "Reference", placeholder: "TT-482910" },
  { name: "note", label: "Note", type: "textarea", span: 2 },
];

export const accountFields = (): Field[] => [
  { name: "code", label: "Code", required: true, placeholder: "6150", hint: "Sorts the chart — 1xxx assets, 2xxx liabilities, 3xxx equity, 4xxx income, 5xxx direct costs, 6xxx overheads" },
  { name: "name", label: "Name", required: true },
  { name: "type", label: "Type", type: "select", options: O.ACCOUNT_TYPES, required: true },
  { name: "side", label: "Normal balance", type: "select", options: O.NORMAL_SIDES, required: true, hint: "Assets and expenses are debit; income, liabilities and equity are credit" },
  { name: "parent_code", label: "Sits under", placeholder: "6000" },
  { name: "vat_rate", label: "Default tax rate %", type: "number", step: "0.01" },
  { name: "is_header", label: "Heading only", type: "checkbox", hint: "A grouping line that cannot be posted to" },
  { name: "is_active", label: "Active", type: "checkbox" },
  { name: "description", label: "Description", type: "textarea", span: 2 },
];

export const billFields = (vendors: Option[], vehicles: Option[], trips: Option[]): Field[] => [
  { name: "bill_no", label: "Bill number", required: true, section: "Bill" },
  { name: "vendor_id", label: "Supplier", type: "select", options: vendors, required: true, section: "Bill" },
  { name: "vendor_ref", label: "Their reference", section: "Bill" },
  { name: "status", label: "Approval", type: "select", options: O.BILL_STATUS, required: true, section: "Bill", hint: "It posts to the ledger the moment it is approved" },
  { name: "bill_date", label: "Bill date", type: "date", required: true, section: "Bill", hint: "A date inside a closed month is refused" },
  { name: "due_date", label: "Due", type: "date", required: true, section: "Bill" },
  { name: "description", label: "Description", span: 2, section: "Bill" },
  { name: "subtotal", label: "Net", type: "money", required: true, section: "Amounts" },
  { name: "tax_rate", label: "Tax rate %", type: "number", step: "0.01", section: "Amounts" },
  { name: "tax_amount", label: "Tax", type: "money", section: "Amounts", hint: "Goes to VAT recoverable" },
  { name: "total", label: "Gross", type: "money", required: true, section: "Amounts" },
  { name: "vehicle_id", label: "Against vehicle", type: "select", options: vehicles, section: "Allocation" },
  { name: "trip_id", label: "Against trip", type: "select", options: trips, section: "Allocation" },
  { name: "file_path", label: "Document reference", span: 2, section: "Allocation" },
];

export const billPaymentFields = (bills: Option[]): Field[] => [
  { name: "bill_id", label: "Bill", type: "select", options: bills, required: true, span: 2 },
  { name: "paid_on", label: "Paid on", type: "date", required: true },
  { name: "amount", label: "Amount", type: "money", required: true },
  { name: "method", label: "Method", type: "select", options: O.PAYMENT_METHODS },
  { name: "reference", label: "Reference" },
  { name: "note", label: "Note", type: "textarea", span: 2 },
];

export const poFields = (vendors: Option[], vehicles: Option[]): Field[] => [
  { name: "po_no", label: "PO number", required: true },
  { name: "vendor_id", label: "Supplier", type: "select", options: vendors, required: true },
  { name: "status", label: "Status", type: "select", options: O.PO_STATUS, required: true },
  { name: "vehicle_id", label: "For vehicle", type: "select", options: vehicles },
  { name: "ordered_on", label: "Ordered", type: "date", required: true },
  { name: "expected_on", label: "Expected", type: "date" },
  { name: "received_on", label: "Received", type: "date" },
  { name: "subtotal", label: "Net", type: "money", required: true },
  { name: "tax_amount", label: "Tax", type: "money" },
  { name: "total", label: "Gross", type: "money" },
  { name: "notes", label: "Items and notes", type: "textarea", span: 2 },
];

export const quoteFields = (customers: Option[]): Field[] => [
  { name: "quote_no", label: "Quote number", required: true, section: "Quotation" },
  { name: "customer_id", label: "Customer", type: "select", options: customers, required: true, section: "Quotation" },
  { name: "status", label: "Status", type: "select", options: O.QUOTE_STATUS, required: true, section: "Quotation" },
  { name: "cargo_type", label: "Cargo", section: "Quotation" },
  { name: "origin", label: "From", section: "Route" },
  { name: "destination", label: "To", section: "Route" },
  { name: "issued_on", label: "Issued", type: "date", required: true, section: "Route" },
  { name: "valid_until", label: "Valid until", type: "date", required: true, section: "Route" },
  { name: "subtotal", label: "Net", type: "money", required: true, section: "Value" },
  { name: "tax_amount", label: "Tax", type: "money", section: "Value" },
  { name: "total", label: "Gross", type: "money", section: "Value" },
  { name: "decided_on", label: "Decided on", type: "date", section: "Value" },
  { name: "lost_reason", label: "If lost, why", section: "Value", showWhen: { field: "status", equals: ["rejected", "expired"] } },
  { name: "notes", label: "Notes", type: "textarea", span: 2, section: "Value" },
];

export const payrollRunFields = (): Field[] => [
  { name: "month", label: "Month", type: "select", options: O.MONTHS, required: true },
  { name: "year", label: "Year", type: "number", required: true },
  { name: "branch", label: "Branch", type: "select", options: O.PAYROLL_BRANCHES, required: true, span: 2 },
  { name: "notes", label: "Notes", type: "textarea", span: 2, placeholder: "Optional notes for this payroll run…" },
];

export const projectFields = (customers: Option[]): Field[] => [
  { name: "code", label: "Project Code", required: true, placeholder: "e.g. PRJ-001" },
  { name: "name", label: "Project Name", required: true, placeholder: "Project name" },
  { name: "customer_id", label: "Client", type: "select", options: customers, required: true, span: 2, placeholder: "Select a client" },
  // A plain number box: the currency is in the label, and blank stays blank.
  { name: "contract_value", label: "Project Value (AED)", type: "number", step: "0.01", placeholder: "0" },
  { name: "location", label: "Location", required: true, placeholder: "Project location" },
  { name: "starts_on", label: "Start Date", type: "date" },
  { name: "ends_on", label: "End Date", type: "date" },
  { name: "billing_type", label: "Billing Type", type: "select", options: O.PROJECT_BILLING, placeholder: "Select billing type" },
  { name: "status", label: "Status", type: "select", options: O.PROJECT_STATUS, required: true },
  { name: "supervisor", label: "Supervisor Name", span: 2, placeholder: "Project supervisor" },
  { name: "description", label: "Description", type: "textarea", span: 2, placeholder: "Project description…" },
];

export const bonusFields = (employees: Option[]): Field[] => [
  { name: "driver_id", label: "Employee", type: "select", options: employees, required: true, span: 2, placeholder: "Select an employee" },
  { name: "bonus_type", label: "Bonus type", type: "select", options: O.BONUS_TYPES, required: true, span: 2 },
  { name: "amount", label: "Amount (AED)", type: "money", required: true, placeholder: "0.00" },
  { name: "bonus_on", label: "Bonus date", type: "date", required: true },
  { name: "description", label: "Description", type: "textarea", span: 2, placeholder: "Optional notes about this bonus…" },
];

export const advanceFields = (employees: Option[]): Field[] => [
  { name: "driver_id", label: "Employee", type: "select", options: employees, required: true, span: 2, placeholder: "Select an employee…" },
  { name: "requested_on", label: "Request date", type: "date", required: true },
  { name: "amount", label: "Amount (AED)", type: "money", required: true, placeholder: "0.00" },
  { name: "reason", label: "Reason", span: 2, placeholder: "Reason for advance request…" },
  { name: "repayment_method", label: "Repayment method", type: "select", options: O.REPAYMENT_METHODS, required: true, span: 2 },
  { name: "notes", label: "Notes", type: "textarea", span: 2, placeholder: "Additional notes…" },
];

export const deductionFields = (employees: Option[]): Field[] => [
  { name: "driver_id", label: "Employee", type: "select", options: employees, required: true, span: 2, placeholder: "Select an employee" },
  { name: "deduction_type", label: "Deduction type", type: "select", options: O.DEDUCTION_TYPES, required: true, span: 2 },
  { name: "description", label: "Description", span: 2, placeholder: "Optional description for this deduction" },
  { name: "amount", label: "Amount (AED)", type: "money", required: true, placeholder: "0.00" },
  { name: "is_percentage", label: "Is percentage of base salary", type: "checkbox" },
  { name: "frequency", label: "Frequency", type: "select", options: O.DEDUCTION_FREQUENCIES, required: true, span: 2 },
  { name: "effective_from", label: "Effective from", type: "date", required: true },
  { name: "effective_to", label: "Effective to", type: "date", hint: "Leave empty for ongoing" },
  { name: "is_active", label: "Active", type: "checkbox", span: 2 },
];

export const salaryConfigFields = (employees: Option[]): Field[] => [
  { name: "driver_id", label: "Employee", type: "select", options: employees, required: true, span: 2, placeholder: "Select an employee" },
  { name: "base_salary", label: "Base salary (AED)", type: "money", required: true, placeholder: "0.00" },
  { name: "monthly_hours", label: "Standard monthly hours", type: "number", required: true },
  { name: "hourly_rate", label: "Hourly rate (AED)", type: "money", required: true, span: 2, placeholder: "0.00" },
  { name: "overtime_multiplier", label: "Overtime multiplier", type: "number", step: "0.01", required: true, span: 3 },
  { name: "standby_multiplier", label: "Standby multiplier", type: "number", step: "0.01", required: true, span: 3 },
  { name: "holiday_multiplier", label: "Holiday multiplier", type: "number", step: "0.01", required: true, span: 3 },
  { name: "payment_mode", label: "Default payment mode", type: "select", options: O.PAYMENT_MODES, required: true },
  { name: "effective_from", label: "Effective from", type: "date", required: true },
  { name: "notes", label: "Notes", type: "textarea", span: 2, placeholder: "Additional notes about this salary configuration…" },
];
