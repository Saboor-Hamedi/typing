# 🚀 TypingZone: Technical Architecture & Suggestions

This document tracks fulfilled features and architectural improvements made to TypingZone.

---

## 🛠️ Implemented Features (Completed)

### ✅ **1. Smooth Caret & Spring Pacing**

- **Status**: Fully Implemented.
- **Tech**: `framer-motion` spring physics with user-toggleable "Instant" vs "Smooth" modes.
- **Impact**: Eliminates digital jitter and provides a fluid, high-end typing feel.

### ✅ **2. Local-First Nickname Persistence**

- **Status**: Fully Implemented.
- **Logic**: Reverts to a custom `localUsername` (stored in `settings.json`) upon sign-out instead of resetting to "Guest".
- **Impact**: Personalized offline experience that seamlessly bridges with cloud profiles.

### ✅ **3. Rapid Keyboard Workflow**

- **Status**: Fully Implemented.
- **Controls**: Results view now closes with <kbd>Enter</kbd> or <kbd>Esc</kbd>.
- **Impact**: Allows experts to maintain a high test-rate without using the mouse.

### ✅ **4. High-Contrast Typing Feedback**

- **Status**: Fully Implemented.
- **Colors**: Explicit Green (`#00ff80`) for correct inputs and Red (`#ff4444`) for errors.
- **Impact**: Immediate visual reinforcement for accuracy.

### ✅ **5. Chameleon Flow (V1)**

- **Status**: Fully Implemented.
- **Dynamic UI**: The main accent color shifts in real-time based on live WPM performance relative to PB.

### ✅ **6. Smart Jump-Back & Space Skip**

- **Status**: Fully Implemented & Robust.
- **Logic**: Precise caret-positioning engine that remembers typos even after skipping.
- **Impact**: Allows immediate correction of past errors with a single backspace, landing the user exactly at the point of failure.

### ✅ **7. Robust Sentence Engine (V2)**

- **Status**: Fully Implemented.
- **Logic**: Replaced random word injection with a context-aware quote selection system. If a test reaches the "Sentence Injection" trigger, it now finds a complete, coherent quote from a professional corpus.
- **Impact**: Eliminates "hybrid" sentences that start as technical jargon and end as random nouns. Provides a premium, Monkeytype-like flow.

---

## 🔬 Core Logic Breakdown: Smart Jump-Back & Space Skip

The typing engine in `useEngine.js` uses a high-precision state management system to handle word boundaries and corrections. If the system breaks in the future, check these three pillars:

### 1. Robust Word Indexing (`getWordAtPos`)

The engine doesn't just split text by spaces; it maps every absolute character index to a specific `{ index, start, end, word }` object.

- **Wait for Newlines**: It strips `\r\n` during calculation to ensure the "target" string exactly matches the physical text width.
- **Gaps**: Every character from the first letter of a word to the space separator belongs to that word's index.

### 2. The "Space Skip" Mechanic

When a user hits <kbd>Space</kbd> on an incorrect or incomplete word:

- **Validation**: It **must** check if any characters have been typed (`wordTyped.length > 0`). This prevents jumping from a fresh word start.
- **Padding**: The engine uses `.padEnd()` to fill the word with empty spaces in the `userInput` buffer.
- **Correction Preservation**: Crucially, it uses `userInput.slice` (not `targetText`) to rebuild the string. This ensures the "wrong" characters stay red and underlined in the UI history.

### 3. The "Smart Jump-Back" Backspace

This is the most sensitive part of the engine. It triggers when <kbd>Backspace</kbd> is hit while the caret is at a word boundary (moving from Word N back to Word N-1).

- **Discrepancy Search**: It loops through the preceding word to find the **first character** where `typedClean[j] !== prevWord[j]`.
- **Caret Precision**: It uses `setSelectionRange` inside `requestAnimationFrame`.
  - **Position**: It lands the cursor at `firstErrorOffset + 1`. This places the caret **to the right** (in front) of the incorrect character.
  - **Why?**: This follows the natural "Backspace" mental model. The user sees the mistake and hits backspace one more time to delete it.

### 🛠️ Troubleshooting & Maintenance

If the cursor starts landing in the wrong place or skipping behaves weirdly:

1. **Check Dependencies**: Ensure `userInput` is in the `handleInput` dependency array. Without it, the "state" inside the function will be stale, causing jumps to go to the wrong word.
2. **Double-Tick Logic**: Caret positioning requires the DOM to be ready. If the caret is stuck at the end of the text, verify `requestAnimationFrame` is wrapping the `setSelectionRange` call.
3. **Underline Gap**: If the red underline has a gap, check `TypingEngine.css`. It uses an `::after` pseudo-element with `bottom: 2px` to pull the line tight to the baseline, overriding the default `border-bottom`.

---

## 📈 Current Roadmap (Pending)

