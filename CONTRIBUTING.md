# Contributing to TypingZone

Thanks for taking the time to improve TypingZone.

## Before You Start

- Search existing [issues](https://github.com/Saboor-Hamedi/typing/issues) to avoid duplicates.
- For large changes, open an issue first so the approach can be discussed.
- Keep pull requests focused on one problem or feature.

## Development Setup

1. Install Node.js 20+ and a stable Rust toolchain.
2. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/Saboor-Hamedi/typing.git
   cd typing
   npm install
   ```

3. Start the desktop app:

   ```bash
   npm run dev
   ```

On Windows, use the MSVC Rust toolchain. The project launcher handles the toolchain setup for Tauri commands.

## Making Changes

- Match the existing code style and component patterns.
- Keep the desktop-only workflow intact. Changes must work in Tauri, not just a browser.
- Do not add network calls or telemetry without discussing them first.
- Avoid committing secrets, local databases, or build output.

## Verification

Run both checks before opening a pull request:

```bash
npm run typecheck
npm run build
```

If Rust code changed, also verify the desktop app starts with `npm run dev`.

## Pull Requests

- Write a clear description of the problem and the fix.
- Include screenshots for visible UI changes.
- List the commands you ran to verify the change.
- Link the related issue when one exists.

## Reporting Issues

Include:

- What you expected to happen
- What actually happened
- Steps to reproduce
- Your OS version
- Relevant logs or screenshots

Use the issue templates when available.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
