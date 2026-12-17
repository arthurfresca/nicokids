# NicoKids

A school platform with independent services for School Core, Billing, Communication, and Digital Agenda.

| Path | Purpose |
| --- | --- |
| `services/school-core` | Schools, login, invitations, and memberships |
| `services/billing` | Module subscriptions, pricing, invoices, and payments |
| `services/communication` | Messages, announcements and the school calendar |
| `services/digital-agenda` | Attendance and daily childcare records |
| `apps/school` | Expo app for school staff and families on web, Android and iOS |
| `apps/platform-admin` | React web panel for the platform team |
| `packages/ui` | Shared brand and design tokens |
| `packages/api-client` | Shared TypeScript API client |

Platform Admin and the School App both use the School Core API. Platform staff manage schools, activation, users and school access. School administrators manage their own schools, students, classrooms, memberships and invitations. Teacher and guardian roles land on a translated availability screen. The admin web app and School Core CRUD proxy are exposed on loopback for local development.

- [Platform Admin development guide](apps/platform-admin/README.md)
- [School App development guide](apps/school/README.md)

Install frontend dependencies with `npm ci` using Node.js 22.13 or later. Run `npm run typecheck` and `npm run test:frontend` from the repository root. The Chromium integration tests run with `npm run test:frontend:web` after both apps have been built and Playwright Chromium installed.

## Run the web stack

### Public landing page

The Portuguese marketing site lives in `apps/landing` and runs as plain HTML, CSS, and JavaScript. From the repository root, run `npx --yes http-server apps/landing -a 127.0.0.1 -p 3010` to preview it at <http://localhost:3010>.

Set the official contact address in `apps/landing/site-config.js` to enable the email draft link. In its default configuration the form prepares and copies a draft locally. The demo uses fictional data.

In the GitHub repository, open **Settings → Pages** and choose **GitHub Actions** as the publishing source. The **Publish NicoKids landing page** workflow runs after changes to the landing page or its workflow reach `main`. It can also be run manually from the Actions tab on `main`. The workflow publishes only `apps/landing` and reports the deployed URL.

### Local services

Start Docker Desktop in Linux container mode. From the repository root:

```powershell
docker compose up --build -d
docker compose ps
```

The default Compose project is `nicokids`. To reuse an existing stack and its persistent volumes after the rename, run `docker compose ls --all` to find the project's previous name and set `COMPOSE_PROJECT_NAME` to that name in your local `.env` before starting the stack.

Open the school app at <http://localhost:3000> and the platform admin at <http://localhost:3001>. Each service has its own PostgreSQL container and persistent volume. The web containers proxy each health URL to its corresponding service. Local database passwords have development defaults. Compose accepts `CORE_DB_PASSWORD`, `COMMUNICATION_DB_PASSWORD`, `AGENDA_DB_PASSWORD` and `BILLING_DB_PASSWORD` overrides when initializing fresh volumes.

## Platform admin and School Core API

Set `CORE_BOOTSTRAP_EMAIL` and `CORE_BOOTSTRAP_PASSWORD` in your PowerShell session or local `.env` before starting Compose. Use a unique password of at least 10 characters and at most 72 UTF-8 bytes. On a fresh database School Core creates the first platform admin once. You can remove the bootstrap variables after that account is created. Start only School Core, its database, and the React admin with `docker compose up --build -d school-core platform-admin`. Open <http://localhost:3001> to sign in.

The admin proxy exposes the same REST API used by the React app at `http://localhost:3001/api/school-core/v1`. Sign in with `POST /session` and a JSON body containing `email` and `password`. Send the returned token as `Authorization: Bearer <token>`. Use `GET /session` to inspect the signed-in account and `DELETE /session` to revoke the token.

| Resource | Collection route | Per-record route |
| --- | --- | --- |
| Users | `GET/POST /users` | `GET/PUT/DELETE /users/{id}` |
| Schools | `GET/POST /schools` | `GET/PUT/DELETE /schools/{schoolId}` |
| Memberships | `GET/POST /schools/{schoolId}/memberships` | `GET/PUT/DELETE /schools/{schoolId}/memberships/{id}` |
| Classrooms | `GET/POST /schools/{schoolId}/classrooms` | `GET/PUT/DELETE /schools/{schoolId}/classrooms/{id}` |
| Students | `GET/POST /schools/{schoolId}/students` | `GET/PUT/DELETE /schools/{schoolId}/students/{id}` |
| Student classroom |  | `PUT /schools/{schoolId}/students/{id}/classroom` |
| Invitations | `GET/POST /schools/{schoolId}/invitations` | `DELETE /schools/{schoolId}/invitations/{id}` |