### ✅ **12. Mechanical Audio Engine & Sound Customization**

- **Status**: Completed.
- **Features**:
  - **Procedural Synthesis**: Replaced static samples with a physical modeling synth (`SoundEngine.js`) for zero-latency, dynamic audio.
  - **Start/Stop Sounds**: Added custom "Ting", "Ding", "Pop", and "Thock" sounds for word completion.
  - **Customization**: Users can now select their preferred completion sound and adjust volume/reverb in a dedicated UI.
- **Impact**: Provides a highly responsive, premium auditory experience that adapts to typing speed without audio buffer lag.

### ✅ **14. Live Keyboard Overlay**

- **Status**: Completed.
- **Concept**: Real-time visual feedback for every key press.
- **Features**:
  - **Dynamic Highlighting**: Keys light up instantly as you press them.
  - **Zero Latency**: Uses global event listeners decoupled from the main engine loop.
  - **Customizable**: Can be toggled on/off in the "Visuals" settings.
  - **Robust Design**: Minimalist overlay that stay out of the way of the typing area.

### ✅ **13. Keystroke Heatmaps & Finger Analytics**

- **Status**: Completed.
- **Concept**: Analytical visualizer highlighting delay bottlenecks.
- **Implementation**:
  - **Latency Tracking**: Calculates millisecond latency for every keystroke in `useEngine.js`.
  - **Visualization**: `KeystrokeHeatmap` component renders a color-coded keyboard in Results View (Green = Fast, Red = Slow).
  - **Data**: Stores per-key performance data in local history.

### ✅ **Zen Practice Mode**

- **Status**: Completed.
- **Concept**: A completely distraction-free interface.
- **Goal**: Hides all UI elements (WPM, Time, Sidebar) during the test, revealing results only at the very end.

### ✅ **Live Speedometer Gauge**

- **Status**: Completed.
- **Concept**: A dashboard-style needle that reacts to typing bursts.
- **Goal**: Provide immediate visual weight to "micro-bursts" of speed.

---

### ✅ **8. Performance: Defer Telemetry State Updates**

- **Status**: Completed.
- **Location:** `src/renderer/src/engine/hooks/useTelemetry.js`
- **Impact**: High. `updateTelemetry` now pushes to a ref-based buffer silently. React state `setTelemetry` is only called once in `finalizeTelemetry` at the end of the test, removing critical rendering overhead.

### ✅ **9. Architecture: Refactor `useEngine.js`**

- **Status**: Completed.
- **Location:** `src/renderer/src/engine/hooks/`
- **Impact**: High. The monolithic "God Hook" has been decomposed into:
  - `useTypingCore`: Input, words, cursor state.
  - `useGameTimer`: Start, stop, pause, elapsed logic.
  - `useTestSession`: Results calculation, local/cloud persistence.
  - `useTelemetry`: Buffer management.
- **Result**: `useEngine.js` is now a clean orchestrator.

### ✅ **10. Security & Cleanliness: Database**

- **Status**: Completed.
- **Location:** `src/main/db.js`
- **Impact**: Low. Removed `!!rebuild` and `!!test` magic strings from the public search function to prevent accidental DB resets.

### ✅ **11. Codebase Cleanups**

- **Status**: Completed.
- **Dependencies**: Streamlined `useEngine`'s dependency list.
- **Layout Logic**: Extracted global shortcut handlers from `AppLayout.jsx` into a dedicated `useGlobalShortcuts.js` hook, significantly improving readability and strict mode compliance.

---

## 🚀 Future Roadmap: Content Manager Enhancements

Suggested improvements for `DatabaseView.jsx` to transition from a viewer to a professional management suite.

### ⏳ **1. Interactive Filtering (Quick Filters)**

- **Concept**: Clickable sidebar cards to filter by Difficulty.
- **Implementation**: Hook the `stat-card` elements to set a `difficultyFilter` state in `DatabaseView`.

### ⏳ **2. Professional Column Sorting**

- **Concept**: Interactive headers.
- **Implementation**: Add sorting state (`sortBy`, `sortOrder`) and toggle logic to the table header columns.

### ⏳ **3. Bulk Management (Multi-Select)**

- **Concept**: Batch delete/edit.
- **Implementation**: Add checkboxes to rows and a floating action bar for bulk operations.

### ⏳ **4. Advanced Search Granularity**

- **Concept**: Targeted lookups.
- **Implementation**: Dropdown to select search scope (Text, Category, ID).

### ⏳ **5. Dynamic Pagination & Scaling**

- **Concept**: User-controlled view size.
- **Implementation**: "Rows per page" selector and "Jump to Page" input.

### ⏳ **6. Data Maintenance: Deduplication**

- **Concept**: Logic-based cleanup.
- **Implementation**: A maintenance tool to find and remove identical text entries in the database.
