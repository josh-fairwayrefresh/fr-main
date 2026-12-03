# Feature Backlog — Fairway Refresh

This document lists open or explicitly deferred work only. Completed behavior is
owned by its subsystem document; superseded and abandoned work is summarized in
`docs/archive.md`. Backlog entries do not authorize implementation or a product
change.

The CPO confirmed the production FRB-0006 test passed and accepted the released
queue selection and independent Amenity Areas controls on 2026-10-23.
That increment and its reporting/service-control prerequisite are closed;
acceptance and publication evidence are retained in the
[existing release record](DEPLOYMENT_GUIDE.md#cpo-production-acceptance-and-closeout--2026-10-23),
not as open backlog items. The CPO-reported notification field operation on
2026-10-30 closed that incident; deployment and evidence limits are recorded
in the [notification production baseline](DEPLOYMENT_GUIDE.md#notification-recovery-production-baseline-2026-10-30).
Separate physical-phone/Safari mobile-layout and network-reliability work below
remain open.

The CPO-accepted persistent inventory increment was merged through PR #12 and
released to production Admin/Hosting on 2026-10-26. It is no longer open backlog
work; accepted behavior and recovery evidence are owned by the UX specification
and [release record](DEPLOYMENT_GUIDE.md#persistent-inventory-production-release--2026-10-26).

PR #13's authorized production release now closes active-queue promotion and
the notifier source/deployment divergence. Current shared request/notification
owners, the active-query index and exact production identities are recorded
in the [Driving Range release record](DEPLOYMENT_GUIDE.md#driving-range-production-integration-and-controlled-release--2026-10-26).
The CPO separately authorized activation on 2026-10-30. The existing
production QR edition was confirmed against the supplied installed-sign PDF;
one controlled Bay 1A request was notified and completed through the normal
operator workflow. This operational validation did not change source or QR
routing. See the [activation record](DEPLOYMENT_GUIDE.md#driving-range-activation-and-installed-qr-production-validation-2026-10-30).
This does not close separate Cart Operator mobile acceptance or independent
physical print/laminated-sign scan acceptance.

## Open and deferred work

| Item | Status / boundary |
|---|---|
| Digital Recovery Readiness | Accepted 2026-11-16 (Architect approval and CPO authorization; merged to `main`). Independent daily Firestore/Auth exports active with private 30-day storage and native alert incidents. Independent import matched 4,486 historical records; six Auth identities retained UID/access/password material. All 11 OTA packages downloaded and signature-verified; three serving images/build sources and critical-secret custody protected independently. Remaining limits: full application/login failover, human email receipt and a second custodian are untested or open. See [one initiative](#digital-recovery-readiness) and the [sole runbook](RECOVERY_GUIDE.md#digital-recovery-readiness-implementation). |
| Customer assets and menu register | Completed 2026-11-16 under CPO authorization. Customer-owned migration and schema-3 grants are verified for CUST-0001 and menu-less CUST-0002; both Monarch cart aliases remain permanent and live; the approved restaurant catalog is published with five categories and 24 products; compatible Cloud Run, Firestore rules, and Hosting releases are serving. See the [production cutover evidence](DEPLOYMENT_GUIDE.md#production-cutover-completed--2026-11-16), [product scope](UX_SPECIFICATION.md#customer-menu-register-and-restaurant-menu), and [ownership decision](ENGINEERING_GUIDE.md#customer-ownership-decision-2026-11-15). |
| Customer menu branding template | Released to production 2026-11-16 under CPO authorization. Every public menu renders Fairway Refresh / AT / Customer logo, with branding owned by the Customer and inherited by all its menus (Customer-name fallback); replaced logos keep their immutable, Customer-isolated URLs. The Monarch Bay logo is published to CUST-0001 and verified on `monarch-bay`, `monarchbay_tony_lema_course` and `cust-0001_restaurant_menu`. No open work. See the [release record](DEPLOYMENT_GUIDE.md#customer-menu-branding-template--production-release-2026-11-16) and [UX contract](UX_SPECIFICATION.md#customer-menu-register-and-restaurant-menu). |
| Bay restaurant menu and cart-menu header refinement | Released to production 2026-11-17 under CPO authorization. The Driving Range bay page shows the compact banner, revised question, cream palette, two-line out-of-service page and an embedded view-only restaurant menu that persists after Yes/No (only when the Customer has exactly one active restaurant menu). Cart menus show the stacked logo with tagline and PAY AT THE CART ONLY; restaurant menus keep their header. The CPO confirmed the active bay flow in production on 2026-11-17 and closed the increment. No open work. See the [release record](DEPLOYMENT_GUIDE.md#bay-restaurant-menu-and-cart-menu-header--production-release-2026-11-17) and [UX contract](UX_SPECIFICATION.md#driving-range-qr-requests-review-increment). |
| Administrator request reporting exclusion | CPO-tested in the QR sandbox and deployed to production on 2026-11-02 (see the Deployment Guide release record). Remaining: production use by a global Admin; no production request has been excluded by engineering. |
| Cart Operator mobile acceptance | The responsive-layout release is live. Complete authenticated physical-phone/Safari checks at representative small and large phone widths and obtain CPO acceptance. Do not infer acceptance from build checks or unauthenticated route smoke tests. Preserve the accepted iPad and desktop experience. |
| Repeat-press transport and persistence | Firmware-local repeat behavior exists; transporting repeat events and persisting `repeat_press_count`/`last_repeat_press_at` against the originating accepted request is deferred. Keep one authoritative service request per demand window. |
| Production signing and artifact provenance | OTA releases now use the CPO-custodied encrypted production ECDSA-P256 key (fingerprint `sha256:be1c1257…f88eb`), independent verification, exact-hash CPO acceptance and remote-backed release records; see the Deployment Guide. Remaining: per-device installed trust-anchor records beyond FRB-0005, and reconciliation of completed fleet recoveries that used NCS's insecure debug key. Completed one-time exceptions are not standing permission. See [details](#signing-and-provenance). |
| OTA beyond the Prototype 4.0 baseline | Fleet-wide eligibility and capability-gate removal are deployed; all six devices are selectable. Production rollout and registry capability registration are not open prerequisites. The CPO reports OTA 0.1 installed on all five field units; FRB-0001 and FRB-0006 need validation of their expected 900-second check-ins, not classification as firmware failures. FRB-0004 retains its prior `-140` result. FRB-0005 is the operational `OTA-1.0-r4` nightly reference on the CPO's workbench. Open: suspended Version 6A installation on FRB-0001, CPO runtime validation, rollback/interrupted-download recovery evidence and a separately observed post-`1.0.0+4` request/COMPLETE check. Do not repeat completed 6A readiness review or initiate an unrequested failure investigation. Superseded r3 images must not be reassigned. See the [current handoff](DEPLOYMENT_GUIDE.md#version-6a-field-deployment-suspension-and-restart-2026-11-15). |
| Routine PV8-free USB service access | CPO requirement (2026-11-10): USB maintenance must not require PV8. Current low-power firmware powers down the debugger in normal mode; each FRB-0005 service session required a PV8-held USB power application. Needs a CPO-approved hardware/firmware design that preserves field low-power behavior and protected storage. See the [Firmware Specification](FIRMWARE_SPECIFICATION.md#unresolved-routine-usb-debugger-access). |
| Confirmation sequence after clean reinstall | A clean USB install restarts the protected running-image sequence at 1; the backend rejects that report (409) if sequence 1 already identifies different firmware, until a higher sequence arrives. Define an authorized reconciliation for clean reinstalls; the stale-evidence guard is unchanged. |
| Customer Onboarding & Administration (Increment 2) — acceptance | Admin and Hosting deployed 2026-11-12 and validated with a dedicated test identity ([release record](DEPLOYMENT_GUIDE.md#customer-onboarding--administration-increment-2-production-release-2026-11-12)); awaiting CPO acceptance. Per the CPO's 2026-11-12 direction, the receiver keeps signature/expiry token verification: a deactivated or password-reset user's already-issued token remains usable there, and for direct Firestore reads (accepted 2026-11-11), for up to one hour. Staged `fairway-button-receiver-onboard-ada4001` must never be promoted. Test identity `test.onboarding-20261112@fairwayrefresh.com` is left deactivated. Excluded: Customer/Course archival, QR bay UI, `service_days` UI, email invitations, self-service recovery. |
| Orphaned user-access cleanup | Implemented in the local INC-04 candidate as explicit Admin-controlled deletion of orphaned access records alongside permanent Auth/access deletion. Backend and browser validation pass; production qualification and CPO acceptance remain outstanding. Historical operational records are preserved. |
| Field consumption and solar/pack autonomy | The installed OTA image line removes the unconditional VBUS awake hold and powers down the debugger in normal mode. The CPO reports OTA 0.1 on the five field units and OTA 1.0 on FRB-0005; this is not measured consumption or autonomy evidence. Measure consumption and runtime before autonomy or solar-sufficiency claims; preserve service access and power isolation. See [details](#power-and-autonomy). |
| COMPLETE polling cadence review | Reevaluate the active-window polling period using field evidence. FRB-0006's intermittent TLS timeouts occurred during 15-second polling, but later COMPLETE delivery and acknowledgement succeeded without firmware/configuration changes; cadence causality is unproven. No cadence change is authorized by this entry. |
| Request/network reliability review | FRB-0006 showed LTE registration status `90` then `2` then `5`, TLS connect/handshake timeouts `-116`, and later successful button/COMPLETE operation without intervening changes. Correlate registration, signal, TLS-stage, HTTP, and LED-state evidence before selecting a fix; a shared modem/network transport issue is plausible but unconfirmed. Preserve the accepted 15-second transaction budget unless the CPO approves a change. See `docs/DEPLOYMENT_GUIDE.md`. |
| Watchdog and reset diagnostics | Evaluate fault recovery and reset-reason diagnostics without changing current runtime behavior until scoped and approved. |
| Driving Range Request Performance Report | CPO-requested 2026-11-03. A separate Admin PDF report for Driving Range (QR) requests, distinct from the Cart Request Performance Report (button requests). Scope, metrics, layout and data sources are not yet defined; requires CPO review of a design before implementation. No implementation is authorized by this entry. |
| Broader course analytics | Course-level analytics beyond the accepted Cart Operator day/week/month service summaries remain deferred. |
| NCS 3.4 migration evaluation | FRB-0001 through FRB-0005 have CPO-confirmed physical validation; FRB-0006 reliability remains unresolved, so the full-fleet field-operation gate is not met. Evaluate migration from NCS 3.1.1 only as a separately authorized task; assess Errata 36/AP-protect and power-policy implications before changing the accepted build baseline. |
| Branch protection and CI | October 21 PR #2 inspection found no required checks/protections; no tracked GitHub Actions workflow. Protection/CI design and setup need a separately authorized increment. [Details](#review-enforcement-gap). |
| Provisioning policy and automation | The CPO-approved D-010/D-011 Admin-controlled device provisioning and lifecycle target is planned for INC-05; it is not implemented as a complete workflow. Manufacturing, compromise/revocation and secure secret-delivery policies remain deferred. [Details](#provisioning-policy-and-automation). |

## Digital Recovery Readiness

One initiative covers independent recovery of operational history, Auth/UID
relationships, critical credentials, essential infrastructure and accepted
OTA artifacts. Existing daily managed Firestore backups/PITR remain unchanged.
Policy: daily independent Firestore/Auth exports, 30 days, approximately
24-hour catastrophe RPO; accepted OTA bytes retained for supported lifetime.
The [Recovery Guide](RECOVERY_GUIDE.md#digital-recovery-readiness-implementation)
owns procedures, measured verification, custody, cost and limitations.

Completed under explicit execution authority: recovery project/billing and
restricted export-only cross-project IAM; private expiring/lifetime storage;
daily jobs and Scheduler invocation; real Auth/hash and three application-secret
custody; native failure/stale-success incidents; independent Firestore historical
comparison and six real isolated UID/attribute/hash recoveries; all 11 accepted
OTA download/signature checks; exact serving-image/build-source custody and
live rules/Hosting inventory. Existing native restore evidence was reused.

Accepted 2026-11-16 (Architect approval and CPO authorization). Remaining
limits: human email receipt,
full 26-hour detection timing, actual password login, connected application
reconstruction/failover, second independent custodian and external DNS/account
custody. One historical orphan access record is preserved for incident-specific
reconciliation, not silently repaired. Source promotion, Customer migration,
production identity/data import, deletion, traffic cutover and device work
remain outside this increment. Do not reopen completed preparation or native
restore testing without material new evidence.

## Material readiness items

Evidence below is accepted source at
`11feb67696e69e504592908a8ffafcdcb7271bd0` or explicitly dated evidence in
the linked owner, including the authorized PR #13 production release.
These form a queue for prioritization, not implementation authorization.
"Blocks" identifies an affected acceptance/release claim, not a newly asserted
whole-product shutdown.

### Review enforcement gap

- **Evidence/uncertainty:** October 21 PR #2 merge inspection found no
  required status checks or main protection; the accepted tree has no tracked
  GitHub Actions workflow. Remote policy was not re-inspected here.
- **Impact/blocking:** The accepted review/merge workflow currently depends
  on procedural compliance, not demonstrated enforced CI. This does not
  invalidate completed acceptance; blocks any claim of enforced gates.
- **Durable outcome/dependencies/acceptance:** CPO/Lead Architect prioritize
  a minimal required-check/protection design appropriate to documentation,
  frontend, backend, and firmware changes. Validate check discovery,
  failure-blocking, authorized merge permissions, sandbox-only tests, and
  credential isolation in a separately authorized configuration increment.

### Signing and provenance

- **Evidence/uncertainty:** [Firmware owner](FIRMWARE_SPECIFICATION.md)
  and [provisioning owner](DEVICE_PROVISIONING_GUIDE.md) distinguish the
  original milestone, incorporated tempfix, recovery manifests, and NCS debug
  signatures. Registry `firmware_generation` is incomplete/inconsistent;
  it is not installed-image identity. Original installed anchors were not
  established by synthetic tests; completed replacements had explicit
  one-time authorization.
- **Impact/blocking:** Debug-key verification proves consistency, not
  production trust. Blocks future secure release promotion; it does not
  reopen completed recovery or negate CPO-confirmed physical validation.
- **Durable outcome/dependencies/acceptance:** Approve signer/key custody,
  artifact/config/source identity, per-device installed trust-anchor records,
  compatible update/recovery, and secure distribution. Validate signatures,
  wrong-key rejection and mixed-version recovery with synthetic artifacts
  before any separately authorized device operation. Reuse immutable existing
  manifests; do not publish credential-bearing images.

### Power and autonomy

- **Evidence/mechanism:** The accepted Pilot 1.1 policy enabled the awake
  keeper and disabled requested PSM when VBUS is present, and current field
  supply also enters VBUS. The current
  [power_policy.c](../samples/fairway_power_sandbox/src/power_policy.c)
  (installed OTA image line) removes that unconditional hold and selects PV8
  service mode explicitly; see the Firmware Specification. The legacy policy did not
  distinguish field VBUS from USB service power. Actual field idle consumption,
  pack runtime, and solar energy balance have not been measured.
- **Impact/blocking:** Prevents claims of qualified low-power field operation,
  autonomous runtime, or demonstrated solar sufficiency; solar charging is
  only the operating assumption. It is not proof of a particular field outage.
- **Durable outcome/dependencies/acceptance:** Measure idle/transaction/COMPLETE
  behavior at explicit supply boundaries. Preserve the implemented power policy;
  any further correction needs separately scoped authorization and
  Errata-36/debug-service safety review.
  Assess V25/V50/V75 energy budget with realistic solar/exposure assumptions,
  loading, losses, and service patterns. Preserve 15-second UX, request/COMPLETE
  contracts, and mutually exclusive USB/field power; require compatible recovery
  and measured results before autonomy claims. Need CPO operating/runtime
  targets and prioritization; do not infer wiring from the incomplete BOM.

### Provisioning policy and automation

- **Evidence/known versus missing:** [Provisioning owner](DEVICE_PROVISIONING_GUIDE.md)
  documents centralized transactional identity allocation, one-time issuance,
  prepared rotation with version guards, device-specific build verification,
  and completed recoveries. D-010/D-011 approve a future Admin operating model
  in INC-05 so the CPO can provision, deploy, assign, update and manage Devices
  after approved firmware release without development-agent intervention or
  manual engineering commands, including return to Fairway Refresh inventory
  and redeployment through the existing assignment architecture. Identity,
  credentials, installed firmware and historical operational context persist
  through reassignment; a Customer change alone does not require routine
  reprovisioning or reflashing. The increment will determine whether
  supporting local programming software is needed. This target is not yet
  implemented as a complete workflow. CAP-12 and the provisioning owner
  document a demonstrated D-011 request-boundary defect: an existing backend
  test changes a previously deployed Device to `in_inventory` without clearing
  its prior assignment and expects an operational request to be accepted.
  Normal inventory transitions clear assignment, but the request handler does
  not independently enforce deployed state; INC-05 must resolve this before
  claiming the inventory request-denial invariant.
  Manufacturing serialization, routine rotation/revocation and compromise
  response, and secure secret delivery remain separate deferred policy work.
- **Impact/blocking:** The current allocator and manual workflow do not yet
  provide the approved target level of CPO independence. This is staged device
  provisioning work, not an INC-01 prerequisite or a claim that commissioned
  devices lack identity or credentials.
- **Durable outcome/dependencies/acceptance:** Implement the staged Admin
  workflow within existing identity, signing/provenance, secure input/artifact
  handling and recovery boundaries. Validate concurrent allocation, partial
  issuance, response loss, wrong-device input, prepare/cancel/activate retry,
  secret redaction and field-compatible recovery. Correct and test the D-011
  operational-request denial at the current lifecycle boundary, including
  stale assignment fields, before qualifying return-to-inventory and
  cross-Customer redeployment. The CPO retains physical responsibilities. No
  bulk credentials or fleet operations are authorized by this entry.

## Archived or abandoned work

Superseded milestones, abandoned features, and temporary diagnostic work are
not active backlog items. See `docs/archive.md` for concise historical
disposition and lessons.
