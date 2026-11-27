# Waybill

Freight operations for multi-partner haulage fleets.

Built around the two things that actually break in a small trucking business:
the owner has no way to know where a trip stands except by phoning the driver,
and no way to verify what his partner recorded while he wasn't there.

---

## Running it

You need Docker running, plus Node and pnpm.

```bash
pnpm install
pnpm db:start     # local Supabase in Docker — first run pulls images
pnpm db:reset     # applies migrations and seeds 90 days of trading
pnpm dev          # http://localhost:3200
```

`pnpm db:start` prints the local keys. They are already in `.env.local`, which
is committed deliberately — they are the standard local development keys and
are not valid anywhere else.

| Service | URL |
| --- | --- |
| App | http://localhost:3200 |
| Supabase Studio | http://localhost:55323 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:55322/postgres` |
| Mailpit (outbound mail) | http://localhost:55324 |

Ports are in the 553xx range rather than Supabase's default 543xx, because
another local Supabase project was already using those.

### Sign in

There are **two separate sign-in surfaces**, deliberately.

Every demo account uses the password **`waybill123`**. Each sees a genuinely
different product, because role scoping is enforced in the database.

| Account | Role | What they see |
| --- | --- | --- |
| `satnam@waybill.test` | Owner, 60% partner | Everything, including the partner ledger |
| `ravi@waybill.test` | Partner, 40% | Identical figures to Satnam — that is the point |
| `ops@waybill.test` | Operations | Dispatch and costs, no partner ledger |
| `balwinder@waybill.test` | Driver | His own trips only. No rates, no invoices, no other drivers |
| `accounts@waybill.test` | Accountant | Reads the finances, changes nothing |
| `mechanic@waybill.test` | Mechanic | Workshop, fleet and fuel — no rates or invoices |
| `owner@gulfline.test` | A competitor's owner | A different tenant. Proves the wall |

And the platform operator, at **`/admin`** — a different account with a
different password, because it can create and suspend whole companies and
should not share a credential with a sales demo:

| Account | Password | What it can do |
| --- | --- | --- |
| `admin@waybill.app` | **`waybill-admin`** | Provision companies, change plans/roles, suspend or soft-cancel, invite owners |

This account is a member of **no tenant**. A super admin is not a role inside a
company, because a role inside a company is scoped to that company by
definition — widening row level security to let one role escape its tenant
would put a hole in the thing the product is selling. It lives in its own
`platform_admins` table, reaches the database through a separate service-role
path, and tenant row level security is untouched by it.

---

## What is built

**Operations** — a command centre (at `/` and `/dashboard`), an assistant, a
twelve-state trip lifecycle from created to paid with every transition stamped
with a time, a location and whoever moved it, plus the dispatch board, fleet,
drivers, customers and rate cards.

**Cost and revenue** — expenses with receipt-gated approval, the driver cash
float, fuel with per-vehicle anomaly detection, invoicing gated on proof of
delivery, receivables aging, maintenance, suppliers.

**Sales** — customers, a quotation pipeline with win rate and loss reasons,
invoicing, and revenue analysis.

**Purchasing** — suppliers, purchase orders, and supplier bills with approval
and payment.

**Accounting** — a real double-entry ledger: chart of accounts, journal, trial
balance, profit and loss, balance sheet, VAT return, and both agings.

**Governance** — the partner ledger, documents, traffic fines, compliance,
fleet reports, company settings and the audit trail.

**Platform** (`/admin`) — the operator console: provision a company and its
chart of accounts, expense categories and country defaults in one step, invite
its first owner, change plan and vehicle limits, change user roles, suspend /
reactivate, or soft-cancel (records kept, subdomain freed). Plans gate modules
(partner ledger, AI assistant, payroll, financial reports, etc.). Country
templates cover the UAE, Saudi Arabia, Oman, India and Pakistan.

Everything is editable. Twenty-one record types have create, edit and void:
vehicles, drivers, customers, rate cards, customer sites, trips, expenses, fuel
entries, work orders, documents, traffic fines, suppliers, partners, partner
ledger entries, driver cash movements, customer payments, accounts, supplier
bills, bill payments, purchase orders and quotations.

Beyond plain records: trips advance through their lifecycle, invoices are
raised from delivered trips and sent subject to the proof-of-delivery gate,
expenses and bills are approved, journal entries are posted and reversed, and
months are closed by partner approval.

