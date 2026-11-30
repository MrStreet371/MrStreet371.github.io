// Página personal: cielo escaneado con glitch, coordenadas del ratón,
// mapa de puntos Alicante → Uppsala y una terminal de verdad.
(function () {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = (a, b) => a + Math.random() * (b - a);

    /* =====================================================================
       1. CIELO: nubes de ruido procedural, en tiras desalineadas tipo collage,
          con palmeras asomando, glitch de vez en cuando y deriva lenta.
       ===================================================================== */
    const figure = document.getElementById("sky-figure");
    const sky = document.getElementById("sky");
    if (figure && sky) {
        const ctx = sky.getContext("2d");
        const SCALE = 0.7;     // se dibuja a algo menos de resolución: suave, como escaneado
        const TW = 900;        // ancho de la textura de nubes (se repite en horizontal)
        let W = 0, H = 0, tex = null, palms = null, bands = [];

        function hash(x, y, seed) {
            let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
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
            return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
        }
        function fbm(x, y, basePeriod) {
            let sum = 0, amp = 0.5, norm = 0;
            for (let o = 0; o < 5; o++) {
                const f = 1 << o, P = basePeriod * f;
                sum += amp * vnoise(x * P / TW, y * P / TW, P, 7 + o);
                norm += amp;
                amp *= 0.5;
            }
            return sum / norm;
        }

        function buildTexture() {
            tex = document.createElement("canvas");
            tex.width = TW;
            tex.height = H;
            const t = tex.getContext("2d");
            const img = t.createImageData(TW, H);
            const d = img.data;
            const P = 15;  // celdas de ruido a lo ancho de la textura (más = nubes más pequeñas)
            for (let y = 0; y < H; y++) {
                const v = y / H;
                // cielo: azul intenso arriba, más claro abajo
                const sr = 38 + 70 * v, sg = 116 + 70 * v, sb = 200 + 38 * v;
                for (let x = 0; x < TW; x++) {
                    const n = fbm(x, y * 1.5, P);
                    const thr = 0.61 - 0.07 * v;   // más nubes hacia abajo, como en el horizonte
                    const a = Math.min(1, Math.max(0, (n - thr) / 0.09));
                    const below = fbm(x, y * 1.5 + 4, P);
                    const shade = Math.max(0, Math.min(1, (below - n) * 7));   // sombra en la base de la nube
                    const cr = 255 - 45 * shade, cg = 255 - 30 * shade, cb = 255 - 12 * shade;
                    const i = (y * TW + x) * 4;
                    d[i] = sr + (cr - sr) * a;
                    d[i + 1] = sg + (cg - sg) * a;
                    d[i + 2] = sb + (cb - sb) * a;
                    d[i + 3] = 255;
                }
            }
            t.putImageData(img, 0, 0);
        }

        function drawPalm(p, cx, cy, s, fronds, tilt) {
            // tronco que sale del borde
            p.strokeStyle = "#1c2a1c";
            p.lineWidth = 5 * s;
            p.lineCap = "round";
            p.beginPath();
            p.moveTo(cx, cy);
            p.quadraticCurveTo(cx + 40 * s, cy + 70 * s, cx + 90 * s, cy + 200 * s);
            p.stroke();
            for (let k = 0; k < fronds; k++) {
                const ang = tilt + (k / (fronds - 1)) * Math.PI * 1.7 - Math.PI * 0.85 + rand(-0.12, 0.12);
                const L = rand(48, 70) * s;
                const ex = cx + Math.cos(ang) * L, ey = cy + Math.sin(ang) * L * 0.6 + L * 0.45;   // caen por gravedad
                const mx = cx + Math.cos(ang) * L * 0.55, my = cy + Math.sin(ang) * L * 0.55 - 10 * s;
                p.strokeStyle = "#1f3d22";
                p.lineWidth = 1.6 * s;
                p.beginPath();
                p.moveTo(cx, cy);
                p.quadraticCurveTo(mx, my, ex, ey);
                p.stroke();
                // hojitas a lo largo de la rama
                for (let t = 0.12; t <= 1; t += 0.06) {
                    const u = 1 - t;
                    const px = u * u * cx + 2 * u * t * mx + t * t * ex;
                    const py = u * u * cy + 2 * u * t * my + t * t * ey;
                    const dx = 2 * u * (mx - cx) + 2 * t * (ex - mx);
                    const dy = 2 * u * (my - cy) + 2 * t * (ey - my);
                    const len = Math.hypot(dx, dy) || 1;
                    const nx = -dy / len, ny = dx / len;
                    const ll = (1 - t * 0.7) * 15 * s;
                    p.strokeStyle = t > 0.5 ? "#2c5a2e" : "#1f3d22";
                    p.lineWidth = 1.2 * s;
                    for (const side of [1, -1]) {
                        p.beginPath();
                        p.moveTo(px, py);
                        p.lineTo(px + (nx * side + dx / len * 0.5) * ll, py + (ny * side + dy / len * 0.5) * ll + ll * 0.5);
                        p.stroke();
                    }
                }
            }
        }

        function buildPalms() {
            palms = document.createElement("canvas");
            palms.width = W;
            palms.height = H;
            const p = palms.getContext("2d");
            const s = H / 250;
            drawPalm(p, W - 8 * s, 22 * s, s * 0.95, 11, 0.2);
            drawPalm(p, W + 6 * s, H * 0.62, s * 1.15, 12, -0.1);
            drawPalm(p, W * 0.97, H * 0.98, s * 0.8, 10, 0.3);
        }

        function buildBands() {
            // 5 tiras horizontales, cada una un poco desplazada (como recortes pegados)
            bands = [];
            let y = 0;
            const cuts = [0.22, 0.43, 0.6, 0.8].map(f => Math.round(H * (f + rand(-0.04, 0.04))));
            cuts.push(H);
            for (const c of cuts) {
                bands.push({ y, h: c - y, off: rand(-18, 18), drift: rand(0.8, 1.25) });
                y = c;
            }
        }

        // borde inferior e izquierdo "rasgados"
        function tear() {
            const w = figure.clientWidth, h = figure.clientHeight;
            const pts = ["0px 0px", `${w}px 0px`, `${w}px ${h - 3}px`];
            for (let x = w; x > 0; x -= 9) pts.push(`${x}px ${h - rand(0, 5).toFixed(1)}px`);
            for (let y = h; y > 0; y -= 9) pts.push(`${rand(0, 4).toFixed(1)}px ${y}px`);
            figure.style.clipPath = `polygon(${pts.join(",")})`;
        }

        function setup() {
            const cw = figure.clientWidth, ch = figure.clientHeight;
            W = Math.max(1, Math.round(cw * SCALE));
            H = Math.max(1, Math.round(ch * SCALE));
            sky.width = W;
            sky.height = H;
            if (!tex || tex.height !== H) buildTexture();
            buildPalms();
            buildBands();
            tear();
        }

        let scroll = 0, glitch = null, nextGlitch = performance.now() + rand(2500, 5000), last = performance.now();
        function frame(now) {
            const dt = Math.min(100, now - last);
            last = now;
            scroll += dt * 0.006;

            if (!reduceMotion && now > nextGlitch) {
                glitch = { band: Math.floor(rand(0, bands.length)), dx: rand(-40, 40), until: now + rand(90, 220) };
                nextGlitch = now + rand(3000, 7000);
            }
            if (glitch && now > glitch.until) glitch = null;

            for (let i = 0; i < bands.length; i++) {
                const b = bands[i];
                let x = -mod(scroll * b.drift + b.off, TW);
                if (glitch && glitch.band === i) x += glitch.dx;
                for (let k = x - TW; k < W; k += TW) {
                    ctx.drawImage(tex, 0, b.y, TW, b.h, Math.round(k), b.y, TW, b.h);
                }
                if (glitch && glitch.band === i) {
                    ctx.fillStyle = "rgba(255, 60, 120, .10)";
                    ctx.fillRect(0, b.y, W, b.h);
                }
                // hueco blanco entre tiras, como papel
                if (i > 0) {
                    ctx.fillStyle = "rgba(243, 240, 233, .85)";
                    ctx.fillRect(0, b.y, W, 1);
                }
            }
            ctx.drawImage(palms, 0, 0);
            // lavado tipo foto vieja
            ctx.fillStyle = "rgba(243, 240, 233, .07)";
            ctx.fillRect(0, 0, W, H);

            if (!reduceMotion) setTimeout(() => requestAnimationFrame(frame), 40);   // ~25 fps
        }

        setup();
        requestAnimationFrame(frame);
        let rt;
        window.addEventListener("resize", () => {
            clearTimeout(rt);
            rt = setTimeout(() => { setup(); if (reduceMotion) requestAnimationFrame(frame); }, 150);
        });
    }

    /* =====================================================================
       2. COORDENADAS QUE SIGUEN AL RATÓN
       ===================================================================== */
    const readout = document.getElementById("readout");
    if (readout && window.matchMedia("(pointer: fine)").matches) {
        const pad = n => String(Math.max(0, Math.round(n))).padStart(4, "0");
        const hex = n => Math.max(0, Math.round(n)).toString(16).toUpperCase().padStart(3, "0");
        window.addEventListener("pointermove", e => {
            readout.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 18}px)`;
            readout.textContent = `x ${pad(e.clientX)}  y ${pad(e.clientY)}\n0x${hex(e.clientX)}·0x${hex(e.clientY)}`;
            readout.classList.add("on");
        }, { passive: true });
        document.addEventListener("pointerleave", () => readout.classList.remove("on"));
        window.addEventListener("blur", () => readout.classList.remove("on"));
    }

    /* =====================================================================
       3. MAPA DE PUNTOS ALICANTE → UPPSALA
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
       4. TERMINAL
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

    const FILES = ["creative_writing.txt", "outreach.md", "tracks.m3u", "map.bin", ".turtle"];
    const history = [];
    const COMMANDS = {
        help: () => [
            "available commands:",
            "  <span class=key>neofetch</span>     system info",
            "  <span class=key>whoami</span>       who is this guy",
            "  <span class=key>ls</span>           list files",
            "  <span class=key>cat</span> &lt;file&gt;   read a file",
            "  <span class=key>hobbies</span>      when not doing physics",
            "  <span class=key>map</span>          home → now",
            "  <span class=key>play</span>         some music",
            "  <span class=key>contact</span>      say hi",
            "  <span class=key>turtle</span>       ?",
            "  date · pwd · echo · history · clear",
        ].join("\n"),
        neofetch: () => {
            const info = [
                "<span class=key>guest</span>@<span class=key>beach</span>",
                "-----------",
                "<span class=key>OS</span>: beachOS 26.11 (sad summer)",
                "<span class=key>Host</span>: uppsala, SE · 59.86N",
                "<span class=key>Origin</span>: alicante, ES · 38.35N",
                "<span class=key>Kernel</span>: 3D NLTE radiative transfer",
                "<span class=key>Shell</span>: bash",
                "<span class=key>Hobbies</span>: roundnet, football, sci-fi",
                "<span class=key>Music</span>: tracks.m3u",
            ];
            const rows = Math.max(TURTLE.length, info.length);
            let s = "";
            for (let i = 0; i < rows; i++) {
                s += `<span class=art>${esc(TURTLE[i] || " ".repeat(TURTLE[0].length))}</span>   ${info[i] || ""}\n`;
            }
            return s.trimEnd();
        },
        whoami: () => "Cayetano Hernández Sánchez.\nMSc student in Astronomy & Space Physics, Uppsala University.\nBorn and raised in Alicante, by the Mediterranean.",
        ls: () => FILES.filter(f => !f.startsWith(".")).join("   "),
        pwd: () => "/home/cayetano/personal",
        date: () => new Date().toString(),
        hobbies: () => "- roundnet (especially outdoors)\n- football\n- writing short science fiction\n- music (see tracks.m3u)",
        contact: () => 'email   <a href="mailto:cayetano.he.sa@gmail.com">cayetano.he.sa@gmail.com</a>\n' +
            'github  <a href="https://github.com/MrStreet371" target="_blank" rel="noopener noreferrer">MrStreet371</a>\n' +
            'books   <a href="https://www.goodreads.com/user/show/182121532-mrstreet" target="_blank" rel="noopener noreferrer">goodreads</a>',
        map: () => { show("map-slip"); return "→ 01 — home → now"; },
        play: () => { show("music-slip"); return "♪ → 04 — tracks.m3u"; },
        turtle: () => `<span class=art>${esc(TURTLE.join("\n"))}</span>\n  slow and steady.`,
        history: () => history.map((h, i) => `  ${String(i + 1).padStart(3)}  ${esc(h)}`).join("\n") || "(empty)",
        clear: () => { out.innerHTML = ""; return null; },
        exit: () => "there is no exit. only summer.",
        cd: () => "you are already where you need to be.",
        sudo: () => "guest is not in the sudoers file. This incident will be reported.",
        rm: () => "nice try.",
    };
    const CAT = {
        "creative_writing.txt": () => 'I write short science fiction stories, which I occasionally publish here:\n→ <a href="https://mrstreet-fictions.netlify.app" target="_blank" rel="noopener noreferrer">mrstreet-fictions.netlify.app</a>',
        "outreach.md": () => "I am passionate about sharing knowledge and bringing science closer to everyone.",
        "tracks.m3u": () => "#EXTM3U\n# 6 tracks · try: play",
        "map.bin": () => "binary file. try: map",
        ".turtle": () => COMMANDS.turtle(),
    };

    function run(raw) {
        const line = raw.trim();
        print(esc(line), "cmd");
        if (!line) return;
        const [cmd, ...args] = line.split(/\s+/);
        const name = cmd.toLowerCase();
        let res;
        if (name === "cat") {
            const f = (args[0] || "").toLowerCase();
            res = CAT[f] ? CAT[f]() : (f ? `cat: ${esc(f)}: No such file or directory` : "usage: cat &lt;file&gt;   (try: ls)");
        } else if (name === "ls" && args.some(a => a.startsWith("-") && a.includes("a"))) {
            res = ".  ..  " + FILES.join("   ");
        } else if (name === "echo") {
            res = esc(args.join(" "));
        } else if (COMMANDS[name]) {
            res = COMMANDS[name]();
        } else {
            res = `bash: ${esc(cmd)}: command not found. try 'help'`;
        }
        if (res) print(res);
    }

    print("beachOS 26.11 (sad summer) tty1", "dim");
    print("last login: one long summer ago", "dim");
    print("type <b>help</b> and press enter", "dim");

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
            const parts = input.value.split(" ");
            const last = parts[parts.length - 1];
            const pool = parts.length > 1 ? FILES : Object.keys(COMMANDS).concat("cat", "echo");
            const hit = last && pool.find(p => p.startsWith(last));
            if (hit) { parts[parts.length - 1] = hit; input.value = parts.join(" "); }
            e.preventDefault();
        } else if (e.key === "l" && e.ctrlKey) {
            out.innerHTML = "";
            e.preventDefault();
        }
    });
    term.addEventListener("click", () => {
        if (!window.getSelection().toString()) input.focus({ preventScroll: true });
    });
})();
