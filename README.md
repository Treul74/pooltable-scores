# Pool Tablescore

Scorekeeping app for numerical-rotation pool: live scoring, logs you can correct,
rankings, match history and token balances. Works offline and syncs to the cloud.

Android, iOS and web (the web build hosts the legal pages for Google Play).

## Getting started

Requirements: Node.js 20+, and the Expo Go / development build app or an emulator.

```
npm install
cp .env.example .env.local     # then fill in your Supabase URL and publishable key
npm start
```

`.env.local` needs:

```
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
```

To set up a new Supabase project, run `supabase/schema.sql` in its SQL editor.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the Expo dev server |
| `npm run check` | Type check, lint and tests. Run before every commit |
| `npm test` | Unit tests (game engine and history rules) |
| `npm run lint` / `npm run typecheck` | Each check on its own |

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): folder structure, data flow, conventions. **Start here.**
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md): how the app and the scoring rules work
- [docs/PLAY_STORE.md](docs/PLAY_STORE.md): Google Play release checklist

## Releasing

```
npx eas-cli build --platform android --profile preview      # test APK
npx eas-cli build --platform android --profile production   # Play Store bundle (.aab)
npx expo export --platform web && npx eas-cli deploy --prod # legal pages
```

Builds read Supabase settings from EAS environment variables, not `.env` files.

Developed by Stephen Saviye, Zambezi, Zambia.
