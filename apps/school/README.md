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

Set the public `EXPO_PUBLIC_API_URL` to the reachable school gateway origin for a native development build. Use `http://10.0.2.2:3000` for the standard Android emulator, `http://localhost:3000` for the iOS simulator, and a reachable LAN address for a physical device. Build the installed dev client with `npx expo run:android` or `npx expo run:ios` from this directory. iOS simulator builds require macOS and Xcode. Use an HTTPS gateway for a deployed native build. Set the variable before building because Expo embeds it in the bundle.

```sh
npm exec --workspace @minha-escolinha/school -- expo export --platform android --platform ios
npx playwright install chromium
npm run test:frontend:web
```

Build both web apps before the browser suite. The Chromium tests serve both real production bundles and intercept API responses to exercise authorization and form behavior. Native exports compile JavaScript for each target. Validate signing, permissions, and device behavior with development builds on Android and iOS.

Portuguese is the default UI language. Use the language control for English. Tokens are kept in memory, so a reload or expired session requires sign-in. Google and Facebook use the Core browser OAuth flow. Native apps support local authentication. Invitations are shared manually. Core provides no enrollment, guardian–student links, or classroom assignment API. Collection sorting, searching, and pagination run client-side.

`npm audit` reports unresolved advisories in the Expo SDK 54 dependency tree. Review the SDK upgrade and run the native device suites before releasing this version.
