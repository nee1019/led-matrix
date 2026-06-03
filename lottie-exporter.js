/**
 * Lottie Exporter for LED Matrix Animations
 * Samples procedural fn(x, y, t) effects and bakes them into Lottie JSON keyframes.
 */
window.LottieExporter = (() => {
    'use strict';

    // ==========================================
    // Constants
    // ==========================================
    const CANVAS_SIZE = 200;
    const CELL_GAP = 6;
    const FPS = 30;
    const TICKS_PER_FRAME = 2; // Original ~60fps, Lottie 30fps

    // ==========================================
    // Cycle Period Map (ticks per full cycle)
    // Each function receives (cols, rows) and returns period in ticks
    // ==========================================
    const cyclePeriods = {
        // sin-based: 2π / speed
        waveLR:         () => Math.round(2 * Math.PI / 0.15),
        waveTB:         () => Math.round(2 * Math.PI / 0.15),
        diagonal:       () => Math.round(2 * Math.PI / 0.15),
        spiral:         () => Math.round(2 * Math.PI / 0.2),
        hdr:            () => Math.round(2 * Math.PI / 0.1),
        waterfall:      () => Math.round(2 * Math.PI / 0.15),
        centerPulse:    () => Math.round(2 * Math.PI / 0.3),
        crossBlink:     () => Math.round(2 * Math.PI / 0.3),
        quincunx:       () => Math.round(2 * Math.PI / 0.2),
        ripple:         () => Math.round(2 * Math.PI / 0.15),
        rotatingCircle: () => Math.round(2 * Math.PI / 0.1),
        biDirect:       () => Math.round(2 * Math.PI / 0.1),
        fan:            () => Math.round(2 * Math.PI / 0.15),

        // floor/mod-based: N / speed
        checkerboard:   ()     => Math.round(2 / 0.1),
        xBlink:         ()     => Math.round(2 / 0.2),
        blink:          ()     => Math.round(2 / 0.1),
        xoCustom:       ()     => Math.round(2 / 0.05),
        cornersCycle:   ()     => Math.round(4 / 0.15),

        // grid-size dependent
        rain:           (C, R) => Math.round((R + 2) / 0.15),
        centerExpand:   (C)    => Math.round((Math.ceil(C / 2) + 1) / 0.05),
        implode:        (C)    => Math.round((Math.ceil(C / 2) + 1) / 0.05),
        xPulse:         (C)    => Math.round((Math.ceil(C / 2) + 0.5) / 0.05),
        zip:            (C, R) => Math.round((R * C) / 0.2),
        cornerShoot:    (C, R) => Math.round((C + R) / 0.15),
        topScan:        (C, R) => Math.round(R / 0.1),
        outerRing:      (C, R) => Math.round((2 * (C + R) - 4) / 0.15),
        loadingBar:     (C, R) => Math.round((C * R + 1) / 0.2),
        target:         (C)    => Math.round(Math.ceil(C / 2) / 0.05),
        defaultScan:    (C)    => Math.round(C / 0.1),
        fastScan:       (C)    => Math.round(C / 0.3),
        fillUp:         (C, R) => Math.round((R + 1) / 0.1),
        arrowRight:     (C)    => Math.round(C / 0.08),
        arrowLeft:      (C)    => Math.round(C / 0.08),
        arrowDown:      (C, R) => Math.round(R / 0.08),
        arrowUp:        (C, R) => Math.round(R / 0.08),

        // no natural period
        randomNoise:    () => 120,
    };

    // ==========================================
    // Helpers
    // ==========================================
    function lerp(a, b, t) { return a + (b - a) * t; }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

    /**
     * Build optimised scalar keyframes (e.g. opacity 0-100).
     * Removes redundant intermediate keyframes where the value stays flat.
     */
    function buildScalarKF(data) {
        if (!data.length) return { a: 0, k: 0 };
        if (data.every(d => d.v === data[0].v)) return { a: 0, k: data[0].v };

        // Keep first, last, and every frame where value changes
        const opt = [data[0]];
        for (let i = 1; i < data.length - 1; i++) {
            if (data[i].v !== opt[opt.length - 1].v || data[i].v !== data[i + 1].v) {
                opt.push(data[i]);
            }
        }
        opt.push(data[data.length - 1]);

        return {
            a: 1,
            k: opt.map((d, i) => {
                const kf = { t: d.f, s: [d.v] };
                if (i < opt.length - 1) {
                    kf.i = { x: [0.833], y: [0.833] };
                    kf.o = { x: [0.167], y: [0.167] };
                }
                return kf;
            })
        };
    }

    /**
     * Build colour keyframes ([r,g,b,a] in 0-1 range).
     */
    function buildColorKF(data) {
        if (!data.length) return { a: 0, k: [0, 0, 0, 1] };
        const same = data.every(d =>
            Math.abs(d.v[0] - data[0].v[0]) < 0.002 &&
            Math.abs(d.v[1] - data[0].v[1]) < 0.002 &&
            Math.abs(d.v[2] - data[0].v[2]) < 0.002
        );
        if (same) return { a: 0, k: data[0].v };

        return {
            a: 1,
            k: data.map((d, i) => {
                const kf = { t: d.f, s: d.v };
                if (i < data.length - 1) {
                    kf.i = { x: [0.833], y: [0.833] };
                    kf.o = { x: [0.167], y: [0.167] };
                }
                return kf;
            })
        };
    }

    // ==========================================
    // Shape-group helpers
    // ==========================================
    function makeTransform() {
        return {
            ty: 'tr',
            p: { a: 0, k: [0, 0] },
            a: { a: 0, k: [0, 0] },
            s: { a: 0, k: [100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 }
        };
    }

    function makeRect(size, radius) {
        return {
            ty: 'rc', d: 1,
            s: { a: 0, k: [size, size] },
            p: { a: 0, k: [0, 0] },
            r: { a: 0, k: radius }
        };
    }

    // ==========================================
    // Drop Shadow (glow) Builder
    // ==========================================
    function buildDropShadow(glowData, colData, solidRGB, isGrad) {
        // Shadow colour: matches the on-colour
        let shadowColor;
        if (isGrad && colData.length) {
            shadowColor = buildColorKF(colData);
        } else {
            shadowColor = { a: 0, k: [solidRGB.r / 255, solidRGB.g / 255, solidRGB.b / 255, 1] };
        }

        // Animated opacity (0-255) and softness (blur radius)
        const opKF = buildScalarKF(glowData.map(d => ({ f: d.f, v: d.op })));
        const softKF = buildScalarKF(glowData.map(d => ({ f: d.f, v: d.sf })));

        return {
            ty: 25, nm: 'Drop Shadow', np: 8, ix: 1, en: 1,
            ef: [
                { ty: 2, nm: 'Shadow Color',  ix: 1, v: shadowColor },
                { ty: 0, nm: 'Opacity',        ix: 2, v: opKF },
                { ty: 0, nm: 'Direction',      ix: 3, v: { a: 0, k: 0 } },
                { ty: 0, nm: 'Distance',       ix: 4, v: { a: 0, k: 0 } },
                { ty: 0, nm: 'Softness',       ix: 5, v: softKF }
            ]
        };
    }

    // ==========================================
    // Layer Builders
    // ==========================================
    function buildCellLayer(idx, posX, posY, size, radius,
                            opData, fillData, glowData, solidRGB, isGrad, offRGB, frames) {
        const opacityProp = buildScalarKF(opData);
        const fillColorProp = buildColorKF(fillData);

        return {
            ddd: 0, ind: idx, ty: 4, nm: 'c', sr: 1,
            ks: {
                o: { a: 0, k: 100 },
                r: { a: 0, k: 0 },
                p: { a: 0, k: [posX, posY, 0] },
                a: { a: 0, k: [0, 0, 0] },
                s: { a: 0, k: [100, 100, 100] }
            },
            ao: 0,
            shapes: [
                {
                    ty: 'gr', nm: 'c',
                    it: [
                        makeRect(size, radius),
                        { ty: 'fl', c: fillColorProp, o: opacityProp, r: 1 },
                        makeTransform()
                    ]
                }
            ],
            ef: [buildDropShadow(glowData, fillData, solidRGB, isGrad)],
            ip: 0, op: frames, st: 0, bm: 0
        };
    }

    function buildBgLayer(idx, frames, hexColor) {
        const hs = CANVAS_SIZE / 2;
        return {
            ddd: 0, ind: idx, ty: 1, nm: 'bg', sr: 1,
            ks: {
                o: { a: 0, k: 100 },
                r: { a: 0, k: 0 },
                p: { a: 0, k: [hs, hs, 0] },
                a: { a: 0, k: [hs, hs, 0] },
                s: { a: 0, k: [100, 100, 100] }
            },
            ao: 0,
            sw: CANVAS_SIZE, sh: CANVAS_SIZE, sc: hexColor,
            ip: 0, op: frames, st: 0, bm: 0
        };
    }

    // ==========================================
    // Public: exportEffect
    // ==========================================
    function exportEffect(effectKey, effectFn, options) {
        const {
            cols, rows,
            primaryColor, secondaryColor,
            isGradientMode, isCircle, isLightMode
        } = options;

        // --- Period & frames ---
        const pFn = cyclePeriods[effectKey];
        const periodTicks = pFn ? pFn(cols, rows) : 60;
        const totalFrames = Math.max(2, Math.round(periodTicks / TICKS_PER_FRAME));

        // --- Layout ---
        const cellSize = Math.round((CANVAS_SIZE - CELL_GAP * (cols - 1)) / cols);
        const radius = isCircle ? Math.round(cellSize / 2) : 0;
        const offRGB = isLightMode ? [0.902, 0.902, 0.902] : [0.102, 0.102, 0.102];
        const bgHex = isLightMode ? '#f0f0f0' : '#000000';

        // --- Sample & build layers ---
        const layers = [];
        let idx = 1;

        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const posX = x * (cellSize + CELL_GAP) + cellSize / 2;
                const posY = y * (cellSize + CELL_GAP) + cellSize / 2;

                const opData = [];
                const fillData = [];
                const glowData = [];

                const onRGB = [primaryColor.r / 255, primaryColor.g / 255, primaryColor.b / 255];

                for (let frame = 0; frame < totalFrames; frame++) {
                    const t = frame * TICKS_PER_FRAME;
                    const b = clamp(effectFn(x, y, t), 0, 1);

                    if (b < 0.05) {
                        // Off: fully transparent
                        opData.push({ f: frame, v: 0 });
                        fillData.push({ f: frame, v: [...onRGB, 1] });
                    } else {
                        // On: semi-transparent on-colour (matches original rgba alpha)
                        opData.push({ f: frame, v: Math.round((0.1 + b * 0.9) * 100) });

                        if (isGradientMode) {
                            const phase = y * 0.5;
                            const mix = (Math.sin(t * 0.05 - phase) + 1) / 2;
                            fillData.push({
                                f: frame,
                                v: [
                                    lerp(primaryColor.r, secondaryColor.r, mix) / 255,
                                    lerp(primaryColor.g, secondaryColor.g, mix) / 255,
                                    lerp(primaryColor.b, secondaryColor.b, mix) / 255,
                                    1
                                ]
                            });
                        } else {
                            fillData.push({ f: frame, v: [...onRGB, 1] });
                        }
                    }

                    // Glow
                    glowData.push({
                        f: frame,
                        op: b < 0.05 ? 0 : Math.round(b * 255),
                        sf: b < 0.05 ? 0 : Math.round(b * 15)
                    });
                }

                layers.push(buildCellLayer(
                    idx++, posX, posY, cellSize, radius,
                    opData, fillData, glowData,
                    primaryColor, isGradientMode, offRGB, totalFrames
                ));
            }
        }

        // No background layer — transparent

        // --- Assemble Lottie JSON ---
        const lottie = {
            v: '5.7.1',
            fr: FPS,
            ip: 0,
            op: totalFrames,
            w: CANVAS_SIZE,
            h: CANVAS_SIZE,
            nm: effectKey,
            ddd: 0,
            assets: [],
            layers: layers
        };

        // --- Trigger download ---
        const blob = new Blob([JSON.stringify(lottie)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${effectKey}_${cols}x${rows}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    return { exportEffect };
})();
