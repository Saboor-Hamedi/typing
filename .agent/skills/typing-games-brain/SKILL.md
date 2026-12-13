---
name: typing-games-brain
description: Architecture, rules, DRY engine contract, SQLite persistence, profile-avatar progression, and step-by-step recipe for building and auditing TypingZone's offline arcade typing games.
version: 1.0.0
---

# TypingZone Games Brain (Agent Skill)

> **Purpose:** Single source of truth for any AI agent working on, auditing, or adding typing games in TypingZone (Tauri + React + TypeScript + Rust + SQLite).

---

## 1. Non-Negotiable Architecture Rules

1. **Keep `src/App.tsx` clean**: Never dump game state or game logic into `App.tsx`. `App.tsx` only routes `view === 'games'` to `GamesView`.
2. **Hard 700-line ceiling**: No single file may exceed 700 lines. Keep every game component concise (~150–260 lines) with clear comments.
3. **One DRY engine (`src/engine/`)**: Every game MUST use `useGameEngine` + `GameShell`. Never duplicate RAF loops, keyboard listeners, WPM/accuracy math, sound playback, score persistence, or HUD overlays inside a game.
4. **Dedicated folder + named file per game**:
   ```text
   src/components/games/<game-id>/<PascalName>Game.tsx
   ```
5. **100% offline & theme-native**: Never fetch external assets or fonts. Use TypingZone CSS tokens (`--c-bg`, `--c-surface`, `--c-elevated`, `--c-line`, `--c-text`, `--c-sub`, `--c-accent`, `--c-error`, `--font-mono`). For Canvas 2D games, read live tokens via `readCanvasPalette()` and scale crisp HiDPI via `fitCanvasToContainer()`.
6. **Endless gameplay**: Every arcade game must escalate infinitely in waves until lives reach `0`.
7. **No score/level undo**: Never add buttons that let users wipe/reset their profile levels or arcade progress.
8. **Classic Typing stays default**: `view` defaults to `'type'` (`TypingTest`). `Ctrl + P` print dialog is blocked in `App.tsx`; Shortcuts popover is subtle and bound to `Ctrl + ?`.

---

## 2. Single DRY Engine Contract (`src/engine/`)

| Module | Responsibility |
| --- | --- |
| `src/engine/useGameEngine.ts` | Clamped 60fps+ `requestAnimationFrame` loop (auto-pauses on blur), global keyboard routing (`Enter`/`Space` start, `Esc` pause, `Tab` restart, typing), sound via `playClick`, live metrics, SQLite score sync, and profile-avatar level unlock evaluation. |
| `src/engine/scoring.ts` | Pure math: `computeMultiplier` (`1×`–`5×`), `computeWordScore`, `computeAccuracy`, `computeLiveWpm`, `computeWaveLevel`. |
| `src/engine/wordPool.ts` | Shared offline word dispenser (`createWordDispenser`) supporting `minLength`, `maxLength`, `startsWith` (for Word Chain), `excludeFirstLetters`, and `excludeWords`. |
| `src/engine/progression.ts` | Profile-avatar level unlock tiers across all games (`1–5` Easy, `6–10` Moderate, `11–20` Hard, `21–30` Very Hard). |
| `src/engine/scores.ts` | Per-game high score store backed by Tauri SQLite (`game_scores` table) with `localStorage` cache fallback in browser preview. |
| `src/engine/canvasTheme.ts` | Live CSS theme reader (`readCanvasPalette`) and HiDPI canvas sizer (`fitCanvasToContainer`) for animated Canvas 2D games. |
| `src/engine/types.ts` | Shared `GameId`, `GameStatus`, `GameMeta`, `GameMetrics`, `GameHighScore`, `ArcadeLevelRequirement`, `LevelUnlockOutcome`. |

---

## 3. SQLite Database Integration (`src-tauri/src/lib.rs`)

- Table: `game_scores (game_id TEXT PRIMARY KEY, best_score INTEGER, best_wpm REAL, best_combo INTEGER, best_words INTEGER, plays INTEGER, is_favorite INTEGER, updated_at TEXT)`
- Tauri commands:
  - `get_game_scores` — loads all per-game records including `is_favorite`
  - `save_game_score` — upserts `MAX(...)` high scores and increments `plays` (preserving `is_favorite`)
  - `toggle_favorite_game` — toggles `is_favorite` (`0 <-> 1`) so users can pin favorite games to the top of the Games hub
  - `clear_game_scores` — internal/maintenance command (not exposed as a user reset button)
