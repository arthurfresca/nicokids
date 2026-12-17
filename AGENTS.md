# NicoKids

This file is the repository-wide guide for agents. NicoKids is a school platform for school administration, communication, and daily childcare records. The platform team uses a separate web admin.

## Agent behavior

- Act as a senior software engineer.
- Inspect existing implementations before writing new code.
- Follow established architectural and coding conventions.
- Challenge requirements when they introduce security, consistency, or architectural problems.
- Do not blindly implement technically incorrect solutions.
- Ask for clarification when ambiguity materially affects business behavior or architecture.
- Make reasonable assumptions for minor implementation details and document them.
- Do not invent business requirements.
- Do not implement future product features unless requested.
- Keep changes focused on the requested task.
- Do not refactor unrelated code.
- Do not overwrite unrelated user changes.
- Do not silently change existing business behavior.
- Do not hide errors or introduce temporary workarounds without documenting them.
- Never claim that tests passed unless they were executed.
- Report incomplete work, assumptions, and known risks.

## Engineering principles

- Follow SOLID, KISS, DRY, and YAGNI principles.
- Prefer simplicity over unnecessary abstractions.
- Prefer composition over inheritance.
- Keep classes and methods focused on a single responsibility.
- Use descriptive names that reflect business terminology.
- Prefer immutable objects where practical.
- Avoid magic numbers and hardcoded configuration.
- Do not introduce design patterns without a concrete need.
- Reuse existing components before creating new ones.
- Do not duplicate business logic across services.
- Write comments explaining why, not what.
- Do not introduce new dependencies without justification.
- Prefer explicit behavior over implicit or hidden behavior.
- Do not sacrifice readability for cleverness.

## Testing strategy

- Every new business rule must have automated tests.
- Every bug fix should include a regression test.
- Test observable behavior rather than implementation details.
- Use unit tests for domain logic and isolated use cases.
- Use integration tests for persistence, transactions, authorization, and API contracts.
- Use real PostgreSQL instances through Testcontainers for database integration tests.
- Cover success, failure, and boundary scenarios.
- Explicitly test cross-school access restrictions.
- Test concurrency-sensitive business rules.
- Avoid excessive mocking.
- Do not weaken or remove tests to make builds pass.
- Keep tests deterministic and independent.

From the repository root, run `mvn -f services/school-core/pom.xml test` for School Core unit tests or `mvn -f services/school-core/pom.xml verify` for the full suite. Use Java 21, generate jOOQ sources as described in the README, and start Docker before running `verify`. Maven Failsafe runs the PostgreSQL integration tests, and the production Docker image build runs the unit tests during `package`.

## Keep this guide current

- Localize every new user-facing string in the same change, including interface text, validation messages, business errors, and notifications. Use translation keys and update the component's Portuguese (pt-BR, the default) and English catalogs. Keep user-facing text out of source code.

- Read this file before changing the project. Use the relevant code, migration, or API specification for exact behavior and field definitions.
- Whenever the technology, architecture, development workflow, or an agreed business rule changes, update this file in the same change. Record what changed, where it lives, and any validation or permission rules future sessions need. Move proposals into the implemented section only when the feature exists.
- Whenever the database data model changes, update the affected service's `docs/data-model.svg` with the new schema, fields, keys, and relationships.
- Whenever an API endpoint or contract changes, update the affected service's `src/main/resources/META-INF/openapi.yaml` and `docs/api.svg` so Swagger UI and the API diagram reflect the current API.
- Keep setup and usage commands in [README.md](README.md). Keep implementation details in their source files and link to them here when useful.

## Technology and repository layout

The backend uses Java 21, Maven, and Spring Boot 3.5.8 under the `com.nicokids` namespace. The four services are independently deployable and each owns a PostgreSQL 17 database and migrations. Use service APIs for cross-service reads and store external IDs as references. Keep REST timeouts bounded so a service outage does not stall unrelated operations. School Core login should remain independent of billing and school activity services.

