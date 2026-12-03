# UX Specification — Fairway Refresh Pilot 1.1

## Authorized public sandbox review

The two isolated review sandboxes support ordinary-browser entry without
entering an email/password or following a private link. Anyone with their
operator URLs can operate the explicitly scoped test Courses. Automatic
anonymous Firebase sessions retain the existing non-Admin Course authorization,
operator attribution and per-browser notification preferences; they do not
grant production access. QR reviewers may switch between the synthetic Cart
and Driving Range Courses. Inventory reviewers are limited to the CPO TEST
inventory Course. Existing named sign-in remains available on protected routes.
Entry failures are explicit and can be retried by reload, never presented as
successful access. See the Deployment Guide for configuration and revocation.

## Purpose and scope

This document distinguishes current externally observable golfer, Cart Operator,
Inventory, and public-menu behavior from explicitly labeled approved future
targets. It excludes implementation details such as
GPIOs, timing constants, firmware modules, and backend transport mechanisms.
The CPO confirms FRB-0001 through FRB-0005 passed physical end-to-end testing.
FRB-0006's firmware replacement and credential activation are complete.
Subsequent field testing demonstrated a successful button request and COMPLETE
rearm, but intermittent LTE/HTTPS failures leave sustained reliability
acceptance pending.
Deployment evidence and environment-specific acceptance limits are owned by
`docs/DEPLOYMENT_GUIDE.md`.

## User-initiated Refresh App

Inventory and Cart Requests expose the same **Refresh App** control in their
topmost responsive banner row, immediately left of the role-appropriate Admin
and Sign out controls. It uses an 18-pixel circular-arrow icon, matching adjacent
header controls, with a 44-by-44-pixel touch target and no visible label.
Its accessible name and tooltip are both **Refresh App**; a busy state is exposed
while checking. One shared component owns the
network check, error presentation and same-URL reload. Refresh is never automatic.
It checks that the current application entry is reachable before reload and
rechecks workflow safety immediately before navigation. Failure leaves the
current application open with an explicit error.

The existing workflow owners supply safety state: request/service/notification
mutations, Inventory submissions, export and open Inventory editing, audit,
operator/closeout dialogs or moves prevent refresh until finished or cancelled.
All this account's browser-session Inventory records are checked by the existing
Inventory session owner; unconfirmed submissions in another Course and unreadable
session storage prevent refresh too. There is no separate version/session store.
An open shift alone does not block refresh or require closeout.

Refresh keeps the current URL, Customer/Course, authentication persistence,
operator session UUID, open shift, saved closeout draft, notification preferences
and subscription. It does not clear storage, sign out, close/reconcile a shift,
change service state, submit/cancel requests or unregister the push service worker.
Unsaved dialog edits are protected by requiring the dialog to be finished or
cancelled, not by silently discarding them.

On application startup, including after Refresh, the notification owner checks
the browser's current push subscription and re-registers it for every enabled
Customer/Course preference. The existing **Refresh App** icon initiates the same
reconciliation from its click handler before the application refresh proceeds.
An existing subscription is reused; when one is missing, the application
attempts creation if browser permission permits. Permission-sensitive recovery
is initiated directly by the Refresh click so installed browsers can apply
their user-gesture requirements. Recovery failures are reported through the
existing notification error message; pressing Refresh retries. No additional
recovery control or subscription-status display is added, and saved preferences
are never changed by recovery. A checked preference records the operator's
choice; it is not proof that a browser subscription is registered or
operational.

The entry page revalidates with Hosting on reload; fingerprinted assets retain
immutable caching. Existing pre-release installations must first receive this
increment once before they can expose its control. Automated standalone-mode
coverage is not physical iPad/Safari acceptance; the Deployment Guide records
that remaining device check.

Purpose of the button marker UX
-------------------------------
- Provide a simple, immediate way for a golfer in the field to create a service request.
- Give clear, unambiguous feedback to the golfer that a request was received, transmitted, and processed.

## Golfer Button and Indicator Behavior

Golfer-facing indicators: **orange** (SENDING), **green** (REQUEST RECEIVED), **red** (TRY AGAIN). Indicator hardware identity and wiring are owned by `docs/HARDWARE_BOM.md` and `docs/HARDWARE_ASSEMBLY_GUIDE.md` and are not duplicated here.

### 1. Idle
- All three indicators are off.
- The button is enabled for a new golfer demand event unless the marker is inside its five-minute demand window (below).

### 2. Initial valid press / transaction underway
- A valid press begins the bounded golfer transaction (existing hard 15-second budget, unchanged).
- Orange begins immediately as the golfer-facing acknowledgement and pulses while the transaction is unresolved.
- The button does not initiate additional requests while this transaction is unresolved; additional presses during the unresolved transaction do not create another service request or another transaction.
- Internal transport retries remain implementation detail and do not represent additional golfer requests.

### 3. Successful request
- When Fairway successfully accepts the service request, orange ends.
- Green performs a blink-blink indication, followed by approximately 5 seconds of solid green.
- Success means the accepted golfer service request is represented in the Fairway operator workflow/dashboard.
- Successful acceptance starts the fixed five-minute demand window, measured from the initial physical button press.

### 4. Failed request
- If the transaction reaches terminal failure within the 15-second budget, orange ends.
- Red performs a blink-blink indication, followed by approximately 5 seconds of solid red.
- A failed transaction does not start a demand window.
- After the failure indication completes, the button is enabled again; the next valid press begins a completely new bounded golfer transaction.
- There is no long retry lockout.

## Five-Minute Golfer Demand Window
The accepted product behavior uses a fixed five-minute duration.

For the Monarch Bay Pilot, the five-minute duration from the initial physical press is the operational proxy for presses attributable to the same golfer group at that marker. This is a pilot product assumption, not a claim that every group occupies every tee box for exactly five minutes; per-hole and par-specific windows are not introduced.

After the originating request has succeeded, any subsequent valid physical button press during the stable five-minute window:

- immediately gives the golfer green feedback;
- does not show orange;
- does not initiate another network service-request transaction;
- does not create another operator-facing service request;
- remains locally associated with the originating accepted transaction;
- increments the firmware-local repeat-press count by one.

The firmware-local window and count are implemented. Transporting a repeat press and persisting it against the originating request are not yet implemented. The approved persisted factual metric remains `repeat_press_count`; "Frustration Presses" is a possible Admin-facing product interpretation/KPI label, not the canonical stored event meaning.

Operator COMPLETE creates a best-effort command for the exact originating request. If the marker learns of and acknowledges that matching command while the window is active, it terminates the window early and returns to normal eligibility for a fresh golfer request. Until then, or if the command is missing, delayed, stale, expired, mismatched, or unreachable, the in-window behavior continues and local expiry remains authoritative. The device expires locally without relying on further backend communication; backend request expiry starts at receiver receipt and can outlast the local physical-press deadline by initial request transit time.

### Approved End-to-End Example

- T=0:00 Group A initial press → orange → Request A accepted → green → the five-minute window begins.
- If Request A is not completed, an in-window press gives immediate green and remains associated with Request A; after the local configured deadline, a later press follows the normal orange transaction path.
- Alternatively, if the operator COMPLETES Request A before expiry, the marker ends Request A's local window after learning of and acknowledging that exact matching command.
- The next valid press after that acknowledgement follows the normal orange transaction path and may create a fresh Request B before the configured deadline.

Request A may still be active when Request B is created; that is valid. The operator may have multiple legitimate requests from successive golfer groups at the same marker/hole in the queue simultaneously.

## Product / Data Semantics (Approved End-to-End Target)

- The canonical analytical demand unit remains one successfully accepted golfer service request.
- Internal transport retries and repeat presses within the originating demand window must not inflate service-request volume.
- `repeat_press_count` belongs to the originating accepted request. The cart operator does not need to see each repeat press as a new request or notification.
- How repeat presses are communicated from the marker and persisted against the originating request is an engineering/implementation decision, not specified by this document; see `docs/feature_backlog.md`.

## Driving Range QR requests (review increment)