- Main typing history (`results`) stays completely separate and unpolluted by arcade scores.

---

## 4. Profile Avatar Level Progression (`progression.ts`)

Every finished run in **any** game evaluates against `currentLevel` from `LevelProgressContext` and calls `recordAttempt` (verified by Rust AES-GCM level storage) when passed:

| Levels | Tier | WPM | Accuracy | Min Words | Min Combo |
| --- | --- | --- | --- | --- | --- |
| `1–5` | Easy | `10–18` | `90–92%` | `8` | `0` |
| `6–10` | Moderate | `20–28` | `92–94%` | `12` | `3×` |
| `11–20` | Hard | `30–57` | `95%` | `18` | `6×` |
| `21–30` | Very Hard | `60–87` | `97%` | `25` | `12×` |

---

## 5. Current Game Catalog (20 Endless Offline Games)

| # | ID | File | Style |
| --- | --- | --- | --- |
| 1 | `flame-jumper` | `flame-jumper/FlameJumperGame.tsx` | Canvas 2D fire, spikes & drone jumper (Space/Arrows) |
| 2 | `neon-snake` | `neon-snake/NeonSnakeGame.tsx` | Canvas 2D classic arcade snake (Arrows/WASD) |
| 3 | `brick-breaker` | `brick-breaker/BrickBreakerGame.tsx` | Canvas 2D Arkanoid brick breaker (Arrows/Mouse) |
| 4 | `dodge-storm` | `dodge-storm/DodgeStormGame.tsx` | Canvas 2D 360° meteor survival (Arrows/WASD) |
| 5 | `raindrops` | `raindrops/RaindropsGame.tsx` | Canvas 2D animated rainstorm & ripple pool |
| 6 | `street-racer` | `street-racer/StreetRacerGame.tsx` | Canvas 2D smooth-pace highway racer (short lines, 1st–4th) |
| 7 | `cyber-duel` | `cyber-duel/CyberDuelGame.tsx` | Canvas 2D 1v1 fighting arena with punches & parries |
| 8 | `rooftop-runner` | `rooftop-runner/RooftopRunnerGame.tsx` | Canvas 2D 3-layer parallax parkour runner |
| 9 | `sky-tower` | `sky-tower/SkyTowerGame.tsx` | Canvas 2D swaying crane skyscraper builder |
| 10 | `code-terminal` | `code-terminal/CodeTerminalGame.tsx` | Developer CLI short command-line runner |
| 11 | `falling-words` | `falling-words/FallingWordsGame.tsx` | Lane-based falling word intercept |
| 12 | `speed-blitz` | `speed-blitz/SpeedBlitzGame.tsx` | Shrinking per-word fuse sprint |
| 13 | `memory-flash` | `memory-flash/MemoryFlashGame.tsx` | Brief flash + masked recall typing |
| 14 | `core-defense` | `core-defense/CoreDefenseGame.tsx` | 4-axis radial reactor defense |
| 15 | `anagram-burst` | `anagram-burst/AnagramBurstGame.tsx` | Word unscrambling with timed hints |
| 16 | `word-chain` | `word-chain/WordChainGame.tsx` | Last-letter-to-first-letter word chains |
| 17 | `track-runner` | `track-runner/TrackRunnerGame.tsx` | 3 horizontal speed tracks |
| 18 | `boss-raid` | `boss-raid/BossRaidGame.tsx` | Endless tiered bosses with HP & attack charge |
| 19 | `mirror-mind` | `mirror-mind/MirrorMindGame.tsx` | Right-to-left mirrored word decoding |
| 20 | `pulse-cadence` | `pulse-cadence/PulseCadenceGame.tsx` | Beat-ring rhythm synchronization |

---

## 6. Recipe: Adding a New Game (5 Clean Steps)

1. Add the new slug to `GameId` in `src/engine/types.ts` and `ALL_GAME_IDS` in `src/engine/scores.ts`.
2. Add its metadata entry (`title`, `tagline`, `description`, `rules`, `accentBadge`) in `src/components/games/registry.ts`.
3. Create `src/components/games/<game-id>/<PascalName>Game.tsx` using `useGameEngine` + `GameShell` (prefer Canvas 2D + `readCanvasPalette` for rich visual animations).
4. Add a matching theme-aware visual preview in `src/components/games/GameThumbnail.tsx` and wire the component + icon into `src/components/views/GamesView.tsx`.
5. Update `tests/system.test.mjs` and run `npm run typecheck`, `npm run test`, and `npm run build` — all must pass with 0 errors.
