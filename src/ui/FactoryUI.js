import { state } from '../core/GameState.js';
import { FactoryManager } from '../managers/FactoryManager.js';
import { CHEESES } from '../data/CheeseData.js';
import { formatTime } from '../core/Utils.js';
import { parseEmojis, parseEmojisInText } from '../core/EmojiUtils.js';

// --- State Cache ---
let _lastStructuralSignature = null;
let _lastFunds = -1;

export function updateFactoryUI() {
    const machineList = document.getElementById('factory-machine-list');
    const purchaseBtn = document.getElementById('purchase-machine-btn');
    if (!machineList) return;

    // 1. Generate STRUCTURAL signature (excludes timers to preserve dropdowns)
    const structuralSignature = state.factory.machines.map(m =>
        `${m.id}:${m.state}:${m.level}:${m.production.cheeseCode || ''}:${m.production.quantity}`
    ).join('|');

    // 2. Rebuild machine cards ONLY on structural changes (state transitions)
    if (structuralSignature !== _lastStructuralSignature) {
        machineList.innerHTML = '';

        state.factory.machines.forEach(machine => {
            const card = document.createElement('div');
            card.className = `machine-card machine-${machine.state}`;
            card.dataset.machineId = machine.id;

            switch (machine.state) {
                case 'constructing':
                    card.innerHTML = buildConstructingUI(machine);
                    break;
                case 'idle':
                    card.innerHTML = buildIdleUI(machine);
                    break;
                case 'producing':
                    card.innerHTML = buildProducingUI(machine);
                    break;
                case 'ready':
                    card.innerHTML = buildReadyUI(machine);
                    break;
            }

            parseEmojis(card);

            // Attach event listeners
            attachMachineListeners(card, machine);

            machineList.appendChild(card);
        });

        _lastStructuralSignature = structuralSignature;
    }

    // 3. Update timers, progress bars, and make-max buttons IN-PLACE (no DOM rebuild)
    state.factory.machines.forEach(machine => {
        const card = machineList.querySelector(`.machine-card[data-machine-id="${machine.id}"]`);
        if (!card) return;

        if (machine.state === 'constructing') {
            const timeSpan = card.querySelector('.build-time-value');
            if (timeSpan) timeSpan.textContent = formatTime(machine.buildTimeRemaining);

            const progressBar = card.querySelector('.progress-bar');
            if (progressBar && machine.buildTimeRemaining > 0) {
                // Calculate total build time from the machine's position
                const machineIndex = state.factory.machines.indexOf(machine);
                const totalBuildTime = FactoryManager.getBuildTime(machineIndex + 1);
                const progress = totalBuildTime > 0
                    ? ((totalBuildTime - machine.buildTimeRemaining) / totalBuildTime) * 100
                    : 0;
                progressBar.style.width = `${Math.min(100, Math.max(0, progress))}%`;
            }
        }

        if (machine.state === 'producing') {
            const timeSpan = card.querySelector('.prod-time-value');
            if (timeSpan) timeSpan.textContent = formatTime(machine.production.timeRemaining);

            const progressBar = card.querySelector('.progress-bar');
            if (progressBar && machine.production.totalTime > 0) {
                const progress = ((machine.production.totalTime - machine.production.timeRemaining) / machine.production.totalTime) * 100;
                progressBar.style.width = `${Math.min(100, Math.max(0, progress))}%`;
            }
        }

        // Update Make 1 and Make Max button text for idle machines (milk or cheese selection may have changed)
        if (machine.state === 'idle') {
            const make1Btn = card.querySelector('.make-1-btn');
            const makeMaxBtn = card.querySelector('.make-max-btn');
            const select = card.querySelector('.cheese-select');
            if (select) {
                const cheeseCode = select.value;
                const cheese = CHEESES[cheeseCode];
                const milkCost = cheese ? cheese.milkCost : 0;
                const maxBulk = FactoryManager.getMaxBulkSpace(machine.level);
                const maxAffordable = cheese ? Math.floor(state.resources.milk / milkCost) : 0;
                const makeMax = Math.min(maxBulk, maxAffordable);

                if (make1Btn) {
                    const newText1 = `Make 1 for ${milkCost}🥛`;
                    if (make1Btn.textContent !== newText1) {
                        make1Btn.textContent = newText1;
                    }
                }
                if (makeMaxBtn) {
                    const newTextMax = `Make ${makeMax} for ${milkCost * makeMax}🥛`;
                    if (makeMaxBtn.textContent !== newTextMax) {
                        makeMaxBtn.textContent = newTextMax;
                    }
                }
            }
        }
    });

    // 4. Update purchase button
    const n = state.factory.machines.length + 1;
    const cost = FactoryManager.getMachineCost(n);
    purchaseBtn.innerHTML = parseEmojisInText(`Build a new machine for ${cost}🪙`);
    purchaseBtn.disabled = state.resources.gold < cost;

    // 4b. Update upgrade button disabled states (funds may have changed without structural rebuild)
    state.factory.machines.forEach(machine => {
        const card = machineList.querySelector(`.machine-card[data-machine-id="${machine.id}"]`);
        if (!card) return;
        const upgradeBtn = card.querySelector('.machine-upgrade-btn');
        if (upgradeBtn && machine.state === 'idle' && machine.level < 3) {
            const upgradeCost = FactoryManager.getUpgradeCost(machine.level + 1);
            upgradeBtn.disabled = state.resources.factoryFunds < upgradeCost;
        }
    });

    // 5. Update factory funds display visibility
    const factoryFundsDisplay = document.getElementById('factory-funds-resource-display');
    const factoryUnlocked = !document.querySelector('button[data-tab="tab-factory"]')?.classList.contains('locked');
    if (factoryFundsDisplay) {
        factoryFundsDisplay.style.display = factoryUnlocked ? 'inline' : 'none';
    }
    const fundsSpan = document.getElementById('factory-funds-display');
    if (fundsSpan && state.resources.factoryFunds !== _lastFunds) {
        fundsSpan.textContent = Math.floor(state.resources.factoryFunds);
        _lastFunds = state.resources.factoryFunds;
    }

    // 6. Update factory tab badge (ready machines count)
    const readyCount = state.factory.machines.filter(m => m.state === 'ready').length;
    const badge = document.getElementById('factory-ready-badge');
    if (badge) {
        badge.textContent = readyCount > 0 ? readyCount : '';
        badge.style.display = readyCount > 0 ? 'block' : 'none';
    }
}

