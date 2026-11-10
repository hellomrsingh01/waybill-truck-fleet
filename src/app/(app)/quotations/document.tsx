"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { money } from "@/lib/format";
import { blankLine, lineAmount, type QuoteDraft, type QuoteLine } from "@/lib/quote-document";
import { saveQuotation } from "./actions";

export type QuoteClient = {
  id: string;
  name: string;
  legal_name: string | null;
  phone: string | null;
  email: string | null;
};

const NAVY = "bg-[#1b2a4a] text-white";
const GOLD = "text-[#b8860b]";
const RULE = "border-[#c4a35a]/70";

export function QuoteDocument({
  company,
  country,
  taxRate,
  taxLabel,
  clients,
  initial,
  readOnly = false,
}: {
  company: string;
  country: string;
  taxRate: number;
  taxLabel: string;
  clients: QuoteClient[];
  initial: QuoteDraft;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(!readOnly);
  const [totals, setTotals] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function patch(partial: Partial<QuoteDraft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  function pickClient(id: string) {
    const client = clients.find((row) => row.id === id);
    patch({
      customerId: id,
      toCompany: client?.legal_name || client?.name || "",
      toTel: client?.phone ?? "",
      toEmail: client?.email ?? "",
    });
  }

  function setLine(index: number, partial: Partial<QuoteLine>) {
    setDraft((current) => ({
      ...current,
      lines: current.lines.map((line, i) => (i === index ? { ...line, ...partial } : line)),
    }));
  }

  function setTerm(key: "terms" | "extraTerms", index: number, value: string) {
    setDraft((current) => ({
      ...current,
      [key]: current[key].map((term, i) => (i === index ? value : term)),
    }));
  }

  function save() {
    setError(null);
    start(async () => {
      const result = await saveQuotation(draft);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(result.message ?? "Quotation saved");
      patch({ id: result.data?.id, quoteNo: result.data?.quoteNo ?? draft.quoteNo });
      if (!draft.id && result.data?.id) router.replace(`/quotations/${result.data.id}`);
      else router.refresh();
    });
  }

  const subtotal = draft.lines.reduce((sum, line) => sum + lineAmount(line), 0);
  const tax = Math.round(subtotal * taxRate) / 100;
  const total = subtotal + tax;

  return (
    <div className="mx-auto max-w-[980px]">
      <style>{`@media print { body * { visibility: hidden } #quote-paper, #quote-paper * { visibility: visible } #quote-paper { position: absolute; inset: 0; width: 100%; box-shadow: none } }`}</style>
      <div className="sticky top-14 z-20 mb-4 flex flex-wrap items-center gap-2 bg-[var(--page)] py-2 print:hidden">
        <Link href="/quotations" className="inline-flex h-9 items-center rounded-md border bg-white px-3 text-[0.8rem] font-semibold tracking-wide text-slate-700">
          BACK TO LIST
        </Link>
        <div className="ml-auto flex flex-wrap gap-2">
          {readOnly ? null : (
          <button type="button" onClick={save} disabled={pending} className="h-9 rounded-md bg-emerald-600 px-4 text-[0.8rem] font-semibold tracking-wide text-white disabled:opacity-50">
            {pending ? "SAVING" : "SAVE"}
          </button>
          )}
          <button type="button" onClick={() => setTotals((on) => !on)} className="h-9 rounded-md border bg-white px-3 text-[0.8rem] font-semibold tracking-wide text-slate-800">
            {totals ? "HIDE TOTALS" : "SHOW TOTALS"}
          </button>
          {readOnly ? null : (
          <button type="button" onClick={() => setEditing((on) => !on)} className="h-9 rounded-md bg-amber-600 px-3 text-[0.8rem] font-semibold tracking-wide text-white">
            {editing ? "DONE EDITING" : "EDIT"}
          </button>
          )}
          <button type="button" onClick={() => window.print()} className="h-9 rounded-md border bg-white px-3 text-[0.8rem] font-semibold tracking-wide text-slate-800">
            PRINT
          </button>
        </div>
      </div>
      {error ? <p className="mb-3 rounded-md bg-crit-500/10 px-3 py-2 text-[0.85rem] text-crit-600 print:hidden">{error}</p> : null}

      <article id="quote-paper" className="bg-white px-8 py-7 text-slate-900 shadow-sm">
        <h1 className="font-display text-[1.7rem] font-semibold tracking-wide">{company}</h1>
        <h2 className="mt-6 text-center font-display text-[1.15rem] font-semibold tracking-[0.14em]">TAX QUOTATION / HIRE AGREEMENT</h2>

        <div className="mt-6 grid grid-cols-[auto_1fr_auto_auto] items-end gap-x-4 gap-y-2 text-[0.82rem]">
          <span className="font-semibold tracking-wide">REF:</span>
          <span className="text-slate-500">{draft.quoteNo ?? "Auto-generated"}</span>
          <span className="font-semibold tracking-wide">DATE:</span>
          {editing ? (
            <input type="date" value={draft.issuedOn} onChange={(e) => patch({ issuedOn: e.target.value })} className="border-b border-dotted border-slate-400 bg-transparent text-right outline-none" />
          ) : <span className="text-right">{draft.issuedOn}</span>}
          <span className="font-semibold tracking-wide">SUBJECT:</span>
          <div className="col-span-3">
            {editing ? (
              <input value={draft.subject} onChange={(e) => patch({ subject: e.target.value })} className={`w-full border-b border-dotted bg-transparent outline-none ${RULE}`} />
            ) : <span>{draft.subject}</span>}
          </div>
        </div>

        <div className="mt-6 grid gap-6 border-t border-slate-200 pt-4 sm:grid-cols-2">
          <Party title="FROM">
            <Field label="NAME:" value={draft.fromName} editing={editing} onChange={(fromName) => patch({ fromName })} />
            <Field label="TEL:" value={draft.fromTel} editing={editing} onChange={(fromTel) => patch({ fromTel })} />
            <Field label="MOB:" value={draft.fromMob} editing={editing} onChange={(fromMob) => patch({ fromMob })} />
            <Field label="EMAIL:" value={draft.fromEmail} editing={editing} onChange={(fromEmail) => patch({ fromEmail })} />
          </Party>
          <Party title="TO">
            {editing ? (
              <select value={draft.customerId} onChange={(e) => pickClient(e.target.value)} className={`mb-3 w-full rounded-md border bg-white px-3 py-2 text-[0.85rem] outline-none ${RULE}`}>
                <option value="">Select client...</option>
                {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
              </select>
            ) : null}
            <Field label="COMPANY:" value={draft.toCompany} editing={editing} onChange={(toCompany) => patch({ toCompany })} />
            <Field label="ATT.:" value={draft.toAttention} editing={editing} onChange={(toAttention) => patch({ toAttention })} />
            <Field label="TEL:" value={draft.toTel} editing={editing} onChange={(toTel) => patch({ toTel })} />
            <Field label="EMAIL:" value={draft.toEmail} editing={editing} onChange={(toEmail) => patch({ toEmail })} />
          </Party>
        </div>

        <div className="mt-5 flex items-end gap-3 border-t border-slate-200 pt-4 text-[0.82rem]">
          <span className="font-semibold tracking-wide">LOCATION:</span>
          {editing ? (
            <input value={draft.site} onChange={(e) => patch({ site: e.target.value })} className={`min-w-0 flex-1 border-b border-dotted bg-transparent outline-none ${RULE}`} />
          ) : <span>{draft.site}</span>}
        </div>

        <section className="mt-6">
          <div className={`${NAVY} flex items-center justify-between px-3 py-2`}>
            <span className={`${GOLD} text-[0.72rem] font-semibold tracking-[0.16em]`}>PRICE SCHEDULE</span>
          </div>
          <div className="flex gap-5 border-b border-slate-200 px-1 py-2 text-[0.8rem]">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={draft.showDhafra} disabled={!editing} onChange={(e) => patch({ showDhafra: e.target.checked })} />
              Show Al Dhafra Charge
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={draft.showMobDemob} disabled={!editing} onChange={(e) => patch({ showMobDemob: e.target.checked })} />
              Show Mob / Demob
            </label>
          </div>
          <div className={`${NAVY} grid grid-cols-[2.5rem_1fr_4.5rem_8rem_8rem_2rem] gap-2 px-3 py-2 text-[0.68rem] font-semibold tracking-[0.12em]`}>
            <span>NO.</span><span>DESCRIPTION</span><span>QTY</span><span>DURATION</span><span>RATE / UNIT (AED)</span><span />
          </div>
          {draft.lines.map((line, index) => (
            <div key={index} className="grid grid-cols-[2.5rem_1fr_4.5rem_8rem_8rem_2rem] items-center gap-2 border-b border-slate-100 px-3 py-2 text-[0.84rem]">
              <span className="font-semibold text-amber-700">{index + 1}.</span>
              {editing ? (
                <>
                  <input value={line.description} placeholder="Service or item description" onChange={(e) => setLine(index, { description: e.target.value })} className={`border-b border-dotted bg-transparent outline-none ${RULE}`} />
                  <input value={line.quantity} onChange={(e) => setLine(index, { quantity: e.target.value })} className="border-b border-dotted border-slate-300 bg-transparent text-center outline-none" />
                  <input value={line.duration} placeholder="e.g. Monthly" onChange={(e) => setLine(index, { duration: e.target.value })} className={`border-b border-dotted bg-transparent outline-none ${RULE}`} />
                  <input value={line.rate} onChange={(e) => setLine(index, { rate: e.target.value })} className="border-b border-dotted border-slate-300 bg-transparent text-right outline-none" />
                  <button type="button" onClick={() => patch({ lines: draft.lines.filter((_, i) => i !== index) })} className="text-slate-400">×</button>
                </>
              ) : (
                <>
                  <span>{line.description}</span>
                  <span className="text-center">{line.quantity}</span>
                  <span>{line.duration}</span>
                  <span className="text-right">{line.rate}</span>
                  <span />
                </>
              )}
            </div>
          ))}
          {editing ? (
            <button type="button" onClick={() => patch({ lines: [...draft.lines, blankLine()] })} className="mt-3 rounded-md border border-dashed border-amber-600 px-3 py-1.5 text-[0.8rem] text-amber-800">
              + Add Line Item
            </button>
          ) : null}
          {totals ? (
            <dl className="ml-auto mt-4 w-64 text-[0.85rem]">
              <Row k="Subtotal" v={money(subtotal)} />
              <Row k={`${taxLabel} ${taxRate}%`} v={money(tax)} />
              <Row k="Total" v={money(total)} strong />
            </dl>
          ) : null}
        </section>

        <TermList
          title="TERMS & CONDITIONS"
          terms={draft.terms}
          editing={editing}
          addLabel="+ Add Term"
          onChange={(index, value) => setTerm("terms", index, value)}
          onRemove={(index) => patch({ terms: draft.terms.filter((_, i) => i !== index) })}
          onAdd={() => patch({ terms: [...draft.terms, ""] })}
        />

        <div className="mt-5 flex items-end gap-3 text-[0.82rem]">
          <span className="font-semibold tracking-wide">VALIDITY:</span>
          {editing ? (
            <input value={draft.validityNote} placeholder="e.g. 7 days, Subject to Availability" onChange={(e) => patch({ validityNote: e.target.value })} className={`min-w-0 flex-1 border-b border-dotted bg-transparent outline-none ${RULE}`} />
          ) : <span>{draft.validityNote}</span>}
        </div>

        <TermList
          title="ADDITIONAL TERMS"
          terms={draft.extraTerms}
          editing={editing}
          addLabel="+ Add Additional Term"
          onChange={(index, value) => setTerm("extraTerms", index, value)}
          onRemove={(index) => patch({ extraTerms: draft.extraTerms.filter((_, i) => i !== index) })}
          onAdd={() => patch({ extraTerms: [...draft.extraTerms, ""] })}
        />

        <div className="mt-8 grid gap-8 border-t border-amber-700/40 pt-6 sm:grid-cols-2">
          <div>
            <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-slate-500">FOR {company.toUpperCase()}</p>
            <p className="mt-3 text-[0.8rem] text-slate-500">Authorised Signatory</p>
            <p className="mt-8 border-t border-slate-300 pt-2 font-semibold">{draft.signatory}</p>
            <p className="text-[0.68rem] tracking-wide text-slate-500">SIGNATURE & STAMP</p>
          </div>
          <div>
            <p className="text-[0.72rem] font-semibold tracking-[0.14em] text-slate-500">AGREED & ACCEPTED BY (HIRER)</p>
            <p className="mt-10 border-t border-slate-300 pt-2 text-[0.8rem] text-slate-500">Name & Designation:</p>
            <p className="mt-8 border-t border-slate-300 pt-2 text-[0.68rem] tracking-wide text-slate-500">SIGNATURE & STAMP</p>
          </div>
        </div>
        <p className={`${NAVY} -mx-8 -mb-7 mt-8 px-8 py-3 text-[0.8rem]`}>{company} · {country}</p>
      </article>
    </div>
  );
}

function Party({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className={`${GOLD} text-[0.72rem] font-semibold tracking-[0.16em]`}>{title}</p>
      <div className="mt-2 space-y-2 border-t border-amber-700/30 pt-2">{children}</div>
    </div>
  );
}

function Field({ label, value, editing, onChange }: { label: string; value: string; editing: boolean; onChange: (value: string) => void }) {
  return (
    <label className="grid grid-cols-[4.5rem_1fr] items-end gap-2 text-[0.82rem]">
      <span className="font-semibold tracking-wide">{label}</span>
      {editing ? (
        <input value={value} onChange={(e) => onChange(e.target.value)} className={`border-b border-dotted bg-transparent outline-none ${RULE}`} />
      ) : <span>{value}</span>}
    </label>
  );
}

function TermList({
  title, terms, editing, addLabel, onChange, onRemove, onAdd,
}: {
  title: string;
  terms: string[];
  editing: boolean;
  addLabel: string;
  onChange: (index: number, value: string) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
}) {
  return (
    <section className="mt-6">
      <div className={`${NAVY} px-3 py-2`}>
        <span className={`${GOLD} text-[0.72rem] font-semibold tracking-[0.16em]`}>{title}</span>
      </div>
      <ol className="mt-2 space-y-2">
        {terms.map((term, index) => (
          <li key={index} className="grid grid-cols-[2rem_1fr_auto] items-start gap-2 text-[0.84rem]">
            <span className="pt-2 font-semibold text-amber-700">{index + 1}.</span>
            {editing ? (
              <textarea value={term} rows={2} onChange={(e) => onChange(index, e.target.value)} className="w-full resize-y rounded-md border border-slate-200 px-2 py-1.5 outline-none" />
            ) : <p className="py-1">{term}</p>}
            {editing ? (
              <button type="button" onClick={() => onRemove(index)} className="rounded border border-rose-300 px-2 py-1 text-rose-500">×</button>
            ) : <span />}
          </li>
        ))}
      </ol>
      {editing ? (
        <button type="button" onClick={onAdd} className="mt-3 rounded-md border border-dashed border-amber-600 px-3 py-1.5 text-[0.8rem] text-amber-800">
          {addLabel}
        </button>
      ) : null}
    </section>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between border-b border-slate-100 py-1 ${strong ? "font-semibold" : ""}`}>
      <dt>{k}</dt><dd>{v}</dd>
    </div>
  );
}
