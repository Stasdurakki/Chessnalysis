# Chessalytic — upgraded static website

This release builds on the supplied Chess-Analysis-Site.zip. The original Stockfish 18 Lite single-threaded JS/WASM and opening database are unchanged. The original chess rules bundle and custom board piece drawings are retained.

## Deploy to your existing GitHub + Cloudflare project

1. Extract this ZIP.
2. Open your existing GitHub repository's Code tab (main branch).
3. Upload **all the extracted files together**, directly to the repository root where index.html currently lives. Do not upload only the ZIP or put index.html inside another folder. Overwrite the existing files when requested.
4. Commit changes to main. Cloudflare should automatically deploy, using your existing configuration.
5. Open the deployed address and refresh. Try the example game at Fast depth (8) before using Standard (14) or Deep (18).

There are no npm dependencies, no build step, no server API, no account system, and no paid functionality. The JS and WASM files must be served at the same relative paths as in the ZIP. Use an HTTP(S) host; opening index.html via file:// may prevent web workers or opening data from loading.

## Included

- Game/position analysis using the supplied engine, now displaying up to three principal variations per position.
- Clickable winning-chance chart, critical moments, move classifications, opening names, accuracy estimates, phase breakdown, material comparison.
- Legal move exploration and engine continuation playback without modifying the original game.
- Move explanations derived from actual engine scores and continuations, including captures, checks and material swings where applicable.
- Position editor with piece palette, erase, starting/current positions, side to move, castling, en passant and move counters.
- Training puzzles based on critical moves in the latest analyzed game, plus ten curated opening lines for either color.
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

## Verification and limitations

- JavaScript syntax, file references and unique HTML IDs checked.
- A Node test harness with DOM stubs and the actual supplied Stockfish executable tested real PGN analysis, FEN analysis, terminal checkmate, legal variation moves, the position editor, local save, puzzles and all ten opening lines.
- Browser rendering and iPhone Safari behavior could not be verified in the available workspace. Test the deployed site in Safari before making it your only production version.
- The engine's move classifications, accuracy, estimated playing ratings and explanations are heuristics, not official ratings, human coaching, or exact equivalents of other platforms' scores. The puzzle trainer expects the stored top engine move; other legal moves may also be strong. Phase boundaries are approximate.
- A PGN is analyzed position by position using FEN, so repetition history may not be fully represented in the evaluations. The site reviews one game per input. Longer/deeper analysis can take considerable time.
- Saved reviews and theme preference are stored locally in the browser and may disappear when browser data is cleared; no cross-device sync. Shared position links include the FEN in the URL fragment; they do not include the rest of a game.
- No changes have been applied to a live GitHub or Cloudflare deployment.
- Attribution is retained for Stockfish.js (GPL-3.0), chess.js, and Lichess chess-openings (CC0); upstream project links are in the footer. The provided engine binary and rules bundle were not rebuilt. Verify their applicable license notices and corresponding source requirements before public redistribution.
