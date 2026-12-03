# CLAUDE.md

Guidance for AI coding assistants working in this repository.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) first: folder structure, data flow and conventions.

## Rules

- Run `npm run check` (type check, lint, tests) after changes. It must pass.
- Game and history rules live in `engine/` and need a test in `engine/__tests__/`. Screens call them; don't re-implement them.
- Keep the dependency direction `app → components → contexts → engine / lib / storage`.
- No secrets in code. The app only uses the Supabase publishable key, via `EXPO_PUBLIC_*` env vars.
- Use `SafeScreen` / `SafeModal` for safe areas, `useAnimatedValue` from `@/hooks` (not React Native's: it doesn't exist on web), and no `LayoutAnimation`.
- Use `showMessage` / `confirmAction` from `@/lib/dialogs` instead of `Alert.alert` (a no-op on web).
- Keep `supabase.auth.onAuthStateChange` callbacks synchronous: no `await` or Supabase calls inside (defer with `setTimeout`). Otherwise sign-in can hang.
- Don't set state from props in `useEffect`: derive with `useMemo` or reset with a `key`.
- Install packages with `npx expo install` so versions match the Expo SDK.
- Expo docs: https://docs.expo.dev/llms.txt
