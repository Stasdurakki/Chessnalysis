# Chessalytic

Chessalytic is a free, account-free chess analysis and training platform. Review your games, understand mistakes, practice tactics and openings, challenge a computer opponent, or play a friend online — all in one browser-based workspace.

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

Chess analysis runs using Stockfish on the device. Reviews, local game history, preferences and training progress are stored in the browser, without requiring an account. Online rooms additionally store move history, clock state, room codes and hashed player-session tokens in a server database. Private room codes should only be shared with the intended opponent. The player-session token is saved in the browser for reconnecting; clearing browser data can remove access to an unfinished room. Waiting rooms expire after a day, active rooms after two days without an update, and completed rooms after seven days; expired records are cleaned up when new rooms are created. No online chat or player profiles are included.

## About engine results

Move classifications, accuracy estimates, puzzle difficulty and computer ratings are approximate rather than official ratings. Deep analysis may take considerable time. The puzzle library contains composed chess positions and the daily challenge rotates through a finite verified collection. Local game clocks pause when leaving the play workspace or hiding the tab; online clocks do not pause. Timeout adjudication and automatic repetition/draw rules are simplified. Online play is currently private, invite-based and near-real-time via polling; public matchmaking, online ratings, anti-cheat detection and synchronized accounts are not available.

## Credits

Chessalytic uses [Stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0), [chess.js](https://github.com/jhlywa/chess.js) and the [Lichess chess-openings](https://github.com/lichess-org/chess-openings) dataset (CC0). The existing engine and chess-rules bundles are retained under their upstream licenses.
