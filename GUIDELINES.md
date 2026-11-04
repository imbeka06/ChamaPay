ChamaPay — Coding Agent Project Guidelines
Purpose: This document is the working agreement for any AI coding agent contributing to ChamaPay. Read it before inspecting, planning, editing, or generating code. Treat the supplied React web implementation as a product and visual reference, not as code to copy into the mobile application.

1. Project identity and objective
Product: ChamaPay
Platform: React Native mobile application
Primary context: Kenya
Currency: Kenyan Shilling (KES)
Primary payment context: M-Pesa
Product direction: A mobile experience for managing group contributions and fundraising collections, with clear records, trustworthy payment states, and useful administration tools.

Build a polished, dependable, accessible React Native app. The app should feel like a coherent mobile product—not a website squeezed onto a phone.
1.1 Source-of-truth rule
The supplied React implementation is the reference for:
- Product identity and the ChamaPay name.
- The dark navy/slate and emerald/teal visual direction.
- The fundraiser/event dashboard and its information hierarchy.
- Contribution totals, goal progress, contributor records, and transaction receipts.
- Event administration actions.
- Manual contribution recording.
- WhatsApp contribution summaries and ledger export.
- The intended M-Pesa contribution journey.
It is not the source of truth for React Native implementation details. It uses web-only concepts such as HTML elements, Tailwind utility classes, browser APIs, DOM downloads, and browser printing. Rebuild those experiences with native components and platform-appropriate APIs.

Do not assume the supplied sample data, sample names, phone numbers, transaction codes, dates, or amounts are production data. Do not hard-code them into the live app.
1.2 Product scope: do not invent requirements
The supplied reference clearly demonstrates an event/fundraiser contribution workflow. It does not fully define every possible chama feature.

Do not silently invent or implement features such as loans, interest, dividends, member savings schedules, penalties, group voting, investments, or automated payouts. If a feature is not supported by the current app, project documentation, or an explicit user request:
1. Identify it as an open product question.
2. Explain the assumption that would be needed.
3. Ask for clarification when the assumption changes data, money movement, permissions, or the user journey.
4. Do not build it merely because it is common in other chama products.
2. Non-negotiable agent rules
1. Inspect before changing. Read the existing project structure, package configuration, navigation, screens, state management, API layer, and styling conventions before proposing edits.
2. Preserve the existing stack. Do not replace Expo with bare React Native, or vice versa, without a demonstrated technical reason and explicit approval.
3. Use native React Native UI. Prefer View, Text, ScrollView, FlatList, Pressable, TextInput, Modal, and the project's existing component library. Never paste web JSX into a native screen.
4. Keep business logic out of presentation components. Separate screens, reusable UI, domain logic, API access, and data models.
5. No fake financial success. A locally generated receipt code, a timer, a simulated PIN screen, or a button press is not proof of payment. Never label a payment as successful or verified until the trusted backend/payment provider confirms it.
6. Never collect or store an M-Pesa PIN. The app must not ask users to type their M-Pesa PIN into ChamaPay. The official payment flow handles PIN entry on the user's device.
7. Never expose secrets. Do not place payment-provider secret keys, database service-role keys, private tokens, or signing secrets in the mobile bundle, source control, logs, or app configuration exposed to clients.
8. Protect financial records. Validate amounts and identifiers, prevent duplicate submissions, handle retries safely, and reconcile payment status with the backend.
9. Do not destroy existing work. Avoid broad rewrites, mass renames, dependency replacement, or unrelated formatting. Make small, reviewable changes.
10. Do not claim tests passed unless they were run. Report the exact commands executed and their outcomes.
11. Handle loading, empty, error, offline, and success states. A screen is not complete just because its happy path renders.
12. Keep the app usable on real phones. Consider small screens, Android back behaviour, keyboard overlap, safe areas, slow networks, and accessibility.
13. Do not guess missing backend contracts. Inspect existing API definitions or ask for them. If the backend does not exist, document the proposed contract before wiring the UI to invented endpoints.
14. Explain consequential decisions. Briefly state what changed, why, files touched, tests run, and remaining risks after each task.
3. Product experience and visual direction
3.1 Visual identity
Follow the reference design while adapting it to mobile conventions.
Element	Reference direction	Mobile implementation guidance
Main background	Deep navy / slate	Dark navy/slate screen background
Primary surface	Slightly lighter slate	Cards and sheets with clear separation
Primary action	Emerald green	Emerald buttons and selected states
Secondary accent	Teal	Use sparingly for highlights
Main text	White	High-contrast primary text
Supporting text	Muted slate	Readable secondary text
Positive state	Emerald	Confirmed/success states only
Warning state	Amber	Pending or attention-required states
Failure state	Red/rose	Failed, rejected, or destructive states
Borders	Subtle slate	Consistent, low-contrast dividers
Shape	Rounded cards and controls	Consistent rounded corners without excessive decoration