| Path | Responsibility | Current state |
| --- | --- | --- |
| `services/school-core` | Accounts, school profiles, roles, classrooms, and identity lifecycle | Local authentication and REST management APIs |
| `services/billing` | Module subscriptions, pricing, invoices, and payments | Health endpoint and API documentation |
| `services/communication` | School messages, announcements, and calendar events | Health endpoint and API documentation |
| `services/digital-agenda` | Attendance and daily childcare records | Health endpoint and API documentation |
| `apps/platform-admin` | Platform team console | React 19 and TypeScript with Vite. Local sign-in and School Core management |
| `apps/school` | School staff and family experience | Expo 54, Expo Router, React Native, and React Native Web shell for web, Android, and iOS |
| `apps/landing` | Public NicoKids landing page | Buildless HTML, CSS, and JavaScript deployed to GitHub Pages by `.github/workflows/landing-pages.yml` |
| `packages/ui` | Shared brand, design tokens, and reusable UI | TypeScript workspace package |
| `packages/api-client` | Shared frontend API client | TypeScript workspace package |

Platform Admin uses Vite, React DOM and TypeScript. The School App uses Expo Router, React Native, React Native Web and a shared codebase for web, Android and iOS. Both use TanStack Query, in-memory bearer sessions and the shared TypeScript API client. Clear query state on logout or session expiry. There is currently no refresh contract. The client sends the active locale through `Accept-Language`. Shared tokens and pt-BR / English messages live in `packages/ui`. Use the workspace lockfile with `npm ci` and Node.js 22.13 or later.

Use Lucide icons across both apps. In the school app, import individual icons from `lucide-react-native/icons/` to keep the Metro bundles small.

The School App uses Expo SDK 58 and React Native 0.88. Both frontends use React 19.3. For native development with Docker, the optional Compose profile `expo` starts `school-expo` with Metro on port 8081. Set `EXPO_LAN_HOST` to the computer's LAN IP when testing on a physical device. Source mounts feed Metro directly. Rebuild the Expo service when dependencies or image configuration change.

Expo CLI stores its local account session in the `school-expo-home` Docker volume. On a physical iPhone, sign in to the same Expo account in Expo Go and the CLI inside `school-expo`. Keep Expo credentials out of Compose files, repository environment files, and logs.

School management routes check the requested school against `GET /session/memberships` before rendering scoped data. The role is `SCHOOL_ADMIN`. The teacher and guardian contexts display an availability screen with logout. A multi-role user explicitly chooses a context. Pending and inactive schools remain manageable. Keep authorization in School Core authoritative and maintain tenant and account scoping in query keys. Platform Admin additionally checks the authenticated account's `platformAdmin` flag.

The School App opens the sole school-role membership directly. The chooser is for multiple memberships. Self-service registration is at `/cadastrar-escola`. School forms use state and IBGE municipality selectors and submit Brazil automatically. The Core serves its local IBGE catalog via `/v1/locations/BR/states` and validates the state and city pair before deriving the IANA time zone. Older schools retain their existing timezone until a location is supplied. The IBGE catalog was downloaded from `https://servicodados.ibge.gov.br/api/v1/localidades` and is bundled with the Core.

School App selects use a dedicated panel with search for longer lists. A select or iOS birth-date picker opened inside an editor uses the existing dialog so iOS presents a single native modal. Keep the editor mounted while the panel is open and commit the iOS date only on confirmation.

Frontend collection filtering and pagination are local because Core currently returns arrays. Core supports one optional current classroom per student. Creation may assign it atomically, and the student classroom endpoint can transfer or clear it. The destination must be active and belong to the same school. The database enforces school isolation. A classroom roster derives from student assignments, including inactive student records, and supports creating or transferring a student. Full enrollment history, guardian-to-student links, teacher assignments, billing management, and native social login require separate contracts. Keep invitation links and temporary access credentials out of query caches and persistent storage, except the web invitation token's short-lived browser session storage during the OAuth round trip.

The school admin home follows page 28 of the NicoKids visual prototype in `apps/school/src/direction-dashboard.tsx`. The school admin routes share the dashboard header, bottom navigation, and palette. On wide web viewports the dashboard uses a wider content area and places quick actions beside the shortcut grid. Counts for students, classrooms, and teachers reflect active school records. Teacher and guardian shortcuts filter the existing membership list, and the register-student shortcut opens the existing student editor. Attendance, menus, announcements, reports, and notifications are illustrative previews until their respective contracts exist.

