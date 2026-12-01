# **FAIRWAY REFRESH**

## **Architectural Review Brief and Roadmap to Done**

**Program Increment:** Commercial Scalability Readiness  
 **Version:** 0.1 — Proposed for CPO Acceptance  
 **Date:** December 1, 2026  
 **Accountable Owner:** Lead Architect  
 **Product Authority:** CPO  
 **Implementation Lead:** VSC  
 **Status:** Planning

---

# **1\. Purpose and Mission**

Fairway Refresh is transitioning from its first commercial installation to a repeatable, scalable commercial product.

The objective of this Program Increment is to ensure that the entire Fairway Refresh platform can be reliably extended to its second commercial Customer, its third, its fourth and ultimately more than 100 golf courses without accumulating Customer-specific software, engineering dependencies, duplicated functionality or architectural inconsistencies.

Every released product capability must be transferable to every applicable new Customer through configuration and provisioning, rather than through additional software development.

The review shall encompass the entire product ecosystem, including hardware, firmware, device communications, provisioning, OTA, backend services, databases, frontend applications, administrative tools, security, reporting, infrastructure and operational recovery.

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

Permanent engineering decisions shall be incorporated into their designated owner documents as the corresponding development increments are completed.

The Brief shall remain current throughout the Program Increment and shall be archived upon final acceptance. Any remaining future development commitments shall reside in the canonical product backlog.

## **2.1 Initial Review Baseline**

| Item | Reference |
| ----- | ----- |
| Repository | `josh-fairwayrefresh/fr-main` |
| Accepted baseline | `main` |
| Initial audit commit | `3317a0f720efb13d504ea0e11ef920214b959267` |
| Preserved development branch | `wip/customer-menu-less-inventory-20261130` |
| Preserved WIP commit | `6d52f26e135d6e5694ca92ec6bc2b9dacf924ec7` |
| Architect initial review | Completed |
| VSC independent initial review | Completed |
| CPO initial clarifications | Completed |
| Integrated remediation | Pending |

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

# **4\. Governing Architectural Principles**

Every review area shall be evaluated against the following six principles.

| ID | Principle | Principal acceptance question |
| ----- | ----- | ----- |
| P-01 | Modularity | Can capabilities be developed, maintained and modified without unnecessary effects on unrelated functionality? |
| P-02 | Transferability | Does every released capability become available to every applicable new Customer without software changes? |
| P-03 | Single Source of Truth | Does every consequential state, parameter, configuration and behavior have one authoritative owner? |
| P-04 | Isolation | Are Customer data, permissions and operations protected from other Customers and development activity? |
| P-05 | Operational Independence | Can the CPO provision and administer the product without relying on a development agent to reconstruct routine workflows? |
| P-06 | Scalability | Can the architecture and operating model support more than 100 courses without disproportionate engineering or administrative effort? |

These principles supplement, rather than replace, the canonical Kaizen principles.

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
| Lifecycle management | Manage retirement, replacement and deactivation | Known deferred functionality |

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

The CPO’s manual Placeholder Hills policy resolves the proposed Customer identity migration requirement.

**Status:** Open — commercial onboarding critical.

## **Review 2 — Customer Onboarding and Feature Transferability**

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
* Readiness verification.

Known findings:

Customer creation establishes an identity and selected settings but does not itself establish a fully configured operational Customer.

Several provisioning activities remain separate or require engineering procedures.

A single automated onboarding wizard is not an established product requirement. The requirement is complete, reliable and repeatable provisioning through approved administrative workflows.

**Status:** Open — commercial onboarding critical.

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
* Menu-independent inventory operation.  
* Shared operational calculations.

Known findings:

Unfinished menu-less inventory development is preserved on the WIP branch and must be evaluated against the accepted architecture before integration.

**Status:** Open — commercial onboarding critical.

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

**Status:** Open — commercial onboarding critical.

## **Review 8 — Fleet Management and Device Provisioning**

**Principal question:** Can devices be reliably manufactured, provisioned, assigned, operated, updated and replaced through standardized workflows without Customer-specific firmware or improvised engineering procedures?

