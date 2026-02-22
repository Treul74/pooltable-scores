# Pool Score Tracker - Project Structure

```
pool-tablescore/
│
├── 📱 app/
│   ├── (tabs)/                        # Tab Navigation
│   │   ├── _layout.tsx               # ✅ Tab bar with 4 tabs
│   │   ├── index.tsx                 # ✅ Live tab (Setup + Gameplay)
│   │   ├── ranking.tsx               # ✅ Rankings & leaderboards
│   │   ├── logs.tsx                  # ✅ Referee view / action logs
│   │   └── history.tsx               # ✅ Match history
│   │
│   ├── _layout.tsx                   # ✅ Root with context providers
│   └── +not-found.tsx                # 404 screen
│
├── 🎨 components/
│   ├── pool/                         # Pool-Specific Components
│   │   ├── BallChip.tsx             # ✅ Circular ball display
│   │   ├── BallStrip.tsx            # ✅ Horizontal ball sequence
│   │   ├── ChipList.tsx             # ✅ Scrollable ball chips
│   │   ├── EndGameOverlay.tsx       # ✅ Match completion modal
│   │   ├── GameSetup.tsx            # ✅ Setup screen
│   │   ├── PlayerCard.tsx           # ✅ Tri-section scoreboard
│   │   ├── ScoreButton.tsx          # ✅ Action buttons
│   │   ├── ScoringPanel.tsx         # ✅ Bottom panel
│   │   └── Stepper.tsx              # ✅ +/- input
│   │
│   ├── ThemedText.tsx               # Themed text component
│   └── ThemedView.tsx               # Themed view component
│
├── 🗄️ contexts/
│   ├── DatabaseContext.tsx          # ✅ SQLite initialization
│   ├── GameContext.tsx              # ✅ Active match state
│   ├── HistoryContext.tsx           # ✅ Rankings & history
│   └── SupabaseSyncContext.tsx      # ✅ Cloud sync (ready)
│
├── 🎨 constants/
│   └── Colors.ts                    # ✅ Light/dark theme colors
│
├── 🔧 hooks/
│   ├── useColorScheme.ts            # Color scheme detection
│   └── useThemeColor.ts             # Theme color hook
│
├── 📚 Documentation/
│   ├── README.md                    # ✅ Technical docs
│   ├── USER_GUIDE.md                # ✅ User manual
│   ├── IMPLEMENTATION.md            # ✅ Implementation summary
│   └── COMPLETION.md                # ✅ Completion report
│
└── 📦 Configuration/
    ├── package.json                 # Dependencies
    ├── tsconfig.json                # TypeScript config
    ├── app.json                     # Expo config
    └── eas.json                     # EAS Build config
```

## Database Schema

```
┌─────────────────────────────────────────────┐
│                  MATCHES                     │
├─────────────────────────────────────────────┤
│ id, start_ball, end_ball, created_at,       │
│ completed_at, status                         │
└────────────┬────────────────────────────────┘
             │
             ├──────────────┐
             │              │
             ▼              ▼
┌────────────────────┐  ┌────────────────────┐
│   MATCH_PLAYERS    │  │   GAME_ACTIONS     │
├────────────────────┤  ├────────────────────┤
│ id, match_id       │  │ id, match_id       │
│ player_name        │  │ action_type        │
│ position, score    │  │ player_name        │
│ eliminated         │  │ ball_number        │
│ final_rank         │  │ timestamp          │
└────────────────────┘  │ previous_state     │
                        └────────────────────┘

┌─────────────────────────────────────────────┐
│                  PLAYERS                     │
│              (Global Stats)                  │
├─────────────────────────────────────────────┤
│ id, name, total_wins, total_points,         │
│ games_played                                 │
└─────────────────────────────────────────────┘
```

## Component Hierarchy

```
RootLayout (Context Providers)
  └── DatabaseProvider
      └── GameProvider
          └── HistoryProvider
              └── SupabaseSyncProvider
                  └── ThemeProvider
                      └── Navigation
                          └── TabLayout
                              ├── Live Tab
                              │   ├── GameSetup
                              │   │   ├── Stepper (x2)
                              │   │   └── Player List
                              │   └── Gameplay
                              │       ├── BallStrip
                              │       │   └── BallChip (many)
                              │       ├── PlayerCard (many)
                              │       │   └── BallChip (many)
                              │       ├── ScoringPanel
                              │       │   └── ScoreButton (x4)
                              │       └── EndGameOverlay
                              │
                              ├── Ranking Tab
                              │   └── Player Cards (leaderboard)
                              │
                              ├── Logs Tab
                              │   └── Action Timeline
                              │
                              └── History Tab
                                  └── Match Cards
```

