# Chessalytic

Chessalytic is a free chess analysis and training platform. Review your games, understand mistakes, practice tactics and openings, challenge a computer opponent, or play a friend online — all in one browser-based workspace.

## Features

### Game analysis
- Import PGN games or FEN positions.
- Choose between Stockfish 18 and Stockfish 19 single-threaded WebAssembly engines in analysis or settings. Explore engine lines, move classifications, accuracy estimates, evaluation graphs and critical moments.
- Review opening, middlegame and endgame performance, see analysis duration, and copy individual engine lines. Optionally resume your last review after refreshing (stored only in your browser).
- Export annotated PGN files and printable reports.

### Play
- Play against computer opponents of different approximate strengths, or against another player on the same device.
- Choose Bullet, Blitz, Rapid, Classical or untimed games.
- Resume unfinished games and review completed games in your library. Drag or tap pieces, inspect captured material and checks, receive low-clock warnings and result popups, and replay a local or computer game with the same settings. Optional touch move confirmation and online premoves are available; queued moves are played only if legal on the next turn.
- Switch between computer/local play and ranked online matchmaking from a single Play menu. Server-validated chess moves, synchronized clocks, draw offers, resignation and reconnecting are supported. Online games use a server connection and continue while a player is away.

### Accounts and ratings
- Optional pseudonymous username/password accounts, without email addresses or recovery keys. Old key-only accounts can use their original key once to upgrade while retaining their player ID and ratings. Existing password-enabled accounts cannot use old keys to sign in or reset a password.
- Separate Bullet, Blitz, Rapid and Classical Elo ratings beginning at 1000, with server-tracked game counts and results. Ratings update in ranked matchmaking; local, computer and opt-in Fun continuations are unrated. Ranked matchmaking pairs signed-in players by time control and rating. Profiles display rated win/draw/loss totals and achievements, plus device-local rating snapshots from future games.

- Permanent public player numbers are assigned in registration order. Reserved owner identity #777 is bound to the designated account. Public numbers are identifiers, not login credentials.
- Authenticated online players display their username and account identity in online games; the owner can choose a chess-piece flair, name color and effect. The password-locked owner dashboard provides platform statistics, a searchable player directory, rating and match details, reversible ranked suspensions with private persistent account notices, maintenance controls, public announcements, and an action audit log without exposing authentication secrets. The owner may save a clearly labeled server-stored Owner Elo, independent of competitive rating and rank calculations. During a ranked match the owner can concede the official game and offer an optional unrated continuation of the same position. The opponent receives a popup with the recorded rating change and keeps their rated win regardless of their choice. Draw offers also appear as popups. After consent, shared position presets, FEN, move takebacks, and clock modifications are available; the continuation cannot change either competitive rating.

### Training
- Solve legally verified mate puzzles, with mirrored and color-swapped variations.
- Practice daily challenges, difficulty-based tactics and critical positions from your own reviewed games.
- Learn openings and gambits through guided move explanations, shuffled position quizzes and full-line memory tests. Choose a direct test or a step-by-step introduction, with optional hints.
- Track your progress, puzzle streaks, approximate local practice Elo, a daily five-puzzle goal, opening mastery, and previously missed puzzles.

### Workspace
- A home hub with a daily puzzle, featured opening, quick-play controls and recent activity.
- A position editor, chess fundamentals, saved-review library and local progress dashboard.
- Customizable board colors, accent colors, wood-contact sound effects edited from a real recording with a preview picker and volume controls, optional piece animations and light/dark/system themes. Add Chessalytic to a supported browser’s home screen using its app manifest; a network connection is still required for online services and initial assets. Phones use a dismissible tools sheet; larger screens keep controls beside the board.

## Privacy

Chess analysis runs using Stockfish on the device. Reviews, local game history, preferences and training progress are stored in the browser, without requiring an account. Optional accounts store a username, salted password verifier, hashed session tokens and ratings in the server database. Legacy key hashes are only accepted for one-time conversion of accounts without a password and are replaced by nonsecret markers on conversion or password authentication. No new recovery keys are issued. Passwords are stretched in the browser and the server stores only a salted, keyed verifier; plaintext passwords and password-equivalent proofs are not persisted. Password changes require the current password and revoke other sessions. There is no password reset for forgotten passwords; store your password safely. Online games store move history, clock state and internal match identifiers in a server database. The owner can pause new ranked matchmaking or suspend an account from ranked matchmaking; already active games remain playable. Existing invite games can finish, but creation of new invite games and invitations are no longer supported. Completed matches are retained temporarily for reconnecting; pending Fun invitations expire after two minutes. Ranked results are retained until their ratings are settled. Ranked matchmaking stores queue entries, player identifiers, match history, and rating adjustments. Player numbers are never reassigned after account deletion. Queue entries expire when a player stops polling. Password sign-in uses short-lived, keyed rate-limit buckets rather than storing plaintext IP addresses. No online chat, personal details, or public profile pages are included.

## About engine results

Move classifications, accuracy estimates, puzzle difficulty and computer ratings are approximate rather than official ratings. Deep analysis may take considerable time. The puzzle library contains composed chess positions and the daily challenge rotates through a finite verified collection. Local game clocks pause when leaving the play workspace or hiding the tab; ordinary online clocks do not pause; opted-in Fun continuations support owner-controlled clock pauses. Timeout adjudication and automatic repetition/draw rules are simplified. Online play supports ranked matchmaking and opt-in unrated continuations, with near-real-time updates via polling. Public matchmaking is available for signed-in accounts. Anti-cheat detection is not available yet. Ratings change only in server-verified ranked games.

## Credits

Chessalytic uses [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0), [chess.js](https://github.com/jhlywa/chess.js) and the [Lichess chess-openings](https://github.com/lichess-org/chess-openings) dataset (CC0). The existing engine and chess-rules bundles are retained under their upstream licenses. Stockfish 19 is the unmodified [Stockfish.js v19.0.2 Lite Single release](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2); its [corresponding source](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) and [GPL-3.0 license](Stockfish-LICENSE.txt) are available. Stockfish 18 remains the default analysis engine and is used by computer opponents.

### Sound credits

The Chessalytic sound pack is a custom mix of shortened, filtered and layered impacts from [Knocking on wood or door](https://commons.wikimedia.org/wiki/File:Knocking_on_wood_or_door.ogg) by Stephan, released into the public domain.
