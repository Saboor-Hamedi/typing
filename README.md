# TypingZone

A fast, focused desktop typing trainer built with Tauri, React, TypeScript, Rust, and SQLite. TypingZone keeps everything local, starts instantly, and stays out of the way while you build speed and accuracy.

![Version](https://img.shields.io/badge/version-2.1.10-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-stable-000000?logo=rust)
![SQLite](https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite)

## Features

- **Three test modes** — timed, word-count, and quote tests.
- **Live feedback** — WPM, accuracy, errors, and progress while you type.
- **Smooth caret** — line, block, and underline caret styles with optional motion.
- **Desktop-first UI** — custom activity rail, flat composer, focus lane, and local themes.
- **Local results** — history, personal bests, averages, and a speed sparkline.
- **Gutenberg quotes** — fetch and store public-domain prose directly in SQLite.
- **Key sounds** — synthesized clicks with live volume control up to 300%.
- **Automatic updates** — the title bar offers new releases, downloads them in place, and restarts into the new version.
- **Fully offline** — no account, no cloud, no telemetry. Your data stays on your machine.

## Tech Stack

| Layer         | Technology                           |
| ------------- | ------------------------------------ |
| Desktop shell | Tauri 2                              |
| UI            | React 19, TypeScript, Tailwind CSS 4 |
| Backend       | Rust, rusqlite                       |
| Storage       | SQLite                               |
| Build         | Vite 6                               |

## Requirements

- Node.js 20+
- npm
- Rust stable with the MSVC toolchain on Windows
- WebView2 runtime on Windows

## Getting Started

```bash
git clone https://github.com/Saboor-Hamedi/typing.git
cd typing
npm install
npm run dev
```

`npm run dev` launches the desktop app only. It starts an internal Vite server on port 3000 and opens the Tauri window.

## Scripts

| Command               | Description                                         |
| --------------------- | --------------------------------------------------- |
| `npm run dev`         | Start the Tauri desktop app                         |
| `npm run build`       | Typecheck and build the frontend                    |
| `npm run typecheck`   | Run TypeScript checks                               |
| `npm run tauri:build` | Build a production desktop bundle                   |
| `npm run make:icon`   | Generate app icons for Windows, macOS, and Linux    |
| `npm run publish`     | Bump, tag, push, build, sign, and publish a release |
| `npm run format`      | Format with Prettier                                |

## Keyboard Shortcuts

| Shortcut           | Action                                  |
| ------------------ | --------------------------------------- |
| `Tab`              | Restart the current test                |
| `Ctrl/⌘ + M`       | Toggle key sounds                       |
| Click speaker icon | Open live volume control (0–300%)       |
| Right-click        | Disabled to keep the app desktop-native |

## Project Structure

```text
src/                 React frontend
  components/        Typing, layout, and view components
  context/           Settings provider
  hooks/             Typing engine
  lib/               Tauri bridge, audio, utilities
src-tauri/           Rust backend and Tauri configuration
  src/lib.rs         SQLite, seeding, Gutenberg import
scripts/             Dev server and Tauri launcher
legacy/              Archived Electron implementation
```

## Data & Privacy

TypingZone stores settings and results in a local SQLite database:

```text
Windows: %APPDATA%\com.typingzone.app\typingzone.db
```

No data is uploaded. Gutenberg sync only requests public catalog data when you explicitly click **Sync**.

## Automatic Updates

Installed builds check the latest GitHub release on launch. When a signed update is available, an **Update** button appears in the title bar. It downloads the package with visible progress, then changes to **Restart to update**. Windows installs and relaunches automatically; macOS and Linux relaunch into the new version.

Updates are verified with the Tauri minisign public key stored in `src-tauri/tauri.conf.json`. The private key must never be committed.

## Releasing

`npm run publish` is the only command needed for a release:

```bash
npm run publish          # patch release
npm run publish -- minor # minor release
npm run publish -- major # major release
```

It bumps the version, commits the bump, pushes the branch and tag, then waits for the **Release** GitHub Actions workflow. The workflow builds Windows, macOS (Intel and Apple Silicon), and Linux bundles, signs updater artifacts, publishes installers, and updates `latest.json`.

One-time repository setup:

1. Authenticate GitHub CLI with `gh auth login`.
2. Generate a signing key: `npx tauri signer generate -w ~/.tauri/typingzone.key`.
3. Add `TAURI_SIGNING_PRIVATE_KEY` as a repository secret with the private key contents.
4. Add `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` if the key has a password.
5. Back up the private key. Losing it prevents future updates for installed users.

The updater endpoint is:

```text
https://github.com/Saboor-Hamedi/typing/releases/latest/download/latest.json
```

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

- Report bugs or request features through [Issues](https://github.com/Saboor-Hamedi/typing/issues).
- Keep changes focused and include reproduction steps where relevant.
- Run `npm run typecheck` and `npm run build` before submitting.

## License

Released under the [MIT License](LICENSE). Copyright © 2026 Saboor Hamedi.

## Topics

`typing` · `typing-test` · `tauri` · `react` · `typescript` · `rust` · `sqlite` · `wpm` · `keyboard` · `desktop-app`
