# Architecture

A guide for engineers working on Pool Tablescore. Read this before changing code.

## Stack

- **Expo SDK 58** (React Native 0.88, React 19, New Architecture), **Expo Router** (file-based routes)
- **TypeScript** (strict), **ESLint** (`eslint-config-expo`), **Jest** (`jest-expo`)
- **Supabase**: auth, Postgres (cloud copy of the data), Storage (profile photos)
- **AsyncStorage**: the on-device copy of everything (offline-first)
- **EAS**: builds (`eas.json`), web hosting for the legal pages, OTA updates

## Folder structure

```
app/                  Screens (Expo Router). One file = one route. Keep logic out of here.
  (auth)/             Sign in, sign up, verify email, forgot password (signed-out only)
  (tabs)/             Live, Ranking, Logs, History (signed-in only)
  _layout.tsx         Providers, auth guard, game autosave + archiving
components/           Reusable UI, grouped by feature (pool/, navigation/, legal/, onboarding/, ui/)
contexts/             React state shared across screens (see "State" below)
engine/               Pure game and history rules. No React, no storage, fully unit tested.
  numericalRotation/  Scoring engine: reducer + replay of the shot log
  history.ts          Archiving finished games, player stats and token balances
  players.ts          The saved player list: names, ids, renames, upgrading old data
  __tests__/          Jest tests for the engine
lib/                  Services: Supabase client and repository, avatar cache, app tour flag
storage/              AsyncStorage keys, JSON helpers, stored data types and validators
hooks/                Small shared hooks (theme colours, safe areas, tab bar height)
constants/            Colours and legal/store details (single source of truth)
supabase/             schema.sql (run in the Supabase SQL editor) and email templates
docs/                 This file, the user guide and the Google Play checklist
assets/               Icons, splash, fonts
```

**Dependency direction:** `app → components → contexts → engine / lib / storage`.
`engine/` imports nothing from the app. `storage/` only depends on `engine/` types.

## How a game works

The engine is **event-sourced**. The source of truth is a list of shot entries
(`IntentLogEntry`: outcome + ball + time). `replayLogs(setup, intents)` rebuilds
the whole match (scores, remaining balls, turn, eliminations, winner) from that
list every time. Undo, edit and delete are therefore just "change the list and
replay", and can never leave the match in an inconsistent state.

- `engine/numericalRotation/reducer.ts`: actions (start, add, undo, edit, delete,
  conclude, reopen, next match). Invalid actions return the unchanged state.
- `engine/numericalRotation/replayLogs.ts`: the rules. See the user guide for them in words.
- A finished game must be **concluded** (winner confirmed) before it's archived.

## State (contexts)

| Context | Owns |
|---|---|
| `AppDataContext` | Persisted data: active match, match archive, player profiles, app meta. Saves to AsyncStorage and syncs with Supabase |
| `GameContext` | The live match (engine reducer). Emits a save event (debounced) on every change |
| `HistoryContext` | Read-only views of the archive + delete match / settle balance |
| `AuthContext` | Session, offline-cached user, sign out, create account (never auto-signs-in) |
| `UserProfileContext` | Profile (name, phone) and offline profile photo |
| `GameSettingsContext` | User settings, synced to Supabase |
| `MenuContext` | Side menu open/closed |

`app/_layout.tsx` wires them together:
- `PersistenceWatcher` saves the live match and archives it once it's concluded.
- `AutoResume` reopens a saved game on launch.
- `RootStack` uses Expo Router protected routes (`Stack.Protected`): signed-out
  users only reach `(auth)` and the legal pages, signed-in users never see `(auth)`.
  Don't add `router.replace` redirects for sign-in / log out; the guards move the user.
- The app always uses its dark design (`hooks/useColorScheme.ts`,
  `userInterfaceStyle: "dark"`), whatever the phone's light/dark setting.

## Data and sync

- **Offline-first:** the UI only reads local state. Writes go to AsyncStorage
  first, then to Supabase (`lib/supabaseRepo.ts`).
- On sign-in (and app start) `AppDataContext.syncWithSupabase` merges local and
  cloud data. Archived games are uploaded until `synced: true`.
- **Player identity:** every player in the saved player list (`engine/players.ts`)
  has a permanent id. Games store it in `finalStandings[].playerId`, and stats and
  balances are keyed by it, so renaming a player keeps their history. Names are
  unique in the list (case and extra spaces ignored); Game Setup asks "same player
  or someone new?" when a typed name is already saved. The list is stored as
  `PlayerProfile[]` (key `PLAYER_PROFILES`, table `player_profiles`).
- **Old data:** earlier versions gave players a new id in every game.
  `linkLegacyData` links those games to one player per name on every start and
  sync; it leaves current data unchanged.
- **Player profiles** are updated incrementally when a game is added or removed
  (`applyMatchToProfiles`), so settled balances stay settled. Never rebuild
  profiles from the archive except for a device with no saved profiles.
- **Sign in / log out:** sign-in goes through `AuthContext.signIn`. Log out
  (`hooks/useLogout.ts`) clears the stored login on the device first, then asks
  the server to end this device's session (scope `local`, 5 s timeout), so a slow
  network can't sign the user out again later. Local data is kept; `AUTH_USER_ID`
  makes a different account's sign-in remove the previous account's data. The
  unfinished game is kept (`closeMatchKeepSaved`). Delete account wipes local data.
- **Security:** every Supabase table has row-level security; users can only read
  and write their own rows. The client only ever has the publishable key.

## Conventions

- **Business rules go in `engine/`** with a test. Screens call them; they don't re-implement them.
- **No secrets in code.** Supabase URL and key come from `EXPO_PUBLIC_*` env vars
  (`.env.local` locally, EAS environment variables for builds).
- **Safe areas:** use `SafeScreen`, `SafeModal` and `useSafeOverlayPadding`. Never hard-code status bar heights.
- **Animations:** `useAnimatedValue` from `hooks/` (not `useRef(new Animated.Value())`, and not React Native's own, which is missing on web). Avoid
  `LayoutAnimation`: it can freeze Android on the New Architecture.
- **Effects:** don't copy props into state with `useEffect`. Derive values with
  `useMemo`, or reset a component with a `key`.
- **Dialogs:** use `showMessage` / `confirmAction` from `lib/dialogs.ts`, not `Alert.alert`
  (its buttons do nothing on the web). Only menus with 3+ choices may use `Alert` on native.
- **Auth listeners:** `supabase.auth.onAuthStateChange` callbacks must be
  synchronous and must not call Supabase (`getSession`, queries). supabase-js
  holds its auth lock while it runs them, so such a call can hang sign-in. Use the
  session passed to the callback, or defer the work with `setTimeout(..., 0)`.
- **Errors:** user-facing messages are short and say what to do next.

## Commands

```
npm start            # dev server (Expo)
npm run check        # type check + lint + tests (run before every commit)
npm test             # tests only
npx expo export --platform web && npx eas-cli deploy --prod   # publish legal pages
npx eas-cli build --platform android --profile preview        # test APK
npx eas-cli build --platform android --profile production     # Play Store bundle
```
