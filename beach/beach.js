// /beach: collage pintado con ceras, animado (página aparte de la web académica).
// - Se pinta una vez en capas (fondo, cielo, mar, panel, palmeras).
// - Luego se anima: tortugas nadando (stop-motion), palmeras con brisa,
//   tiras de cielo que se deslizan y algún glitch de vez en cuando.
(function () {
    "use strict";
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* =====================================================================
       Utilidades: azar con semilla, ruido, colores
       ===================================================================== */
    function mulberry32(a) {
        return function () {
            a |= 0; a = a + 0x6D2B79F5 | 0;
            let t = Math.imul(a ^ a >>> 15, 1 | a);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    let rnd = mulberry32(44);
    const rr = (a, b) => a + rnd() * (b - a);
    const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;
    const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const mix = (a, b, t) => a + (b - a) * t;
    const mod = (a, n) => ((a % n) + n) % n;

    function hash2(x, y, s) {
        let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    const sm = t => t * t * (3 - 2 * t);
    // ruido periódico en x (para que el cielo se pueda deslizar sin cortes)
    function vnoise(x, y, period, s) {
        const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0);
        const xa = mod(x0, period), xb = mod(x0 + 1, period);
        const a = hash2(xa, y0, s), b = hash2(xb, y0, s), c = hash2(xa, y0 + 1, s), d = hash2(xb, y0 + 1, s);
        const t = a + (b - a) * fx, u = c + (d - c) * fx;
        return t + (u - t) * fy;
    }
    function fbmP(x, y, P, s) {
        let sum = 0, amp = .5, n = 0;
        for (let o = 0; o < 5; o++) {
            const f = 1 << o;
            sum += amp * vnoise(x * f, y * f, P * f, s + o);
            n += amp; amp *= .5;
        }
        return sum / n;
    }

    /* =====================================================================
       Pinceles: cera, líneas de tinta temblorosas
       ===================================================================== */
    function crayon(ctx, path, colors, o) {
        const [x0, y0, x1, y1] = o.box;
        const n = o.n || Math.round((x1 - x0) * (y1 - y0) / 25);
        const ang = o.angle ?? -1.2, spread = o.spread ?? .3;
        const pal = colors.map(hex);
        ctx.save();
        if (path) ctx.clip(path);
        if (o.base) { ctx.fillStyle = o.base; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
        for (let i = 0; i < n; i++) {
            const x = rr(x0, x1), y = rr(y0, y1);
            const [r, g, b] = pal[Math.floor(rnd() * pal.length)];
            ctx.strokeStyle = `rgba(${r},${g},${b},${rr(o.amin ?? .15, o.amax ?? .5)})`;
            ctx.lineWidth = rr(o.wmin ?? 1, o.wmax ?? 3.2);
            const a = ang + gauss() * spread, l = rr(o.lmin ?? 6, o.lmax ?? 24);
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
        }
        ctx.restore();
    }
    function wobblyLine(ctx, pts, w, color, passes = 2) {
        ctx.strokeStyle = color;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let p = 0; p < passes; p++) {
            ctx.lineWidth = w * (p ? .6 : 1);
            ctx.beginPath();
            pts.forEach(([x, y], i) => {
                const jx = x + gauss() * w * .5, jy = y + gauss() * w * .5;
                i ? ctx.lineTo(jx, jy) : ctx.moveTo(jx, jy);
            });
            ctx.stroke();
        }
    }
    function quadPts(ax, ay, cx, cy, bx, by, n) {
        const out = [];
        for (let i = 0; i <= n; i++) {
            const s = i / n, u = 1 - s;
            out.push([u * u * ax + 2 * u * s * cx + s * s * bx, u * u * ay + 2 * u * s * cy + s * s * by]);
        }
        return out;
    }
    function quad(x, y, w, h, j = 3) {
        const p = new Path2D();
        p.moveTo(x + gauss() * j, y + gauss() * j);
        p.lineTo(x + w + gauss() * j, y + gauss() * j);
        p.lineTo(x + w + gauss() * j, y + h + gauss() * j);
        p.lineTo(x + gauss() * j, y + h + gauss() * j);
        p.closePath();
        return p;
    }

    /* =====================================================================
       Capas: lienzos fuera de pantalla con su propia posición
       ===================================================================== */
    let DPR = Math.min(2, window.devicePixelRatio || 1);
    let LDPR = Math.min(1.5, DPR);   // las capas pintadas no necesitan tanta resolución
    let made = [];                   // lienzos creados, para liberarlos al salir de la página
    function layer(x, y, w, h) {
        x = Math.floor(x); y = Math.floor(y); w = Math.ceil(w); h = Math.ceil(h);
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(w * LDPR));
        c.height = Math.max(1, Math.round(h * LDPR));
        made.push(c);
        const ctx = c.getContext("2d");
        ctx.setTransform(LDPR, 0, 0, LDPR, -x * LDPR, -y * LDPR);   // se dibuja en coordenadas de la cabecera
        return { c, ctx, x, y, w, h };
    }
    function release() {
        made.forEach(c => { c.width = c.height = 0; });
        made = [];
    }
    const put = (ctx, L, dx = 0, dy = 0) => ctx.drawImage(L.c, L.x + dx, L.y + dy, L.w, L.h);

    /* =====================================================================
       Elementos dibujados
       ===================================================================== */
    function paintedSea(ctx, path, box) {
        crayon(ctx, path, ["#1f5fd8", "#2a7fe0", "#1d9bc4", "#3fb6c8", "#174bb8"], { box, angle: 0, spread: .08, lmin: 14, lmax: 50, base: "#2a78d6", amin: .25, amax: .6 });
        ctx.save(); ctx.clip(path);
        const [x0, y0, x1, y1] = box;
        for (let y = y0 + 8; y < y1; y += rr(8, 16)) {
            for (let k = 0; k < (x1 - x0) / 120; k++) {
                const x = rr(x0 - 40, x1), len = rr(30, 140);
                wobblyLine(ctx, quadPts(x, y, x + len / 2, y - rr(3, 8), x + len, y, 8), rr(1, 2.2), rnd() < .55 ? "rgba(255,255,255,.75)" : "rgba(15,30,120,.5)", 1);
            }
        }
        ctx.restore();
    }

    function illoPalm(ctx, o) {
        const R = o.R, ink = "#121418";
        const kx = o.bx + (o.cx - o.bx) * .3 + (o.bend || R * .3), ky = (o.by + o.cy) / 2;
        const spine = quadPts(o.bx, o.by, kx, ky, o.cx, o.cy, 40);
        const L1 = [], L2 = [];
        spine.forEach(([x, y], i) => {
            const j = Math.min(i, spine.length - 2);
            const tx = spine[j + 1][0] - spine[j][0], ty = spine[j + 1][1] - spine[j][1], l = Math.hypot(tx, ty);
            const hw = R * (.07 - .032 * i / 40);
            L1.push([x - ty / l * hw, y + tx / l * hw]); L2.push([x + ty / l * hw, y - tx / l * hw]);
        });
        const trunk = new Path2D();
        L1.forEach(([x, y], i) => i ? trunk.lineTo(x, y) : trunk.moveTo(x, y));
        [...L2].reverse().forEach(([x, y]) => trunk.lineTo(x, y));
        trunk.closePath();
        crayon(ctx, trunk, ["#b08a5c", "#8c6a44", "#c9a676", "#6e5236"], { box: [Math.min(o.bx, o.cx) - R * .2, o.cy - 10, Math.max(o.bx, o.cx) + R * .2, o.by + 10], base: "#a07e55", angle: .2, n: 2500, lmin: 4, lmax: 12 });
        wobblyLine(ctx, L1, o.w, ink); wobblyLine(ctx, L2, o.w, ink);
        for (let i = 3; i < 40; i += 3) {
            const a = L1[i], b = L2[i];
            wobblyLine(ctx, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + R * .014], b], o.w * .7, ink, 1);
        }
        const angles = [-2.95, -2.6, -2.25, -1.9, -1.55, -1.2, -.85, -.5, -.15, .22, 2.85];
        const leaves = new Path2D(), outlines = [];
        angles.forEach(a0 => {
            const a = a0 + gauss() * .08, L = R * rr(.9, 1.15);
            const dx = Math.cos(a), dy = Math.sin(a);
            const mx = o.cx + dx * L * .5, my = o.cy + dy * L * .5 - L * .2;
            const ex = o.cx + dx * L, ey = o.cy + dy * L * .5 + L * .36;
            const rach = quadPts(o.cx, o.cy, mx, my, ex, ey, 26);
            outlines.push({ pts: rach, w: o.w * 1.1 });
            for (let i = 2; i < rach.length - 1; i++) {
                const s = i / rach.length, [qx, qy] = rach[i];
                let tx = rach[i + 1][0] - qx, ty = rach[i + 1][1] - qy; const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
                const len = R * .34 * (1 - .7 * s) * rr(.85, 1.1), wid = R * .028 * (1 - .5 * s);
                for (const side of [1, -1]) {
                    const lx = -ty * side * .7 + tx * .55, ly = tx * side * .7 + ty * .55 + .7, ll = Math.hypot(lx, ly);
                    const ux = lx / ll, uy = ly / ll, px = -uy, py = ux;
                    const tipx = qx + ux * len, tipy = qy + uy * len;
                    const mx2 = qx + ux * len * .5, my2 = qy + uy * len * .5 + len * .08;
                    const leaf = new Path2D();
                    leaf.moveTo(qx, qy);
                    leaf.quadraticCurveTo(mx2 + px * wid, my2 + py * wid, tipx, tipy);
                    leaf.quadraticCurveTo(mx2 - px * wid, my2 - py * wid, qx, qy);
                    leaves.addPath(leaf);
                    if (rnd() < .55) outlines.push({ pts: quadPts(qx, qy, mx2 + px * wid, my2 + py * wid, tipx, tipy, 5), w: o.w * .55 });
                }
            }
        });
        const pad = R * 1.4;
        crayon(ctx, leaves, ["#2f8a3e", "#4fae55", "#7cc85e", "#1f6b35", "#a6d86a"], { box: [o.cx - pad, o.cy - pad * .7, o.cx + pad, o.cy + pad], base: "#3f9a49", angle: -.6, spread: .5, n: Math.round(9000 * (R / 300) ** 2) + 1500, lmin: 4, lmax: 14, amin: .3, amax: .7 });
        outlines.forEach(l => wobblyLine(ctx, l.pts, l.w, ink, 1));
    }

    function spraySun(ctx, cx, cy, r, halo) {
        const [hr, hg, hb] = hex(halo);
        const edge = a => r * (1 + .035 * Math.sin(a * 5 + 1) + .02 * Math.sin(a * 11));
        const k = (r / 45) ** 2;
        for (let i = 0; i < 9000 * k; i++) {
            const a = rnd() * 6.283, d = edge(a) * (1 + Math.abs(gauss()) * .32);
            ctx.fillStyle = `rgba(${hr},${hg},${hb},${rr(.08, .35)})`;
            ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr(1, 2), rr(1, 2));
        }
        for (let i = 0; i < 3500 * k; i++) {
            const a = rnd() * 6.283, d = edge(a) * (1 + Math.abs(gauss()) * .09);
            ctx.fillStyle = `rgba(${hr},${hg},${hb},${rr(.4, .9)})`;
            ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rr(1, 2.2), rr(1, 2.2));
        }
        ctx.fillStyle = "#fff";
        for (let i = 0; i < 20000 * k; i++) {
            const a = rnd() * 6.283, d = edge(a) * Math.sqrt(rnd()) * 1.01;
            ctx.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.4, 1.4);
        }
        ctx.beginPath(); ctx.arc(cx, cy, r * .93, 0, 6.283); ctx.fill();
        for (let i = 0; i < 60; i++) {
            const a = rnd() * 6.283, d = r * (1.15 + Math.pow(rnd(), 2) * 1.3), s = rr(.8, 3.5);
            ctx.fillStyle = `rgba(${hr},${hg},${hb},${rr(.5, 1)})`;
            ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, 0, 6.283); ctx.fill();
        }
    }

    function star(ctx, x, y, s, color) {
        ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.moveTo(x - s * .7, y); ctx.lineTo(x + s * .7, y);
        ctx.moveTo(x - s * .3, y - s * .3); ctx.lineTo(x + s * .3, y + s * .3); ctx.moveTo(x + s * .3, y - s * .3); ctx.lineTo(x - s * .3, y + s * .3); ctx.stroke();
    }

    /* --- tortuga vista desde arriba, con las aletas en distintas posturas --- */
    function turtlePose(s, a) {
        const p = new Path2D();
        p.ellipse(0, 0, s, s * .74, 0, 0, 6.283);
        p.ellipse(s * 1.22, 0, s * .3, s * .24, 0, 0, 6.283);
        const front = new Path2D();
        front.moveTo(s * .5, s * .45);
        front.quadraticCurveTo(s * .75, s * 1.35, -s * .35, s * 1.55);
        front.quadraticCurveTo(s * .05, s * 1.0, s * .05, s * .55);
        front.closePath();
        const rear = new Path2D();
        rear.moveTo(-s * .62, s * .45);
        rear.quadraticCurveTo(-s * .95, s * .9, -s * 1.15, s * .8);
        rear.quadraticCurveTo(-s * .95, s * .5, -s * .82, s * .3);
        rear.closePath();
        for (const k of [1, -1]) {
            p.addPath(front, new DOMMatrix().scale(1, k).translate(s * .3, s * .5).rotate(a * 57.3).translate(-s * .3, -s * .5));
            p.addPath(rear, new DOMMatrix().scale(1, k).translate(-s * .7, s * .4).rotate(-a * 35).translate(s * .7, -s * .4));
        }
        p.moveTo(-s * .95, -s * .1); p.lineTo(-s * 1.3, 0); p.lineTo(-s * .95, s * .1); p.closePath();
        return p;
    }
    // Se pintan de antemano varias posturas (y dos "versiones" de cera de cada una
    // para el efecto de dibujo animado a mano).
    const POSES = [-.4, -.2, .05, .3, .4, .2, -.05, -.3];
    function turtleSprites(s) {
        const size = Math.ceil(s * 4);
        const sets = [];
        for (let v = 0; v < 2; v++) {
            sets.push(POSES.map(a => {
                const c = document.createElement("canvas");
                c.width = c.height = Math.round(size * LDPR);
                made.push(c);
                const ctx = c.getContext("2d");
                ctx.setTransform(LDPR, 0, 0, LDPR, size / 2 * LDPR, size / 2 * LDPR);
                const p = turtlePose(s, a);
                crayon(ctx, p, ["#3f9a49", "#6cbf5a", "#2f7a3a", "#a6d86a"], { box: [-s * 1.5, -s * 1.8, s * 1.7, s * 1.8], base: "#4fae55", n: Math.round(900 * (s / 26) ** 2) + 120, lmin: 3, lmax: 9 });
                ctx.strokeStyle = "#121418"; ctx.lineWidth = 1.6; ctx.stroke(p);
                ctx.beginPath(); ctx.ellipse(gauss() * .6, gauss() * .6, s * .45, s * .32, 0, 0, 6.283);
                for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283; ctx.moveTo(Math.cos(t) * s * .45, Math.sin(t) * s * .32); ctx.lineTo(Math.cos(t) * s * .95, Math.sin(t) * s * .7); }
                ctx.lineWidth = 1.1; ctx.stroke();
                ctx.fillStyle = "#121418";
                ctx.beginPath(); ctx.arc(s * 1.35, s * .1, 1.6, 0, 6.3); ctx.arc(s * 1.35, -s * .1, 1.6, 0, 6.3); ctx.fill();
                return c;
            }));
        }
        return { sets, size };
    }

    /* =====================================================================
       Texturas de cera para el fondo de la página y los trozos de abajo
       ===================================================================== */
    function tile(base, colors, o = {}) {
        const T = 420, c = document.createElement("canvas");
        c.width = c.height = T;
        const t = c.getContext("2d");
        t.fillStyle = base; t.fillRect(0, 0, T, T);
        const pal = colors.map(hex), n = o.n || 5500, ang = o.angle ?? -1.1, spread = o.spread ?? .3;
        for (let i = 0; i < n; i++) {
            const x = rnd() * T, y = rnd() * T;
            const [r, g, b] = pal[Math.floor(rnd() * pal.length)];
            t.strokeStyle = `rgba(${r},${g},${b},${rr(o.amin ?? .25, o.amax ?? .6)})`;
            t.lineWidth = rr(1, 3.2);
            const a = ang + gauss() * spread, l = rr(o.lmin ?? 6, o.lmax ?? 24);
            const ex = Math.cos(a) * l, ey = Math.sin(a) * l;
            // se dibuja también al otro lado del borde para que la textura se repita sin cortes
            for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
                const x0 = x + dx, y0 = y + dy;
                if (Math.max(x0, x0 + ex) < -4 || Math.min(x0, x0 + ex) > T + 4 || Math.max(y0, y0 + ey) < -4 || Math.min(y0, y0 + ey) > T + 4) continue;
                t.beginPath(); t.moveTo(x0, y0); t.lineTo(x0 + ex, y0 + ey); t.stroke();
            }
        }
        const url = `url(${c.toDataURL()})`;
        c.width = c.height = 0;
        return url;
    }
    rnd = mulberry32(7);
    const bodyStyle = document.body.style;
    bodyStyle.setProperty("--paint-mint", tile("#e9f5f2", ["#ffffff", "#e6f4f0", "#d3ece8", "#f4fbf9", "#c4e4e3"], { amin: .3, amax: .7 }));
    bodyStyle.setProperty("--paint-teal", tile("#3ab7b9", ["#2bb3c0", "#56c49a", "#a9dd6a", "#1f9fb0"], { n: 7000, amin: .15, amax: .5 }));
    bodyStyle.setProperty("--paint-white", tile("#fbfdfc", ["#ffffff", "#eef6f4", "#e3efec"], { n: 4000, angle: 0, amin: .4, amax: .8 }));
    bodyStyle.setProperty("--paint-sea", tile("#2a78d6", ["#1f5fd8", "#2a7fe0", "#1d9bc4", "#3fb6c8", "#174bb8"], { n: 3500, angle: 0, spread: .08, lmin: 14, lmax: 50, amin: .25, amax: .6 }));

    /* =====================================================================
       La cabecera: composición, capas y animación
       ===================================================================== */
    const hero = document.getElementById("hero");
    const canvas = document.getElementById("collage");
    const titleEl = document.getElementById("hero-title");
    if (!hero || !canvas) return;
    const ctx = canvas.getContext("2d");

    let W = 0, H = 0, S = null;   // S = escena (capas + posiciones)

    function build() {
        release();
        DPR = Math.min(2, window.devicePixelRatio || 1);
        LDPR = Math.min(1.5, DPR);
        W = hero.clientWidth; H = hero.clientHeight;
        canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
        rnd = mulberry32(44);
        const mobile = W < 760;
        const tr = titleEl.getBoundingClientRect(), hr = hero.getBoundingClientRect();
        const titleRight = tr.right - hr.left, titleBottom = tr.bottom - hr.top;

        // --- posiciones (escritorio = la propuesta F; móvil = apilado) ---
        let L;
        if (!mobile) {
            const skyX = Math.max(W * .36, titleRight + 36);
            L = {
                lines: [[0, H * .47, W, H * .47], [W * .62, 0, W * .62, H], [W * .07, 0, W * .07, H]],
                sky: { x: skyX, y: H * .08, w: W * .76 - skyX, h: H * .38, strips: [.3, .3, .4], offs: [0, -18, 10] },
                sun: [W * .6, H * .19, H * .05],
                sea: [[W * .1, H * .55], [W * .68, H * .53], [W * .7, H * .93], [W * .09, H * .95]],
                panel: [W * .03, H * .6, W * .16, H * .3],
                palms: [
                    { bx: W * .86, by: H + 30, cx: W * .78, cy: H * .24, R: H * .34, bend: H * .12, w: 2 },
                    { bx: W * .98, by: H + 30, cx: W * .95, cy: H * .5, R: H * .24, bend: H * .04, w: 1.8 },
                ],
                star: [W * .3, H * .07, 22],
                turtles: [30, 14],
            };
        } else {
            const top = titleBottom + 28;
            L = {
                lines: [[0, H * .56, W, H * .56], [W * .72, 0, W * .72, H], [W * .06, 0, W * .06, H]],
                sky: { x: W * .06, y: top, w: W * .66, h: H * .54 - top, strips: [.34, .3, .36], offs: [0, -10, 6] },
                sun: [W * .5, top + (H * .54 - top) * .38, H * .035],
                sea: [[W * .04, H * .6], [W * .96, H * .58], [W * .97, H * .96], [W * .03, H * .97]],
                panel: null,
                palms: [{ bx: W * 1.0, by: H + 20, cx: W * .86, cy: H * .3, R: H * .22, bend: H * .06, w: 1.6 }],
                star: [W * .86, H * .07, 16],
                turtles: [22, 11],
            };
        }

        // --- fondo: lavado menta + retícula azul a mano ---
        const bg = layer(0, 0, W, H);
        crayon(bg.ctx, null, ["#ffffff", "#e6f4f0", "#d3ece8", "#f4fbf9", "#c4e4e3"], { box: [0, 0, W, H], base: "#e9f5f2", n: W * H / 32, angle: -1.1, amin: .3, amax: .7 });
        L.lines.forEach(([a, b, c, d]) => wobblyLine(bg.ctx, [[a, b], [(a + c) / 2 + gauss() * 3, (b + d) / 2 + gauss() * 3], [c, d]], 2, "rgba(31,63,214,.8)", 1));

        // --- cielo: textura de nubes que se puede deslizar ---
        const sk = L.sky, CELL = 70;
        const TW = Math.ceil(sk.w * 2 / CELL) * CELL, TH = Math.ceil(sk.h);
        const tex = document.createElement("canvas");
        tex.width = TW; tex.height = TH;
        const tctx = tex.getContext("2d"), im = tctx.createImageData(TW, TH), d = im.data;
        const P = TW / CELL;
        for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
            const i = (y * TW + x) * 4, v = y / TH;
            const n = fbmP(x / CELL, y / 45, P, 23);
            const a = Math.min(1, Math.max(0, (n - .56) / .08));
            d[i] = mix(40 + 70 * v, 250, a); d[i + 1] = mix(120 + 60 * v, 250, a); d[i + 2] = mix(220 + 25 * v, 252, a); d[i + 3] = 255;
        }
        tctx.putImageData(im, 0, 0);

        // --- sol de spray (capa aparte, encima del cielo) ---
        const [sx, sy, sr] = L.sun;
        const sun = layer(sx - sr * 3, sy - sr * 3, sr * 6, sr * 6);
        spraySun(sun.ctx, sx, sy, sr, "#ff4a1c");

        // --- mar ---
        const seaPath = new Path2D();
        L.sea.forEach(([x, y], i) => i ? seaPath.lineTo(x, y) : seaPath.moveTo(x, y));
        seaPath.closePath();
        const xs = L.sea.map(p => p[0]), ys = L.sea.map(p => p[1]);
        const seaBox = [Math.min(...xs) - 4, Math.min(...ys) - 4, Math.max(...xs) + 4, Math.max(...ys) + 4];
        const sea = layer(seaBox[0], seaBox[1], seaBox[2] - seaBox[0], seaBox[3] - seaBox[1]);
        paintedSea(sea.ctx, seaPath, seaBox);

        // --- panel turquesa con código (solo escritorio) ---
        let panel = null;
        if (L.panel) {
            const [px, py, pw, ph] = L.panel;
            panel = layer(px - 8, py - 8, pw + 16, ph + 16);
            crayon(panel.ctx, quad(px, py, pw, ph, 3), ["#2bb3c0", "#56c49a", "#a9dd6a", "#1f9fb0"], { box: [px - 8, py - 8, px + pw + 8, py + ph + 8], base: "#3ab7b9", n: pw * ph / 12 });
            panel.ctx.fillStyle = "#10131a";
            panel.ctx.font = '11px "IBM Plex Mono", monospace';
            ["while (tide) {", "  drift(&home);", "}", "", "0x2A6FE0"].forEach((l, i) => panel.ctx.fillText(l, px + W * .015, py + ph * .2 + i * 17));
        }

        // --- palmeras (cada una en su capa, para mecerlas) ---
        const palms = L.palms.map((p, i) => {
            const x0 = Math.min(p.cx - p.R * 1.35, p.bx - p.R * .2), y0 = p.cy - p.R * .8;
            const x1 = Math.min(W + 30, Math.max(p.cx + p.R * 1.35, p.bx + p.R * .2));
            const Lp = layer(x0, y0, x1 - x0, H + 30 - y0);
            rnd = mulberry32(100 + i);
            illoPalm(Lp.ctx, p);
            return { L: Lp, bx: p.bx, by: p.by, phase: i * 1.7 };
        });

        // --- tortugas ---
        const big = turtleSprites(L.turtles[0]), small = turtleSprites(L.turtles[1]);
        const cx = (seaBox[0] + seaBox[2]) / 2, cy = (seaBox[1] + seaBox[3]) / 2;
        const turtles = [
            { x: cx, y: cy, a: -.4, v: 0, spr: big, s: L.turtles[0], target: null, frame: 0 },
            { x: cx - 80, y: cy + 40, a: -.2, v: 0, spr: small, s: L.turtles[1], frame: 3 },
        ];

        S = { L, bg, tex, TW, sun, sea, seaPath, seaBox, panel, palms, turtles, bubbles: [], small, smallS: L.turtles[1] };
        placeNote(mobile);
        updateCount();
        canvas.classList.add("ready");
    }

    /* --- movimiento de las tortugas --- */
    const mouse = { x: null, y: null, inSea: false };
    hero.addEventListener("pointermove", e => {
        if (!S) return;
        const r = hero.getBoundingClientRect();
        mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
        mouse.inSea = pointIn(S.seaPath, mouse.x, mouse.y);
        hero.style.cursor = mouse.inSea ? "pointer" : "";
    });
    hero.addEventListener("pointerleave", () => { mouse.inSea = false; });
    const probe = document.createElement("canvas").getContext("2d");
    const pointIn = (path, x, y) => probe.isPointInPath(path, x, y);

    /* --- easter egg: cada click en el mar trae una tortuga nueva --- */
    const MAX_TURTLES = 14;
    const note = document.getElementById("note");
    const countEl = document.getElementById("turtle-count");
    function placeNote(mobile) {
        if (!note) return;
        const pieces = document.querySelector(".pieces");
        if (mobile && note.parentNode === hero && pieces) {
            pieces.parentNode.insertBefore(note, pieces);
            note.classList.add("note-flow");
        } else if (!mobile && note.parentNode !== hero) {
            hero.appendChild(note);
            note.classList.remove("note-flow");
        }
    }
    function updateCount() {
        if (!countEl || !S) return;
        const n = S.turtles.length;
        let msg = `turtles in the sea: ${n}`;
        if (n >= MAX_TURTLES) msg += " · the sea is full. the turtles thank you 🐢";
        else if (n >= 10) msg += " · ok, this is getting serious";
        else if (n >= 5) msg += " · a turtle train!";
        countEl.textContent = msg;
    }
    hero.addEventListener("click", e => {
        if (!S) return;
        const r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        if (!pointIn(S.seaPath, x, y)) return;
        for (let i = 0; i < 7; i++) S.bubbles.push({ x: x + (Math.random() - .5) * 24, y: y + (Math.random() - .5) * 12, r: 2 + Math.random() * 4, life: Math.random() * 500 });
        if (S.turtles.length >= MAX_TURTLES) { updateCount(); return; }
        S.turtles.push({ x, y, a: Math.random() * 6.283, v: 0, spr: S.small, s: S.smallS, frame: Math.random() * 8 });
        updateCount();
        if (reduceMotion) frame(performance.now());
    });

    function randomSeaPoint() {
        const [x0, y0, x1, y1] = S.seaBox;
        for (let k = 0; k < 20; k++) {
            const x = mix(x0, x1, .12 + Math.random() * .76), y = mix(y0, y1, .15 + Math.random() * .7);
            if (pointIn(S.seaPath, x, y)) return { x, y };
        }
        return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
    }

    function steer(t, goal, dt, maxV, turn) {
        const dx = goal.x - t.x, dy = goal.y - t.y, dist = Math.hypot(dx, dy);
        const want = Math.atan2(dy, dx);
        let da = mod(want - t.a + Math.PI, Math.PI * 2) - Math.PI;
        t.a += Math.max(-turn * dt, Math.min(turn * dt, da));
        const v = Math.min(maxV, dist * .0012) * (1 - Math.min(1, Math.abs(da) / 2.5) * .6);
        t.v = mix(t.v, v, .05);
        t.x += Math.cos(t.a) * t.v * dt;
        t.y += Math.sin(t.a) * t.v * dt;
        return dist;
    }

    function updateTurtles(dt, now) {
        const mom = S.turtles[0];
        const k = H / 900;
        if (mouse.inSea) mom.target = { x: mouse.x, y: mouse.y };
        else if (!mom.target || mom.target.fromMouse) mom.target = randomSeaPoint();
        if (mouse.inSea) mom.target.fromMouse = true;
        const dist = steer(mom, mom.target, dt, .045 * k, .0016);
        if (!mouse.inSea && dist < 30) mom.target = randomSeaPoint();
        // cada tortuga sigue a la de delante: un trenecito
        for (let i = 1; i < S.turtles.length; i++) {
            const lead = S.turtles[i - 1], t = S.turtles[i];
            const gap = i === 1 ? mom.s * 3.2 : (lead.s + t.s) * 1.8;
            const behind = { x: lead.x - Math.cos(lead.a) * gap, y: lead.y - Math.sin(lead.a) * gap + (i === 1 ? 10 : 0) };
            steer(t, behind, dt, .06 * k, .0022);
        }
        // que no se salgan del mar
        for (const t of S.turtles) {
            if (!pointIn(S.seaPath, t.x, t.y)) {
                const [x0, y0, x1, y1] = S.seaBox;
                t.x = Math.max(x0 + 30, Math.min(x1 - 30, t.x));
                t.y = Math.max(y0 + 30, Math.min(y1 - 30, t.y));
            }
            // aletas: stop-motion a ~8 fps, más rápido cuanto más rápido nada
            t.frame += dt * (.004 + Math.max(0, t.v) * .12);
            if (!Number.isFinite(t.frame)) t.frame = 0;
        }
        // burbujitas
        if (Math.random() < dt * .0012) {
            const t = S.turtles[Math.floor(Math.random() * S.turtles.length)];
            S.bubbles.push({ x: t.x + Math.cos(t.a) * t.s * 1.4, y: t.y + Math.sin(t.a) * t.s * 1.4, r: 2 + Math.random() * 3, life: 0 });
        }
        S.bubbles.forEach(b => { b.life += dt; b.y -= dt * .012; b.x += Math.sin(b.life / 300) * .2; });
        S.bubbles = S.bubbles.filter(b => b.life < 2200);
    }

    function drawTurtle(t, now) {
        const boil = mod(Math.floor(now / 260), 2);          // la cera "tiembla" un poco
        const pose = mod(Math.floor(t.frame), POSES.length);
        const img = t.spr.sets[boil][pose], size = t.spr.size;
        if (!img) return;
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.a);
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
        ctx.restore();
    }

    /* --- glitch de vez en cuando --- */
    let glitch = null, nextGlitch = 2500;

    function frame(now) {
        if (!S) return;
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.clearRect(0, 0, W, H);
        put(ctx, S.bg);

        // cielo: cada tira se desliza a su ritmo
        const sk = S.L.sky;
        ctx.save();
        let yy = 0;
        sk.strips.forEach((f, i) => {
            const h = i === sk.strips.length - 1 ? sk.h - yy : Math.round(sk.h * f);
            const off = mod(now * .006 * (i % 2 ? -1 : 1) * (1 + i * .3) + i * 137, S.TW);
            ctx.save();
            ctx.beginPath(); ctx.rect(sk.x + sk.offs[i], sk.y + yy, sk.w, h); ctx.clip();
            for (let x = -off; x < sk.w; x += S.TW) ctx.drawImage(S.tex, 0, yy, S.TW, h, sk.x + sk.offs[i] + x, sk.y + yy, S.TW, h);
            ctx.restore();
            yy += h;
        });
        ctx.restore();
        ctx.fillStyle = "rgba(255,255,255,.9)";
        ctx.font = '12px "IBM Plex Mono", monospace';
        ctx.fillText("0x3D 0x8F 0xD6", sk.x + sk.w * .55, sk.y + sk.h * .18);
        ctx.fillText("(void*)0xDEADBEEF", sk.x + sk.w * .08, sk.y + sk.h * .78);
        put(ctx, S.sun);

        // mar y tortugas (dentro del mar)
        put(ctx, S.sea);
        ctx.save();
        ctx.clip(S.seaPath);
        S.bubbles.forEach(b => {
            ctx.strokeStyle = `rgba(255,255,255,${.85 * (1 - b.life / 2200)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
        });
        S.turtles.slice().reverse().forEach(t => drawTurtle(t, now));
        ctx.restore();

        if (S.panel) put(ctx, S.panel);

        // palmeras meciéndose con la brisa
        const gust = .5 + .5 * Math.sin(now * .00042) * Math.sin(now * .00017 + 1);
        S.palms.forEach(p => {
            const ang = (Math.sin(now / 1700 + p.phase) * .004 + gust * .01) * (reduceMotion ? 0 : 1);
            ctx.save();
            ctx.translate(p.bx, p.by); ctx.rotate(ang); ctx.translate(-p.bx, -p.by);
            put(ctx, p.L);
            ctx.restore();
        });

        const [stx, sty, sts] = S.L.star;
        star(ctx, stx, sty, sts + Math.sin(now / 600) * 2, "#ff4a1c");

        // glitch: una tira se desplaza y se tiñe un instante
        if (!reduceMotion) {
            if (!glitch && now > nextGlitch) {
                glitch = { until: now + 140 + Math.random() * 160, bands: [0, 1].map(() => ({ y: Math.random() * H, h: 4 + Math.random() * 22, dx: (Math.random() - .5) * 90 })) };
                nextGlitch = now + 2500 + Math.random() * 4500;
            }
            if (glitch) {
                if (now > glitch.until) glitch = null;
                else glitch.bands.forEach(b => {
                    ctx.drawImage(canvas, 0, b.y * DPR, W * DPR, b.h * DPR, b.dx, b.y, W, b.h);
                    ctx.fillStyle = "rgba(255,0,110,.18)"; ctx.fillRect(0, b.y, W, 1.5);
                    ctx.fillStyle = "rgba(0,220,255,.22)"; ctx.fillRect(0, b.y + b.h - 1.5, W, 1.5);
                });
            }
        }
    }

    /* --- bucle --- */
    let last = performance.now(), visible = true, running = false;
    function loop(now) {
        running = false;
        // el primer instante que da el navegador puede ser anterior a "last":
        // nunca dejamos que el paso de tiempo sea negativo
        const dt = Math.max(0, Math.min(80, now - last));
        last = Math.max(last, now);
        if (!reduceMotion) updateTurtles(dt, now);
        frame(now);
        if (!reduceMotion && visible) {
            running = true;
            setTimeout(() => requestAnimationFrame(loop), 33);   // ~30 fps
        }
    }
    function start() {
        if (running) return;
        running = true;
        last = performance.now();
        requestAnimationFrame(loop);
    }

    function init() {
        build();
        start();
        if ("IntersectionObserver" in window) {
            new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) start(); }).observe(hero);
        }
        window.addEventListener("pagehide", () => {
            visible = false;
            release();
            S = null;
            canvas.width = canvas.height = 0;
        });
        window.addEventListener("pageshow", e => {
            if (!e.persisted) return;
            build();
            visible = true;
            running = false;
            start();
        });
        let rt, lastW = W;
        window.addEventListener("resize", () => {
            clearTimeout(rt);
            rt = setTimeout(() => {
                if (Math.abs(hero.clientWidth - lastW) < 2 && Math.abs(hero.clientHeight - H) < 2) return;
                lastW = hero.clientWidth;
                build();
                if (reduceMotion) frame(performance.now());
            }, 200);
        });
    }
    (document.fonts && document.fonts.load ? document.fonts.load('300 40px "IBM Plex Mono"').catch(() => {}) : Promise.resolve()).then(init);
})();