- Register a local account with `POST /registration`, then sign in and call `POST /schools` or use **Cadastrar nova escola** in the school app. New schools start `PENDING` with `active: false`. The self-service creator receives the initial `SCHOOL_ADMIN` membership and can see the pending school. After confirming payment, a platform admin can activate it from the school list or via `PUT /schools/{schoolId}/activation`. The Core records who confirmed the payment and when. Platform-created schools require an owner email and name. Share the new account password privately when it is shown. It expires in 24 hours and the owner must replace it before sign-in. Existing owners keep their existing account. Platform administrators keep global management and can assign the `SCHOOL_ADMIN` role.
- School admins manage profiles, students, classrooms, invitations, and memberships in their own schools, including pending and inactive schools. A ban blocks school operations. Platform admins can ban or lift a ban with `PUT /schools/{schoolId}/ban`. Lifting a ban leaves the school inactive. Only platform admins can change a school's active state. School admins can invite and manage other school admins within their school. Teacher and guardian accounts do not have management access.
- Platform administrators may grant a membership directly to an existing active account. School administrators issue invitations for teachers, guardians, and other school administrators. Share the returned `link` privately. The school web app lets the recipient sign in or create a local account, then accept the invitation and choose one of their existing school roles. For another device, set `CORE_INVITATION_PAGE` to the school web app URL ending in `/invite` that the recipient can reach. The local default uses `http://localhost:3000/invite`. Membership updates accept `role` and `active`. Deletions deactivate or revoke records. An active membership prevents user deactivation, and a school's last administrator cannot be removed until a replacement is assigned.
- Invitations support manual sharing. The school web app can also accept an invitation after Google or Facebook sign-in.

### School Core architecture

- `domain` contains the school and account models.
- `application` owns use cases, authorization rules, and repository interfaces. Service methods use Spring’s `@Transactional` where their work must commit or roll back together.
- `web` adapts HTTP requests, validation, and authentication to those use cases.
- `infrastructure` wires Spring and implements persistence with jOOQ. jOOQ uses the Spring-managed database connection for each transaction.

Flyway migrations own the PostgreSQL schema. The generated jOOQ table classes are ignored by Git. Before building School Core from a fresh checkout or after a schema change, apply the migrations to a disposable PostgreSQL database, set `JOOQ_JDBC_URL`, `JOOQ_JDBC_USER`, and `JOOQ_JDBC_PASSWORD` for that database, and regenerate the table classes from the repository root:

```powershell
mvn -f services/school-core/pom.xml -Pjooq-codegen jooq-codegen:generate
```

After upgrading an existing checkout to NicoKids, regenerate the jOOQ sources and include `clean` in the first Maven build of each service to clear compiled classes from the previous namespace.

## Run the native app

With Node.js 22.13+ installed and the Compose stack running:

```powershell
npm ci
$env:EXPO_PUBLIC_API_URL = 'http://10.0.2.2:3000'
npm run school:start
```

The address above is for the default Android emulator. For a physical device on the same network, use your computer's LAN IP and allow port 3000 through the local firewall. Press `a` to launch an installed Android development build. To create one locally, install the Expo Android prerequisites and run `npx expo run:android` from `apps/school`. On a Mac with Xcode, use `npx expo run:ios` and set the API URL to `http://localhost:3000` for the iOS simulator. The Compose-served school web build uses same-origin API requests. The admin can also run with `npm run admin:dev` while the Compose admin proxy is running on port 3001.

## Check service isolation

After all four health endpoints report `UP`:

```powershell
docker compose stop digital-agenda digital-agenda-db
Invoke-RestMethod http://localhost:3000/api/communication/health
Invoke-RestMethod http://localhost:3000/api/school-core/health
curl.exe -i http://localhost:3000/api/digital-agenda/health
docker compose start digital-agenda-db digital-agenda
```

Communication and School Core should still return `UP`. The Digital Agenda health request should return an upstream error while its containers are stopped.