Review scope:

* Device identity.  
* Hardware and firmware configuration.  
* SIM and cellular provisioning.  
* Credential generation and installation.  
* Firmware release selection.  
* Initial flashing.  
* Device registration and validation.  
* Customer, service and location assignment.  
* OTA eligibility and assignment.  
* Device health.  
* Replacement and retirement.  
* Admin-controlled provisioning.  
* Safe recovery and retry behavior.

The target provisioning architecture shall establish:

* One authoritative provisioning workflow.  
* Explicit prerequisites.  
* Deterministic configuration.  
* Secure credential handling.  
* Persistent provisioning records.  
* Clear status and failure diagnostics.  
* Safe retry and recovery.  
* Protection against duplicate device identities and unintended assignments.

Existing validated hardware, firmware and provisioning behavior shall not be redesigned without demonstrated justification.

**Status:** Open — critical operational independence objective.

## **Review 9 — Backend Modularity and Data Architecture**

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

## **Review 10 — Infrastructure, Performance and Recovery**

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

Scalability conclusions shall be supported by proportionate workload analysis and targeted testing where necessary.

**Status:** Open.

## **Review 11 — Integrated Commercial Qualification**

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
* Safe development and R\&D separation.  
* Preservation of existing commercial operations.  
* Repeatable administrative workflows.  
* Credible scalability under the intended operating model.

Qualification shall use appropriate isolated environments and synthetic data unless the CPO separately authorizes production activity.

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
| F-007 | Proposed automated Customer identity transition | 1 | Closed — not required by CPO |
| F-008 | Incomplete end-to-end Customer provisioning | 2 | Establish coverage and roadmap |
| F-009 | Explicit feature activation and access grants | 2, 7 | Accepted intentional behavior |
| F-010 | Deferred administrative workflows | 2, 8 | Incorporate into target-state roadmap |
| F-011 | Engineering-agent dependency for device provisioning | 8 | Establish durable Admin-controlled solution |
| F-012 | Unfinished menu-less inventory development | 4 | Reconcile and evaluate |
| F-013 | Reporting worker listener warnings | 10 | Monitor; investigate if material evidence warrants |
| F-014 | Complete multi-Customer qualification not yet established | 11 | Required acceptance activity |

Additional findings shall be recorded when supported by source-level or operational evidence.

A finding may be closed through correction, demonstrated compliance, an accepted architectural decision or explicit CPO-approved deferral.

# **8\. Prioritized Roadmap to Done**

The roadmap is organized around three categories of work:

**A — Quick wins and immediate engineering prerequisites.**

**B — Critical commercial onboarding uncertainties and blockers.**

**C — Remaining architectural refinements, operational independence and scalability objectives.**

These categories establish priority, not rigid phase boundaries.

The Architect may combine related work into coherent development increments where doing so improves delivery efficiency.

## **A. Quick Wins and Immediate Prerequisites**

| ID | Task | Completion condition | Done |
| ----- | ----- | ----- | ----- |
| A-01 | Establish and accept this Review Brief | CPO accepts governing objectives and initial roadmap | ☐ |
| A-02 | Establish current development baseline | New work proceeds from accepted main or a current derivative | ☐ |
| A-03 | Reconcile preserved WIP | Legitimate unfinished work retained without restoring superseded architecture | ☐ |
| A-04 | Reconcile relevant local documentation | No stale local record governs accepted product development | ☐ |
| A-05 | Remove Monarch-specific Inventory fallback | Missing Customer context cannot display another Customer’s identity | ☐ |
| A-06 | Correct shared PWA metadata | Shared metadata is Customer-neutral or correctly configurable | ☐ |
| A-07 | Resolve design-review surface disposition | Intended use and exposure established; correction made if necessary | ☐ |
| A-08 | Validate quick-win changes | Relevant regressions pass and accepted behavior remains intact | ☐ |

Quick wins shall not become an extended cleanup exercise. Only demonstrated defects and immediate engineering impediments belong in this category.

## **B. Critical Commercial Onboarding Readiness**