**Released:** PR #13 is merged and published to production, including the
accepted A/B refinement and current inventory/staff integration. The CPO
authorized production activation on 2026-10-30; Monarch's Course now uses its
existing persistent Resume/Suspend state, and the current service is active.
Environment identities, verified production sign register and remaining
physical/browser-notification acceptance limits belong to the
[current release record](DEPLOYMENT_GUIDE.md#driving-range-production-integration-and-controlled-release--2026-10-26).
The heading's review-increment anchor is retained for existing document links.
The activation, preserved installed QR edition, and controlled Bay 1A
validation are recorded in the
[2026-10-30 operational record](DEPLOYMENT_GUIDE.md#driving-range-activation-and-installed-qr-production-validation-2026-10-30).

- Driving Range is its own Course asset under a Customer, alongside golf
  Courses such as Tony Lema. Each Driving Range Course has a property-specific
  bay count selected in Admin when its permanent register is established. The
  current transactional provisioning path supports 1–250 bays; each bay has
  independently identified A and B sides. Monarch Bay's existing 26-bay,
  52-side register remains unchanged and is not the shared-product default.
  INC-04 deployed configurable register creation and printable sign export,
  and explicitly communicates the supported 1–250-bay range. The production
  release is recorded in the
  [Deployment Guide](./DEPLOYMENT_GUIDE.md#inc-04-admin-customer-and-user-management--initial-production-release-2026-12-02);
  second-Customer qualification remains outstanding under B-08/B-12.
  Explicit immutable-at-creation `operation_kind: driving_range` configuration
  identifies it; names, email addresses and IDs never determine behavior.
  Missing operation configuration preserves existing Cart behavior.
- Existing Customer/Course access and Course selection govern both operations.
  The existing main-operator Course selector labels its operation choices
  **Cart service** and **Driving range service**; it is not a second selector.
  Production release extends existing authorized Monarch customer login
  accounts to both Courses without Admin grants or provider/password changes.
  Individual Course restrictions remain in the existing account-access owner.
  Tony Lema's five operational staff assignments are not extended to the range.
  Production operator entry requires normal authentication; public sandbox
  anonymous/passwordless review cannot provision production access.
  There is no additional Restaurant selector, user Service Type, role or
  service-specific permission. Existing Course notification checkboxes permit
  either Course, both or neither; a preference never grants access.
- The Driving Range Course uses shared Requests, select-any-request,
  Complete, Cancel and History. It has no Inventory or cart performance
  controls. Its persistent Resume/Suspend state is independent of other
  Courses. New Driving Range Courses start suspended until explicitly resumed.
  Suspension rejects new submissions; existing requests remain actionable.
- Customer Onboarding (Increment 2; production since 2026-11-12): each Customer
  card in Admin **Customers & Courses** has a readable **Add course** action.
  The Add course form requires an **Operation type** — **Cart service** or
  **Driving Range** — chosen once at creation; editing shows it read-only and
  the backend rejects any change. The form explains Driving Range's suspended
  start, suggests IANA timezones and rejects invalid ones before saving. A new
  Course appears immediately in every Admin Customer/Course selection.
- The main operator context is one authorized Customer/Course pair. Admins
  first select a **Customer** by name; the existing **Service** selector shows
  only that Customer's authorized Courses, using **Cart service** and
  **Driving range service** labels. Ordinary Customer users have no Customer
  chooser and retain their existing authorized Course scope. Both selectors
  derive solely from the existing authorized Course list, not a second
  directory or permissions model.
  Valid URL/deep-link pairs are preserved; a valid Customer-only link selects
  an authorized Course within that Customer. Changing Customer selects a
  valid Course there and updates the URL. Previous requests, History,
  inventory context and late dashboard responses must not cross that boundary.
  Context navigation is blocked during request, Resume/Suspend, inventory/
  staff and explicit notification mutations, including browser-history
  navigation. Selection alone never writes notification preferences or
  subscriptions, account entitlements or stored service state.
- Each permanently identified bay side has its own static Fairway-hosted URL.
  In the existing sandbox, the original 26 links remain side A and side B has
  26 additional links. Production uses each property's permanent register
  under its own Customer and Course, not copied sandbox identities. Existing
  Monarch Bay identities, URLs and installed signs remain unchanged.
  `qr_bays` remains the identity owner, with numeric `bay_number` and explicit
  `bay_side: A | B`. The
  anonymous mobile page uses the existing public bay availability response.
  Bay restaurant menu refinement (CPO-approved 2026-11-17; released
  2026-11-17, see the
  [release record](DEPLOYMENT_GUIDE.md#bay-restaurant-menu-and-cart-menu-header--production-release-2026-11-17)): every state uses the shared
  public-menu cream palette (`#f6f2e8` page, dark green text), including the
  surrounding viewport, regardless of the phone's light/dark setting. A
  compact banner at the top reads **"Bar and Restaurant service"** above
  **"At the {Course name}"** (same font, taken from the Driving Range Course
  display name in Admin) beside **"powered by"** and the horizontal Fairway
  Refresh logo. The Customer logo does not appear on this page.
  When service is suspended, the page shows only the banner, the message
  **"Sorry, we are outside of service hours."** and, at the bottom of the
  screen, **"You may close this window."** It exposes no request, menu or
  other service action. Missing or invalid availability fails closed without
  showing the active request flow. When service is active, a card below the
  banner asks **"Would you like a server from the restaurant to come and take
  your order?"** (about the size of the bay name), then the bay name, then the
  unchanged Yes/No buttons.
  No creates nothing and ends at **"No service request was sent."** followed by
  the ordinary text **"You can close this browser tab."** Yes confirms only
  server-acknowledged acceptance; after successful creation, the page displays
  **"Thank you!"**, **"A server will visit your bay shortly."**, and the
  ordinary text **"You can close this browser tab."** Request failures never
  display the success confirmation and retain the existing retry behavior.
  Confirmations remain visible until the golfer closes or navigates away from
  the tab; the page does not attempt script-initiated closure or automatically
  reload, redirect, or navigate away.
  Below the request card, a full-width bar **"Restaurant Menu | Order from
  Server only"** introduces the Customer's restaurant menu, rendered with the
  shared public-menu **BROWSE BY CATEGORY** grid (no menu, Course or Customer
  heading). The menu appears only when service is active and the bay's
  Customer has exactly one active restaurant menu in the Customer Menu
  Register; otherwise the bar and menu are hidden. The menu stays visible
  before the decision, while submitting/retrying, and after Yes or No until
  the tab closes. It is fetched once per page open and a menu failure never
  affects the request flow. The menu is view-only.
  No golfer login, order entry or payment is required.
- One outstanding request exists per bay side until Complete or Cancel;
  A and B can request independently. Public pages, new request snapshots,
  operator queues/History and notifications identify the full side, e.g.
  **Bay 9A** or **Bay 9B**, including golfer acknowledgement. Historical unsuffixed snapshots remain unchanged.
  Concurrent
  scans and repeated Yes acknowledge that request without another request or
  notification. A lost-response retry retains its original submission identity,
  including across reload, completion or suspension; it cannot become a fresh
  request. An explicit later submission after a terminal outcome can create one.
  Failed/uncertain responses remain visible and provide safe retry.
- QR requests are not devices. Their completion never generates a device
  command. Terminal races have one winner; repeated identical actions are safe,
  while an opposite terminal action reports the authoritative conflict.
- Active queues retrieve all authorized active requests independently from
  closed History; newer closed work cannot hide old active work behind a cap.
  Restaurant requests and service time do not enter Cart performance metrics.
- Public responses contain only bay number/side, Course display name, availability,
  the active Customer restaurant menu slug (only while available), or a
  minimal acceptance acknowledgement. Private requests, account access,
  staff, endpoints and operation receipts are not public.
- Admin generates printable signs from the authoritative Customer/Course bay
  register, not a client-supplied mapping or independent sign count. A
  register of N bays produces N US Letter portrait pages, one numbered bay
  per page with two codes: A on the left and B on the right, white
  background, strong contrast and comfortable printer-safe margins. A centered
  banner reads Fairway Refresh logo / AT / the Customer's configured logo,
  using approved assets without distorting their proportions; when no Customer
  logo is configured, the Customer name is shown. Below it, centered:
  **WANT FOOD OR DRINKS?** (larger headline), then
  **Use your [camera icon] and point it at the code to request a server.**
  (supporting instruction, centered across two lines with a drawn camera icon),
  then prominent side labels **BAY 1A / BAY 1B** through both sides of the
  configured final bay,
  each above its large QR with a four-module white quiet zone. No extra instructions, URLs or technical information
  appear on the signs.
- CPO-authorized Monarch testing checkpoint: sandbox review pages omit the
  **TEST — NOT FOR INSTALLATION** footer. The filename and download page
  explicitly identify sandbox URLs.   The existing Monarch installation register contains 52 side-specific
  destinations; its original 26 URLs remain side A. For each property,
  Admin's printable PDF uses the currently registered permanent production
  URLs. Exporting a PDF does not activate service, publish Hosting content,
  record physical sign placement, or assert print/scan acceptance. Physical
  placement and operational readiness remain CPO responsibilities. Existing
  sandbox review signs and destinations remain unchanged.

## Admin Button Activity Report (Review Increment)

Released through merged PR #21; the
[current deployment record](DEPLOYMENT_GUIDE.md#admin-button-activity-report-controlled-production-release---2026-10-28)
owns source/runtime identities, production verification and deployment rollback.
The [Recovery Guide](RECOVERY_GUIDE.md) owns operational restoration.
Existing global Admin authorization gates
**Admin → Reports → Customer → Course → date range → Generate → Download PDF**.
The selectors reuse Admin's existing Customer/Course directory; the backend
validates the Course's selected Customer parent before reading report sources.
Ordinary Customer accounts cannot call the report endpoint. No account,
entitlement, service state or operational data is changed; generation may only
add or refresh days in the Course weather register. The Admin Course form has a
**Location (City, ST)** field (for example "San Leandro, CA"), geocoded on save
and shown on the Course card with its coordinates; clearing it removes the
location. An unrecognized location is rejected with an error.

Since 2026-11-03 (CPO) the report is named the **Cart Request Performance
Report**: the Admin Reports heading, the PDF title and document Title, and the
downloaded filename (`cart-request-performance-…pdf`) all use that name. The
API route `/api/v1/admin/reports/button-activity` and this section's anchor
are unchanged. A separate Driving Range Request Performance Report is in the
[feature backlog](feature_backlog.md).

- **CPO layout revision (2026-11-02).** Dates run horizontally and
  Course-local time vertically, limited to **6 AM–9 PM**; any point outside
  that band is pinned to the nearest edge and still counted. Every point is a
  saved physical-button (`nrf9151`, `button_press`) request plotted at
  **receipt**, once per request: a solid dot is **Completed** (completed by the
  as-of boundary), an open circle is **Service suspended** (rejected with
  `service_suspended`), and an X is **Cancelled**. Open and other requests, and
  QR activity, are not plotted. Every series uses the shared request reporting
  eligibility rule, so Admin-excluded requests are omitted. Service-suspended
  requests have been saved only since 2026-10-30, so earlier dates show none.
  Cloud Logging is no longer read; there is no retention coverage, N/A or
  partial-day marker. This does not change Service History's completion-time
  metrics.
- The header is the bold navy title **"Cart Request Performance Report"**
  with one gray subtitle line, **"[Customer name] · [Course name] · [start] –
  [end]"** (Customer ID if no name is set), above a navy rule. A subtitle too
  wide for the page fails explicitly. It has no disclaimer or explanatory
  notes. The official Fairway Refresh horizontal logo (trimmed
  from `docs/logo_source_files/fairway-refresh/fairway-refresh-horizontal-transparent.png`)
  sits at the top right of the page.
- When the Course has a location, a line above each past or current date's
  cart hours shows that Course-local day's **average temperature from 9:30 AM
  to 5:30 PM** ("Avg 68°F", rounded; "Avg" and then "F" are dropped when
  columns are too narrow; the row is labeled "Avg temp" in the left margin)
  with a blue water drop when at least 0.01 in of precipitation fell from
  midnight to 5:30 PM Course-local time that day (Open-Meteo hourly amounts;
  half of the 5–6 PM hour counts); later evening rain does not mark the day. The average is time-weighted over the window from
  Open-Meteo hourly temperatures, linearly interpolated between hours.
  Values come from the Course weather register (Open-Meteo). A day whose weather
  could not be obtained shows "Avg —"; without a Course location, or if the
  register cannot be read, the line is omitted and the report still generates.
- Each date with a recorded total in the Course **Total Sales Register** shows
  that amount in bold whole US dollars, rounded to the nearest dollar with no
  cents (for example "$1,382" for $1,381.79), floating
  on the column's 8 PM line, above the markers on a light backing. Dates with
  no recorded total, future dates, or a register read failure leave the line
  blank; the report still generates.
- Each date column is shaded light, semi-transparent green for the periods
  service was ON, and a field above that column's counts shows that day's
  **cart hours** in service; the key gives the range total. Periods come from
  the On-course operator Resume/Suspend `service_events` stream (Amenity Areas
  transitions excluded). Time between a day's own Resume and a later Suspend
  on the same Course-local day counts. Where service was already ON at the
  start of the day (carried over, or, before the 2026-10-22 persistent-service
  release, a Suspend that expired at midnight without a Resume event, shown by
  a Suspend following a Suspend), that period starts at the day's first
  operator Complete or Cancel before the Suspend. Where service was left ON
  past the end of the day, that period ends at the day's last operator
  Complete or Cancel after the Resume. Without such operator activity the
  open-ended time is excluded. Rejected presses and Admin-excluded requests are
  not operator activity. A CPO-reviewed correction in the Course
  `service_days` register replaces a day's computed first start and/or last
  end (used once, for the 2026-10-17 opening at 9:38 AM). On the in-progress final day, service still ON counts
  through the report time. Hours use minute rounding and are shown to one decimal. These report hours
  can therefore be lower than the Cart KPI **Active Cart Hours**, which counts
  recorded service as-is. Future dates show no cart hours.
- The legend is by location, not device: each Hole or custom name has its own
  color, assigned in natural order within the report from an 18-color palette.
  Each point uses the `device_label` snapshot stored on its request at receipt,
  so a device moved during the range appears under each location it had, and
  replacement units at one location share its color. When a request lacks a
  snapshot, its `hole` is used, then the device's current registry placement
  if it is still at this Course, then its device ID. Totals for each category
  appear with their markers beneath the legend; each date column shows its
  completed, suspended and cancelled counts with the same markers.
  The primary visual anchor beneath the header is a row of four large tiles,
  each giving the range total with its marker: **Completed**, **Service
  suspended**, **Cancelled** and **Cart hours in service** (green swatch). The
  location colors form a compact **Button location** key in a light panel to
  their right, in two columns (three above 12 locations).
- Dates are 1–31 inclusive Course-local calendar days using its IANA timezone,
  including daylight-saving changes. The end boundary is the next local
  midnight, exclusive, or the generation as-of instant, inclusive, if earlier.
  Future-only ranges fail. Future dates within a selected range show no
  counts rather than zero.
- Every range, up to 31 dates, fits one landscape page without dropping
  records. As columns narrow, each label shortens consistently across the page
  ("5.1 cart hrs" to "5.1 hrs" to "5.1"; counts stack vertically; dates use
  two lines) rather than overlapping. Up to 18 locations are
  supported; excessive headings, labels or content fail explicitly rather than
  clip. The source cap is 20,000 requests with a 45-second read budget.
  Exceeding a practical limit returns an error asking for a shorter range,
  never a partial successful PDF. The current standard PDF font supports
  Latin-1 and common typographic punctuation; unsupported name characters are
  an explicit error, never silently substituted or emitted as unreadable
  labels. Counts use one consistent as-of Firestore snapshot and can change on
  subsequent generation after later completions, cancellations or exclusions.
- A query, metadata, ownership or permission failure is an error, never a
  zero-activity report. Changing inputs clears the downloadable result;
  stale/unmounted generations cannot replace the selected report. Download
  uses the already generated PDF without querying again.

## Cart Inventory Management and Golfer Menu (Approved Product Behavior)

The current implementation and deployment status are owned by
`docs/DEPLOYMENT_GUIDE.md` and `docs/feature_backlog.md`.

- There are exactly two application entry points: Cart UI and Admin UI.
  Inventory is a feature within Cart UI. Both use the existing Firebase Auth
  session; Inventory does not have a separate login.
- In Admin User Management, an existing Auth user can be granted global Admin
  access or scoped to one Customer with explicitly selected menu dashboards and
  request services. A menu grant authorizes its dashboard; a service grant
  authorizes that Customer-owned request service. Neither grant implies the
  other, and Customer membership alone grants neither. Course context does not
  define ownership or authorization. An account without valid grants is denied
  access. Fairway Refresh staff can use Admin, Cart, and Inventory across all
  Customers; customer users cannot access Admin. Email naming is not an
  authorization rule.
- The authoritative current settings are stored in `user_access/{uid}` as
  schema version 3: `admin`, `customer_id`, `menu_ids`, and `service_ids`.
  Existing schema-version-2 Course grants remain legacy records requiring
  explicit migration before editing; they are not silently converted or
  broadened. Technical validation and onboarding details are owned by
  `docs/DEPLOYMENT_GUIDE.md`.
- Whenever a global administrator opens or refreshes User Management, the
  Admin UI retrieves the complete Firebase Authentication directory from the
  Admin backend and reconciles it read-only with `user_access/{uid}` by UID.
  Each row is identified as **PROVISIONED**, **NOT PROVISIONED**,
  **CONFIGURATION ERROR**, or **ORPHANED RECORD**. An Authentication user
  without valid access remains unprivileged; an orphaned access record is
  shown without being automatically repaired.
- The directory groups validated global Administrators separately, then
  groups users by their identifiable Customer association and places records
  without a current Customer association under **Unassigned / Orphaned
  Records**. Customer groups are collapsible and display both Customer ID and
  name. Deactivated users and orphaned access records remain in their
  associated Customer group; grouping does not grant access.
- Only an explicit administrator **Save** action may provision or change
  access for an existing Authentication user. A successful Save refreshes the
  unified directory. If complete retrieval fails, User Management shows an
  error and retry action instead of presenting a partial list as synchronized.
- Customer Onboarding (Increment 2; production since 2026-11-12): **New user**
  creates a `username@fairwayrefresh.com` sign-in with an Admin-set initial
  password (12–128 characters, entered twice) and its access in one action.
  For another account, an Admin can **Reset password** (signing out existing
  sessions) and **Deactivate**/**Reactivate** it. A deactivated account is
  listed as **Deactivated**, keeps its access settings, and is denied sign-in
  and access (an already-open session's residual windows are recorded in
  the [release record](DEPLOYMENT_GUIDE.md#customer-onboarding--administration-increment-2-production-release-2026-11-12)). Admins cannot reset or deactivate their own or a protected
  system-administrator account, or deactivate the last active Admin. There
  are no email invitations or self-service recovery.
- A global Admin can permanently delete another Authentication account and
  its `user_access/{uid}` record, or delete an orphaned access record alone.
  Deletion requires explicit confirmation naming the account. The Admin UI
  prevents self-deletion and deletion of the last active global Admin; the
  backend enforces these protections and rejects protected system Admin
  deletion. Deletion does not remove operational staff identities, requests,
  reports, Customer data, or other historical records. If cross-service
  deletion is incomplete, the UI reports the failure and the directory
  reconciliation exposes the remaining state; no success is implied.
- The CPO accepted production User Management reconciliation and the
  Customer/Course user-access workflow on 2026-10-13. Customer-grouped
  presentation and permanent deletion were deployed through INC-04. The CPO
  accepted the delivered Admin presentation refinements; no separate
  user-deletion qualification exercise was performed or claimed.
- Course assignment is the shared entitlement for Cart Operations and
   Inventory. Inventory has no separate membership or user class. An assigned
   user can view, add, edit, move and archive products for
   that course; another course remains inaccessible unless separately assigned.
- One course-level catalog is shared across staff and carts. Each active
   product has exactly one state: **On Cart**, **Sold Out**, or **In Inventory**.
   Archived products are retained outside active inventory.
- Metadata edits save automatically. The persistent-stock sandbox increment
   below supersedes last-write-wins for stock/availability: stale quantity
   edits must not overwrite intervening sales, and metadata autosaves must not
   restore stale availability. Product changes retain account
   attribution and gain operational staff/shift attribution.
- Saved inventory automatically determines the public menu. Failed saves and
   unconfirmed/cancelled operations never appear as saved public changes.
- Anonymous golfers scan a stable Course QR URL and see the current committed
   On Cart products. Sold Out, In Inventory and archived products are omitted.
   The menu is read-only and
   does not support ordering, checkout, requests, POS, or quantity tracking.
- Public menu category badges use category-appropriate icons; the
   Non-Alcoholic badge retains the text "NA".
- Product name and category are required; subcategory, brand, description, and
   price are optional. Blank prices remain blank. Approved CSV imports begin On
   Cart and preserve accepted names/category relationships without fabricated
   details.
- The Inventory entry at `/inventory` is a feature within the Cart UI: it uses
   the same shared Firebase Authentication session and the same standard Cart
   login presentation as Cart Operations, with no separate Inventory login
   screen. It requires Firebase sign-in and an explicit assignment to the
   requested course, the same entitlement as Cart Operations; it does not
   require the Fairway staff class. Assigned customer users may enter Inventory
   from the Cart application's Inventory link. Course assignment does not
   grant Admin access. The Inventory header provides an explicit "Cart
   Operations" control that returns to Cart Operations without re-authenticating.
   A sign-in that completes while on `/inventory` always lands on Cart
   Operations first, never directly on Inventory, consistent with the
   two-application-entry-point architecture owned by `docs/DEPLOYMENT_GUIDE.md`;
   an already-authenticated session continuing a direct or Cart-banner
   Inventory visit is unaffected and opens Inventory directly as above.
- Inventory edits are sent to the backend and displayed as saved only after a
   successful response. Product fields autosave; availability can be changed
   with a state selector or drag-and-drop. The board refreshes from the server
   while open so other authorized staff edits become visible. The public menu
   automatically reflects saved active On Cart products; there is no separate
   preview/publish step.
- The Inventory dashboard title is **CART INVENTORY MANAGEMENT DASHBOARD**.
   The Customer name appears above and the readable Course name below it;
   internal Firestore IDs are not displayed. A horizontal category-filter row
   contains **All Products**
   followed by the active Course's top-level categories; selecting one filters
   products across all three state columns, and All Products restores all active
   products. There is no free-text product search or nested category navigation
   on the inventory board. Each category also has a small management trigger
   that opens a card showing the category name, its product count, and its
   subcategories, with a **Delete Category** action. Deletion requires an
   explicit "Are you sure?" confirmation naming the category, succeeds only
   for an empty category, is disabled in the UI and rejected by the backend
   for a category with any product, explains that products must be
   reassigned or removed first, never deletes a product, and refreshes the
   category filters on success.
- When a specific category (not All Products) is selected and its products
   include a subcategory, a second filter row appears directly below the
   category filters and above the unchanged three-column board, listing
   **All** plus that category's distinct subcategories with counts. Selecting
   a subcategory filters the visible products only; it does not change
   inventory data. Switching categories resets the subcategory selection to
   All.
- Catalog actions pair **Add Category** with **+ Add Product**. A clearly
   labeled **Golfer-View Menu** control for the selected Course opens its
   existing golfer-facing menu URL in an Inventory-controlled, full-screen
   in-app viewer on the right of the filters, matching the audit button's font
   and text size. The viewer provides a prominent accessible close control;
   closing it returns to the same Inventory screen and preserves its current
   state and operator session. The golfer-facing menu remains unchanged.
   **Confirm Inventory Audit** sits directly beneath Close out / Enter final
   sales inside the same bounded Sales Today/operator panel.
   If no slug is configured, explain that Admin must configure the link
   rather than link to a different Course. The three state
   columns remain the sole product organization; subcategory remains product
   metadata and does not create nested inventory groups.
- The optional Inventory price control is **Price ($)**. It converts a valid
   dollar amount to the existing `{ amount_minor, currency_code: "USD" }`
   representation. Blank remains null. Existing non-USD values are preserved
   unchanged while other fields are edited.
- Inventory automatically synchronizes from the server while open and when the
   browser regains focus. An open editor adopts server changes in untouched
   fields while preserving that user's active field edits; there is no manual
   Refresh control, edit lock, or conflict warning.
- The anonymous Course menu reads the current committed inventory through one
   public-field allowlist. Only active On Cart products appear; Sold Out,
   In Inventory and archived products are excluded. Categories, product counts,
   descriptions, prices and Last Updated reflect that coherent current state.
   The timestamp uses the Course timezone. Existing public links keep working;
   the menu reads current committed inventory when opened or manually reloaded,
   with no polling or focus-triggered refresh. Every category tile starts
   collapsed, including Canned Cocktails, and expands only on golfer selection.

Implementation/deployment status and the CSV pre-import review items are owned
by `docs/DEPLOYMENT_GUIDE.md` and `docs/feature_backlog.md`.

### Persistent cart stock, staff, audits and shift close

Status on 2026-10-26: CPO-accepted behavior was merged through PR #12 and
released to production Admin/Hosting after explicit release authorization.
Every existing product ID, metadata field, column and stored quantity survives
unchanged across On Cart, Sold Out and In Inventory, including archived records.
The public On Cart response is never used to replace, synchronize or prune the
operator's full inventory. Missing quantities read as zero,
without an initialization write or automatic movement; an existing On Cart
product remains On Cart, including on the public menu, until an explicit
authorized stock operation changes it. Production continues using ordinary
Firebase sign-in and existing account/Course permissions, never automatic
sandbox review entry. Release verification and deployment rollback are owned by the
[Deployment Guide](DEPLOYMENT_GUIDE.md#persistent-inventory-production-release--2026-10-26).
Operational restoration is owned by the [Recovery Guide](RECOVERY_GUIDE.md).

The CPO authorized this coherent increment on 2026-10-23, from accepted main
`08aa2cf0cb7d16b7bb6ab6d5900f15712e5060bf`, initially for sandbox review.
On 2026-10-24 the CPO accepted its current functionality and requested the
presentation refinement below within PR #12. A subsequent same-day CPO decision
supersedes explicit publication with an automatic current On Cart menu and
simplifies the sales header. Those initial sandbox decisions did not authorize
production; the separate 2026-10-26 release authorization superseded that limit
for Admin/Hosting only.

- **CPO-approved Inventory banner alignment (2026-10-28):** the CPO confirmed
  physical iPad/Safari validation completed and authorized commit, integration
  and production release. The approved desktop, iPad landscape/portrait and mobile
  prototype supersedes Inventory's enlarged stacked logo and dark banner.
  One Inventory header uses the same horizontal Fairway logo asset, white
  surface, thin gold accent and green navigation hierarchy as Cart Requests.
  Cart Operations returns to the scoped Requests page; Inventory is identified
  as the current page. Entitled Admin and guarded sign-out remain grouped on
  the right. Customer/Course identity, the existing combined Course selector,
  account email and Export sit in the context tier. Desktop/landscape use two
  tiers; up to 900 CSS pixels email/Export wrap below scope, and up to 740 pixels
  navigation sits below branding/account actions with stacked Course context.
  Names and email wrap without hiding controls; targets remain at least 44
  pixels tall. The horizontal logo replaces the prior 150%-sized stacked logo
  intentionally, as approved. No new Customer/service selection behavior or
  Inventory notification preferences are introduced. Export retains the same
  confirmed-view report contents, download and pending/unresolved submission
  protection. Sales Today/operator selection, closeout and audit remain in the
  existing workspace panel, without duplicated banner management controls.
- Sales Today sits horizontally beside Cart Inventory Management Dashboard
  on iPad/desktop. The same compact panel clearly identifies the selected
  operator and contains Select operator/Close out and submission recovery.
  The sales box is labeled "Sales Today" and shows only today's total units
  sold, not date, cart-stock totals or per-product details. Individual sales
  and product tallies remain durable and available to the existing export.
  After activity, the prominent shift button has two stacked lines:
  "Close out" / "Enter final sales". Final-sales entry, attribution, safe
  retry, failure retention and successful-close clearing are unchanged.
  Add Category and Add Product share one action row immediately above the
  category filters. Golfer-View Menu remains on the right of the filter row.
  Confirm Inventory Audit is directly below the close-out control inside
  the same bounded panel, not on the filter row.
  Preserve grouping
  on iPad; wrap rows cleanly on phones with no document overflow or reduced
  touch targets (44 CSS pixels minimum for these controls).
- Routine success commentary boxes are omitted: confirmed tiles, quantities,
  tally and shift identity convey successful changes.
  Actionable failures, stock conflicts, unknown submission outcomes and retry/
  recovery controls remain visible. Sale/loading/audit confirmations remain
  explicit. Obsolete Preview Draft/Publish Menu controls, instructions and
  publication-status messaging are removed.

- One shared cart inventory per Course uses the existing Course catalog.
  Inventory ownership remains bounded for a future Course-to-Cart hierarchy;
  there is no multiple-cart UI, separate restaurant balance or transfer model.
  Existing products retain metadata, price, categories and initial availability.
  Missing quantities display zero without initialization moving any tile.
- Each card exposes an editable nonnegative whole-unit quantity. Quantities
  persist across days and shifts; no automatic reset occurs. Direct edits are
  attributed adjustments, never sales. Stock changes and immutable historical
  events commit in one authoritative operation.
- Cart-stock totals select only On Cart products. Moving to In Inventory changes
  availability only: preserve the recorded quantity and do not manufacture an
  adjustment. In Inventory means restaurant-held products available to load,
  not a tracked restaurant stock balance. Loading either state into On Cart
  requires a positive Quantity and explicit confirmation, committed together.
  Both drag-and-drop and the availability selector support On Cart to In
  Inventory, without a Quantity prompt. If operator selection is needed, resume
  the same move after selection. Record an attributed availability event with
  unchanged quantity; remove the product from cart totals and later cart audits.
  The state and quantity survive reload. Adjusting an In Inventory product to
  zero must leave it In Inventory, not move it to Sold Out.
- Sold Out always means quantity zero. Moving either an On Cart or In Inventory
  product with positive quantity X to Sold Out, by dragging,
  keyboard movement or availability selector, asks:
  "Confirm that you sold the remaining X units of [product name]."
  Confirm uses the existing attributed sale operation to sell exactly the
  displayed remaining units, set quantity zero and move to Sold Out atomically;
  the Course-local daily sales tally updates. Cancel changes no stock,
  availability, sale history or shift activity. Bind the confirmation to the
  displayed stock revision: intervening sales/adjustments require refreshed
  quantities and another explicit confirmation, never a silent amount change.
  Uncertain responses retain the exact intended operation for safe retry.
  A zero-quantity product moves to Sold Out as availability only,
  without creating a zero-unit sale. Other non-sale availability changes do not
  invent adjustments; quantity-preserving In Inventory returns and confirmed
  positive loading onto On Cart are unchanged.
  Enforce this on the server as well as all movement controls. Ordinary quick
  sales remain restricted to On Cart; only an explicitly targeted, exact
  remaining-units, revision-bound sale permits In Inventory as the source.
  Existing positive Sold Out records are identified, never silently repaired.
  Authorized corrections of labeled sandbox test records are attributed
  adjustments to zero, not invented historical sales. No production repair
  is authorized by this increment.
- Inventory dragging uses the visible product-name/grip control for mouse,
  touch and pen through one shared interaction. Touch scroll remains available
  outside that grip; sale, quantity, edit and selector controls do not initiate
  dragging. A movement threshold, visible destination highlight and viewport-edge
  scrolling support deliberate drops, including stacked phone columns. Dropping
  on a column or its children uses the same attributed availability operation.
  Escape, browser cancellation and dropping outside columns do not mutate stock.
  The grip also supports selection followed by a labeled Move here button
  without requiring the availability selector. This is not a separate stock path.
  Adjacent columns span the board's full row height so horizontal drops from
  lower tiles land in the visible destination area, not a gap beneath a shorter
  column. On stacked phones, viewport-edge scrolling reaches other columns.
- A sale icon opens positive whole units sold, default one, and Confirm. Server
  transactions validate against current On Cart stock. An excessive sale is
  rejected without deduction or successful sale event, explaining that the
  quantity must be corrected first. Zero is the minimum; negative stock,
  overselling, silent clamping and oversell-confirmation paths are excluded.
  A sale/quantity edit that makes an On Cart balance zero moves it to Sold Out;
  replenishing Sold Out above zero restores On Cart. Initialization alone does
  not apply those transition rules.
- Sales, adjustments and cart-loading Quantity dialogs share visible minus/plus
  controls with at least 44 by 44 CSS-pixel targets and spacing, accessible names
  and direct numeric entry. Minimum is zero for adjustments and one for sales
  and loading. Buttons never submit a transaction; explicit Confirm remains
  required.
- The compact Course-local daily tally shows only total units sold across all
  sessions. Individual sales, product tallies and adjustments remain durable
  beyond the day; hiding header details does not delete records. Connectivity is
  required; failed/uncertain submissions never appear confirmed. Retried intended
  operations cannot duplicate deductions or durable records. Stale absolute
  edits require fresh review; metadata autosaves cannot overwrite stock/state.
- Export downloads a genuine Excel `.xlsx` workbook of the confirmed displayed inventory view:
  selected Customer/Course, explicit category/subcategory filters, displayed
  product names/availability/quantities, selected operator if any, revision,
  and export time in the configured Course timezone. Filtered reports are
  prominently marked as not the complete inventory. If the archived section
  is expanded, include those displayed rows and mark their separate scope.
  Include the displayed Course-wide daily product/unit sales tally and full
  On Cart total, explicitly not narrowed by product filters. Unsubmitted edits
  are excluded; export is unavailable during pending/unresolved submissions or
  failed inventory loading. Export does not require operator selection, make
  shift activity, mutate stock, confirm an audit or publish a menu.
  The manager-facing report has Customer, Course, Course-local export time and
  selected operator at the top, clear headings and product, category,
  availability and numeric whole-unit quantity columns. Two side-by-side tables
  keep a representative 58-product report readable on one landscape Letter
  page, with explicit print area, quarter-inch margins and one-page scaling.
  Preserve all report rows, archived scope and daily product tallies rather
  than truncating content to fit. Validate actual workbook contents and rendered
  one-page printing, not only page-setup flags. If confirmed data or submission
  state changes during workbook generation, require a fresh export.
  A separate **Audit History** worksheet reads completed durable audits for the
  selected Course's past 14 local calendar dates (today and the preceding 13
  dates, through export). Include the reporting period/timezone and each audit's
  Course-local date/time and historical approver-name snapshot, independent of
  current product/category filters. Show an explicit no-audits empty state.
  Use readable columns, repeated headings, margins and fit-to-width printing;
  history may span pages without shrinking the inventory report. Keep the
  Inventory Report worksheet's existing readable one-page print layout.
  History is an authorized read, not an audit/shift mutation; retrieval failure
  prevents download with an actionable error rather than presenting empty history.
### Daily BevCart Reports

The CPO-approved daily reporting extension belongs to the existing Customer,
cart service, inventory and performance-report owners. It does not introduce
another inventory ledger or change reporting calculations.

- Customer Admin provides **SEND DAILY REPORTS TO F&B DIRECTOR?** and a separate
  actual recipient email field. A system username is not an email address.
  Enabled settings require a valid email; existing Customers default disabled.
  Initial live enablement is limited to CUST-0001 after its recipient is configured.
- Each enabled Customer cart service gets its own report, using its service's
  Course-local timezone. Restaurant services are excluded. Customer/service
  ownership checks remain authoritative.
- Each successful shift close-out before 10 PM local time creates its own report,
  including multiple shifts on one day. Retrying the same close-out does not
  create another report. At or after 10 PM, close-out reports are suppressed.
  A 10 PM fallback includes inactive days, but is not created if a pre-10 PM
  close-out already triggered a report, even when that delivery awaits retry.
- Reports describe their exact trigger boundary, not the later generation or
  delivery time. Close-out captures use the Firestore transaction commit time;
  fallback uses exactly 10 PM local time. Both PDFs display the local snapshot
  time. Historical reads cover inventory, request outcomes, Customer/service
  context, service events/corrections and the existing sales/weather registers.
  Later edits cannot enter a captured report. Historical weather uses the
  register available at the boundary, not a subsequent external weather refresh.
- Attach the standard daily Cart Performance Report and the Inventory PDF
  together. Inventory includes every active product and daily product sales,
  independent of dashboard filters; it excludes archived product detail and the
  14-day audit worksheet. Historical sales of inactive/archived products reconcile
  only as an aggregate **Other items / Sales only**, not archived detail.
- The accepted Inventory PDF design uses the existing Fairway Refresh report
  logo, navy headings/rules, pale alternating rows, Course and Cart Operator
  context, units on cart and units sold, and two readable product tables with
  product-level **SOLD** quantities. Close-out uses **END-OF-SHIFT SNAPSHOT**
  and **QTY = RECORDED INVENTORY AT SHIFT CLOSE-OUT / SOLD = UNITS SOLD TODAY**.
  This is recorded stock, not a claim of physical audit. Fallback identifies
  a **10 PM SNAPSHOT**, not a shift-end audit; its Cart Operator context comes
  from active shift-name snapshots at that boundary (all distinct active names,
  or Not selected on an inactive day). Continuation pages preserve every
  row rather than truncate. The CPO accepted this design on 2026-11-29.
- The Excel export shares the official logo, navy/pale palette and readable
  headline/rule. Preserve its existing displayed/filtered scope, archive rows,
  Course-wide daily-sales section, numeric cells, print area and separate
  14-day Audit History worksheet; the narrower email-PDF scope does not replace
  the Excel export contract.
- Sender: `admin@fairwayrefresh.com`. Subject:
  **Fairway Refresh Daily Cart Reports**. Exact body:
  `See attached for today's cart reports:  1) Inventory; 2) On-course metrics.`
  Both valid PDF attachments are mandatory; never send a partial report.
- Delivery is durable and duplicate-safe. Preparation and definite rate-limit
  failures retry; exhausted or permanent failures alert Fairway Refresh
  administration. An interrupted/uncertain Gmail send is held for manual
  review, not automatically resent. A disabled Customer or changed recipient
  blocks a previously queued delivery rather than silently redirecting it.

Source integration and automated validation are distinct from production
operation. Stage 2 deployment, actual inbox acceptance, alert delivery and
CUST-0001 activation completed on 2026-11-30; the
[deployment owner](DEPLOYMENT_GUIDE.md#stage-2-production-activation--2026-11-30)
owns the dated release evidence. The
[recovery owner](RECOVERY_GUIDE.md#daily-report-snapshot-and-delivery-recovery)
owns exact-snapshot retention and uncertain-send handling.

### Staff attribution and shift close-out

- Admin's Customer register contains a staff directory with stable person IDs,
  free-text names, and Cart Operator / F&B Management roles. Both roles have
  equal operational rights through one policy. These are operational identities,
  separate from Firebase users; adding a name grants no login or Admin access.
  Staff have explicit `course_ids` within their owning Customer. Admin's existing
  staff editor assigns Courses; the operator and audit-approver pickers show only
  assigned active staff for the selected Course. Empty assignments mean no
  Courses. New Admin-created staff default to no assignments if omitted; custom
  operator entry adds an active Cart Operator assigned only to its source
  Course. No name is automatically assigned to another Customer or future Course.
  Legacy records without `course_ids` retain Customer-wide behavior without
  a migration; the editor labels that legacy scope and saves explicit selections.
  Course IDs are validated under the owning Customer. Server-side shift
  selection, new stock/catalog operations and audit approval enforce the same
  assignment policy, including stale clients. Removing an assignment blocks new
  actions, but does not prevent an existing shift closing with its original
  attribution or resolving an already-committed operation's exact retry.
  Name/role/assignment edits never rewrite historical sales, shifts or audit
  snapshots. Stable staff IDs and existing operation receipts make creation
  retries duplicate-safe; no login accounts or account permissions are involved.
- Inventory's Sales Today panel is the sole interface for operator selection,
  name correction and shift closeout. Cart Requests displays that same
  session/Course operator name read-only, with no selection, change, opening,
  closeout or inventory-retry controls. It does not create an operator identity
  or require staff-directory loading. Requests remain actionable without a
  selected operator or a successful operator-status read.
  Selection is isolated from other browser sessions/accounts and Customer/Course contexts. The first inventory
  action requiring operator attribution without a selection prompts and resumes
  that action; audit submission is expressly exempt. One shift is active
  per operator session and Course. Before inventory activity, the name can be
  corrected freely; after activity, selecting a different person requires
  successful shift close. Operational records preserve selected staff snapshots
  and the authenticated submitting UID.
- Application account sign-out is separate from inventory shift closeout.
  Every account sign-out control, including Admin and access-status screens,
  checks this authenticated browser session's recorded Course sessions against
  the existing server shift owner. An open shift or unresolved inventory
  submission prevents sign-out and links to the correctly scoped Inventory
  page for recovery/closeout; switching to another Course or Driving Range
  does not bypass this check. Sign-out never closes a shift or clears
  reconciliation, attribution or retry state. No open shift and no unresolved
  submission permit normal account sign-out. Read/storage failures explicitly
  prevent unverified sign-out; the operator can stay signed in or retry.
  Cancelling a delayed status check cannot sign out later.
  Existing browser-session storage/UUID persistence is retained across
  same-tab navigation, reload and browser session restoration; this does not
  introduce account-wide shifts or cross-tab identity sharing.
- An explicit audit says "Record your cart inventory at the start and end of a shift."
  Its backcheck displays and snapshots only current On Cart products, independent
  of filters, excluding Sold Out, In Inventory and archives. Revision details
  remain internal to stale-confirmation protection, not the explanation.
  Select an active Customer staff approver assigned to this Course
  and require: "Confirm you are authorized to approve this inventory count audit."
  Commit a coherent immutable snapshot, approver and submitting account, revision
  and authoritative timestamp. Concurrent changes invalidate the reviewed
  revision and require reconfirmation. Later product/staff edits cannot rewrite it.
  Historical audits are not rewritten to the new scope. Successful audit
  submission closes the dialog without triggering operator selection. The
  selected approver, authorization checkbox and Confirm audit suffice even with
  no operator selected. Record approver and submitting Auth account without
  requiring, starting, locking or altering an operator shift solely for an audit.
- Shift close accepts a nonnegative USD total in dollars, stores exact cents and
  attribution, and supports multiple shifts per Course/local day. Submission
  follows an **Are you sure?** step showing the exact entered dollar
  amount. Confirm uses the existing duplicate-safe close operation; Cancel
  returns to the entered amount without closing or clearing the operator. Only
  success closes that session's shift and clears its name. Failure or uncertainty
  preserves the name and amount, with idempotent retry/recovery. Stock, daily
  sales, other sessions and history are unaffected. Successful close leaves
  Not selected and no dialog, including after delayed refresh or repeated
  completion callbacks. Only a subsequent user-initiated attributed action
  prompts for a name; completed work never resumes a new action implicitly.
  Closeout is available in Inventory whenever a name is selected, including
  before stock/catalog activity, so an otherwise idle open shift does not
  trap account sign-out. Before activity, a separate Change operator control
  preserves free name correction. Audit approval remains independent.
- Successful confirmed changes into/out of On Cart automatically change the
  golfer menu, including a sale/adjustment that moves zero stock to Sold Out.
  Saved public-facing metadata for On Cart products also appears automatically.
  Failed, cancelled, stale or unconfirmed operations do not change public data.
  Public reads use one coherent transaction over committed inventory, not
  asynchronous copies or older publication snapshots. Concurrent transactions
  and exact idempotent retries cannot replace a newer menu with older state.
  One authoritative public-menu field allowlist excludes quantities (including
  nested price fields), staff, sales, shifts, audits and other operational data
  from anonymous API responses as well as visible content. Existing snapshot
  records may remain as history but are never a serving source. No POS/payment processing,
  offline queue, trend screens, speculative role framework or physical-device
  changes are included. Accepted request queue, service categories and request
  KPIs remain unchanged.

## Cart Operator Push Notifications (Source behavior and dated physical validation)

- **CPO-approved responsive notification strip (2026-10-28):** one
   `NotificationSetup` owner presents the title and Course preferences in page
   flow immediately below the existing Requests banner, never as a floating
   desktop overlay. Desktop and iPad use a 56 CSS pixel single row for the
   standard two-Course example: title, Course label then checkbox, next Course
   label then checkbox. Compact widths up to 740 CSS pixels place the title
   above full-width Course rows, with right-aligned checkboxes, readable
   14-pixel labels and at least 44-pixel tap targets. Long names and additional
   authorized Courses wrap rather than clip or disappear.
   The approved references are the compact desktop, iPad portrait/landscape
   and stacked mobile prototypes. Permanent permission/installation subtitles
   are removed. Focusing or tapping a preference reveals relevant capability
   guidance only when needed; unavailable unchecked preferences remain
   disabled, with their labels keyboard-focusable for explanation. Explicit
   mutation errors remain visible. There is no new notification dismissal or
   automatic preference change. Subscription recovery uses the existing Refresh
   control, honors browser permission and installed-app requirements, and does
   not request permission on page load.
   The accepted banner, request, operator, Inventory and account flows are
   unchanged. Deployment identity is owned by the Deployment Guide.
- The Cart Operator installs Fairway from Safari as an iPhone Home Screen web
   application, signs in with an approved Fairway account, and independently
   enables new-request notifications for each authorized Course.
- The saved notification preference belongs to the authenticated user and
   Customer/Course pair. It is separate from browser/device notification
   permission; disabling one Course does not disable Cart access or another
   Course's preference.
- On startup, `NotificationSetup` checks and re-registers the current browser
   subscription for each enabled Customer/Course. The existing **Refresh App**
   click starts the same reconciliation before reloading. Existing subscriptions
   are reused; a missing subscription is created when browser permission allows.
   The Refresh click initiates permission-sensitive work directly in its user
   gesture. Recovery failures use the existing notification error message and
   can be retried by pressing Refresh again. There is no separate recovery button
   or subscription-status interface. The checkbox remains the saved preference,
   not proof of subscription registration or notification presentation; recovery
   never changes preferences or unnecessarily replaces an existing subscription.
- Accepted source sends one visible notification per newly accepted request for
   each active subscription for the originating Customer/Course whose saved
   notification preference is enabled. Delivery does not perform a per-request
   user-access lookup. Application authentication, authorization of subscription
   registration and preference management, and the saved notification preference
   remain separate controls. Changing Course access does not automatically
   deactivate an existing push subscription; access management remains an
   explicit account-management responsibility. A received button press while
   its assigned service group is suspended is durably recorded in the existing
   `requests` collection with `status: rejected`,
   `rejection_reason: service_suspended`, and the service state observed at
   receipt. The receiver keeps its service-unavailable failure response to the
   marker; the existing request-created notification workflow sends one
   identified push per stored rejected request to eligible active subscriptions,
   without requiring an active operator shift or service to be ON. A suspended
   press opens the same fixed five-minute demand window on its rejected record:
   firmware retries and repeat presses from that marker within the window,
   including concurrent deliveries, create no further record or notification
   and still receive the service-unavailable failure response (identifying the
   original request as a duplicate). An operator clearing the rejected request,
   window expiry, or service resuming ends that suppression; a press after
   resume follows the normal active-service path. It respects
   the saved preference and browser/device permission behavior. The request card
   and notification identify **Request Rejected — Service Suspended**; the
   notification links to the originating Course and request.
- Push delivery failures are asynchronous and do not block Cart Operations.
- Tapping the notification opens or focuses the authenticated Fairway
   application at the originating request and course. Accepted requests remain
   actionable through the normal operator workflow; rejected requests remain
   non-actionable.
- A press suppressed by the marker's active demand window does not
   produce another request or notification.
- Physical production acceptance on 2026-10-01 confirmed one notification for
   one authoritative request, successful deep-link focus, and no notification
   for an in-window duplicate press.
- Per-user/per-Course preference controls and request dispatch eligibility are
   covered by automated regression tests; their environment deployment status
   is owned by `docs/DEPLOYMENT_GUIDE.md`.

## Cart Operator Application (Accepted source behavior; deployment limits)

The October 1 acceptance below is dated evidence, not proof that every later
source change is deployed. In particular, configured custom-location display
was validated in source but was absent from the last-inspected Hosting artifact.
See the [latest-known deployment alignment](DEPLOYMENT_GUIDE.md#alignment-register)
and [open defects](feature_backlog.md#material-readiness-items).

- The logged-out Operator, Inventory, and Admin entries use the full
   responsive browser/PWA surface without a simulated phone or device bezel.
   Cart Operator sign-in is primary on `/` and is the identical standard Cart
   login shown at `/inventory`; both are one shared customer-facing
   experience with no separate Inventory login. `/admin` is the distinct
   Admin UI entry point, with an unobtrusive Admin Login link from the
    standard Cart login and a Cart Login link back from Admin. Inventory
    navigation returns to Cart Operations and preserves the authenticated
    session. All entry paths use the same Firebase Authentication session and
    preserve the intended route through sign-in.
- The Cart header identifies the selected authorized Customer and Course by
   readable names. Dashboard refresh preserves that identity; if a display
   name is unavailable, the UI shows an explicit unavailable label rather
   than `null` or `undefined`.
- The application is a full-surface, landscape-iPad-first responsive workspace. The responsive phone-layout release is live; authenticated physical-phone/Safari usability and CPO mobile acceptance remain pending as recorded in `docs/DEPLOYMENT_GUIDE.md` and `docs/feature_backlog.md`.
- **CPO-approved Requests banner refinement (2026-10-28):**
   after approving the three-format visual prototype, the CPO explicitly chose
   its revised iPad banner as the reference and authorized the associated iPad
   visual changes. This supersedes the earlier requirement to preserve the
   previous live iPad banner pixel-for-pixel. Its subsequent authorized
   deployment/integration is recorded in the Deployment Guide; design approval
   alone is not deployment authorization.
   One Requests banner renders the same brand/navigation/context hierarchy
   at every width, with no device-specific business logic or duplicated views.
   The existing horizontal Fairway logo, warm white surface, green navigation
   and thin gold top accent identify the workspace. Requests/History lead;
   Inventory is a separate destination followed by the entitled Admin control
   and guarded account sign-out. Below, the Customer eyebrow and prominent
   readable Course name precede read-only operator attribution, authorized
   Customer/Service selectors and separate service status/actions.
   Desktop and landscape iPad use the two-tier composition. At intermediate
   widths the service controls wrap below scope; compact widths up to 740 CSS
   pixels put account actions beside branding, Requests/History and Inventory
   on the next row, then stack Course/operator, scope and service rows.
   Breakpoints are content-driven, not iPad/aspect-ratio detection.
   All banner controls retain at least 44 CSS pixel touch targets, including
   selectors slightly taller than the static prototype. Long names and errors
   remain readable without document overflow. Existing ordinary-user/Admin
   entitlement differences, independent On-course/Amenity Areas actions,
   pending-operation guards, scoped navigation, operator ownership, sign-out
   protection and request actions remain unchanged. Driving Range still has
   no inventory/operator controls. Inventory, authentication and Admin/report
   banners retain their legitimate existing page-specific presentation.
- The active queue remains ordered by request age, oldest first. Initially the
   oldest active request is selected in the action card. Each other row is an
   accessible selection button under “Other active requests”; choosing one
   displays it in the “Selected request” card with its existing Complete and
   Cancel actions. The list continues to include the former oldest request
   when a newer request is selected, and retains age order.
- A selected request remains selected across refreshes and new arrivals. If it
   is completed, cancelled, or otherwise leaves the active queue, selection
   falls back to the oldest remaining request. Changing Courses resets the
   selection to that Course's oldest active request. A notification targeting
   an active request selects it; a later manual selection is not overridden by
   subsequent refreshes.
- Service-suspended rejected requests use the shared active queue and existing
  request card, styled red and prominently labeled **Request Rejected —
  Service Suspended**. They retain marker identification and receipt time and
  offer only **Clear Rejected Request**. Clearing stores an authorized operator
  and durable clear timestamp without deleting or changing the rejected
  outcome. Cleared requests stay out of the active queue after refresh,
  reconnect, or subsequent login, but remain visible in Service History.
  Rejected requests cannot be completed or cancelled and remain rejected if
  service resumes. Each received rejected button request is a separate event
  and notification; this increment does not distinguish retransmissions from
  separate physical presses.
- History hides the entire Requests view, including Complete and Cancel
   controls. Returning to Requests restores the prior active selection.
- **CPO-accepted, production-deployed increment (2026-10-23, PRs #8/#9):**
   Admin Device assignment includes
   `service_group`, either `on_course` (On-course) or `on_premise`
   (Amenity Areas). The CPO refined the displayed category from On-premise
   through Driving Range to Amenity Areas on 2026-10-23; existing stored/API identifiers remain
   `on_premise` without migration or service-state changes.
   Category wording is defined only in the shared
   `fairway_backend/cloudrun_receiver/lib/service_categories.json` owner.
   Admin options, Cart headings, confirmation prompts, and accessible names
   consume that definition, never independent label maps. Editing its
   `display_name` changes wording only, not the stable category identity or
   individual marker location labels.
   Missing fields on existing devices mean On-course. Group is
   independent of hole/custom location; changing it does not change the label.
   Cached Admin saves that omit the field preserve an existing assignment.
- Courses without assigned Amenity Areas devices retain the single Cart service
   presentation. When any Course-associated device is Amenity Areas, show
   separately labeled status and Suspend/Resume controls for both groups,
   regardless of queue contents. Each group stays ON/OFF until an explicit
   operator transition. Each category has an adjacent, visually bounded control
   set with its status and short Suspend/Resume button aligned beneath the
   On-course or Amenity Areas headline. Visible buttons do not repeat category
   names; accessible button names and confirmation prompts identify the group.
   First-time Amenity Areas state is OFF. Reassignment uses
   the destination state and does not resume either group. States persist even
   when no devices remain assigned and controls disappear.
   The empty shared queue advertises incoming requests when either displayed
   group is ON, including Amenity Areas-only service.
- Request eligibility uses the authenticated device registry group, not a
   firmware-provided value. Newly created requests retain that group as a
   snapshot; reassignment never rewrites requests. Both groups share the same
   queue, History, age order, permissions, labels, selection, and actions.
   Suspension/reassignment does not prevent Complete or Cancel of existing
   requests.
- **CPO-accepted reporting decision (2026-10-23, PR #9):** all completed
   requests count equally in the existing Course-wide KPI totals, regardless
   of service group; cancelled requests do not contribute to completion
   totals. The shared queue and History include both groups. Retain the
   existing calculations: Active Cart Hours uses only the On-course event
   stream, and Amenity Areas transitions contribute no cart hours. The CPO
   explicitly accepts combined completion counts against that On-course-only
   denominator for Requests per Hour. Do not add group filters, separate KPIs,
   or reporting UI.
- While a request action is in flight, queue selection and duplicate request
   actions are disabled. Action errors remain associated with the request that
   produced them. Completion continues to use the selected request's existing
   request-specific action, preserving request/device correlation.
- The intended active queue is oldest first. Current retrieval first takes the latest 100 requests
   before active filtering, so older open requests can be omitted. Complete
   visibility is a known defect, not established behavior at all volumes.
- Each request displays its configured location: numbered locations use the
   `Hole N` label, and custom locations use the configured text unchanged.
   Older requests without a display label fall back to their valid numbered
   hole; requests without valid location data use `Location unknown`.
- The queue summary shows the active-request count. The selected request card
   displays its request location; all other rows display their own configured
   location using the same numbered/custom/unknown labels.
- COMPLETE is the primary request action. It closes the selected request,
   preserves the existing request-correlated marker command behavior, and
   shows a brief, nonblocking confirmation before selection falls back to the
   oldest remaining request if the selected request leaves the queue.
- Cancel Request is subordinate and requires operator confirmation. It closes
   the request without creating a marker command.
- There is no Cart Operator CONFIRM interaction.
- Course service availability follows persistent Resume/Suspend state.
   Suspension rejects new golfer requests; previously accepted requests remain
   actionable. A valid marker press received while suspended still shows the
   normal red service-unavailable response, and additionally creates a durable
   non-actionable rejected request for the Cart Operator workflow.
- Day/Week/Month periods are defined under
   [CPO Stats Fix Reporting Requirements](#cpo-stats-fix-reporting-requirements):
   today, the last 7 days and the last 30 days, in Course-local days. The history tally is the same last
   100 completed/cancelled requests, independent of the selected period;
   dashboard reads cap requests at 5,000 and service events at 500.
   Cart-hour metrics use scheduled service time minus scheduled-time
   overlap with operator suspensions; off-hours do not count as active cart time.
   The operator-facing transaction-rate label is "Transactions per hour."
- Existing Firebase Authentication, Course assignment authorization, Web Push,
   installed-app behavior, and request deep links remain part of the workflow.

This application behavior was CPO-accepted in the functional sandbox and
promoted to production on 2026-10-01. Production acceptance established the
full-surface Option C queue, completion feedback and transaction increment,
guarded Cancel action, empty state, schedule visibility/editability, and
independent Operator/Admin authorization paths at `app.fairwayrefresh.com`.

## CPO Stats Fix Reporting Requirements

The preceding Option C acceptance record describes its historical
schedule-driven behavior. CPO_stats_fix supersedes those schedule controls:
Resume/Suspend is the persistent
operational control, independent of schedules, midnight, and elapsed time, and
the Beverage Service Schedule is removed from active Admin configuration UI.
The existing stored schedule fields are retained. The CPO accepted this
behavior and authorized its production release on 2026-10-22; it remains in
the 2026-10-23 queue/category release. Dated runtime evidence is owned by the
Deployment Guide.

- Resume turns service ON until Suspend; Suspend turns service OFF until
  Resume. Schedules, midnight, and elapsed time do not change that state.
  Suspension has no expiry; only an explicit Resume turns service ON.
  One operational owner supplies current service state and records operator
  transitions. Request eligibility reads that state directly. Reporting
  consumes transition/request records and is never a prerequisite for
  accepting requests.
- Remove the Beverage Service Schedule from active control/configuration UI.
  Course create/edit operations do not validate, expose, or write schedule
  fields. Ignore schedule fields sent by older cached Admin clients. Existing
  stored schedule data is left untouched and has no operational effect; do not
  delete it or introduce PR #4 migration/cutover machinery.
- Preserve request handling, COMPLETE/Cancel, notifications, permissions,
  device protocol, and firmware contracts.
- **Active Cart Hours** are calculated from existing operator Resume/Suspend
  actions. Include ongoing active time through the present and allocate elapsed
  time across course-local days. Sum duration and round it to the nearest
  minute for reporting; display hours with at most two decimal places.
- **Completed Requests** are counted by completion timestamp within the
  course-local calendar day. Exclude open and cancelled requests. Requests
  with no `reporting_state` are active for reporting; only `active` requests
  contribute, while `excluded` requests do not.
- **Average Completion Time** is receipt-to-completion elapsed time averaged
  over those completed requests. Refresh it after each completion.
- **Requests per Hour** equals Completed Requests divided by Active Cart Hours.
- Show these four KPIs on the Cart UI's Day, Week, and Month tabs. Day is
  today; Week is the last 7 Course-local days and Month the last 30, each
  including today and starting at local midnight (CPO decision 2026-11-02,
  replacing Monday-start calendar weeks and calendar months). Each period runs
  through the present. Weekly and monthly Requests per Hour use total
  completions divided by total active hours. Average Completion Time for a
  multi-day period is total completion duration divided by the total completed
  request count, not an unweighted average of daily averages.
- Each History row, including Admin excluded rows, shows the request's
  received date and time (weekday, month, day and time) at every supported
  width, so Week and Month rows identify the day of each request.
- History rows use the same selected Course and period as the KPIs:
  completed rows are selected by completion time and cancelled rows by
  cancellation time. Service-suspended rejected attempts also appear, in red
  and identified as **Service Suspended**, selected by receipt time and retained
  after dashboard clearing. Completed, cancelled, and service-suspended
  rejected outcomes are shown only when their reporting state is `active`;
  legacy records without the field are treated as active. Any other
  reporting-state value is omitted from reporting and logged as a warning; it
  is never treated as active. Rejected attempts
  are not completed or cancelled and do not affect completion, duration,
  request-rate, or service-hours calculations. Refresh reporting when request
  outcomes change, including changes made by another operator, and at
  minute-level intervals so ongoing active time and local-day period
  boundaries become current. Return every matching outcome for the selected
  period; do not silently truncate History.
  If pagination is introduced later, it must expose the total and provide access
  to every matching row.
- Administrator-rights users may exclude an individual History outcome after
  confirmation and may review excluded outcomes for the selected Course and
  restore them to reporting. Exclusion is a reversible reporting-only state:
  it never changes operational status or deletes the request. Backend
  authorization requires an authenticated global Admin and exact Customer,
  Course, and request identity. Each state transition records the acting Admin,
  server time, and from/to states. Cart Operators have no exclusion or restore
  controls. The same eligibility rule applies to Service History, Completed
  Requests, Average Completion Time, Requests per Hour, and completed
  physical-button completed, service-suspended and cancelled points in Button
  Activity, which reads only saved requests. Active Cart Hours remain based solely on service
  transition events and are unchanged by request reporting state.
- Started periods with no activity display 0. Zero Active Cart Hours produces
  0 for Requests per Hour. Do not restore a mandatory "Rate unavailable"
  display.
- Do not fabricate historical operating hours. Missing operating evidence
  must not erase factual request counts or be described as measured activity.
- Monarch Bay is Customer `CUST-0001`. Preserve its deployment records,
  beginning at the established October 17, 2026, 9:39:35.270 a.m. Pacific
  boundary. Existing database records may be read for reporting; they need no
  conversion or transfer into Git.
- For this increment, the CPO tests first. Neither agent runs tests until the
  CPO has completed testing. This is increment-specific and does not change
  Kaizen or the general verification workflow.
- Production remains unchanged until CPO acceptance and explicit release
  authorization. Prompt return to the stable application is a release
  requirement. No destructive data conversion is authorized.

## Responsive Cart Operator acceptance boundary

The current Cart Operator product preserves the accepted tablet/desktop queue,
request actions, service controls, authorization, and navigation behavior. The
production responsive-layout deployment passed automated/build and unauthenticated
route checks. Authenticated use and CPO acceptance on physical phone-sized
screens remain pending; the deployment record is authoritative for the exact
verification performed.

## Customer Menu Register and Restaurant Menu

**CPO/Architect decision, 2026-11-15.** Customer owns menus, inventory, user
entitlements and service assets. Course is location/operation context only.
The CPO authorized the coordinated production promotion, completed on
2026-11-16 as recorded in the
[Deployment Guide](DEPLOYMENT_GUIDE.md#production-cutover-completed--2026-11-16).
This specification defines behavior, while the deployment record is the
evidence of execution.
This supersedes earlier Course-owned inventory and Course-dependent
permission descriptions; those describe the prior implementation and retained
production evidence.

- Each Customer owns a menu register. Names such as `cart_menu` and
  `restaurant_menu` are unique within that Customer, not globally unique
  account or permission names. Permanent menu identity is distinct from name.
  The register owns type, content reference, permanent URL, alternate names,
  URL aliases and active/archive status. Routing indexes only resolve aliases;
  they are not a second editable menu-name or content authority.
  The CPO clarified that the current public URL is name-derived:
  `/cartmenus/{lowercase_customer_id}_{menu_name}`. Menu names use lowercase
  letters, numbers, underscores and hyphens. A rename updates the current URL
  and reserves every previous URL as an alias to the same permanent menu ID.
  There is no independently editable current URL slug.
- Admin Customer creation automatically registers an empty `restaurant_menu`.
  Creating a Cart service automatically registers its Cart Menu against the
  existing Customer cart asset; the first Cart asset uses `cart_menu`, and
  additional Cart assets use `cart_menu_{asset_id}` to preserve Customer-scoped
  name and URL uniqueness. These defaults create no inventory products and
  copy no other Customer's data. Automatic provisioning and the existing
  idempotent Admin reconciliation capability add only missing defaults and do
  not change existing inventory, menu identity, aliases or access grants. The
  reconciliation capability remains available through its existing underlying
  path; the standalone **Provision missing defaults** control is not exposed in
  the Admin UI. Customer users still require explicit Admin-managed menu or
  service grants.
- In Admin **Customers & Courses**, each Customer header places **Add menu**
  immediately below **Add course**. The Customer menu list exposes **Edit** and
  **View QR Code** for each active entry. Viewing a QR displays the PNG inline
  with a **Download QR PNG** link directly below it. Standalone PNG/SVG download
  buttons and the **Archive** button are not exposed in the menu list. The
  existing archive state, API behavior, permanent identity, URLs, aliases and
  historical records remain preserved; no archive restoration workflow is
  introduced. This is the locally validated Admin presentation refinement;
  production release and qualification remain separately controlled.
- Empty and partially configured Customer states are valid. The CPO owns
  Customer-specific content population and decides when to commence operations.
  Technical provisioning status reports only the existence or integrity of
  provisioned resources; it is not a commercial-readiness assessment or
  onboarding/activation gate.
- Monarch Bay's current cart URL remains its permanent registered URL. New
  menus reuse the existing public route pattern. Printed QR destinations and
  aliases must survive migration and name changes. Monarch's original URL is
  retained as a permanent alias, not replaced or reassigned. Archived menus preserve
  identity, reserved URLs and QR history, displaying a clear unavailable page;
  their URLs are never reassigned to another menu.
- The `cart_menu` composes the existing cart inventory capability, moved to
  Customer ownership while preserving products, quantities, sales, staff,
  shifts, audits, close-out, histories and accepted behavior. Its public view
  remains the saved active On Cart products. No duplicate cart catalog,
  synchronized second balance or restaurant dependency is permitted.
  The authoritative cart collections are under the Customer asset and
  service state/history under the Customer service. Historical Course data
  is not an active second owner. Cutover requires a separately authorized
  maintenance boundary and verification; no cart interaction is redesigned.
  The CPO clarified that this is an administrative/governance migration,
  not cart redevelopment. Keep the existing cart dashboard, product editing,
  drag/drop, transaction and session implementation intact. Restaurant reuse
  must not require redesigning or replacing cart operational components.
- The restaurant has an independent product catalog. Its dashboard reuses
  product tiles, categories, prices, descriptions, editing and availability
  interactions, with On Menu, Sold Out and In Inventory columns. It has no
  stock quantities, sales, shifts, audits or close-out. Restaurant edits do
  not mutate cart data. Public restaurant pages include only active On Menu
  products; omitted descriptions or prices are not invented.
- Global Admin creates and edits register entries and manages names and URL
  aliases. Archive state and its existing backend behavior remain preserved,
  but the Admin UI does not expose an archive action until a restoration
  workflow is established. Existing Customer users are granted one or more
  menu dashboards through explicit menu checkboxes in User Management. A
  cart-menu checkbox grants full use of its existing inventory system; a
  restaurant checkbox grants the restaurant dashboard. Global Admin retains
  global access. Email names such as a Customer's `_cart` or `_fnb` account are
  not authorization.
- Customer-owned service-asset checkboxes preserve existing request/service
  access boundaries separately from menu grants. No automatic all-services
  entitlement is inferred from Customer membership. Existing cart access is
  preserved during migration; restaurant access starts disabled until an
  authorized Admin explicitly grants it.
- A registered cart menu is not required for an authorized cart service to
  operate. When a Customer service has an authorized cart asset but no cart
  menu is registered, its granted operators can enter Cart Inventory directly;
  the workspace clearly states that no public menu is registered. Do not
  synthesize a menu identity, alias, QR record or public route. If a cart menu
  is registered, its explicit menu grant remains required; service access does
  not bypass a missing grant or archived menu. This remains accepted fallback
  behavior, not a new menu-independent inventory requirement; automatic
  Customer setup means operators do not need to create or publish a menu before
  using inventory.
- One shared golfer-menu template file serves cart and restaurant menus and
  future Customers. Identity, branding and content are supplied as data, not
  Customer-specific template forks or hardcoded URL translations. A reviewed
  template update takes effect across menus through normal deployment.
- The public Restaurant Menu provides an upper-right close control when the
  browser has a previous history entry. It returns to that entry, including
  the Cart Menu when navigated from the Cart public page or Restaurant Menu
  Management when opened there. The dashboard opens the standalone public
  route in the same tab so the return action is available. Direct standalone
  entry without prior history remains a standalone page and has no inert close
  control. The Cart Inventory preview retains its separate close action back
  to the mounted Inventory workspace.
- When the same Customer has an active Restaurant Menu, its Cart Menu provides
  a direct link using that menu's registered canonical URL. The link is omitted
  when no active Restaurant Menu exists and never resolves through another
  Customer's menu register.
- Every public menu header reads **Fairway Refresh logo / AT / Customer logo**
  in one centered row, for cart and restaurant menus alike. The Fairway
  Refresh logo is part of the template: cart menus use the stacked logo with
  the brand tagline **"Push Button. Stay Refreshed."** beneath it
  (CPO-approved 2026-11-17); restaurant menus keep the horizontal logo and
  their existing header unchanged. Branding, including the
  logo, is owned by the Customer and inherited automatically by every menu of
  that Customer; menus never own, assign or override a logo. When the Customer
  has no logo, or it cannot load, the same slot shows the Customer name; the
  Fairway logo and AT remain. Customer logos are published from approved
  source artwork as a deterministic web derivative (invisible margins trimmed,
  proportions preserved, at most 640 pixels wide) and served immutably by
  content hash, so a replacement logo reaches all of that Customer's menus on
  the next menu open. Menu responses reference only the current logo; a
  previously published logo URL keeps serving its original bytes, and only
  under its own Customer.
  The INC-04 local Admin **Customers & Courses** Customer editor implements PNG
  logo upload, replacement and clearing of the active reference. Upload uses
  the same deterministic derivative and Customer-owned immutable storage;
  clearing restores the Customer-name fallback without deleting historical
  logo bytes. Local validation is complete; production release and
  Customer-transferability qualification remain outstanding. This
  configuration does not publish application code or change service
  activation.
  Cart menus replace the Customer name, menu title and LAST UPDATED lines with
  a **"PAY AT THE CART ONLY"** strip (payment-card icon) above **BROWSE BY
  CATEGORY**; the menu name remains as an accessible, visually hidden page
  heading. Restaurant menus keep their existing title block.
  Categories initially collapse in a two-column grid; an opened category spans
  the full width and the grid returns to two columns when it closes. The same
  category grid is embedded in the Driving Range bay page. Saved content is
  read on open/reload, without polling or a separate Publish step. Ordering
  and checkout remain excluded.
- The restaurant source is the CPO-supplied `Restaurant menu.docx`. The CPO
  approved its complete corrected transcription: 24 priced items in five
  ordered categories, the restaurant heading, burger-cooking note, Poutine
  add-on and footer. Preserve the explicit CPO wording, including
  "lemon all flour tortilla"; do not silently spell-correct it. All approved
  items initially enter On Menu. Content approval permits preparing the local
  import package, not an unapproved production write.
- Menu QR records refer to permanent menu identity. The destination is
  derived from its registered current URL, not a separately editable copy.
  Every previous QR destination remains a reserved alias to the same menu.
  Provide downloadable verified QR images without changing Driving Range
  request QR destinations or designing/replacing installed signs.

The deployment owner records local verification, migration boundaries and
production gates. No implementation test substitutes for a production backup,
approved cutover, physical sign validation or CPO product acceptance.

## Admin Firmware OTA Management (Production, fleet-wide eligibility)

The Admin capability and fleet-wide eligibility are deployed. The 2026-11-15
capability-gate removal leaves FRB-0001 through FRB-0006 selectable; legacy
`ota_capability` values neither authorize nor block assignment or delivery.
An approved release is reusable across compatible authorized devices; explicit
Admin assignment is the sole per-device decision. Publication never installs
or authorizes a device by itself. Earlier FRB-0005-only release approvals remain
historical evidence, superseded in device scope by the fleet-wide decision.
A newly
commissioned OTA 0.1 device checks once, 900 seconds after its first normal
boot; its first update must be assigned before that check. Exact production identities, release records,
verification limits and remaining gates are owned by the
[Deployment Guide](./DEPLOYMENT_GUIDE.md#current-deployment-and-ota-readiness).

- Firmware OTA is part of the existing global Admin application. Customer/Cart
  authorization does not grant release-management access.
- The desktop layout has two columns: **Approved Firmware Updates**, a simple
  release/version dropdown with description and approval status, and **Select
  Devices**, an expandable checkbox hierarchy. Below 760 px the columns stack;
  long IDs, status evidence and local/UTC windows wrap without horizontal overflow.
  The CPO surface has no artifact upload, manifest, signing or arbitrary
  date/time controls. VSC publishes through the engineering workflow separately;
  publication never selects or assigns a device.
- Only published releases satisfying all five governed publication prerequisites
  are selectable: verification/testing, CPO release approval, Alignment Register
  recognition, approved source/release records committed and remotely backed up,
  and explicit CPO authorization for VSC publication. The backend enforces this;
  UI filtering is not the security boundary. An empty approved inventory is an
  explicit state, never a placeholder approval of an accepted artifact.
- The tree is Customers → Customer → Course → Device, plus separate Inventory
  and Maintenance branches. It projects canonical registry records, never a
  second OTA inventory. Lifecycle determines exactly one category. Maintenance
  remains an active headquarters-held asset eligible for testing when initialized
  and communicating; it is not shown as a Customer/Course deployment.
  Parent selection toggles eligible descendants; partial selection is
  indeterminate. Expanding/collapsing does not change selection. Individual and
  arbitrary cross-Customer/Course/HQ selections are supported. Blocked devices
  display a reason rather than disappearing or becoming silently eligible.
- Changing release clears selection and confirmation. Review submits 1–50
  explicit device IDs to the backend and shows release, count, every individual
  ID, category/placement and applicable local/UTC window. An explicit checkbox
  and Confirm action authorize that exact five-minute review. Changed
  eligibility/windows require a fresh review. Later Customer/Course membership
  changes never add devices to an existing authorization.
- **Assignment contract (CPO-clarified 2026-11-10):** the authorized Admin may
  assign any approved, compatible release to any authorized managed device,
  regardless of its running firmware or the state of earlier assignments. An
  existing assignment never locks a device. The normal review/confirm action
  supersedes the prior target atomically, without manual cleanup; the review
  lists the target being superseded. Only the latest assignment is offered or
  receives a valid download grant. Earlier deployments remain as history,
  marked superseded, and their delayed lifecycle or running reports cannot
  cancel, overwrite or complete the newer target. Assignment does not change
  the last confirmed running version, which changes only through
  authenticated device confirmation. A review becomes stale if the current
  target changes before confirmation. Supersession does not interrupt an
  image a device is already installing. Signing, accepted-hash, hardware,
  lifecycle, publication and release-authorization safeguards are unchanged.
- Routine updates become eligible at **12:30 AM local time**, using each
  deployed Course's IANA timezone and DST, not the browser timezone.
  Inventory/Maintenance use CPO-approved **America/Los_Angeles** headquarters
  time (PST/PDT as applicable). This approved policy supersedes the earlier
  unresolved Pacific assumption; no date/time or headquarters-zone preference
  is exposed to the CPO.
  This fixed policy is not a user preference. Scheduling does not wake, reset
  or force-install a device; installation follows its autonomous check.
- OTA 0.1 is USB-only initialization, never a dropdown update. Its already
  installed bootstrap performs a single persisted 900-second check.
  A review for a bootstrap device's first successor explicitly shows immediate
  bootstrap eligibility with unknown remaining check time, not a nightly
  installation promise. A previously reported bootstrap check no longer blocks
  assignment, but Admin cannot rearm the device's consumed one-time check;
  delivery requires a subsequent autonomous check (for the bootstrap, a fresh
  USB installation restarts that device-side schedule).
  OTA 0.1alt and subsequent firmware establish recurring nightly behavior;
  accepted original images require the scheduler qualification described in
  the Deployment Guide before claiming that behavior is operational.
- Status separates assignment/eligibility, authenticated check-in, image offer,
  artifact request, device-reported downloading/verifying/staged/activation,
  trial boot, confirmation, rollback and failure. Device-reported version and
  server receipt timestamps are shown. Download request/offer is not completed
  installation, and no evidence is shown as unknown rather than successful.
  Trial/confirmation are authenticated firmware reports, not independent boot
  attestation. Refresh explicitly retrieves the current evidence.
  Successful confirmed-running installation records its result/history and
  clears only the matching pending assignment, atomically. The last confirmed
  result remains visible after the assignment is cleared. Offer, download,
  mismatched firmware, and delayed reports from older deployments do not
  clear a newer assignment. A USB bootstrap report does not count as success
  for a pending successor of a different version.
  If a device's placement, trust or timezone changes after authorization,
  delivery is blocked and status explains the need for engineering reconciliation;
  the dashboard never silently substitutes a new tenant or window.
- The 2026-11-10 registry-display revision uses the existing **Firmware
  generation** field for the last device-confirmed actual-running version and
  its acceptance time. With no confirmation it explicitly says **Unknown — no
  device confirmation**. An assigned update, historical generation label,
  download or image offer must not appear as running firmware. The timestamp
  is not a continuous online/health indicator and duplicate retries do not
  refresh it.
- When a separately approved replacement is actually published, its predecessor
  is removed from new selection. Existing predecessor assignments and history
  remain visible and unchanged; the replacement never silently cancels or
  retargets a device.
- Earlier accepted artifacts (original, r2 and r3) remain immutable history,
  not selectable updates; r3 images contain the 32-bit discovery defect
  corrected in r4. Replacement lineage requires separate release approval.
  Local fixture demonstrations use fictional approvals and fleet records.

Operational/security deployment gates are owned by the
[Deployment Guide](./DEPLOYMENT_GUIDE.md#prototype-40-admindistribution-readiness--implemented-locally).

## Design principle

The user experience should favor confidence, legibility, and simple actions
without exposing technical details.
