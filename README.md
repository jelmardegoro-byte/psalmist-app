# Praise & Worship

Quasar app for the worship team. Google sign-in is handled by Firebase Authentication, with Cloud Firestore sync and local browser backup for songs and set lists.

## Configure Google sign-in

1. Create a Firebase project and add a Web app.
2. In Firebase Console, open **Authentication → Sign-in method** and enable **Google**.
3. Under **Authentication → Settings → Authorized domains**, add `localhost` for local development and the deployed app's domain when you publish it.
4. In the Google OAuth web client settings, add `https://psalmist-app.vercel.app/__/auth/handler` under **Authorized redirect URIs**.
5. Copy the Firebase web app configuration into a new `.env` file at the project root. Use `.env.example` as the list of required variable names.
6. Restart the Quasar dev server after changing `.env`.

Google sign-in uses the Firebase client SDK. The Firebase web app config is public client configuration; never put a service account key in this app.

## Install the dependencies

```bash
pnpm install
# or: yarn/npm/bun install
```

### Start the app in development mode (HMR, error reporting, etc.)

```bash
quasar dev
```

### Format & Lint the files

```bash
pnpm run lint
# or: yarn/npm/bun run lint
```

...or just check formatting & linting:

```bash
pnpm run lint:check
# or: yarn/npm/bun run lint:check
```

### Build the app for production

```bash
quasar build
```

### Customize the configuration

See [Configuring quasar.config.js](https://v2.quasar.dev/quasar-cli-vite/quasar-config-file).
