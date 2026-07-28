import { state } from '../core/GameState.js';
import { BusinessManager } from '../managers/BusinessManager.js';
import { CHEESES, CHEESE_CODES } from '../data/CheeseData.js';
import { FEMALE_NAMES, MALE_NAMES } from '../data/NamesData.js';
import { formatTime } from '../core/Utils.js';
import { parseEmojis, parseEmojisInText } from '../core/EmojiUtils.js';

// --- State Cache ---
let _lastOrderSignature = null;
let _lastInventorySignature = null;
let _lastServeBtnState = null;

export function updateBusinessUI() {
    updateBulkBuyer();
    updateCheeseInventory();
}

function updateBulkBuyer() {
    const container = document.getElementById('bulk-buyer-content');
    if (!container) return;

    const { bulkBuyer } = state.cheeseCorner;

    // Generate signature INCLUDING inventory so button state updates correctly
    const order = bulkBuyer.currentOrder;
    const inventorySuffix = order ? `${state.inventory[order.cheeseCode] || 0}` : '0';
    const signature = `${order ? `${order.cheeseCode}:${order.amount}:${order.rewardCoins}:${order.rewardFunds}` : 'null'}:${bulkBuyer.isWaiting}:${Math.floor(bulkBuyer.timerRemaining)}:${bulkBuyer.k}:inv:${inventorySuffix}`;

    if (signature === _lastOrderSignature) return;
    _lastOrderSignature = signature;

    container.innerHTML = '';

    if (bulkBuyer.isWaiting) {
        // Waiting for next customer
        const waitDiv = document.createElement('div');
        waitDiv.className = 'bulk-waiting';
        waitDiv.innerHTML = `
            <p>Next customer in:</p>
            <div class="timer-countdown">${formatTime(bulkBuyer.timerRemaining)}</div>
        `;
        container.appendChild(waitDiv);
    } else if (order) {
        // Active order
        const cheese = CHEESES[order.cheeseCode];
        const orderDiv = document.createElement('div');
        orderDiv.className = 'bulk-order';

        // Pick a name for this customer from the names data
        const nameIndex = (bulkBuyer.k - 1) % (FEMALE_NAMES.length + MALE_NAMES.length);
        const customerName = nameIndex < FEMALE_NAMES.length
            ? FEMALE_NAMES[nameIndex]
            : MALE_NAMES[nameIndex - FEMALE_NAMES.length];

        const rewardHtml = `
            ${order.rewardCoins > 0 ? `<div class="reward-row"><span>Gives</span><span>${order.rewardCoins}🪙</span></div>` : ''}
            ${order.rewardFunds > 0 ? `<div class="reward-row"><span>Gives</span><span>${order.rewardFunds}⚙</span></div>` : ''}
        `;

        orderDiv.innerHTML = `
            <div class="customer-header">
                <strong class="customer-name">${customerName}</strong>
            </div>
            <div class="customer-rewards">
                ${rewardHtml}
            </div>
        `;

        const serveBtn = document.createElement('button');
        serveBtn.className = 'action btn-yellow serve-order-btn';
        const hasEnough = (state.inventory[order.cheeseCode] || 0) >= order.amount;
        serveBtn.innerHTML = parseEmojisInText(`Serve Order (${order.amount}x) ${cheese ? cheese.name : '???'}`);
        serveBtn.disabled = !hasEnough;
        serveBtn.addEventListener('click', () => {
            BusinessManager.serveBulkBuyer();
        });

        orderDiv.appendChild(serveBtn);
        container.appendChild(orderDiv);
    }

    parseEmojis(container);
}

function updateCheeseInventory() {
    const container = document.getElementById('sidebar-cheese-inventory-list');
    if (!container) return;

    // Show/hide the sidebar inventory section based on whether factory is unlocked
    const sidebarInventory = document.getElementById('sidebar-cheese-inventory');
    const factoryUnlocked = !document.querySelector('button[data-tab="tab-factory"]')?.classList.contains('locked');
    if (sidebarInventory) {
        sidebarInventory.style.display = factoryUnlocked ? 'block' : 'none';
    }

    // Generate signature from inventory counts
    const signature = CHEESE_CODES.map(code => `${code}:${state.inventory[code] || 0}`).join('|');
    if (signature === _lastInventorySignature) return;
    _lastInventorySignature = signature;

    container.innerHTML = '';

    const hasAnyCheese = CHEESE_CODES.some(code => (state.inventory[code] || 0) > 0);

    if (!hasAnyCheese) {
        container.innerHTML = '<p class="empty-inventory">No cheese collected yet. Start your factory! 🏭</p>';
        return;
    }

    const list = document.createElement('ul');
    list.className = 'cheese-inventory-list';

    CHEESE_CODES.forEach(code => {
        const count = state.inventory[code] || 0;
        if (count <= 0) return;

        const cheese = CHEESES[code];
        const item = document.createElement('li');
        item.className = 'cheese-inventory-item';
        item.innerHTML = `<span class="cheese-name">${cheese.name}</span><span class="cheese-count">${count}</span>`;
        list.appendChild(item);
    });

    container.appendChild(list);
    parseEmojis(container);
}