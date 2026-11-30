// Página personal: una playa con brisa grabada en una cámara de vídeo antigua,
// el mapa de puntos Alicante → Uppsala y una terminal pequeñita.
// (La tortuga que sigue al ratón vive en turtle.js.)
(function () {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* =====================================================================
       1. LA PLAYA: cielo, nubes, gaviotas, mar con olas que llegan a la
          orilla, palmeras moviéndose con el viento y filtro de VHS.
       ===================================================================== */
    const scene = document.getElementById("scene");
    const beach = document.getElementById("beach");
    if (scene && beach) {
        const ctx = beach.getContext("2d");
        const S = 0.6;   // se dibuja a menos resolución y se escala: suave, como vídeo antiguo
        let W = 0, H = 0, HZ = 0, SHORE = 0, TW = 0, clouds = null;

        /* --- ruido para las nubes --- */
        function hash(x, y, seed) {
            let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
            h = Math.imul(h ^ (h >>> 13), 1274126177);
            return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
        }
        const smooth = t => t * t * (3 - 2 * t);
        const mod = (a, n) => ((a % n) + n) % n;
        function vnoise(x, y, period, seed) {
            const x0 = Math.floor(x), y0 = Math.floor(y);
            const fx = smooth(x - x0), fy = smooth(y - y0);
            const xa = mod(x0, period), xb = mod(x0 + 1, period);
            const a = hash(xa, y0, seed), b = hash(xb, y0, seed);
            const c = hash(xa, y0 + 1, seed), d = hash(xb, y0 + 1, seed);
            const top = a + (b - a) * fx, bot = c + (d - c) * fx;
            return top + (bot - top) * fy;
        }
        function fbm(x, y, P) {
            let sum = 0, amp = 0.5, norm = 0;
            for (let o = 0; o < 5; o++) {
                const f = P << o;
                sum += amp * vnoise(x * f / TW, y * f / TW, f, 11 + o);
                norm += amp;
                amp *= 0.5;
            }
            return sum / norm;
        }

        function buildClouds() {
            TW = Math.max(600, Math.round(W * 1.7));
            const ch = Math.max(1, Math.round(HZ));
            clouds = document.createElement("canvas");
            clouds.width = TW;
            clouds.height = ch;
            const c = clouds.getContext("2d");
            const img = c.createImageData(TW, ch);
            const d = img.data;
            const P = 7;
            for (let y = 0; y < ch; y++) {
                const v = y / ch;
                const thr = 0.63 - 0.1 * v;            // más nubes cerca del horizonte
                for (let x = 0; x < TW; x++) {
                    const n = fbm(x, y * 2.2, P);       // nubes achatadas, de verano
                    const a = Math.min(1, Math.max(0, (n - thr) / 0.13));
                    if (a <= 0) continue;
                    const below = fbm(x, (y + 3) * 2.2, P);
                    const sh = Math.min(1, Math.max(0, (below - n) * 5));
                    const i = (y * TW + x) * 4;
                    d[i] = 255 - 38 * sh;
                    d[i + 1] = 252 - 26 * sh;
                    d[i + 2] = 247 - 8 * sh;
                    d[i + 3] = a * 235;
                }
            }
            c.putImageData(img, 0, 0);
        }

        function setup() {
            W = Math.max(1, Math.round(scene.clientWidth * S));
            H = Math.max(1, Math.round(scene.clientHeight * S));
            beach.width = W;
            beach.height = H;
            HZ = Math.round(H * 0.58);       // línea del horizonte
            SHORE = Math.round(H * 0.84);    // orilla
            buildClouds();
        }

        /* --- viento: brisa con rachas suaves --- */
        const gust = t => 0.5 + 0.5 * Math.sin(t * 0.00042) * Math.sin(t * 0.00017 + 1);

        /* --- palmeras --- */
        const FRONDS = [-2.95, -2.6, -2.25, -1.95, -1.65, -1.35, -1.05, -0.75, -0.42, -0.1, 0.28, 2.8];
        function palm(baseX, baseY, crownX, crownY, R, t, seed) {
            const g = gust(t);
            const cx = crownX + g * R * 0.05 + Math.sin(t * 0.0013 + seed) * R * 0.012;
            const cy = crownY + Math.sin(t * 0.0011 + seed) * R * 0.006;

            // tronco: curva con anillos, más fino arriba
            const bx = baseX + (cx - baseX) * 0.25 + R * 0.25, by = (baseY + cy) / 2;
            const SEG = 14;
            let px = baseX, py = baseY;
            for (let i = 1; i <= SEG; i++) {
                const u = i / SEG, w = 1 - u;
                const x = w * w * baseX + 2 * w * u * bx + u * u * cx;
                const y = w * w * baseY + 2 * w * u * by + u * u * cy;
                ctx.strokeStyle = i % 2 ? "#6e5c48" : "#5e4e3d";
                ctx.lineWidth = R * (0.13 - 0.06 * u);
                ctx.lineCap = "butt";
                ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
                px = x; py = y;
            }

            // hojas
            ctx.lineCap = "round";
            FRONDS.forEach((base, k) => {
                const a = base + 0.07 * Math.sin(t * 0.0016 + k * 0.9 + seed) + (hash(k, seed, 3) - 0.5) * 0.15;
                const L = R * (0.88 + 0.24 * hash(k, seed, 4));
                const dx = Math.cos(a), dy = Math.sin(a);
                const wx = g * L * 0.16 + Math.sin(t * 0.0021 + k) * L * 0.02;   // el viento empuja hacia la derecha
                const mx = cx + dx * L * 0.5 + wx * 0.4, my = cy + dy * L * 0.5 - L * 0.16;
                const ex = cx + dx * L + wx, ey = cy + dy * L * 0.55 + L * 0.33;

                ctx.strokeStyle = "#2f5a35";
                ctx.lineWidth = Math.max(1, R * 0.018);
                ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();

                const light = new Path2D(), dark = new Path2D();
                for (let s = 0.1; s <= 1.001; s += 0.05) {
                    const u = 1 - s;
                    const qx = u * u * cx + 2 * u * s * mx + s * s * ex;
                    const qy = u * u * cy + 2 * u * s * my + s * s * ey;
                    let tx = 2 * u * (mx - cx) + 2 * s * (ex - mx);
                    let ty = 2 * u * (my - cy) + 2 * s * (ey - my);
                    const tl = Math.hypot(tx, ty) || 1;
                    tx /= tl; ty /= tl;
                    const nx = -ty, ny = tx;
                    const len = R * 0.3 * (1 - 0.72 * s);
                    const flutter = Math.sin(t * 0.007 + s * 9 + k * 2 + seed) * 0.14 * (0.5 + g);
                    for (const side of [1, -1]) {
                        const lx = nx * side * 0.8 + tx * 0.5 + nx * flutter;
                        const ly = ny * side * 0.8 + ty * 0.5 + 0.55 + ny * flutter;
                        const path = side === 1 ? light : dark;
                        path.moveTo(qx, qy);
                        path.lineTo(qx + lx * len, qy + ly * len);
                    }
                }
                ctx.lineWidth = Math.max(1, R * 0.014);
                ctx.strokeStyle = "#3f7044"; ctx.stroke(light);
                ctx.strokeStyle = "#28492e"; ctx.stroke(dark);
            });
        }

        /* --- gaviotas lejanas --- */
        const BIRDS = [
            { x: 0.18, y: 0.2, s: 1, v: 0.9, ph: 0 },
            { x: 0.3, y: 0.27, s: 0.8, v: 0.75, ph: 2 },
            { x: 0.42, y: 0.15, s: 0.65, v: 0.6, ph: 4 },
        ];
        function birds(t) {
            ctx.strokeStyle = "rgba(45, 60, 70, .6)";
            ctx.lineWidth = 1;
            for (const b of BIRDS) {
                const span = W + 60;
                const x = mod(b.x * W + t * 0.012 * S * b.v, span) - 30;
                const y = b.y * H + Math.sin(t / 1400 + b.ph) * 3 * S;
                const s = H * 0.022 * b.s;
                const flap = Math.max(0, Math.sin(t / 170 + b.ph)) * (Math.sin(t / 2300 + b.ph) > 0.2 ? 1 : 0.15);
                const wy = -s * (0.15 + 0.45 * flap);
                ctx.beginPath();
                ctx.moveTo(x - s, y + wy);
                ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.3, x, y);
                ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.3, x + s, y + wy);
                ctx.stroke();
            }
        }

        /* --- VHS: banda de tracking que pasa de vez en cuando --- */
        let track = null, nextTrack = 4000;

        function draw(t) {
            const sunX = W * 0.58, sunY = HZ * 0.5;

            // cielo
            let g = ctx.createLinearGradient(0, 0, 0, HZ);
            g.addColorStop(0, "#5aa5da");
            g.addColorStop(0.55, "#8cc3e6");
            g.addColorStop(0.88, "#cfe6ee");
            g.addColorStop(1, "#f3e9d7");
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, HZ + 1);

            // halo del sol (tapado por la bruma)
            g = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.42);
            g.addColorStop(0, "rgba(255, 250, 232, .9)");
            g.addColorStop(0.18, "rgba(255, 244, 218, .45)");
            g.addColorStop(1, "rgba(255, 244, 218, 0)");
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, HZ + 1);

            // nubes que se desplazan con la brisa
            const off = mod(t * 0.006 * S, TW);
            for (let x = -off; x < W; x += TW) ctx.drawImage(clouds, Math.round(x), 0);

            birds(t);

            // arena
            g = ctx.createLinearGradient(0, SHORE - H * 0.04, 0, H);
            g.addColorStop(0, "#ecdfc3");
            g.addColorStop(1, "#dcc69e");
            ctx.fillStyle = g;
            ctx.fillRect(0, SHORE - H * 0.04, W, H);

            // la ola sube y baja por la arena
            const wash = (Math.sin(t / 2700) * 0.65 + Math.sin(t / 1150 + 1) * 0.25) * H * 0.03;
            const fy = x => SHORE + wash + Math.sin(x * 0.045 + t * 0.0011) * 1.4 + Math.sin(x * 0.013 - t * 0.0006) * 2.2;

            // arena mojada que deja la ola
            ctx.fillStyle = "rgba(130, 105, 70, .14)";
            ctx.beginPath();
            ctx.moveTo(0, fy(0));
            for (let x = 0; x <= W; x += 6) ctx.lineTo(x, fy(x));
            ctx.lineTo(W, SHORE + H * 0.035);
            ctx.lineTo(0, SHORE + H * 0.035);
            ctx.closePath();
            ctx.fill();

            // mar
            g = ctx.createLinearGradient(0, HZ, 0, SHORE + H * 0.03);
            g.addColorStop(0, "#3b88b0");
            g.addColorStop(0.45, "#4aa2ba");
            g.addColorStop(0.85, "#6fc2c3");
            g.addColorStop(1, "#9dd8cc");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(0, HZ);
            ctx.lineTo(W, HZ);
            for (let x = W; x >= 0; x -= 6) ctx.lineTo(x, fy(x));
            ctx.closePath();
            ctx.fill();

            // bruma en el horizonte
            g = ctx.createLinearGradient(0, HZ - H * 0.05, 0, HZ + H * 0.04);
            g.addColorStop(0, "rgba(246, 238, 222, 0)");
            g.addColorStop(0.55, "rgba(246, 238, 222, .55)");
            g.addColorStop(1, "rgba(246, 238, 222, 0)");
            ctx.fillStyle = g;
            ctx.fillRect(0, HZ - H * 0.05, W, H * 0.09);

            // líneas de oleaje que vienen hacia la orilla
            const N = 22, rate = 0.0009;
            for (let k = 0; k < N; k++) {
                const u = k + t * rate;
                const p = mod(u, N) / N;
                const cycle = Math.floor(u / N);
                const y = HZ + (SHORE - HZ) * Math.pow(p, 1.6);
                if (y > fy(W / 2) - 2) continue;
                const seg = 4 + 36 * p, gap = seg * (1.2 + hash(k, cycle, 9));
                const x0 = -hash(k, cycle, 8) * (seg + gap) + t * 0.002 * p;
                ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + 0.17 * p})`;
                const th = Math.max(1, 0.6 + 1.6 * p);
                for (let x = mod(x0, seg + gap) - (seg + gap); x < W; x += seg + gap) {
                    ctx.fillRect(x, y, seg, th);
                }
            }

            // destellos del sol en el agua
            ctx.fillStyle = "rgba(255, 252, 240, .9)";
            const tick = Math.floor(t / 140);
            for (let i = 0; i < 70; i++) {
                if (hash(i, tick, 5) < 0.55) continue;
                const hy = Math.pow(hash(i, 1, 6), 1.3);
                const y = HZ + 2 + (SHORE - HZ - 6) * hy;
                const spread = W * (0.02 + 0.14 * hy);
                const x = sunX + (hash(i, 2, 7) - 0.5) * 2 * spread;
                const s = hy > 0.5 ? 2 : 1;
                ctx.fillRect(x, y, s * 2, s);
            }

            // espuma
            ctx.strokeStyle = "rgba(255, 255, 255, .9)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let x = 0; x <= W; x += 4) {
                const y = fy(x) + Math.sin(x * 0.2 + t * 0.003) * 0.5;
                x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            ctx.stroke();
            ctx.strokeStyle = "rgba(255, 255, 255, .35)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let x = 0; x <= W; x += 4) {
                const y = fy(x) - 4 + Math.sin(x * 0.08 - t * 0.002) * 1.2;
                x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            ctx.stroke();

            // palmeras
            palm(W * 0.875, H * 1.03, W * 0.78, H * 0.2, H * 0.34, t, 1);
            palm(W * 0.99, H * 1.03, W * 0.95, H * 0.43, H * 0.25, t, 7);

            // --- "revelado": tono cálido, fuga de luz y viñeta ---
            ctx.fillStyle = "rgba(255, 236, 214, .08)";
            ctx.fillRect(0, 0, W, H);

            const pulse = 0.75 + 0.25 * Math.sin(t / 3800);
            ctx.globalCompositeOperation = "screen";
            g = ctx.createRadialGradient(-W * 0.05, H * 0.15, 0, -W * 0.05, H * 0.15, W * 0.55);
            g.addColorStop(0, `rgba(255, 130, 70, ${0.3 * pulse})`);
            g.addColorStop(0.45, `rgba(255, 175, 95, ${0.1 * pulse})`);
            g.addColorStop(1, "rgba(255, 175, 95, 0)");
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);
            ctx.globalCompositeOperation = "source-over";

            g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) * 0.62);
            g.addColorStop(0, "rgba(15, 35, 45, 0)");
            g.addColorStop(1, "rgba(15, 35, 45, .32)");
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);

            // banda de tracking
            if (!reduceMotion) {
                if (!track && t > nextTrack) track = { start: t, h: H * (0.04 + Math.random() * 0.05), dx: 2 + Math.random() * 5 };
                if (track) {
                    const k = (t - track.start) / 900;
                    if (k > 1) { track = null; nextTrack = t + 7000 + Math.random() * 7000; }
                    else {
                        const by = Math.round(-track.h + (H + track.h) * k), bh = Math.round(track.h);
                        ctx.drawImage(beach, 0, by, W, bh, track.dx, by, W, bh);
                        ctx.fillStyle = "rgba(255, 255, 255, .08)";
                        ctx.fillRect(0, by, W, bh);
                        ctx.fillStyle = "rgba(255, 255, 255, .5)";
                        for (let i = 0; i < 40; i++) ctx.fillRect(Math.random() * W, by + Math.random() * bh, 1 + Math.random() * 3, 1);
                    }
                }
            }
        }

        /* --- bucle, pausa al hacer click y reloj de la cámara --- */
        const osdState = document.getElementById("osd-state");
        const osdTime = document.getElementById("osd-time");
        const T0 = 16 * 3600 + 42 * 60 + 7;   // 16:42:07
        let simT = 20000, last = performance.now(), paused = false, visible = true, running = false;

        function showTime() {
            if (!osdTime) return;
            const s = T0 + Math.floor(simT / 1000);
            osdTime.textContent = [Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]
                .map(n => String(n).padStart(2, "0")).join(":");
        }
        function loop(now) {
            running = false;
            const dt = Math.min(100, now - last);
            last = now;
            if (!paused) simT += dt;
            draw(simT);
            showTime();
            if (!reduceMotion && !paused && visible) {
                running = true;
                setTimeout(() => requestAnimationFrame(loop), 33);   // ~30 fps
            }
        }
        function kick() {
            if (running) return;
            running = true;
            last = performance.now();
            requestAnimationFrame(loop);
        }

        scene.addEventListener("click", () => {
            paused = !paused;
            if (osdState) osdState.textContent = paused ? "PAUSE ❚❚" : "PLAY ▶";
            if (!paused) kick();
        });
        if ("IntersectionObserver" in window) {
            new IntersectionObserver(entries => {
                visible = entries[0].isIntersecting;
                if (visible && !paused) kick();
            }).observe(scene);
        }

        setup();
        kick();
        let rt;
        window.addEventListener("resize", () => {
            clearTimeout(rt);
            rt = setTimeout(() => { setup(); draw(simT); }, 150);
        });
    }

    /* =====================================================================
       2. MAPA DE PUNTOS ALICANTE → UPPSALA
       ===================================================================== */
    // Tierra de Europa rasterizada (Natural Earth 1:50m), celdas de 0.35° de latitud.
    // Cada carácter hex son 4 celdas (1 = tierra).
    const MAP = { cols: 77, rows: 87, lon0: -11, lat1: 65.5, dlon: 0.5445033394011443, dlat: 0.35, hex: "00000000003ffff01ff80000000007ffff02ffc0000000001ffff81ffe0000000003ffffc1fff00000000037fffc1fff80000000077fffc1fffc000000007ffff85fffe00000000fffff83ffff00000000fffff81ffff80800001fffff80ffffc0000001bffffc03fffe00000007ffffe01ffff00000000fffff00ffff80001003fffff807fffc0000000dfffff01fe1e00000007fffffc0b00300000001fffffe0000f80000001ff7ffc003ffc00080007f9ffe007ffe00000007f0ffc003fff009c0000f07fe00cfff809c0000001ff0803ffc08fe000000ff8811ffe017f0000077fac1cfff007f00000e1fc01ffff803f00000f07f00ffffc00f800007c7f007fffe003e00003cd8003ffff002f80001f6e001ffff83cfc0000680800ffffc1f6f0000730011ffffe0f87c0000d1079fffff3f91f0000738fffffff9fc0f80007fefffffffcfe07e003ffffffffffe3f1ff007fffffffffff1f87fe07fffffffffff9f83ff03fffffffffffcf07ff83fffffffffffe301df83ffffffffffff0001fe3ffffffffffff8007fe7ffffffffffffc007607ffffffffffffe004803fffffffffffff000003fffffffffffff800027fffffffffffffc0001ffffffffffffffe0000fffffffffffffff000ffffffffffffffff8007fffffffffffffffc003fffffffffffffffe0001fffffffffffffff0000fffffffffffffff80007ffffffffffffffc0001ffffffffffffffe00007fffffffffffffe00003ffffff7ffffffe00001ffffff3fffffff00000ffffff93ffffff800007fffffc1ffffff000003ffff7e0ffffff800001ffff0f83fffffc01900fffe07e1fffffe01fffff8603f01ffffe01fffffc004fc17fffe007ffffe0063e01ffff003fffff0030f807fff801fffff80103f81fffe00fffff80001f80ffff007ffff000001f07ffff03ffff000700fc3fe38e1ffff0001801d9fe02f0ffff8000c00e4fc1ff87fff8200600307e07fc7fffc1003000c1f81fe3fffe0001000607817f0ffff8000000201f07f87fff00000002001c3fc3fff80000067007c0fe1fffc000003e003c0ff0fff80000007000c01f807fc00067408006007c01c001fffc00001800c00800ffffc00000402600000fffff00000000000301fffff800000400001d9fffffe000003800" };
    const CITIES = [
        { name: "alicante", lat: 38.35, lon: -0.48, label: "alicante  38.35N 0.48W", color: "#c9775a", side: "right" },
        { name: "uppsala", lat: 59.86, lon: 17.64, label: "uppsala  59.86N 17.64E", color: "#0d7a75", side: "left" },
    ];
    const mapCanvas = document.getElementById("map");
    if (mapCanvas) {
        const bits = new Uint8Array(MAP.cols * MAP.rows);
        for (let i = 0; i < bits.length; i++) {
            const v = parseInt(MAP.hex[i >> 2], 16);
            bits[i] = (v >> (3 - (i & 3))) & 1;
        }
        const mctx = mapCanvas.getContext("2d");
        let cw = 0, ch = 0, cell = 0, base = null;
        const proj = (lat, lon) => [(lon - MAP.lon0) / MAP.dlon * cell, (MAP.lat1 - lat) / MAP.dlat * cell];

        function drawBase() {
            const dpr = window.devicePixelRatio || 1;
            cw = mapCanvas.clientWidth;
            cell = cw / MAP.cols;
            ch = cell * MAP.rows;
            mapCanvas.width = Math.round(cw * dpr);
            mapCanvas.height = Math.round(ch * dpr);
            mapCanvas.style.height = ch + "px";
            base = document.createElement("canvas");
            base.width = mapCanvas.width;
            base.height = mapCanvas.height;
            const b = base.getContext("2d");
            b.setTransform(dpr, 0, 0, dpr, 0, 0);

            // retícula cada 5°
            b.strokeStyle = "rgba(61, 143, 214, .22)";
            b.lineWidth = 1;
            b.fillStyle = "rgba(107, 113, 120, .8)";
            b.font = "9px 'IBM Plex Mono', monospace";
            for (let lat = 40; lat <= 65; lat += 5) {
                const y = Math.round(proj(lat, 0)[1]) + 0.5;
                b.beginPath(); b.moveTo(0, y); b.lineTo(cw, y); b.stroke();
                b.fillText(lat + "°N", 3, y - 3);
            }
            for (let lon = -10; lon <= 30; lon += 10) {
                const x = Math.round(proj(50, lon)[0]) + 0.5;
                b.beginPath(); b.moveTo(x, 0); b.lineTo(x, ch); b.stroke();
            }
            // tierra como matriz de puntos
            b.fillStyle = "rgba(29, 35, 40, .78)";
            const dot = Math.max(1, cell * 0.55);
            for (let r = 0; r < MAP.rows; r++) {
                for (let c = 0; c < MAP.cols; c++) {
                    if (bits[r * MAP.cols + c]) b.fillRect(c * cell + (cell - dot) / 2, r * cell + (cell - dot) / 2, dot, dot);
                }
            }
        }

        function routePoint(t, a, c, z) {
            const u = 1 - t;
            return [u * u * a[0] + 2 * u * t * c[0] + t * t * z[0], u * u * a[1] + 2 * u * t * c[1] + t * t * z[1]];
        }

        function drawMap(now) {
            const dpr = window.devicePixelRatio || 1;
            mctx.setTransform(1, 0, 0, 1, 0, 0);
            mctx.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
            mctx.drawImage(base, 0, 0);
            mctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            const A = proj(CITIES[0].lat, CITIES[0].lon), Z = proj(CITIES[1].lat, CITIES[1].lon);
            const C = [(A[0] + Z[0]) / 2 - (Z[1] - A[1]) * 0.18, (A[1] + Z[1]) / 2 + (Z[0] - A[0]) * 0.18];   // arco suave

            // ruta discontinua
            mctx.strokeStyle = "#c9775a";
            mctx.lineWidth = 1.5;
            mctx.setLineDash([4, 4]);
            mctx.beginPath();
            mctx.moveTo(A[0], A[1]);
            mctx.quadraticCurveTo(C[0], C[1], Z[0], Z[1]);
            mctx.stroke();
            mctx.setLineDash([]);

            // punto que viaja, con estela
            const T = reduceMotion ? 0.6 : ((now / 5200) % 1.25);
            for (let k = 0; k < 6; k++) {
                const t = T - k * 0.018;
                if (t < 0 || t > 1) continue;
                const [x, y] = routePoint(t, A, C, Z);
                mctx.fillStyle = `rgba(61, 143, 214, ${1 - k / 6})`;
                const s = 5 - k * 0.6;
                mctx.fillRect(x - s / 2, y - s / 2, s, s);
            }

            // ciudades: punto de mira + etiqueta
            mctx.font = "10px 'IBM Plex Mono', monospace";
            for (const city of CITIES) {
                const [x, y] = proj(city.lat, city.lon);
                mctx.strokeStyle = city.color;
                mctx.lineWidth = 1.2;
                mctx.beginPath(); mctx.arc(x, y, 5, 0, Math.PI * 2); mctx.stroke();
                mctx.beginPath();
                mctx.moveTo(x - 9, y); mctx.lineTo(x - 3, y); mctx.moveTo(x + 3, y); mctx.lineTo(x + 9, y);
                mctx.moveTo(x, y - 9); mctx.lineTo(x, y - 3); mctx.moveTo(x, y + 3); mctx.lineTo(x, y + 9);
                mctx.stroke();
                const w = mctx.measureText(city.label).width;
                const lx = city.side === "right" ? x + 13 : x - 13 - w;
                const ly = city.side === "right" ? y + 16 : y - 12;
                mctx.fillStyle = "rgba(251, 250, 246, .92)";
                mctx.fillRect(lx - 3, ly - 10, w + 6, 14);
                mctx.fillStyle = city.color;
                mctx.fillText(city.label, lx, ly);
            }

            if (!reduceMotion) requestAnimationFrame(drawMap);
        }

        const start = () => { drawBase(); requestAnimationFrame(drawMap); };
        (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
        let mt;
        window.addEventListener("resize", () => {
            clearTimeout(mt);
            mt = setTimeout(() => { drawBase(); if (reduceMotion) requestAnimationFrame(drawMap); }, 150);
        });
    }

    /* =====================================================================
       3. TERMINAL PEQUEÑITA
       ===================================================================== */
    const out = document.getElementById("term-out");
    const input = document.getElementById("term-in");
    const term = document.getElementById("terminal");
    if (!out || !input) return;

    function print(html, cls) {
        const div = document.createElement("div");
        if (cls) div.className = cls;
        div.innerHTML = html;
        out.appendChild(div);
        term.scrollTop = term.scrollHeight;
    }
    const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

    function show(id) {
        const el = document.getElementById(id);
        if (!el) return;
        el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        el.classList.remove("flash");
        void el.offsetWidth;
        el.classList.add("flash");
    }

    const TURTLE = [
        "     _____     ____  ",
        "    /      \\  |  o | ",
        "   |        |/ ___\\| ",
        "   |_________/       ",
        "   |_|_| |_|_|       ",
    ];
    const history = [];
    const COMMANDS = {
        help: () => "<span class=key>neofetch</span>  <span class=key>whoami</span>  <span class=key>hobbies</span>  <span class=key>map</span>  <span class=key>play</span>  <span class=key>contact</span>  <span class=key>turtle</span>  <span class=key>clear</span>",
        neofetch: () => {
            const info = [
                "<span class=key>guest</span>@<span class=key>beach</span>",
                "-----------",
                "<span class=key>OS</span>: beachOS 08.14",
                "<span class=key>Host</span>: uppsala, SE",
                "<span class=key>Origin</span>: alicante, ES",
                "<span class=key>Kernel</span>: 3D NLTE",
                "<span class=key>Hobbies</span>: roundnet, football, sci-fi",
            ];
            const rows = Math.max(TURTLE.length, info.length);
            let s = "";
            for (let i = 0; i < rows; i++) {
                s += `<span class=art>${esc(TURTLE[i] || " ".repeat(TURTLE[0].length))}</span>  ${info[i] || ""}\n`;
            }
            return s.trimEnd();
        },
        whoami: () => "Cayetano Hernández Sánchez. MSc student in Astronomy & Space Physics (Uppsala). Born and raised in Alicante, by the Mediterranean.",
        hobbies: () => "roundnet (outdoors, ideally) · football · writing short sci-fi · music",
        contact: () => '<a href="mailto:cayetano.he.sa@gmail.com">email</a> · ' +
            '<a href="https://github.com/MrStreet371" target="_blank" rel="noopener noreferrer">github</a> · ' +
            '<a href="https://www.goodreads.com/user/show/182121532-mrstreet" target="_blank" rel="noopener noreferrer">goodreads</a>',
        map: () => { show("map-card"); return "→ home → now"; },
        play: () => { show("music-card"); return "♪"; },
        turtle: () => {
            window.dispatchEvent(new Event("turtle:party"));
            return `<span class=art>${esc(TURTLE.join("\n"))}</span>`;
        },
        ls: () => "stories  outreach  tracks  map  .turtle",
        pwd: () => "/home/cayetano/personal",
        date: () => new Date().toString(),
        history: () => history.map((h, i) => `${i + 1}  ${esc(h)}`).join("\n") || "(empty)",
        clear: () => { out.innerHTML = ""; return null; },
        exit: () => "there is no exit. only the sea.",
        sudo: () => "nice try.",
    };

    function run(raw) {
        const line = raw.trim();
        print(esc(line), "cmd");
        if (!line) return;
        const [cmd, ...args] = line.split(/\s+/);
        const name = cmd.toLowerCase();
        let res;
        if (name === "echo") res = esc(args.join(" "));
        else if (COMMANDS[name]) res = COMMANDS[name]();
        else res = `bash: ${esc(cmd)}: command not found · try help`;
        if (res) print(res);
    }

    print("beachOS · type <b>help</b>", "dim");

    let hIdx = 0;
    input.addEventListener("keydown", e => {
        if (e.key === "Enter") {
            const v = input.value;
            if (v.trim()) history.push(v.trim());
            hIdx = history.length;
            input.value = "";
            run(v);
        } else if (e.key === "ArrowUp" && history.length) {
            hIdx = Math.max(0, hIdx - 1);
            input.value = history[hIdx];
            e.preventDefault();
        } else if (e.key === "ArrowDown" && history.length) {
            hIdx = Math.min(history.length, hIdx + 1);
            input.value = history[hIdx] || "";
            e.preventDefault();
        } else if (e.key === "Tab") {
            const hit = input.value && Object.keys(COMMANDS).find(c => c.startsWith(input.value.trim()));
            if (hit) input.value = hit;
            e.preventDefault();
        }
    });
    term.addEventListener("click", () => {
        if (!window.getSelection().toString()) input.focus({ preventScroll: true });
    });
})();
