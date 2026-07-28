import { state } from '../core/GameState.js';
import { CHEESE_CORNER } from '../core/Constants.js';
import { CHEESES, CHEESE_CODES } from '../data/CheeseData.js';

/**
 * Computes the nth Fibonacci number (1-indexed).
 * fib(1) = 1, fib(2) = 1, fib(3) = 2, fib(4) = 3, fib(5) = 5, ...
 * @param {number} n - 1-indexed position
 * @returns {number} The nth Fibonacci number
 */
function fib(n) {
    if (n <= 1) return 1;
    let a = 1, b = 1;
    for (let i = 2; i <= n; i++) {
        [a, b] = [b, a + b];
    }
    return b;
}

export class BusinessManager {
    /**
     * Returns the Fibonacci interval for a given k-index.
     * Returns [fib(k), fib(k+1)] inclusive.
     * @param {number} k - Customer index
     * @returns {[number, number]} [min, max] interval
     */
    static getFibonacciInterval(k) {
        return [fib(k), fib(k + 1)];
    }

    /**
     * Generates a new Bulk Buyer order based on the current k-index.
     * @returns {object|null} The order object, or null if factory isn't unlocked
     */
    static generateBulkBuyerOrder() {
        const { bulkBuyer } = state.cheeseCorner;
        const k = bulkBuyer.k;

        // Determine cheese type
        const prevCheese = bulkBuyer.currentOrder?.cheeseCode;
        const switchChance = CHEESE_CORNER.BULK_BUYER_SWITCH_CHANCE ?? 0.5;

        let cheeseCode;
        if (!prevCheese) {
            // First order: randomly A or B
            cheeseCode = Math.random() < 0.5 ? 'A' : 'B';
        } else {
            // Toggle cheese if random check passes, otherwise keep previous
            const shouldSwitch = Math.random() < switchChance;
            cheeseCode = shouldSwitch ? (prevCheese === 'A' ? 'B' : 'A') : prevCheese;
        }

        // Determine amount from Fibonacci interval
        const [min, max] = this.getFibonacciInterval(k);
        const amount = Math.floor(Math.random() * (max - min + 1)) + min;

        // Calculate rewards
        const rewardCoins = CHEESE_CORNER.BULK_BUYER_BASE_REWARD_COINS * k;
        const rewardFunds = CHEESE_CORNER.BULK_BUYER_BASE_REWARD_FUNDS * k;

        return {
            cheeseCode,
            amount,
            rewardCoins,
            rewardFunds,
        };
    }

    /**
     * Serves the current Bulk Buyer order, giving rewards and incrementing k.
     * @returns {boolean} Whether the order was served successfully
     */
    static serveBulkBuyer() {
        const { bulkBuyer } = state.cheeseCorner;
        if (!bulkBuyer.currentOrder) return false;

        const order = bulkBuyer.currentOrder;

        // Check if we have enough cheese in inventory
        if ((state.inventory[order.cheeseCode] || 0) < order.amount) return false;

        // Consume cheese
        state.inventory[order.cheeseCode] -= order.amount;

        // Give rewards
        state.resources.gold += order.rewardCoins;
        state.resources.factoryFunds += order.rewardFunds;

        // Clear current order and increment k
        bulkBuyer.currentOrder = null;
        bulkBuyer.k++;

        // Start waiting for next customer
        bulkBuyer.isWaiting = true;
        bulkBuyer.timerRemaining = bulkBuyer.k * CHEESE_CORNER.BULK_BUYER_BASE_WAIT;

        return true;
    }

    /**
     * Called every frame to manage Bulk Buyer timer and order lifecycle.
     * @param {number} dt - Delta time in seconds
     */
    static tick(dt) {
        const { bulkBuyer } = state.cheeseCorner;

        // If waiting for next customer, count down timer
        if (bulkBuyer.isWaiting) {
            bulkBuyer.timerRemaining -= dt;
            if (bulkBuyer.timerRemaining <= 0) {
                bulkBuyer.timerRemaining = 0;
                bulkBuyer.isWaiting = false;
                bulkBuyer.currentOrder = this.generateBulkBuyerOrder();
            }
        }

        // If no order and not waiting, generate first order immediately
        if (!bulkBuyer.currentOrder && !bulkBuyer.isWaiting) {
            bulkBuyer.currentOrder = this.generateBulkBuyerOrder();
        }
    }
}