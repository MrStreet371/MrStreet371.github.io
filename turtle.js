// Tortuga pixel art que sigue al ratón por el "mar" de la página personal,
// soltando burbujas. Click = estallido de estrellitas.
(function () {
    const canvas = document.getElementById("sea-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    // Colores de burbujas/chispas desde el CSS de la página (con valores por defecto)
    const css = getComputedStyle(document.body);
    const cssVar = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    const BUBBLE = cssVar("--bubble", "#e6f0ff");
    const BUBBLE_DOT = cssVar("--bubble-dot", "#cfe3ff");
    const SPARKS = [cssVar("--sun", "#ffd84a"), cssVar("--coral", "#f4f7ff")];

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const P = window.innerWidth < 600 ? 4 : 5;            // tamaño de cada "pixel" del pixel art, en px de pantalla
    const COLORS = {
        G: "#2e7d4f",       // caparazón oscuro
        g: "#57b87a",       // caparazón claro
        S: "#a6dd7a",       // piel
        K: "#0b1630",       // ojo
        Y: "#f2dc8c",       // tripa
    };

    // Tortuga de lado mirando a la derecha. Dos fotogramas para las aletas.
    const BODY = [
        ".......GGGGG........",
        ".....GGgGgggGG......",
        "....GgggGgggggG..SS.",
        "...GggggGggGgggGSSKS",
        "..GGGGGGGGGGGGGGSSSS",
        ".SYYYYYYYYYYYYYY.SS.",
    ];
    const FLIPPERS = [
        ["...SS.......SSS.....",
         "..SS.........SSS...."],
        ["....SS.....SSS......",
         ".....SS...SSS......."],
    ];
    const FRAMES = FLIPPERS.map(f => BODY.concat(f));
    const W = BODY[0].length * P;
    const H = FRAMES[0].length * P;

    let dpr = 1, vw = 0, vh = 0;
    function resize() {
        dpr = window.devicePixelRatio || 1;
        vw = window.innerWidth;
        vh = window.innerHeight;
        canvas.width = Math.round(vw * dpr);
        canvas.height = Math.round(vh * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
    }
    resize();
    window.addEventListener("resize", resize);

    const snap = v => Math.round(v / P) * P;

    // "Casa" de la tortuga: si en la página hay un elemento con data-turtle-home
    // (el mar de la cabecera), cuando el ratón está quieto vuelve a nadar allí.
    const homeEl = document.querySelector("[data-turtle-home]");
    const IDLE_MS = 6000;
    function homeTarget(now) {
        if (!homeEl) return { x: vw - W - 40, y: vh - H - 60 };
        const r = homeEl.getBoundingClientRect();
        return {
            x: r.left + r.width * (0.36 + 0.24 * Math.sin(now / 7000)),
            y: r.top + r.height * (0.73 + 0.03 * Math.sin(now / 2300)),
        };
    }

    const start = homeTarget(performance.now());
    const turtle = { x: start.x, y: start.y, facing: 1, frame: 0, frameT: 0 };
    const mouse = { x: null, y: null, last: -Infinity };
    const particles = [];
    let lastSpawn = 0;

    function spawnBubble(x, y, big) {
        particles.push({
            kind: big ? "ring" : "dot",
            x, y,
            vx: (Math.random() - 0.5) * 0.4,
            vy: -0.5 - Math.random() * 0.7,
            phase: Math.random() * 6.28,
            life: 0,
            max: 70 + Math.random() * 50,
        });
    }

    function spawnSpark(x, y) {
        const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 2.5;
        particles.push({
            kind: "spark", x, y,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            life: 0, max: 35 + Math.random() * 20,
            color: SPARKS[Math.random() < 0.5 ? 0 : 1],
        });
    }

    function onMove(e) {
        // algunos navegadores mandan un evento falso en (0,0) al cargar
        if (e.clientX === 0 && e.clientY === 0) return;
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        const now = performance.now();
        mouse.last = now;
        if (now - lastSpawn > 45) {
            lastSpawn = now;
            spawnBubble(mouse.x + (Math.random() - 0.5) * 10, mouse.y, Math.random() < 0.35);
        }
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", e => {
        onMove(e);
        for (let i = 0; i < 14; i++) spawnSpark(e.clientX, e.clientY);
    }, { passive: true });

    // Comando "turtle" de la terminal: fiesta de burbujas y estrellitas
    window.addEventListener("turtle:party", () => {
        for (let i = 0; i < 24; i++) spawnSpark(turtle.x, turtle.y);
        for (let i = 0; i < 10; i++) spawnBubble(turtle.x + (Math.random() - 0.5) * W, turtle.y, Math.random() < 0.5);
    });

    function drawTurtle() {
        const rows = FRAMES[turtle.frame];
        // pequeño balanceo, como flotando
        const bob = Math.round(Math.sin(performance.now() / 400) * 1) * P;
        const ox = snap(turtle.x - W / 2), oy = snap(turtle.y - H / 2) + bob;
        for (let r = 0; r < rows.length; r++) {
            const row = rows[r];
            for (let c = 0; c < row.length; c++) {
                const ch = row[c];
                if (ch === ".") continue;
                const col = turtle.facing === 1 ? c : row.length - 1 - c;
                ctx.fillStyle = COLORS[ch];
                ctx.fillRect(ox + col * P, oy + r * P, P, P);
            }
        }
    }

    function drawParticle(p) {
        // opacidad en escalones, para que se vea "retro"
        const t = p.life / p.max;
        ctx.globalAlpha = Math.max(0, Math.ceil((1 - t) * 4) / 4);
        const x = snap(p.x), y = snap(p.y);
        if (p.kind === "spark") {
            ctx.fillStyle = p.color;
            ctx.fillRect(x, y, P, P);
        } else if (p.kind === "dot") {
            ctx.fillStyle = BUBBLE_DOT;
            ctx.fillRect(x, y, P, P);
        } else {
            // burbuja de 4x4 pixels con hueco en medio
            ctx.fillStyle = BUBBLE;
            const s = P - 2;   // burbujas un poco más finas que la tortuga
            ctx.fillRect(x + s, y, s * 2, s);
            ctx.fillRect(x + s, y + s * 3, s * 2, s);
            ctx.fillRect(x, y + s, s, s * 2);
            ctx.fillRect(x + s * 3, y + s, s, s * 2);
        }
        ctx.globalAlpha = 1;
    }

    let last = performance.now();
    function tick(now) {
        const dt = Math.min(50, now - last) / 16.67;   // 1 = un fotograma a 60fps
        last = now;

        // La tortuga nada (despacito) hacia el ratón; si el ratón está quieto
        // un rato, vuelve a pasear por su mar.
        let moving = false;
        const following = mouse.x !== null && now - mouse.last < IDLE_MS;
        const goal = following ? { x: mouse.x - turtle.facing * (W / 2 + 10), y: mouse.y } : homeTarget(now);
        const dx = goal.x - turtle.x, dy = goal.y - turtle.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
            const speed = Math.min(dist * (following ? 0.035 : 0.02), following ? 3.2 : 2.2) * dt;
            turtle.x += (dx / dist) * speed;
            turtle.y += (dy / dist) * speed;
            moving = true;
        }
        if (following) {
            if (mouse.x > turtle.x + 30) turtle.facing = 1;
            else if (mouse.x < turtle.x - 30) turtle.facing = -1;
        } else if (Math.abs(dx) > 6) {
            turtle.facing = dx > 0 ? 1 : -1;
        }

        turtle.frameT += dt;
        if (turtle.frameT > (moving ? 12 : 30)) {
            turtle.frameT = 0;
            turtle.frame ^= 1;
            // de vez en cuando la tortuga suelta una burbuja por la boca
            if (Math.random() < 0.3) {
                spawnBubble(turtle.x + turtle.facing * (W / 2), turtle.y - H / 4, false);
            }
        }

        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.life += dt;
            if (p.kind === "spark") {
                p.x += p.vx * dt; p.y += p.vy * dt;
                p.vx *= 0.94; p.vy *= 0.94;
            } else {
                p.x += (p.vx + Math.sin(p.life / 8 + p.phase) * 0.3) * dt;
                p.y += p.vy * dt;
            }
            if (p.life > p.max) particles.splice(i, 1);
        }

        ctx.clearRect(0, 0, vw, vh);
        for (const p of particles) drawParticle(p);
        drawTurtle();

        requestAnimationFrame(tick);
    }

    if (reduceMotion) {
        // Sin animaciones: la tortuga se queda quieta en su sitio.
        drawTurtle();
        window.addEventListener("resize", () => {
            const h = homeTarget(0);
            turtle.x = h.x; turtle.y = h.y;
            ctx.clearRect(0, 0, vw, vh);
            drawTurtle();
        });
    } else {
        requestAnimationFrame(tick);
    }
})();