| ID | Task | Completion condition | Done |
| ----- | ----- | ----- | ----- |
| B-01 | Establish complete released-capability inventory | Every released capability and its provisioning requirements accounted for | ☐ |
| B-02 | Establish Customer configuration coverage | Required configuration, ownership, defaults and dependencies identified | ☐ |
| B-03 | Validate Customer/Course/service/asset relationships | Ownership and operational boundaries are coherent | ☐ |
| B-04 | Validate cross-Customer authorization | Relevant positive and negative access tests pass | ☐ |
| B-05 | Establish repeatable Customer onboarding procedure | All required setup activities have a reliable execution path | ☐ |
| B-06 | Resolve menu-independent inventory readiness | Applicable Customers can establish inventory operations without unintended menu dependencies | ☐ |
| B-07 | Validate Customer branding and menu transferability | Shared templates correctly use Customer-specific configuration | ☐ |
| B-08 | Validate service and asset initialization | Applicable operational capabilities initialize correctly | ☐ |
| B-09 | Validate reporting configuration and eligibility | Independent Customers and services receive correctly scoped reports | ☐ |
| B-10 | Validate device provisioning and assignment for new Customers | Devices can be introduced using a repeatable, validated procedure | ☐ |
| B-11 | Identify required immediate Admin improvements | Onboarding-critical administrative gaps corrected or explicitly accommodated | ☐ |
| B-12 | Conduct second-Customer qualification | New synthetic Customer demonstrates complete applicable operational readiness | ☐ |
| B-13 | Establish commercial readiness recommendation | Architect identifies evidence, limitations and any remaining blockers | ☐ |
| B-14 | Obtain CPO commercial readiness acceptance | CPO authorizes advancement to second commercial Customer | ☐ |

Category B shall focus on the actual ability to onboard and operate the second commercial Customer.

It shall not require completion of every long-term Admin enhancement before commercial advancement if the remaining gaps have reliable interim procedures and are accepted by the CPO.

## **C. Remaining Architecture and Scalability Objectives**

| ID | Task | Completion condition | Done |
| ----- | ----- | ----- | ----- |
| C-01 | Complete Admin provisioning coverage assessment | Every provisioning activity mapped to an existing or planned Admin capability | ☐ |
| C-02 | Establish staged Admin development roadmap | All outstanding administrative capabilities have defined implementation increments | ☐ |
| C-03 | Establish deterministic device provisioning architecture | Workflow, responsibilities, interfaces and validation established | ☐ |
| C-04 | Implement Admin-controlled device provisioning | Approved provisioning workflow available through Admin, with necessary hardware tooling integration | ☐ |
| C-05 | Complete remaining Admin provisioning capabilities | Target-state coverage achieved or formally staged by CPO decision | ☐ |
| C-06 | Resolve demonstrated frontend modularity defects | Shared functionality and Customer context correctly owned | ☐ |
| C-07 | Resolve demonstrated backend modularity defects | Responsibilities and shared logic appropriately separated | ☐ |
| C-08 | Resolve demonstrated competing Sources of Truth | Each consequential behavior and state has one authoritative owner | ☐ |
| C-09 | Resolve material legacy compatibility risks | Obsolete paths removed or safely retained with justification | ☐ |
| C-10 | Validate reporting and notification scalability | Processing and delivery behavior appropriate for intended scale | ☐ |
| C-11 | Validate infrastructure scalability | Credible workload, resource, quota and cost assessment established | ☐ |
| C-12 | Validate operational recovery | Recovery procedures preserve Customer isolation and accepted architecture | ☐ |
| C-13 | Complete integrated multi-Customer qualification | All governing acceptance principles sufficiently demonstrated | ☐ |
| C-14 | Reconcile permanent canonical records | Accepted decisions and implementation evidence reside in their owner documents | ☐ |
| C-15 | Reconcile remaining product backlog | All accepted deferred work explicitly accounted for | ☐ |
| C-16 | Obtain final CPO acceptance | Program Increment accepted and Brief archived | ☐ |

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

Each review area shall maintain one of the following statuses:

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

