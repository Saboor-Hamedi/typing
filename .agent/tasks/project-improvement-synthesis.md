# Task: Project Improvement Synthesis

## Status

- [x] Phase 1: DX & Build Infrastructure (Vitest Fix)
- [x] Phase 2: Core Logic & IPC Security
- [x] Phase 3: Engine Optimization & Code Cleanup
- [x] Phase 4: Linting & Best Practices

---

## Phase 1: DX & Build Infrastructure

- [x] Rename `vitest.config.js` to `vitest.config.mjs` to resolve ESM/CJS conflict.
- [x] Verify `npm test` runs (even if tests fail, the engine should start).
- [x] Migrate `src/renderer/src/utils/testHelpers.js` from `jest` to `vi`.

## Phase 2: Core Logic & IPC Security

- [x] Fix `store-get` IPC handler in `src/main/index.js` to use `.has()` for safe fallback.
- [x] Audit matching `store-set` logic.

## Phase 3: Engine Optimization & Code Cleanup

- [x] Remove redundant `soundEngine` calls in `src/renderer/src/engine/useEngine.js`.
- [x] Optimize `handleInput` in `useEngine.js` to reduce dependency footprint.
- [x] Remove unused `ALL_WORDS` in `src/renderer/src/utils/words.js`.

## Phase 4: Linting & Best Practices

- [x] Run `npm run lint -- --fix`.
- [x] Manually resolve high-priority `react-hooks/set-state-in-effect`, unused variables, and escape character errors.
