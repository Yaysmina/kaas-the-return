import { state } from '../core/GameState.js';
import { FACTORY } from '../core/Constants.js';
import { CHEESES, getCheesesForLevel } from '../data/CheeseData.js';

export class FactoryManager {
    /**
     * Returns the coin cost for machine #n.
     * Machine #1 = 100, #2 = 300, #3 = 900, etc.
     * @param {number} n - Machine number (1-indexed)
     * @returns {number} Cost in coins
     */
    static getMachineCost(n) {
        return FACTORY.BASE_MACHINE_COST * Math.pow(FACTORY.MACHINE_COST_MULTIPLIER, n - 1);
    }

    /**
     * Returns the build time in seconds for machine #n.
     * Machine #n takes n minutes to construct.
     * @param {number} n - Machine number (1-indexed)
     * @returns {number} Build time in seconds
     */
    static getBuildTime(n) {
        return n * 60;
    }

    /**
     * Returns the Factory Funds cost to upgrade a machine to the given level.
     * @param {number} targetLevel - The level being upgraded to (2 or 3)
     * @returns {number} Cost in Factory Funds
     */
    static getUpgradeCost(targetLevel) {
        if (targetLevel === 2) {
            const count = state.factory.machines.filter(m => m.level >= 2).length;
            return FACTORY.LEVEL_2_UPGRADE_BASE_COST * (count + 1);
        }
        if (targetLevel === 3) {
            const count = state.factory.machines.filter(m => m.level >= 3).length;
            return FACTORY.LEVEL_3_UPGRADE_BASE_COST * (count + 1);
        }
        return Infinity;
    }

    /**
     * Returns the max bulk space for a given machine level.
     * @param {number} level - Machine level (1, 2, or 3)
     * @returns {number} Max bulk capacity
     */
    static getMaxBulkSpace(level) {
        if (level >= 3) return FACTORY.MAX_BULK_LEVEL_3;
        if (level === 2) return FACTORY.MAX_BULK_LEVEL_2;
        return FACTORY.MAX_BULK_LEVEL_1;
    }

    /**
     * Returns the cheeses a machine can produce based on its level.
     * @param {object} machine - Machine object
     * @returns {string[]} Array of cheese codes
     */
    static getAvailableCheeses(machine) {
        return getCheesesForLevel(machine.level);
    }

    /**
     * Purchases a new machine. Deducts coins and creates it in 'constructing' state.
     * @returns {boolean} Whether the purchase was successful
     */
    static purchaseMachine() {
        const n = state.factory.machines.length + 1;
        const cost = this.getMachineCost(n);

        if (state.resources.gold < cost) return false;

        state.resources.gold -= cost;

        const machine = {
            id: state.factory.nextMachineId++,
            level: 1,
            state: 'constructing',
            buildTimeRemaining: this.getBuildTime(n),
            production: {
                cheeseCode: null,
                quantity: 0,
                timeRemaining: 0,
                totalTime: 0,
            },
        };

        state.factory.machines.push(machine);
        return true;
    }

    /**
     * Upgrades a machine to the next level. Deducts Factory Funds.
     * @param {number} machineId - The machine's ID
     * @returns {boolean} Whether the upgrade was successful
     */
    static upgradeMachine(machineId) {
        const machine = state.factory.machines.find(m => m.id === machineId);
        if (!machine) return false;
        if (machine.state !== 'idle') return false;
        if (machine.level >= 3) return false;

        const targetLevel = machine.level + 1;
        const cost = this.getUpgradeCost(targetLevel);

        if (state.resources.factoryFunds < cost) return false;

        state.resources.factoryFunds -= cost;
        machine.level = targetLevel;
        return true;
    }

    /**
     * Starts cheese production on a machine.
     * @param {number} machineId - The machine's ID
     * @param {string} cheeseCode - Cheese code (A-F)
     * @param {number} quantity - Batch quantity
     * @returns {boolean} Whether production was started successfully
     */
    static startProduction(machineId, cheeseCode, quantity) {
        const machine = state.factory.machines.find(m => m.id === machineId);
        if (!machine) return false;
        if (machine.state !== 'idle') return false;

        const cheese = CHEESES[cheeseCode];
        if (!cheese) return false;
        if (cheese.factoryLevelReq > machine.level) return false;

        const maxBulk = this.getMaxBulkSpace(machine.level);
        const clampedQuantity = Math.max(1, Math.min(quantity, maxBulk));

        const totalMilkCost = cheese.milkCost * clampedQuantity;
        if (state.resources.milk < totalMilkCost) return false;

        // Consume milk
        state.resources.milk -= totalMilkCost;

        // Start production
        machine.state = 'producing';
        machine.production = {
            cheeseCode: cheeseCode,
            quantity: clampedQuantity,
            timeRemaining: cheese.baseTime,
            totalTime: cheese.baseTime,
        };

        return true;
    }

    /**
     * Collects finished cheese from a machine into inventory.
     * @param {number} machineId - The machine's ID
     * @returns {boolean} Whether collection was successful
     */
    static collectCheese(machineId) {
        const machine = state.factory.machines.find(m => m.id === machineId);
        if (!machine) return false;
        if (machine.state !== 'ready') return false;

        const { cheeseCode, quantity } = machine.production;

        // Add to global inventory
        state.inventory[cheeseCode] = (state.inventory[cheeseCode] || 0) + quantity;

        // Reset machine to idle
        machine.state = 'idle';
        machine.production = {
            cheeseCode: null,
            quantity: 0,
            timeRemaining: 0,
            totalTime: 0,
        };

        return true;
    }

    /**
     * Called every frame to update factory timers and state transitions.
     * @param {number} dt - Delta time in seconds
     */
    static tick(dt) {
        for (const machine of state.factory.machines) {
            switch (machine.state) {
                case 'constructing':
                    machine.buildTimeRemaining -= dt;
                    if (machine.buildTimeRemaining <= 0) {
                        machine.buildTimeRemaining = 0;
                        machine.state = 'idle';
                    }
                    break;

                case 'producing':
                    machine.production.timeRemaining -= dt;
                    if (machine.production.timeRemaining <= 0) {
                        machine.production.timeRemaining = 0;
                        machine.state = 'ready';
                    }
                    break;

                case 'idle':
                case 'ready':
                    // No automatic transitions
                    break;
            }
        }
    }
}