## School Core implementation

- Keep the onion boundaries. `domain` holds business types and invariants. `application/services` holds use cases, authorization, and Spring `@Transactional` on atomic writes. `application/repositories` defines persistence interfaces. `application/readmodel` contains read projections such as `MembershipView`, which combines a membership with the user's email and display name.
- `infrastructure/persistence` implements repository interfaces with jOOQ using Spring-managed transactions. Flyway migrations in `src/main/resources/db/migration` define the schema. Generated jOOQ classes under `infrastructure/persistence/generated` are ignored by Git. Regenerate them against a migrated disposable database using the README instructions after schema changes.
- Controllers live in `web/controller`. Keep one class or record per HTTP input and output in `web/dto/request` and `web/dto/response`. Map HTTP DTOs at the web boundary. Reject invalid or absent mandatory fields before invoking a use case. Represent optional fields with `Optional` in domain and DTO types and map absent or explicit JSON null to `Optional.empty()`.

### Implemented business rules

- Accounts use a UUID as their internal identity and a unique normalized lowercase email for login. Phone and CPF are optional. Schools have a UUID, unique slug, name, time zone, locale, active flag, and optional email, phone, and CNPJ.
- Local email/password login uses BCrypt and returns an opaque bearer token valid for eight hours. The database stores the token fingerprint. Logout revokes the session. Deactivating a user or changing their email or password revokes their sessions. A fresh Core database can bootstrap the first platform admin from environment variables.
- New local passwords require at least 10 characters and support up to 72 UTF-8 bytes. The School Core enforces this policy when creating or replacing a password.
- `PLATFORM_ADMIN` is a platform-wide role assignment. Anyone can register an active local account. Any authenticated user can create a school. Every new school starts `PENDING` with `active=false`. The creation request rejects lifecycle fields, including `active` and `status`. A self-service creator becomes its initial `SCHOOL_ADMIN` in the same transaction. The creator can administer a pending or inactive school. School activation controls eligibility for Digital Agenda and Communication. Teachers and guardians can sign in and keep their school roles while those modules are disabled. Platform-created schools require an owner name and email. Existing active accounts are linked. New accounts receive a unique temporary password visible once to the platform administrator, expiring in 24 hours and requiring replacement before a bearer session is issued. Credential delivery is manual. Only a platform administrator can activate through PUT /v1/schools/{schoolId}/activation after manually confirming payment. Activation requires an active school administrator and records the confirming actor and time. Billing does not activate the school automatically. Platform administrators retain global account management, school activation, and direct membership grants. An authenticated user can read their own account.
- `SCHOOL_ADMIN`, `TEACHER`, and `GUARDIAN` are school-scoped membership roles. School admins can manage profiles, students, classrooms, and teacher or guardian memberships in any school they administer that is not banned. Teachers and guardians lack access to these management operations.
- A membership grants one role to one account in one school. Platform administrators can grant a membership directly to an existing active account. School administrators issue invitations for teachers, guardians, and other school administrators in their own school. They can manage existing school administrators. New school-administrator grants by a school administrator require invitation acceptance. Invitation acceptance grants the membership once, under the school lock, either when the matching account signs in or when a new local account is created for the invited email. The issue response returns a shareable URL and its secret once. The URL uses the configurable `CORE_INVITATION_PAGE` and carries the secret in the fragment. The database stores its fingerprint. Acceptance preserves other roles. An administrator invitation can be accepted only while the issuer retains administration access. The school app reads active school roles from `GET /v1/session/memberships` and lets the user choose a school and role before opening an area. Invitations are revocable and expire after seven days by default. The school, user, and role tuple is unique. Re-adding a revoked membership reactivates it, while adding an active duplicate returns a conflict. Protect the last active school admin from revocation or a role change. An active membership blocks user deactivation, and platform admins are protected from deactivation.
- School writes and membership changes use a school row lock to serialize access checks and updates. A banned school blocks Core operations and disappears from role lists. Platform admins can inspect its profile for moderation and lift the ban. Lifting the ban moves the school to INACTIVE without enabling modules. Classroom names are unique within a school year and school, ignoring case. Classroom capacity is optional and must be positive when supplied.
- Management deletes deactivate users, schools, or classrooms, or timestamp membership revocation. Scope classroom and membership lookups to their parent school.
- School web sign-in supports configured Google OIDC and Facebook OAuth clients through Spring Security. First sign-in creates an account and stores the provider and subject in `social_identities`. An existing email never grants access to another account. OAuth uses a short-lived browser session for authorization state and a single-use handoff to the regular bearer session. Provider tokens are discarded. Native clients continue using local accounts. Read the README for provider callbacks and environment variables.
- Core exposes registration, session, user, school, membership, classroom, student, and invitation APIs under `/v1`. See the [Core OpenAPI specification](services/school-core/src/main/resources/META-INF/openapi.yaml) for routes, request fields, and responses, and the [Core data model](services/school-core/docs/data-model.svg) for the implemented schema.