function buildConstructingUI(machine) {
    const machineIndex = state.factory.machines.indexOf(machine);
    const totalBuildTime = FactoryManager.getBuildTime(machineIndex + 1);
    const progress = totalBuildTime > 0
        ? ((totalBuildTime - machine.buildTimeRemaining) / totalBuildTime) * 100
        : 0;

    return `
        <div class="machine-header">
            <span class="machine-title">Machine lvl ${machine.level}</span>
            <span class="machine-state-badge state-constructing">🔧 Under Construction</span>
        </div>
        <div class="machine-body">
            <div class="stat-row">
                <span class="stat-label">Build Time Remaining</span>
                <span class="stat-value build-time-value">${formatTime(machine.buildTimeRemaining)}</span>
            </div>
            <div class="progress-container">
                <div class="progress-bar" style="width: ${Math.min(100, Math.max(0, progress))}%"></div>
            </div>
        </div>
    `;
}

function buildIdleUI(machine) {
    const availableCheeses = FactoryManager.getAvailableCheeses(machine);
    const maxBulk = FactoryManager.getMaxBulkSpace(machine.level);

    const optionsHtml = availableCheeses.map(code => {
        const c = CHEESES[code];
        const timeMins = Math.floor(c.baseTime / 60);
        return `<option value="${code}">${c.name} (${timeMins}m, ${c.milkCost}🥛)</option>`;
    }).join('');

    // Calculate max affordable for the first/default cheese option
    const defaultCheese = availableCheeses.length > 0 ? CHEESES[availableCheeses[0]] : null;
    const defaultMilkCost = defaultCheese ? defaultCheese.milkCost : 0;
    const defaultMaxAffordable = defaultCheese ? Math.floor(state.resources.milk / defaultCheese.milkCost) : 0;
    const defaultMakeMax = Math.min(maxBulk, defaultMaxAffordable);

    const upgradeCost = machine.level < 3 ? FactoryManager.getUpgradeCost(machine.level + 1) : 0;
    const canAffordUpgrade = state.resources.factoryFunds >= upgradeCost;
    const upgradeBtnHtml = machine.level < 3
        ? `<button class="machine-upgrade-btn action btn-yellow" data-machine-id="${machine.id}" ${!canAffordUpgrade ? 'disabled' : ''}>
               Upgrade for ${upgradeCost}⚙️
           </button>`
        : '<span class="max-level-badge">Max Level</span>';

    return `
        <div class="machine-header">
            <span class="machine-title">Machine lvl ${machine.level}</span>
            <span class="machine-state-badge state-idle">Space: ${maxBulk}</span>
        </div>
        <div class="machine-body">
            <div class="machine-controls">
                <select class="cheese-select" data-machine-id="${machine.id}">
                    ${optionsHtml}
                </select>
                <div class="button-group machine-action-buttons">
                    <button class="action btn-yellow make-1-btn" data-machine-id="${machine.id}">Make 1 for ${defaultMilkCost}🥛</button>
                    <button class="action btn-yellow make-max-btn" data-machine-id="${machine.id}">Make ${defaultMakeMax} for ${defaultMilkCost * defaultMakeMax}🥛</button>
                </div>
            </div>
            <div class="machine-footer-actions">
                ${upgradeBtnHtml}
            </div>
        </div>
    `;
}

