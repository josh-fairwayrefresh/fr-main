# Fairway Refresh Engineering Guide

## Document Status
- Status: Current engineering overview with retained Pilot 1.1 provenance
- The current engineering truth is owned by the subsystem documents listed in `docs/README.md`.
- Pilot 1.1 is an integrated product milestone, not a new firmware generation.

## Fidelity Mandate

==================================================
FAIRWAY REFRESH — FIDELITY MANDATE
==================================================

Before acting:

1. Establish current truth from the canonical Fairway repository. Confirm Git
   branch, HEAD, upstream and working-tree status. When canonical context has
   not yet been established for the active work context, read docs/README.md
   first, then read all current Major Engineering Documents:

   docs/ENGINEERING_GUIDE.md
   docs/Continuous_improvement_Kaizen_1.0.md
   docs/FIRMWARE_SPECIFICATION.md
   docs/HARDWARE_BOM.md
   docs/HARDWARE_ASSEMBLY_GUIDE.md
   docs/DEPLOYMENT_GUIDE.md
   docs/DEVICE_PROVISIONING_GUIDE.md
   docs/feature_backlog.md
   docs/UX_SPECIFICATION.md

   Retain and reuse established canonical context for bounded follow-up work.
   Freshly read a document only when the task needs canonical truth not already
   established in the active context or when relevant state may have changed;
   a new task or prompt alone does not require another full-document read.

2. Follow the README-defined owner-document hierarchy. Current tracked
   source/configuration is authoritative for implementation; owner documents
   are authoritative for their engineering decisions and requirements;
   CPO-confirmed physical/validation evidence is valid evidence. Surface any
   material conflict rather than resolving it by assumption.

3. Perform only the work explicitly authorized. Use the canonical Fairway
   workspace, established procedures and direct current evidence. Preserve a
   clean workspace and keep investigation, editing, build, flash, test,
   deployment, commit and push within their explicit authorization boundaries.

4. Before reporting completion, inspect the actual result and re-check Git
   state. Verify the work against current implementation and the relevant owner
   documents, then report what changed, what was validated, anything unresolved,
   and anything not performed.

If the task requires an unapproved engineering/product decision or encounters
a material conflict that direct evidence cannot resolve, STOP and report it
for CPO/Architect decision.
==================================================

This section is the canonical Fairway Refresh Fidelity Mandate. Its exact text is authoritative for Fairway engineering governance and must be preserved verbatim.

## Mandatory Architectural Reuse

Existing Fairway Refresh architecture and capabilities are the mandatory
starting point: understand, reuse, compose, and extend them through their
authoritative owners and interfaces, as governed by [Kaizen K-003](Continuous_improvement_Kaizen_1.0.md).
Replacement, duplication, or bypass requires demonstrated architectural
justification and explicit CPO approval. This requirement does not restrict
ordinary authorized defect correction or refactoring that preserves the
established architecture. Kaizen K-005 and the CPO's decision authority remain
unchanged.

## Product System Overview

The current end-to-end path is:

physical marker button → nRF9151 firmware → LTE-M → HTTPS → Cloud Run receiver → Firestore → Cart Operator web application.

Each physical marker has a permanent device identity and unique credential. The receiver validates identity and authentication, applies the course service and request rules, and persists accepted requests for authorized Cart Operators.

Anonymous permanent Driving Range bay-side pages also feed the same receiver,
existing request lifecycle and operator UI. They have no physical-device
identity or command path; operator access still requires normal authentication.

## Current Pilot Baseline

