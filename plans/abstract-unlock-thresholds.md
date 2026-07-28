# Plan: Abstract Cow Count Thresholds into Constants.js

## Problem

Two cow-count unlock thresholds are hardcoded in multiple places:

### Threshold A: Factory Unlock (currently `4` cows)
- [`index.html:38`](index.html:38) — `data-unlock-condition="cows:4"` + display text `"Need 4🐄"`
- [`index.html:166`](index.html:166) — `data-unlock-condition="cows:4"` + display text `"Requires 4 Cows (Factory)"`
- [`src/ui/UIManager.js:122`](src/ui/UIManager.js:122) — `state.resources.cows >= 4`

### Threshold B: Premium/Ripe Milk Unlock (currently `7` cows, should be `8`)
- [`index.html:143`](index.html:143) — `data-unlock-condition="cows:7"` + display text `"Requires 7 Cows"`
- [`index.html:195`](index.html:195) — `data-unlock-condition="cows:7"` + display text `"Requires 7 Cows (Premium Production)"`
- [`index.html:231`](index.html:231) — `data-unlock-condition="cows:7"` + display text `"Requires 7 Cows (Ripe Milk)"`

## Solution Overview

1. Add a new `UNLOCK` export to [`src/core/Constants.js`](src/core/Constants.js) with both thresholds.
2. Create a new module [`src/core/UnlockConditions.js`](src/core/UnlockConditions.js) that reads the constants and dynamically patches the HTML `data-unlock-condition` attributes and display text on page load.
3. Update [`src/ui/UIManager.js`](src/ui/UIManager.js) to import and use the constant instead of the hardcoded `4`.
4. Set the premium threshold to `8` (was `7`).

## Detailed Steps

### Step 1: Add UNLOCK constants to Constants.js

Add a new exported object:

```js
export const UNLOCK = {
    FACTORY_COWS: 4,
    PREMIUM_COWS: 8,  // Changed from 7 to 8
};
```

### Step 2: Create src/core/UnlockConditions.js

This module will:
- Import `UNLOCK` from `Constants.js`
- Define a mapping of `data-unlock-condition` resource:value patterns to their constant keys
- Export an `initUnlockConditions()` function that:
  - Finds all elements with `data-unlock-condition`
  - For each element, checks if the condition matches a known pattern (e.g., `cows:7` or `cows:4`)
  - If so, replaces the value with the constant and updates the display text in `.unlock-info` spans

**Key design decisions:**
- The mapping will use a regex approach: match `cows:X` where X is a known hardcoded value, then replace with the constant
- Display text will be updated by finding the numeric part in the `.unlock-info` text and replacing it
- This function must be called once on page load, before any unlock processing begins

**Mapping logic:**
```js
const THRESHOLD_MAP = [
    { oldValue: 4, newValue: UNLOCK.FACTORY_COWS, label: 'Factory' },
    { oldValue: 7, newValue: UNLOCK.PREMIUM_COWS, label: 'Premium' },
];
```

For each element with `data-unlock-condition`:
1. Parse the condition string (e.g., `cows:7`)
2. Check if the numeric value matches any `oldValue` in the map
3. If so, update `data-unlock-condition` to use `newValue`
4. Find the `.unlock-info` text and replace the old number with the new number

### Step 3: Update src/ui/UIManager.js

- Import `UNLOCK` from `../core/Constants.js`
- Change line 122 from:
  ```js
  const factoryUnlocked = state.resources.cows >= 4;
  ```
  to:
  ```js
  const factoryUnlocked = state.resources.cows >= UNLOCK.FACTORY_COWS;
  ```

### Step 4: Wire up initialization in index.html

- Add a `<script type="module">` block (or add to existing script initialization) that imports and calls `initUnlockConditions()` before the game loop starts
- This ensures the HTML attributes are updated before `UnlockManager.processUnlocks()` runs

### Step 5: Update index.html display text (optional but recommended)

The display text in `.unlock-info` spans will be updated dynamically by `UnlockConditions.js`, so the HTML can keep its current text as defaults. However, for clarity, the HTML text could be updated to use a placeholder pattern like `Requires {0} Cows` — but this is not strictly necessary since the JS will patch it.

**Recommendation:** Keep the HTML text as-is and let the JS handle the replacement. This minimizes HTML changes and keeps the system flexible.

## Files to Modify

| File | Change |
|------|--------|
| [`src/core/Constants.js`](src/core/Constants.js) | Add `UNLOCK` export with `FACTORY_COWS: 4` and `PREMIUM_COWS: 8` |
| [`src/core/UnlockConditions.js`](src/core/UnlockConditions.js) | **New file** — initialization logic to patch HTML from constants |
| [`src/ui/UIManager.js`](src/ui/UIManager.js) | Import `UNLOCK` and use `UNLOCK.FACTORY_COWS` instead of hardcoded `4` |
| [`index.html`](index.html) | Add script import for `initUnlockConditions()` call on page load |

## Files NOT to Modify (but relevant for context)

| File | Reason |
|------|--------|
| [`src/managers/UnlockManager.js`](src/managers/UnlockManager.js) | Already generic — parses `data-unlock-condition` dynamically. No changes needed. |
| [`index.html`](index.html) lines 143, 195, 231 | The `data-unlock-condition` and text will be patched by JS at runtime |

## Architecture Diagram

```mermaid
flowchart TD
    A[Constants.js] -->|exports UNLOCK| B[UnlockConditions.js]
    B -->|initUnlockConditions| C[index.html DOM]
    C -->|patched data-unlock-condition| D[UnlockManager.processUnlocks]
    A -->|exports UNLOCK| E[UIManager.update]
    E -->|uses UNLOCK.FACTORY_COWS| F[Factory unlock check]
    
    subgraph "Initialization Flow"
        B -->|on page load| C
    end
    
    subgraph "Runtime Flow"
        D -->|checks conditions| G[Elements unlocked/displayed]
        E -->|updates UI| H[Process All button visibility]
    end
```

## Testing Checklist

- [ ] Factory tab unlocks at 4 cows (unchanged behavior)
- [ ] "Ripening Room" subsection unlocks at 8 cows (was 7)
- [ ] "Gourmet Goods" subsection unlocks at 8 cows (was 7)
- [ ] "Premium Production" subsection unlocks at 8 cows (was 7)
- [ ] All unlock info text displays the correct number (e.g., "Requires 8 Cows")
- [ ] "Process All" button appears when cows >= 4 (unchanged)
- [ ] Changing the constant value in Constants.js propagates everywhere without additional code changes