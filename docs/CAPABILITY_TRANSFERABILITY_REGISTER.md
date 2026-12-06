# Capability Transferability and Provisioning Register

**Record state:** CPO-accepted INC-03 assessment; B-01, B-02, B-05, and C-01 are complete without application changes. INC-04 implementation, validation, Placeholder Hills technical qualification, and production release are complete under the CPO-delegated technical acceptance. INC-05 software correction and local validation are complete on the scoped branch; [draft PR #60](https://github.com/josh-fairwayrefresh/fr-main/pull/60) is open for independent Architect review. Workstation installation, physical programming, FRB-0005 operation, production mutation, and deployment remain outstanding. Section 8 of the Architectural Review Brief remains the authoritative completion record.
**Evidence baseline:** Accepted INC-04 `main` at `635f4035e088cf478fc01c718bc555447af498e9` (tree `cf0f133a8a5bcaa3beff72af62e373f9d3f73866`), the current INC-05 scoped-branch source and test results, and current subsystem owner documents.

This is the single canonical map of released Fairway Refresh capabilities,
their shared implementation, Customer-owned configuration and resources,
provisioning paths, Admin coverage, and transferability evidence. It is derived
from accepted source and existing product and release records. A source-level
capability or an existing test is not, by itself, proof that every Customer
workflow has been production-qualified.

Shared application, backend, and firmware functionality is maintained once.
Customer identity, configuration, access, operational resources, and data are
provisioned within their approved Customer boundary. Universal availability
does not imply that a service is active, a resource exists, a feature is
configured, or a user is entitled to it.

The mandatory reuse standard in the
[Engineering Guide](./ENGINEERING_GUIDE.md#mandatory-architectural-reuse)
governs implementation and architectural review. Audit evidence must trace
each capability through its authoritative owner, integration contracts, and
operational dependencies before recommending a change. A missing test or
surface is not, by itself, justification to replace, duplicate, or bypass an
existing capability.

## Reading the register

- **Released** means present in accepted product source and supported by
  existing release or validation evidence. Where production evidence is
  narrower than source coverage, the limitation is stated.
- **Planned** means an accepted roadmap or product objective that is not yet a
  released capability. **Deferred** means recorded work that is not part of the
  current released product.
- **Admin coverage** assesses the released administrative experience and
  identifies whether an action is available in Admin, another authorized
  product interface, a backend API, or an engineering procedure. “Absent” does
  not automatically mean a defect: the entry states whether that surface is
  required by an accepted objective. Coverage includes the designated
  role-based product interfaces, not only the standalone Admin page.
- Treat a missing Admin function as a development gap when an accepted
  requirement makes it a CPO-administered task and the normal workflow still
  depends on engineering intervention. Treat a demonstrated architectural
  defect as a gap when evidence shows material impact to product function,
  security, reliability, or scalability. Qualification limits are evidence
  boundaries, not automatic implementation requests.
- **Prerequisites, dependencies, and defaults** describe both required
  conditions and the behavior before explicit configuration.
- Empty and partially configured Customers are valid. Customer content,
  commissioning, training, and commercial commencement remain CPO
  responsibilities. Technical resource status must not become a commercial
  readiness gate.
- Existing normal error handling and resource reconciliation are sufficient
  for Customer and Course administration. Interrupted data entry may be
  repeated; it does not by itself warrant persistent operation identities,
  specialized retry/recovery controls, or additional interruption tests.
- The Section 8 roadmap in the
  [Architectural Review Brief](./ARCHITECTURAL_REVIEW_BRIEF.md#8-prioritized-roadmap-to-done)
  remains the sole task-completion record. Register entries do not mark
  roadmap work complete.

## INC-04 integration audit — coverage and evidence (2026-12-03)

This crosswalk records the audit against CAP-01 through CAP-16 at the
pre-release checkpoint. The owner,
source of truth, integration contracts, and product requirements remain in
each capability entry below and its linked subsystem owner. Automated and
previously accepted evidence is distinguished from current Placeholder Hills
production qualification. The final release and closure evidence follows this
checkpoint record.

| Capability | Integration evidence exercised or reused | Result and remaining boundary |
|---|---|---|
| CAP-01 Customer/Course/service/assets | Customer-mode operational tests and [`customerOperations.emulator.js`](../fairway_backend/cloudrun_receiver/test/customerOperations.emulator.js); accepted CUST-0002 B-06 evidence; authenticated production Admin read-only inspection of the Customer, Course, menu, and staff views | The existing Customer/Course relationships and Admin edit forms were inspected; forms were canceled without saving. No production resource was created or changed. |
| CAP-02 Customer configuration/branding | Customer branding regression tests; authenticated read-only Customer settings form and live public Cart Menu | The Customer-name branding fallback is active with no logo configured, and the daily-report setting is disabled. No setting or logo was changed. |
| CAP-03 menu register/public menus/QR | [`qr_release.integration.js`](../fairway_backend/cloudrun_receiver/test/qr_release.integration.js); accepted B-06 menu qualification; authenticated register view and Cart QR preview; final live Cart-to-Restaurant navigation for both Customers | The active registrations and stable Customer-specific routes were visible; both production Cart Menus linked to their own Restaurant Menu routes and the X returned to the originating Cart Menu. The Cart QR preview rendered. No menu, QR identity, or route was changed, and no QR was downloaded. |
| CAP-04 identity/access/staff | Accepted INC-04 User Management and staff editor regressions and PR #57 release evidence; Customer-mode staff assignment tests; authenticated read-only staff list | The existing staff-to-Course assignment and the distinction between operational staff and login access were visible. No staff or user record was changed; no user-deletion exercise was added. |
| CAP-05 Cart requests/physical-button service | [`service_suspended_requests.integration.js`](../fairway_backend/cloudrun_receiver/test/service_suspended_requests.integration.js) and QR request integration | Customer-owned service state, request acceptance/suppression, history, and notification behavior pass in the isolated emulator. No physical Device was operated. |
| CAP-06 Cart inventory/Cart Menu | Customer-mode inventory operation tests, [`customerOperations.emulator.js`](../fairway_backend/cloudrun_receiver/test/customerOperations.emulator.js), [`inventory_api.test.js`](../fairway_backend/cloudrun_receiver/test/inventory_api.test.js) current On Cart read/no-manual-publication coverage, accepted B-06 qualification, and final live public Cart routes | CUST-0002 identifies Placeholder Hills, retains its one active Shots category, and links to its own Restaurant Menu; CUST-0001 identifies Monarch Bay and its Tony Lema Course. The X return preserved each originating Cart route. B-06 remains accepted; historical inventory content is not a preservation requirement. No inventory was changed or synthesized. |
| CAP-07 Restaurant inventory/menu | [`customerAssetsRules.emulator.mjs`](../fairway_webapp/cart_operator_dashboard/test/customerAssetsRules.emulator.mjs), accepted B-06 empty Restaurant Menu evidence, and final live public routes | Customer service grants and backend-only writes pass. CUST-0001 displayed Monarch Bay Golf Club / THE LANDING; CUST-0002 displayed Placeholder Hills / `restaurant_menu` in its accepted empty state. Reached from each Cart Menu, the X appeared and returned to that Cart route; direct standalone CUST-0002 access remained usable without an inert X. No Restaurant content was changed. |
| CAP-08 Driving Range QR service | QR and suspended-service emulator integrations | Bay-to-service request mapping, isolation, lifecycle, and suspended-service behavior pass locally. No production bay, service state, or QR registration was changed. |
| CAP-09 Cart performance reporting | [`request_reporting_emulator.js`](../fairway_backend/cloudrun_receiver/test/request_reporting_emulator.js) | Customer-owned request/report projection, exclusions, audit, and concurrent transitions pass. No production report was generated. |
| CAP-10 Daily BevCart Reports | Existing production activation evidence for CUST-0001; current configuration record for CUST-0002 | CUST-0002 remains disabled. No report was run or sent; second-Customer delivery is not claimed or enabled. |
| CAP-11 Cart Operator notifications | QR request emulator's preference, dispatch, and idempotency paths; existing notification tests | Shared request-scoped dispatch passes locally. No real browser push was sent or claimed for Placeholder Hills. |
| CAP-12 fleet registry/assignment/lifecycle | Existing fleet and registry regression evidence; D-011 owner decision; authenticated read-only FRB-0005 record | The Placeholder Hills device remains deployed to its existing Course; no production assignment was changed. Customer-independent return, redeployment, retirement, and request-denial invariants remain INC-05 work. |
| CAP-13 provisioning/credentials | [`credential_lifecycle_emulator.js`](../fairway_backend/cloudrun_receiver/test/credential_lifecycle_emulator.js), 8/8 passed; authenticated read-only Provision Device form | Concurrent, stale-generation, wrong-Device, and recoverable credential transitions pass in the isolated emulator. The production provisioning form was not submitted; no production identity or credential was created, recovered, or displayed. |
| CAP-14 firmware/runtime/diagnostics | Previously accepted firmware host/release evidence and authenticated backend tests; authenticated read-only FRB-0005 record | The registry reports `1.0.0+4` as last confirmed running. No firmware was built for field use, flashed, or physically exercised in this audit. |
| CAP-15 OTA/confirmation | Previously accepted OTA service, release-verification, and Admin regression evidence; authenticated read-only OTA status | FRB-0005 reports confirmed `1.0.0+4`, no pending release, and a 2026-12-03 check-in. No production assignment, download, or activation occurred. |
| CAP-16 Hosting/backend/recovery | Isolated production build; [`test_hosting_release.py`](../fairway_webapp/cart_operator_dashboard/scripts/test_hosting_release.py) and [`hostingReleaseConfig.test.mjs`](../fairway_webapp/cart_operator_dashboard/test/hostingReleaseConfig.test.mjs) | The 12-test local release workflow suite covers pre-build source capture, source-change rejection, exact packaging, mocked staging/publication, rollback, managed-file preservation, and authorization gates. A clean-source build-and-package run preserved 130 files and all 107 accepted Driving Range assets. After separate exact-artifact approval, the same workflow published the preserved 132-entry artifact and verified both production origins; exact source, manifest, and rollback identities are in the Deployment Guide. The ignored legacy `dist` remains separate and is not a production input. |

The customer-owned operational regression command passed 47 tests, and the
Customer operations, reporting, QR, service-suspension, credential-lifecycle,
and asset-rules Firestore emulator harnesses passed against loopback-only
projects. Three outdated emulator fixtures were corrected to match the
accepted Customer-owned service/request schema; the QR harness project ID was
aligned with the runtime's sandbox project guard. These were test-fixture
corrections, not product-code workarounds. The previously accepted full
frontend/browser evidence remains applicable because application source was
unchanged.

On 2026-12-03, the production Admin browser was authenticated for read-only
Placeholder Hills qualification. The Customer and Course edit forms were
opened and canceled; the customer-name logo fallback, disabled daily-report
setting, active Cart and Restaurant registrations, permanent Cart route, QR
preview, and existing staff Course assignment were inspected. The fleet record
and OTA status showed the existing deployed FRB-0005 running `1.0.0+4`; the
OTA view reported no pending release and a current check-in. The Provision
Device and Reports surfaces were viewed without submitting a provisioning
request or generating a report. No production setting, access grant, staff or
user record, inventory, menu, QR identity, device assignment, credential,
service state, report, or OTA target was changed. No user deletion or physical
Device operation was performed.

The public Cart Menu currently shows one active Shots category. The CPO
confirmed that historical Placeholder Hills inventory content is not a
preservation requirement; B-06 acceptance remains valid. Its accepted
production dashboard/inventory/menu outcomes and the current-data integration
tests are reused rather than repeated. The Cart UI requires a separate Course
sign-in; no Course credentials were requested or used, and no synthetic
inventory was created. No CUST-0001 data or operational state was changed.
At this pre-release checkpoint, B-12 and INC-04 were still awaiting the
Architect's disposition. The completed production qualification is recorded
below; no CPO-managed content or commercial launch was treated as a technical
prerequisite.

## INC-04 final Placeholder Hills qualification and production closure (2026-12-03)

The Lead Architect accepted the exact PR #58 source candidate and preserved
Hosting artifact. PR #58 merged at `635f4035e088cf478fc01c718bc555447af498e9`
with tree `cf0f133a8a5bcaa3beff72af62e373f9d3f73866`; Hosting version
`7a3c715e58668bf2`, release `1796324936754000`, is live on both production
origins. The detailed artifact hashes, rollback reference, Admin authorization
check, and release integrity verification are in the
[Deployment Guide](./DEPLOYMENT_GUIDE.md#inc-04-restaurant-menu-close-navigation-production-release-and-closure-2026-12-03).

Production navigation was verified without changing data:

- CUST-0001 Cart Menu → `/cartmenus/cust-0001_restaurant_menu` → X returned
  to the CUST-0001 Cart Menu. The Restaurant Menu displayed Monarch Bay Golf
  Club / THE LANDING and no Placeholder Hills identity.
- CUST-0002 Cart Menu → `/cartmenus/cust-0002_restaurant_menu` → X returned
  to the CUST-0002 Cart Menu. The Restaurant Menu displayed Placeholder Hills
  / `restaurant_menu`; the Cart Menu retained its existing Shots category.
- Direct standalone CUST-0002 Restaurant Menu access remained available with
  no inert close control when there was no prior page.

Together with the accepted B-06 qualification, the customer-owned emulator
integration paths, read-only Admin configuration inspection, and previously
accepted regression evidence recorded above, this completes applicable
Placeholder Hills technical qualification. B-03, B-04, B-07–B-09, B-11, and
B-12 are complete. B-06 remains accepted; historical Placeholder Hills
inventory content is not a preservation requirement. No production user
deletion, Customer configuration, staff assignment, inventory, menu, service
state, report, QR identity, credential, Device assignment, firmware, or
operational history was changed. No physical Device operation occurred.

At INC-04 closure, D-011 and B-10 remained assigned to INC-05 and no INC-05
implementation had commenced. INC-05 is now in software implementation and
local validation as recorded above. CPO-managed content, training, commercial
launch, and actual future user or Device operations remain outside the
INC-04 technical closure.

## Capability inventory

### CAP-01 — Customer, Course, service, and asset structure

- **Lifecycle:** Released.
- **Status:** B-05 normal technical provisioning is accepted; broader B-12
  technical qualification is complete for applicable Customer workflows.
- **Implementation owner:** Shared Admin API and fleet provisioning in
  [`index.js`](../fairway_backend/cloudrun_receiver/index.js),
  [`customers.js`](../fairway_backend/cloudrun_receiver/lib/fleet/customers.js),
  [`courses.js`](../fairway_backend/cloudrun_receiver/lib/fleet/courses.js),
  and [`customer_menus.js`](../fairway_backend/cloudrun_receiver/lib/customer_menus.js).
- **Configuration owner:** The Customer owns its account configuration,
  Courses, services, and assets. A Course supplies operating context; it is not
  the owner of Customer data, inventory, menus, or entitlements.
- **Prerequisites, dependencies, and defaults:**
  Customer creation requires a name. Course creation requires a valid IANA
  timezone and an explicit operation type in
  Admin. Creating a Customer establishes its Restaurant Menu registration.
  Creating a Cart Course creates its service and cart asset and reconciles the
  corresponding Cart Menu. A Driving Range Course creates its service in the
  suspended state. New Customers may have no Courses, products, staff, or
  populated menus.
- **Provisioning path:** Admin **Customers & Courses** creates and edits the
  Customer and Courses. The Course transaction creates its Course, service,
  and (for Cart operation) asset together. Normal setup automatically
  reconciles menu defaults; the existing idempotent reconciliation capability
  is retained behind its underlying Admin path, without a visible
  **Provision missing defaults** control.
- **Activation authority:** Global Admin provisions the technical structure.
  The CPO owns operational content and decides when to commence commercial
  operations. An authorized operator explicitly resumes a suspended Driving
  Range service.
- **Isolation evidence:** Customer-scoped storage and ownership checks are
  implemented in the backend. Menu API tests exercise Customer ownership and
  preservation. The accepted ownership and cutover boundary is documented in
  the [Engineering Guide](./ENGINEERING_GUIDE.md#customer-ownership-decision-2026-11-15).
- **Transferability evidence:** INC-01 established the accepted Cart and
  Restaurant Menu outcomes for CUST-0002. The final INC-04 qualification
  reused those accepted outcomes with current read-only Admin and public-route
  evidence plus the customer-owned emulator paths recorded above. It does not
  imply that every optional service or asset is configured for every Customer.
- **Admin coverage:** **Complete** for normal Customer/Course creation and
  editing, Cart operation selection, and automatic default provisioning. The
  Customer/Course/service/asset/menu workflows are available through existing
  Admin surfaces; applicable resource and menu state can be inspected there.
- **Remaining gap:** No material provisioning defect is demonstrated for
  normal Customer or Course administration. Existing error handling is
  accepted; interrupted entry may be repeated. No persistent operation
  identity, create replay contract, specialized retry control, or additional
  recovery test is recommended. Preserve accepted B-06 behavior.
- **Roadmap reference:** B-05, B-06, B-08, B-12, C-01, C-02, and C-05.

### CAP-02 — Customer configuration and branding

- **Lifecycle:** Released.
- **Status:** Shared branding behavior and Admin logo controls are released
  through INC-04. Customer-specific branding transferability is qualified for
  the current configuration.
- **Implementation owner:** Shared Customer configuration and branding
  services; public presentation uses the shared application and menu templates.
  Branding behavior is specified in the
  [UX Specification](./UX_SPECIFICATION.md#customer-menu-register-and-restaurant-menu)
  and implemented through
  [`customer_branding.js`](../fairway_backend/cloudrun_receiver/lib/customer_branding.js)
  and the public application.
- **Configuration owner:** Customer record owns its name, comments, daily
  report settings, and optional branding. Customer logo bytes and their
  immutable, Customer-scoped public reference remain Customer-specific.
- **Prerequisites, dependencies, and defaults:**
  Customer name is required. Comments and logo are optional. A missing or
  unavailable logo uses the Customer-name
  fallback. Daily BevCart Reports default disabled and require a valid
  Customer recipient before enablement.
- **Provisioning path:** Admin **Customers & Courses** edits the Customer name,
  comments, daily report setting/recipient, and uploads/replaces a source PNG
  through the existing Customer-scoped branding owner. Clearing removes only
  the active reference; content-addressed historical logo bytes remain
  immutable.
- **Activation authority:** Global Admin manages Customer settings. Customer
  identity, brand, and report recipient are Customer-specific; report
  activation and production changes retain their separate release and CPO
  authorization boundaries.
- **Isolation evidence:** The shared menu template consumes Customer-owned
  branding rather than Customer-specific template forks. The release record
  documents the CUST-0001 logo and Customer-scoped immutable URLs; INC-02
  verified neutral shared PWA metadata.
- **Transferability evidence:** The shared template displayed the existing
  CUST-0001 Customer logo and the CUST-0002 Customer-name fallback. Accepted
  browser regressions cover the Admin logo controls. The empty-logo fallback
  is valid; no Placeholder Hills logo was uploaded or changed.
- **Admin coverage:** **Released in INC-04.**
  Customer identity, report settings, and logo upload/replacement/clearing are
  available through the existing Customer editor. Brand content remains
  optional and is not a provisioning prerequisite.
- **Remaining gap:** No implementation gap is demonstrated. Preserve the
  shared template and optional Customer-specific branding; no Customer-specific
  template fork or branding workflow is proposed.
- **Roadmap reference:** B-02, B-07, B-12, C-01, C-02, and C-05.

### CAP-03 — Customer Menu Register, public menus, and menu QR codes

- **Lifecycle:** Released.
- **Status:** Shared QR request behavior and property-specific Admin
  registration/sign export are released through INC-04; Placeholder Hills
  menu-register and public-route qualification is complete.
- **Implementation owner:** [`customer_menus.js`](../fairway_backend/cloudrun_receiver/lib/customer_menus.js),
  Customer menu APIs, shared public-menu templates, and
  [`CustomerMenus.jsx`](../fairway_webapp/cart_operator_dashboard/src/admin/CustomerMenus.jsx).
- **Configuration owner:** Each Customer owns its menu register, permanent
  menu identity, type, current name-derived URL, aliases, archive state, and
  relationship to a Cart asset. Menu content is owned by the relevant
  Restaurant or Cart inventory capability, not by a competing menu catalog.
- **Prerequisites, dependencies, and defaults:**
  Customer creation establishes an empty Restaurant Menu. Each Cart asset
  receives its corresponding Cart Menu.
  Menus may validly contain no products. Public menu content reflects saved
  source data; there is no separate publish step.
- **Provisioning path:** Admin **Customers & Courses** creates and edits menu
  registrations and provides QR preview/PNG download; the exact control
  placement and presentation are specified in the
  [UX Specification](./UX_SPECIFICATION.md#customer-menu-register-and-restaurant-menu).
  Standalone download and Archive controls are not exposed. Automatic menu
  provisioning and existing idempotent reconciliation remain unchanged. User
  access to each dashboard is granted separately in User Management.
- **Activation authority:** Global Admin registers and edits menus and grants
  access. Existing archive state, backend behavior and historical records are
  preserved, but no archive action is exposed in Admin without an established
  restoration workflow. Authorized Customer users manage menu content through
  the appropriate dashboard.
- **Isolation evidence:** Public aliases resolve through Customer-owned
  register entries. Tests cover ownership, explicit grants, URL resolution,
  empty restaurant menus, and preservation of existing Cart inventory and
  aliases. See [`customer_menus_api.test.js`](../fairway_backend/cloudrun_receiver/test/customer_menus_api.test.js).
- **Transferability evidence:** The CUST-0002 production qualification
  verified the Cart dashboard with existing products, the empty Restaurant
  dashboard, both public URLs, and Cart-to-Restaurant navigation. This is the
  completed B-06 scope; that evidence alone did not establish broader B-12
  qualification. The final B-12 outcome is recorded in the closure section
  below.
- **Navigation integration:** The Cart Menu's Restaurant link continues to
  resolve the active same-Customer registered slug. The Restaurant close
  action returns through browser history; it does not add a reciprocal route
  registry or Customer-specific navigation logic.
- **Admin coverage:** **Complete** for menu registration, editing, permanent
  URL/alias management, and inline QR preview/PNG download. Default
  provisioning remains automatic, with the underlying reconciliation
  capability retained. Archive state and historical records remain preserved;
  no visible archive control or restoration workflow is in scope. Content
  remains managed in the applicable inventory dashboard.
- **Remaining gap:** No B-06 gap is identified. Maintain accepted empty
  states and existing URL and inventory preservation.
- **Roadmap reference:** B-07 and B-12.

### CAP-04 — Authentication, user access, and operational staff

- **Lifecycle:** Released.
- **Status:** Released workflows are mapped; cross-Customer qualification
  for the applicable INC-04 access and staffing workflows is complete.
- **Implementation owner:** Firebase Authentication, the backend
  `user_access` authorization service, Admin User Management, and Customer
  staff workflows. The shared Admin interface is in
  [`AdminUserManagement.jsx`](../fairway_webapp/cart_operator_dashboard/src/admin/AdminUserManagement.jsx)
  and [`CustomerStaff.jsx`](../fairway_webapp/cart_operator_dashboard/src/admin/CustomerStaff.jsx).
- **Configuration owner:** Firebase Authentication owns login identity.
  `user_access/{uid}` owns global Admin or explicit Customer menu/service
  grants. Customer-owned staff records are operational names and Course
  assignments; they do not grant login or application access.
- **Prerequisites, dependencies, and defaults:**
  A valid authenticated identity and explicit access record are required. No
  Customer, menu, service, or Admin entitlement
  is inferred from username or email. Operational staff can exist without
  login access.
- **Provisioning path:** Global Admin creates or manages users, passwords,
  activation state, and explicit grants in User Management; the Customer
  staff panel manages operational names and Course assignments separately.
- **Activation authority:** Global Admin grants application access. The CPO
  determines which real people receive accounts and operational assignments.
- **Isolation evidence:** Backend authorization validates Customer, menu, and
  service ownership. Tests deny unauthorized Customer/menu/service access.
  Admin reconciliation exposes missing, invalid, and orphaned access records
  rather than silently granting access.
- **Lifecycle controls:** The directory groups validated global Admins and
  Customer-associated users from the existing Auth, `user_access/{uid}`, and
  Customer records. Admins can permanently delete another Auth identity and
  its access record, or remove an orphaned access record. Self-deletion,
  protected system Admin deletion, and removal of the last active global
  Admin are denied. Deletion preserves operational staff identities and
  historical Customer records; cross-service partial failure is explicit.
- **Transferability evidence:** Shared identity and grant workflows support
  additional Customers without Customer-specific code. Customer-scoped access
  denial is covered by emulator tests; the read-only Placeholder Hills Admin
  view confirmed the existing operational Course assignment remains separate
  from application login access. No production grant, deletion, or assignment
  was performed.
- **Admin coverage:** Supported account creation, grants, password changes,
  activation state, Customer-grouped reconciliation, permanent Auth/access
  deletion, and staff workflows are released through INC-04. The staff
  Course-assignment correction is deployed through PR #57.
  Reconciliation exposes missing, invalid, and orphaned access records without
  silently granting access.
- **Remaining gap:** No separate production user-deletion exercise was
  performed or claimed. The CPO accepted the delivered Admin presentation;
  the staff Course-assignment defect is corrected and deployed, with actual
  production assignment changes remaining CPO-managed. Invitations and
  self-service recovery are not current requirements.
- **Roadmap reference:** B-04, B-12, and C-01.

### CAP-05 — Cart request operations and physical-button service

- **Lifecycle:** Released.
- **Status:** Shared workflow is released; broader Placeholder Hills
  technical qualification is complete for the applicable current configuration.
- **Implementation owner:** Shared Cart Operator application, authenticated
  receiver/request lifecycle, and the modular nRF9151 runtime described in the
  [UX Specification](./UX_SPECIFICATION.md#golfer-button-and-indicator-behavior)
  and [Firmware Specification](./FIRMWARE_SPECIFICATION.md#runtime-behavior).
- **Configuration owner:** Customer-owned service state and device assignment
  determine the applicable Course and service group. The Device registry
  owns permanent identity and current assignment; request records retain
  event-time context.
- **Prerequisites, dependencies, and defaults:**
  A commissioned, authenticated Device must be assigned to a Customer
  service. Operators use the shared authenticated
  queue, History, Complete/Cancel, and persistent Resume/Suspend controls.
  Course-local schedule fields do not activate the current service behavior.
- **Provisioning path:** Admin creates the Course/service and assigns Devices
  through Fleet Management. The CPO handles physical assembly, SIM and field
  commissioning. Authorized operators manage request and service operations
  in Cart UI.
- **Activation authority:** Admin controls software registry assignments;
  physical deployment is CPO-managed. Authorized operators explicitly change
  persistent service state.
- **Isolation evidence:** Receiver authentication and request ownership are
  tied to the exact registered Device and Customer service. User grants,
  service boundaries, request identity, duplicate demand handling, and
  completion correlation have source and regression coverage.
- **Transferability evidence:** The firmware and backend are shared; current
  field commissioning evidence is Device-specific. Placeholder Hills FRB-0005
  and OTA status were inspected read-only, and the customer-owned service and
  request integration paths passed in the isolated emulator. No production
  button request or physical Device operation was induced.
- **Admin coverage:** **Complete** for the released provisioning scope:
  Admin manages Course/service setup and Device registry assignment/lifecycle.
  Operational queues, service controls, and notification preferences live in
  the authorized Cart application by design; a duplicate Admin control plane
  is not required.
- **Remaining gap:** No additional Admin feature is indicated by the current
  evidence. Physical Device operation remains CPO-managed; autonomous Device
  provisioning and deployment remain INC-05/B-10.
- **Roadmap reference:** B-08, B-10/INC-05, and B-12.

### CAP-06 — Cart Inventory and golfer-facing Cart Menu

- **Lifecycle:** Released.
- **Status:** The tested B-06 dashboard and preservation outcomes are
  accepted; applicable B-12 inventory/menu transferability qualification is
  complete.
- **Implementation owner:** Shared Cart Inventory UI and Customer-owned
  inventory operations, as specified in
  [Cart Inventory Management and Golfer Menu](./UX_SPECIFICATION.md#cart-inventory-management-and-golfer-menu-approved-product-behavior).
- **Configuration owner:** The Customer's Cart asset owns its catalog and
  inventory state. The associated Customer service owns its service state and
  history. Courses provide operating context, not a second inventory owner.
- **Prerequisites, dependencies, and defaults:**
  A Cart asset and appropriate explicit access grants are required. A newly
  provisioned catalog may be empty; no
  product, quantity, or commercial content is copied from another Customer.
  The public menu shows saved active On Cart products only.
- **Provisioning path:** The Cart service/asset is established through
  Customer/Course provisioning. An Admin or explicitly entitled Customer
  user opens Cart Inventory from the shared Cart UI to populate and manage
  products, categories, stock, sales, audit/export history, shifts, and
  closeout.
- **Activation authority:** Admin provisions resources and access. The CPO
  owns product population and operational commencement; authorized operators
  perform daily stock and service operations.
- **Isolation evidence:** Current Customer storage and access rules prevent
  cross-Customer inventory reads/writes. Existing regression tests and the
  CUST-0002 B-06 qualification preserve existing products and valid empty
  Restaurant state.
- **Transferability evidence:** INC-01 verified the existing CUST-0002 Cart
  dashboard and inventory preservation. Final production checks verified the
  CUST-0002 public Cart identity and existing Shots category, and its
  same-Customer Restaurant navigation and return. Existing customer-owned
  inventory tests cover writes and current On Cart publication behavior.
  Historical inventory content is not a preservation requirement.
- **Admin coverage:** **Complete.** Global Admin and explicitly entitled
  users can manage inventory in the shared Cart UI; Admin provisions the
  asset and grants. CPO-owned catalog population is intentionally separate.
  Empty inventory is a valid initial state.
- **Remaining gap:** No material Admin gap is demonstrated. Do not add a
  content-population prerequisite.
- **Roadmap reference:** B-08 and B-12.

### CAP-07 — Restaurant Menu Inventory and public Restaurant Menu

- **Lifecycle:** Released.
- **Status:** The tested B-06 dashboard and public-menu outcomes are
  accepted; applicable B-12 Customer transferability qualification is
  complete.
- **Implementation owner:** Shared Restaurant inventory dashboard and public
  menu template, under the
  [Customer Menu Register and Restaurant Menu](./UX_SPECIFICATION.md#customer-menu-register-and-restaurant-menu)
  owner.
- **Configuration owner:** The Customer-owned Restaurant Menu registration
  owns its identity and public URL; its independent catalog owns Restaurant
  products and availability. It does not share Cart quantities, sales,
  shifts, or inventory balances.
- **Prerequisites, dependencies, and defaults:**
  Customer provisioning creates an empty Restaurant Menu. Empty catalog and
  categories are valid. Public content
  shows saved active On Menu products and does not invent omitted prices or
  descriptions.
- **Provisioning path:** Admin manages the registration and explicit user
  grant. Authorized users manage the Restaurant catalog in its dashboard.
- **Activation authority:** Global Admin controls registration and access;
  CPO-managed users populate content and decide operational use.
- **Isolation evidence:** Separate Customer-owned catalog and explicit menu
  grants; regression tests cover ownership and public menu behavior.
- **Transferability evidence:** The accepted CUST-0002 qualification verified
  the empty Restaurant dashboard and Customer-specific URL. Final production
  checks verified both Customers' Cart-to-Restaurant routes, history-based X
  return, and standalone Placeholder Hills Restaurant Menu access.
- **Navigation finding and correction:** The shared public Restaurant route
  did not expose a close action, while the Customer-configurable Restaurant
  dashboard opened it in a new tab; the existing Cart inventory preview was
  the only menu surface with an X. The Restaurant dashboard now opens its
  public route in the same tab, and the shared public template provides an
  upper-right X on Restaurant menus when browser history has a prior page.
  The action returns to that page (including the Cart Menu or management
  dashboard). A direct standalone entry without prior history remains
  standalone and does not show a nonfunctional close control. Cart preview
  behavior is unchanged.
- **Regression evidence:** `restaurantMenuHistory.browser.mjs` verifies
  dashboard-to-Restaurant and Cart-to-Restaurant return navigation, direct
  standalone rendering, and the close control's placement. The existing
  `inventoryMenuViewer.browser.mjs` continues to verify the Cart preview X
  returns to Inventory without losing its screen state.
- **Admin coverage:** **Complete.** Admin manages registration and access;
  the role-based Restaurant dashboard provides catalog editing. No catalog
  population is required for technical provisioning.
- **Remaining gap:** No material Admin gap is demonstrated. Preserve
  independent Restaurant/Cart data and the valid empty state.
- **Cross-capability integration:** Cart public navigation uses the
  Customer-registered Restaurant Menu slug, and the Restaurant Menu's X
  returns through browser history rather than introducing a Customer-specific
  route or second menu registry. The shared public template preserves direct
  standalone access; Cart's Inventory preview close remains scoped to its
  mounted Inventory workspace.
- **Roadmap reference:** B-07 and B-12.

### CAP-08 — Driving Range QR service and bay-side requests

- **Lifecycle:** Released.
- **Status:** Released and operational for the documented Range. Configurable
  Admin registration and sign export are deployed through INC-04. Placeholder
  Hills has no Driving Range Course, so no second-Customer range operation was
  applicable to its qualification.
- **Implementation owner:** Shared Driving Range Course operation, public
  bay-side application, request service, and operator workflow specified in
  [Driving Range QR requests](./UX_SPECIFICATION.md#driving-range-qr-requests-review-increment).
- **Configuration owner:** The Customer owns the Driving Range Course,
  service, and QR bay identities. Each QR bay side is an operational
  location, not a Device. The service uses the shared request lifecycle and
  may display the Customer's active Restaurant Menu.
- **Prerequisites, dependencies, and defaults:**
  Create a Course with immutable `driving_range` operation type and valid
  timezone. The service starts suspended. At initial register creation, Admin
  accepts the property's bay count (currently 1–250 per transaction) and
  creates permanent A/B identities for each bay. No Customer content or menu
  is required for an empty valid initial state; an existing register and its
  count cannot be replaced through this workflow.
- **Provisioning path:** Admin creates the Driving Range Course, registers its
  property-specific count through **QR bays & signs**, and downloads a
  printable PDF generated from the authoritative Customer/Course/service
  register. The established production URL convention and QR request handler
  are reused; the client does not supply or persist a second mapping.
- **Activation authority:** Authorized operator resumes/suspends the service.
  Global Admin manages the Course; CPO manages physical sign placement and
  operational readiness.
- **Isolation evidence:** Public bay requests use the owning Customer/Course
  service, with independent A/B identities, replay-safe submission handling,
  and shared authorization for operator completion. Production source and
  request evidence is specific to the currently qualified Range.
- **Transferability evidence:** One deployed Driving Range is documented.
  Placeholder Hills has no Driving Range Course, so no second-Customer range
  provisioning was required or claimed. The deployed Monarch register and
  accepted provisioning/regression evidence qualify the shared capability;
  no synthetic Placeholder Hills range or bay register was created.
- **Admin coverage:** **Released through INC-04.**
  The CPO can select the bay count, establish the permanent A/B register, and
  download signs from that register in Admin. Existing Monarch registrations,
  URLs, and installed signs were not modified by the release.
- **Remaining gap:** No additional implementation gap is demonstrated.
  Export does not activate service or claim physical sign placement. The
  250-bay transaction limit is an explicit technical boundary; a requirement
  to exceed it needs separate design review. No Placeholder Hills Driving
  Range capability is claimed.
- **Roadmap reference:** B-08, B-11, B-12, C-01, C-02, and C-05.

### CAP-09 — Cart Request Performance Report and operational analytics

- **Lifecycle:** Released.
- **Status:** Released; customer-scoped report qualification is complete for
  the applicable configuration. No Placeholder Hills report was generated.
- **Implementation owner:** Shared Cart KPIs, History, weather/sales/service
  projections, and Admin PDF generation defined in
  [Admin Button Activity Report](./UX_SPECIFICATION.md#admin-button-activity-report-review-increment)
  and [CPO Stats Fix Reporting Requirements](./UX_SPECIFICATION.md#cpo-stats-fix-reporting-requirements).
- **Configuration owner:** Course-local timezone and optional Course
  location; source request, service-event, and sales records remain with
  their established owners.
- **Prerequisites, dependencies, and defaults:**
  Admin report generation requires a valid Customer/Course pair and date
  range. Weather decoration is optional when no
  location or weather register is available; failures do not become false
  zero-activity reports. Cart KPIs use current service/request evidence.
- **Provisioning path:** Global Admin uses Admin **Reports** to select
  Customer, Course, dates, and generate/download a PDF. Course timezone and
  optional location are configured in **Customers & Courses**.
- **Activation authority:** Global Admin selects and generates reports.
  Reporting exclusions require explicit global Admin action and do not alter
  operational request outcomes.
- **Isolation evidence:** Report APIs validate the Customer/Course ownership
  relationship and require global Admin. Requests, weather, and sales use
  their existing scoped sources.
- **Transferability evidence:** Shared calculations and ownership checks are
  covered by the accepted customer-owned tests. Placeholder Hills report
  configuration was inspected read-only and remains disabled; no production
  report was generated. The configured disabled state is not a delivery
  failure or commercial-readiness condition.
- **Admin coverage:** **Complete** for the released report selection,
  generation, and download. A global Admin can exclude/restore reporting
  outcomes in Cart Operator History; that control is not on the Admin Reports
  screen.
- **Remaining gap:** No material Admin gap is demonstrated for the released
  report workflow. A Placeholder Hills production report was not required
  while its setting remains disabled; the separately deferred Driving Range
  report is not implied by the Cart report.
- **Roadmap reference:** B-09 and B-12.

### CAP-10 — Daily BevCart Reports and delivery

- **Lifecycle:** Released; production delivery is enabled for CUST-0001.
  CUST-0002 remains disabled.
- **Status:** CUST-0001 production delivery is active; second-Customer delivery
  remains intentionally disabled and no Placeholder Hills delivery is
  claimed.
- **Implementation owner:** Shared daily report generation, snapshot,
  delivery, retry, and alert services documented in
  [Daily BevCart Reports](./UX_SPECIFICATION.md#daily-bevcart-reports) and
  the [Deployment Guide](./DEPLOYMENT_GUIDE.md#daily-bevcart-reports--prepared-release).
- **Configuration owner:** Customer owns `daily_reports.enabled` and its
  recipient. Course/service timezone and operational source records remain
  owned by their Customer services.
- **Prerequisites, dependencies, and defaults:**
  Reports are disabled for a new Customer. Enabling requires a valid
  recipient. Only eligible Cart services produce
  reports; Restaurant services are excluded. Sender, scheduler, retention,
  and monitoring are shared platform configuration.
- **Provisioning path:** Global Admin sets the Customer enablement/recipient
  in **Customers & Courses**. Delivery infrastructure is deployed and
  activated using the authorized operational release procedure.
- **Activation authority:** Global Admin configures the Customer recipient;
  production delivery activation and recipient changes remain subject to
  release and CPO authorization.
- **Isolation evidence:** Worker checks Customer/service ownership and takes
  bounded snapshots; retry and uncertain-send behavior are documented in the
  deployment and recovery owners.
- **Transferability evidence:** Source and emulator tests cover
  Customer-level configuration and ownership. Production activation remains
  CUST-0001-specific; the read-only Placeholder Hills setting is disabled, so
  no second-Customer production delivery was enabled or claimed.
- **Admin coverage:** **Complete** for Customer-level enablement and recipient
  configuration. Sender, scheduler, alerts, and delivery operations are
  shared platform responsibilities, not per-Customer Admin controls.
- **Remaining gap:** No Customer Admin function is missing from the released
  configuration workflow. CUST-0002 remains intentionally disabled; no
  production send was needed to qualify that configured state. This does not
  justify additional Admin controls.
- **Roadmap reference:** B-09 and B-12.

### CAP-11 — Cart Operator push notifications

- **Lifecycle:** Released.
- **Status:** Shared notification behavior and applicable Customer-scoped
  qualification are complete; no Placeholder Hills push was sent.
- **Implementation owner:** Shared notification preferences, browser
  subscription registration, dispatch, and deep links specified in
  [Cart Operator Push Notifications](./UX_SPECIFICATION.md#cart-operator-push-notifications-source-behavior-and-dated-physical-validation).
- **Configuration owner:** The authenticated user's Customer/Course
  preference is separate from application access, browser permission, and
  the browser's push subscription.
- **Prerequisites, dependencies, and defaults:**
  A user must have the relevant service access. Notification preferences are
  explicitly enabled per authorized
  Course; browser permission/subscription may still be unavailable.
- **Provisioning path:** Users set preferences in the Cart Operator
  application. The authenticated backend registers subscriptions and sends
  eligible request notifications.
- **Activation authority:** Each user controls their own preference.
  Subscription registration is authenticated; service access remains an
  Admin grant.
- **Isolation evidence:** Dispatch is scoped to the request's Customer/Course
  and active subscriptions with that saved preference. Tests cover preference
  eligibility and duplicate handling.
- **Transferability evidence:** Shared Customer/Course scoping is source
  tested. Production physical acceptance is dated evidence for the deployed
  workflow. No Placeholder Hills request or live browser push was generated;
  local dispatch/eligibility evidence and read-only production state were
  reused without creating synthetic activity.
- **Admin coverage:** **Absent by design** for changing another user's
  notification preference. The user-facing controls and backend provide the
  released workflow; Admin controls access, not preference or browser
  permission.
- **Remaining gap:** No separate Admin notification preference control is
  required. Do not treat a checked preference as proof of browser delivery.
- **Roadmap reference:** B-09 and B-12.

### CAP-12 — Device fleet registry, assignment, and lifecycle

- **Lifecycle:** Released registry, inventory, and assignment functions;
  Customer-independent redeployment under D-011 is an approved target and is
  not yet end-to-end qualified.
- **Status:** Current inventory and deployment primitives are present.
  Cross-Customer redeployment and its history, routing, and request-denial
  invariants remain for INC-05 qualification.
- **Implementation owner:** Shared fleet registry and Admin Fleet Management
  in [`AdminApp.jsx`](../fairway_webapp/cart_operator_dashboard/src/admin/AdminApp.jsx),
  [`devices.js`](../fairway_backend/cloudrun_receiver/lib/fleet/devices.js),
  fleet API, and [Device Provisioning Guide](./DEVICE_PROVISIONING_GUIDE.md#fleet-model).
- **Configuration owner:** The permanent `devices/{deviceId}` record owns
  current Customer/Course/service-group/location assignment, SIM metadata,
  lifecycle state, and commissioning/service records. Historical requests
  retain their original event-time context.
- **Prerequisites, dependencies, and defaults:**
  A permanent Device identity must exist. New inventory Devices are
  unassigned. Assignment must reference a Course
  under the selected Customer. `in_inventory` has no active Customer, Course,
  service, or location assignment. Registry state does not prove physical
  deployment.
- **Provisioning path:** Admin Fleet provides inventory, assignment,
  lifecycle, commissioning metadata, refresh, and Device-to-SIM export. The
  existing workflow returns an assigned Device to inventory before a new
  deployment; D-011 does not create a separate transfer workflow.
- **Activation authority:** Global Admin changes software registry state and
  assignments. The CPO manages physical hardware and field placement.
- **Isolation evidence:** Backend validates exact Customer/Course ownership,
  Device identity, and allowed lifecycle transitions. Direct assignment
  mutation rejects changing the Customer on an already-assigned Device;
  `updateDeviceState` clears assignment on return to inventory and accepts
  assignment data when deploying from inventory. Existing Admin API tests
  cover assignment clearing and direct cross-Customer rejection, but not a
  complete return-to-inventory then redeployment-to-another-Customer cycle.
  A source comment describes no cross-Customer transfer workflow; that
  limitation applies to direct assignment mutation, not the separate
  inventory-mediated state transitions.
  See [`admin_api.test.js`](../fairway_backend/cloudrun_receiver/test/admin_api.test.js).
- **Transferability evidence:** Shared registry structures can represent
  additional Customers and current assignment drives request attribution.
  Existing tests do not establish preservation of all D-011 history fields
  through cross-Customer redeployment. A D-011 request-boundary gap was
  demonstrated before the current correction:
  `isDeviceCommunicationAllowed` permits general communication for inventory
  Devices, and `handleDeviceEvent` did not independently require `deployed`.
  The pre-fix request test changed only a previously deployed Device's state
  to `in_inventory`, retained its Customer/Course assignment, and asserted
  HTTP 200 plus a persisted operational request.
  Normal lifecycle transitions clear assignment, so this is not evidence that
  a valid unassigned inventory Device can create a request or that production
  contains a stale record; it proves the request boundary trusts retained
  assignment fields instead of enforcing D-011 from current lifecycle state.
  See [`index.test.js`](../fairway_backend/cloudrun_receiver/test/index.test.js)
  and [`handleDeviceEvent`](../fairway_backend/cloudrun_receiver/index.js).
- **Admin coverage:** **Complete** for current registry listing, assignment,
  inventory return, lifecycle, metadata, commissioning record, refresh, and
  export functions. **Not yet qualified** for the complete D-011
  cross-Customer lifecycle and operational-request denial invariant.
  The request-boundary gap above was corrected and the focused regression
  now requires denial and zero persistence.
  Admin-controlled hardwired deployment is in software implementation under
  INC-05; physical deployment remains CPO-managed.
- **INC-05 correction:** The authoritative `handleDeviceEvent` boundary now
  rejects operational `button_press` requests unless the Device is currently
  `deployed`, including a stale-assignment inventory Device. The regression
  requires HTTP 403 and zero persisted requests. Legitimate management and
  firmware communications remain separate. The focused backend suite passes.
- **Remaining gap:** Qualify the complete existing-workflow lifecycle,
  identity/SIM/credential/firmware and maintenance-history continuity,
  historical Customer attribution, current-assignment routing, and
  operational-request denial while in inventory. Do not introduce a separate
  transfer system or routine reprovisioning, credential regeneration, or
  firmware flashing for Customer reassignment.
- **Roadmap reference:** D-010–D-011, B-03, B-10/INC-05, B-12, and C-03–C-05.

### CAP-13 — Device provisioning and credential lifecycle

- **Lifecycle:** **Released, partial** Admin allocation and one-time
  credential issue/recovery. INC-05 extends the existing workflow with
  hardwired deployment; complete D-010/D-011 lifecycle qualification remains
  outstanding.
- **Status:** Existing Provision Device is retained without redesign. The
  INC-05 implementation hands its one-time result to hardwired initial
  installation and adds storage-preserving hardwired updates from an exact
  approved artifact. The one-time setup utility pins the installed runtime,
  programmer, and commissioner paths; it has not been installed or run.
- **Implementation owner:** Shared backend allocator, credential lifecycle,
  one-time Admin credential display, and protected USB provisioning described
  in the [Device Provisioning Guide](./DEVICE_PROVISIONING_GUIDE.md#provisioning-workflow)
  and [Firmware Specification](./FIRMWARE_SPECIFICATION.md#device-specific-provisioning-implementation--increments-2-3b-and-3c).
- **Configuration owner:** Backend Device identity and credential verifier
  are authoritative. Plaintext credential is delivered once; the firmware
  stores identity/credential in TF-M Protected Storage. Credentials must not
  be included in common images or documentation.
- **Prerequisites, dependencies, and defaults:**
  A unique Device record is allocated in `in_inventory` and remains
  unassigned. Credential recovery is restricted
  to the exact existing Device and lifecycle state. Physical hardware and
  protected storage are CPO-managed.
- **Provisioning path:** Admin **Provision Device** still allocates an ID and
  displays the credential once; existing-Device credential recovery is
  unchanged. Admin hardwired deployment consumes the initial credential
  in memory and reuses the established protected-storage commissioner.
  Subsequent hardwired updates omit provisioning, commissioning, and
  credential handling. Release engineering remains separate from routine
  programming.
- **Activation authority:** Global Admin authorizes registry/credential
  operations; production key custody and release publication follow CPO
  approval. The CPO authorizes physical programming and deployment.
- **Isolation evidence:** Unique per-Device identity, credential verifier,
  authenticated API checks, fail-closed lifecycle, and no secret in common
  image are source and test backed. The provisioning guide records exact
  uncertainty and recovery boundaries.
- **Transferability evidence:** Shared mechanisms are tested, including
  exact-device credential recovery after a partial create. Field commissioning
  and protected-storage recovery evidence is Device-specific; it does not
  prove a fully autonomous Customer workflow.
- **Admin coverage:** **Partial** relative to the accepted D-010/D-011 target.
  Admin supports normal Device allocation and credential issue/recovery.
  The INC-05 candidate adds hardwired deployment through the existing Admin
  firmware surface; the installed local bridge and physical workflow remain
  unqualified.
- **Remaining gap:** Physical initial-install/update qualification and
  end-to-end lifecycle evidence remain. Preserve credential security, the
  D-011 continuity invariants, and CPO physical responsibility. Existing
  normal error handling remains the provisioning owner; no exceptional
  reprovisioning or recovery product is introduced.
- **Roadmap reference:** D-010–D-011, B-10, C-03–C-05, and INC-05.

### CAP-14 — Firmware runtime, authenticated requests, and diagnostics

- **Lifecycle:** Released.
- **Status:** Shared runtime is released; physical reliability evidence remains
  limited to the dated Device-specific records.
- **Implementation owner:** Modular common-image runtime and the
  [Firmware Specification](./FIRMWARE_SPECIFICATION.md#runtime-ownership-in-source).
- **Configuration owner:** Shared firmware behavior is global. Permanent
  Device identity and credential are separate protected per-Device inputs.
  Firmware version reports are authenticated runtime evidence, not registry
  assignment or physical commissioning records.
- **Prerequisites, dependencies, and defaults:**
  Compatible nRF9151 hardware, a valid protected identity/credential, and
  network availability are required for
  remote transactions. The local button/indicator initializes before modem
  work. The runtime has bounded request/COMPLETE processing and no continuous
  polling.
- **Provisioning path:** Common signed firmware is built and provisioned
  through the deployment and device guides. Device identity is installed
  separately through the approved protected-storage procedure.
- **Activation authority:** Firmware source/release is engineering-owned and
  CPO-approved. Physical programming, commissioning, and field checks are
  CPO-managed.
- **Isolation evidence:** Device authentication is bound to the permanent
  Device ID and verifier; requests and COMPLETE acknowledgements correlate to
  the exact Device/request.
- **Transferability evidence:** Shared image architecture and host tests cover
  common behavior. Physical reliability, LTE conditions, and protected
  storage recovery remain bounded by the dated per-Device evidence in the
  deployment/provisioning owners.
- **Admin coverage:** **Complete** for the released Admin device registry and
  authenticated confirmed-running-image information. Firmware build,
  physical programming, device diagnostics, and field commissioning remain
  engineering/CPO responsibilities, not Customer Admin controls.
- **Remaining gap:** No Admin or material runtime defect is demonstrated by
  the current evidence. Preserve accepted power, transaction, identity, and
  OTA behavior; retain the disclosed per-Device field-validation limits.
- **Roadmap reference:** C-16 and the subsequent firmware increment;
  autonomous deployment remains INC-05.

### CAP-15 — Approved firmware releases, OTA assignment, and confirmation

- **Lifecycle:** Released OTA discovery, assignment, installation, and
  authenticated running-version reporting. INC-05 adds hardwired delivery
  through the shared Admin firmware deployment surface; physical qualification
  and D-010/D-011 lifecycle acceptance remain outstanding.
- **Status:** The existing OTA workflow is retained. Admin now retrieves an
  exact approved physical artifact through its authenticated API; the service
  rechecks stored object metadata and SHA-256. Hardwired operations do not
  claim actual-running confirmation. The existing authenticated,
  sequence-protected firmware report remains authoritative.
- **Implementation owner:** Shared OTA service, release-verification and
  publication procedures, firmware delivery modules, and
  [`OtaManagement.jsx`](../fairway_webapp/cart_operator_dashboard/src/admin/OtaManagement.jsx).
- **Configuration owner:** Engineering release records own immutable package
  identity, signature, compatibility, approval, and publication. Admin
  assignment records own exact Device targets and history. Firmware reports
  the actual healthy, MCUboot-confirmed running version.
- **Prerequisites, dependencies, and defaults:**
  Only published, approved compatible releases are assignable. OTA 0.1 is a
  USB-only bootstrap and is excluded
  from OTA assignments. No assignment is inferred from a Customer or fleet
  group. Authenticated Device checks, release integrity, hardware
  compatibility, and MCUboot signature verification remain required.
  Reassignment alone does not require firmware flashing; exact-device OTA
  assignment remains governed by the released OTA workflow.
- **Provisioning path:** Engineering builds, signs, verifies, and publishes
  release artifacts under the Deployment Guide. Admin reviews exact OTA target
  assignments and confirms them. Devices discover/download/activate through
  their accepted OTA schedule and report confirmed running firmware.
  Hardwired programming consumes the same approved artifact registry and
  integrity controls. Admin displays and preserves active OTA assignments
  during hardwired programming; physical programming does not cancel or alter
  an assignment, and a later autonomous OTA check may still deliver its
  target.
- **Activation authority:** Release publication requires the established
  engineering and CPO release gates. A global Admin authorizes exact Device
  assignments; physical validation/field acceptance remains CPO-managed.
- **Isolation evidence:** Assignments bind exact Device IDs; later
  assignments preserve history and do not imply installation. Status
  reporting is authenticated and stale-sequence guarded.
- **Transferability evidence:** Automated firmware/backend and release
  verification evidence exists. Physical OTA qualification is not uniform
  across Devices; the deployment owner records those exact boundaries.
- **Admin coverage:** **In implementation and not yet qualified** relative to
  D-010/D-011. Admin retains the approved OTA flow and adds hardwired
  deployment from the same exact approved artifact registry, with an
  initial-install handoff from Provision Device. Engineering retains release
  creation/signing/publication; CPO-controlled physical connections and
  qualification remain separate.
- **Remaining gap:** Mocked/local tests do not establish physical programming,
  workstation installation, OTA regression on FRB-0005, or end-to-end
  lifecycle qualification. Current physical OTA qualification limits remain
  evidence boundaries in the Firmware/Deployment owners; assignment must not
  be represented as installation.
- **Roadmap reference:** D-010–D-011, B-10, C-03–C-05, and INC-05.

### CAP-16 — Shared hosting, backend operations, and recovery

- **Lifecycle:** Shared production platform and scoped recovery controls are
  in service; complete application failover/reconstruction is not established.
- **Status:** In service; whole-application failover, reconstruction, and
  scale qualification remain unproven.
- **Implementation owner:** Firebase Hosting, Cloud Run services, Firestore
  and rules, scheduled/report workers, monitoring, and the
  [Deployment Guide](./DEPLOYMENT_GUIDE.md) and
  [Recovery Guide](./RECOVERY_GUIDE.md).
- **Configuration owner:** Global engineering/production configuration,
  service identities, release artifacts, backups, and monitoring are
  platform-owned rather than independently provisioned per Customer.
- **Prerequisites, dependencies, and defaults:**
  Customer isolation relies on shared authenticated APIs, Customer-scoped
  data paths and rules, and the approved
  release configuration. Production mutations and deployment remain separately
  authorized.
- **Provisioning path:** Engineering deploys shared application services
  through the established release procedures; backup and restore use the
  Recovery Guide. Customer creation does not create independent infrastructure
  or a separate code deployment.
- **Activation authority:** Engineering operates the platform under the
  established CPO release and production-mutation boundaries.
- **Isolation evidence:** Source tests and deployed rules enforce Customer
  ownership. Existing recovery evidence includes scoped backup/import and
  restore checks; the Recovery Guide states exactly what was and was not
  tested.
- **Transferability evidence:** Shared platform design supports additional
  Customer records. This is not evidence of more-than-100-course performance
  or full application/login failover.
- **Admin coverage:** **Absent by design** for platform deployment, backup,
  restore, and service operations; these are not Customer Admin workflows.
- **Remaining gap:** Whole-application recovery and more-than-100-course
  performance are not established by scoped backup/restore evidence. These
  remain bounded qualification objectives under C-11/C-12; no architectural
  failure is claimed without supporting evidence.
- **Roadmap reference:** B-12, B-13, C-11, C-12, and C-13.

## Planned and deferred capabilities

These are not represented as released functionality:

- **Autonomous Admin device provisioning, lifecycle and firmware deployment:**
  accepted target under D-010/D-011, B-10 and C-03–C-05, assigned to INC-05.
  The existing inventory and assignment architecture remains authoritative.
  The CPO owns physical hardware operations; the relevant software workflow
  may be staged.
- **Driving Range Request Performance Report:** identified as deferred in the
  [Feature Backlog](./feature_backlog.md#open-and-deferred-work); the released
  Cart Request Performance Report does not imply this report exists.
- **Customer exit/archive and user invitations/self-service recovery:** not
  current released capabilities; preserve the explicit D-005 and UX/backlog
  boundaries rather than treating them as implicit provisioning prerequisites.

## INC-03 B-05 assessment

Existing implementation supports normal technical provisioning behavior:

- Customer creation establishes its Customer record and default Restaurant
  Menu registration. The separate Admin menu reconciler creates missing
  defaults without replacing existing inventory, menu settings, aliases, or
  access grants.
- Course creation uses one Firestore transaction for the Course, service,
  and Cart asset relationship. The corresponding menu reconciliation is a
  separate, repeatable Admin action.
- `ensureProvisionedMenus()` validates Customer service/asset relationships
  and reports applicable technical readiness. Existing API tests verify that
  a second reconciliation is a no-op and preserves existing resources.
- A Customer with no Cart asset reports `awaiting_cart_asset`; empty content
  remains valid and is not treated as commercial incompleteness.

The Customer and Course create steps are not one durable replay operation,
and interrupted data entry may need to be repeated. The CPO accepts the
existing normal failure handling. That behavior is not a demonstrated
material product, security, reliability, or scalability defect and does not
justify persistent operation identities, create idempotency, operation
journals, specialized retry/status controls, or interruption-recovery tests.

**Assessment:** No B-05 implementation enhancement is recommended. The
existing Admin workflows create the applicable modular resources, support
ordinary reconciliation, preserve Customer ownership, and expose the existing
technical resource/menu state without imposing onboarding or commercial
readiness gates. The CPO accepted this assessment without application changes;
Section 8 remains authoritative for B-05 and INC-03 completion.

The INC-04 production release includes the optional Customer logo editor
(CAP-02), property-specific Driving Range QR-bay provisioning and sign
controls (CAP-08), and the reviewed Restaurant Menu history-close correction.
The final production qualification completes B-03, B-04, B-07–B-09, B-11, and
B-12 under the CPO-delegated technical acceptance; exact evidence is recorded
above and in the Deployment Guide. Placeholder Hills has no Driving Range
Course, keeps daily reporting disabled, and received no synthetic requests,
reports, push notifications, user deletions, or device operations. These
unconfigured or intentionally inactive workflows are not claimed as exercised
production operations. The accepted autonomous Device provisioning/
deployment objective remains INC-05/B-10 (CAP-13 and CAP-15); no INC-05
implementation has commenced.

## Evidence limits and maintenance

The accepted B-06 production qualification establishes the specific
CUST-0002 inventory/menu outcomes it tested. The final INC-04 qualification
adds the applicable Customer ownership, authorization, branding, menu,
reporting-configuration, and operational integration evidence recorded above.
It does not claim Placeholder Hills report delivery while disabled, a
Driving Range workflow where no such Course exists, live push delivery,
physical button operation, or autonomous Device lifecycle management.
Existing tests and production records are reused only for their demonstrated
scope. B-10 and B-13/B-14 remain in their established future roadmap scope;
C-11/C-12 recovery and scale claims remain bounded by the validated workload
and restore scenarios.

Maintain this document whenever development adds, materially changes, or
retires a product capability. Update the existing capability entry and its
owner/evidence links rather than creating a parallel inventory or gap
register. Keep implementation details in the subsystem owner document, dated
release evidence in the Deployment Guide, and completion status solely in
Section 8 of the Architectural Review Brief.
