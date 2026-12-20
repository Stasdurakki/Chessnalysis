# Chessalytic 2.0

A free, account-free chess workspace for game review, tactics, openings and local play. Chessalytic runs Stockfish on the device rather than sending game notation to an analysis server.

## What's new in 2.0

- A unified interface with mobile bottom navigation, desktop sidebar, compact tabbed tools, a scrollable workspace and board-focus mode.
- Dashboard with locally saved review, puzzle, opening and completed-game activity.
- 160 composed, legally checked mate positions (48 beginner, 64 intermediate and 48 advanced), plus the original beginner set. Board reflections and color swaps provide additional variations.
- Mate in two training accepts all verified first moves and responds with a legal defense. A daily challenge, hints, retries, skipping, streaks and puzzle records support regular practice.
- Training from critical positions in the most recent game review, and 18 opening practice lines.
- Computer opponents, two-player same-device games, optional clocks with increment, game resumption, and completed game history.
- Game review with PGN/FEN import, engine lines, accuracy estimates, move classifications, graph, critical moments and phase report.
- Board colors, accent colors, light/dark appearance, sound volume, legal move markers and default analysis depth.
- Annotated PGN exports, review search, game history exports, and a JSON export of local data.
- A fundamentals learning section, position editor, exploration mode, position sharing and printable reports.

## Notes

- All records are stored in the current browser; clearing browser data can remove them. The JSON data export is a readable backup; there is no automatic import or account synchronization in this release.
- Computer strength and puzzle difficulty bands, move classifications, accuracy and estimated ratings are approximate, not official ratings. Puzzles taken from a reviewed game use the recorded top engine move; other strong moves may exist.
- Composed mate puzzles have legal solutions; they are not claimed to be positions taken from actual games. Daily puzzles are selected deterministically from a finite bank.
- The game clock pauses when leaving the play page or hiding the browser tab; timeout adjudication uses simplified insufficient-material checks.
- Engine analysis evaluates positions by FEN and may not reflect complete repetition history. Deep analysis of long games can take time.
- Multiplayer over the internet is planned, not implemented. Same-device play is available.
- Attribution: Stockfish.js (GPL-3.0), chess.js and Lichess chess-openings (CC0). The pre-existing engine binary and rules bundle are retained unchanged. See the upstream links in the site footer for source and licensing information; applicable notices and corresponding-source obligations should be checked before redistribution.
