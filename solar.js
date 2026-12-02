// Un sistema solar chiquitín en ASCII, animado (página Personal).
// Órbitas vistas un poco inclinadas; cada planeta gira a su ritmo
// (más lento cuanto más lejos, como en la tercera ley de Kepler).
(function () {
    "use strict";
    const el = document.getElementById("solar");
    if (!el) return;

    const COLS = 47, ROWS = 13;
    const CX = (COLS - 1) / 2, CY = (ROWS - 1) / 2;
    const TILT = 0.42;   // los caracteres son más altos que anchos: achatamos las órbitas

    // radio (en columnas), carácter, ángulo inicial
    const PLANETS = [
        { r: 5,  ch: "o", a: 0.6 },
        { r: 10, ch: "o", a: 4.1, moon: true },
        { r: 16, ch: "O", a: 1.9 },
        { r: 22.5, ch: "0", a: 5.2 },
    ];
    PLANETS.forEach(p => { p.w = 0.9 * Math.pow(5 / p.r, 1.5); });

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const esc = c => c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === "&" ? "&amp;" : c;

    function render(t) {
        const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(" "));
        const kind = Array.from({ length: ROWS }, () => Array(COLS).fill(""));
        const put = (x, y, ch, k) => {
            x = Math.round(x); y = Math.round(y);
            if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
            grid[y][x] = ch; kind[y][x] = k;
        };

        // órbitas punteadas
        PLANETS.forEach(p => {
            const n = Math.round(p.r * 1.7);   // órbitas punteadas, con aire entre puntos
            for (let i = 0; i < n; i++) {
                const a = i / n * Math.PI * 2;
                const x = CX + Math.cos(a) * p.r, y = CY + Math.sin(a) * p.r * TILT;
                if (grid[Math.round(y)] && grid[Math.round(y)][Math.round(x)] === " ") put(x, y, "·", "orbit");
            }
        });

        // planetas (los que pasan "por detrás" del Sol quedan tapados)
        PLANETS.forEach(p => {
            const a = p.a + t * p.w;
            const x = CX + Math.cos(a) * p.r, y = CY + Math.sin(a) * p.r * TILT;
            const behindSun = Math.sin(a) < 0 && Math.abs(x - CX) < 2.2 && Math.abs(y - CY) < 1.2;
            if (!behindSun) put(x, y, p.ch, "planet");
            if (p.moon) {
                const m = t * 3.2;
                put(x + Math.cos(m) * 2, y + Math.sin(m) * 1, "'", "moon");
            }
        });

        // el Sol
        put(CX - 1, CY, "(", "sun"); put(CX, CY, "@", "sun"); put(CX + 1, CY, ")", "sun");

        el.innerHTML = grid.map((row, y) => row.map((ch, x) => {
            const k = kind[y][x];
            return k && k !== "orbit" ? `<span class="${k}">${esc(ch)}</span>` : esc(ch);
        }).join("")).join("\n");
    }

    if (reduce) { render(0); return; }

    let t = 0, last = performance.now(), visible = true;
    function tick(now) {
        t += Math.min(200, now - last) / 1000;
        last = now;
        render(t);
        if (visible) setTimeout(() => requestAnimationFrame(tick), 125);   // ~8 fps, a saltitos, como una terminal
    }
    if ("IntersectionObserver" in window) {
        new IntersectionObserver(e => {
            const was = visible;
            visible = e[0].isIntersecting;
            if (visible && !was) { last = performance.now(); requestAnimationFrame(tick); }
        }).observe(el);
    }
    requestAnimationFrame(tick);
})();
