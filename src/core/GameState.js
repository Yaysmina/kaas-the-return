import { COSTS, PRODUCTION } from './Constants.js';

class GameState {
    constructor() {
        this.resources = {
            gold: 25,
            cows: 0,
            rawMilk: 0,
            milk: 0,
            cowCash: 0,
            factoryFunds: 0
        };
        
        this.internal = {
            tapsLeft: PRODUCTION.BASE_TAPS_PER_CYCLE,
            lastTick: Date.now(),
        };

        this.upgrades = {
            cowCost: 0,
            tapReduction: 0,
            rawMilkReduction: 0
        };
        
        this.automation = {
            isAutoTapping: false,
            intervalId: null
        };
        
        this.market = {
            customers: [],
            timerRemaining: 0,
            timerDuration: 0,
            dadSequence: 0,
            momSequence: 0,
            lastDadRequest: 0
        };

        // Track unlocked tabs that should persist
        this.unlocks = {
            businessTab: false
        };

        // Factory state
        this.factory = {
            machines: [],
            nextMachineId: 1,
        };

        // Cheese inventory (global)
        this.inventory = {
            A: 0, B: 0, C: 0, D: 0, E: 0, F: 0,
        };

        // Cheese Corner (Business tab)
        this.cheeseCorner = {
            bulkBuyer: {
                k: 1,
                currentOrder: null,
                timerRemaining: 0,
                isWaiting: false,
            },
        };
    }
}

// Export a single instance
export const state = new GameState();