Each service owns its database and migrations. Add Flyway migrations to that service's `src/main/resources/db/migration` directory as domain tables are introduced. Communication and Digital Agenda can use School Core's REST API for permission checks as those operations are implemented. Keep request timeouts bounded and treat unavailable authorization checks as temporary failures.



## Google and Facebook sign-in

Local email/password registration and sign-in remain available. When social sign-in is enabled, the school web app shows the configured providers. The first successful sign-in creates an account. An email matching an existing account requires the original sign-in method.

Set the following values in the environment used by Compose. Keep client secrets outside Git.

- `CORE_SOCIAL_ENABLED=true`
- `CORE_SOCIAL_PUBLIC_ORIGIN` set to the school web app origin, without an application path. The local default is `http://localhost:3000`.
- `CORE_SOCIAL_GOOGLE_CLIENT_ID` and `CORE_SOCIAL_GOOGLE_CLIENT_SECRET` for Google.
- `CORE_SOCIAL_FACEBOOK_CLIENT_ID` and `CORE_SOCIAL_FACEBOOK_CLIENT_SECRET` for Facebook.
- `CORE_SOCIAL_SECURE_COOKIE=true` when the public origin uses HTTPS.

Enable either or both providers. Register the exact callback in each provider console. Append `/api/school-core/login/oauth2/code/google` or `/api/school-core/login/oauth2/code/facebook` to the public origin. Use an HTTPS origin accepted by Meta for Facebook. Google is configured for OpenID Connect and must supply a verified email on initial registration. Facebook must share the account email. The browser uses a short-lived session during the OAuth exchange, so deployments with several Core replicas need session affinity or shared servlet sessions for those routes.

The Expo app on Android and iOS currently supports the local email/password flow. The social buttons run in the school web app.

## Service documentation

With the relevant Compose services and `platform-admin` running, open Swagger UI on the local admin proxy. From a service directly, the UI is available at `/swagger-ui.html` and its YAML at `/openapi.yaml`. Springdoc supplies the Swagger UI and reads the canonical YAML. During `process-resources`, Maven copies that YAML into the static resources served by Spring Boot. Edit the spec under `src/main/resources/META-INF/`.

| Service | Swagger UI | OpenAPI source | API diagram | Current PostgreSQL model |
| --- | --- | --- | --- | --- |
| School Core | [Swagger UI](http://localhost:3001/api/school-core/swagger-ui.html) | [YAML](services/school-core/src/main/resources/META-INF/openapi.yaml) | [API](services/school-core/docs/api.svg) | [Schema](services/school-core/docs/data-model.svg) |
| Communication | [Swagger UI](http://localhost:3001/api/communication/swagger-ui.html) | [YAML](services/communication/src/main/resources/META-INF/openapi.yaml) | [API](services/communication/docs/api.svg) | [Schema](services/communication/docs/data-model.svg) |
| Digital Agenda | [Swagger UI](http://localhost:3001/api/digital-agenda/swagger-ui.html) | [YAML](services/digital-agenda/src/main/resources/META-INF/openapi.yaml) | [API](services/digital-agenda/docs/api.svg) | [Schema](services/digital-agenda/docs/data-model.svg) |
| Billing | [Swagger UI](http://localhost:3001/api/billing/swagger-ui.html) | [YAML](services/billing/src/main/resources/META-INF/openapi.yaml) | [API](services/billing/docs/api.svg) | [Schema](services/billing/docs/data-model.svg) |

To try a protected School Core route, execute `POST /v1/session` in Swagger UI and paste its returned token into **Authorize**. Use local credentials and sample data when testing operations that modify records.

The SVGs describe the implemented API and database schema. Billing, Communication, and Digital Agenda currently expose health checks and have no application tables. The PNGs below are design proposals.

## Data model proposals

- [School Core](data-model-school-core.png) owns schools, manual activation, identities, invitations, and school relationships.
- [Billing](data-model-billing.png) owns module access plans, pricing rules, invoices, payments, and overdue history.
- [Communication](data-model-communication.png) owns messages, announcements, and school events.
- [Digital Agenda](data-model-digital-agenda.png) owns attendance and daily routine records.

Billing will request the student count for the start of each billing period over REST. Billing stores School Core IDs as references. The proposed invoice job should retry when that lookup is unavailable. School Core can serve login and invitations independently of Billing. The business tables, REST integration, and invoice job are design proposals for feature implementation.
