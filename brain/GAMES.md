# TypingZone Games Brain

This folder documents TypingZone's modular offline typing games platform so humans and AI agents can inspect, audit, and extend it cleanly.

> **Agent Skill Mirror:** The machine-discoverable skill version lives at [`.agent/skills/typing-games-brain/SKILL.md`](../.agent/skills/typing-games-brain/SKILL.md).

## Core Principles

- **Default Game:** Classic Typing (`view = 'type'`) remains the primary screen. Click **Type** in the sidebar or **Classic Typing** in the **Games** tab to return at any time.
- **Single DRY Engine:** All games run on `src/engine/` (`useGameEngine`, `scoring`, `wordPool`, `progression`, `scores`, `canvasTheme`) and share `src/components/games/GameShell.tsx`.
- **Dedicated Folder & File per Game:** Every game lives at `src/components/games/<game-id>/<PascalName>Game.tsx` and stays well under 700 lines.
- **SQLite Backed:** All per-game high scores persist in the `game_scores` SQLite table (`src-tauri/src/lib.rs`) without polluting Classic Typing's `results` table.
- **Profile Avatar Progression:** Every game run evaluates against your active Profile Level (`1–5` Easy, `6–10` Moderate, `11–20` Hard, `21–30` Very Hard) and unlocks new profile avatars automatically. No score or level undo/reset is exposed.
- **Desktop Hygiene:** `Ctrl + P` printing is disabled in `src/App.tsx`; keyboard shortcuts open in a subtle floating popover via `Ctrl + ?`.

## Games Inventory (15 Endless Offline Games)

### Animated Canvas 2D Action Games
1. **Raindrop Typing** (`src/components/games/raindrops/RaindropsGame.tsx`) — Raindrops fall into an animated water pool with splash particles and expanding ripples.
2. **Turbo Racer** (`src/components/games/street-racer/StreetRacerGame.tsx`) — Animated 3-lane highway car racing with live speedometer, nitro exhaust flames, and overtaking rival sports cars.
3. **Shadow Duel** (`src/components/games/cyber-duel/CyberDuelGame.tsx`) — 1v1 animated martial-arts arena with lunging punches, flying kicks, red parry telegraphs, and counter-hits.
4. **Rooftop Parkour** (`src/components/games/rooftop-runner/RooftopRunnerGame.tsx`) — Side-scrolling neon city runner leaping over obstacles with jump gravity and landing dust.
5. **Sky Tower** (`src/components/games/sky-tower/SkyTowerGame.tsx`) — Swaying crane stacking skyscraper floors with welding sparks and rising altitude.

### Arcade, Tempo, Puzzle & Rhythm Games
6. **Falling Words** (`src/components/games/falling-words/FallingWordsGame.tsx`)
7. **Speed Blitz** (`src/components/games/speed-blitz/SpeedBlitzGame.tsx`)
8. **Memory Flash** (`src/components/games/memory-flash/MemoryFlashGame.tsx`)
9. **Core Defense** (`src/components/games/core-defense/CoreDefenseGame.tsx`)
10. **Anagram Burst** (`src/components/games/anagram-burst/AnagramBurstGame.tsx`)
11. **Word Chain** (`src/components/games/word-chain/WordChainGame.tsx`)
12. **Track Runner** (`src/components/games/track-runner/TrackRunnerGame.tsx`)
13. **Boss Raid** (`src/components/games/boss-raid/BossRaidGame.tsx`)
14. **Mirror Mind** (`src/components/games/mirror-mind/MirrorMindGame.tsx`)
15. **Pulse Cadence** (`src/components/games/pulse-cadence/PulseCadenceGame.tsx`)