Suggested starting tokens (adjust to the existing design system rather than duplicating it):
- background: #0F172A
- surface: #1E293B
- surfaceElevated: #0B1220
- border: #334155
- textPrimary: #F8FAFC
- textSecondary: #94A3B8
- primary: #10B981
- primaryDark: #059669
- teal: #2DD4BF
- warning: #F59E0B
- danger: #F43F5E
Centralise colours, spacing, radii, typography, and elevation in theme/tokens files. Do not scatter raw hex values throughout screens.
3.2 Design principles
- Mobile-first: one clear primary action per screen; avoid desktop-style toolbars and dense layouts.
- Financial clarity: make amounts, payment status, dates, and transaction references easy to distinguish.
- Trust: show what is confirmed, pending, failed, or manually recorded. Never use a green “verified” treatment for an unverified record.
- Progressive disclosure: show the important summary first; place secondary details in expandable sections, detail screens, or sheets.
- Consistency: buttons, fields, cards, badges, empty states, and modal/sheet patterns should behave consistently.
- Restraint: do not add gradients, animations, charts, or decorative icons unless they improve comprehension.
- Accessibility: readable font sizes, sufficient contrast, meaningful labels, screen-reader support, and touch targets ideally at least 44–48 dp.
- Responsive layout: support common Android and iOS phone sizes without clipped text or horizontal scrolling.
3.3 Mobile adaptations of the web reference
- Replace the web top navigation tabs (Event Dashboard, Admin Panel, Paystack Setup) with a mobile navigation structure appropriate to the existing app. Use bottom tabs only if the number and purpose of top-level destinations justify them.
- The public event dashboard should become a focused mobile screen with a summary card, progress, key statistics, and a contribution list.
- Use a native modal, bottom sheet, or dedicated screen for contribution entry and receipts, following existing project conventions.
- Use FlatList for potentially long contribution lists. Avoid rendering large ledgers in a plain ScrollView.
- Replace browser clipboard, CSV download, and print APIs with suitable native sharing, file, or printing capabilities already supported by the project.
- Do not reproduce the web-only “Paystack Setup” developer guide as a normal customer-facing app screen. Payment integration documentation belongs in project documentation or developer tooling unless the product owner explicitly requests an in-app technical screen.
- Keep admin controls separate from public contributor experiences and protect them with real authorization.
4. Functional requirements derived from the reference
These are the capabilities represented in the supplied web reference. Verify what already exists in the mobile project before implementing them.
4.1 Event/fundraiser overview
Display, where data is available:
- Event title.
- Short description.
- Recipient or organiser information, subject to privacy and permission rules.
- Open/closed state.
- Fundraising target in KES.
- Confirmed amount collected in KES.
- Goal progress.
- Deadline.
- Number of confirmed contributors.
- Average contribution and highest contribution, if useful and correctly calculated.
- A clear contribution action when the event is open.
Rules:
- Calculate totals from confirmed ledger records or use an authoritative backend aggregate.
- Do not count pending, failed, cancelled, reversed, or duplicate transactions as collected funds.
- Cap the visual progress bar at 100%, but do not cap the underlying amount collected.
- Handle a missing or zero target safely; never divide by zero.
- Clearly distinguish “goal reached” from “event closed”. They are not automatically the same.
- Show a closed state when contributions are disabled.
4.2 Contribution list and transaction details
Each contribution record may show:
- Contributor display name, subject to privacy settings.
- Amount (KES).
- Payment method.
- Date/time.
- Transaction or receipt reference.
- Status.
- A way to open a receipt/details view.
Rules:
- Support search and filtering only where useful on mobile.
- Mask phone numbers by default. Do not expose full phone numbers in public views.
- Do not expose private payment metadata or internal provider payloads.
- Use stable backend IDs as list keys.
- Sort using a clearly defined ordering, normally newest first.
- Provide clear empty, loading, and error states.
- Make the distinction between a manually recorded contribution and a provider-confirmed payment visible to authorised users.
4.3 Make a contribution
The intended user journey is:
1. User opens an active event.
2. User taps the contribution action.
3. User enters their name (if required by the product), Kenyan phone number, and amount.
4. App validates the form.
5. App requests a payment initiation from the backend.
6. Backend initiates the configured M-Pesa payment flow.
7. User completes the payment through the official provider-controlled prompt/experience.
8. Backend receives and verifies the provider result.
9. App retrieves or receives the authoritative transaction status.
10. App displays a receipt/details view only when the status is confirmed.
Validation guidance:
- Normalise Kenyan phone numbers consistently (for example, convert supported 07... / 01... formats to 254... after validation).
- Reject malformed phone numbers rather than silently replacing them with a default number.
- Validate amount as a finite positive number and enforce server-side minimum/maximum limits.
- Use KES consistently in labels and formatting.
- Disable repeated submission while a request is in progress.
- Provide a safe retry path for timeouts and network failures.
- Do not assume a timeout means payment failure; the provider may still complete the transaction. Query the backend before retrying.
- Do not ask for, capture, transmit, or store the user's M-Pesa PIN.
4.4 Payment status model
Use explicit states, aligned with the actual backend/provider contract. A useful conceptual model is:
- initiated — request accepted by the backend.
- pending — awaiting provider/customer completion.
- processing — provider/backend is still resolving the result.
- success — verified by the backend using trusted provider confirmation.
- failed — provider/backend confirms failure.
- cancelled — cancellation is confirmed.
- reversed or refunded — a previously successful payment has been reversed/refunded, where supported.
Do not assume every provider uses these exact strings. Map provider states into a documented internal model.

