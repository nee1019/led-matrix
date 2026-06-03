document.addEventListener('DOMContentLoaded', () => {
    const libraryGrid = document.getElementById('library-grid');
    const rootStyle = document.documentElement.style;

    // ==========================================
    // State Management
    // ==========================================
    const AppState = {
        gridSize: 3,
        isGradientMode: false,
        primaryColor: { r: 0, g: 255, b: 102 },   // Default Green
        secondaryColor: { r: 255, g: 0, b: 85 },  // Default Red
        
        // Update CSS variables based on current state
        updateTheme() {
            const { r, g, b } = this.primaryColor;
            rootStyle.setProperty('--led-on-color', `rgb(${r}, ${g}, ${b})`);
        }
    };

    // ==========================================
    // Utilities
    // ==========================================
    const Utils = {
        hexToRgb(hex) {
            const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
            return result ? {
                r: parseInt(result[1], 16),
                g: parseInt(result[2], 16),
                b: parseInt(result[3], 16)
            } : null;
        },

        lerpColor(c1, c2, factor) {
            return {
                r: Math.round(c1.r + (c2.r - c1.r) * factor),
                g: Math.round(c1.g + (c2.g - c1.g) * factor),
                b: Math.round(c1.b + (c2.b - c1.b) * factor)
            };
        },

        dist(x1, y1, x2, y2) {
            return Math.sqrt((x1-x2)**2 + (y1-y2)**2);
        },

        map(val, min1, max1, min2, max2) {
            return min2 + (val - min1) * (max2 - min2) / (max1 - min1);
        },

        clamp(val, min, max) {
            return Math.max(min, Math.min(max, val));
        }
    };

    // ==========================================
    // Interaction Handlers
    // ==========================================
    function initInteractions() {
        // --- Tab Switcher Utility ---
        function setupTabGroup(containerId, callback) {
            const container = document.getElementById(containerId);
            if (!container) return;
            
            const tabs = container.querySelectorAll('.mode-tab');
            tabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    // UI Update
                    tabs.forEach(t => t.classList.remove('active'));
                    tab.classList.add('active');
                    // Logic Callback
                    callback(tab);
                });
            });
        }

        // --- Gradient Toggle (Color Mode) ---
        const secondarySection = document.getElementById('section-color-2');
        const primaryLabel = document.getElementById('label-color-1');

        setupTabGroup('color-mode-tabs', (tab) => {
            const mode = tab.dataset.mode;
            AppState.isGradientMode = (mode === 'gradient');

            if (AppState.isGradientMode) {
                secondarySection.classList.remove('hidden');
                if(primaryLabel) primaryLabel.innerText = "Start Color";
            } else {
                secondarySection.classList.add('hidden');
                if(primaryLabel) primaryLabel.innerText = "Selected Color";
                AppState.updateTheme(); // Reset to solid primary
            }
        });

        // --- Theme Mode Control (Dark/Light) ---
        setupTabGroup('theme-mode-tabs', (tab) => {
            const theme = tab.dataset.theme;
            if (theme === 'light') {
                document.body.classList.add('light-mode');
            } else {
                document.body.classList.remove('light-mode');
            }
        });

        // --- Grid Size Control ---
        setupTabGroup('size-mode-tabs', (tab) => {
            const newSize = parseInt(tab.dataset.size);
            if (newSize !== AppState.gridSize) {
                updateGridSize(newSize);
            }
        });

        // --- Cell Shape Control ---
        setupTabGroup('shape-mode-tabs', (tab) => {
            const shape = tab.dataset.shape;
            if (shape === 'circle') {
                libraryGrid.classList.add('shape-circle');
            } else {
                libraryGrid.classList.remove('shape-circle');
            }
        });

        // --- Color Pickers ---
        setupColorRow('color-row-1', (rgb) => {
            AppState.primaryColor = rgb;
            if (!AppState.isGradientMode) {
                AppState.updateTheme();
            }
        });

        setupColorRow('color-row-2', (rgb) => {
            AppState.secondaryColor = rgb;
        });
    }

    function setupColorRow(rowId, onColorSelect) {
        const container = document.getElementById(rowId);
        if (!container) return;

        const btns = container.querySelectorAll('.color-btn');
        btns.forEach(btn => {
            btn.addEventListener('click', () => {
                // Visual Selection
                btns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // State Update
                const colorHex = btn.dataset.color;
                const rgb = Utils.hexToRgb(colorHex);
                onColorSelect(rgb);
            });
        });
    }

    // ==========================================
    // Grid System
    // ==========================================
    let COLS = 3;
    let ROWS = 3;
    let animations = []; 

    function updateGridSize(size) {
        AppState.gridSize = size;
        COLS = size;
        ROWS = size;
        
        libraryGrid.innerHTML = '';
        animations = [];
        initLibrary();
    }

    // Short alias for effects code to use
    const dist = Utils.dist;
    const map = Utils.map;
    const clamp = Utils.clamp;

    // --- Effect Algorithms ---
    const effects = {
        // --- Row 1 ---
        'waveLR': {
            name: 'Wave LR (左右波动)',
            fn: (x, y, t) => {
                const val = Math.sin(x * 1.5 - t * 0.15);
                return map(val, -1, 1, 0, 1);
            }
        },
        'waveTB': {
            name: 'Wave TB (上下波动)',
            fn: (x, y, t) => {
                const val = Math.sin(y * 1.5 - t * 0.15);
                return map(val, -1, 1, 0, 1);
            }
        },
        'diagonal': {
            name: 'Diagonal (对角波动)',
            fn: (x, y, t) => {
                const val = Math.sin((x + y) * 1.2 - t * 0.15);
                return map(val, -1, 1, 0, 1);
            }
        },
        'spiral': {
            name: 'Spiral (螺旋)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const angle = Math.atan2(y - cy, x - cx);
                const r = dist(x, y, cx, cy);
                return Math.sin(angle * 3 + r - t * 0.2) > 0 ? 1 : 0.1;
            }
        },
        'checkerboard': {
            name: 'Checkerboard (棋盘格)',
            fn: (x, y, t) => {
                const phase = Math.floor(t * 0.1) % 2;
                return ((x + y) % 2 === phase) ? 1 : 0.05;
            }
        },
        'rain': {
            name: 'Rain (下雨)',
            fn: (x, y, t) => {
                // Random drop falling - slowed down
                // Modulus based on ROWS to cover full height
                // Add buffer so drops fall completely off screen
                const loopH = ROWS + 2; 
                const dropY = (t * 0.15 + x * 2.3) % loopH; 
                // Render drop at dropY (trail above)
                // y is row index. dropY is float position.
                // We want trail to be ABOVE the head.
                // If head is at dropY, we light up y if y is near dropY or slightly less
                // Let's use simple distance
                const distY = dropY - y; // positive if drop is below y (y is in trail)
                // Head at distY near 0. Trail at distY > 0.
                // dropY=0 (top). y=0. dist=0. Bright.
                // dropY=5. y=4. dist=1. Trail.
                
                // Allow distY to be slightly negative (approaching) for smoother entry?
                // Let's keep existing logic structure but adapt constants
                // Original: const distY = Math.abs(y - dropY + 1); 
                
                const d = Math.abs(y - (dropY - 1)); // Center around dropY-1
                return d < 0.8 ? 1 : 0;
            }
        },
        'hdr': {
            name: 'HDR (高动态范围)',
            fn: (x, y, t) => {
                // Breathing full brightness
                return (Math.sin(t * 0.1) + 1) / 2 * 0.5 + 0.5;
            }
        },

        // --- Row 2 ---
        'centerExpand': {
            name: 'Center Expand (中心扩散)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
                // Slow loop based on size
                const maxD = Math.ceil(COLS/2);
                const wave = (t * 0.05) % (maxD + 1); 
                // Smooth fade using gaussian-ish falloff
                const diff = Math.abs(d - wave);
                return Math.max(0, 1 - diff * 1.5);
            }
        },
        'implode': {
            name: 'Implode (向内收缩)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
                // Reverse
                const maxD = Math.ceil(COLS/2);
                const wave = maxD - ((t * 0.05) % (maxD + 1)); 
                const diff = Math.abs(d - wave);
                return Math.max(0, 1 - diff * 1.5);
            }
        },
        'xPulse': {
            name: 'X Pulse (X 脉冲)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                // Filter: Only Diagonals
                const isX = Math.abs(x - cx) === Math.abs(y - cy);
                if (!isX) return 0.05;
                
                // Distance
                const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
                
                const maxD = Math.ceil(COLS/2);
                const wave = (t * 0.05) % (maxD + 0.5); 
                
                const diff = Math.abs(d - wave);
                return diff < 0.4 ? 1 : 0.05;
            }
        },
        'fan': {
            name: 'Fan (风扇旋转)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const angle = Math.atan2(y - cy, x - cx);
                const rot = (t * 0.15) % (Math.PI * 2); 
                let a = angle + rot;
                while(a > Math.PI) a -= Math.PI*2;
                while(a < -Math.PI) a += Math.PI*2;
                return Math.abs(a) < 0.5 ? 1 : 0.1;
            }
        },
        'zip': {
            name: 'Zip (快速穿梭)',
            fn: (x, y, t) => {
                // Snake like movement - slowed down
                const idx = y * COLS + (y % 2 === 0 ? x : (COLS - 1 - x));
                const head = Math.floor(t * 0.2) % (ROWS * COLS);
                return idx === head ? 1 : Math.max(0, 1 - Math.abs(idx - head) * 0.3);
            }
        },
        'cornerShoot': {
            name: 'Corner Shoot (角落发射)',
            fn: (x, y, t) => {
                // From (0,0) to (N,N)
                const d = x + y; 
                // Max dist is (COLS-1) + (ROWS-1)
                const maxDist = COLS + ROWS;
                const wave = (t * 0.15) % maxDist; 
                return Math.abs(d - wave) < 0.8 ? 1 : 0;
            }
        },
        'waterfall': {
            name: 'Waterfall (瀑布)',
            fn: (x, y, t) => {
                // Pseudo-random streams per column
                // Use sine wave to create 'droplets' falling at different speeds
                const speed = 0.15;
                // Add column-based phase shift so they don't fall in unison
                // Changed to (y - t * speed) to make it fall DOWN instead of UP
                const yShift = y - t * speed + Math.sin(x * 100); 
                const val = Math.sin(yShift);
                return val > 0 ? val : 0.1;
            }
        },

        // --- Row 3 ---
        'topScan': {
            name: 'Top Scan (顶部扫描)',
            fn: (x, y, t) => {
                const scan = Math.floor(t * 0.1) % ROWS;
                return y === scan ? 1 : 0.05;
            }
        },
        'outerRing': {
            name: 'Outer Ring (外圈旋转)',
            fn: (x, y, t) => {
                // Generic Outer Ring Logic
                const isOuter = x === 0 || x === COLS - 1 || y === 0 || y === ROWS - 1;
                if (!isOuter) return 0.05;
                
                // Map perimeter to index
                let idx = 0;
                // Top: 0 to COLS-1
                if (y === 0) idx = x;
                // Right: COLS to COLS+ROWS-2
                else if (x === COLS - 1) idx = (COLS - 1) + y;
                // Bottom: 
                else if (y === ROWS - 1) idx = (COLS - 1) + (ROWS - 1) + (COLS - 1 - x);
                // Left:
                else if (x === 0) idx = (COLS - 1) * 2 + (ROWS - 1) + (ROWS - 1 - y);
                
                const perimeter = 2 * (COLS + ROWS) - 4;
                const active = Math.floor(t * 0.15) % perimeter;
                return idx === active ? 1 : 0.1;
            }
        },
        'centerPulse': {
            name: 'Center Pulse (中心脉冲)',
            fn: (x, y, t) => {
                const cx = Math.floor((COLS - 1) / 2);
                const cy = Math.floor((ROWS - 1) / 2);
                if (x === cx && y === cy) {
                    return (Math.sin(t * 0.3) + 1) / 2;
                }
                return 0.05;
            }
        },
        'crossBlink': {
            name: 'Cross Blink (十字闪烁)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const isCross = Math.abs(x - cx) < 0.5 || Math.abs(y - cy) < 0.5;
                const blink = Math.sin(t * 0.3) > 0;
                return (isCross && blink) ? 1 : 0.05;
            }
        },
        'cornersCycle': {
            name: 'Corners Cycle (四角循环)',
            fn: (x, y, t) => {
                // Detect corners
                let idx = -1;
                if (x==0 && y==0) idx = 0;
                if (x==COLS-1 && y==0) idx = 1;
                if (x==COLS-1 && y==ROWS-1) idx = 2;
                if (x==0 && y==ROWS-1) idx = 3;
                
                if (idx === -1) return 0;
                
                const active = Math.floor(t * 0.15) % 4;
                return idx === active ? 1 : 0.1;
            }
        },
        'xBlink': {
            name: 'X Blink (X 闪烁)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const isX = Math.abs(x - cx) === Math.abs(y - cy);
                const blink = Math.floor(t * 0.2) % 2 === 0;
                return (isX && blink) ? 1 : 0.05;
            }
        },
        'biDirect': {
            name: 'Bi-Direct (双向扫描)',
            fn: (x, y, t) => {
                // Even rows left, Odd rows right
                const dir = y % 2 === 0 ? 1 : -1;
                const val = Math.sin((x * dir) + t * 0.1);
                return map(val, -1, 1, 0, 1);
            }
        },

        // --- Row 4 ---
        'quincunx': {
            name: 'Quincunx (五点阵)',
            fn: (x, y, t) => {
                // Corners + Center
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const isCenter = Math.abs(x - cx) < 0.1 && Math.abs(y - cy) < 0.1;
                const isCorner = (x === 0 || x === COLS - 1) && (y === 0 || y === ROWS - 1);
                
                const isQ = isCenter || isCorner;
                const pulse = (Math.sin(t * 0.2) + 1) / 2;
                return isQ ? pulse : 0;
            }
        },
        'loadingBar': {
            name: 'Loading Bar (加载条)',
            fn: (x, y, t) => {
                const total = COLS * ROWS;
                const progress = Math.floor(t * 0.2) % (total + 1);
                const idx = y * COLS + x;
                return idx < progress ? 1 : 0.1;
            }
        },
        'target': {
            name: 'Target (瞄准)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const d = Math.max(Math.abs(x - cx), Math.abs(y - cy)); 
                // 0 is center, max is outer
                const maxD = Math.ceil(COLS/2);
                const active = Math.floor(t * 0.05) % maxD; 
                return Math.abs(d - active) < 0.5 ? 1 : 0.1;
            }
        },
        'defaultScan': {
            name: 'Default Scan (默认扫描)',
            fn: (x, y, t) => {
                // Left to right scan
                const scan = Math.floor(t * 0.1) % COLS;
                return x === scan ? 1 : 0.05;
            }
        },
        'fastScan': {
            name: 'Fast Scan (快速扫描)',
            fn: (x, y, t) => {
                const scan = Math.floor(t * 0.3) % COLS; // Faster
                return x === scan ? 1 : 0.05;
            }
        },
        'rotatingCircle': {
            name: 'Rotating Circle (旋转圆环)',
            fn: (x, y, t) => {
                 // Generic Rotating Circle
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const angle = Math.atan2(y - cy, x - cx);
                const r = dist(x, y, cx, cy);
                if (r < 0.5) return 0; // Skip center
                
                const wave = Math.sin(angle + t * 0.1);
                return map(wave, -1, 1, 0, 1);
            }
        },
        'fillUp': {
            name: 'Fill Up (填充)',
            fn: (x, y, t) => {
                // Fill from bottom up
                const level = (t * 0.1) % (ROWS + 1); // 0 to 3
                const invY = ROWS - 1 - y;
                return invY < level ? 1 : 0.05;
            }
        },

        // --- Row 5 ---
        'ripple': {
            name: 'Ripple (涟漪)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                const d = dist(x, y, cx, cy);
                const val = Math.sin(d * 2.0 - t * 0.15);
                return map(val, -1, 1, 0, 1);
            }
        },
        'arrowRight': {
            name: 'Arrow Right (右箭头)',
            fn: (x, y, t) => {
                // Dynamic Arrow >
                const cy = Math.floor(ROWS / 2);
                const shift = Math.floor(t * 0.08) % COLS;
                
                // Active condition: x matches the arrow equation relative to shift
                // The tip is at 'shift'. The wings are to the left.
                // x = shift - |y - cy|
                // Use modulo to wrap around
                const targetX = (shift - Math.abs(y - cy) + COLS) % COLS;
                
                return x === targetX ? 1 : 0.05;
            }
        },
        'arrowLeft': {
            name: 'Arrow Left (左箭头)',
            fn: (x, y, t) => {
                // Dynamic Arrow <
                const cy = Math.floor(ROWS / 2);
                // Move Left: shift decreases
                // We map time to a decreasing shift value
                const totalSteps = COLS;
                const step = Math.floor(t * 0.08);
                // (totalSteps - (step % totalSteps)) % totalSteps ensures 0..COLS-1 decreasing
                const shift = (totalSteps - (step % totalSteps)) % totalSteps;
                
                // Active condition: x matches arrow equation
                // The tip is at 'shift'. The wings are to the right.
                // x = shift + |y - cy|
                const targetX = (shift + Math.abs(y - cy)) % COLS;
                
                return x === targetX ? 1 : 0.05;
            }
        },
        'arrowDown': {
            name: 'Arrow Down (下箭头)',
            fn: (x, y, t) => {
                // Dynamic Arrow v — rotated Arrow Right by 90°
                const cx = Math.floor(COLS / 2);
                const shift = Math.floor(t * 0.08) % ROWS;
                const targetY = (shift - Math.abs(x - cx) + ROWS) % ROWS;
                return y === targetY ? 1 : 0.05;
            }
        },
        'arrowUp': {
            name: 'Arrow Up (上箭头)',
            fn: (x, y, t) => {
                // Dynamic Arrow ^ — rotated Arrow Left by 90°
                const cx = Math.floor(COLS / 2);
                const totalSteps = ROWS;
                const step = Math.floor(t * 0.08);
                const shift = (totalSteps - (step % totalSteps)) % totalSteps;
                const targetY = (shift + Math.abs(x - cx)) % ROWS;
                return y === targetY ? 1 : 0.05;
            }
        },
        'randomNoise': {
            name: 'Random Noise (随机噪点)',
            fn: (x, y, t) => {
                // Smooth transition noise
                const speed = 0.05;
                const t1 = Math.floor(t * speed);
                const t2 = t1 + 1;
                const mix = (t * speed) - t1; // 0.0 to 1.0 interpolation factor
                
                // Helper to get random value 0-1 for a specific time step
                const getNoise = (timeStep) => {
                    const seed = x * 37 + y * 13 + timeStep * 997;
                    const r = Math.sin(seed) * 10000;
                    return r - Math.floor(r);
                };
                
                const v1 = getNoise(t1);
                const v2 = getNoise(t2);
                
                // Interpolate
                return v1 * (1 - mix) + v2 * mix;
            }
        },
        'blink': {
            name: 'Blink (闪烁)',
            fn: (x, y, t) => {
                const on = Math.floor(t * 0.1) % 2 === 0;
                return on ? 1 : 0;
            }
        },
        'xoCustom': {
            name: 'X/O Custom (X/O 切换)',
            fn: (x, y, t) => {
                const cx = (COLS - 1) / 2; const cy = (ROWS - 1) / 2;
                // Switch between X and O
                const showX = Math.floor(t * 0.05) % 2 === 0;
                if (showX) {
                    // X
                    return (Math.abs(x - cx) === Math.abs(y - cy)) ? 1 : 0.05;
                } else {
                    // O (Outer Ring)
                    const isOuter = x === 0 || x === COLS - 1 || y === 0 || y === ROWS - 1;
                    return isOuter ? 1 : 0.05;
                }
            }
        }
    };

    // ==========================================
    // Init Library Logic
    // ==========================================
    function createMatrixDOM(effectKey) {
        // Create Card
        const card = document.createElement('div');
        card.classList.add('effect-card');

        // Create Matrix Container
        const matrix = document.createElement('div');
        matrix.classList.add('matrix');
        matrix.style.gridTemplateColumns = `repeat(${COLS}, 1fr)`;
        matrix.style.gridTemplateRows = `repeat(${ROWS}, 1fr)`;

        // Create Cells
        const cells = [];
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                const cell = document.createElement('div');
                cell.classList.add('cell');
                matrix.appendChild(cell);
                cells.push({ element: cell, x, y });
            }
        }

        // Create Label
        const label = document.createElement('div');
        label.classList.add('effect-name');
        
        const rawName = effects[effectKey].name;
        // Match "English Name (中文名称)" format
        const match = rawName.match(/^(.*)\s\((.*)\)$/);
        
        if (match) {
            label.innerHTML = `<div class="name-en">${match[1]}</div><div class="name-cn">${match[2]}</div>`;
        } else {
            label.innerText = rawName;
        }

        // Download button
        const downloadBtn = document.createElement('button');
        downloadBtn.classList.add('download-btn');
        downloadBtn.textContent = '\u2B07 Lottie';
        downloadBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (window.LottieExporter) {
                window.LottieExporter.exportEffect(effectKey, effects[effectKey].fn, {
                    cols: COLS,
                    rows: ROWS,
                    primaryColor: { ...AppState.primaryColor },
                    secondaryColor: { ...AppState.secondaryColor },
                    isGradientMode: AppState.isGradientMode,
                    isCircle: libraryGrid.classList.contains('shape-circle'),
                    isLightMode: document.body.classList.contains('light-mode')
                });
            }
        });

        const animation = {
            fn: effects[effectKey].fn,
            cells: cells,
            time: 0,
            isPlaying: false
        };

        card.addEventListener('mouseenter', () => {
            animation.isPlaying = true;
        });

        card.addEventListener('mouseleave', () => {
            animation.isPlaying = false;
        });

        // Assemble
        card.appendChild(matrix);
        card.appendChild(label);
        card.appendChild(downloadBtn);
        libraryGrid.appendChild(card);

        // Register animation
        animations.push(animation);
    }

    function initLibrary() {
        Object.keys(effects).forEach(key => {
            createMatrixDOM(key);
        });
    }

    // ==========================================
    // Animation Loop
    // ==========================================
    function update() {
        // Fallback for solid mode
        const solidColor = AppState.primaryColor;

        animations.forEach(anim => {
            if (anim.isPlaying) {
                anim.time += 1;
            }

            anim.cells.forEach(cell => {
                const brightness = anim.fn(cell.x, cell.y, anim.time);
                const b = clamp(brightness, 0, 1);
                
                if (b < 0.05) {
                    // Off state
                    cell.element.style.backgroundColor = 'var(--led-off-color)';
                    cell.element.style.boxShadow = 'none';
                } else {
                    let r, g, blue;

                    if (AppState.isGradientMode) {
                        // Per-row phase shift for gradient wave effect
                        // time factor controls speed, cell.y factor controls wave tightness
                        const phase = cell.y * 0.5; 
                        // Reverse direction: time - phase instead of time + phase
                        const mix = (Math.sin(anim.time * 0.05 - phase) + 1) / 2;
                        const blended = Utils.lerpColor(AppState.primaryColor, AppState.secondaryColor, mix);
                        r = blended.r;
                        g = blended.g;
                        blue = blended.b;
                    } else {
                        r = solidColor.r;
                        g = solidColor.g;
                        blue = solidColor.b;
                    }

                    // On state with calculated color and brightness
                    cell.element.style.backgroundColor = `rgba(${r}, ${g}, ${blue}, ${0.1 + b * 0.9})`;
                    // Glow effect
                    cell.element.style.boxShadow = `0 0 ${b * 10}px rgba(${r}, ${g}, ${blue}, ${b})`;
                }
            });
        });

        requestAnimationFrame(update);
    }

    // ==========================================
    // Boot
    // ==========================================
    initInteractions();
    initLibrary();
    update();

});