function buildProducingUI(machine) {
    const cheese = CHEESES[machine.production.cheeseCode];
    const progress = machine.production.totalTime > 0
        ? ((machine.production.totalTime - machine.production.timeRemaining) / machine.production.totalTime) * 100
        : 0;

    return `
        <div class="machine-header">
            <span class="machine-title">Machine lvl ${machine.level}</span>
            <span class="machine-state-badge state-producing">⚙️ Producing</span>
        </div>
        <div class="machine-body">
            <div class="stat-row">
                <span class="stat-label">Making</span>
                <span class="stat-value">${machine.production.quantity}x ${cheese ? cheese.name : '???'}</span>
            </div>
            <div class="stat-row">
                <span class="stat-label">Time Remaining</span>
                <span class="stat-value prod-time-value">${formatTime(machine.production.timeRemaining)}</span>
            </div>
            <div class="progress-container">
                <div class="progress-bar" style="width: ${Math.min(100, Math.max(0, progress))}%"></div>
            </div>
        </div>
    `;
}

function buildReadyUI(machine) {
    const cheese = CHEESES[machine.production.cheeseCode];

    return `
        <div class="machine-header">
            <span class="machine-title">Machine lvl ${machine.level}</span>
            <span class="machine-state-badge state-ready">✅ Ready!</span>
        </div>
        <div class="machine-body">
            <div class="stat-row">
                <span class="stat-label">Ready to Collect</span>
                <span class="stat-value">${machine.production.quantity}x ${cheese ? cheese.name : '???'}</span>
            </div>
            <p class="collect-hint">Click to collect 🧀</p>
        </div>
    `;
}

function attachMachineListeners(card, machine) {
    // Collect (ready state) - click anywhere on card
    if (machine.state === 'ready') {
        card.addEventListener('click', () => {
            FactoryManager.collectCheese(machine.id);
        });
    }

    // Upgrade button (idle state)
    const upgradeBtn = card.querySelector('.machine-upgrade-btn');
    if (upgradeBtn) {
        upgradeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            FactoryManager.upgradeMachine(machine.id);
        });
    }

    // Make 1 button (idle state)
    const make1Btn = card.querySelector('.make-1-btn');
    if (make1Btn) {
        make1Btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const select = card.querySelector('.cheese-select');
            const cheeseCode = select ? select.value : 'A';
            FactoryManager.startProduction(machine.id, cheeseCode, 1);
        });
    }

    // Make Max button (idle state)
    const makeMaxBtn = card.querySelector('.make-max-btn');
    if (makeMaxBtn) {
        makeMaxBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const select = card.querySelector('.cheese-select');
            const cheeseCode = select ? select.value : 'A';
            const maxBulk = FactoryManager.getMaxBulkSpace(machine.level);
            const cheese = CHEESES[cheeseCode];
            // Calculate max affordable by milk
            const maxAffordable = cheese ? Math.floor(state.resources.milk / cheese.milkCost) : 0;
            const quantity = Math.min(maxBulk, maxAffordable);
            if (quantity > 0) {
                FactoryManager.startProduction(machine.id, cheeseCode, quantity);
            }
        });
    }

    // Cheese select change listener - update Make 1 and Make Max button text
    const select = card.querySelector('.cheese-select');
    if (select && machine.state === 'idle') {
        select.addEventListener('change', () => {
            const cheeseCode = select.value;
            const cheese = CHEESES[cheeseCode];
            const milkCost = cheese ? cheese.milkCost : 0;
            const maxBulk = FactoryManager.getMaxBulkSpace(machine.level);
            const maxAffordable = cheese ? Math.floor(state.resources.milk / milkCost) : 0;
            const makeMax = Math.min(maxBulk, maxAffordable);
            if (make1Btn) {
                make1Btn.textContent = `Make 1 for ${milkCost}🥛`;
            }
            if (makeMaxBtn) {
                makeMaxBtn.textContent = `Make ${makeMax} for ${milkCost * makeMax}🥛`;
            }
        });
    }
}