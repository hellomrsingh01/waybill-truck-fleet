/** Opening lines of a hire quotation. A new sheet starts with these; a saved
 *  sheet keeps whatever was written. */
export const DEFAULT_TERMS = [
  "Mob/demob charge will not be applicable if the duration is 12 Months or more.",
  "Working Hours: 10 Hrs Daily | 6 Days weekly | 26 Days monthly. During Ramadan: 8 Hrs Daily | 6 Days weekly | 26 Days monthly. Additional hours worked over 12 hours & on Fridays and Public Holidays will be charged at pro rata basis.",
  "Above Rental Rate will be applied even if machine works in less than maximum working hours for the same rate. (Deduction will be acknowledged only during breakdown & operator absence)",
  "General Maintenance & Breakdown: by Supplier | Site Insurance: by hirer / Customer.",
  "Supervision of Work: by Hirer/Customer | Fuel / Diesel: Hirer/Customer.",
  "All necessary gate passes / permissions inside site to be obtained by the Hirer.",
  "Driver / Operator: by Supplier | Food, Accommodation & Transportation: by Hirer/Customer.",
  "All our equipment is subject to availability and should be re-confirmed prior to confirmation of any orders.",
  "Supplier Standard operating terms and conditions will be applicable at all times.",
  "Payment Term: 30 days PDC from invoice date.",
  "Any additional requirements (Safety, Belts, Chain, Tools) can be provided with extra charge.",
  "As per Federal Decree Law no. (8) of 2017, 5% Value Added Tax will be added on the Tax Invoice.",
];

export const DEFAULT_EXTRA_TERMS = [
  "The hire will commence once the equipment has been delivered to your site security gate and equipment will be deemed off-hire when the equipment has been de-rigged and loaded on to transport and cleared from the site security gate. Any delays in transit, lack of documentation for clearance from the security or on site will be charged to the Hirer.",
  "The Hirer will be fully and completely responsible in respect of, and shall indemnify and hold the Lessor harmless against all claims by any person(s) whatsoever, for injury to any person(s) or damage to any property, caused by, in connection with, or arising out of the use of the equipment and in respect of all costs and charges arising therefrom.",
  "The Hirer should ensure that the equipment is used in a safe working environment and within its limitations to minimize all accidents/downtime while in operation under their supervision.",
  "All hires are subject terms and conditions as attached.",
  "On confirmation of order along with your LPO. Failure to do so will result in non-deliverance of equipment on schedule.",
];

export type QuoteLine = {
  description: string;
  quantity: string;
  duration: string;
  rate: string;
};

export type QuoteDraft = {
  id?: string;
  quoteNo: string | null;
  subject: string;
  issuedOn: string;
  site: string;
  validityNote: string;
  customerId: string;
  fromName: string;
  fromTel: string;
  fromMob: string;
  fromEmail: string;
  toCompany: string;
  toAttention: string;
  toTel: string;
  toEmail: string;
  showDhafra: boolean;
  showMobDemob: boolean;
  signatory: string;
  terms: string[];
  extraTerms: string[];
  lines: QuoteLine[];
};

export function blankLine(): QuoteLine {
  return { description: "", quantity: "1", duration: "", rate: "0" };
}

export function lineAmount(line: QuoteLine): number {
  const qty = Number(line.quantity);
  const rate = Number(line.rate);
  if (!Number.isFinite(qty) || !Number.isFinite(rate)) return 0;
  return Math.round(qty * rate * 100) / 100;
}
