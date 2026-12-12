# TypingZone codebase review and remediation plan

**Repo:** `B:\electron\TypingZone` · branch `master` @ `9a2078fb` · version 2.0.2
**Scope:** full read of the React frontend (`src/`), Rust backend (`src-tauri/src/`), test suite, and release pipeline.
**Verdict:** the security-sensitive code is solid. The tooling around it is not, and three pieces of logic are duplicated in ways that will drift.

---

## Findings

### P1 — Broken or dangerous tooling

**1. `npm test` does not run on the documented Node version.**
`tests/system.test.mjs` imports `.ts` modules directly:

```js
import { LEVELS, LEVEL_COUNT, getLevel, levelImageSrc } from '../src/lib/levels.ts'
import { saveLevelAttempt, getLevels, ... } from '../src/lib/api.ts'
```

Plain Node cannot load `.ts`. Type stripping is `--experimental-strip-types` from 22.6 and default from 23.6. `README.md` requires Node 20+, and `package.json` declares no `engines` field. On Node 20 the suite dies with `ERR_UNKNOWN_FILE_EXTENSION` before any assertion. Eight tests, zero executed.

**2. `npm run format` would rewrite the codebase into a different style.**
No `.prettierrc`, `.prettierrc.json`, `prettier.config.*`, or `prettier` key in `package.json` — confirmed by directory listing of the repo root. The code is written semicolon-free with single quotes. Prettier defaults to `semi: true`, `singleQuote: false`. `npm run format` → `prettier --write .` → every file restyled. The script is currently unsafe to run.

### P2 — Duplicated logic that will drift

**3. The level curve exists in three places.**

| Location | Form |
| --- | --- |
| `src-tauri/src/lib.rs:129` `level_target()` | authoritative — gates unlocking |
| `src/lib/levels.ts:62` `buildLevel()` | drives the UI targets |
| `tests/system.test.mjs:66` | re-derives independently |

Rust decides whether a level is passed (`record_level_attempt_with_vault`, `lib.rs:1712`). The UI displays `level.targetWpm` / `targetAccuracy` from TypeScript. If the two disagree, the UI promises a target the backend won't honor, and the test that would catch it is the one that doesn't run.

**4. `words.json` is duplicated; `texts.json` is shared.**
- `src-tauri/resources/words.json` — 14,121 bytes, loaded via `include_str!("../resources/words.json")` at `lib.rs:577`
- `src/data/words.json` — 14,121 bytes, imported by `src/lib/words.ts:1`
- `src/data/texts.json` — 15,051 bytes, loaded by Rust via `include_str!("../../src/data/texts.json")` at `lib.rs:605` **and** imported by the frontend

Two files with identical size and identical opening content, kept in sync by hand. Meanwhile `texts.json` solved the same problem the other way. Pick one convention.

### P3 — Structure

**5. `src-tauri/src/lib.rs` is 2,397 lines.**
Contains: schema DDL and migration, the v1→v2 crypto migration, Gutenberg catalog fetch and text extraction, 22 Tauri commands, and the `#[cfg(test)]` module. No module boundaries.

**6. No CI for correctness.**
`.github/workflows/` contains `release.yml` only. `CONTRIBUTING.md` asks contributors to run `npm run typecheck` and `npm run build`; nothing enforces it. A PR can merge with a broken typecheck and the first signal is a failed release tag.

### P4 — Correctness and hygiene

**7. `get_stats` mislabels `total_words`.**
`lib.rs:1606` — `COALESCE(SUM(wpm * duration / 60.0), 0)`. That is net-WPM arithmetic, not a count of words typed. Field is surfaced as `total_words` in `HistoryStats`.

**8. `delete_result` / `clear_history` report success unconditionally.**
`lib.rs:1581` and `lib.rs:1589` return `Ok(())` regardless of `execute()` row count. Deleting a nonexistent id is indistinguishable from a real delete.

**9. Legacy v1 key is permanently compiled in.**
`crypto.rs:20` — `const LEGACY_V1_KEY: &[u8; 32] = b"TypingZone-Levels-Key-2026-00001";`. Migration-only and documented as such, but it ships in every binary forever and anyone with the source can decrypt old v1 blobs.

**10. Key file permissions are unix-only.**
`crypto.rs:128-132` sets `0o600` under `#[cfg(unix)]`. Windows — the primary shipping target per `release.yml` — gets default ACLs on `.tz_level.key`.

**11. `pick_weak_key_words` cycles deterministically.**
`lib.rs:1936-1938` — `out.push(top[i % top.len()].clone())`. Fine at the default 35-word drill, but a request for more words than the matched pool produces exact repeats in fixed order rather than a shuffle.

---

## What is already good (do not touch)