# **10\. Working Development Increment Register**

The following register shall be maintained as the Program Increment progresses.

| Increment | Objective | Roadmap references | Status | Evidence / acceptance |
| ----- | ----- | ----- | ----- | ----- |
| INC-00 | Establish governing review framework | A-01 | Proposed | Awaiting CPO acceptance |
| INC-01 | Establish safe development baseline | A-02–A-04 | Proposed | Pending |
| INC-02 | Resolve confirmed shared-product quick wins | A-05–A-08 | Proposed | Pending |
| INC-03 | Establish Customer transferability and provisioning coverage | B-01–B-02, C-01 | Proposed | Pending |

Subsequent increments shall be defined from demonstrated gaps, dependencies and product priorities.

The initial sequence may be refined by the Architect without reopening established CPO decisions.

# **11\. Capability Transferability and Provisioning Register**

A working register shall be established to ensure that no released product capability is omitted from the onboarding and scalability assessment.

For each capability, record:

| Field | Required information |
| ----- | ----- |
| Capability | Released product functionality |
| Implementation owner | Authoritative shared implementation |
| Configuration owner | Authoritative configuration location |
| Prerequisites | Required services, assets, permissions or other dependencies |
| Provisioning path | Existing Admin or approved operational procedure |
| Default behavior | Behavior before explicit configuration |
| Activation authority | Who may enable or configure the capability |
| Isolation evidence | Evidence of correct Customer boundaries |
| Transferability evidence | Evidence of operation for a newly configured Customer |
| Admin coverage | Complete, partial or absent |
| Remaining gap | Specific deficiency, if any |
| Roadmap reference | Corresponding remediation or development task |
| Status | Review and acceptance state |

This register shall be the principal coverage mechanism for determining whether every applicable released capability travels with each new Customer.

It shall reference canonical requirements rather than duplicate them.

# **12\. Engineering Learnings and Decision Register**

Material learnings discovered during the work shall be recorded here when they influence subsequent architectural decisions, roadmap priorities or acceptance criteria.

Routine debugging details shall not be accumulated in this Brief.

| ID | Learning or decision | Implication |
| ----- | ----- | ----- |
| L-001 | Customer and Course identities were previously conflated | Preserve explicit ownership distinctions in all review and implementation work |
| L-002 | Accepted main and local WIP diverged materially | Anchor development to the current accepted baseline |
| L-003 | WIP retained superseded menu-level branding | Validate unfinished work against current canonical ownership before integration |
| L-004 | Feature availability differs from activation and entitlement | Preserve universal capability alongside explicit configuration and access |
| L-005 | Customer identity creation differs from operational readiness | Assess complete provisioning coverage, not merely creation of records |
| L-006 | Reliance on development agents for routine provisioning creates operational risk | Convert repeatable administrative workflows into durable product capabilities |
| L-007 | Placeholder Hills data does not require commercial preservation | Avoid unnecessary automated identity migration or preservation architecture |

New entries shall identify their evidence, architectural consequence and affected roadmap items where relevant.

# **13\. Acceptance Milestones**

## **Milestone M1 — Safe Engineering Baseline**

Development can proceed without losing accepted product functionality, restoring superseded architecture or relying on stale documentation.

## **Milestone M2 — Second Commercial Customer Readiness**

The complete applicable released product can be reliably configured and operated for a second commercial Customer.

Critical onboarding and isolation defects are resolved.

Any remaining manual administrative procedures are reliable, documented and explicitly accepted.

This milestone permits commercial advancement before all long-term operational independence enhancements are complete.

## **Milestone M3 — Administrative Independence Roadmap Established**

Every routine provisioning and administrative activity is accounted for.

Outstanding Admin capabilities have coherent implementation objectives, dependencies and priorities.

No activity is omitted merely because it currently depends on an engineering procedure.

## **Milestone M4 — Architectural Scalability Acceptance**

The six governing architectural principles are sufficiently demonstrated across the product.

Material architectural defects are resolved.

Multi-Customer qualification passes.

Remaining longer-term development commitments are explicitly accepted and assigned to the canonical backlog.

