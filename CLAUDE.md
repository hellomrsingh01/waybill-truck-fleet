# Waybill — notes for future sessions

Freight operations SaaS for multi-partner haulage fleets. Next.js 16 + local
Supabase. See README.md for how to run it.

## Things that will bite you

**Ports are 553xx, not the Supabase default 543xx.** Another local Supabase
project (`tega-truck`) already holds 54321–54327. Do not stop it.

**Multi-tenancy is in the first migration and must stay there.** Every table
needs `tenant_id`, `unique (tenant_id, id)`, RLS enabled *and forced*, and
composite foreign keys `(tenant_id, x) references other (tenant_id, id)`.
`pnpm db:test` fails the build if a new table is missing any of it.

**Never pass a function from a Server Component to a Client Component.**
This has bitten twice, in two disguises:

- a formatter — so `StatTile` takes `format="money" | "int" | "pct" | "km"` as
  a string key instead;
- a **lucide icon passed as a component reference**, `icon={Banknote}`. An icon
  is a function, so it cannot cross the boundary. Pass the rendered element:
  `icon={<Banknote className="size-3.5" />}`. `ActionFormButton.icon` and
  `RowAction.icon` are typed `React.ReactNode` to force this.

The type checker and `next build` both pass either way — it only fails when
the page actually renders. So when checking pages, load each one and read the
log; a batch of navigations that only screenshots the last page will miss it.

**Seeding auth users requires the token columns set to `''`, not NULL.**
GoTrue scans `confirmation_token` and friends into non-nullable Go strings and
returns a 500 on sign-in otherwise.

**PL/pgSQL resolves every branch of a CASE expression**, so a trigger shared
across tables must read its date column via `to_jsonb(new) ->> col` rather than
naming `new.spent_on` in one branch and `new.received_on` in another.

**PL/pgSQL identifiers are case-insensitive** — a variable `T` collides with a
table alias `t`.

**A Postgres `date` is not a timestamp.** `new Date("2026-09-01")` parses as
UTC midnight, so on any box behind UTC it formats as 31 Aug — an expiry shows a
day early on every screen. `shortDate` / `fullDate` / `dateWithYear` in
`src/lib/format.ts` build the date from its own parts; never call
`new Date(str).toLocaleDateString()` on a date-only column.

**`<body>` needs its own `suppressHydrationWarning`.** Browser extensions
stamp attributes onto it before React hydrates — Grammarly writes
`data-gr-ext-installed` and `data-new-gr-c-s-check-loaded` — and React reports
each one as a mismatch. The directive only covers the element it sits on, never
its descendants, so the one on `<html>` (there for the theme class and
`data-sky`) does not reach `<body>`. Nothing in the app writes to
`document.body`, so this suppresses only other people's noise. Note that the
in-app browser runs no extensions, so this class of report is invisible to any
check made there.

**A hydration mismatch naming a prop that no longer exists is a stale
`.next`.** Turbopack's dev SSR cache does not always invalidate when a prop is
removed from a component that straddles the server/client boundary, so the
server keeps rendering the old shape while the browser runs the new bundle.
Removing `fontClass` from `LoginShell` left nine chunks under
`.next/dev/server/chunks/ssr/` still passing it. Before hunting for a logic
bug, `grep -rl "<the prop>" .next` — if it hits, the fix is `rm -rf .next` and
restart, not a code change.

**RLS lets a user see every profile in their own tenant**, so resolving the
current tenant must filter by `auth.uid()`. An unfiltered
`.from("profiles").select("tenant_id").single()` matches all of them and fails
with a misleading "not signed in". This bit once already.

**Never render a form error inside a scrolling modal body** — it lands below
the fold and the form looks silently broken. `Modal` takes an `error` prop and
renders it outside the scroll area, above the footer.

**Resetting state when a prop changes belongs in render, not an effect.**
`EntityForm` and `VoidDialog` compare a tracked `wasOpen` during render; doing
it in an effect paints one frame with the previous record's values and trips
the `react-hooks/set-state-in-effect` rule.