- Firmware milestone base: `6a19f83c5bd5d1d390efd937daa1c38c0e837eb0`. The incorporated `1.1_tempfix` and device-specific artifact provenance are owned by [the firmware specification](FIRMWARE_SPECIFICATION.md#purpose-and-current-baseline); this base is not an exact installed-image identity.
- Nordic NCS: 3.1.1; board: `circuitdojo_feather_nrf9151@1/nrf9151/ns`; application configuration: `prj_a.conf`.
- Firmware architecture: MCUboot + TF-M + non-secure application on the Circuit Dojo nRF9151 Feather.
- Current field-power design: regulated Voltaic V25/V50/V75 output to the Feather VBUS input, with the three-indicator button circuit. Current wiring and qualification boundaries are owned by the hardware documents.
- Historical Pilot 1.1 programming, credential activation and functional acceptance remain dated evidence, not current installed-image or runtime claims. The [current fleet handoff](DEPLOYMENT_GUIDE.md#version-6a-field-deployment-suspension-and-restart-2026-11-15) owns the latest CPO physical observations and validation gaps. Registry eligibility is not physical deployment proof.
- Prototype 4.0 uses common credential-free images with PSA-protected identity, production-signed autonomous OTA and authenticated running-version confirmation. FRB-0005 remains the operational `OTA-1.0-r4` (`1.0.0+4`) reference; source reference is tag `prototype-4.0-field-validated`. The capability-gate removal is deployed and all six devices are selectable, without implying uniform runtime validation. Version 6A for FRB-0001 is READY but suspended; it preserves credentials and requires no commissioning. See the [current deployment snapshot](DEPLOYMENT_GUIDE.md#current-deployment-and-ota-readiness); firmware behavior is owned by the [Firmware Specification](FIRMWARE_SPECIFICATION.md).
- The responsive Cart Operator release is live. The production deployment record does not establish authenticated physical-phone/Safari acceptance; that acceptance remains pending.

## Current System Boundaries

### Customer ownership decision (2026-11-15)

The CPO/Architect approved Customer as the sole authoritative ownership
boundary for data, assets, users, permissions and operations. Courses are
contextual attributes, not independent owners. This decision supersedes the
earlier Course-owned inventory and Course-entitlement architecture described
in dated implementation/release sections.

The authorized coherent increment provides Customer-owned menu and service
assets, moves cart inventory into that ownership boundary without changing
its accepted operational behavior, and adds an isolated restaurant menu.
The CPO clarified that the cart migration is administrative/governance only:
do not redevelop cart operations, redesign its dashboard or refactor its
operational workflows to accommodate the restaurant. Retain the established
cart implementation; limit cart changes to necessary ownership references,
register recognition and entitlement wiring.
The Architect's source review of `5d7692feeb141d5c664c3d221bcd2395c7e9b0ab`
identified that register-only ownership was insufficient. The local correction
relocates authoritative cart configuration and all active inventory collections
to `customers/{customerId}/assets/{assetId}` and service configuration/state,
events and reviewed corrections to `customers/{customerId}/services/{serviceId}`.
Assets explicitly reference their service; menus reference their cart asset;
requests and assigned devices/bays reference their Customer service.
Stable historical IDs, stock, sessions and operational algorithms are preserved.
Course records and identifiers remain location/reporting/history metadata,
not storage or authorization authorities.
Historical Course-path records are retained read-only after cutover. A
Customer maintenance marker fences compatible writers; verified recursive
copy and explicit activation establish a single serving owner. Customer-mode
operations never fall back to Course storage, including when an owner is
missing. The explicit legacy runtime is a pre-cutover bridge only, and refuses
Customers already transitioned. See the deployment owner's controlled
migration procedure. The [Recovery Guide](RECOVERY_GUIDE.md) owns operational
recovery and data-restoration decisions; deployment rollback and coordinated
migration execution remain with the deployment owner.
`user_access/{uid}` remains the single account-entitlement owner. Explicit
Customer-owned service-asset grants preserve each user's existing operational
access; Customer membership must not silently grant all services. Menu grants
are separate: a cart-menu grant permits its full existing inventory system;
a restaurant-menu grant permits its isolated menu dashboard. Course location,
timezone and historical attribution may remain context without determining
ownership or granting access.
Registering a public cart menu is optional for operating a cart service.
Existing service-asset grants continue to authorize that service's inventory
when no cart menu is registered; the menu bootstrap must not invent a menu,
alias, QR record or public route. If a cart menu is registered, its explicit
menu grant remains required for inventory access. A service grant does not
bypass a registered menu's missing grant or archived state.

Firebase Authentication owns sign-in identities and `user_access/{uid}` is
the single application-entitlement record. Admin user-directory grouping is
read-only and derives from validated access records plus the authoritative
Customer list; a grouping hint never grants authorization. Permanent account
deletion removes only the Firebase Authentication identity and its matching
`user_access/{uid}` record. Orphan cleanup removes only the remaining access
record. Preserve Customer-owned staff identities, requests, reports, and all
other operational history. Require explicit confirmation, reject self-delete
and protected system Admin deletion, and preserve at least one active global
Admin. Active global Admin access removal must use the existing Firestore
transaction boundary for the last-Admin check. Firebase Auth and Firestore
cannot be changed atomically: report partial failure explicitly and keep the
remaining directory state visible for normal reconciliation.

The [UX owner](UX_SPECIFICATION.md#customer-menu-register-and-restaurant-menu)
defines the approved product behavior. Implementation and local verification
do not establish deployment authorization by themselves. The coordinated
Customer-owned production promotion completed on 2026-11-16; execution
evidence is in the
[Deployment Guide](DEPLOYMENT_GUIDE.md#production-cutover-completed--2026-11-16).
The [deployment owner](DEPLOYMENT_GUIDE.md#production-change-safety) retains the
verified-backup and production-change gates for future changes. Do not repeat
that cutover or reopen the ownership decision without a new CPO authorization.

- Firmware, backend, web applications, build configuration, and canonical documents are in the `nfed` repository. The official Nordic SDK and matching toolchain are installed separately; build and deployment procedures are owned by `docs/DEPLOYMENT_GUIDE.md`.
- Device provisioning, registry lifecycle, and authentication requirements are owned by `docs/DEVICE_PROVISIONING_GUIDE.md`.
- Digital-system operational recovery, verified capabilities and recovery gaps
  are owned by the [Recovery Guide](RECOVERY_GUIDE.md). Production change safety,
  release verification and deployment rollback remain with the
  [Deployment Guide](DEPLOYMENT_GUIDE.md).
- Externally observable behavior is owned by `docs/UX_SPECIFICATION.md`.
- Current parts and physical wiring are owned by `docs/HARDWARE_BOM.md` and `docs/HARDWARE_ASSEMBLY_GUIDE.md`.
- Open, deferred work is listed in `docs/feature_backlog.md`. Superseded milestones and abandoned work are summarized, non-authoritatively, in `docs/archive.md`.
- Pilot 1.1 has no Health reporting, and the golfer demand window is fixed at five minutes.

### Persistent production environment and preservation

Fairway Refresh operates one persistent, integrated live production
environment. Engineering increments modify that environment only within their
explicitly authorized scope; they do not establish replacement production
environments.

Existing production functionality, data, configuration, interfaces,
dependencies, infrastructure, and required artifacts remain intact unless the
CPO expressly authorizes their modification or removal. This preservation
invariant applies across firmware, backend, web applications, infrastructure,
and integrations. A technical release mechanism may publish a complete
artifact or version, but it must preserve the accepted production system
outside the authorized change. A Git branch isolates source work; it does not
isolate production resources.

Infrastructure changes require explicit architectural consideration,
proportionate validation, and CPO authorization. Deployment procedures and
resource-specific preservation checks are owned by the
[Deployment Guide](DEPLOYMENT_GUIDE.md).

## Change and Validation Discipline

### Admin Button Activity Report review increment

The report is presented as the **Cart Request Performance Report** since
2026-11-03; module names, the API route and this heading are unchanged.

The bounded Admin report uses one model/counting owner,
`lib/button_activity_report.js`, with a read-only adapter for saved
`requests` (and current device placement only as a missing-label fallback);
since the 2026-11-02 layout revision it no longer reads receiver logs. `lib/button_report_pdf.js` consumes
that finished model; it does not query or recount. No ingestion pipeline,
reporting database, new account model, request writer or scheduled delivery
is introduced. Course-local receipt-time grouping is intentionally distinct
from Service History's completion-time grouping.

The [UX owner](UX_SPECIFICATION.md#admin-button-activity-report-review-increment)
owns selection, counting, coverage and output behavior. The
[Deployment Guide](DEPLOYMENT_GUIDE.md#admin-button-activity-report--implementation-review-2026-10-28)
owns the original isolated evidence and runtime permission rationale.
The [controlled production release](DEPLOYMENT_GUIDE.md#admin-button-activity-report-controlled-production-release---2026-10-28)
is live through merged PR #21 from
`5396b69366c8cbd64142fac1c0f0b8403295246d`: Admin and Hosting only, with
device-only legend labels and narrowly scoped runtime log/retention reads.
Actual authenticated report generation, access denials, exact-as-of
query/render reconciliation and preservation passed before closeout.
No operational data, service-state, entitlement or notification changes.

### Course-owned Driving Range QR request increment

Merged and released through PR #13 from integrated source
`db9001ecba79b88f6584a6d407de355dc0c63d75`. Monarch's independent production
Course and 52 bay-side identities are provisioned. The CPO authorized and
resumed the Course on 2026-10-30 using the existing authenticated operator
control; a controlled Bay 1A request was notified and completed. The
[current release record](DEPLOYMENT_GUIDE.md#driving-range-production-integration-and-controlled-release--2026-10-26)
owns deployed identities, exact entitlement additions, production installation
register/PDF, preservation and stock/assignment/Course-aware recovery.
Production uses normal operator authentication; both review sandboxes remain
unchanged. No Tony Lema operational staff was assigned to Driving Range.
The installed-sign PDF hash matched the published production PDF, so all
existing QR URLs remain unchanged. The activation and end-to-end validation
evidence is in the
[2026-10-30 operational record](DEPLOYMENT_GUIDE.md#driving-range-activation-and-installed-qr-production-validation-2026-10-30).

Product behavior is owned by [UX Specification](UX_SPECIFICATION.md#driving-range-qr-requests-review-increment).
The independent Course boundary reuses Customer/Course authorization, Course
selection, persistent service state and existing notification preferences.
`lib/course_operations.json` is the shared capability owner: legacy/missing
configuration means Cart; `driving_range` has no inventory, Cart KPIs or
physical-device capability. New Course creation validates explicit configuration;
ordinary editing does not convert an existing Course's operation.

Both sources persist in `requests`. `lib/request_lifecycle.js` is the single
transactional action owner for authorization, transitions and attribution.
Only physical requests create correlated COMPLETE commands. QR terminal
actions clear only the matching bay pointer. Opposite terminal actions conflict;
same-action replay preserves the first outcome and actor.

`lib/qr_requests.js` owns minimal public reads and atomic anonymous acceptance:
Course availability, per-bay outstanding pointer, immutable submission receipts
and request creation commit together. A receipt replay cannot create a new
request after completion. `qr_bays` owns permanent bay-side identity/configuration:
26 numbered bays each have independent A/B records and outstanding pointers
(52 URLs). Existing sandbox URLs remain side A; production uses a fresh
permanent 52-side register. New request/notification labels include
the side without rewriting historical snapshots.
Private nested receipts preserve acceptance identity. Short-lived server-side
rate counters limit each network/bay window; raw IP addresses are not persisted.
The ingress requires explicit enablement and a server-only HMAC rate key.
Static URLs are identifiers, not secrets or proof of physical presence.

Existing `course_service` owns availability and `operator_notifications` owns
Course preferences. The existing dispatcher handles device and QR creation;
no channel-preference layer or second delivery workflow exists. Delivery is
asynchronous with durable per-request/subscription attempts and browser collapse
identity, not a guarantee of exactly-once physical display.

Active Firestore listeners filter active status before retrieval with no
arbitrary cap. Course configuration excludes Range requests and service time
from Cart report aggregation. The shared operator screen hides Inventory and
Cart metrics for Range Courses, while APIs also exclude them from inventory
bootstrap/access. QR data and private controls remain deny-by-default in
Firestore Rules. Deployment and review limits belong to the Deployment Guide.
### Persistent cart inventory increment — production

The CPO accepted release preparation and authorized production publication on
2026-10-26 from reviewed head `545bcf2249b1c967a6062266ebd2057fe75c5bab`.
PR #12 is merged and its stock-aware Admin and production Hosting are released.
The [Deployment Guide](DEPLOYMENT_GUIDE.md#persistent-inventory-production-release--2026-10-26)
owns source/publication identities, full product-ID/field/column preservation,
authorization evidence and deployment rollback constraints. The
[Recovery Guide](RECOVERY_GUIDE.md#cloud-run-backend-services) owns operational
restoration using those constraints. No migration or
quantity-initialization write was performed. The public menu's On Cart filter
does not synchronize/prune operator inventory or archived records. After new
records exist, recovery must retain the stock-aware transaction/idempotency
owner; reverting to the pre-increment inventory writer is not compatible.

The CPO resolved readiness on 2026-10-23 and authorized a single coherent
increment from main `08aa2cf0cb7d16b7bb6ab6d5900f15712e5060bf`: persistent
nonnegative quantities, whole-unit sales, Customer operational staff, immutable
inventory audits and session-specific shift close. That initial authorization
was sandbox-only; the later production authorization above covered Admin/Hosting
only, not firmware, physical devices or artificial production transactions.
Product requirements are owned by
[the UX specification](UX_SPECIFICATION.md#persistent-cart-stock-staff-audits-and-shift-close).

Extend the existing inventory owner under the Course; one shared inventory is
the only supported scope. Keep its storage boundary localized so a future
Course-to-Cart hierarchy does not require competing balances now. Staff IDs
belong to a Customer, not Firebase Auth. Existing `user_access` remains the
sole login/Admin/Course entitlement authority. A small centralized operational
role policy initially permits both Cart Operator and F&B Management equally.
The same staff records hold explicit Customer-validated `course_ids`; both
operator and approver lists/actions use that assignment policy. Missing
assignments on legacy records preserve Customer-wide behavior without writes;
new records use explicit assignments (empty means none). Custom entry assigns
only the selected Course. Assignments grant no account access, never rewrite
historical attribution, and cannot block closing/retrying existing committed
work. The UX owner defines behavior; the Deployment Guide records publication
and authorized production population.

Balance/availability changes and their immutable attributed historical record
form one transaction. Missing quantities mean zero without moving legacy tiles.
Sales apply deltas against current On Cart stock; excessive sales reject, never
clamp or go negative. Sold Out always has zero quantity. Moving either On Cart
or In Inventory to Sold Out with remaining stock confirms a sale
of exactly the displayed units, using the same sale operation and idempotency
owner, with an expected stock revision checked inside its transaction. Normal
quick sales without this optional precondition retain concurrent delta semantics.
Stale remaining-sale confirmations require explicit refresh/reconfirmation;
positive stock in either source cannot bypass the sale via availability-only
writes. The shared sale operation accepts a Sold Out target only with an exact
remaining-unit count and expected stock revision; that bounded intent also permits
In Inventory as a source without allowing ordinary quick sales off cart.
Zero stock can change availability without a zero-unit sale.
Absolute stock edits use expected stock revisions.
Metadata autosaves cannot carry stale availability into this contract. Movement
to In Inventory preserves quantity; no restaurant balance or automatic-zeroing
adjustment exists. Stock totals and new audit snapshots select On Cart only,
binding confirmed immutable data to a coherent inventory revision. Historical
audits retain their original scope and contents.
An adjustment to zero only applies the On Cart-to-Sold Out transition for
On Cart products; restaurant-held stock remains In Inventory. Drag-and-drop
and selectors share the same attributed stock endpoint, including staff
selection/resumption and expected revisions. Conflicted moves refresh the
confirmed view before retry, rather than leaving an unrepeatable stale card.
One Pointer Events interaction owns mouse/touch/pen dragging, replacing native
HTML drag-and-drop. Pointer capture, a movement threshold and coordinate-based
column hit testing handle nested targets consistently. Only the visible
product-name/grip reserves touch gestures; other card areas retain scrolling.
Viewport-edge scrolling supports stacked columns. Cancellation and scope
changes clear the interaction; a completed drop calls the same availability
intent as the selector, including the remaining-sale confirmation. Adjacent
columns stretch to the full grid-row height so lower-tile horizontal drops
have a target even when the destination contains fewer products. Accepted
mouse drag regions suppress competing native text dragging. Browser-generated mouse/touch regression evidence is
distinct from synthetic handler tests and physical iPad/Safari acceptance.

The browser's current-view Excel (.xlsx) exporter consumes the same confirmed inventory
snapshot, visible-product filters and displayed Course-wide tally as the UI;
it has no mutation/shift API. Bootstrap/snapshot responses expose canonical
Customer names and Course timezone for report context. A Course-authorized
`GET .../audits` reads durable completed audit summaries for today plus the
preceding 13 Course-local dates, through the read time. A bounded single-field
timestamp query plus local-date filtering includes DST boundaries without a
new composite index. Historical approver names come from audit snapshots, not
the current directory. The exporter fetches this unfiltered history and places
it on a separately print-formatted Audit History worksheet; failure blocks
download explicitly. Inventory Report retains its one-page layout.
Exports explicitly name
their filter scope; pending or unresolved writes disable them, and changed
snapshot/submission context during generation rejects the download explicitly.
The ExcelJS writer is loaded only for export, writes untrusted text as literal
string cells and whole units as numbers, and owns readable report styling and
one-page landscape print settings. Its scoped UUID override uses the patched
CommonJS-compatible version; unrelated Firebase dependencies are unchanged.
One reusable
quantity input supplies direct entry and 48-pixel minus/plus buttons to stock
dialogs; stepping changes only the draft, never confirms a transaction.

Operational context is scoped to authenticated UID, browser operator session,
Customer and Course. One open shift per session/Course allows staff correction
before activity, requires close before a different operator after activity,
and closes only with a durable submitted USD total. Both selected staff
snapshots and authenticated UID are recorded. Stock/history commit together;
stable operation identities make lost-response retries and shift close
idempotent. Close-out entry opens an amount-bearing Are you sure? confirmation;
Cancel preserves the draft/name, and only confirmed successful close clears it.
Audits use the shared transaction/idempotency owner without a shift requirement:
their selected active approver and authenticated submitting UID suffice.
Submitting an audit never starts or marks a shift active; stock/catalog mutations
still require operator attribution. Uncertain outcomes remain explicit and
recoverable, not success.
Inventory alone renders selection/change/closeout controls. Requests consumes
the existing `InventorySession` owner in read-only mode: no staff-directory
dependency, UUID creation or management writes. The existing
`inventory-session:<UID>:<Customer>:<Course>` record holds the UUID, selected
shift cache, pending operation identities and dollar draft. There is no second
React shift projection or separate Requests session store. Scoped local change
events refresh consumers; server reads on mount/focus/pageshow are guarded by
scope, load lifetime and local revision. Mutation receipts merge into the latest
record only while their exact pending signature/operation identity matches.
Unmount never closes a shift. Confirmed close and recovered close clear context
atomically; stale reads/callbacks cannot overwrite newer local state.
Authentication's `AccountSignOutProvider` owns the sole Firebase sign-out call.
It composes the Inventory owner's read-only sign-out check over all recorded
Course sessions for the current UID in this browser session, using the existing
authorized session-shift endpoint. Pending operations and authoritative open
shifts direct the user to Inventory; status/storage failures are explicit,
not permission to sign out. Cancellation aborts the check, not a shift.
This is an application workflow safeguard, not a replacement for Firebase
authentication, an account-wide shift model, or a guarantee against externally
revoked/expired authentication or deliberately cleared browser storage.
Existing backend authorization, shift/session contracts, historical snapshots,
audit independence and report counting/rendering are unchanged.
Completed stock/audit submissions keep a synchronous intent guard until their
dialog closes, including post-commit refresh; late/repeated submit callbacks
cannot start a new attribution request. Session forms ignore submission when
neither selection nor close is open. A successful close clears chooser/context
and invalidates older in-flight session reads so they cannot resurrect the
closed identity. No new name prompt occurs until a subsequent attributed action.
The CPO's 2026-10-24 follow-up supersedes manual publication: the anonymous
menu transactionally reads the same committed Course inventory, selecting only
active On Cart products through one public-product allowlist (including nested
price projection). There is no second mutable menu projection or publication
pointer. Old published snapshots/metadata remain historical and unmodified,
not a serving source. Existing slug mappings and branded URLs are preserved;
other configured Course slugs use the same public route. Anonymous responses
are no-store; the public UI fetches only on page open/manual reload (or explicit
error retry), with no interval/focus refresh. Categories initially collapse and
expand only by selection. Scope-change/unmount cleanup aborts superseded
requests so older responses cannot replace current state. Retired
preview/publish endpoints explicitly return 410 without mutation or shift
activity, directing cached clients to refresh. Current publication identities
and release authority are owned by the Deployment Guide. No internal stock/staff/shift/audit data
enters the golfer menu.

K-001/K-002 readiness uses the CPO's resolved transitions rather than inventing
new behavior. K-003 assigns each capability one owner; K-004 focuses evidence
on lost responses, concurrency, authorization, audit revision coherence and
unchanged adjacent accepted behavior. No speculative permissions framework,
POS, offline queue, multiple carts, transfers or trend UI is introduced.

### Independent service groups sandbox increment

The `feat/independent-service-groups` increment is based on PR #8's
Architect-reviewed head `d33f86091673149479148c9d44d6582c95d7e105`, rather
than merged main, by explicit CPO authorization. It retains queue selection,
tab visibility, and their verification evidence. On 2026-10-23 the CPO accepted
the queue/category update and authorized merging PRs #7, #8, and #9 in
dependency order and production deployment after the Amenity Areas refinement.
PRs #7, #8, and #9 were merged in that order and published from merged main
`b3e1a53c47f5ffc52389666517876c5b1634e07d` on 2026-10-23; exact runtime
identities and verification are owned by the Deployment Guide. Production
verification is read-only; no request generation, reassignment, service
toggle, firmware, or physical-device action is authorized.

The existing `lib/course_service.js` owner resolves both groups. On-course
retains Course `service_suspension` and `service_events`; Amenity Areas uses
Course `on_premise_service.active` (missing means OFF) and a separate
`on_premise_service_events` stream under the same Course. The existing
operator Resume/Suspend endpoints accept optional `service_group`, defaulting
to `on_course` for cached clients. Transactions update only the chosen group's
state and record actual state changes; retried same-state actions do not add
events. This preserves independent concurrent toggles without modifying
reporting's On-course event queries or prior-event boundary.

Amenity Areas replaces the former On-premise / Driving Range display names throughout Admin,
Cart Operator, accessible labels, and confirmation prompts. Existing
`on_premise` identifiers remain unchanged; this is a presentation change,
not a data/API migration. Each category's short Suspend/Resume action and
status align beneath its headline in adjacent bounded control sets.

`fairway_backend/cloudrun_receiver/lib/service_categories.json` is the single
authoritative category definition and shared data interface. It separates
stable `id` from editable `display_name` for the two existing categories.
Backend service validation derives its identity constants from this file;
the frontend `src/lib/serviceCategories.mjs` exposes the same definitions to
Admin options and all generated Cart category text. Do not add parallel label
maps or category-name conditionals. Change display wording only in this owner
and rebuild/publish affected consumers; stored IDs, service fields/events,
assignments, and request snapshots are not renamed. No management screen,
runtime category configuration, additional categories, or framework is added.

Admin assignment/state APIs validate the device `service_group` enum; missing
device fields resolve to `on_course`. The Receiver uses only the authenticated
stored group for eligibility and snapshots it on new requests. Existing
requests and COMPLETE correlation are unaffected by reassignment. Assigned
devices, not requests, determine the dual-control read model. No schedules,
expiry, state migration, or firmware changes are introduced. The CPO's
2026-10-23 reporting decision for PR #9, owned by the UX specification,
accepts equal counting of both groups' completed requests in the existing
Course-wide KPIs against On-course-only Active Cart Hours. Cancelled requests
do not count as completions; the shared queue and History include both
groups. Calculations remain unchanged; no group filters, separate KPIs, or
reporting UI are introduced.

Follow the Fidelity Mandate above and the engineering workflow in `docs/README.md`. Inspect current source and the owning SoT before changing behavior. Preserve accepted tablet/desktop and device behavior unless an explicitly authorized change requires otherwise. Keep changes within scope, update the owner document, and validate both the changed behavior and adjacent accepted behavior. Stop for CPO/Lead Architect direction when evidence or authority is insufficient.

### Isolated development and remote review

The canonical GitHub repository is `josh-fairwayrefresh/fr-main`. Every
engineering task, regardless of size or type, begins on a dedicated scoped
branch from the accepted baseline; this includes features, defects,
documentation, and governance changes. Do not make engineering edits directly
on `main`. The local VS Code workspace is the active engineering environment;
GitHub is the remote source backup and review/promotion location, not the
production environment.

Establish clear goals, scope, readiness, and acceptance criteria using the
existing readiness, roles, and authorization rules in
[Kaizen](Continuous_improvement_Kaizen_1.0.md), not a competing approval process.
Development and testing use approved sandbox resources where needed; a branch
alone does not isolate production data, credentials, infrastructure, or
devices.

Within explicit authorization, develop, validate, commit, and push the branch;
expose in-progress work and evidence in a draft PR targeting `main`. Each
handoff identifies the repository, branch, full remote review commit SHA,
PR URL, validation evidence, and known gaps. The Lead Architect independently
examines actual remote changes and evidence at that commit. Address feedback
on the branch and identify subsequent commits for review.

Only validated, architecturally reviewed, CPO-accepted, explicitly
merge-authorized increments enter `main`. Publication is not acceptance and
does not authorize deployment, flashing, or production-data operations.
Spikes remain on their branches; separately accepted results may be
incorporated through this workflow. Give abandoned work a concise disposition
and preserve its branch as archived history; clean up disposable workspaces
and artifacts only within authorization. Main retains accepted product work,
necessary tests, canonical documentation, and concise operational records,
not disposable development artifacts.

### Field-safe readiness, validation, and release

Apply [Kaizen's existing Definition of Ready and role ownership](Continuous_improvement_Kaizen_1.0.md)
to each coherent increment: establish its product goal, scope, architectural
contracts and owners, dependencies, acceptance criteria, and material unknowns.
VSC owns ordinary design, decomposition, and verification within that scope;
these criteria do not create routine-step approval gates.

For a fielded product, make modularity and failure isolation testable. Identify
affected firmware, API, data, authorization, notification, and cached-client
contracts. Validate affected contracts in approved sandbox resources, including
old/new client-server combinations, concurrent/retried operations, partial
failures, and recovery. A module's passing tests alone do not establish an
end-to-end compatible increment. Report unavailable sandbox capabilities and
residual risks explicitly; do not substitute production experimentation.

The increment Definition of Done includes proportionate acceptance/regression
validation, exact source/configuration/artifact/environment traceability,
independent architectural review at the published commit, updated owner
documentation, residual risks, and CPO acceptance. Merge and operational
authorization remain separate. Release-specific rollout, observation, stop
conditions, and compatible deployment rollback are owned by
[the Deployment Guide](DEPLOYMENT_GUIDE.md#field-safe-release-readiness).
Operational recovery across services and their data is owned by the
[Recovery Guide](RECOVERY_GUIDE.md).

Before recommending a production deployment, the Lead Architect independently
assesses the complete proposed production effect, not merely the source diff or
feature-test results. The review establishes that production responsibilities
and resources outside the authorized scope remain preserved, using the
release-integrity evidence required by the Deployment Guide. This review does
not replace or combine the existing development, integration, deployment, and
production-validation authorization boundaries.

### CPO_stats_fix architecture — accepted and deployed

CPO_stats_fix keeps one operational owner for Course service state and
operator transitions. Resume sets service ON and Suspend sets it OFF; this
state is independent of schedules and expiry; only Resume changes persistent
OFF back to ON. Request eligibility reads that same state. Reporting consumes
the transition and request records and must never be a prerequisite for
accepting requests.

The Cart UI presents the reporting capability;
[the reporting module](../fairway_backend/cloudrun_receiver/lib/service_reporting.js)
owns KPI calculation and period aggregation. The production Admin
implementation removes Beverage Service Schedule from active Admin controls
and Course configuration APIs. It ignores schedule fields in older cached
payloads and does not read or write legacy schedule fields; existing stored
values remain untouched.
No schedule migration or PR #4 cutover machinery is introduced. Existing
request actions, permissions, notifications, device protocol, and firmware
remain unchanged. CPO_stats_fix was accepted and deployed to production on
2026-10-22; the release record documents retained pre-release identities,
the rollback behavior difference, and the custom-domain sign-in limitation.
The
[UX owner](UX_SPECIFICATION.md#cpo-stats-fix-reporting-requirements) owns
detailed behavior and acceptance requirements.