Three things are worth looking at specifically, because they are where the
product differs from everything else in this category:

### Margin per trip

Open any trip. Revenue less fuel, expenses, driver pay attributable to that run,
and an apportioned share of the vehicle's depreciation and insurance. Computed,
never typed. Most operators this size know their monthly total and nothing
beneath it.

### Detention billed from the driver's own timestamps

The gap between *arrived at loading* and *loaded*, plus *arrived at unloading*
and *delivered*, is waiting time. Past the free hours in that customer's
contract it becomes a charge on the invoice automatically. The seeded data
recovers a few thousand dirhams of it — money most fleets never bill because
nobody wrote the arrival time down.

### Fuel measured against each truck's own baseline

Every vehicle builds its own litres-per-100km figure from odometer readings.
A fill that breaks the pattern surfaces. Three planted fills in the seed are
about 50% over — see **Fuel**.

### The books keep themselves

Open **Journal**. Around 115 of the 120 entries were written by the system, not
by a person: an invoice that is sent, a bill that is approved, a payment, an
approved expense, a fuel fill — each posts a balanced entry the moment it
becomes real. Five are manual, which is what manual entries are for:
depreciation, accruals, corrections.

Then open **Financial reports**. The trial balance ties, the balance sheet
balances, and the VAT return is output tax on account 2120 less recoverable
input tax on 1150. None of it is stored — every figure is derived from posted
journal lines, so a report and the ledger cannot disagree.

Two rules hold the ledger together, and both live in the database:

- **A posted entry must balance to the cent.** Try to post one that does not
  and the trigger refuses it.
- **A posted entry is never edited.** It is reversed, and both entries stay in
  the ledger — the same commitment the partner ledger makes, applied to the
  books.

### An operator who cannot act invisibly

Sign in at `/admin` and create a company. Four things are true of that console
by design, and the page says so on itself:

- **It cannot act inside a company invisibly.** Every action appears in *that
  company's own* audit trail, under the operator's name — provisioning,
  suspension, support access. A platform operator who could move around inside
  a customer's books unseen would undermine the promise the partner ledger
  makes.
- **It cannot hard-delete a company.** Soft-cancel keeps every record and
  releases the subdomain; suspend pauses sign-in without releasing it.
- **It cannot weaken tenant isolation.** It reaches the database on a separate
  path; row level security on the customer app is untouched by it, and the
  isolation suite asserts that a tenant user cannot even read the list of
  operators.
- **It cannot set or see a customer's password.** Owners are invited by email
  and choose their own.

### Owner invite email (Gmail / Google Workspace SMTP)

Invites use Supabase Auth (`inviteUserByEmail`), not a custom mailer in the
Next app. Point the hosted project's Auth SMTP at Gmail:

1. Google account → turn on 2-Step Verification → create an **App password**.
2. Supabase Dashboard → **Authentication** → **Emails** / **SMTP settings**:
   - Host `smtp.gmail.com`, port `465` (SSL) or `587` (STARTTLS)
   - User: your full Gmail / Workspace address
   - Password: the app password (not your normal login)
   - Sender name e.g. `Waybill`, sender email = that address
3. Save, then provision or **Invite owner** from `/admin` and confirm the mail
   arrives.

Personal Gmail is fine for demos (daily send caps apply). Google Workspace is
paid but better for a real `@yourcompany.com` from-address. For high volume,
switch Auth SMTP to Resend / SendGrid later — no app code change.

### An assistant that does not make things up

Open **Assistant**. The listed questions — which truck is costing money, who
owes us, what paperwork is about to lapse, where the partners stand — run as
ordinary database queries. Exact figures, instantly, at no cost, with no API
key. Answers are labelled *Direct query* so you can see which they are.

Free-text questions go to Claude, which is given those same queries as
read-only tools. It cannot write, and it cannot reach another company's data:
every tool runs through the ordinary client under row level security, as the
signed-in user, so a driver asking a question gets a driver's answer. If no
tool returns a figure, it says so rather than estimating.

That half needs a key. Put `ANTHROPIC_API_KEY` in `.env.local` and restart.
Without one the page says so plainly and the listed questions still work.

### A fine that finds its own driver