**A CASE whose branches are all string literals resolves to `text`**, and
Postgres will not implicitly cast that to an enum. `apply_bill_payment` needed
`(case … end)::pay_status`. The invoice equivalent only worked by luck, because
one of its branches was already typed.

**React 19 makes `<link rel="stylesheet">` suspend.** A stylesheet rendered
inside a component is a resource the nearest Suspense boundary waits on, so a
font CDN that is slow or blocked leaves the boundary showing its fallback
forever — the real content sits detached in the DOM with a zero-size rect,
which looks like a rendering bug and is not. Load fonts with `next/font`, which
self-hosts them, rather than linking a stylesheet from a page.

**Anything that must be right before the first paint goes in the root layout's
inline script.** That covers the app theme and the sign-in page's day/night
sky. A `<script>` rendered inside a React component runs on the server render
but *never* on a client-side navigation into that route, so it cannot be the
only mechanism. The sky also has `useSky`, which re-checks on mount and at each
06:00/18:00 boundary.

**Never read the clock during render** — `Date.now()` in a component body
trips `react-hooks/purity` and makes output depend on when a row renders. Let
the database compute it: `quotation_pipeline` exposes `days_left` and
`is_expiring` for exactly this reason.

**`toISOString()` converts to UTC first**, so on the 1st of a month in a
timezone ahead of UTC it yields the last day of the previous month, shifting
every period boundary. Use `isoDate`, `monthStart` and `daysAgo` from
`src/lib/format.ts`.

**The seed closes the books last**, after every document exists. The period
lock is real: a bill or payment dated inside a closed month is refused by the
database. Seeding a closed period first and backfilling into it fails — which
is correct, and is how this was found.

## The operator console (`/admin`)

A super admin is **not** a value in `user_role` and must never become one. A
tenant role is scoped to one tenant by definition; widening RLS so a role can
escape its tenant would hole the product's central claim. Instead:

- `platform_admins` — membership, RLS on with no policy, so no browser session
  can read it.
- `src/lib/supabase/admin.ts` — the *only* place the service-role key is used.
  Every function that touches it goes through `requirePlatformAdmin()` first.
  Never import it into a page, a tenant action, or anything a session reaches.
- Tenant RLS is untouched by any of this, and the isolation suite asserts it.

**Every operator action writes into the affected tenant's own `audit_log`,**
under the operator's name with a `(platform)` suffix — provisioning, status
changes, support access. Do not add an operator path that skips this.

`provision_tenant` seeds the chart of accounts, expense categories and country
defaults in one call. Country presets live in `country_templates`; add a row
rather than branching in code.

**Cancelling a company frees its subdomain**, by appending `-x-<8 hex of id>`
to the slug so the trading name can be sold again. That is why there is no
one-click un-cancel: `restoreTenant` has to *claim* an address, and the old one
may be gone. It offers the stripped name back and lets the operator pick
another if it clashes.

`restoreTenant` writes to `tenants` directly instead of adding an RPC like its
neighbours. That is deliberate: a security-definer function has to be applied
to every environment before the button works, and this button exists so that
restoring a company does not need a SQL console. The guarantees are unchanged —
`requirePlatformAdmin()` is the gate, `tenants_slug_guard` still refuses a
reserved subdomain and the unique index on `tenants.slug` still refuses a
collision. It sets the slug first and the status second, so a failure leaves
the company cancelled rather than live on the wrong address.

The first owner gets in one of two ways, chosen per company:

- **Email an invitation** (the default). They set their own password; the
  operator never sees it.
- **Set a password now**, for handing an account over on a sales call where an
  email round-trip would stall things.

The second option is only safe because of the half that enforces it. The
account is created with `must_change_password: true` in user metadata; the
middleware holds that user at `/reset-password` for every route until they
choose their own, and the reset page clears the flag **in the same
`updateUser` call** that sets the password, so the two cannot fall out of step.
Remove either piece and the operator is left holding a live customer credential
indefinitely — which is the thing the invite flow existed to avoid.

The password is never written anywhere but the auth table's hash. The audit
line records *that* one was set and that a change is required, never the value;
there is a check in the isolation work asserting no audit row or metadata
contains it.