## Data Flow

```
User Action
    ↓
Component (UI Layer)
    ↓
Context Method (Business Logic)
    ↓
SQLite Write (Persistence)
    ↓
State Update (Re-render)
    ↓
Background Sync (Supabase - when configured)
```

## Key Features Map

```
┌─────────────────────────────────────────────────┐
│              LIVE TAB                            │
├─────────────────────────────────────────────────┤
│ Setup Phase:                                     │
│  • Ball range selector (1-15)                   │
│  • Player entry & lineup                        │
│  • Position reordering                          │
│  • Start button                                 │
│                                                  │
│ Gameplay Phase:                                 │
│  • Ball strip (target + remaining)              │
│  • Player scoreboards (tri-section)             │
│  • Scoring panel (POINT/RACE/NO POINT/UNDO)    │
│  • Turn rotation                                │
│  • End game overlay                             │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│            RANKING TAB                           │
├─────────────────────────────────────────────────┤
│  • Sortable leaderboard                         │
│  • Medal system (🥇🥈🥉)                        │
│  • Stats: Wins, Win Rate, Points, Games        │
│  • Pull-to-refresh                              │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│              LOGS TAB                            │
├─────────────────────────────────────────────────┤
│  • Chronological timeline                       │
│  • Color-coded actions:                         │
│    - 🟢 POINT (green)                           │
│    - 🟡 RACE (amber)                            │
│    - ⚪ NO POINT (gray)                         │
│  • Real-time updates                            │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│            HISTORY TAB                           │
├─────────────────────────────────────────────────┤
│  • Completed matches list                       │
│  • Match details & scores                       │
│  • Date/time stamps                             │
│  • Pull-to-refresh                              │
└─────────────────────────────────────────────────┘
```

## Technology Stack

```
┌────────────────────────────────────────────┐
│          FRAMEWORK                          │
│  Expo SDK 53 + React Native 0.79           │
└────────────────────────────────────────────┘
              ↓
┌────────────────────────────────────────────┐
│         NAVIGATION                          │
│  Expo Router (file-based)                  │
└────────────────────────────────────────────┘
              ↓
┌────────────────────────────────────────────┐
│      STATE MANAGEMENT                       │
│  React Context API                          │
└────────────────────────────────────────────┘
              ↓
┌────────────────────────────────────────────┐
│        PERSISTENCE                          │
│  expo-sqlite (local SQLite)                │
└────────────────────────────────────────────┘
              ↓
┌────────────────────────────────────────────┐
│         CLOUD SYNC                          │
│  Supabase (via MCP - ready)                │
└────────────────────────────────────────────┘
```

## Design System

```
┌──────────────────────────────────────────────┐
│            COLOR PALETTE                      │
├──────────────────────────────────────────────┤
│ Primary:   Emerald #10b981 / #34d399        │
│ Accent:    Blue    #3b82f6 / #60a5fa        │
│ Success:   Green   #22c55e / #4ade80        │
│ Warning:   Amber   #f59e0b / #fbbf24        │
│ Danger:    Red     #ef4444 / #f87171        │
│ Neutral:   Zinc/Gray shades                 │
└──────────────────────────────────────────────┘

┌──────────────────────────────────────────────┐
│          TYPOGRAPHY                           │
├──────────────────────────────────────────────┤
│ Scores:     900 (Black)                      │
│ Titles:     700-900 (Bold-Black)             │
│ Body:       400-600 (Regular-Semibold)       │
│ Labels:     600 (Semibold, uppercase)        │
└──────────────────────────────────────────────┘

┌──────────────────────────────────────────────┐
│           SPACING                             │
├──────────────────────────────────────────────┤
│ Rounded Corners: 16-32px                     │
│ Padding:         16-24px                     │
│ Gaps:            8-16px                      │
│ Touch Targets:   44x44 minimum               │
└──────────────────────────────────────────────┘
```

---

**Status**: ✅ All systems operational and ready for deployment!
