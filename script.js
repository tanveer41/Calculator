document.addEventListener('DOMContentLoaded', () => {
    'use strict';
    
    // ===== STATE MANAGEMENT =====
    const state = {
        expression: "",
        memory: 0,
        angleMode: 'DEG', // DEG, RAD, GRAD
        currentView: 'calc',
        history: [],
        convHistory: [],
        isScientific: false,
        shouldResetScreen: false,
        theme: localStorage.getItem('calculator-theme') || 'dark',
        hapticEnabled: 'vibrate' in navigator,
        lastResult: null
    };

    // ===== ELEMENTS CACHE =====
    const elements = {
        display: document.getElementById('display'),
        expressionPreview: document.getElementById('expression-preview'),
        historyPanel: document.getElementById('history-panel'),
        historyList: document.getElementById('history-list'),
        convHistoryList: document.getElementById('conv-history-list'),
        memoryValue: document.getElementById('memory-value'),
        modeIndicator: document.getElementById('mode-indicator'),
        toast: document.getElementById('toast'),
        haptics: document.getElementById('haptics'),
        
        // Converter elements
        convInput: document.getElementById('conv-input'),
        convOutput: document.getElementById('conv-output'),
        baseFrom: document.getElementById('base-from'),
        baseTo: document.getElementById('base-to'),
        
        // Time display
        currentTime: document.getElementById('current-time')
    };

    // ===== CONSTANTS =====
    const CONSTANTS = {
        PI: Math.PI,
        E: Math.E,
        PHI: 1.618033988749895,
        SQRT2: Math.SQRT2,
        SQRT3: Math.sqrt(3),
        GAMMA: 0.5772156649015329
    };

    // ===== INITIALIZATION =====
    function init() {
        // Set initial theme
        document.documentElement.setAttribute('data-theme', state.theme);
        updateThemeButton();
        
        // Initialize clock
        updateClock();
        setInterval(updateClock, 60000);
        
        // Load history from localStorage
        loadHistory();
        loadConvHistory();
        
        // Setup event listeners
        setupEventListeners();
        
        // Update memory display
        updateMemoryDisplay();
        
        // Check for PWA install
        checkPWAInstall();
        
        // Add CSS for pressed effect
        addPressedEffectStyle();
        
        console.log('Midnight Pro Calculator initialized successfully!');
    }

    // ===== EVENT LISTENERS SETUP =====
    function setupEventListeners() {
        // Theme toggle
        document.getElementById('theme-btn').addEventListener('click', toggleTheme);
        
        // History panel
        document.getElementById('history-btn').addEventListener('click', toggleHistoryPanel);
        document.getElementById('close-hist').addEventListener('click', toggleHistoryPanel);
        document.getElementById('clear-hist').addEventListener('click', clearHistory);
        document.getElementById('export-hist').addEventListener('click', exportHistory);
        
        // Tabs navigation
        document.querySelectorAll('.tab-btn').forEach(tab => {
            tab.addEventListener('click', () => switchView(tab.dataset.tab));
        });
        
        // Calculator buttons
        document.querySelectorAll('.keypad-grid').forEach(grid => {
            grid.addEventListener('click', handleButtonClick);
        });
        
        // Scientific mode buttons
        document.querySelectorAll('.sci-mode-btn').forEach(btn => {
            btn.addEventListener('click', () => setAngleMode(btn.dataset.mode));
        });
        
        // Memory buttons
        document.querySelectorAll('.memory-btn').forEach(btn => {
            btn.addEventListener('click', handleMemoryOperation);
        });
        
        // Constants buttons
        document.querySelectorAll('.constant-card').forEach(card => {
            card.addEventListener('click', () => insertConstant(card.dataset.const));
        });
        
        // Converter
        document.getElementById('do-convert').addEventListener('click', performConversion);
        document.getElementById('swap-bases').addEventListener('click', swapBases);
        document.getElementById('conv-clear').addEventListener('click', () => {
            elements.convInput.value = '';
            elements.convOutput.value = '';
        });
        document.getElementById('copy-conv-result').addEventListener('click', () => {
            copyToClipboard(elements.convOutput.value, 'Conversion result copied!');
        });
        
        // Quick actions
        document.getElementById('copy-btn').addEventListener('click', () => {
            copyToClipboard(elements.display.value, 'Result copied to clipboard!');
        });
        
        document.getElementById('paste-btn').addEventListener('click', pasteFromClipboard);
        document.getElementById('clear-btn').addEventListener('click', clearAll);
        document.getElementById('share-btn').addEventListener('click', shareResult);
        
        // Display clear
        document.getElementById('display-clear').addEventListener('click', clearExpression);
        
        // FAB menu
        const fabMain = document.getElementById('fab-main');
        const fabMenu = document.querySelector('.fab-menu');
        
        fabMain.addEventListener('click', () => {
            fabMenu.classList.toggle('show');
            fabMain.classList.toggle('open');
        });
        
        document.getElementById('copy-result').addEventListener('click', () => {
            copyToClipboard(elements.display.value, 'Result copied!');
            fabMenu.classList.remove('show');
        });
        
        document.getElementById('paste-value').addEventListener('click', () => {
            pasteFromClipboard();
            fabMenu.classList.remove('show');
        });
        
        document.getElementById('clear-all').addEventListener('click', () => {
            clearAll();
            fabMenu.classList.remove('show');
        });
        
        // Keyboard support
        document.addEventListener('keydown', handleKeyboardInput);
        
        // Touch feedback
        document.addEventListener('touchstart', () => {}, { passive: true });
        
        // Prevent zoom on double tap
        let lastTouchEnd = 0;
        document.addEventListener('touchend', (e) => {
            const now = Date.now();
            if (now - lastTouchEnd <= 300) {
                e.preventDefault();
            }
            lastTouchEnd = now;
        }, { passive: false });
        
        // Handle app install
        window.addEventListener('beforeinstallprompt', handleInstallPrompt);
    }

    // ===== CALCULATOR ENGINE =====
    function handleButtonClick(e) {
        const button = e.target.closest('.btn');
        if (!button) return;
        
        const value = button.dataset.val || button.dataset.key;
        if (!value) return;
        
        // Haptic feedback
        triggerHapticFeedback();
        
        // Visual feedback
        animateButtonPress(button);
        
        // Handle input
        handleInput(value);
    }

    function handleInput(value) {
        switch(value) {
            case 'clear':
                clearExpression();
                break;
            case 'backspace':
                backspace();
                break;
            case '=':
                evaluateExpression();
                break;
            case '±':
                toggleSign();
                break;
            case 'mc':
            case 'mr':
            case 'm+':
            case 'm-':
                handleMemoryOperation(value);
                break;
            default:
                insertValue(value);
                break;
        }
    }

    function insertValue(value) {
        if (state.shouldResetScreen) {
            state.expression = "";
            state.shouldResetScreen = false;
        }
        
        // Handle special functions
        switch(value) {
            case 'sin':
            case 'cos':
            case 'tan':
            case 'asin':
            case 'acos':
            case 'atan':
            case 'log':
            case 'ln':
            case 'exp':
            case 'sqrt':
            case 'cbrt':
                state.expression += value + '(';
                break;
            case '10^x':
                state.expression += '10^(';
                break;
            case 'e^x':
                state.expression += 'e^(';
                break;
            case 'yroot':
                state.expression += 'yroot(';
                break;
            case '^':
                state.expression += '^';
                break;
            case 'fact':
                state.expression += '!';
                break;
            case 'abs':
                state.expression += 'abs(';
                break;
            case 'mod':
                state.expression += 'mod(';
                break;
            case 'pi':
                state.expression += CONSTANTS.PI;
                break;
            case 'e':
                state.expression += CONSTANTS.E;
                break;
            case 'rand':
                state.expression += Math.random().toFixed(10);
                break;
            case 'hyp':
                state.expression += 'hyp(';
                break;
            case 'deg':
                state.expression += '°';
                break;
            case 'rad':
                state.expression += 'rad';
                break;
            default:
                state.expression += value;
                break;
        }
        
        updateDisplay();
    }

    function evaluateExpression() {
        if (!state.expression.trim()) return;
        
        try {
            let expression = state.expression;
            
            // Replace constants
            expression = expression.replace(/π/g, CONSTANTS.PI.toString());
            expression = expression.replace(/e/g, CONSTANTS.E.toString());
            expression = expression.replace(/φ/g, CONSTANTS.PHI.toString());
            
            // Replace power operator
            expression = expression.replace(/\^/g, '**');
            
            // Handle special functions
            expression = expression.replace(/sin\(/g, 'Math.sin(');
            expression = expression.replace(/cos\(/g, 'Math.cos(');
            expression = expression.replace(/tan\(/g, 'Math.tan(');
            expression = expression.replace(/asin\(/g, 'Math.asin(');
            expression = expression.replace(/acos\(/g, 'Math.acos(');
            expression = expression.replace(/atan\(/g, 'Math.atan(');
            expression = expression.replace(/log\(/g, 'Math.log10(');
            expression = expression.replace(/ln\(/g, 'Math.log(');
            expression = expression.replace(/exp\(/g, 'Math.exp(');
            expression = expression.replace(/sqrt\(/g, 'Math.sqrt(');
            expression = expression.replace(/cbrt\(/g, 'Math.cbrt(');
            expression = expression.replace(/abs\(/g, 'Math.abs(');
            expression = expression.replace(/mod\(/g, 'mod(');
            expression = expression.replace(/hyp\(/g, 'hyp(');
            expression = expression.replace(/yroot\(/g, 'yroot(');
            
            // Handle angle conversion
            if (state.angleMode === 'DEG') {
                expression = expression.replace(/Math\.sin\(([^)]+)\)/g, (match, angle) => {
                    return `Math.sin(${angle} * Math.PI / 180)`;
                });
                expression = expression.replace(/Math\.cos\(([^)]+)\)/g, (match, angle) => {
                    return `Math.cos(${angle} * Math.PI / 180)`;
                });
                expression = expression.replace(/Math\.tan\(([^)]+)\)/g, (match, angle) => {
                    return `Math.tan(${angle} * Math.PI / 180)`;
                });
            } else if (state.angleMode === 'GRAD') {
                expression = expression.replace(/Math\.sin\(([^)]+)\)/g, (match, angle) => {
                    return `Math.sin(${angle} * Math.PI / 200)`;
                });
                expression = expression.replace(/Math\.cos\(([^)]+)\)/g, (match, angle) => {
                    return `Math.cos(${angle} * Math.PI / 200)`;
                });
                expression = expression.replace(/Math\.tan\(([^)]+)\)/g, (match, angle) => {
                    return `Math.tan(${angle} * Math.PI / 200)`;
                });
            }
            
            // Custom functions
            const customFunctions = {
                mod: (a, b) => a % b,
                hyp: (a, b) => Math.sqrt(a * a + b * b),
                yroot: (x, y) => Math.pow(x, 1 / y)
            };
            
            // Evaluate
            const result = evalWithFunctions(expression, customFunctions);
            
            // Format result
            const formattedResult = formatResult(result);
            
            // Save to history
            addToHistory(state.expression, formattedResult);
            
            // Update state
            state.expression = formattedResult;
            state.lastResult = result;
            state.shouldResetScreen = true;
            
            // Update display
            updateDisplay();
            elements.expressionPreview.textContent = state.expression + ' =';
            
        } catch (error) {
            showError('Invalid expression');
            console.error('Evaluation error:', error);
        }
    }

    function evalWithFunctions(expression, functions) {
        const funcNames = Object.keys(functions).join('|');
        const regex = new RegExp(`(${funcNames})\\(([^)]+)\\)`, 'g');
        
        // Replace function calls
        expression = expression.replace(regex, (match, funcName, args) => {
            const argList = args.split(',').map(arg => {
                try {
                    return eval(arg);
                } catch {
                    return arg;
                }
            });
            return functions[funcName](...argList);
        });
        
        // Evaluate remaining expression
        return eval(expression);
    }

    function formatResult(value) {
        if (typeof value !== 'number' || !isFinite(value)) {
            throw new Error('Invalid result');
        }
        
        // Handle very large/small numbers
        if (Math.abs(value) > 1e12 || (Math.abs(value) < 1e-6 && value !== 0)) {
            return value.toExponential(8);
        }
        
        // Format decimal places
        const str = value.toString();
        if (str.includes('e')) {
            return str;
        }
        
        // Remove trailing zeros
        let formatted = parseFloat(value.toFixed(10)).toString();
        
        // If it's a whole number, remove decimal point
        if (formatted.endsWith('.0') || formatted.endsWith('.00')) {
            formatted = formatted.split('.')[0];
        }
        
        return formatted;
    }

    // ===== MEMORY OPERATIONS =====
    function handleMemoryOperation(operation) {
        const currentValue = parseFloat(elements.display.value) || 0;
        
        switch(operation) {
            case 'mc':
                state.memory = 0;
                break;
            case 'mr':
                state.expression = state.memory.toString();
                state.shouldResetScreen = true;
                break;
            case 'm+':
                state.memory += currentValue;
                break;
            case 'm-':
                state.memory -= currentValue;
                break;
        }
        
        updateMemoryDisplay();
        showToast(`Memory ${operation.toUpperCase()} executed`);
    }

    function updateMemoryDisplay() {
        elements.memoryValue.textContent = formatResult(state.memory);
    }

    // ===== DISPLAY FUNCTIONS =====
    function updateDisplay() {
        elements.display.value = state.expression || '0';
    }

    function clearExpression() {
        state.expression = "";
        state.shouldResetScreen = false;
        updateDisplay();
        elements.expressionPreview.textContent = "";
    }

    function clearAll() {
        clearExpression();
        state.memory = 0;
        updateMemoryDisplay();
        showToast('All cleared');
    }

    function backspace() {
        state.expression = state.expression.slice(0, -1);
        updateDisplay();
    }

    function toggleSign() {
        if (state.expression) {
            if (state.expression.startsWith('-')) {
                state.expression = state.expression.slice(1);
            } else {
                state.expression = '-' + state.expression;
            }
            updateDisplay();
        }
    }

    // ===== VIEW MANAGEMENT =====
    function switchView(view) {
        state.currentView = view;
        
        // Update active tab
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`.tab-btn[data-tab="${view}"]`).classList.add('active');
        
        // Update view sections
        document.querySelectorAll('.view-section').forEach(section => {
            section.classList.remove('active');
        });
        document.getElementById(`${view}-view`).classList.add('active');
        
        // Update angle mode indicator
        updateModeIndicator();
    }

    function setAngleMode(mode) {
        state.angleMode = mode.toUpperCase();
        
        // Update UI
        document.querySelectorAll('.sci-mode-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`.sci-mode-btn[data-mode="${mode}"]`).classList.add('active');
        
        updateModeIndicator();
        showToast(`Angle mode: ${state.angleMode}`);
    }

    function updateModeIndicator() {
        const modeDot = elements.modeIndicator.querySelector('.mode-dot');
        const modeText = elements.modeIndicator.querySelector('.mode-text');
        
        modeDot.className = 'mode-dot ' + state.angleMode.toLowerCase();
        modeText.textContent = state.angleMode;
    }

    // ===== HISTORY MANAGEMENT =====
    function addToHistory(expression, result) {
        const historyItem = {
            expression,
            result,
            timestamp: new Date().toISOString(),
            view: state.currentView
        };
        
        state.history.unshift(historyItem);
        
        // Keep only last 50 items
        if (state.history.length > 50) {
            state.history.pop();
        }
        
        updateHistoryUI();
        saveHistory();
    }

    function updateHistoryUI() {
        elements.historyList.innerHTML = state.history.map((item, index) => `
            <div class="history-item" data-index="${index}">
                <div class="history-expression">${item.expression}</div>
                <div class="history-result">= ${item.result}</div>
                <div class="history-time">${formatTime(item.timestamp)}</div>
            </div>
        `).join('');
        
        // Add click handlers
        elements.historyList.querySelectorAll('.history-item').forEach(item => {
            item.addEventListener('click', () => {
                const index = parseInt(item.dataset.index);
                const historyItem = state.history[index];
                state.expression = historyItem.expression;
                state.shouldResetScreen = true;
                updateDisplay();
                elements.expressionPreview.textContent = historyItem.expression + ' =';
                toggleHistoryPanel();
            });
        });
    }

    function clearHistory() {
        state.history = [];
        updateHistoryUI();
        saveHistory();
        showToast('History cleared');
    }

    function exportHistory() {
        const dataStr = JSON.stringify(state.history, null, 2);
        const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
        
        const exportFileDefaultName = `calculator-history-${new Date().toISOString().slice(0,10)}.json`;
        
        const linkElement = document.createElement('a');
        linkElement.setAttribute('href', dataUri);
        linkElement.setAttribute('download', exportFileDefaultName);
        linkElement.click();
        
        showToast('History exported');
    }

    // ===== CONVERTER FUNCTIONS =====
    function performConversion() {
        const value = elements.convInput.value.trim();
        const fromBase = parseInt(elements.baseFrom.value);
        const toBase = parseInt(elements.baseTo.value);
        
        if (!value) {
            showError('Please enter a value');
            return;
        }
        
        try {
            // Validate input
            const validChars = getValidCharsForBase(fromBase);
            const regex = new RegExp(`^[${validChars}]+$`, 'i');
            
            if (!regex.test(value)) {
                throw new Error(`Invalid Base-${fromBase} number`);
            }
            
            // Convert
            const decimalValue = parseInt(value, fromBase);
            const result = decimalValue.toString(toBase).toUpperCase();
            
            // Update output
            elements.convOutput.value = result;
            
            // Add to conversion history
            addToConvHistory(value, fromBase, result, toBase);
            
            // Update main display
            elements.display.value = result;
            elements.expressionPreview.textContent = `Base ${fromBase} → ${toBase}`;
            
            showToast('Conversion successful');
            
        } catch (error) {
            showError(error.message);
            elements.convOutput.value = '';
        }
    }

    function addToConvHistory(input, fromBase, output, toBase) {
        const convItem = {
            input,
            fromBase,
            output,
            toBase,
            timestamp: new Date().toISOString()
        };
        
        state.convHistory.unshift(convItem);
        
        if (state.convHistory.length > 10) {
            state.convHistory.pop();
        }
        
        updateConvHistoryUI();
        saveConvHistory();
    }

    function updateConvHistoryUI() {
        elements.convHistoryList.innerHTML = state.convHistory.map(item => `
            <div>
                ${item.input}<sub>${item.fromBase}</sub> → ${item.output}<sub>${item.toBase}</sub>
            </div>
        `).join('');
    }

    function swapBases() {
        const fromBase = elements.baseFrom.value;
        const toBase = elements.baseTo.value;
        
        elements.baseFrom.value = toBase;
        elements.baseTo.value = fromBase;
        
        // Swap input/output values
        const temp = elements.convInput.value;
        elements.convInput.value = elements.convOutput.value;
        elements.convOutput.value = temp;
    }

    function getValidCharsForBase(base) {
        switch(base) {
            case 2: return '01';
            case 8: return '0-7';
            case 10: return '0-9';
            case 16: return '0-9A-F';
            default: return '0-9';
        }
    }

    // ===== UTILITY FUNCTIONS =====
    function formatTime(isoString) {
        const date = new Date(isoString);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function updateClock() {
        const now = new Date();
        elements.currentTime.textContent = now.toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    }

    function insertConstant(constName) {
        if (state.shouldResetScreen) {
            state.expression = "";
            state.shouldResetScreen = false;
        }
        
        state.expression += CONSTANTS[constName.toUpperCase()];
        updateDisplay();
        
        showToast(`Constant ${constName} inserted`);
    }

    function copyToClipboard(text, message = 'Copied!') {
        navigator.clipboard.writeText(text).then(() => {
            showToast(message);
        }).catch(err => {
            showError('Failed to copy');
            console.error('Copy failed:', err);
        });
    }

    async function pasteFromClipboard() {
        try {
            const text = await navigator.clipboard.readText();
            if (state.shouldResetScreen) {
                state.expression = "";
                state.shouldResetScreen = false;
            }
            state.expression += text;
            updateDisplay();
            showToast('Pasted from clipboard');
        } catch (err) {
            showError('Failed to paste');
        }
    }

    function shareResult() {
        if (navigator.share) {
            navigator.share({
                title: 'Midnight Pro Calculator Result',
                text: `${state.expression} = ${elements.display.value}`,
                url: window.location.href
            }).catch(err => {
                console.log('Share cancelled:', err);
            });
        } else {
            copyToClipboard(elements.display.value, 'Result copied to clipboard!');
        }
    }

    // ===== THEME MANAGEMENT =====
    function toggleTheme() {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', state.theme);
        localStorage.setItem('calculator-theme', state.theme);
        updateThemeButton();
        showToast(`${state.theme === 'dark' ? 'Dark' : 'Light'} mode enabled`);
    }

    function updateThemeButton() {
        const themeBtn = document.getElementById('theme-btn');
        const icon = themeBtn.querySelector('i');
        icon.className = state.theme === 'dark' ? 'fas fa-moon' : 'fas fa-sun';
    }

    // ===== UI EFFECTS =====
    function animateButtonPress(button) {
        button.style.transform = 'scale(0.95)';
        button.style.opacity = '0.8';
        
        setTimeout(() => {
            button.style.transform = '';
            button.style.opacity = '';
        }, 150);
    }

    function addPressedEffectStyle() {
        const style = document.createElement('style');
        style.textContent = `
            .btn:active {
                transform: scale(0.95) !important;
                opacity: 0.8 !important;
            }
        `;
        document.head.appendChild(style);
    }

    function triggerHapticFeedback() {
        if (state.hapticEnabled && navigator.vibrate) {
            navigator.vibrate(10);
        }
    }

    function showToast(message, duration = 3000) {
        elements.toast.textContent = message;
        elements.toast.classList.add('show');
        
        setTimeout(() => {
            elements.toast.classList.remove('show');
        }, duration);
    }

    function showError(message) {
        const errorToast = elements.toast.cloneNode(true);
        errorToast.textContent = message;
        errorToast.style.background = 'var(--accent-danger)';
        errorToast.style.color = 'white';
        document.body.appendChild(errorToast);
        
        setTimeout(() => {
            errorToast.classList.add('show');
        }, 10);
        
        setTimeout(() => {
            errorToast.classList.remove('show');
            setTimeout(() => errorToast.remove(), 400);
        }, 3000);
    }

    function toggleHistoryPanel() {
        elements.historyPanel.classList.toggle('show');
    }

    // ===== KEYBOARD SUPPORT =====
    function handleKeyboardInput(e) {
        // Don't interfere with input fields
        if (e.target.tagName === 'INPUT' && e.target.id !== 'display') {
            return;
        }
        
        const keyMap = {
            'Enter': '=',
            '=': '=',
            'Escape': 'clear',
            'Delete': 'clear',
            'Backspace': 'backspace',
            '+': '+',
            '-': '-',
            '*': '*',
            '/': '/',
            '.': '.',
            '(': '(',
            ')': ')',
            '^': '^',
            '!': 'fact',
            'p': 'pi',
            'e': 'e'
        };
        
        // Number keys
        if (e.key >= '0' && e.key <= '9') {
            handleInput(e.key);
            e.preventDefault();
        }
        
        // Mapped keys
        else if (keyMap[e.key]) {
            handleInput(keyMap[e.key]);
            e.preventDefault();
        }
        
        // Function keys with Ctrl
        else if (e.ctrlKey) {
            switch(e.key) {
                case 'c':
                    copyToClipboard(elements.display.value);
                    e.preventDefault();
                    break;
                case 'v':
                    pasteFromClipboard();
                    e.preventDefault();
                    break;
                case 'h':
                    toggleHistoryPanel();
                    e.preventDefault();
                    break;
            }
        }
    }

    // ===== PWA FUNCTIONS =====
    let deferredPrompt;

    function handleInstallPrompt(e) {
        e.preventDefault();
        deferredPrompt = e;
        
        // Show install prompt
        const installPrompt = document.createElement('div');
        installPrompt.className = 'pwa-prompt';
        installPrompt.innerHTML = `
            <p>Install Midnight Pro Calculator for a better experience?</p>
            <button class="pwa-install">Install</button>
            <button class="pwa-dismiss">Not Now</button>
        `;
        
        document.body.appendChild(installPrompt);
        
        installPrompt.querySelector('.pwa-install').addEventListener('click', () => {
            deferredPrompt.prompt();
            deferredPrompt.userChoice.then(choiceResult => {
                if (choiceResult.outcome === 'accepted') {
                    showToast('App installed successfully!');
                }
                deferredPrompt = null;
                installPrompt.remove();
            });
        });
        
        installPrompt.querySelector('.pwa-dismiss').addEventListener('click', () => {
            installPrompt.remove();
        });
    }

    function checkPWAInstall() {
        if (window.matchMedia('(display-mode: standalone)').matches) {
            console.log('Running in standalone mode');
        }
    }

    // ===== LOCAL STORAGE =====
    function saveHistory() {
        localStorage.setItem('calculator-history', JSON.stringify(state.history));
    }

    function loadHistory() {
        const saved = localStorage.getItem('calculator-history');
        if (saved) {
            state.history = JSON.parse(saved);
            updateHistoryUI();
        }
    }

    function saveConvHistory() {
        localStorage.setItem('converter-history', JSON.stringify(state.convHistory));
    }

    function loadConvHistory() {
        const saved = localStorage.getItem('converter-history');
        if (saved) {
            state.convHistory = JSON.parse(saved);
            updateConvHistoryUI();
        }
    }

    // ===== START THE APP =====
    init();
});