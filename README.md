# Chessalytic

Chessalytic is a free chess analysis and training platform. Review your games, understand mistakes, practice tactics and openings, challenge a computer opponent, or play a friend online — all in one browser-based workspace.

## Features

### Game analysis
- Import PGN games or FEN positions.
- Explore Stockfish engine lines, move classifications, accuracy estimates, evaluation graphs and critical moments.
- Review opening, middlegame and endgame performance.
- Export annotated PGN files and printable reports.

### Play
- Play against computer opponents of different approximate strengths, or against another player on the same device.
- Choose Bullet, Blitz, Rapid, Classical or untimed games.
- Resume unfinished games and review completed games in your library.
- Create private online rooms and invite a friend using a room code or link. Server-validated chess moves, synchronized clocks, draw offers, resignation and reconnecting are supported. Online games use a server connection and continue while a player is away.

### Accounts and ratings
- Optional pseudonymous accounts with username/password sign-in and a private generated recovery key, without email addresses. Existing key-only accounts can add a password while retaining their ratings.
- Separate Bullet, Blitz, Rapid and Classical Elo ratings beginning at 1000, with server-tracked game counts and results. Ratings update in ranked matchmaking; private, local and computer games are unrated. Ranked matchmaking pairs signed-in players by time control and rating.

- Permanent public player numbers are assigned in registration order. Reserved owner identity #777 is bound to the designated account. Public numbers are identifiers, not login credentials.
- Authenticated online players display their username and account identity in ranked and private games; the owner can choose a chess-piece flair, name color and effect. The password-locked owner dashboard provides platform statistics, a searchable player directory, rating and match details, reversible ranked suspensions with private persistent account notices, maintenance controls, public announcements, and an action audit log without exposing authentication secrets. The owner can host invite-only, explicitly opt-in unrated sandbox games with shared position presets or FEN, cosmetic Elo, and clock adjustments. Sandbox changes never affect ranked ratings or ordinary games.

### Training
- Solve legally verified mate puzzles, with mirrored and color-swapped variations.
- Practice daily challenges, difficulty-based tactics and critical positions from your own reviewed games.
- Learn openings and gambits through guided move explanations, shuffled position quizzes and full-line memory tests. Choose a direct test or a step-by-step introduction, with optional hints.
- Track your progress and puzzle streaks.

### Workspace
- A home hub with a daily puzzle, featured opening, quick-play controls and recent activity.
- A position editor, chess fundamentals, saved-review library and local progress dashboard.
- Customizable board colors, accent colors, sound, optional piece animations and light/dark themes.

## Privacy

Chess analysis runs using Stockfish on the device. Reviews, local game history, preferences and training progress are stored in the browser, without requiring an account. Optional accounts store a username, hashed recovery key, salted password verifier (when enabled), hashed session tokens and ratings in the server database. The generated recovery key is shown once. Passwords are stretched in the browser and the server stores only a salted, keyed verifier; plaintext passwords and password-equivalent proofs are not persisted. The recovery key is required to reset a forgotten password. Online rooms additionally store move history, clock state, room codes and hashed player-session tokens in a server database. The owner can pause new ranked matchmaking or suspend an account from ranked matchmaking; already active games remain playable. Private room codes should only be shared with the intended opponent. The player-session token is saved in the browser for reconnecting; clearing browser data can remove access to an unfinished room. Private waiting rooms expire after a day, private active rooms after two days without an update, and completed rooms after seven days; expired records are cleaned up when new rooms or searches are created. Ranked results are retained until their ratings are settled. Ranked matchmaking stores queue entries, player identifiers, match history, and rating adjustments. Player numbers are never reassigned after account deletion; private rooms optionally associate authenticated account identities with playing seats. Queue entries expire when a player stops polling. Password sign-in uses short-lived, keyed rate-limit buckets rather than storing plaintext IP addresses. No online chat, personal details, or public profile pages are included.

## About engine results

Move classifications, accuracy estimates, puzzle difficulty and computer ratings are approximate rather than official ratings. Deep analysis may take considerable time. The puzzle library contains composed chess positions and the daily challenge rotates through a finite verified collection. Local game clocks pause when leaving the play workspace or hiding the tab; ordinary online clocks do not pause; opted-in sandbox games support host-controlled clock pauses. Timeout adjudication and automatic repetition/draw rules are simplified. Online play supports private invite rooms and ranked matchmaking, with near-real-time updates via polling. Public matchmaking is available for signed-in accounts. Anti-cheat detection is not available yet. Ratings change only in server-verified ranked games.

## Credits

Chessalytic uses [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0), [chess.js](https://github.com/jhlywa/chess.js) and the [Lichess chess-openings](https://github.com/lichess-org/chess-openings) dataset (CC0). The existing engine and chess-rules bundles are retained under their upstream licenses.