The structural guard in `check_tenant_isolation()` exempts platform-level
tables **by name**. Add to that list only for genuinely platform-level tables;
anything tenant-scoped must carry `tenant_id` and force RLS, and the guard
exists to make that non-negotiable.

## The assistant

Two layers, and the split is deliberate. `src/lib/assistant/queries.ts` holds
read-only lookups; `intents.ts` maps the repeated questions onto them. Those
run with no API key — exact, instant, free — and they are also the tools Claude
is given, so a canned question and an open-ended one return the same numbers
rather than two versions of the truth.

Claude has **no write path and no cross-tenant path**: every tool goes through
the ordinary Supabase client under row level security, as the signed-in user.
Keep it that way — do not hand the model a raw SQL tool. To teach it something
new, add a query and an intent; it becomes available to both layers at once.

The page must stay honest about which layer answered (`via: "builtin" | "claude"`),
and must work without `ANTHROPIC_API_KEY` — saying so plainly rather than
pretending the question was understood.

Model and API shape come from the `claude-api` skill — read it before changing
the request. Current: `claude-opus-5`, adaptive thinking, a bounded manual tool
loop. All tool results for one assistant turn go back in a **single** user
message; splitting them trains the model out of parallel calls.

## The accounting ledger

Documents post themselves. Triggers on invoices, payments, supplier bills, bill
payments, approved expenses, fuel fills and driver float movements each call
`post_entry(...)` with a balanced set of lines. Do not add a page that writes
journal lines directly — extend the posting functions instead, so the ledger
stays derived from operations rather than parallel to them.

Two invariants, both enforced by `guard_posted_entry`:

- a posted entry must balance to the cent;
- a posted entry cannot be amended — `reverse_entry` writes a mirror entry and
  both remain.

Reports (`trial_balance`, `profit_and_loss`, `balance_sheet`, `vat_return`,
`account_ledger`) are derived from posted lines and store nothing. When adding
one, note that a date predicate belongs in `WHERE`, not in the `ON` clause of a
`LEFT JOIN` — there it does not filter, it only nulls the join, and every
out-of-period line still gets summed. That bug made "this month" show all time.

## The sidebar

Every page appears exactly once in `src/lib/nav.ts`, with the group it belongs
to until someone moves it. A person's saved layout is **merged onto** that
catalogue, never substituted for it — `resolveNav` drops what no longer exists
and appends what was never saved to its home group. Skip that and a page added
next month is invisible to everyone who has ever dragged anything.

Add a page by adding one line to `CATALOGUE` and its icon name to `ICONS` in
`nav.tsx`. The catalogue stores icon *names*, not components, because it is
read on the server and a lucide icon is a function.

`nav_preferences` is the one table whose policy is narrower than the usual
tenant rule: `profile_id = auth.uid()`, because a colleague has no business
reading — let alone rewriting — someone else's sidebar. The isolation suite
asserts both.

The sidebar has its own palette and its own face, both declared in
`globals.css`: `--color-nav-*` and `--font-nav` (Poppins). It is dark in both
themes, and its navy is warmer and lighter than the app's near-black ink, so
borrowing from the `ink` scale would either wash it out or bury it. Poppins is
minted once in `src/lib/fonts.ts` and the variable hangs on `<html>` — a second
`Poppins({...})` anywhere would download and serve the same faces twice.

The group heading is both the collapse toggle and the drag handle. That works
because of the 6px threshold below, and it is what keeps a long heading like
"Maintenance & Garage" on one line — a separate grip button took the width.

The sidebar carries **no borders** — drop targets read from the ghost under
the cursor, the source row fading, and rows shifting to open a gap. Note that
`border-transparent` would not have helped: `globals.css` sets
`* { border-color: var(--line) }` *outside* any cascade layer, and unlayered
CSS beats `@layer utilities`, so every `border-<colour>` utility in this app is
silently ignored. Control borders with `border`/`border-0`, not with a colour.

Two things dnd-kit needs and will not tell you:

- `DndContext` must be given a fixed `id`. Its accessibility ids come from a
  module-level counter that the server and client disagree about, which
  hydrates a mismatched `aria-describedby` onto every row.
- `PointerSensor` needs `activationConstraint: { distance: 6 }`, or a plain
  click on a nav item starts a drag instead of navigating.

Cross-group moves happen in `onDragOver`, not `onDragEnd`, so the destination
opens up under the cursor. And when a *heading* is dragged, collision detection
hands back whatever row was nearest rather than another heading — `groupOwning`
resolves that back to the group before reordering.

## Files

Trip paperwork lives in the private `trip-files` bucket, keyed
`<tenant>/<trip>/<uuid>-<name>`. Three things enforce that shape and all three
are load-bearing: a CHECK on `trip_attachments.path`, the storage policies
comparing `(storage.foldername(name))[1]` against `public.auth_tenant_id()`,
and `attachmentPrefix()` building the prefix server-side rather than trusting
the browser. **A bucket is a second front door** — tenant-perfect tables mean
nothing if the objects are readable, so the isolation suite tests storage too.

The browser uploads straight to Storage because a server action would carry the
file through a request body with a 1 MB default limit, which one phone photo
clears. Nothing is served by public URL; `signedUrls()` issues ten-minute links
so a URL copied out of the page stops working.

There is no delete policy on the bucket, deliberately — paperwork is the
evidence behind an invoice. Rows are voided and objects stay.

A `"use server"` module may export **only async functions**, which is why the
bucket name lives in `src/lib/buckets.ts` and not beside the actions that use
it. `next build` catches this; `tsc` does not.

Files travel outside `FormValues`: a `File` is not a column, and the form's
`afterSave(id, files)` hook runs once the record exists, because a trip has no
id to attach anything to until it is saved.

## Adding a field or a record type

Field lists live in `src/lib/forms.ts`, one function per record type, and are
shared by the create form and the edit form — they are the same array, so they
cannot drift. To make a new column writable, add it to that record's `cols`
allowlist in `src/lib/crud.ts`; nothing outside that list ever reaches the
database. `saveRecord` and `voidRecord` are the only writers for these tables.

## Where the product's argument lives

The partner ledger (`/partners`) and the audit trail (`/audit`). Append-only
history, dual-approval period close, and a database-level lock on closed
periods are the differentiator — they are schema commitments, not screens, and
a competitor with destructive updates cannot bolt them on. Do not soften them
for convenience.

Concretely: row menus say **Void**, never **Delete**, and voiding demands a
reason. `voidRecord` sets `deleted_at` and `void_reason`; there is no delete
path in `src/lib/crud.ts` and there should never be one. If a future feature
seems to need a hard delete, it does not — it needs a filter.

## Trips: who may do what

The money is on `trip_commercials`, not `trips`: owner and driver both sign in
as `authenticated`, so no column grant can hide a rate from one of them. Only
owner, partner and operations write that row, through `save_trip_commercials`;
the accountant reads it. An office create inserts the trip held
(`awaiting_approval`) and that one call releases it with the rate, so a failed
rate write leaves the trip in the approval queue, not live at zero.

`advance_trip` is the state machine: one legal next step, or cancel. A driver
stops at `pod_uploaded`; verifying, invoicing, payment and cancelling are the
office's. The stage, its `*_at` clocks and `detention_hours` change only while
`advance_trip` (or `mark_trips_invoiced`) has set its transaction-local flag,
because detention is billed from those clocks. `trip_next_state` and
`driverMayAdvance` in `trip-state.tsx` must agree.

`created_by` on trips, partner transactions and driver float is stamped by
the database from the sign-in (`stamp_created_by`) and cannot be rewritten. Do
not send it from the app, and give any new table with a creator the same
trigger rather than trusting the payload.

**An unset setting reads as NULL, and `not NULL` is NULL**, which an `IF`
treats as false. `current_setting('waybill.x', true) = 'on'` must be wrapped in
`coalesce(…, false)` or the guard silently waves every write through. This
shipped once for a few minutes; the isolation suite caught it.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
