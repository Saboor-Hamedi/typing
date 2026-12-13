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

## Games Inventory (20 Endless Offline Games)

### Pure Action & Arcade Games (Canvas 2D)

1. **Flame Dash** (`src/components/games/flame-jumper/FlameJumperGame.tsx`) — Side-scrolling jumper leaping/double-jumping over fire pits, fireballs, spikes, and ducking under drones.
2. **Cyber Snake** (`src/components/games/neon-snake/NeonSnakeGame.tsx`) — Classic 60fps arcade snake with glowing orbs, timed bonus cores, and 3 shield lives.
3. **Neon Breaker** (`src/components/games/brick-breaker/BrickBreakerGame.tsx`) — Arkanoid brick breaker with angled paddle bounces, armored waves, and shatter particles.
4. **Void Dodger** (`src/components/games/dodge-storm/DodgeStormGame.tsx`) — 360° meteor survival arena collecting golden Star Cores.

### Animated Canvas 2D & Developer Typing Games

5. **Raindrop Typing** (`src/components/games/raindrops/RaindropsGame.tsx`) — Raindrops fall into an animated water pool with splash particles and expanding ripples.
6. **Turbo Racer** (`src/components/games/street-racer/StreetRacerGame.tsx`) — 3-lane highway racing with live 1st–4th standings, sculpted sports cars, non-overlapping overtaking, and clean short lines.
7. **Shadow Duel** (`src/components/games/cyber-duel/CyberDuelGame.tsx`) — 1v1 animated martial-arts arena with punches, kicks, red parry telegraphs, and counter-hits.
8. **Rooftop Parkour** (`src/components/games/rooftop-runner/RooftopRunnerGame.tsx`) — 3-layer parallax city skyline runner doing mid-air parkour flips over rooftop obstacles.
9. **Sky Tower** (`src/components/games/sky-tower/SkyTowerGame.tsx`) — Swaying crane stacking skyscraper floors with welding sparks and rising altitude.
10. **Terminal Breacher** (`src/components/games/code-terminal/CodeTerminalGame.tsx`) — Developer CLI typing real short Git, SQL, Rust, and Node command lines to power cluster nodes.

### Arcade, Tempo, Puzzle & Rhythm Typing Games

11. **Falling Words** (`src/components/games/falling-words/FallingWordsGame.tsx`)
12. **Speed Blitz** (`src/components/games/speed-blitz/SpeedBlitzGame.tsx`)
13. **Memory Flash** (`src/components/games/memory-flash/MemoryFlashGame.tsx`)
14. **Core Defense** (`src/components/games/core-defense/CoreDefenseGame.tsx`)
15. **Anagram Burst** (`src/components/games/anagram-burst/AnagramBurstGame.tsx`)
16. **Word Chain** (`src/components/games/word-chain/WordChainGame.tsx`)
17. **Track Runner** (`src/components/games/track-runner/TrackRunnerGame.tsx`)
18. **Boss Raid** (`src/components/games/boss-raid/BossRaidGame.tsx`)
19. **Mirror Mind** (`src/components/games/mirror-mind/MirrorMindGame.tsx`)
20. **Pulse Cadence** (`src/components/games/pulse-cadence/PulseCadenceGame.tsx`)