## **Milestone M5 — Target Administrative Independence Achieved**

All routine provisioning and administrative activities can be performed through the approved Admin-controlled operating model, including standardized device provisioning.

This milestone may extend into subsequent Program Increments if the CPO accepts staged implementation.

# **14\. Program Increment Definition of Done**

The Commercial Scalability Readiness Program Increment is complete when:

1. Every architectural review area has been assessed against its principal question.  
2. Every material finding has an explicit disposition.  
3. All commercial onboarding blockers are resolved.  
4. Every applicable released capability is demonstrably transferable to a new Customer without source changes.  
5. Customer isolation and authorization are sufficiently validated.  
6. Material competing Sources of Truth and unintended Customer-specific implementations are corrected.  
7. Multi-Customer qualification is completed successfully.  
8. The intended commercial scale has a credible, evidence-supported architectural foundation.  
9. A complete Admin provisioning roadmap exists, with any staged development explicitly accepted by the CPO.  
10. Permanent canonical records and the product backlog are current.  
11. The CPO accepts the completed increment and any disclosed limitations.

Deferred work shall not be represented as completed functionality.

# **15\. Working Document Maintenance**

The Architect shall maintain this Brief in coordination with VSC throughout the Program Increment.

Following each accepted development increment, update only the relevant:

* Review area status.  
* Roadmap completion conditions and checkboxes.  
* Findings dispositions.  
* Development increment register.  
* Material learnings and decisions.  
* Outstanding dependencies.  
* Acceptance milestone status.

The roadmap may be reprioritized as evidence emerges.

Established CPO decisions shall not be reopened without relevant new evidence or a changed product requirement.

The Brief shall not accumulate redundant specifications, repeated validation instructions or unnecessary process requirements.

The governing standard remains:

**Build the right system. Build it well. Keep development moving. Verify the results.**

## VSC Independent Review — Pre-Alignment

### 1. Overall assessment

**Assessment:** The Brief is a strong, substantially complete working baseline. Its Customer ownership model, shared product capabilities, explicit grants, Admin-provisioning direction, staged delivery, and separation of product configuration from customer data align with accepted engineering guidance. The proposed reviews cover the major product and operational boundaries; no material contradiction with the accepted architecture or confirmed CPO decisions was found.

The Brief should proceed to Architect/CPO alignment without rewriting its initial requirements or decisions. Before the Program Increment is finalized, however, clarify the safe disposition of the existing CUST-0002 R&D data if that identity is repurposed, define measurable scale and recovery expectations, and make provisioning failure recovery and lifecycle handling explicit in the coverage and acceptance evidence. These are bounded clarifications, not a reason to reopen the decision against automated identity migration or to require a new provisioning wizard.

### 2. Areas of agreement

- **CPO decisions and authorization boundaries:** D-001 through D-004 are represented consistently. In particular, rejecting automated Customer-ID migration does not imply authorization to delete existing records; explicit feature and user access remains intentional; reporting defaults remain safe; and release or production actions retain their established approvals.
- **Customer and Course ownership:** The Brief’s target of shared capabilities with Customer-owned operational records and explicit Course/Customer relationships matches the accepted model. A new Customer should receive the applicable product capabilities without receiving another Customer’s data, access grants, configuration, or operational history.
- **Admin provisioning:** The goal is a repeatable, operator-controlled provisioning path, not necessarily a single wizard. Current APIs already support basic Customer and Course setup; the program should establish a safe, testable end-to-end workflow using the approved Admin surface and procedures rather than presume a new interface is required.
- **Governance and evidence:** The requirement to use accepted `main`, preserve WIP separately, trace findings to owner documents, and avoid speculative remediation is consistent with the Fidelity Mandate and K-003, K-004, K-006, and K-008.
- **Breadth of the review:** The reviews span front end, backend, data ownership, feature configuration, reporting, identity and access, devices, operations, recovery, and scale. The capability/provisioning coverage register is a useful mechanism for detecting omitted assets and workflows.

### 3. Material disagreements or omissions

#### Demonstrated findings

