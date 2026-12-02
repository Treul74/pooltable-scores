# Google Play release checklist — Pool Tablescore

Everything the app itself needs is in the code. The items below are done by you,
in Supabase, EAS and the Google Play Console.

## 1. Before the first upload

- [ ] **Run the account-deletion SQL** in the Supabase SQL Editor (project `wauqqgmyipqyobpxbzle`):
      copy the `ACCOUNT DELETION` block at the end of `supabase/schema.sql` (the `delete_my_account` function) and run it.
      Then test: sign up a throwaway account → Profile → Delete account.
- [ ] **Publish the legal pages** (Privacy Policy, Terms, Delete Account) to the web:
      ```
      npx expo export --platform web
      npx eas-cli@latest deploy --prod
      ```
      Open the printed URL and check `/privacy`, `/terms` and `/delete-account` load without signing in.
      If the domain isn't `https://pooltable-scores.expo.app`, update `webBaseUrl` in `constants/legal.ts` and redeploy.
- [ ] **Build the release bundle**: `npx eas-cli@latest build --platform android --profile production` (produces an `.aab`).

## 2. Play Console → Store listing

- **App name**: Pool Tablescore
- **Short description** (≤ 80 chars): Score numerical-rotation pool matches, track history, rankings and tallies.
- **Full description**: describe scoring, match history, rankings and sync. Say tokens are a scorekeeping
  tally with no monetary value. Don't use words like "bet", "wager", "stake" or "win money".
- **Category**: Sports
- **Contact email**: stevensaviye@gmail.com
- **Privacy policy URL**: `https://pooltable-scores.expo.app/privacy` (or your deployed domain)
- Graphics: 512×512 icon, 1024×500 feature graphic, at least 2 phone screenshots.

## 3. Play Console → App content (Policy declarations)

| Declaration | Answer |
|---|---|
| Privacy policy | URL above |
| Ads | **No**, the app contains no ads |
| App access | **Some functionality is restricted** → provide a test login (email + password) for a reviewer account you create |
| Content rating (IARC questionnaire) | Category: Utility/Productivity or Sports. No violence, sexual content, or user-to-user communication. **Gambling: No** — no real or simulated gambling, tokens are score tallies |
| Target audience | 13+ (or 18+). Not designed for children |
| News app | No |
| Government app | No |
| Financial features | None |
| Health | None |
| Data safety | See section 4 |
| Account deletion | **Yes, users can create accounts.** Deletion URL: `https://pooltable-scores.expo.app/delete-account` |

## 4. Data safety form

Overall: **collects data: Yes** · **shares data: No** (Supabase and Expo are service providers, which doesn't count as sharing) ·
**encrypted in transit: Yes** · **users can request deletion: Yes**.

| Data type | Collected | Optional? | Purpose |
|---|---|---|---|
| Personal info → Email address | Yes | Required | Account management, App functionality |
| Personal info → Name | Yes | Required (display name) | App functionality, Account management |
| Personal info → Phone number | Yes | Optional | App functionality |
| Personal info → User IDs | Yes | Required | Account management |
| Photos and videos → Photos | Yes | Optional (profile photo) | App functionality |
| App activity → Other user-generated content (match data, player names) | Yes | Required for sync | App functionality |
| Location, contacts, messages, financial info, health, audio, files, calendar, web history, device IDs for ads | **No** | — | — |

None of this data is processed ephemerally only; it's stored. None of it is used for advertising, marketing or analytics.

## 5. Permissions (already configured)

- The app only requests **Internet**, **Vibrate** and **Camera** (for "Take photo").
- Photo selection uses the Android system photo picker, so the app declares **no** media or storage permission,
  which means no Photo & Video Permissions declaration form is needed.
- Microphone, storage and overlay permissions are explicitly blocked in `app.config.js`.

## 6. Testing track requirement (new personal developer accounts)

Google requires new **personal** developer accounts to run a **closed test with at least 12 testers for 14 days in a row**
before you can apply for production access. Plan for this before your launch date.
