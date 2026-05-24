/* ========================================
   CalorieLens — Application Logic
   ======================================== */

(function () {
    'use strict';

    // ── Constants ──
    const STORAGE_KEYS = {
        ENTRIES: 'calorielens_entries',
        SETTINGS: 'calorielens_settings',
    };

    const DEFAULT_SETTINGS = {
        calorieGoal: 2000,
        proteinGoal: 150,
        carbsGoal: 250,
        fatGoal: 65,
    };

    const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];

    // ── State ──
    let settings = loadSettings();
    let entries = loadEntries();
    let selectedMeal = 'breakfast';

    // ── DOM References ──
    const dom = {
        // Ring
        ringProgress: document.getElementById('ring-progress'),
        ringConsumed: document.getElementById('ring-consumed'),
        ringGoal: document.getElementById('ring-goal'),
        ringRemaining: document.getElementById('ring-remaining'),
        // Macros
        macroProtein: document.getElementById('macro-protein'),
        macroCarbs: document.getElementById('macro-carbs'),
        macroFat: document.getElementById('macro-fat'),
        barProtein: document.getElementById('bar-protein'),
        barCarbs: document.getElementById('bar-carbs'),
        barFat: document.getElementById('bar-fat'),
        // Form
        foodForm: document.getElementById('food-form'),
        foodName: document.getElementById('food-name'),
        foodCalories: document.getElementById('food-calories'),
        foodProtein: document.getElementById('food-protein'),
        foodCarbs: document.getElementById('food-carbs'),
        foodFat: document.getElementById('food-fat'),
        mealSelector: document.getElementById('meal-selector'),
        // Log
        mealSections: document.getElementById('meal-sections'),
        emptyState: document.getElementById('empty-state'),
        btnClearToday: document.getElementById('btn-clear-today'),
        // Weekly
        weeklyChart: document.getElementById('weekly-chart'),
        // Settings
        btnSettings: document.getElementById('btn-settings'),
        modalOverlay: document.getElementById('modal-overlay'),
        btnCloseModal: document.getElementById('btn-close-modal'),
        settingGoal: document.getElementById('setting-goal'),
        settingProtein: document.getElementById('setting-protein'),
        settingCarbs: document.getElementById('setting-carbs'),
        settingFat: document.getElementById('setting-fat'),
        btnSaveSettings: document.getElementById('btn-save-settings'),
        btnResetAll: document.getElementById('btn-reset-all'),
        // Header
        dateDisplay: document.getElementById('date-display'),
        // Toast
        toastContainer: document.getElementById('toast-container'),
    };

    // ── Helpers ──

    /** Get today's date as YYYY-MM-DD string */
    function getTodayKey() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    /** Get date key for a given Date object */
    function getDateKey(date) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    /** Generate a simple unique ID */
    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    }

    /** Animate a number from current to target */
    function animateNumber(element, target, duration = 600) {
        const start = parseInt(element.textContent) || 0;
        if (start === target) return;
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            // Ease-out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            const current = Math.round(start + (target - start) * eased);
            element.textContent = current;
            if (progress < 1) {
                requestAnimationFrame(update);
            }
        }

        requestAnimationFrame(update);
    }

    // ── localStorage ──

    function loadEntries() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.ENTRIES);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    function saveEntries() {
        localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries));
    }

    function loadSettings() {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
            return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
        } catch {
            return { ...DEFAULT_SETTINGS };
        }
    }

    function saveSettings() {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    }

    // ── Get Today's Entries ──

    function getTodayEntries() {
        const key = getTodayKey();
        return entries[key] || [];
    }

    function getEntriesForDate(dateKey) {
        return entries[dateKey] || [];
    }

    // ── Compute Totals ──

    function computeTotals(entryList) {
        return entryList.reduce(
            (acc, entry) => {
                acc.calories += entry.calories || 0;
                acc.protein += entry.protein || 0;
                acc.carbs += entry.carbs || 0;
                acc.fat += entry.fat || 0;
                return acc;
            },
            { calories: 0, protein: 0, carbs: 0, fat: 0 }
        );
    }

    // ── UI Updates ──

    function updateCalorieRing(totals) {
        const consumed = totals.calories;
        const goal = settings.calorieGoal;
        const circumference = 2 * Math.PI * 70; // r=70
        const percent = Math.min(consumed / goal, 1);
        const offset = circumference - percent * circumference;

        dom.ringProgress.style.strokeDasharray = circumference;
        dom.ringProgress.style.strokeDashoffset = offset;

        animateNumber(dom.ringConsumed, consumed);
        dom.ringGoal.textContent = goal;

        const remaining = Math.max(goal - consumed, 0);
        if (consumed > goal) {
            dom.ringRemaining.textContent = `${consumed - goal} over goal 🔥`;
            dom.ringRemaining.style.color = '#f87171';
            dom.ringProgress.style.stroke = '#f87171';
            dom.ringProgress.style.filter = 'drop-shadow(0 0 8px rgba(248,113,113,0.4))';
        } else {
            dom.ringRemaining.textContent = `${remaining} remaining`;
            dom.ringRemaining.style.color = '';
            dom.ringProgress.style.stroke = '';
            dom.ringProgress.style.filter = '';
        }
    }

    function updateMacros(totals) {
        dom.macroProtein.textContent = `${Math.round(totals.protein)}g`;
        dom.macroCarbs.textContent = `${Math.round(totals.carbs)}g`;
        dom.macroFat.textContent = `${Math.round(totals.fat)}g`;

        const proteinPct = Math.min((totals.protein / settings.proteinGoal) * 100, 100);
        const carbsPct = Math.min((totals.carbs / settings.carbsGoal) * 100, 100);
        const fatPct = Math.min((totals.fat / settings.fatGoal) * 100, 100);

        dom.barProtein.style.width = `${proteinPct}%`;
        dom.barCarbs.style.width = `${carbsPct}%`;
        dom.barFat.style.width = `${fatPct}%`;
    }

    function renderMealLog() {
        const todayEntries = getTodayEntries();
        const hasEntries = todayEntries.length > 0;

        dom.mealSections.classList.toggle('hidden', !hasEntries);
        dom.emptyState.classList.toggle('hidden', hasEntries);

        MEAL_TYPES.forEach((meal) => {
            const container = document.getElementById(`items-${meal}`);
            const calsLabel = document.getElementById(`cals-${meal}`);
            const mealEntries = todayEntries.filter((e) => e.meal === meal);

            container.innerHTML = '';

            let mealCals = 0;
            mealEntries.forEach((entry, idx) => {
                mealCals += entry.calories || 0;
                const item = createMealItemElement(entry, idx);
                container.appendChild(item);
            });

            calsLabel.textContent = `${mealCals} kcal`;
        });
    }

    function createMealItemElement(entry) {
        const div = document.createElement('div');
        div.className = 'meal-item';
        div.setAttribute('data-id', entry.id);

        const protein = entry.protein ? `<span><span class="macro-dot protein"></span>${Math.round(entry.protein)}g</span>` : '';
        const carbs = entry.carbs ? `<span><span class="macro-dot carbs"></span>${Math.round(entry.carbs)}g</span>` : '';
        const fat = entry.fat ? `<span><span class="macro-dot fat"></span>${Math.round(entry.fat)}g</span>` : '';

        div.innerHTML = `
            <div class="meal-item-left">
                <span class="meal-item-name">${escapeHtml(entry.name)}</span>
                <div class="meal-item-macros">${protein}${carbs}${fat}</div>
            </div>
            <div class="meal-item-right">
                <span class="meal-item-cals">${entry.calories} <small>kcal</small></span>
                <button class="btn-delete-item" title="Remove" aria-label="Remove ${escapeHtml(entry.name)}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
            </div>
        `;

        // Delete handler
        div.querySelector('.btn-delete-item').addEventListener('click', () => {
            deleteEntry(entry.id);
        });

        return div;
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }

    function renderWeeklyChart() {
        dom.weeklyChart.innerHTML = '';
        const today = new Date();
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

        // Get last 7 days
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            days.push(d);
        }

        // Find max to scale bars
        let maxCals = settings.calorieGoal;
        days.forEach((d) => {
            const dateEntries = getEntriesForDate(getDateKey(d));
            const totals = computeTotals(dateEntries);
            if (totals.calories > maxCals) maxCals = totals.calories;
        });

        days.forEach((d) => {
            const dateKey = getDateKey(d);
            const todayKey = getTodayKey();
            const isToday = dateKey === todayKey;
            const dateEntries = getEntriesForDate(dateKey);
            const totals = computeTotals(dateEntries);
            const heightPct = maxCals > 0 ? (totals.calories / maxCals) * 100 : 0;

            const dayDiv = document.createElement('div');
            dayDiv.className = 'chart-day';

            const barWrapper = document.createElement('div');
            barWrapper.className = 'chart-bar-wrapper';

            // Goal line (only on one bar for positioning — we'll use a relative approach)
            if (isToday) {
                const goalPct = (settings.calorieGoal / maxCals) * 100;
                const goalLine = document.createElement('div');
                goalLine.className = 'chart-goal-line';
                goalLine.style.bottom = `${goalPct}%`;

                const goalLabel = document.createElement('span');
                goalLabel.className = 'chart-goal-label';
                goalLabel.textContent = `Goal: ${settings.calorieGoal}`;
                goalLine.appendChild(goalLabel);
                barWrapper.appendChild(goalLine);
            }

            const bar = document.createElement('div');
            bar.className = `chart-bar${isToday ? ' today' : ''}${totals.calories === 0 ? ' empty' : ''}`;
            bar.style.height = `${Math.max(heightPct, 3)}%`;
            bar.setAttribute('data-value', `${totals.calories} kcal`);
            barWrapper.appendChild(bar);

            const label = document.createElement('span');
            label.className = `chart-label${isToday ? ' today' : ''}`;
            label.textContent = isToday ? 'Today' : dayNames[d.getDay()];

            dayDiv.appendChild(barWrapper);
            dayDiv.appendChild(label);
            dom.weeklyChart.appendChild(dayDiv);
        });
    }

    function updateDateDisplay() {
        const now = new Date();
        const options = { weekday: 'long', month: 'short', day: 'numeric' };
        dom.dateDisplay.textContent = now.toLocaleDateString('en-US', options);
    }

    function refreshUI() {
        const todayEntries = getTodayEntries();
        const totals = computeTotals(todayEntries);

        updateCalorieRing(totals);
        updateMacros(totals);
        renderMealLog();
        renderWeeklyChart();
    }

    // ── CRUD Operations ──

    function addEntry(entryData) {
        const key = getTodayKey();
        if (!entries[key]) {
            entries[key] = [];
        }
        const entry = {
            id: generateId(),
            name: entryData.name,
            calories: parseInt(entryData.calories) || 0,
            protein: parseFloat(entryData.protein) || 0,
            carbs: parseFloat(entryData.carbs) || 0,
            fat: parseFloat(entryData.fat) || 0,
            meal: entryData.meal,
            timestamp: Date.now(),
        };
        entries[key].push(entry);
        saveEntries();
        refreshUI();
        showToast(`${entry.name} added — ${entry.calories} kcal`, 'success');
    }

    function deleteEntry(entryId) {
        const key = getTodayKey();
        if (!entries[key]) return;
        const entry = entries[key].find((e) => e.id === entryId);
        entries[key] = entries[key].filter((e) => e.id !== entryId);
        if (entries[key].length === 0) {
            delete entries[key];
        }
        saveEntries();
        refreshUI();
        if (entry) {
            showToast(`${entry.name} removed`, 'error');
        }
    }

    function clearToday() {
        const key = getTodayKey();
        delete entries[key];
        saveEntries();
        refreshUI();
        showToast('Today\'s log cleared', 'error');
    }

    function resetAllData() {
        entries = {};
        settings = { ...DEFAULT_SETTINGS };
        localStorage.removeItem(STORAGE_KEYS.ENTRIES);
        localStorage.removeItem(STORAGE_KEYS.SETTINGS);
        populateSettingsModal();
        refreshUI();
        showToast('All data has been reset', 'error');
    }

    // ── Toast Notifications ──

    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const iconSvg =
            type === 'success'
                ? '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>'
                : '<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';

        toast.innerHTML = `${iconSvg}<span>${escapeHtml(message)}</span>`;
        dom.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'toastOut 0.3s ease forwards';
            toast.addEventListener('animationend', () => toast.remove());
        }, 2800);
    }

    // ── Settings Modal ──

    function openSettingsModal() {
        populateSettingsModal();
        dom.modalOverlay.classList.add('active');
    }

    function closeSettingsModal() {
        dom.modalOverlay.classList.remove('active');
    }

    function populateSettingsModal() {
        dom.settingGoal.value = settings.calorieGoal;
        dom.settingProtein.value = settings.proteinGoal;
        dom.settingCarbs.value = settings.carbsGoal;
        dom.settingFat.value = settings.fatGoal;
    }

    function handleSaveSettings() {
        settings.calorieGoal = parseInt(dom.settingGoal.value) || DEFAULT_SETTINGS.calorieGoal;
        settings.proteinGoal = parseInt(dom.settingProtein.value) || DEFAULT_SETTINGS.proteinGoal;
        settings.carbsGoal = parseInt(dom.settingCarbs.value) || DEFAULT_SETTINGS.carbsGoal;
        settings.fatGoal = parseInt(dom.settingFat.value) || DEFAULT_SETTINGS.fatGoal;
        saveSettings();
        refreshUI();
        closeSettingsModal();
        showToast('Settings saved!', 'success');
    }

    // ── Event Listeners ──

    function initEventListeners() {
        // Food form submission
        dom.foodForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const name = dom.foodName.value.trim();
            const calories = dom.foodCalories.value;

            if (!name || !calories) return;

            addEntry({
                name,
                calories,
                protein: dom.foodProtein.value,
                carbs: dom.foodCarbs.value,
                fat: dom.foodFat.value,
                meal: selectedMeal,
            });

            dom.foodForm.reset();
            dom.foodName.focus();

            // Re-select active meal button
            document.querySelectorAll('.meal-btn').forEach((btn) => btn.classList.remove('active'));
            document.querySelector(`.meal-btn[data-meal="${selectedMeal}"]`).classList.add('active');
        });

        // Meal selector buttons
        dom.mealSelector.addEventListener('click', (e) => {
            const btn = e.target.closest('.meal-btn');
            if (!btn) return;
            document.querySelectorAll('.meal-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            selectedMeal = btn.dataset.meal;
        });

        // Clear today
        dom.btnClearToday.addEventListener('click', () => {
            if (getTodayEntries().length === 0) return;
            if (confirm('Clear all of today\'s entries?')) {
                clearToday();
            }
        });

        // Settings
        dom.btnSettings.addEventListener('click', openSettingsModal);
        dom.btnCloseModal.addEventListener('click', closeSettingsModal);
        dom.btnSaveSettings.addEventListener('click', handleSaveSettings);

        // Close modal on overlay click
        dom.modalOverlay.addEventListener('click', (e) => {
            if (e.target === dom.modalOverlay) {
                closeSettingsModal();
            }
        });

        // Close modal on Escape
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeSettingsModal();
            }
        });

        // Reset all data
        dom.btnResetAll.addEventListener('click', () => {
            if (confirm('This will permanently delete ALL your data. Are you sure?')) {
                resetAllData();
                closeSettingsModal();
            }
        });
    }

    // ── Initialization ──

    function init() {
        updateDateDisplay();
        initEventListeners();
        refreshUI();

        // Add SVG gradient definition for the ring
        addRingGradient();
    }

    function addRingGradient() {
        const svg = dom.ringProgress.closest('svg');
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        gradient.setAttribute('id', 'ringGradient');
        gradient.setAttribute('x1', '0%');
        gradient.setAttribute('y1', '0%');
        gradient.setAttribute('x2', '100%');
        gradient.setAttribute('y2', '100%');

        const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop1.setAttribute('offset', '0%');
        stop1.setAttribute('stop-color', '#6366f1');

        const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop2.setAttribute('offset', '100%');
        stop2.setAttribute('stop-color', '#a855f7');

        gradient.appendChild(stop1);
        gradient.appendChild(stop2);
        defs.appendChild(gradient);
        svg.insertBefore(defs, svg.firstChild);

        dom.ringProgress.style.stroke = 'url(#ringGradient)';
    }

    // Boot
    document.addEventListener('DOMContentLoaded', init);
})();
