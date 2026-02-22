# Pool Score Tracker - User Guide

## Quick Start

### 1. Starting a New Match

1. Open the app (defaults to **Live** tab)
2. Configure your game:
   - **Ball Range**: Use +/- buttons to set Start Ball (1-14) and End Ball (2-15)
   - **Players**: Type player name and press Enter or tap the + icon
   - **Reorder**: Use up/down arrows to change player order
3. Tap **Start Game** (requires at least 2 players)

### 2. Playing the Game

#### Ball Selection
- The **Target Ball** (current ball in sequence) appears on the left
- Remaining balls scroll horizontally - tap any ball to select it
- Selected ball gets a green border

#### Scoring Actions
- **POINT**: Awards ball value to active player, moves to next ball
- **RACE**: Assigns ball to race chips (penalty/bonus points)
- **NO POINT**: Ends turn without scoring
- **UNDO**: Reverts the last action

#### Player Rotation
- Active player has a **green border** around their card
- After each action (except selecting a ball), turn rotates to next player
- Eliminated players are skipped automatically

#### Player Cards
Each card shows:
- **Position badge** (#1, #2, etc.)
- **Player name**
- **Point chips** (left): Balls potted for points
- **Total score** (center): Sum of point chips
- **Race chips** (right): Balls used for race

### 3. Match Completion

When all balls are potted:
1. **End Game Overlay** appears automatically
2. View **Final Standings** (sorted by score)
3. **Winner** is announced with trophy icon
4. Options:
   - **New Match**: Return to setup screen
   - **View Logs**: Jump to Logs tab to see action history

## Tab Navigation

### 🎮 Live
- Game setup and active gameplay
- Real-time scoring and turn tracking
- Only one active match at a time

### 🏆 Ranking
- Player leaderboard sorted by:
  - **Wins**: Total matches won
  - **Win Rate**: Win percentage
  - **Points**: Cumulative points across all games
- Top 3 players get medal badges (🥇🥈🥉)
- Pull down to refresh

### 📜 History
- List of completed matches
- Shows: Winner, date/time, ball range, final scores
- Pull down to refresh
- Tap match to view details (future feature)

### 📝 Logs
- Real-time action log for active match
- Shows:
  - **Player name** who took action
  - **Action type** (POINT, RACE, NO POINT, UNDO)
  - **Ball number** (if applicable)
  - **Timestamp**
- Color-coded:
  - 🟢 POINT: Green
  - 🟡 RACE: Amber
  - ⚪ NO POINT: Gray

## Tips & Tricks

### Game Setup
- **Duplicate Prevention**: Can't add the same player name twice
- **Minimum Players**: Need at least 2 players to start
- **Ball Range**: Start ball must be less than end ball
- **Player Order**: Set order before starting (determines who goes first)

### During Gameplay
- **Undo Mistakes**: Use UNDO button to revert last action
- **Ball Selection**: You can select any remaining ball, not just the target
- **Turn Indicator**: Active player's card has bright green border
- **Score Tracking**: Watch the large center number on each player's card

### Strategy
- **Point Chips**: Left side shows which balls each player potted
- **Race Chips**: Right side shows balls used for penalties/bonuses
- **Total Score**: Center number is the sum of all point chips

## Haptic Feedback Guide

Feel these vibrations:
- **Light tap**: Selecting balls, reordering players
- **Medium tap**: Scoring actions (POINT, RACE, NO POINT, UNDO)
- **Success**: Starting game, completing match
- **Warning**: Trying to add duplicate player

## Common Scenarios

### Scenario 1: Regular 8-Ball (1-15 balls)
1. Set Start Ball: 1, End Ball: 15
2. Add 2+ players
3. Start game
4. Use POINT for successful pots
5. Use NO POINT for missed shots

### Scenario 2: Short Game (1-9 balls)
1. Set Start Ball: 1, End Ball: 9
2. Add players
3. Same scoring rules as above

### Scenario 3: Custom Range
1. Set any start/end (e.g., 5-12)
2. Useful for practice games or custom rules

## Troubleshooting

### Can't Start Game
- ✅ Check: Have you added at least 2 players?
- ✅ Check: Is start ball less than end ball?

### Wrong Player Turn
- Use UNDO to revert last action
- Player rotation is automatic after each action

### Lost Progress
- ✅ Your active game is saved automatically
- ✅ Close and reopen the app - it will resume
- ✅ Match history is persistent in database

### Can't See All Balls
- Scroll horizontally on the ball strip
- Selected ball has green border

## Keyboard Shortcuts (iOS/Android)

### Player Entry
- **Enter/Return**: Add player to list
- **Backspace**: Clear text (when empty, doesn't remove players)

## Data & Privacy

### Local Storage
- All data stored on your device using SQLite
- No data sent to cloud by default
- Clearing app data erases all history

### Future Cloud Sync
- When Supabase is configured, matches will sync
- You'll be able to access history across devices

## Game Rules Support

This app supports various pool/billiards scoring systems:

### Traditional Points
- Use POINT for each ball potted
- Ball value = points awarded

### Race Format
- Use RACE chips for penalty/bonus tracking
- Flexible for different rule variants

### Elimination
- Mark players as eliminated (future feature)
- They're automatically skipped in rotation

## Best Practices

1. **Set Player Order First**: Easier than reordering later
2. **Use Undo Sparingly**: Only for genuine mistakes
3. **Check Active Player**: Always verify green border before scoring
4. **Review Logs**: Use Logs tab to verify scoring accuracy
5. **Complete Matches**: Finish games to build ranking history

## Support

For issues or questions:
1. Check this guide first
2. Review the README.md in project folder
3. Check terminal output for errors
4. Ensure all dependencies are installed: `npx expo install --check`

## Credits

Built with:
- Expo & React Native
- expo-sqlite for local storage
- expo-haptics for tactile feedback
- Material Icons for UI
- React Context API for state management

Enjoy tracking your pool games! 🎱
