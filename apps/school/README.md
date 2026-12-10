# School App

The same Expo Router application builds for web, Android and iOS. Screens use React Native, React Native Web, TypeScript, safe-area handling, and TanStack Query. Larger layouts use a navigation sidebar and aligned record lists. Compact layouts use a horizontally scrollable navigation bar and record cards.

The Core authenticates local accounts and supplies school memberships. A `SCHOOL_ADMIN` can create a school, edit its details, and manage its students, classrooms, memberships and invitations. Pending or inactive schools remain manageable. A teacher or guardian context opens a translated availability screen with logout. Users with several roles can choose their context. Every school management route checks the requested school ID against the authenticated user's administrator memberships.

## Develop and verify

Install Node.js 22.13+ and run these commands from the root:

```sh
npm ci
docker compose up --build -d school-core school-web
npm run school:start
npm run build --workspace @minha-escolinha/school
npm run typecheck
npm run test:frontend
```

Open the Compose web app on port 3000 for same-origin API access and web Google/Facebook sign-in. The provider and invitation callback origins are configured on School Core. Start the Vite admin through its own proxy on port 3001.

## School self-service registration

Use `/cadastrar-escola` on the School App origin as the landing page destination. The applicant creates an account or signs in, then selects a Brazilian state and an IBGE municipality. Core derives the timezone. A user with exactly one school-role membership goes straight to that experience when opening the School App.

## Run Expo Go through Docker

From the repository root, set `EXPO_LAN_HOST` to the computer's LAN IPv4 address and connect the phone to the same network. In PowerShell:

```powershell
$env:EXPO_LAN_HOST = '192.168.1.168' # Replace with your computer's LAN IP
docker compose --profile expo up -d --build --wait school-expo
docker compose logs --tail=40 school-expo
```

Scan the QR code or open `exp://192.168.1.168:8081` using the LAN IP specified above. Use an Expo Go build compatible with SDK 58. Metro serves the native app on port 8081. The School Web gateway serves the API on port 3000. If the phone cannot connect, check that the Windows firewall allows both ports on the private network. Stop only Metro with `docker compose stop school-expo`.

### Sign in for Expo Go on iPhone

On a physical iPhone, use the same Expo account in Expo Go and in Expo CLI. When running Metro through Docker, sign in from an interactive terminal after starting the service:

```powershell
docker compose exec school-expo /workspace/node_modules/.bin/expo login --no-browser
docker compose exec school-expo /workspace/node_modules/.bin/expo whoami
```

The Docker volume `school-expo-home` keeps the session across container rebuilds. Removing that volume signs the container out.

## Run Expo without Docker

Set the public `EXPO_PUBLIC_API_URL` to the reachable school gateway origin for a native development build. Use `http://10.0.2.2:3000` for the standard Android emulator, `http://localhost:3000` for the iOS simulator, and a reachable LAN address for a physical device. Build the installed dev client with `npx expo run:android` or `npx expo run:ios` from this directory. iOS simulator builds require macOS and Xcode. Use an HTTPS gateway for a deployed native build. Set the variable before building because Expo embeds it in the bundle.

```sh
npm exec --workspace @minha-escolinha/school -- expo export --platform android --platform ios
npx playwright install chromium
npm run test:frontend:web
```

Build both web apps before the browser suite. The Chromium tests serve both real production bundles and intercept API responses to exercise authorization and form behavior. Native exports compile JavaScript for each target. Validate signing, permissions, and device behavior with development builds on Android and iOS.

Portuguese is the default UI language. Use the language control for English. Tokens are kept in memory, so a reload or expired session requires sign-in. Google and Facebook use the Core browser OAuth flow. Native apps support local authentication. Invitations are shared manually. Collection sorting, searching, and pagination run client-side.

Student creation optionally assigns an active classroom. The student list shows age and current classroom and offers assignment or transfer. Open a classroom roster to add an existing student or create one already assigned. Birth dates use the browser date input on web and the native date picker on Android and iOS. The Core stores the current assignment. Enrollment history and guardian–student links are future workflows.

Review `npm audit` and run the native device suites before releasing a new SDK build.
