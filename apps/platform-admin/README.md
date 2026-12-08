# Platform Admin

Internal responsive web workspace for platform staff. Vite builds React and TypeScript. The application uses HTML tables, keyboard-accessible dialogs, hash navigation, and TanStack Query. School Core supplies every management record and authorizes operations. The dashboard shows current schools, pending and active schools, accounts, and service health.

- Manage platform user accounts.
- Provision schools with an administrator's email and name, edit school details, confirm activation, deactivate, ban, and lift a ban.
- Manage each school's students, classrooms, memberships, and invitations. Administrators can assign existing accounts directly.
- Show temporary owner credentials only in the provisioning result. Share them privately. Invitations return a shareable link.

## Develop and verify

From the repository root, use Node.js 22.13+ and Docker Desktop in Linux-container mode.

```sh
npm ci
docker compose up -d school-core platform-admin
npm run admin:dev
npm run build --workspace @minha-escolinha/platform-admin
npm run typecheck
npm run test:frontend
```

Vite proxies `/api` to the Compose admin gateway on port 3001. The production bundle uses a same-origin gateway. There are no frontend environment variables or secrets for Platform Admin. Set the server bootstrap environment variables as described in the root README when initializing Core.

Build the school web app too, install Chromium with `npx playwright install chromium`, then run `npm run test:frontend:web` from the root. On a clean Linux machine use `npx playwright install --with-deps chromium` for system packages.

Bearer tokens are stored in memory. Reloading the application or reaching token expiry requires another sign-in. Filtering, sorting, and pagination are client-side because the Core collections are unpaged. Billing, Digital Agenda, and Communication provide health checks. Their management workflows require backend contracts.
