# Pool Table Score Tracker

A modern, full-featured mobile application for tracking pool/billiards scores with real-time gameplay, player rankings, match history, and detailed action logs.

## Features

### 🎮 Live Game Tracking
- **Game Setup**: Configure ball range (1-15) and add players with position management
- **Real-time Scoring**: Track points, race points, and player rotations
- **Interactive Ball Strip**: Visual ball sequence with target ball indicator
- **Player Scoreboards**: Individual cards showing points, race chips, and total scores
- **Scoring Actions**: POINT, RACE, NO POINT, and UNDO functionality
- **End Game Summary**: Winner announcement and final standings

### 📊 Rankings & Statistics
- **Leaderboard**: Sortable by wins, win rate, or total points
- **Player Stats**: Total wins, games played, win rate, and cumulative points
- **Medal System**: Gold, silver, and bronze badges for top 3 players

### 📜 Match History
- **Completed Matches**: Chronological list of all finished games
- **Match Details**: View players, scores, ball range, and completion date
- **Pull to Refresh**: Sync latest match data

### 📝 Referee Logs
- **Action Timeline**: Chronological record of every game action
- **Color-coded Events**: Visual distinction between POINT (green), RACE (amber), and NO POINT (gray)
- **Real-time Updates**: Live log updates during active matches

## Technology Stack

- **Framework**: Expo SDK 53 / React Native 0.79
- **Navigation**: Expo Router (file-based routing)
- **State Management**: React Context API
- **Database**: expo-sqlite (local SQLite storage)
- **Cloud Sync**: Supabase (via MCP plugin, ready for configuration)
- **Animations**: react-native-reanimated
- **Haptic Feedback**: expo-haptics
- **Icons**: @expo/vector-icons (Material Icons)

## Database Schema

### Tables

**matches**
- Stores match configuration and status
- Fields: id, start_ball, end_ball, created_at, completed_at, status

**players**
- Global player statistics
- Fields: id, name, total_wins, total_points, games_played

**match_players**
- Player-specific match data
- Fields: id, match_id, player_name, position, score, eliminated, final_rank

**game_actions**
- Action history for undo/replay
- Fields: id, match_id, action_type, player_name, ball_number, timestamp, previous_state

## Getting Started

### Prerequisites

- Node.js 18+
- Expo CLI
- iOS Simulator (Mac) or Android Emulator

### Installation

```bash
# Install dependencies
npm install

# Start development server
npx expo start

# Run on iOS
npx expo start --ios

# Run on Android
npx expo start --android

# Run on web
npx expo start --web
```

### Building for Production

```bash
# iOS build and submit
npx eas-cli@latest build --platform ios -s

# Android build and submit
npx eas-cli@latest build --platform android -s
```

## Project Structure

```
app/
├── (tabs)/                 # Tab navigation screens
│   ├── index.tsx          # Live tab (Setup + Gameplay)
│   ├── ranking.tsx        # Rankings & leaderboards
│   ├── logs.tsx           # Referee view / action logs
│   └── history.tsx        # Match history
├── _layout.tsx            # Root layout with providers
└── +not-found.tsx         # 404 screen

components/
├── pool/                  # Pool-specific components
│   ├── BallChip.tsx      # Circular ball display
│   ├── BallStrip.tsx     # Horizontal ball sequence
│   ├── ChipList.tsx      # Scrollable ball chips
│   ├── EndGameOverlay.tsx # Match completion modal
│   ├── GameSetup.tsx     # Match configuration screen
│   ├── PlayerCard.tsx    # Player scoreboard
│   ├── ScoreButton.tsx   # Action buttons
│   ├── ScoringPanel.tsx  # Bottom action panel
│   └── Stepper.tsx       # +/- numeric input
├── ThemedText.tsx        # Themed text component
└── ThemedView.tsx        # Themed view component

contexts/
├── DatabaseContext.tsx    # SQLite database initialization
├── GameContext.tsx        # Active match state management
├── HistoryContext.tsx     # Past matches & player stats
└── SupabaseSyncContext.tsx # Cloud sync (ready for config)

constants/
└── Colors.ts             # Theme colors (light/dark mode)
```

## Design System

### Colors

**Light Mode**
- Primary: Emerald (#10b981)
- Accent: Blue (#3b82f6)
- Success: Green (#22c55e)
- Warning: Amber (#f59e0b)
- Danger: Red (#ef4444)
- Background: White with Zinc/Gray neutrals

**Dark Mode**
- Primary: Emerald (#34d399)
- Accent: Light Blue (#60a5fa)
- Background: Near-black with gray neutrals

### Typography
- Bold, black typography for scores and ball numbers
- Sans-serif system fonts
- Font weights: 400 (regular), 600 (semibold), 700 (bold), 900 (black)

### Spacing & Layout
- 24px+ rounded corners for cards and containers
- Consistent 16px padding/margins
- 8-12px gaps between elements

## Game Flow

1. **Setup**: Configure ball range (start/end) and add players
2. **Start Game**: Initialize match with player rotation
3. **Gameplay**: 
   - Select ball from strip
   - Choose action (POINT, RACE, NO POINT)
   - System rotates to next player
   - Undo available for corrections
4. **Completion**: When all balls are potted
5. **End Game**: View standings, start new match, or review logs

## Scoring Rules

- **POINT**: Awards ball value to active player, advances to next ball, rotates turn
- **RACE**: Assigns ball to race chips (penalty/bonus), rotates turn
- **NO POINT**: Ends turn without scoring, rotates to next player
- **UNDO**: Reverts last action by restoring previous game state

## Haptic Feedback

- Light impact: Ball selection, player reorder
- Medium impact: Score actions (POINT, RACE, NO POINT)
- Success: Game start, match completion
- Warning: Duplicate player name, invalid action

## Future Enhancements

- Supabase authentication and cloud sync
- Multi-device match synchronization
- Tournament bracket management
- Photo capture for match records
- Social sharing (match results)
- Advanced statistics (avg points per game, streaks)
- Customizable rules for different pool variants

## Development

### Running Tests

```bash
# Type checking
npx tsc --noEmit

# Linting
npm run lint

# Check dependencies
npx expo install --check
```

### Database Management

The SQLite database is automatically created on first launch. To reset:

```bash
# Clear app data on device
# or
# Delete database file from device storage
```

## Contributing

This is a demonstration/template project. Feel free to fork and customize for your pool hall, league, or personal use.

## License

0BSD - Free to use, modify, and distribute.

## Acknowledgments

- Built with Expo and React Native
- Icons from Material Icons
- Color palette inspired by Tailwind CSS
- Database powered by expo-sqlite