Open **Traffic fines** and add one. Enter only the plate and the moment it
happened, and leave the vehicle and driver blank: the system looks up which
trip was running on that plate at that time, attributes the fine to the driver
who was in the cab, and flips itself from *open* to *assigned*. Three of the
four seeded fines matched this way; the fourth is deliberately timed to a
parked truck and stays honestly unattributed.

---

## The partner ledger

The reason the product exists. A partnership where nobody can verify the books
does not need an expenses page; it needs a record that cannot be quietly
changed. So:

- **Nothing is ever deleted.** Every record's menu offers *Void*, never
  *Delete*: it asks for a reason, marks the row void, and leaves it in the
  audit trail under your name. There is no hard delete anywhere in the
  application — the generic writer in `src/lib/crud.ts` has no code path for
  one.
- **Every edit is kept** — old value, new value, who, when — in `audit_log`,
  which the app has no path to write over or remove.
- **Both partners see one set of figures.** There is deliberately no
  partner-specific view. A filter here would defeat the module.
- **Months close only when every partner signs.** When the last one approves,
  the profit share allocates to each partner's ledger and the month locks.
- **A closed month refuses writes at the database.** Not a disabled button —
  a trigger. Corrections go in as dated reversing entries, never as edits to
  history. Try changing a July expense in Studio and watch it be refused.
- **Unreceipted cash sits in its own bucket**, visible as a figure, so the
  argument stops being about anyone's memory.

---

## Tenancy

This is built as a product, not one fleet's app, so multi-tenancy is in the
first migration rather than retrofitted later.

- Every table carries `tenant_id`, with row level security **enabled and forced**
  so even the owning role cannot bypass a policy.
- **Foreign keys are composite** — `(tenant_id, customer_id)` references
  `customers (tenant_id, id)`. A plain `references customers(id)` would let one
  fleet's trip attach to another fleet's customer, and RLS would not catch it
  because the write is perfectly legal. This makes it a state the database
  cannot represent.
- Policies wrap the tenant lookup in a scalar subquery so Postgres evaluates it
  once per statement rather than once per row.
- Unique constraints are per tenant: `unique (tenant_id, trip_no)`.
- The tenant is resolved from the request host and never from a path, query or
  body. Locally there is no wildcard DNS, so it resolves to the seeded tenant.

```bash
pnpm db:test
```

Twenty-two assertions, run as the real signed-in users rather than as a
superuser — which would bypass RLS and make every check pass while proving
nothing. It covers cross-tenant reads, cross-tenant writes, role scoping inside
a tenant, and a structural guard that fails if any future table ships without
tenancy.

---

## Layout

```
supabase/
  migrations/     foundation · fleet · operations · finance · partners · rls ·
                  views · accounting · posting · finance-reports
  seed.sql        two tenants, 90 days of trading
  tests/          the isolation suite
src/
  app/(app)/      the application, one folder per module
  app/login/      sign-in
  components/ui/  primitives, modal, entity-form, crud, row-actions, toolbar
  components/     shell, charts
  lib/            supabase clients, crud writer, form definitions, formatting
  middleware.ts   session refresh, route guard, tenant resolution
```

Data is read in Server Components and written through Server Actions, so
queries run as the signed-in user and row level security — not application
code — decides what comes back.

**Forms are described, not hand-written.** `src/lib/forms.ts` holds a field
list per record type; `EntityForm` renders it into sections and `saveRecord`
writes it. Adding a field is one line, and the create form and the edit form
cannot drift apart because they are literally the same list.

**One writer, allowlisted.** `src/lib/crud.ts` is the only thing that writes
these tables. Both the table and every column are named there on the server, so
a crafted request cannot reach a column the module does not intend to expose.
Row level security is the backstop underneath.

## Commands

| | |
| --- | --- |
| `pnpm dev` | Development server on 3200 |
| `pnpm build` | Production build |
| `pnpm typecheck` | TypeScript, no emit |
| `pnpm db:start` / `db:stop` | Local Supabase |
| `pnpm db:reset` | Re-apply migrations and reseed |
| `pnpm db:test` | Tenant isolation suite |
| `pnpm db:types` | Regenerate `src/lib/database.types.ts` |

---

## Not built yet

Deliberately: the driver PWA screens (the data model and role scoping are ready
for them), storage-backed POD and receipt upload (paths are recorded, files are
not), WhatsApp notifications, the customer portal, the payroll run, subscription
billing, and bulk import from Excel. The feature
inventory these were scoped from lists them by phase.
