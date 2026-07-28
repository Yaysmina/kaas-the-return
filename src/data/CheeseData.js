/**
 * Cheese definitions for the Factory system.
 * Each cheese has a code (A-F), display name, required factory level,
 * base production time in seconds, and milk cost per unit.
 */
export const CHEESES = {
    A: { code: 'A', name: 'Gouda', factoryLevelReq: 1, baseTime: 180, milkCost: 30 },
    B: { code: 'B', name: 'Emmental', factoryLevelReq: 1, baseTime: 300, milkCost: 20 },
    C: { code: 'C', name: 'Cheddar', factoryLevelReq: 2, baseTime: 420, milkCost: 75 },
    D: { code: 'D', name: 'Brie', factoryLevelReq: 2, baseTime: 600, milkCost: 50 },
    E: { code: 'E', name: 'Parmesan', factoryLevelReq: 3, baseTime: 900, milkCost: 150 },
    F: { code: 'F', name: 'Mozzarella', factoryLevelReq: 3, baseTime: 1200, milkCost: 100 },
};

/** Ordered array of all cheese codes */
export const CHEESE_CODES = ['A', 'B', 'C', 'D', 'E', 'F'];

/**
 * Returns cheese codes that are available at the given factory level.
 * @param {number} level - Factory machine level (1, 2, or 3)
 * @returns {string[]} Array of cheese codes
 */
export function getCheesesForLevel(level) {
    return CHEESE_CODES.filter(code => CHEESES[code].factoryLevelReq <= level);
}