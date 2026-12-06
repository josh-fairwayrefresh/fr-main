# **FAIRWAY REFRESH**

## **Architectural Review Brief and Roadmap to Done**

**Program Increment:** Commercial Scalability Readiness  
**Version:** 1.0 — Accepted Working Reference<br>
 **Date:** December 1, 2026  
 **Accountable Owner:** Lead Architect  
 **Product Authority:** CPO  
 **Implementation Lead:** VSC  
 **Status:** Accepted working reference; INC-01, INC-02, INC-03, and INC-04 are complete. The CPO accepted the INC-04 Admin refinements and delegated technical acceptance to the Lead Architect. Placeholder Hills technical qualification and the final Restaurant Menu navigation correction were completed and verified in production on 2026-12-03. INC-05 software correction and local validation are complete on the scoped branch; [draft PR #60](https://github.com/josh-fairwayrefresh/fr-main/pull/60) is open for independent Architect review. Workstation installation, physical programming, FRB-0005 operation, and production mutation/deployment have not occurred.

---

# **1\. Purpose and Mission**

Fairway Refresh is transitioning from its first commercial installation to a repeatable, scalable commercial product.

The objective of this Program Increment is to ensure that the entire Fairway Refresh platform can be reliably extended to its second commercial Customer, its third, its fourth and ultimately more than 100 golf courses without accumulating Customer-specific software, engineering dependencies, duplicated functionality or architectural inconsistencies.

Every released product capability must be transferable to every applicable new Customer through configuration and provisioning, rather than through additional software development.

The review shall encompass the engineering-controlled product ecosystem: firmware, device communications, software-controlled provisioning, OTA, backend services, databases, frontend applications, administrative tools, security, reporting, infrastructure and operational recovery. Under D-007, hardware architecture, manufacturing, physical assembly, field serviceability and physical deployment are CPO responsibilities outside this review.

This is not simply a code quality review. It is a coordinated effort to establish and validate the architectural and operational foundations of a commercially scalable product.

# **2\. Governance and Sources of Truth**

This Brief is the temporary governing reference for the Commercial Scalability Readiness Program Increment.

It establishes:

* Approved product and architectural objectives.  
* CPO clarifications and decisions.  
* Governing acceptance criteria.  
* Architectural review areas and principal questions.  
* Identified gaps and their disposition.  
* Prioritized roadmap to completion.  
* Development increment status.  
* Material engineering learnings and decisions.  
* Outstanding dependencies and acceptance conditions.

The Brief does not supersede the canonical product Sources of Truth.

All work remains governed by:

* `docs/README.md`  
* `docs/ENGINEERING_GUIDE.md`  
* `docs/Continuous_improvement_Kaizen_1.0.md`  
* Applicable canonical specification and operational documents.

All architectural and engineering decisions not explicitly made by the CPO
are governed by the current canonical Kaizen. This Brief records the
Program-specific objectives, review areas, acceptance criteria, and roadmap;
it references rather than restates Kaizen engineering principles.

Permanent engineering decisions shall be incorporated into their designated owner documents as the corresponding development increments are completed.

The Brief shall remain current throughout the Program Increment and shall be archived upon final acceptance. Any remaining future development commitments shall reside in the canonical product backlog.

## **2.1 Initial Review Baseline**

| Item | Reference |
| ----- | ----- |
| Repository | `josh-fairwayrefresh/fr-main` |
| Accepted baseline | `main` |
| Initial audit commit | `3317a0f720efb13d504ea0e11ef920214b959267` |
| INC-01 development baseline | `e163ff2c4c06e876b475fe462a9634590e3c9e1c` — accepted `main` after PR #49 |
| Preserved development branch | `wip/customer-menu-less-inventory-20261130` |
| Preserved WIP commit | `6d52f26e135d6e5694ca92ec6bc2b9dacf924ec7` |
| Preserved local WIP state | Five pre-existing dirty documentation files remain in the original WIP checkout; not integrated |
| Architect review | Completed; consolidated Version 1.0 direction accepted |
| VSC independent review | Completed; accepted recommendations incorporated |
| CPO decisions D-001–D-007 | Confirmed for Version 1.0 |
| CPO decisions D-008–D-012 | Approved follow-up clarifications for inventory/menu architecture, onboarding responsibility, the complete Device lifecycle, and property-specific Driving Range bay registers |
| Program Increment execution | INC-01, INC-02, INC-03, and INC-04 complete; INC-04 includes the accepted Admin User Management lifecycle refinement, reviewed Restaurant Menu navigation correction, and Placeholder Hills production qualification under the CPO-delegated technical acceptance |

The initial audit commit provides the historical reference point for this Program Increment. Subsequent accepted development increments shall establish updated implementation baselines without losing traceability to the original findings.

# **3\. Confirmed CPO Decisions**

The following decisions govern all subsequent review and development activities.

## **D-001 — Customer Identity and R\&D Policy**

CUST-0001 is the existing commercial Customer.

Placeholder Hills is the CPO’s disposable R\&D Customer. Its operational data has no commercial value.

The CPO controls the transition of Customer identities, including manually configuring the next commercial Customer and establishing the next Placeholder Hills environment.

No automated Customer identity migration or R\&D data preservation capability is required to support this policy.

The Architect and VSC shall not introduce engineering complexity to automate this transition.

The current authorized Customer population remains governed by the Deployment Guide and may be changed only at the CPO’s direction.

Customer and Course identities are independent. A Customer may contain multiple Courses, services and assets.

The disposable nature of Placeholder Hills does not constitute standing authorization for engineering agents to delete production records.

## **D-002 — Universal Product Capability**

All released Fairway Refresh capabilities shall be available to every new Customer.

Fairway Refresh Admin shall configure the applicable feature set, services, assets and access permissions for each Customer.

Availability of a capability does not imply:

* Automatic activation.  
* Automatic user entitlement.  
* Automatic creation of unnecessary operational assets.  
* Transfer of another Customer’s operational data.  
* Automatic initiation of external communications.

The product shall use shared implementations and configurable behavior rather than Customer-specific software.

## **D-003 — Admin-Controlled Provisioning**

The target stable operating model shall allow the CPO to provision and administer all Fairway Refresh product capabilities through the Admin UI.

The CPO accepts staged development toward this objective, provided that a complete roadmap exists and outstanding capabilities are explicitly accounted for.

Routine product administration shall progressively cease to depend on VSC, manual source modifications, improvised engineering procedures or direct database manipulation.

Device provisioning is an important component of this requirement.

Physical hardware operations may require appropriate local equipment, but their workflow, configuration authority, validation and records shall be governed through the product wherever technically feasible.

## **D-004 — Customer Administrative Delegation**

The existing division of administrative responsibilities between Fairway Refresh Admin and Customer users shall remain unchanged.

Future delegation of administrative capabilities to Customers shall occur incrementally at the CPO’s direction.

This Program Increment shall not introduce speculative Customer administrative privileges or redesign existing user responsibilities without an approved product requirement.

## **D-005 — Customer Exit and Archiving**

Customer exit, archival, retention-policy development and offboarding workflows are outside this Program Increment.

The current business requirement is satisfied by revoking Customer user access through existing administrative capabilities and preserving existing Customer data.

Do not introduce new lifecycle functionality or reopen accepted authentication and authorization behavior solely to address Customer exit.

Device replacement, retirement and other fleet lifecycle requirements remain within the applicable fleet management scope.

## **D-006 — Placeholder Hills Qualification Environment**

Placeholder Hills, currently CUST-0002, is the designated R\&D and Customer qualification environment within the production platform.

Use Placeholder Hills for applicable end-to-end Customer provisioning, feature transferability, configuration, authorization and operational qualification.

The governing production preservation requirement is that qualification activities must not adversely affect CUST-0001 operational data, configuration, access, device assignments or service continuity.

Continue using isolated development environments and automated tests where appropriate. Production qualification complements rather than replaces relevant engineering verification.

This decision does not provide blanket authorization for production mutations, deployments, flashing or destructive operations. Established authorization boundaries remain in force.

The CPO retains responsibility for manually managing Placeholder Hills and future commercial Customer identity transitions. Do not investigate, categorize, migrate or sanitize Placeholder Hills data as a separate engineering objective.

## **D-007 — Hardware Responsibility Boundary**

Hardware architecture, manufacturing, physical assembly, field serviceability and physical deployment are CPO responsibilities and are outside the architectural review remit. The CPO manages these responsibilities independently.

Engineering responsibility remains for firmware architecture, communications, power management, device identity, credentials, software-controlled provisioning, fleet management, OTA, diagnostics and Admin-controlled deployment tooling.

The engineering objective is to provide the CPO with the software capabilities necessary to provision, deploy and manage devices independently of VSC.

This boundary does not change D-003: Admin-controlled software configuration, provisioning workflows and records remain engineering scope wherever technically feasible; the CPO manages physical execution.

## **D-008 — Inventory and Menu Architecture**

Preserve the established shared inventory and menu architecture and its
real-time data relationships. Automatically provision the existing Cart
Inventory Dashboard, Restaurant Menu Inventory Dashboard and corresponding
Customer-specific public menu URLs through the applicable Customer, service
and asset provisioning workflows.

The public Cart Menu reflects On Cart inventory; the public Restaurant Menu
reflects restaurant inventory. Preserve canonical routing and established menu
navigation. Empty inventories and menus are valid initial states. The CPO
manages Customer-specific content population. Do not introduce an alternative
inventory or menu architecture.

## **D-009 — Technical Provisioning and Customer Onboarding Responsibility**

Engineering provides consistent provisioning for the modular product
architecture, including the Admin interfaces, configuration fields, shared
capabilities and isolated data structures the CPO needs to configure each
Customer.

The CPO manages Customer data onboarding, creation of applicable Courses and
other operational entities, Customer-specific configuration, commissioning,
user training and the decision to commence commercial operations. Empty and
partially configured Customers are normal and may remain so for several
weeks.

Technical provisioning status may report the existence or integrity of
provisioned resources. It must not create commercial readiness assessments,
mandatory onboarding completion requirements, unnecessary configuration
prerequisites or commercial activation gates. Technical integrity and security
constraints remain applicable.

## **D-010 — Autonomous Device Provisioning and Deployment**

After engineering releases tested and approved firmware, the target operating
model enables the CPO to provision, deploy, assign, update and manage devices
through Admin without development-agent intervention or manual engineering
commands. Supporting local programming software may be necessary; its
architecture is determined in the applicable device provisioning increment.
Implementation may be staged. Physical hardware responsibilities remain with
the CPO under D-007. D-010 does not expand INC-01.

## **D-011 — Customer-Independent Device Inventory and Redeployment**

Fairway Refresh retains ownership of each Device throughout its lifecycle.
`In Inventory` means the Device is held in Fairway Refresh internal inventory
with no active Customer, Course, service, or location assignment. Through the
existing Admin inventory and assignment workflow, the CPO may return a Device
from any Customer to internal inventory and later assign it to any Customer,
Course, service, and location.

Reassignment preserves the permanent Device identity, SIM registration,
credentials, installed firmware, and applicable maintenance history.
Historical operational records retain their original Customer associations.
Current Customer access and request routing derive from the Device's current
assignment. An inventory Device cannot create an operational service request
against its former Customer.

Customer redeployment extends the existing inventory and assignment
architecture; it does not introduce a separate transfer system. A Customer
change alone does not require routine Device reprovisioning, credential
regeneration, or firmware flashing. Retirement remains within the same
Fairway Refresh-owned lifecycle. Detailed implementation design and
qualification belong to INC-05; this decision does not assert that the
end-to-end lifecycle is already qualified.

## **D-012 — Property-Specific Driving Range Bay Registers and Signs**

Each Customer's Driving Range Course may have a different number of bays.
When establishing its permanent QR bay register, the CPO specifies the
property's bay count through Admin. Each numbered bay receives permanent,
independent A- and B-side QR identities using the existing URL and request
architecture. The authoritative Customer/Course/service-owned bay register is
the only source for generating printable signs; there is no separate sign
count or mapping.

Admin-generated signs retain the approved Fairway Refresh / AT / Customer
banner, using the configured Customer logo or the established Customer-name
fallback. The public QR request page remains unchanged and does not display
the Customer logo. Existing Monarch Bay registrations, URLs and installed
signs remain intact. Generating or downloading a PDF does not activate service,
publish Hosting content, or record physical sign placement; these remain
separate operational responsibilities and authorization boundaries.

The current transactional Admin implementation supports 1–250 bays per
register. This technical limit reflects the 500-side-record Firestore
transaction bound and is not a property-independent default. Any need to
exceed it requires a separately reviewed provisioning design.

# **4\. Governing Engineering Decisions**

Apply the current canonical Kaizen to architectural and engineering decisions
that the CPO has not explicitly made. The review areas and acceptance criteria
below are Program-specific; they do not establish a competing set of engineering
principles.

## **4.1 Architectural Review Standards**

The review shall identify and correct demonstrated instances of:

* Customer-specific hardwiring in shared product functionality.  
* Duplicated business logic and unnecessary parallel implementations.  
* Competing authoritative data or configuration owners.  
* Hidden dependencies between otherwise independent capabilities.  
* Incomplete provisioning or initialization.  
* Inconsistent Customer, Course, service, asset and device ownership.  
* Unsafe defaults and fallback behavior.  
* Obsolete compatibility paths that create material risk.  
* Unnecessary manual engineering dependencies.  
* Unbounded resource consumption or processing.  
* Inconsistent security and authorization enforcement.  
* Architectural or operational behavior that conflicts with the canonical Kaizen principles.

Not every repeated value, constant, historical reference or compatibility mechanism constitutes an architectural defect.

Corrections shall be justified by product requirements, actual source behavior, operational evidence or demonstrated engineering risk.

# **5\. Target Product Operating Model**

The intended product architecture consists of a shared platform whose capabilities are configured for individual Customers.

## **5.1 Universal Product Capabilities**

Shared application code, firmware, templates, business logic, security mechanisms and operational workflows shall remain reusable across Customers.

An improvement to a universal capability shall become available to all applicable Customers through the normal product release process.

## **5.2 Customer-Specific Configuration**

Customer-specific configuration shall determine the applicable operational features, identity, branding, access, services, assets and other approved parameters.

Each configuration element shall have a designated authoritative owner consistent with the canonical architecture.

Customer-specific configuration shall not require a separate software implementation.

## **5.3 Operational Data**

Operational data shall remain isolated within its approved ownership boundaries.

Provisioning a Customer shall establish the necessary structures and configuration without inheriting another Customer’s transactions, inventory balances, service history, user access, credentials or other operational records.

## **5.4 Administrative Control Plane**

Fairway Refresh Admin shall progressively become the authoritative operational control plane for the platform.

The following capabilities shall be accounted for in the target-state roadmap.

| Capability | Target stable state | Initial disposition |
| ----- | ----- | ----- |
| Customer management | Create and configure Customers | Existing capability; review completeness |
| Course management | Configure Courses and relationships | Existing capability; review completeness |
| Feature management | Configure applicable product capabilities | Review configuration coverage |
| Service management | Configure operational services | Review completeness |
| Asset management | Establish and manage operational assets | Review completeness |
| User management | Create users and assign explicit access | Existing capability; preserve authority model |
| Branding | Manage Customer identity and logos | Shared architecture exists; review Admin workflow |
| Menu management | Configure menu registrations and public access | Existing capability; review completeness |
| Inventory | Initialize and configure inventory operations | Known WIP dependency |
| QR provisioning | Configure QR service locations | Known deferred Admin functionality |
| Device provisioning | Execute a deterministic provisioning workflow | Priority architecture review |
| Device assignment | Manage operational device placement | Existing capability; review completeness |
| OTA management | Manage releases and device update assignments | Existing capability; review completeness |
| Reporting | Configure eligibility, recipients and delivery | Existing capability; review completeness |
| Device health | Monitor device condition and service needs | Review released and planned scope |
| Fleet device lifecycle | Manage device replacement, retirement and deactivation | Remains within fleet management scope; review existing and planned capability |

This inventory shall be expanded or refined as actual source and product behavior are reviewed.

# **6\. Architectural Review Areas**

Each review area has a principal question that must ultimately be answered affirmatively through sufficient engineering evidence.

The initial findings identify where additional work is likely required. They do not constitute final acceptance or an exhaustive defect register.

## **Review 0 — Development Baseline and Engineering Integrity**

**Principal question:** Can all subsequent development proceed from a complete, current, reproducible and authoritative product baseline?

Review scope:

* Accepted source and production release alignment.  
* Development branch divergence.  
* Preservation and integration of unfinished work.  
* Canonical documentation consistency.  
* Build and test reproducibility.  
* Environment and credential separation.  
* Development, deployment and publication boundaries.

Known findings:

* The preserved WIP branch is 29 commits behind the initial accepted main baseline.  
* WIP omits accepted reporting and Customer branding functionality.  
* WIP contains superseded menu-level branding ownership.  
* Five local documentation changes remain outside accepted main.

**Status:** Open — immediate development prerequisite.

## **Review 1 — Customer Ownership, Identity and Isolation**

**Principal question:** Can multiple independent Customers and multiple Courses within each Customer coexist without ambiguity, unintended dependencies or cross-Customer effects?

Review scope:

* Customer, Course, service, asset and device identities.  
* Authoritative ownership relationships.  
* Operational storage.  
* Access grants and authorization.  
* Derived context and routing indexes.  
* Legacy ownership and compatibility paths.  
* R\&D and commercial data isolation.

Initial assessment:

The accepted Customer-owned architecture provides a substantial foundation. Its completeness across all runtime paths and product capabilities remains to be established.

The CPO’s manual Placeholder Hills policy resolves the proposed Customer identity migration requirement. Under D-006, Placeholder Hills is also the designated production qualification Customer. Qualification assesses product behavior and isolation without investigating or categorizing Placeholder Hills data as a separate objective, and must preserve CUST-0001 operations.

**Status:** Open — ownership, integrity, isolation and transferability.

## **Review 2 — Customer Technical Provisioning and Feature Transferability**

**Principal question:** Can a new Customer be configured to use every applicable released capability without software changes or unintended inheritance of another Customer’s data?

Review scope:

* Customer creation and configuration.  
* Service and asset initialization.  
* Feature availability and activation.  
* Required configuration parameters.  
* Default behavior.  
* User and access provisioning.  
* Dependencies between capabilities.  
* Administrative workflow completeness.  
* Technical resource existence and integrity reporting, without a commercial
  onboarding or activation decision.

Known findings:

Customer creation establishes an identity and selected settings. Applicable
operational entities, Customer configuration and content may be added over
time; empty and partially configured states are valid. Technical provisioning
provides consistent shared resources and reports their integrity, but does not
determine commercial readiness or require completion of CPO-managed onboarding.

Some provisioning activities remain separate or require engineering procedures;
the roadmap assigns technical coverage without changing CPO ownership of
Customer onboarding decisions.

A single automated onboarding wizard is not an established product
requirement. Engineering supplies reliable, repeatable shared provisioning
capabilities through approved administrative workflows; the CPO determines
when to populate and operate a Customer.

Placeholder Hills is the designated environment for applicable end-to-end production qualification. Each production operation remains subject to its established authorization and safety boundaries.

**Status:** Open — technical provisioning and transferability.

## **Review 3 — Shared Frontend Architecture and Customer Experience**

**Principal question:** Do all frontend applications deliver the appropriate Customer-specific experience through shared, modular implementations and authoritative configuration?

Review scope:

* Shared components and templates.  
* Customer identity and branding.  
* Navigation and routing.  
* Customer and service context.  
* Responsive layouts.  
* PWA metadata.  
* Authorization-aware presentation.  
* Duplicate UI behavior.  
* Production exposure of design and development surfaces.

Known findings:

* Inventory UI contains a Monarch Bay fallback.  
* Shared PWA metadata contains a Monarch-specific description.  
* A static Monarch design-review surface remains present.

The design-review surface shall be assessed according to its actual purpose and exposure rather than automatically treated as a defect.

**Status:** Open — includes identified quick wins.

## **Review 4 — Service Operations, Assets and Inventory**

**Principal question:** Can every applicable operational service and asset be configured and operated independently using shared business logic and correctly owned state?

Review scope:

* Beverage cart operations.  
* Driving range and other supported service operations.  
* Service activation and suspension.  
* Operator selection and shift management.  
* Inventory initialization and management.  
* Sales and reconciliation.  
* Service and asset relationships.  
* Operational history.  
* Shared operational calculations.

Known findings:

The CPO confirmed menu-independent inventory as a separate product requirement
is unsupported. F-012 is closed; accepted inventory behavior remains, and the
preserved WIP is not an integration objective.

**Status:** Open — shared operational behavior.

## **Review 5 — Menus, Branding and QR Services**

**Principal question:** Can all applicable menus, Customer branding and QR service locations be configured without Customer-specific code or competing ownership?

Review scope:

* Customer menu register.  
* Shared menu templates.  
* Customer-owned branding.  
* Public menu routing.  
* Menu aliases and identifiers.  
* Cart and restaurant menu configuration.  
* QR bay and service provisioning.  
* Catalog ownership and access.

Initial assessment:

Accepted main contains a Customer-owned branding model and shared menu architecture. Administrative provisioning coverage and multi-Customer behavior require further review.

**Status:** Open.

## **Review 6 — Reporting, Analytics and Notifications**

**Principal question:** Can reporting and notification capabilities operate independently for each applicable Customer and service, using shared calculations and correctly scoped configuration?

Review scope:

* Daily BevCart Reports.  
* Inventory and performance reporting.  
* Reporting periods and timezones.  
* Report eligibility.  
* Customer and service selection.  
* Recipient configuration.  
* Shared PDF templates.  
* Scheduling and closeout behavior.  
* Delivery records and retry handling.  
* Monitoring and operational notifications.

Initial assessment:

The Daily BevCart reporting worker is present in accepted main and supports Customer-level configuration.

Service eligibility, administrative coverage, shared calculation ownership and scaling behavior require review.

Existing successful delivery evidence shall be preserved. The review shall not reopen validated functionality without relevant new evidence.

**Status:** Open.

## **Review 7 — Authentication, Authorization and Security**

**Principal question:** Does every product capability enforce consistent, explicit and correctly scoped access without relying on frontend restrictions alone?

Review scope:

* Authentication.  
* User access records.  
* Customer and service grants.  
* Menu grants.  
* Admin privileges.  
* Backend authorization.  
* Firestore security rules.  
* Public endpoint exposure.  
* Device credentials.  
* Secret management.  
* Environment separation.  
* Privilege escalation and cross-Customer access prevention.

Existing administrative responsibilities shall be preserved.

**Status:** Open — authorization and security validation.

## **Review 8 — Fleet Management and Software-Controlled Device Provisioning**

**Principal question:** Can the CPO independently provision, assign, operate, update and manage device lifecycle through reliable software-controlled workflows without Customer-specific firmware or improvised VSC procedures?

Review scope:

* Device identity.  
* Software-controlled device and firmware configuration.
* SIM and cellular provisioning.  
* Credential generation and installation.  
* Firmware release selection.  
* Device registration and validation.  
* Customer, service and location assignment.  
* Fairway Refresh internal inventory, Customer-independent redeployment, and lifecycle return.
* OTA eligibility and assignment.  
* Device health.  
* Replacement and retirement.  
* Admin-controlled provisioning.  
* Admin-controlled deployment tooling.
* Safe recovery and retry behavior.

Hardware architecture, manufacturing, physical assembly, field serviceability and physical deployment are outside this review under D-007. The CPO manages physical operations; engineering reviews the software interfaces and tools that enable the CPO to act independently.

The target provisioning architecture shall establish:

* One authoritative provisioning workflow.  
* Explicit prerequisites.  
* Deterministic configuration.  
* Secure credential handling.  
* Persistent provisioning records.  
* Clear status and failure diagnostics.  
* Safe retry and recovery.  
* Protection against duplicate device identities and unintended assignments.

The existing Admin workflow returns a Device to `in_inventory` by clearing
its active assignment and accepts assignment fields when deploying from
inventory. Direct assignment mutation does not change an already assigned
Customer. Existing source and tests do not establish the complete
Customer-to-inventory-to-different-Customer lifecycle or the required
operational-request denial while in inventory. INC-05 shall qualify the
end-to-end D-011 invariants through the existing workflow; it shall not add a
separate transfer system or routine reprovisioning.

Existing validated firmware and software provisioning behavior shall not be
redesigned without demonstrated justification. Hardware architecture and
physical operations remain outside this review.

**Status:** Open — critical operational independence objective.

## **Review 9 — Firmware Architecture and Reliability**

**Principal question:** Does firmware use modular, single-owner architecture to provide reliable, reusable device communications, request processing, diagnostics and OTA behavior while preserving accepted power and identity boundaries?

Review scope:

* Module boundaries and authoritative ownership of firmware behavior and state.
* Bounded cellular communications, HTTPS transport and request processing.
* Power management, modem policy and interaction-awake behavior.
* Device identity and credential handling in protected storage.
* Request, completion, retry and failure-state processing.
* Diagnostics, health reporting and failure visibility.
* Common signed-image architecture and separation of device-specific identity.
* OTA discovery, download, staging, activation, confirmation and reporting.
* Build, artifact provenance and software-controlled deployment interfaces.
* Reliability evidence, test coverage and disclosed field-validation limits.

The current [`FIRMWARE_SPECIFICATION.md`](./FIRMWARE_SPECIFICATION.md) owns accepted firmware behavior and implementation detail. Preserve validated behavior and accepted power, communication, credential and OTA decisions unless relevant evidence demonstrates a material issue. This review does not cover hardware architecture, manufacturing, physical assembly, field serviceability or physical deployment.

**Status:** Open — assess through the subsequent firmware modularity increment.

## **Review 10 — Backend Modularity and Data Architecture**

**Principal question:** Does the backend provide coherent, reusable services with explicit responsibilities, authoritative data ownership and controlled dependencies?

Review scope:

* Backend entry points and module boundaries.  
* Shared business logic.  
* Data access abstractions.  
* Transactional integrity.  
* State ownership.  
* Event processing.  
* Derived data and synchronization.  
* Error handling.  
* Idempotency.  
* API contracts.  
* Legacy compatibility.  
* Duplicate calculations and processing paths.

Initial assessment:

VSC identified no confirmed competing active owner for the primary Customer branding, menu identity or shared service definitions in accepted main.

This positive finding shall be preserved while the broader backend review is completed.

**Status:** Open.

## **Review 11 — Infrastructure, Performance and Recovery**

**Principal question:** Can the deployed platform support the intended commercial scale with predictable performance, cost, reliability and recovery behavior?

Review scope:

* Cloud Run services.  
* Firestore access patterns and indexes.  
* Scheduler workloads.  
* Concurrency and resource limits.  
* Tenant workload isolation.  
* Query and processing growth.  
* External communications limits.  
* Monitoring and alerting.  
* Backup and recovery.  
* Deployment reproducibility.  
* Failure containment.  
* Operational cost drivers.

Known observation:

The Daily BevCart worker has emitted listener warnings during otherwise successful invocations. This is an operational observation, not an established delivery defect.

Scalability conclusions shall be supported by proportionate workload analysis and targeted testing where necessary. During this review, the Architect and VSC shall develop evidence-based workload, service-level and cost recommendations; CPO-defined technical parameters are not a prerequisite to begin the review.

Recovery claims shall identify the systems and failure scenarios actually validated. The Architect and VSC shall develop evidence-based recovery objective recommendations as part of this review; existing scoped restore evidence shall not be represented as proof of unvalidated whole-application recovery.

**Status:** Open.

## **Review 12 — Integrated Commercial Qualification**

**Principal question:** Does the complete Fairway Refresh product demonstrably support multiple independently configured Customers and provide a credible path to more than 100 courses?

Qualification shall demonstrate:

* Provisioning a new Customer without source changes.  
* Availability of every applicable released capability.  
* Multiple Courses within a Customer.  
* Independent operation of multiple Customers.  
* Correct configuration and branding.  
* Correct service, asset and device relationships.  
* Explicit and isolated user access.  
* Independent reporting and notifications.  
* Qualification of applicable Customer workflows using Placeholder Hills under D-006.
* Preservation of CUST-0001 operational data, configuration, access, device assignments and service continuity.
* Repeatable administrative workflows.  
* Credible scalability supported by Review 11.

Use isolated development environments and automated tests where appropriate. Use Placeholder Hills in production for applicable end-to-end qualification, subject to task-specific authorization and established production safeguards. This production qualification complements engineering verification and is not blanket authority for mutations, deployment, flashing or destructive operations.

**Status:** Open — final integrated acceptance.

# **7\. Integrated Initial Findings Register**

The following register consolidates material findings and decisions from the Architect and VSC initial reviews.

| ID | Finding | Review | Initial disposition |
| ----- | ----- | ----- | ----- |
| F-001 | Stale WIP development baseline | 0 | Correct before integrating WIP |
| F-002 | Superseded branding ownership in WIP | 0, 5 | Preserve accepted Customer ownership |
| F-003 | Stale local canonical documentation | 0 | Reconcile relevant changes |
| F-004 | Monarch-specific Inventory UI fallback | 3 | Correct |
| F-005 | Monarch-specific PWA description | 3 | Correct |
| F-006 | Static Customer-specific design-review surface | 3 | Assess intended exposure |
| F-007 | Proposed automated Customer identity transition | 1 | Closed — not required by CPO; Placeholder Hills data is not a separate investigation objective under D-006 |
| F-008 | Incomplete end-to-end Customer provisioning | 2 | Establish coverage and roadmap |
| F-009 | Explicit feature activation and access grants | 2, 7 | Accepted intentional behavior |
| F-010 | Deferred administrative workflows | 2, 8 | Incorporate into target-state roadmap; Customer exit and archiving are excluded under D-005 |
| F-011 | Engineering-agent dependency for device provisioning | 8 | Implement the staged Admin-controlled D-010/D-011 target under INC-05 |
| F-012 | Unsupported menu-independent inventory requirement | 4 | Closed — CPO confirmed it is not a product requirement; preserve accepted inventory behavior and retain WIP without integration |
| F-013 | Reporting worker listener warnings | 11 | Monitor; investigate if material evidence warrants |
| F-014 | Complete multi-Customer qualification not yet established | 12 | Qualify applicable workflows on Placeholder Hills; preserve CUST-0001 operations |
| F-015 | Firmware architecture and reliability not yet assessed | 9 | Review accepted firmware behavior and establish evidence-backed follow-up |

Additional findings shall be recorded when supported by source-level or operational evidence.

A finding may be closed through correction, demonstrated compliance, an accepted architectural decision or explicit CPO-approved deferral.

# **8\. Prioritized Roadmap to Done**

The roadmap is organized around three categories of work:

**A — Quick wins and immediate engineering prerequisites.**

**B — Customer technical provisioning and qualification objectives.**

**C — Remaining architectural refinements, operational independence and scalability objectives.**

These categories establish priority, not rigid phase boundaries.

The Architect may combine related work into coherent development increments where doing so improves delivery efficiency.

## **A. Quick Wins and Immediate Prerequisites**

| ID | Task | Completion condition | Done |
| ----- | ----- | ----- | ----- |
| A-01 | Establish and accept this Review Brief | Architect and CPO accept Version 1.0 governing objectives and initial roadmap | ☒ |
| A-02 | Establish current development baseline | New work proceeds from accepted main or a current derivative | ☒ |
| A-03 | Reconcile preserved WIP | Legitimate unfinished work retained without restoring superseded architecture | ☒ |
| A-04 | Reconcile relevant local documentation | No stale local record governs accepted product development | ☒ |
| A-05 | Remove Monarch-specific Inventory fallback | Missing Customer context cannot display another Customer’s identity | ☒ |
| A-06 | Correct shared PWA metadata | Shared metadata is Customer-neutral or correctly configurable | ☒ |
| A-07 | Resolve design-review surface disposition | Intended use and exposure established; correction made if necessary | ☒ |
| A-08 | Validate quick-win changes | Relevant regressions pass and accepted behavior remains intact | ☒ |

Quick wins shall not become an extended cleanup exercise. Only demonstrated defects and immediate engineering impediments belong in this category.

## **B. Customer Technical Provisioning and Isolation**

| ID | Task | Completion condition | Done |
| ----- | ----- | ----- | ----- |
| B-01 | Establish complete released-capability inventory | Every released capability and its provisioning requirements accounted for | ☒ |
| B-02 | Establish Customer configuration coverage | Required configuration, ownership, defaults and dependencies identified | ☒ |
| B-03 | Validate Customer/Course/service/asset relationships | Ownership and operational boundaries are coherent | ☒ |
| B-04 | Validate cross-Customer authorization | Relevant positive and negative access checks pass through approved workflows | ☒ |
| B-05 | Establish repeatable technical Customer provisioning | Shared Admin workflows create or reconcile modular resources through existing resource views and reconciliation actions; existing technical state is sufficient, and no additional provisioning-status surface or operation journal is required. Empty and partially configured Customers remain valid, with no commercial onboarding or activation gate. Existing normal error handling is sufficient; interrupted Customer/Course data entry may be repeated and does not require persistent operation identities, create replay, specialized retry/status controls or interruption-recovery testing | ☒ |
| B-06 | Automatically provision Customer inventory and menus | New Customer setup establishes the existing Cart Inventory Dashboard, Restaurant Menu Inventory Dashboard and corresponding Customer-specific public menu URLs, with correct real-time inventory relationships and existing menu navigation, without manual engineering intervention or a content-population prerequisite; qualify these specific outcomes on CUST-0002 under authorization, preserve existing CUST-0002 cart inventory/configuration and CUST-0001 operations, and obtain CPO acceptance | ☒ |
| B-07 | Validate Customer branding and menu transferability | Shared templates correctly use Customer-specific configuration | ☒ |
| B-08 | Validate service and asset initialization | Applicable operational capabilities initialize correctly; a property-specific Driving Range bay count creates permanent A/B identities and printable signs from the authoritative register | ☒ |
| B-09 | Validate reporting configuration and eligibility | Independent Customers and services receive correctly scoped reports | ☒ |
| B-10 | Validate Admin-controlled device provisioning, lifecycle and firmware deployment | Under D-010 and D-011, retain the accepted Provision Device and fleet-lifecycle capabilities and let the CPO administer firmware deployment through the existing Admin surface using approved OTA or hardwired delivery. Initial hardwired installation starts from Provision Device output and protected-storage commissioning; repeatable subsequent updates preserve identity without reprovisioning after one-time workstation setup. Confirm existing OTA operation remains functional. Qualify the full existing lifecycle and identity/operational-history invariants; physical hardware operations remain CPO-managed | ☐ |
| B-11 | Identify required immediate Admin improvements | Customer logo upload/replacement/clearing and property-specific Driving Range bay registration/sign export are available through Admin, with existing resources and public behavior preserved | ☒ |
| B-12 | Conduct Placeholder Hills technical provisioning and isolation qualification | Applicable end-to-end provisioning, feature, configuration, authorization and operational journeys beyond B-06 are qualified on CUST-0002 production under task-specific authorization, preserving CUST-0001 operations; CPO-managed content, training and commercial launch are not prerequisites | ☒ |
| B-13 | Establish evidence-based technical qualification recommendation | Architect reports validated technical capabilities, limitations and unresolved engineering constraints without assessing or gating commercial onboarding | ☐ |
| B-14 | Obtain CPO acceptance of second-Customer technical qualification | CPO accepts the technical qualification evidence and disclosed limits; the CPO separately decides when to commence commercial operations | ☐ |

**INC-03 acceptance:** The CPO formally accepted INC-03 and the Architect's
recommendation to complete B-01, B-02, B-05, and C-01 without application
changes. These roadmap items are complete. INC-04 implementation, validation,
Placeholder Hills qualification, and production release are complete. The
CPO accepted the delivered Customers & Courses and User Management
presentation refinements. The staff Course-assignment defect was corrected
through reviewed PR #57 and deployed on 2026-12-03; intended Monarch Bay
assignment changes remain CPO-managed, and no production staff record was
changed by either release. The Architect accepted the Restaurant Menu
navigation correction and exact Hosting artifact for PR #58; the merged and
deployed result completed B-12 and INC-04 under the CPO-delegated technical
acceptance. The released implementation includes
Customer-grouped Admin User Management and permanent
Authentication/access-record deletion under the existing identity and
authorization owners; CAP-04 records its coverage. Preserve B-05's accepted
normal error handling and its explicit rejection of additional Customer/Course
interruption-recovery mechanisms.

**INC-04 local validation and production release status:** The existing backend qualification suite
and 115 frontend unit tests passed. The locally authorized Admin presentation
refinement also passed its focused Customer onboarding/menu browser regression
at 375, 768, and 1440 pixels, including Customer-scoped Add menu/Edit actions,
inline QR preview and PNG download. The User Management grouping, permission
editing, active/deactivated/orphan deletion paths, confirmation boundaries
and responsive layout passed the focused browser regression at 375, 768, and
1440 pixels; backend tests also cover unauthorized, self, protected Admin,
active/deactivated/orphan deletion, historical-record preservation, and
explicit partial failure. The frontend unit suite and complete backend suite
passed. The production frontend build passed and verified all 107 accepted
Driving Range assets. The accepted source is deployed at `main` commit
`25e787dfec23a6176886d05c5ae6b08c05b6af04` (tree
`a725b476753a365d937a821a4aa329756e739496`), with Admin revision
`fairway-admin-inc04-20261202` and Hosting version `9c746ee7b6cb0874`.
The corrective patch's customer-owned and legacy backend suites, focused
staff-editor browser regression at 375, 768 and 1440 pixels, and production
frontend build passed and were reused for release. PR #57 head
`d69ae74177ec26f3d13eac33e8802245a5cf11e1` was merged at
`fe77c4faf8424982424dba89deebee8d685028b9` (tree
`d8911ab32e22510ac6773926cda20b6623b46a22`). It is deployed as Admin
revision `fairway-admin-inc04-staffassign-20261203`, image
`sha256:c2860776a9206ccab50148bbd477b4ce4f41b5cd524d3fa4bd54d2d26e7d49e7`,
and Hosting version `4036f44159b175fb`, release `1796270240805000`.
Production verification was read-only; no production user deletion,
assignment change, or data mutation was performed. See the [initial
deployment record](DEPLOYMENT_GUIDE.md#inc-04-admin-customer-and-user-management--initial-production-release-2026-12-02)
and [corrective release record](DEPLOYMENT_GUIDE.md#inc-04-staff-course-assignment-correction--production-release-2026-12-03)
for exact image/release identities and artifact evidence.

The final reviewed PR #58 candidate `b5352fbaa362958844a27b300518d2cd4868be51`
(tree `cf0f133a8a5bcaa3beff72af62e373f9d3f73866`) was merged at
`635f4035e088cf478fc01c718bc555447af498e9` and published as Hosting version
`7a3c715e58668bf2`, release `1796324936754000`. The exact source-to-artifact
hashes, rollback reference, and post-release verification are recorded in the
[final Deployment Guide record](DEPLOYMENT_GUIDE.md#inc-04-restaurant-menu-close-navigation-production-release-and-closure-2026-12-03).
Both production origins served all 132 verified version entries and six SPA
routes. From each Customer's public Cart Menu, its Restaurant Menu opened with
the correct Customer identity and the X returned to the originating Cart Menu.
The CUST-0001 route displayed Monarch Bay Golf Club / THE LANDING; CUST-0002
displayed Placeholder Hills / `restaurant_menu` and retained its existing
Shots category. The standalone public Restaurant route remains usable without
a nonfunctional close control. B-03, B-04, B-07–B-09, B-11, and B-12 are
complete. B-06 remains accepted; no historical Placeholder Hills inventory
preservation requirement was introduced. No production user deletion,
Customer data mutation, device operation, or firmware operation occurred.

The 2026-12-03 integration audit is recorded against CAP-01 through CAP-16 in
the Capability Transferability Register. Customer-owned emulator paths and
the local exact-artifact Hosting workflow pass. Authenticated read-only Admin
qualification on 2026-12-03 confirmed the current Placeholder Hills
Customer/Course, menu register, staff assignment, Device record, and OTA status.
Customer and Course edit forms were canceled without saving; no production
configuration, access, inventory, staff/user record, menu, QR identity,
credential, service state, Device assignment, or report was changed. The
provisioning and reporting interfaces were viewed without creating an identity
or generating a report. The CPO confirmed historical Placeholder Hills
inventory content is not a preservation requirement; B-06 acceptance remains
valid and its accepted dashboard qualification is reused. The Cart UI requires
a separate Course sign-in; no Course credentials or synthetic inventory were
used. The Architect-reviewed Restaurant Menu correction was then deployed
from its exact preserved artifact. Live verification confirmed the
Customer-specific Cart-to-Restaurant navigation and history-based return for
both Customers, with standalone public access and existing Cart behavior
preserved. The exact deployment evidence and qualification boundaries are in
the Capability Transferability Register and Deployment Guide. B-12 and
INC-04 are complete under the CPO-delegated technical acceptance. B-10 and
D-011 remain assigned to INC-05. INC-05 implementation is in progress under
the approved scoped-branch workflow; no physical or production action has
occurred.

Category B shall establish technical capability transferability, provisioning
integrity and Customer isolation. It does not assess commercial readiness or
determine when the CPO begins Customer operations.

Long-term Admin enhancements may be staged. The CPO owns Customer onboarding
completion and commercial commencement; technical constraints and their
evidence remain explicit.

## **C. Remaining Architecture and Scalability Objectives**

| ID | Task | Completion condition | Done |
| ----- | ----- | ----- | ----- |
| C-01 | Complete Admin provisioning coverage assessment | Every provisioning activity mapped to an existing or planned Admin capability | ☒ |
| C-02 | Establish staged Admin development roadmap | All outstanding administrative capabilities have defined implementation increments | ☐ |
| C-03 | Establish deterministic software-controlled device provisioning architecture | Define the D-010/D-011 Admin workflow and validation for the full Device lifecycle, including Customer-independent redeployment through internal inventory; preserve identity, credentials, SIM, installed firmware and historical operational context; separate release engineering, one-time local setup, existing Device Provisioning, routine hardwired programming and OTA deployment; physical hardware responsibilities remain CPO-managed | ☐ |
| C-04 | Implement Admin-controlled device provisioning and deployment tooling | Retain existing Device Provisioning and lifecycle capabilities. After one-time workstation setup, let the CPO repeatedly select an approved release and Device in Admin and initiate OTA or hardwired deployment without development-agent intervention, routine terminal commands, firmware rebuilds, or manual artifact/credential-file handling. Initial hardwired installation uses Provision Device output; later hardwired updates preserve protected identity; existing OTA deployment remains functional. Physical hardware operations remain CPO-managed | ☐ |
| C-05 | Complete remaining Admin provisioning capabilities | Target-state coverage, including Customer-independent Device inventory and redeployment, achieved or formally staged by CPO decision | ☐ |
| C-06 | Resolve demonstrated frontend modularity defects | Shared functionality and Customer context correctly owned | ☐ |
| C-07 | Resolve demonstrated backend modularity defects | Responsibilities and shared logic appropriately separated | ☐ |
| C-08 | Resolve demonstrated competing Sources of Truth | Each consequential behavior and state has one authoritative owner | ☐ |
| C-09 | Resolve material legacy compatibility risks | Obsolete paths removed or safely retained with justification | ☐ |
| C-10 | Validate reporting and notification scalability | Processing and delivery behavior appropriate for intended scale | ☐ |
| C-11 | Validate infrastructure scalability | Architect/VSC provide evidence-based workload, service-level, resource, quota and cost recommendations; any quantitative claims are supported by proportionate validation | ☐ |
| C-12 | Validate operational recovery | Architect/VSC develop evidence-based recovery objective recommendations; evidence identifies validated systems and failure scenarios, and claims do not exceed demonstrated recovery behavior | ☐ |
| C-13 | Complete integrated multi-Customer qualification | Integrated Customer workflows meet applicable transferability and isolation criteria; this does not replace separate scale, recovery or firmware reviews | ☐ |
| C-14 | Reconcile permanent canonical records | Accepted decisions and implementation evidence reside in their owner documents | ☐ |
| C-15 | Reconcile remaining product backlog | All accepted deferred work explicitly accounted for | ☐ |
| C-16 | Review firmware architecture and reliability | Firmware modularity, communications, power management, identity, request processing, diagnostics and OTA are assessed against accepted behavior; any changes are evidence-led | ☐ |
| C-17 | Obtain final CPO acceptance | Program Increment accepted and Brief archived | ☐ |

Category C shall be progressively decomposed into coherent development increments as findings and dependencies become sufficiently understood.

The roadmap shall distinguish between work completed within this Program Increment and larger development commitments explicitly accepted for subsequent increments.

# **9\. Agile Execution Model**

The roadmap shall be managed as a living engineering plan.

It shall not become a fixed waterfall sequence or require a separate approval cycle for every individual finding.

## **9.1 Development Increment Lifecycle**

Each development increment shall proceed through the following lifecycle:

1. Establish the principal product or architectural question.  
2. Review relevant source and existing validation evidence.  
3. Determine whether the acceptance question can be answered affirmatively.  
4. Identify consequential gaps where the answer is negative or insufficiently supported.  
5. Resolve product and architectural decisions that materially affect implementation.  
6. Establish a coherent, authorized engineering objective.  
7. Implement and validate the required corrections.  
8. Independently review the results.  
9. Update canonical records and roadmap status.  
10. Accept the increment and advance.

Where existing evidence sufficiently demonstrates compliance, the review area or individual finding may be closed without implementation.

## **9.2 Definition of Ready**

An implementation increment is ready when:

* The product objective is understood.  
* Relevant architectural ownership and interfaces are established.  
* Material uncertainties have been resolved.  
* Scope and authorization are clear.  
* Acceptance conditions are testable.  
* Genuine escalation conditions are identified.

VSC retains responsibility for technical decomposition, implementation details, debugging and routine verification.

## **9.3 Definition of Done**

A development increment is done when:

* Its approved objective and acceptance criteria are met.  
* Demonstrated defects within scope are resolved.  
* Architectural integrity is preserved.  
* Relevant tests and validation pass.  
* Unrelated accepted functionality remains intact.  
* Necessary canonical records are current.  
* Remaining limitations are disclosed.  
* Required CPO acceptance is obtained.

Deployment, production mutation, flashing, commit and push remain subject to established authorization boundaries.

## **9.4 Review Area Status**

Review-area status summarizes progress in the authoritative roadmap and is not an independent completion record. Use one of the following summary statuses:

| Status | Meaning |
| ----- | ----- |
| Open | Review or remediation remains outstanding |
| In Review | Evidence is being assessed |
| Ready | A coherent remediation objective is established |
| In Development | Authorized implementation is underway |
| In Validation | Implementation is undergoing verification |
| Done | Principal question is affirmatively answered and accepted |
| Deferred | Remaining work is explicitly accepted for a future increment |
| Blocked | A consequential dependency or decision prevents advancement |

A review area shall not be marked Done merely because its outstanding work has been added to the backlog.

# **10\. Initial Development Increment Sequence**

The sequence below is the agreed planning baseline, not a separate completion register. Roadmap task checkboxes and completion conditions in Section 8 are the authoritative record of task completion. INC-00 is complete with this accepted Version 1.0 alignment. INC-01 and INC-02 are complete; INC-03 was formally accepted by the CPO and is complete without application changes. INC-04 is complete following reviewed production release and Placeholder Hills technical qualification on 2026-12-03. INC-05 is now in software implementation and local validation; physical qualification and release activities remain outstanding under their established controls.

| Increment | Objective | Priority | Roadmap references |
| ----- | ----- | ----- | ----- |
| INC-00 | Architectural Review Brief alignment and acceptance | Immediate | A-01 |
| INC-01 | Development baseline and automatic inventory/menu provisioning | A | A-02–A-04, B-06 |
| INC-02 | Shared-product quick wins | A | A-05–A-08 |
| INC-03 | Complete modular capability and Admin provisioning coverage | B | B-01–B-02, B-05, C-01 |
| INC-04 | Admin Customer-logo and property-specific Driving Range QR-bay configuration, approved User Management lifecycle refinement, plus capability transferability and isolation qualification on Placeholder Hills | B | B-02–B-04, B-07–B-09, B-11–B-12; CAP-04 |
| INC-05 | Autonomous device lifecycle administration, provisioning and firmware deployment, staged where justified | B | D-010–D-011, B-10, C-03–C-05 |
| INC-06 | Second-Customer technical qualification and CPO acceptance | B | B-13–B-14, C-13 |
| Subsequent increments | Shared software modularity, firmware architecture and reliability, infrastructure scalability and operational recovery | C | C-02, C-06–C-12, C-14–C-17 |

These are agile planning objectives, not rigid sprint commitments. Related work may be combined or decomposed according to actual dependencies and authorized scope. Do not reopen established CPO decisions when refining the sequence.

# **11\. Capability Transferability and Provisioning Register**

The single canonical, source-derived capability inventory and provisioning
coverage map is the standalone
[Capability Transferability and Provisioning Register](CAPABILITY_TRANSFERABILITY_REGISTER.md).
It records implementation and configuration owners, prerequisites, defaults,
provisioning paths, activation authority, isolation and transferability
evidence, Admin coverage, remaining gaps, and roadmap references without
duplicating subsystem requirements.

Maintain the register when development adds, materially changes, or retires a
capability. Section 8 remains the authoritative roadmap completion record;
the capability register is not a competing task-completion status.

# **12\. Engineering Learnings and Decision Register**

Material learnings discovered during the work shall be recorded here when they influence subsequent architectural decisions, roadmap priorities or acceptance criteria.

Routine debugging details shall not be accumulated in this Brief.

| ID | Learning or decision | Implication |
| ----- | ----- | ----- |
| L-001 | Customer and Course identities were previously conflated | Preserve explicit ownership distinctions in all review and implementation work |
| L-002 | Accepted main and local WIP diverged materially | Anchor development to the current accepted baseline |
| L-003 | WIP retained superseded menu-level branding | Validate unfinished work against current canonical ownership before integration |
| L-004 | Feature availability differs from activation and entitlement | Preserve universal capability alongside explicit configuration and access |
| L-005 | Customer identity creation differs from technical resource provisioning | Assess resource existence and integrity separately from CPO-managed onboarding and commercial operations |
| L-006 | Reliance on development agents for routine provisioning creates operational risk | Convert repeatable administrative workflows into durable product capabilities |
| L-007 | Unfinished implementation is not evidence of an outstanding product requirement | Let CPO-confirmed intent govern historical WIP disposition; preserve recoverable work without integrating unsupported functionality |

New entries shall identify their evidence, architectural consequence and affected roadmap items where relevant.

# **13\. Acceptance Milestones**

## **Milestone M1 — Safe Engineering Baseline**

Development can proceed without losing accepted product functionality, restoring superseded architecture or relying on stale documentation.

## **Milestone M2 — Second-Customer Technical Qualification**

Applicable released capabilities and technical provisioning are validated for
a second Customer.

Applicable end-to-end provisioning, feature, configuration, authorization and
operational journeys are qualified using Placeholder Hills under D-006. CUST-0001
operational data, configuration, access, device assignments and service
continuity remain protected.

Technical defects and constraints are resolved or explicitly disclosed and
accepted. Empty and partially configured Customer states remain valid. This
milestone does not assess commercial readiness, require CPO-managed onboarding
completion or authorize commercial operations.

The CPO independently determines if and when to commence commercial operations.

## **Milestone M3 — Administrative Independence Roadmap Established**

Every routine provisioning and administrative activity is accounted for.

Outstanding Admin capabilities have coherent implementation objectives, dependencies and priorities.

No activity is omitted merely because it currently depends on an engineering procedure.

## **Milestone M4 — Architectural Scalability Acceptance**

The six governing architectural principles and the firmware architecture/reliability review are sufficiently addressed across the product.

Material architectural defects are resolved.

Multi-Customer qualification passes.

Remaining longer-term development commitments are explicitly accepted and assigned to the canonical backlog.

## **Milestone M5 — Target Administrative Independence Achieved**

All routine software-controlled provisioning and administrative activities can be performed through the approved Admin-controlled operating model, including the complete D-010/D-011 Device lifecycle from initial provisioning and internal inventory through Customer assignment, deployment, management, redeployment and retirement. Physical hardware responsibilities remain with the CPO under D-007.

This milestone may extend into subsequent Program Increments if the CPO accepts staged implementation.

# **14\. Program Increment Definition of Done**

The Commercial Scalability Readiness Program Increment is complete when:

1. Every architectural review area has been assessed against its principal question.
2. Every material finding has an explicit disposition.
3. All in-scope technical provisioning and isolation defects are resolved or
   explicitly dispositioned; no commercial onboarding completion or activation
   gate is introduced.
4. Every applicable released capability is demonstrably transferable without
   source changes or unintended inheritance of another Customer’s data or
   access. Any technical state exposed by existing interfaces describes
   resource existence or integrity without implying commercial readiness;
   this does not require a separate provisioning-status surface. Existing
   normal error handling is sufficient for interrupted Customer/Course data
   entry; durable replay identities and specialized retry or recovery
   controls are not required.
5. Positive and negative authorization behavior is sufficiently validated, and qualification preserves CUST-0001 operational data, configuration, access, device assignments and service continuity.
6. Material competing Sources of Truth and unintended Customer-specific implementations are corrected or explicitly dispositioned.
7. Applicable Customer operational journeys are qualified using Placeholder Hills under D-006, alongside relevant isolated development and automated tests.
8. Quantitative scalability conclusions are evidence-supported; workload and service recommendations are developed by the Architect and VSC during the relevant reviews.
9. A complete Admin provisioning roadmap exists, including secure software-controlled device provisioning and deployment tooling; physical hardware operations remain CPO-managed.
10. Recovery claims are limited to systems and failure scenarios actually validated.
11. Permanent canonical records and the product backlog are current, and the CPO accepts the completed increment and any disclosed limitations.

Deferred work shall not be represented as completed functionality.

# **15\. Working Document Maintenance**

The Architect shall maintain this Brief in coordination with VSC throughout the Program Increment.

The roadmap in Section 8 is the sole authoritative record of task completion. The capability and provisioning register in Section 11 is the sole authoritative coverage map. Review-area and milestone status summarize roadmap progress and shall not be maintained as separate completion records.

Retain the findings register for material evidence-backed gaps and the engineering learnings register for consequential new knowledge. Do not duplicate established CPO decisions, validation evidence, task status or capability coverage across registers.

After each accepted increment, update the affected roadmap completion conditions, relevant capability evidence, material finding dispositions and genuinely new learnings. The Architect may reprioritize or adjust increment boundaries as evidence and engineering dependencies emerge.

Established CPO decisions shall not be reopened without relevant new evidence or a changed product requirement.

The Brief shall not accumulate redundant specifications, repeated validation instructions or unnecessary process requirements. The former VSC pre-alignment appendix is preserved in Git history; its accepted recommendations are integrated into this single active working reference.

The governing standard remains:

**Build the right system. Build it well. Keep development moving. Verify the results.**
