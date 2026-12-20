# Chessalytic

A browser-based chess workspace for analysis, training and local play, powered by Stockfish.

## Included

- Game/position analysis using the supplied engine, now displaying up to three principal variations per position.
- Clickable winning-chance chart, critical moments, move classifications, opening names, accuracy estimates, phase breakdown, material comparison.
- Legal move exploration and engine continuation playback without modifying the original game.
- Move explanations derived from actual engine scores and continuations, including captures, checks and material swings where applicable.
- Position editor with piece palette, erase, starting/current positions, side to move, castling, en passant and move counters.
- Built-in mate-in-one puzzles, training from critical moves in the latest analyzed game, and ten opening lines.
- Computer opponents with approximate difficulty settings and same-device two-player games. Online multiplayer is planned.
- Local saved reviews, PGN/FEN download, copy FEN, shareable position links, browser print/PDF.
- Dark and light themes, responsive layouts, keyboard move navigation, consistent visual language.

## Source files

- index.html — semantic page structure, custom piece symbols
- styles.css — shared design system and responsive styling
- analysis.js — original analysis logic extended with the review, editor, training and library workflows
- chess-rules.js — original bundled chess.js rules parser extracted from the supplied HTML
- openings.json — supplied opening database
- stockfish-18-lite-single.js / .wasm — supplied original engine
- favicon.svg — Chessalytic icon

## Limitations

- Browser rendering and iPhone Safari behavior could not be verified in the available workspace. Test the deployed site in Safari before making it your only production version.
- The engine's move classifications, accuracy, estimated playing ratings and explanations are heuristics, not official ratings, human coaching, or exact equivalents of other platforms' scores. The puzzle trainer expects the stored top engine move; other legal moves may also be strong. Phase boundaries are approximate.
- A PGN is analyzed position by position using FEN, so repetition history may not be fully represented in the evaluations. The site reviews one game per input. Longer/deeper analysis can take considerable time.
- Saved reviews and theme preference are stored locally in the browser and may disappear when browser data is cleared; no cross-device sync. Shared position links include the FEN in the URL fragment; they do not include the rest of a game.
- Attribution is retained for Stockfish.js (GPL-3.0), chess.js, and Lichess chess-openings (CC0); upstream project links are in the footer. The provided engine binary and rules bundle were not rebuilt. Verify their applicable license notices and corresponding source requirements before public redistribution.