- **Level-progress encryption.** AES-256-GCM, distinct subkeys per purpose (`derive_subkey`), level bound into AAD via `level_aad`, record id bound via `attempt_aad`, `Zeroizing` on all key material. `level_aad_prevents_row_swapping_attack` at `lib.rs:2189` proves a row-swap is detected and locked. This is the strongest code in the repo.
- **Gutenberg importer.** Redirect policy pinned to `is_allowed_gutenberg_url` with a 3-hop cap, `read_bounded_text` enforcing `MAX_GUTENBERG_BOOK_BYTES`, page and book caps. No unbounded reads.
- **CSP.** `tauri.conf.json:29` — `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`. Strict and correct.
- **Capabilities.** `capabilities/default.json` grants a narrow, explicit window permission set. No blanket `core:default` sprawl beyond the base.
- **Input validation.** `validation.rs` is clean: finite-range checks, level bounds, mode and difficulty enums, setting-key character allowlist, deprecated-key rejection.
- **Frontend fallback discipline.** `api.ts` never silently falls back to plaintext localStorage for level progress — it throws. That is the right call.

---

## Remediation plan

Ordered so that each step is independently shippable and nothing later depends on an unmerged earlier step.

### Step 1 — Make the test suite runnable
- Add `"engines": { "node": ">=22.6" }` to `package.json`, **or** change `test` to `node --experimental-strip-types --test tests/system.test.mjs` and raise the README requirement to match.
- Preferred: pin `>=22.6` and add the flag, so it works on both 22.6+ and 23.6+ without depending on the default flipping.
- Verify: `npm test` executes all 8 tests green.

### Step 2 — Neutralise `npm run format`
- Add a `.prettierrc` matching the existing style: `semi: false`, `singleQuote: true`, `printWidth: 100`, `trailingComma: "none"`.
- Verify: `npx prettier --check .` reports no changes on the current tree. If it reports changes, the config is wrong — fix the config, not the files.

### Step 3 — Collapse the level curve to one source
- Keep `level_target()` in Rust as authoritative.
- Have `src/lib/levels.ts` consume the same numbers. Two options:
  - (a) generate a `levels.generated.json` from a single source at build time, or
  - (b) keep the TS table but add a Rust unit test that asserts `level_target(n)` equals the TS-derived values for all 30 levels.
- Option (b) is cheaper and catches drift in CI. Recommend (b) first, (a) if the curve starts changing often.
- Rewrite `tests/system.test.mjs:66` to assert against the same table rather than re-deriving.

### Step 4 — Deduplicate `words.json`
- Delete `src-tauri/resources/words.json` and point `lib.rs:577` at `include_str!("../../src/data/words.json")`, matching how `texts.json` is already handled.
- Verify: `cargo test` — `level_schema_has_no_plaintext_progress_columns` asserts `counts.words > 0`, which proves seeding still works.

### Step 5 — Add a CI workflow for correctness
- New `.github/workflows/ci.yml` on `push` and `pull_request`:
  - `npm ci`
  - `npm run typecheck`
  - `npm test`
  - `npx prettier --check .`
  - `cargo test --manifest-path src-tauri/Cargo.toml`
- Leave `release.yml` untouched.

### Step 6 — Split `src-tauri/src/lib.rs`
Mechanical, no behaviour change. Target modules:
- `db.rs` — schema DDL, `init_db`, migrations, seeding
- `gutenberg.rs` — catalog fetch, text extraction, classification
- `commands/` — the 22 `#[tauri::command]` functions grouped by domain (words, results, levels, settings, keys)
- `lib.rs` — `AppState`, `run()`, module wiring

Do this **after** Step 5 lands, so CI proves the split changed nothing.

### Step 7 — Fix the P4 items
- `get_stats`: rename the field or compute a real word count. Renaming touches `HistoryStats` in `src/types.ts` and the dashboard — cheaper to compute correctly from `correctChars` if it's persisted, otherwise relabel to `estimated_words`.
- `delete_result` / `clear_history`: return the affected row count, or `Err` when zero rows matched.
- `.tz_level.key` on Windows: apply an ACL restricting to the current user, or document the gap explicitly in the README's Data & Privacy section.
- `pick_weak_key_words`: shuffle `top` before the `i % len` cycle, or cap `target_count` at `top.len()`.
- Legacy v1 key: leave it. Removing it breaks migration for anyone still on schema v1. Add a comment stating the retention rationale and the date it can be dropped.

---

## Verification gates

Each step must pass before the next begins:

| Step | Gate |
| --- | --- |
| 1 | `npm test` → 8 passing |
| 2 | `npx prettier --check .` → clean on unmodified tree |
| 3 | `cargo test` → level curve parity test passes |
| 4 | `cargo test` → word seeding still populates |
| 5 | CI green on a throwaway PR |
| 6 | CI green, `npm run build` succeeds, app launches via `npm run dev` |
| 7 | `cargo test` + `npm test` green |

## Out of scope

- The `legacy/` Electron implementation (159 files) — archived, untouched.
- `src-tauri/target/` — build output, gitignored.
- Any UI, theme, or feature work.