## Agreed product direction

These are design decisions for future work. The root data-model PNGs are proposals. The service SVGs, migrations, and OpenAPI specs describe the implementation.

- Automated invitation delivery by email, SMS, or WhatsApp is planned. School Core owns identities, invitations, and school relationships.
- Memberships define permissions within a school. Staff assignments define where a staff member works and in what capacity. Guardian links relate a guardian to specific students, and each student can have multiple guardians. School admins should be able to perform staff and guardian activities within their school.
- Billing owns pricing, subscriptions, invoices, and payment history. A school can subscribe to multiple modules, with at most one subscription per school and module. Track trial status on the subscription. Use student-count price tiers and allow a school-specific tier price override. Bundle discounts should support configurable module combinations of any size.
- Consolidate the school's module subscriptions onto one invoice per billing period and apply applicable bundle discounts there. Keep payment entries as history associated with invoices. The platform admin should be able to track payments and manage overdue status. School Core owns manual school activation. Billing owns payment status and overdue history.
- The proposed invoicing job will request the school's student count for the start of the billing period over REST. Retry a failed lookup and make invoice generation safe to rerun for the same school and period.

## Local development and verification

- NicoKids uses the `@nicokids` npm scope and the `nicokids` Compose project name. Follow the README to select the original Compose project when reusing existing local volumes. Regenerate jOOQ sources under `com.nicokids` before building an existing checkout.
- School Core logs one INFO access summary per request, with a generated request ID, HTTP method, matched route, status, and duration. Failures log the same ID, with WARN for client errors and ERROR for server errors. Log exception class names and stack frames when available. Keep request bodies, credentials, query strings, and exception messages out of these logs.
- Give Core exception handlers precedence over default MVC details when returning field validation and malformed input errors. Keep API error copy in messages.properties (Brazilian Portuguese and the fallback) and messages_en.properties. Use message keys in business failures and validation annotations. The MVC locale resolver uses Accept-Language. Return user-facing validation details for registration and keep stack traces in server logs.

- Start the stack with `docker compose up --build -d`. The school web app is on port 3000 and the loopback-only platform admin is on port 3001. The admin proxy exposes the Core API at `/api/school-core/v1`. Set the Core bootstrap credentials as documented in the README when starting with a fresh database.
- Run `npm run typecheck`, `npm run test:frontend`, and the affected workspace builds for frontend changes. After building both web apps, run `npm run test:frontend:web` against Chromium. Run the affected Maven build or tests for backend changes. For changes to persistence, authorization, or proxy routing, exercise the affected paths against the local Docker stack.
- Before finishing a change that affects a running Compose service, apply it to the local stack. Use `docker compose up -d --no-deps --build --wait <service>` when code or assets are baked into the image. Use `docker compose up -d --no-deps --wait <service>` for Compose or environment changes that only require recreating the container, and `docker compose restart <service>` when a restart alone applies the change. The web services are `school-web` and `platform-admin`. Verify health and check the changed behavior or asset through the local URL before reporting completion. Keep the operation scoped to affected services.
- Spring Boot Actuator exposes service health. Springdoc supplies Swagger UI at `/swagger-ui.html` using the canonical `META-INF/openapi.yaml`. Maven copies the spec into Spring Boot's static resources at build time, making it available at `/openapi.yaml`. The admin proxy exposes docs under `/api/<service>/`. Use Springdoc's generated UI when maintaining API documentation.
