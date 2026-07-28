import { UNLOCK } from './Constants.js';

/**
 * Maps old hardcoded threshold values to their constant-based replacements.
 * Each entry defines:
 *   - oldValue: the number previously hardcoded in data-unlock-condition attributes
 *   - newValue: the constant from UNLOCK that replaces it
 */
const THRESHOLD_MAP = [
    { oldValue: 4, newValue: UNLOCK.FACTORY_COWS },
    { oldValue: 7, newValue: UNLOCK.PREMIUM_COWS },
];

/**
 * Initializes unlock conditions by patching HTML data-unlock-condition attributes
 * and their associated display text to use the constants defined in Constants.js.
 * 
 * This must be called once on page load, before UnlockManager.processUnlocks() runs.
 */
export function initUnlockConditions() {
    const elements = document.querySelectorAll('[data-unlock-condition]');

    elements.forEach(el => {
        const condition = el.dataset.unlockCondition;
        if (!condition) return;

        // Parse condition format: "resource:value" (e.g., "cows:7")
        const match = condition.match(/^(\w+):(\d+)$/);
        if (!match) return;

        const resource = match[1];
        const oldVal = parseInt(match[2], 10);

        // Check if this value matches a known threshold
        const threshold = THRESHOLD_MAP.find(t => t.oldValue === oldVal);
        if (!threshold) return;

        const newVal = threshold.newValue;

        // Skip if value hasn't changed (e.g., FACTORY_COWS is still 4)
        if (newVal === oldVal) return;

        // Update the data-unlock-condition attribute
        el.dataset.unlockCondition = `${resource}:${newVal}`;

        // Update display text in unlock-info spans
        const infoSpans = el.querySelectorAll('.unlock-info');
        infoSpans.forEach(span => {
            // Replace the old number with the new one in the text content
            // Use a regex to match the old number as a whole word
            span.textContent = span.textContent.replace(
                new RegExp(`\\b${oldVal}\\b`, 'g'),
                newVal.toString()
            );
        });
    });
}