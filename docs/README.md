# Fairway Refresh Engineering Documentation

Read this index first, then follow the owner-document hierarchy below. Current
source is authoritative for implementation; each owner document is authoritative
for its engineering domain. CPO-confirmed physical and production evidence is
valid validation evidence. Surface material conflicts instead of resolving
them by assumption.

## Current State

The CPO's standing production Customer policy is recorded in the
[Deployment Guide](DEPLOYMENT_GUIDE.md#cpo-standing-customer-policy): CUST-0001
is the sole commercial Customer, CUST-0002 is the authorized R&D Customer, and
no other Customer IDs are authorized. Customer IDs and Course IDs are
independent; CUST-0001 may contain multiple legitimate Courses. Only the CPO
may change Customer identities or assignments. Preserve all existing Courses,
requests and device assignments unless the CPO explicitly authorizes otherwise.

Production Firestore now has native daily backups with 30-day retention and
seven-day PITR enabled (2026-11-16). The
[Recovery Guide](RECOVERY_GUIDE.md#firestore-database-and-historical-records)
contains the verified configuration and isolated-restore procedure. The first
backup was restored successfully in isolation in 14m 6s, with 4,485 scoped
records matching across 26 historical/nested collection paths.
The [Digital Recovery Readiness increment](RECOVERY_GUIDE.md#digital-recovery-readiness-implementation)
now operates daily independent Firestore/Auth exports in the restricted recovery
project, with 30-day retention and native failure incidents. Independent restore
matched 4,486 scoped records; six recovered Auth identities retained UID/access
relationships and password material; all 11 accepted OTA packages recovered from
independent storage with exact hashes/signatures. The guide distinguishes these
results from untested login/failover and full application reconstruction.
This verified recovery point satisfied the recovery gate for the Customer
ownership cutover completed on 2026-11-16. Customer-owned operational storage
and schema-3 authorization cutover completed for CUST-0001 and CUST-0002 on
that date. Do not repeat the cutover; the
[Deployment Guide](DEPLOYMENT_GUIDE.md#customer-ownership-cutover-completion-and-course-inventory-status)
owns the completion evidence and current reconciliation state.

The CPO/Architect approved the
[Customer-only asset ownership decision](ENGINEERING_GUIDE.md#customer-ownership-decision-2026-11-15).
Courses are contextual attributes, not owners of inventory, menus, users or
permissions. The
[UX owner](UX_SPECIFICATION.md#customer-menu-register-and-restaurant-menu)
defines the Customer menu register, preserved cart behavior, isolated restaurant
dashboard, explicit menu/service grants, permanent URLs and shared template.
The Customer-ownership migration and menu register were promoted to production
on 2026-11-16; the
[cutover record](DEPLOYMENT_GUIDE.md#production-cutover-completed--2026-11-16)
holds the serving identities and verification evidence.

The Customer-owned menu branding increment (one shared Fairway Refresh / AT /
Customer header with inherited Customer logo and name fallback) was released
to production on 2026-11-16 with the Monarch Bay logo published to CUST-0001;
see its
[release record](DEPLOYMENT_GUIDE.md#customer-menu-branding-template--production-release-2026-11-16).

The Architect's review of published menu increment `5d7692f` identified
remaining Course-owned operational storage. The subsequent Customer
operational ownership correction moved cart inventory under Customer assets
and service state/history under Customer services, retaining cart algorithms
and presentation. The
[cutover owner](DEPLOYMENT_GUIDE.md#customer-operational-ownership-correction)
records the maintenance fence, verified recursive migration, forward recovery
and completed production cutover. Do not repeat the cutover. Source
publication, deployment and Git actions remain subject to their separate
authorization boundaries.

The OTA capability-gate removal is committed and deployed. FRB-0001 through
FRB-0006 are selectable OTA targets; release approval, authentication,
lifecycle, hardware compatibility and MCUboot signature controls remain.
OTA 0.1 is USB-only, not a selectable update.

The latest CPO fleet report records OTA 0.1 on field units FRB-0001, FRB-0002,
FRB-0003, FRB-0004 and FRB-0006. FRB-0001 and FRB-0006 have not demonstrated
their expected 900-second check-ins; runtime is unvalidated, not demonstrated
failed. FRB-0005 is the only operational OTA 1.0 (`1.0.0+4`) device and remains
on the CPO's workbench. The
[current deployment snapshot](DEPLOYMENT_GUIDE.md#current-deployment-and-ota-readiness)
owns production identities and the dated fleet evidence.

Version 6A for FRB-0001 is READY but suspended for insufficient field-visit
battery power. No 6A flash occurred. Resume the validated non-erasing
`OTA-1.0-r4` installation with interactive PV8 guidance; do not repeat readiness
review or invoke credential commissioning. The
[restart handoff](DEPLOYMENT_GUIDE.md#version-6a-field-deployment-suspension-and-restart-2026-11-15)
owns the unchanged procedure and execution boundaries.

Daily BevCart Reports are production-active for CUST-0001 as of 2026-11-30.
The approved source is integrated through PR #44; Stage 2's controlled
validation support is included in `main` at `082b5b011c935801ee02f549a6e0f144d386426f`.
The private worker, Workspace sender, Monitoring alert, live report delivery
and Scheduler activation are verified. Daily reporting remains disabled for
CUST-0002. See the
[production activation record](DEPLOYMENT_GUIDE.md#stage-2-production-activation--2026-11-30)
and [product contract](UX_SPECIFICATION.md#daily-bevcart-reports).

INC-01, including automatic inventory/menu provisioning and CUST-0002
production qualification, was accepted by the CPO on 2026-12-01. Existing
Placeholder Hills cart inventory was preserved; both management dashboards,
canonical public menus and Cart-to-Restaurant navigation were verified.
INC-02 was accepted by the CPO on 2026-12-02 after the frontend-only Hosting
release. The approved-main candidate is live at version `60da5d4d54506472`;
both production origins serve all 130 application files with the approved
cache policies. The CPO confirmed Placeholder Hills identity on the Cart
Inventory Dashboard; neutral PWA metadata, the production design-review route,
and existing public menu behavior were verified. INC-03 was formally accepted
by the CPO and completed without application changes; B-01, B-02, B-05 and
C-01 are complete. INC-04 implementation, local validation and production
release are complete. The Admin release includes Customer logo and
configurable Driving Range bay provisioning, the Customers & Courses
presentation refinement, and Customer-grouped User Management with permanent
Auth/access deletion. The complete backend and frontend unit suites passed;
focused Admin browser validation passed at 375, 768 and 1440 pixels, covering
Customer menu controls, QR preview/download, user grouping, permission editing,
deletion confirmations and responsive layout. The production frontend build
verified all 107 accepted Driving Range assets. Admin revision
`fairway-admin-inc04-20261202` and Hosting version `9c746ee7b6cb0874` were the
initial live release. The CPO accepted the delivered Customers & Courses and
User Management presentation refinements. The staff Course-assignment
correction was subsequently merged through PR #57 and deployed on 2026-12-03:
Admin revision `fairway-admin-inc04-staffassign-20261203` and Hosting version
`4036f44159b175fb` are live. The CPO accepted the deployed staff
Course-assignment correction on 2026-12-03; intended Monarch Bay assignment
changes remain CPO-managed, and the release did not mutate production staff
records. Placeholder Hills qualification and overall INC-04 acceptance are
complete; no production user deletion or data mutation was performed. The
Architect-approved Restaurant Menu history-close correction was merged through
PR #58 at `635f4035e088cf478fc01c718bc555447af498e9` and published as Hosting
version `7a3c715e58668bf2` (release `1796324936754000`). The accepted source
candidate is `b5352fbaa362958844a27b300518d2cd4868be51` (tree
`cf0f133a8a5bcaa3beff72af62e373f9d3f73866`). Both production origins serve
the exact 132-entry artifact and six verified SPA routes. The final
Placeholder Hills qualification and INC-04 are complete under the
CPO-delegated technical acceptance; no production user deletion or Customer
data mutation was performed. The approved property-specific Driving Range bay-count and sign-generation requirement is
recorded as
[D-012](ARCHITECTURAL_REVIEW_BRIEF.md#d-012--property-specific-driving-range-bay-registers-and-signs).
See the
[accepted increment record](ARCHITECTURAL_REVIEW_BRIEF.md#8-prioritized-roadmap-to-done),
[INC-01 qualification evidence](DEPLOYMENT_GUIDE.md#inc-01-inventorymenu-provisioning--production-qualification-and-cpo-acceptance-2026-12-01),
the [INC-02 release and qualification record](DEPLOYMENT_GUIDE.md#inc-02-shared-product-quick-wins--production-release-and-cpo-acceptance-2026-12-02),
and [INC-04 initial production release record](DEPLOYMENT_GUIDE.md#inc-04-admin-customer-and-user-management--initial-production-release-2026-12-02)
and [INC-04 corrective release record](DEPLOYMENT_GUIDE.md#inc-04-staff-course-assignment-correction--production-release-2026-12-03).

The current INC-04 integration audit covers CAP-01 through CAP-16 in the
[Capability Transferability Register](CAPABILITY_TRANSFERABILITY_REGISTER.md#inc-04-integration-audit--coverage-and-evidence-2026-12-03).
Customer-owned emulator and operational regressions pass, and the deterministic
Hosting workflow is locally validated. Authenticated read-only Admin
qualification on 2026-12-03 confirmed Placeholder Hills Customer/Course
configuration, active Cart and Restaurant registrations, QR preview, the
existing staff assignment, and the deployed Device/OTA status. No production
configuration, access, inventory, staff, menu, credential, service state,
assignment, or report was changed. The public Placeholder Hills Cart Menu
shows its existing one active Shots category. The final live route check
verified Cart-to-Restaurant navigation and the X return for both Customers,
including `/cartmenus/cust-0001_restaurant_menu`; the standalone Placeholder
Hills Restaurant Menu also remains accessible. Historical inventory content
is not a preservation requirement; B-06 acceptance remains valid and its
accepted qualification was not repeated. The Cart UI requires a separate
Course sign-in; no Course credentials or synthetic inventory were used. B-12
and INC-04 are complete under the CPO-delegated technical acceptance. No
production data was changed. INC-05 software correction and local validation
are complete on the scoped branch; [draft PR #60](https://github.com/josh-fairwayrefresh/fr-main/pull/60)
is open for independent Architect review. No workstation installation,
physical programming, FRB-0005 operation, production mutation/deployment, or
merge has occurred. See the [INC-05 implementation state](DEPLOYMENT_GUIDE.md#inc-05-hardwired-deployment-implementation--2026-12-03)
and [final INC-04 release and closure record](DEPLOYMENT_GUIDE.md#inc-04-restaurant-menu-close-navigation-production-release-and-closure-2026-12-03).

The source-derived capability inventory, Customer configuration and
provisioning map, Admin coverage assessment, and transferability evidence are
maintained in the canonical
[Capability Transferability and Provisioning Register](CAPABILITY_TRANSFERABILITY_REGISTER.md).
Update that register when development adds, materially changes, or retires a
capability; Section 8 of the Architectural Review Brief remains the sole
roadmap completion record.

The CPO-approved D-011 device lifecycle decision adds Customer-independent
return to Fairway Refresh inventory and redeployment through the existing
assignment architecture. Its full lifecycle and operational-request denial
invariants are assigned to INC-05. The stale-assignment operational-request
boundary correction is implemented and software-tested; full lifecycle
qualification remains outstanding. Current evidence and boundaries are
recorded in the capability register and
[Device Provisioning Guide](DEVICE_PROVISIONING_GUIDE.md#future-work).

## Historical Release Summaries

The following summaries describe their recorded release dates, not current
source heads, live revisions, installed firmware or standing authorizations.
Detailed evidence is retained in the linked deployment records. Current state
is owned by the snapshot above, not by a superseded release's "live" wording.

The notification backend baseline remains accepted source
`79940e63c03b0ef5bc3c55173607032e050289e7`; the current frontend source is
`9b325fb6122cddafc0ff1ea14745c84d0a5d1efe` on `main`. The CPO reported on
2026-10-30 that the deployed notification corrections appeared to operate
correctly in the field, closing the notification incident. The Driving Range
confirmation update is live at Hosting version **`e900799fa501018e`**, release
**`1793422849956000`**, on both production origins; all 152 project files were
verified on each origin, and the 107 installed-sign assets remain unchanged.
Both terminal confirmations now provide ordinary **"You can close this
browser tab."** text without a Close Window control or automatic navigation.
The production build, 84 frontend tests and focused confirmation browser test
passed. The production No journey was checked without calling the request
creation endpoint; no production Yes request was made for this text-only
correction. Receiver revision **`fairway-button-receiver-00031-5mx`** and
notifier revision **`fairway-request-notifier-00009-seg`** remain unchanged at
100%, with the existing Firestore Eventarc trigger unchanged. The separate
2026-10-30 CPO-reported device receipt remains distinct from independently
captured device-level evidence. The
[Driving Range tab-close guidance release](DEPLOYMENT_GUIDE.md#driving-range-tab-close-guidance-production-release-2026-10-31),
[prior confirmation behavior release](DEPLOYMENT_GUIDE.md#driving-range-golfer-confirmation-ux-production-release-2026-10-31),
and [notification production baseline](DEPLOYMENT_GUIDE.md#notification-recovery-production-baseline-2026-10-30)
own the detailed evidence and qualifications.
On 2026-10-30, the CPO authorized activation of Monarch Bay Driving Range.
The supplied installed-sign PDF exactly matched the published production
edition; its existing production QR routes were preserved. The 2026-10-30
activation record documents one Bay 1A request created, notified,
CPO-confirmed as visibly received on the intended device, and completed
through the existing workflow; no application deployment or sandbox request
occurred during that activation. The subsequent frontend release and test are
recorded separately. The
[activation and validation record](DEPLOYMENT_GUIDE.md#driving-range-activation-and-installed-qr-production-validation-2026-10-30)
owns the exact evidence and remaining device-evidence qualification.
The prior [Service Suspended Request release](DEPLOYMENT_GUIDE.md#service-suspended-request-production-release-2026-10-29)
remains the current receiver baseline and documents unrelated production
validation limits and rollback identities.

The preceding [Refresh App header-icon release](DEPLOYMENT_GUIDE.md#refresh-app-header-icon---production-release-2026-10-29)
is live from `be70a5e3064624d23709bd48187f4ce2f79f89bc`, merged through PR #31,
at Hosting **`2e923bc2314454f4`**. The shared refresh control is icon-only in
both top header rows, immediately left of available Admin/Sign out controls.
The exact validated tree retains the 102-check gate; integrated focused tests,
production build, 127-file verification and authenticated icon-refresh smoke pass.
Behavior, caching, operational ownership and backends remained unchanged at
that release. Its record owns the earlier rollback to `8d70fcfa6287e4cb`.
The CPO accepted the deployed final icon presentation on 2026-10-29 at 09:06 PDT.
The existing Alignment Register's consolidated
[UI-ALIGN-01 milestone](DEPLOYMENT_GUIDE.md#ui-align-01--cross-form-factor-ui-alignment--operational-stability-2026-10-29)
records completion, release dependencies and the distinction between accepted
UI scope and remaining broader physical-device evidence limits.

The preceding [Refresh App release](DEPLOYMENT_GUIDE.md#user-initiated-refresh-app---production-release-2026-10-29)
is live from `818e0dae4f9c6c0b43c7efd6b60510acf55074a2`, merged through PR #29,
at Hosting **`8d70fcfa6287e4cb`**. One shared user-initiated control safely
reloads Inventory and Cart Requests; entry responses now revalidate and
fingerprinted assets retain immutable caching. All 102 relevant regressions,
production builds, 127-file verification and authenticated refresh smoke pass.
Open shifts/session state are preserved; existing workflow guards prevent
interruption of edits and unresolved submissions. The release record owns
verified recovery and remaining installed-iPad/Safari acceptance. Older Hosting
identities and entry-cache limitations below are historical.

The preceding [responsive Inventory banner release](DEPLOYMENT_GUIDE.md#responsive-inventory-banner---production-release-2026-10-28)
is live from `376350de83a6acdcd3a92313737d60224264209b`, merged through PR #27,
at Hosting **`192d0bce8df085dd`**. The CPO confirmed physical iPad/Safari
validation completed and authorized this release. All 100 relevant regressions,
production build, live artifact verification and authenticated nondestructive
smoke pass. The release record owns current Hosting identity and verified
recovery; notification/operator workflows, backend identities, operational data,
permanent signs and unrelated local work remain unchanged. Older Hosting
identities below are historical.

## Historical Pilot 1.1 Milestone

Fairway Refresh is a fielded product operating at the CPO-accepted **Pilot 1.1** milestone.
Pilot 1.1 is an integrated product milestone, not a new firmware generation.
The CPO confirms FRB-0001 through FRB-0005 passed firmware programming,
credential activation, and physical end-to-end testing. FRB-0006's authorized
firmware recovery and credential replacement completed on 2026-10-17.
Subsequent field testing demonstrated a successful button request and COMPLETE
rearm, but intermittent LTE/HTTPS failures remain unresolved; sustained
reliability acceptance is pending.
The firmware milestone base is
`6a19f83c5bd5d1d390efd937daa1c38c0e837eb0`; the incorporated HTTPS recovery
correction, device-specific provisioning source, and exact artifact provenance
are distinguished in the firmware and deployment documents. Do not treat the
milestone base alone as an installed-image identity. No current per-device
course or marker-location assignments are recorded in engineering SoTs.

## Reading status correctly

Current accepted source describes implementation, not proof of deployment.
Use the Deployment Guide's Current Deployment and OTA Readiness for dated
runtime evidence; older release records are historical, not competing current
states or standing authorizations.
### Earlier accepted product releases

These summaries retain accepted product behavior and dated release evidence.
They do not identify today's serving revisions.

The CPO-authorized Driving Range release is now merged through PR #13 and
published from `db9001ecba79b88f6584a6d407de355dc0c63d75`, integrated with the
current stock-aware and Course-assigned staff owners. Monarch's independent
Driving Range Course has 52 permanent production bay sides and a 26-page
installation PDF; it was **activated on 2026-10-30** using the existing
authenticated operator control. The supplied installed-sign PDF matches the
published production edition, and one controlled Bay 1A request was received,
notified and completed without changing QR routing.
Normal authenticated service switching and explicit notification opt-in use
the existing owners. Only the two existing Monarch Customer login accounts
gained the new Course entitlement; Tony Lema's staff, all inventory/history,
authentication and both sandboxes are preserved. The
[current release record](DEPLOYMENT_GUIDE.md#driving-range-production-integration-and-controlled-release--2026-10-26)
owns current Admin/Receiver/notifier identities, installation links, preservation,
recovery and acceptance limits. The subsequent
[Customer/service hierarchy correction](DEPLOYMENT_GUIDE.md#operator-customerservice-hierarchy-correction--2026-10-26)
was merged through PR #19 and published from
`e8793db058bf34b8a9a976dbea07b7b91769b93e` to Hosting
`8ee4867beb77d9fa`. Admins choose a named Customer and its authorized service;
ordinary-user scope, inventory/staff, notification choices and all backends/data
remain unchanged. That release's dated record owns its frontend alignment.
The subsequent [Admin Button Activity Report release](DEPLOYMENT_GUIDE.md#admin-button-activity-report-controlled-production-release---2026-10-28)
is live through PR #21 from `5396b69366c8cbd64142fac1c0f0b8403295246d`.
It publishes Admin and Hosting only, with device-only legend labels and
bounded runtime Logging reads; the normal authenticated Admin workflow and
exact-as-of report reconciliation pass. Operational data, inventory/staff,
service state, entitlements, notifications, permanent signs and both sandboxes
are preserved. The top Alignment Register entry owns current Admin/Hosting
identities and compatible recovery. Older Hosting and inventory/staff-only
runtime identities are historical.
The subsequent [responsive notification-strip release](DEPLOYMENT_GUIDE.md#responsive-notification-strip---production-release-2026-10-28)
is live from `26f8927a634f373ec2f5927f5b8a162a7c2f0864`, merged through PR #25.
It preserves the Inventory-owned operator workflow and responsive Requests
banner integrated through PR #24. The newer approved desktop/iPad notification
row and stacked mobile choices are implemented in one owner and published to
Hosting **`8e2bb1f419075003`**. All 99 relevant frontend regressions,
production build, live artifact checks and authenticated nondestructive smoke
pass. The release record owns current Hosting identity, verified recovery,
unchanged backend identities and existing browser-cache/physical-device limits.
Older frontend review-only and Hosting identities are historical.
The CPO_stats_fix reporting and persistent
Resume/Suspend behavior was CPO-accepted, merged, and deployed to production
on 2026-10-22. The CPO-accepted select-any-request queue and independent
On-course / Amenity Areas categories were merged and deployed on 2026-10-23.
The CPO subsequently confirmed the production FRB-0006 test passed and accepted
the released queue-selection and independent controls; that release handoff
is closed.
The persistent cart inventory, Customer staff, audits and shift-close
increment was CPO-accepted, merged through PR #12 and released to production
Admin and Hosting on 2026-10-26.
The CPO accepted its current functionality on 2026-10-24 and requested
presentation refinement within the same PR, followed by an automatic current
On Cart golfer-menu requirement superseding manual publication. The latest
refinement reads that menu only on open/reload with collapsed categories,
uses a formatted one-page-print Excel report, enforces zero-quantity Sold Out,
limits new audits to On Cart and leaves successful close-out idle. Audit sits
below Close out in the bounded operator panel; Golfer-View Menu remains on the
right of the filters. Final follow-ups permit approver/account-only audits
without an operator shift, confirm the close-out dollar amount before submission,
and add a separate 14-day audit-history worksheet to Excel export.
The CPO accepted the production preparation checkpoint and explicitly authorized
the release from reviewed head `545bcf2249b1c967a6062266ebd2057fe75c5bab`.
The Deployment Guide's
[production release record](DEPLOYMENT_GUIDE.md#persistent-inventory-production-release--2026-10-26)
owns merge/deployment identities, full-inventory preservation, access checks and
stock-compatible recovery. No inventory migration or stock initialization was
performed; the public On Cart filter never replaces the operator catalog.
Its existing sandbox remains available unchanged. Its sandbox review
identity and verification are in the Deployment Guide's public-sandbox review
record; accepted behavior is owned by the UX specification.
The CPO-authorized Course-assigned staff follow-up was released through PR #15:
the existing Customer directory now carries explicit Course assignments;
five authorized Monarch staff are active only for Tony Lema. Account access
and historical attribution are unchanged. The
[staff release record](DEPLOYMENT_GUIDE.md#course-assigned-operational-staff--2026-10-26)
owns stable staff IDs, publication identities, population and preservation evidence.
Detailed operator behavior is owned by the
[UX owner](UX_SPECIFICATION.md#cpo-stats-fix-reporting-requirements); deployed
release identities, custom-domain Auth correction, verification, and remaining
physical-device limits are owned by the
[Deployment Guide](DEPLOYMENT_GUIDE.md#queue-selection-and-amenity-areas-production-release--2026-10-23).
The rejected PR #4 architecture remains retired; its migration/cutover machinery
is not active guidance. Unknown measurements, incomplete
acceptance, and unresolved product decisions remain explicit in the backlog.
The October 20 test-data cleanup and October 21 CPO acceptance are complete;
the concise deployment record is authoritative for that operation, with
detailed evidence retained only on its historical branch. No rerun is implied.

## Documentation Hierarchy and Ownership

- `docs/README.md` — navigation, hierarchy, and current milestone.
- `docs/ENGINEERING_GUIDE.md` — system overview, cross-document summary, and
  canonical Fairway Refresh Fidelity Mandate.
- `docs/Continuous_improvement_Kaizen_1.0.md` — product-first engineering
  discipline, prioritization, evidence, CPO-time protection, and retrospective
  practice.
- `docs/FIRMWARE_SPECIFICATION.md` — current firmware implementation,
  constraints, and firmware-related deferred work.
- `docs/HARDWARE_BOM.md` — current installed hardware components and part
  numbers.
- `docs/HARDWARE_ASSEMBLY_GUIDE.md` — current physical wiring, service-power
  isolation, and Circuit Dojo nRF9151 Feather header/pin reference.
- `docs/DEVICE_PROVISIONING_GUIDE.md` — device identity, credentials, registry,
  and commissioning lifecycle.
- `docs/UX_SPECIFICATION.md` — current externally observable golfer and
  operator behavior.
- `docs/DEPLOYMENT_GUIDE.md` — deployment configuration, production change
  safety, release verification, deployment rollback, production alignment,
  and retained release/deployment audit records.
- `docs/RECOVERY_GUIDE.md` — operational recovery for digital systems:
  incident-path selection, data/identity/service restoration, capability
  evidence and gaps, and end-to-end restoration verification. Subsystem
  implementation/configuration and deployment rollback remain with their
  respective owners.
- `docs/feature_backlog.md` — open, deferred engineering work only.
- `docs/ARCHITECTURAL_REVIEW_BRIEF.md` — Version 1.0 accepted working
  reference for the Commercial Scalability Readiness Program Increment. It is
  temporary and does not supersede permanent owner documents.
- `docs/archive.md` — superseded milestones, abandoned work, and lessons;
  historical and non-authoritative.
- `docs/decisions/` — accepted engineering decision records.
- `docs/vendor/` — noncanonical vendor/reference evidence.

Owner documents hold detailed truth. Other documents summarize and link rather
than duplicating implementation or assembly detail. The archive preserves
context only; it does not override current requirements or procedures.

## Engineering Workflow

1. Read this index and `docs/ENGINEERING_GUIDE.md`.
2. Read the owner document relevant to the proposed work.
3. Inspect current implementation and verify the relevant evidence.
4. Resolve material conflicts with the CPO/Lead Architect before proceeding.
5. Perform only explicitly authorized work.
6. Update the owner document for any changed behavior, design, or procedure.
7. Validate the result and report what changed, what passed, and what remains
   unresolved or unverified.

## Engineering Principles

- Preserve the accepted product architecture and behavior unless a change is
  explicitly approved.
- Prefer small, evidence-led changes over speculative redesign.
- Keep historical context in `docs/archive.md` or retained deployment audit
  entries, not in current operating guidance.
- Never put secrets or unneeded per-device location assignments in engineering
  documentation.