Critical: the mobile client must never mark a payment successful merely because a request returned HTTP 200, a timer finished, a user tapped a button, or a locally generated reference exists. The backend must verify the provider result, including webhook authenticity and transaction details.
4.5 Admin/event management
The reference includes:
- Create a new event.
- Record a manual cash/direct-transfer contribution.
- Open or close an event.
- Generate a WhatsApp contribution summary.
- Export a contribution ledger.
Mobile requirements:
- Admin actions must be available only to authenticated and authorised users.
- Confirm consequential actions such as closing an event.
- Validate event title, recipient details, target, and deadline.
- Prevent accidental replacement of an existing event or deletion of its ledger.
- Manual records must be labelled as manual and include the acting admin, timestamp, method, and any required audit metadata.
- Do not let an admin manually label an unverified online payment as provider-verified.
- Record admin actions in an auditable backend history if the backend supports it.
- Do not expose admin controls merely by hiding a tab; enforce permissions on the server.
4.6 WhatsApp summary and ledger export
WhatsApp summary:
- Generate the summary from current authoritative event and ledger data.
- Include only information the user is authorised to share.
- Avoid exposing full phone numbers or other private data.
- Use the native share sheet or a supported deep link; handle the case where WhatsApp is not installed.
- Make it clear when the content is a snapshot and may become outdated.
Ledger export:
- Export only records the current user is authorised to access.
- Use a proper CSV escaping implementation; do not concatenate unescaped user input into CSV.
- Include a clear export timestamp and currency.
- Use the project's supported native file/share approach.
- Handle storage/share cancellation and failures gracefully.
4.7 Receipts
A receipt should clearly show:
- ChamaPay branding.
- Event/group context.
- Amount and currency.
- Contributor display name, where permitted.
- Payment method.
- Confirmed status.
- Date/time and timezone.
- A genuine transaction/receipt reference.
- Any other fields required by the confirmed product/backend contract.
A receipt is not proof of payment until the backend has confirmed the transaction. Do not fabricate transaction codes or receipt identifiers.
5. Four-phase delivery plan
Work in these phases in order. Each phase has a scope, expected outputs, and a completion gate. Do not jump to payment integration while the app structure and data model are still unclear.
Phase 1 — Repository audit, requirements, and technical foundation
Goal: Understand the current React Native project and establish a safe implementation plan without breaking existing work.
Tasks
1. Inspect the complete repository structure.
2. Read package.json and identify:
   - Expo or bare React Native.
   - React Native version.
   - TypeScript or JavaScript.
   - Navigation library.
   - State-management approach.
   - Existing UI/component library.
   - API client and environment configuration.
   - Testing and linting tools.