1. **CUST-0002 reuse needs a data-and-access disposition, not automated migration.** The accepted policy says the CPO may repurpose CUST-0002 and that only the CPO authorizes identity changes. The current [`updateCustomer` implementation](../fairway_backend/cloudrun_receiver/lib/fleet/customers.js#L80) updates Customer metadata and linked-device display names; it does not clear or move Customer subcollections. User grants are managed separately in [`user_access.js`](../fairway_backend/cloudrun_receiver/lib/user_access.js). Consequently, changing the Customer name/identity alone would not demonstrate that the next commercial Customer is isolated from Placeholder Hills R&D records or access. The Brief correctly says its “no migration” decision is not standing deletion authority, but it does not make this transition risk an explicit precondition or acceptance check.

   **Recommendation:** Keep D-001 unchanged. Before CUST-0002 is reused, require a CPO-authorized disposition for each affected R&D data/access family (for example, retain in an isolated archive, sanitize, or delete under explicit authority), then verify the resulting identity, grants, device associations, and data boundary. Do not silently interpret “no commercial value” as permission to delete.

2. **“More than 100 courses” is an objective, not yet a testable workload envelope.** The Brief does not set expected Customer count, Courses per Customer, active devices, concurrent operators, transaction/report volume, peak load, latency/availability targets, or acceptable operating cost. Without those assumptions, architecture and performance qualification cannot establish what “scale” means.

   **Recommendation:** Have the CPO define the business workload and service expectations; have the Architect and VSC translate those into a small, measurable qualification profile. This need not block functional qualification of a second Customer.

3. **Recovery evidence has a defined limit.** The accepted [`RECOVERY_GUIDE.md`](./RECOVERY_GUIDE.md) records a scoped Firestore restoration but explicitly does not establish whole-application recovery time or point objectives. The Brief includes recovery in its coverage, but its final acceptance should not treat the scoped restore as proof of end-to-end recoverability.

   **Recommendation:** Define business RTO/RPO and scope with the CPO, then map only the necessary verification across data, identity/access, configuration/secrets, backend, and frontend. Reuse existing scoped-restore evidence; do not repeat it absent a material change.

#### Material omissions to make explicit

- **Partial provisioning and retry:** A sequence of individually successful Admin operations can fail partway through. Add evidence that retries are safe/idempotent, that incomplete setup is visible and recoverable, and that no partially provisioned Customer is presented as ready. This is a workflow acceptance concern, not a presumption that setup must be transactional or automated.
- **Customer lifecycle:** Add a bounded review of onboarding prerequisites, suspension/offboarding, data retention/export/deletion authority, and access revocation. These concerns affect transferability and Customer isolation; they do not authorize a general archival feature or changes to existing retention decisions.
- **Production preservation:** Require the synthetic-Customer qualification to affirm that the existing commercial Customer’s configuration and operational records remain unchanged. Keep this isolated/test-based and do not use production mutation as the test mechanism.
- **Device boundary:** Preserve the distinct security and hardware workflow for identities, credentials, registry/fleet state, and physical commissioning. The Admin provisioning objective must not imply that secrets or hardware-only operations belong in the general Customer UI.

These are additions to coverage and testability, not findings that the existing product has failed those requirements. The relevant evidence must determine whether implementation changes are actually needed.

### 4. Critical uncertainties and decision owners

| Uncertainty | Decision owner | Why it matters |
|---|---|---|
| What happens to each CUST-0002 R&D record, grant, and device association before that ID is repurposed? | CPO | A metadata update alone does not establish a clean commercial identity; deletion or reassignment needs specific authority. |
| What workload and service levels define readiness for more than 100 Courses, including customer/course/device counts, peak concurrency, latency, availability, and cost? | CPO sets business expectations; Architect/VSC define the technical profile | Determines which capacity risks require evidence now and which can be staged. |
| What are the Customer data retention, export, and deletion rules at suspension or exit? | CPO | Determines lifecycle requirements and prevents accidental transfer or destruction of data. |
| Which steps must be Admin-controlled, and which may remain in approved secure provisioning tools or documented operations? | CPO sets the operating model; Architect/VSC resolve the implementation boundary | Avoids both an incomplete operator workflow and inappropriate exposure of credentials or hardware operations. |
| What business RTO/RPO and recovery scope are required for commercial operation? | CPO sets objectives; Architect/VSC map and verify technical recovery | Existing scoped data-restore evidence is not an end-to-end recovery guarantee. |
| Which capabilities are mandatory for every Customer versus applicable only to selected Courses or services? | Architect/VSC map the existing product contract; CPO decides any product-policy exception | Makes the capability matrix complete without creating unnecessary per-Customer code forks. |

No new CPO decision is indicated for explicit access grants, safe reporting defaults, or rejection of automated Customer identity migration; those accepted decisions should remain closed absent new evidence.

### 5. Recommended roadmap and sequencing adjustments

| Brief item(s) | Recommendation and reason | Engineering consequence |
|---|---|---|
| A-03/A-04 | Reconcile against current accepted `main` and document only relevant differences. Preserve the WIP branch and unrelated local documentation; do not make a wholesale merge or repository cleanup part of this PI. | Keeps the accepted baseline reproducible and limits scope to demonstrable gaps. |
| A-05–A-08 | Treat related front-end context-neutralization quick wins as one coherent increment where they share the same ownership/context boundary. | Avoids four small assignments while retaining a focused review and regression check. |
| B-01/B-02/B-05/C-01 | Use the capability/provisioning coverage register as the single coverage map, and consolidate inventory plus the existing supported provisioning path before implementation. | Prevents competing feature lists and grounds later work in verified capabilities. |
| B-03/B-04/B-06–B-09/B-11 | Make the primary commercial-readiness increment a synthetic-Customer end-to-end onboarding and isolation qualification, after coverage and prerequisites are agreed. Include relevant configuration, explicit grants, reports, and operational workflows; test both permitted and denied access. | Tests transferability as a complete customer journey rather than as disconnected feature checkboxes. Keep implementation changes limited to evidenced gaps. |
| B-10/C-03/C-04 | Keep device identity, credential, fleet, and physical commissioning work as a distinct security/hardware-boundary increment. Confirm a validated interim procedure where the Admin path is not yet implemented. | Allows software onboarding to progress without conflating physical device operations or exposing secrets. |
| B-12/C-13 | Separate second-Customer functional qualification from the later quantitative scale qualification. | Functional readiness can be accepted without waiting for a >100-Course load exercise; scale claims remain evidence-based against the agreed envelope. |
| C-06–C-12 | Sequence remaining refinements by dependency and demonstrated commercial impact; do not promote every architectural improvement to an onboarding blocker. | Preserves a staged path while protecting isolation, correctness, and safe operations. |

Add the CUST-0002 disposition as a prerequisite where the actual onboarding plan reuses that ID. Do not treat it as a product-code task or expand it into historical attribution work.

### 6. Recommended acceptance-criteria changes

Keep the existing Definition of Done and add or make explicit the following evidence where applicable:

1. **Clean tenant setup:** A synthetic Customer can be provisioned through the approved Admin/operator path without a source-code change, direct database editing, or accidental inheritance of another Customer’s data, grants, settings, or history. Customer-specific feature applicability is explicit.
2. **Safe recovery from partial setup:** A failed or repeated provisioning step is detectable and safely retryable; the operator can determine whether the Customer is ready; cleanup/recovery steps preserve legitimate existing records.
3. **Isolation and preservation:** Positive and negative access tests cover relevant API, data, and UI boundaries, and verify that the existing commercial Customer remains unchanged. Use isolated synthetic data, not production mutations.
4. **Lifecycle and authorization:** The workflow records who can perform provisioning and lifecycle actions; access is revoked according to the CPO-approved lifecycle policy; destructive or identity-changing actions require specific authorization.
5. **Device operations:** The approved device procedure verifies identity, registry/fleet association, credential handling, and commissioning boundaries without exposing secrets in general Admin workflows. Physical verification is only required when the relevant hardware acceptance is authorized.
6. **Scale:** Quantitative qualification uses the CPO-approved workload, service-level, and cost assumptions. Do not claim a scale threshold that has not been measured.
7. **Recovery:** Recovery verification states its scope and meets CPO-approved RTO/RPO; the existing scoped Firestore result remains valid evidence for that scope only.

Reuse accepted evidence for unchanged behavior and require new tests only for changed behavior or an unverified acceptance claim. Do not require a full regression suite, production write, device operation, or load test unless the affected risk and authorization justify it.

### 7. Proposed simplifications to the Brief

- Keep the capability/provisioning register as the authoritative coverage map. Link findings and roadmap items to it rather than restating the same capability inventory in multiple places.
- Maintain one authoritative status for each work item in the roadmap/increment record. Treat review-area and milestone status as summaries derived from that status, not separately edited copies.
- Keep the findings register for material, evidence-backed gaps and their disposition. Avoid copying the same decision into findings, learnings, and the decision register; retain only genuinely new decisions or lessons.
- Use one coherent increment record for scope, dependencies, evidence, and acceptance rather than introducing a separate task or status entry for every small checklist item.
- Keep the Brief temporary as stated, and return permanent requirements to their owner documents only after Architect/CPO alignment and acceptance.

These changes reduce maintenance cost without removing traceability or the review baseline.

### 8. Recommended first coherent development increment

After the Architect and CPO align the Brief and accept the PI, first complete a bounded baseline/coverage increment: confirm current `main`, triage—not merge wholesale—the preserved WIP work, resolve only the relevant source-of-truth differences, and establish the capability/provisioning map with the CUST-0002 disposition recorded as a CPO-owned prerequisite.

The first substantive commercial-readiness increment should then be **Synthetic Customer Provisioning and Isolation**: execute one complete, repeatable Customer-to-Course setup through the approved operator path; verify applicable shared capabilities and explicit grants; prove data/access isolation and safe retry/recovery; and show preservation of existing commercial operations. Fold the related A-05–A-08 changes into this or a single preceding UI-context increment only where dependencies permit. Keep physical-device provisioning separately bounded, with a verified interim procedure for any required second-Customer qualification.

This sequence validates the central product promise before investing in a broader provisioning UI or scale optimization. It does not prescribe a wizard, automate identity migration, or begin implementation before PI acceptance.

### 9. Evidence references and review limitations

**Evidence consulted:** Accepted `main` baseline `3317a0f720efb13d504ea0e11ef920214b959267`; the Brief’s original decisions, reviews, registers, roadmap, and Definition of Done; [`ENGINEERING_GUIDE.md`](./ENGINEERING_GUIDE.md); [`Continuous_improvement_Kaizen_1.0.md`](./Continuous_improvement_Kaizen_1.0.md); [`DEPLOYMENT_GUIDE.md`](./DEPLOYMENT_GUIDE.md); [`UX_SPECIFICATION.md`](./UX_SPECIFICATION.md); [`DEVICE_PROVISIONING_GUIDE.md`](./DEVICE_PROVISIONING_GUIDE.md); [`RECOVERY_GUIDE.md`](./RECOVERY_GUIDE.md); [`feature_backlog.md`](./feature_backlog.md); and the accepted Customer, Course, access, menu, and branding implementation, including [`customers.js`](../fairway_backend/cloudrun_receiver/lib/fleet/customers.js), [`courses.js`](../fairway_backend/cloudrun_receiver/lib/fleet/courses.js), [`user_access.js`](../fairway_backend/cloudrun_receiver/lib/user_access.js), and [`customer_menus.js`](../fairway_backend/cloudrun_receiver/lib/customer_menus.js).

This review reuses the previously completed independent product audit and its validated findings; it is not a second exhaustive source audit. No production data was queried, no production or device operation was performed, and no builds or tests were rerun. No performance measurements were made. Current CUST-0002 data/access disposition, quantitative scale capacity, and whole-application recovery objectives remain unresolved as described above. The Architect and CPO should reconcile the recommendations with the original Brief before treating them as agreed requirements.