3. Identify existing screens, reusable components, hooks, services, models, assets, and design tokens.
4. Trace the current app's startup flow and navigation.
5. Identify what is already implemented, partially implemented, missing, or broken.
6. Compare existing functionality against Section 4 without assuming the web reference is already implemented.
7. Identify backend availability and inspect existing API contracts. Do not invent endpoints.
8. Record technical risks, missing credentials/configuration, and product questions.
9. Propose a file-by-file implementation plan that fits the current repository.
Expected outputs
- A concise repository audit.
- A feature gap checklist.
- A proposed screen/navigation map.
- A proposed component and service structure that follows existing conventions.
- A list of unresolved backend/product questions.
- A phased task list with dependencies.
Completion gate
Do not begin broad UI rewrites until the project stack, existing architecture, current implementation, and proposed changes are understood. If the repository already has a suitable structure, preserve it.
Phase 2 — Native UI system and core screens
Goal: Recreate the reference's product experience as a polished React Native interface.
Tasks
1. Establish or refine central theme tokens for colours, typography, spacing, radii, borders, and elevation.
2. Build or refine reusable components, as justified by the existing project:
   - Screen/container layout.
   - Header and navigation elements.
   - Primary, secondary, and destructive buttons.
   - Text inputs and form fields.
   - Summary/statistic cards.
   - Progress indicator.
   - Status badges.
   - Contribution list item.
   - Empty/loading/error states.
   - Confirmation dialog or bottom sheet.
   - Receipt view.
3. Implement the event/fundraiser dashboard.
4. Implement the contribution form and its validation states.
5. Implement contribution list, details, and receipt presentation.
6. Implement admin/event management screens only where the existing app scope and permissions support them.
7. Adapt WhatsApp sharing and ledger export to native capabilities where the project supports them.
8. Ensure keyboard handling, safe areas, Android back navigation, scrolling, and touch targets work correctly.
9. Add realistic local preview fixtures only for development. Keep fixtures separate from production services and visibly distinguish demo data in development builds.
10. Test on at least one Android emulator/device and, if the project targets iOS, an iOS simulator/device when available.
UI acceptance checklist
- [ ] The app clearly looks and feels like ChamaPay.
- [ ] Dark slate/navy surfaces and emerald/teal accents are consistent.
- [ ] Text and amounts are legible on small screens.
- [ ] The dashboard hierarchy matches the reference's intent.
- [ ] The contribution journey is understandable without web-style navigation.
- [ ] Lists are performant and use stable keys.
- [ ] Forms show validation errors beside the relevant fields.
- [ ] Loading, empty, error, pending, success, and failure states are designed.
- [ ] No web-only HTML, DOM, CSS, or browser API remains in native screen code.
- [ ] Screen-reader labels and adequate touch targets are present.
Completion gate
Core screens must render and navigate correctly with development fixtures. No payment is to be represented as a real successful transaction at this phase.
Phase 3 — Domain logic, backend integration, and M-Pesa
Goal: Connect the native UI to trusted data and implement a secure payment lifecycle.
Tasks
1. Define or align TypeScript domain models with the actual backend contract:
   - Event/fundraiser.
   - Contribution.
   - User/member and role, if present in the existing product.
   - Payment initiation/result.
   - Receipt.
   - Audit record, if supported.
2. Create or refine a dedicated API/service layer. Screens should not contain raw fetch/HTTP logic.
3. Add runtime validation for API responses where appropriate.
4. Implement authentication and permission handling according to the existing backend.
5. Connect event loading, contribution history, event creation, event status changes, and manual entries.
6. Implement the payment initiation/status flow through the backend.
7. Ensure provider secrets remain on the server.
8. Verify webhook handling is implemented server-side:
   - Verify provider authenticity/signature according to the provider's current documentation.
   - Validate amount, currency, reference, event, and transaction identity.
   - Make webhook processing idempotent.
   - Prevent duplicate contribution records.
   - Do not trust client-submitted payment status.
9. Implement transaction status refresh/polling or push updates according to the backend design. Stop polling appropriately and handle app background/foreground transitions.
10. Implement reliable retry behaviour. A client timeout must not create a second charge automatically.
11. Connect receipt details to the backend-confirmed transaction.
12. Add safe handling for expired sessions, permission errors, server errors, and offline mode.
Payment-provider rule
The supplied web reference contains a Paystack integration sketch, but that sketch is not proof that the current backend is configured correctly or that its assumptions match the provider's current API. Before implementation:
- Confirm which provider and payment product the project actually uses.
- Check the provider's current official documentation and the backend's existing implementation.
- Confirm supported currency, amount units, phone format, provider identifiers, response fields, callback/webhook verification, and settlement behaviour.
- Keep all secret-key operations on the backend.
- Do not copy the reference's sample endpoint or payload blindly.
- Do not place a fake PIN-entry form in ChamaPay. The customer completes the official provider-controlled prompt.
Completion gate
A payment can be shown as successful only after a verified backend status confirms it. Test success, failure, cancellation, delayed confirmation, duplicate webhook, timeout, app restart, and retry scenarios in the provider's approved test environment before any live rollout.
Phase 4 — Quality, security, accessibility, and release readiness
Goal: Make the app dependable under real usage conditions and prepare it for controlled release.
Tasks
1. Add or complete unit tests for domain calculations and validation.
2. Add component/screen tests for critical user journeys where the project supports them.
3. Add integration tests for API and payment-state handling where a test backend/provider environment exists.
4. Run linting, type checks, and the project's test/build commands.
5. Test edge cases:
   - Empty event.
   - No contributions.
   - Goal of zero or missing goal.
   - Goal exceeded.
   - Closed event.
   - Invalid phone number.
   - Invalid or out-of-range amount.
   - Slow network and offline mode.
   - Repeated taps/submissions.
   - Duplicate transaction notifications.
   - Pending payment after leaving and reopening the app.
   - Failed or reversed payment.
   - Expired authentication.
   - Large contribution history.
6. Review privacy and security:
   - No secrets in the app bundle or repository.
   - No PIN collection.
   - No unnecessary personal/payment data in logs.
   - No public exposure of private phone numbers.
   - Server-side authorization for admin actions.
   - Secure transport and appropriate token handling.
   - Safe deep-link and external-share handling.
7. Review accessibility and usability on small screens.
8. Check performance, unnecessary re-renders, list virtualization, and image/assets size.
9. Verify app configuration, icons, splash screen, app name, permissions, and environment separation.
10. Document build, test, environment, and release procedures.
11. Prepare a release checklist and known-issues list.
Completion gate
Do not call the app production-ready merely because it builds. The critical journeys must pass, payment status must be trustworthy, sensitive information must be protected, and all known release blockers must be documented.
6. Suggested architecture (adapt to the repository)
This is a conceptual structure, not an instruction to reorganise the project blindly. Follow existing conventions if they are already sound.
src/
  app/                  # App entry, providers, root navigation
  navigation/            # Navigators, route types, linking
  screens/
    dashboard/
    event-details/
    contribute/
    contributions/
    receipt/
    admin/
  components/
    common/
    forms/
    dashboard/
    contributions/
  features/
    events/
    payments/
    contributions/
    authentication/
  services/
    api/
    payment/
    sharing/
    export/
  hooks/
  domain/
    models/
    validation/
    calculations/
  theme/
    colors.ts
    spacing.ts
    typography.ts
    index.ts
  utils/
  assets/
Architecture rules
- Keep screens focused on composition and user interaction.
- Put calculations such as totals and progress in pure domain functions.
- Put phone and amount validation in reusable validation functions.
- Put API calls in services/repositories, not directly in screen components.
- Keep payment-provider-specific details behind a service boundary.
- Use typed navigation routes if TypeScript and the navigation library support them.
- Use the state-management tool already present. Do not add a new library without a concrete need.
- Avoid a global state store for data that can remain local to a screen or feature.
- Keep development fixtures/mocks out of production code paths.
- Do not create abstraction layers that add complexity without a real use case.
7. Domain and calculation rules
Use integer minor units or another backend-agreed representation for money calculations where possible. Do not rely on floating-point arithmetic for financial totals.

At minimum, centralise and test these rules:
- confirmedTotal: sum only eligible, confirmed contribution amounts.
- contributorCount: count according to a documented rule (for example, unique contributors versus number of transactions). Do not confuse the two.
- averageContribution: confirmed total divided by the documented count; return zero/empty safely when the denominator is zero.
- highestContribution: maximum eligible contribution; return zero/empty when there are no eligible records.
- goalProgress: confirmed total divided by target, safely handling missing/zero target.
- displayProgress: clamp the visual percentage to the range 0–100 without altering the actual collected amount.
Document whether refunds/reversals reduce the collected total and how multiple contributions from one person are counted. The backend should be authoritative for financial aggregates where possible.
8. API and data-handling standards
- Use the backend's actual endpoint paths and schemas. Do not infer them from UI labels.
- Use a shared API client for base URL, headers, timeout policy, and common error handling.
- Keep environment-specific configuration separate for development, staging, and production.
- Never embed secret credentials in the mobile app.
- Treat all API responses as untrusted until validated.
- Handle pagination for growing contribution lists.
- Use server timestamps for financial events; display them in the user's intended timezone.
- Make write operations idempotent where possible.
- Do not log full phone numbers, authentication tokens, PINs, or sensitive provider responses.
- Avoid storing unnecessary personal or financial data locally.
- If offline caching exists, label stale information and never present an unconfirmed offline payment as complete.
9. Coding standards
- Prefer TypeScript if the project already uses it. Do not convert the whole project solely for stylistic preference.
- Use clear names that describe domain meaning.
- Keep components small enough to understand and test.
- Extract repeated UI only when the repetition is real.
- Avoid any; if unavoidable at an integration boundary, contain it and validate the value.
- Avoid deeply nested conditional rendering; use small components or explicit state mapping.
- Clean up subscriptions, listeners, and timers.
- Avoid unnecessary effects for values that can be derived during render.
- Do not suppress TypeScript, lint, or runtime errors just to make a build pass.
- Do not leave dead code, temporary debug logs, fake success paths, or placeholder buttons presented as completed features.
- Use comments to explain non-obvious decisions, not to narrate every line.
- Preserve existing formatting and naming conventions unless they are demonstrably harmful.
10. Testing expectations
For every meaningful change, select relevant tests from the following list.
Area	Minimum verification
Formatting/calculations	Unit tests for totals, progress, rounding, empty lists, and reversals
Phone/amount validation	Valid and invalid Kenyan formats, boundaries, empty values
Dashboard	Loading, populated, empty, closed, and error states
Contribution form	Validation, disabled submit, repeated taps, server errors
Payment lifecycle	Pending, confirmed, failed, cancelled, delayed, duplicate, timeout
Receipts	Only confirmed transactions show a confirmed receipt
Admin	Unauthorised user blocked; authorised action validated and recorded
Sharing/export	Correct content, privacy filtering, cancellation and failure handling
Navigation	Back behaviour, modal dismissal, deep-link handling if supported
Build	Project's configured lint, type-check, test, and native build commands


When reporting tests, distinguish:
- Passed: command/test actually ran and passed.
- Failed: command/test ran and failed.
- Not run: not executed, unavailable, or blocked by missing configuration.
11. Required agent workflow for every task
Before editing:
1. Restate the task in one or two sentences.
2. Inspect the relevant files and existing patterns.
3. Identify dependencies, API contracts, and affected user journeys.
4. State assumptions and ask only for information that blocks safe implementation.
5. Present a short plan for non-trivial changes.
While editing:
1. Make the smallest coherent change.
2. Reuse existing components and conventions.
3. Keep the app runnable after each logical step.
4. Do not modify unrelated files.
5. Add or update tests for changed behaviour.
6. Do not fabricate data or payment results.
After editing, report:
## Completed
- What was implemented.

## Files changed
- File path — reason for change.

## Behaviour
- What the user can now do.
- Any states or edge cases handled.

## Verification
- Commands/tests actually run and their results.

## Remaining work / risks
- Anything incomplete, assumed, blocked, or requiring credentials/backend support.
For a large task, work phase by phase and stop at the phase completion gate for review. Do not attempt to implement all four phases in one uncontrolled rewrite.
12. Definition of done
A task is complete only when all applicable conditions are true:
- [ ] It satisfies the requested behaviour.
- [ ] It follows the existing project architecture.
- [ ] It uses native React Native components and APIs.
- [ ] It follows the ChamaPay visual system.
- [ ] It handles loading, empty, error, and relevant transaction states.
- [ ] It validates user input and handles API failures.
- [ ] It does not expose secrets or sensitive information.
- [ ] It does not falsely claim that a payment succeeded.
- [ ] It includes appropriate tests or clearly explains why tests could not be run.
- [ ] It introduces no known unrelated regression.
- [ ] The agent reports changed files, verification, and remaining risks.
13. First instruction to the coding agent
Do not start coding immediately.

Begin with Phase 1 — Repository audit, requirements, and technical foundation.

Inspect the current React Native repository and compare it with this guideline and the supplied ChamaPay React web reference. Return:
1. The actual stack and project structure you discovered.
2. Which reference capabilities already exist in the mobile app.
3. Which capabilities are missing or incomplete.
4. The current navigation and architecture.
5. Any backend/payment integration already present.
6. Risks or inconsistencies that should be addressed before implementation.
7. A prioritised, file-by-file plan for Phase 2.
Do not rewrite the project, add dependencies, change the framework, or implement payment processing during this first audit. Wait for approval of the plan before making broad changes.
Make commits after every small change so I shall have every descriptive addition and couple of commits.