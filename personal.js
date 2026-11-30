// Página personal: ventanas arrastrables, terminal, mapa pixel, reloj y pegatinas.
(function () {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------------- Reloj de la barra de menú ---------------- */
    const clock = document.querySelector(".clock");
    function tickClock() {
        if (!clock) return;
        const d = new Date();
        clock.textContent = "☀ " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    }
    tickClock();
    setInterval(tickClock, 15000);

    /* ---------------- Pegatinas pixel ---------------- */
    const STICKERS = {
        palm: {
            colors: { G: "#4f9a5a", g: "#7cc07a", B: "#9a6b3f", Y: "#f2d69a" },
            rows: [
                "...GGG..GGG...",
                ".GGgGGGGGGgGG.",
                "GG..GGgGGG..GG",
                "G..GG.BB.GG..G",
                "..GG..BB..GG..",
                "......BB......",
                ".......BB.....",
                ".......BB.....",
                "......BB......",
                "......BB......",
                ".....BBBB.....",
                "..YYYYYYYYYY..",
                ".YYYYYYYYYYYY.",
            ],
        },
        cassette: {
            colors: { K: "#3a2f28", C: "#e07a5f", W: "#fffaf0", Y: "#f2b632" },
            rows: [
                "KKKKKKKKKKKKKKKK",
                "KCCCCCCCCCCCCCCK",
                "KCWWWWWWWWWWWWCK",
                "KCWKKWYYYYWKKWCK",
                "KCWKKWYYYYWKKWCK",
                "KCWWWWWWWWWWWWCK",
                "KCCCCCCCCCCCCCCK",
                "KCCCKKKKKKKKCCCK",
                "KCCKCCCCCCCCKCCK",
                "KKKKKKKKKKKKKKKK",
            ],
        },
        star: {
            colors: { K: "#3a2f28", Y: "#f2b632" },
            rows: [
                "....K....",
                "...KYK...",
                "KKKKYKKKK",
                "KYYYYYYYK",
                ".KYYYYYK.",
                "..KYYYK..",
                ".KYYKYYK.",
                ".KYK.KYK.",
                ".KK...KK.",
            ],
        },
    };
    function spriteSVG(sp) {
        const h = sp.rows.length, w = sp.rows[0].length;
        let rects = "";
        sp.rows.forEach((row, y) => {
            [...row].forEach((ch, x) => {
                if (ch !== ".") rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${sp.colors[ch]}"/>`;
            });
        });
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects}</svg>`;
    }
    document.querySelectorAll(".sticker[data-sprite]").forEach(el => {
        const sp = STICKERS[el.dataset.sprite];
        if (sp) el.innerHTML = spriteSVG(sp);
    });

    /* ---------------- Ventanas arrastrables ---------------- */
    const canDrag = window.matchMedia("(min-width: 800px) and (pointer: fine)");
    let topZ = 5;
    document.querySelectorAll(".window").forEach(win => {
        const bar = win.querySelector(".titlebar");
        const [minBtn, resetBtn, closeBtn] = win.querySelectorAll(".buttons b");
        let startX, startY, baseX, baseY, dragging = false;

        win.addEventListener("pointerdown", () => { win.style.zIndex = ++topZ; });

        bar.addEventListener("pointerdown", e => {
            if (!canDrag.matches || e.target.closest(".buttons")) return;
            dragging = true;
            startX = e.clientX; startY = e.clientY;
            baseX = parseFloat(win.style.getPropertyValue("--dx")) || 0;
            baseY = parseFloat(win.style.getPropertyValue("--dy")) || 0;
            win.classList.add("dragging");
            bar.setPointerCapture(e.pointerId);
            e.preventDefault();
        });
        bar.addEventListener("pointermove", e => {
            if (!dragging) return;
            win.style.setProperty("--dx", baseX + e.clientX - startX + "px");
            win.style.setProperty("--dy", baseY + e.clientY - startY + "px");
        });
        const stop = () => { dragging = false; win.classList.remove("dragging"); };
        bar.addEventListener("pointerup", stop);
        bar.addEventListener("pointercancel", stop);

        // _ y × pliegan la ventana; □ la devuelve a su sitio
        const toggle = () => win.classList.toggle("collapsed");
        minBtn && minBtn.addEventListener("click", toggle);
        closeBtn && closeBtn.addEventListener("click", toggle);
        resetBtn && resetBtn.addEventListener("click", () => {
            win.classList.remove("collapsed");
            win.style.setProperty("--dx", "0px");
            win.style.setProperty("--dy", "0px");
        });
    });

    function showWindow(id) {
        const win = document.getElementById(id);
        if (!win) return;
        win.classList.remove("collapsed");
        win.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        win.classList.remove("flash");
        void win.offsetWidth;
        win.classList.add("flash");
    }

    /* ---------------- Mapa pixel Alicante → Uppsala ---------------- */
    // Europa rasterizada (0.5° de latitud por celda). '#' = tierra.
    const MAP = [
        "...............................###########.....#######",
        ".............................############.....########",
        "...........................##############....#########",
        "..........................##.###########....##########",
        ".........................##############....###########",
        ".......................#.############....#############",
        ".....................################.....############",
        "....................#################.....############",
        ".....................###############......############",
        ".....................###############......############",
        "............#........#################.#...####....###",
        "......................################.............###",
        "..........#...........################.......#########",
        ".....................#####...#######.........#########",
        ".....#.###.............##....#######......#...########",
        ".......##....................######...#......#########",
        "......######..............##..#####..#....##.#########",
        "......#####...............#...######.....#############",
        ".......####..............##....####......#############",
        "........####.............##..#.#.........#############",
        "....#...####.............###.#...........#############",
        "...####...###............##.#........#..##############",
        ".######.#.####............##..#....###################",
        ".#####....####...........#######.#####################",
        "..####..#######.....##################################",
        "..####...#######....##################################",
        "..####...#######....##################################",
        ".##....########....###################################",
        "..........######..####################################",
        "........#####...######################################",
        ".......#........######################################",
        "...............#######################################",
        "............##########################################",
        "............##########################################",
        "........##############################################",
        "..........############################################",
        "...........###########################################",
        "............##########################################",
        ".............#########################################",
        ".............########################################.",
        ".............#################...###################..",
        ".............#################...##################...",
        "............#############.####....#################...",
        "............############...####...#################...",
        "...###############...##.....####....##############....",
        "...###############.........#####.....#############....",
        "...###############.......#...####.....############....",
        "...###############.......#....#####....###########....",
        "...##############..............####....############...",
        "...############..........##......####..######...#....#",
        "...############..........##......###.#.####.#...######",
        "...###########...##......##.......#....#####....######",
        "..############...........#.........#....####...#.#####",
        "...###########...........................####....#####",
        "...##########.....................#.....#.###..#######",
        "...##########.................####........##....######",
        "...#########..............#.....##........##......####",
        "......#####.......#########......#.........#.....#.##.",
        "......#.......#############........................#.",
        ".............###############..........................",
        "......##....################................###.......",
    ];
    const ALC = [12, 54], UPP = [36, 11];   // celda (columna, fila) de cada ciudad
    const mapCanvas = document.getElementById("map");
    if (mapCanvas) {
        const C = 4;   // px por celda
        const mctx = mapCanvas.getContext("2d");
        const rows = MAP.length, cols = MAP[0].length;
        mapCanvas.width = cols * C;
        mapCanvas.height = rows * C;
        const isLand = (x, y) => y >= 0 && y < rows && x >= 0 && x < cols && MAP[y][x] === "#";

        // Ruta: línea pixel (Bresenham) de Alicante a Uppsala
        const path = [];
        (function () {
            let [x0, y0] = ALC; const [x1, y1] = UPP;
            const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
            const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
            let err = dx + dy;
            for (;;) {
                path.push([x0, y0]);
                if (x0 === x1 && y0 === y1) break;
                const e2 = 2 * err;
                if (e2 >= dy) { err += dy; x0 += sx; }
                if (e2 <= dx) { err += dx; y0 += sy; }
            }
        })();

        function drawMap(t) {
            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    let color;
                    if (isLand(x, y)) {
                        const coast = !isLand(x + 1, y) || !isLand(x - 1, y) || !isLand(x, y + 1) || !isLand(x, y - 1);
                        color = coast ? "#d6b77c" : "#efd9a6";
                    } else {
                        color = (x + y) % 2 ? "#bfe3e0" : "#b6dfdb";   // mar con un tramado suave
                    }
                    mctx.fillStyle = color;
                    mctx.fillRect(x * C, y * C, C, C);
                }
            }
            // ruta punteada
            mctx.fillStyle = "#3a2f28";
            path.forEach(([x, y], i) => { if (i % 3 === 0) mctx.fillRect(x * C + 1, y * C + 1, C - 2, C - 2); });
            // ciudades (parpadean un poco)
            const on = Math.floor(t / 500) % 2 === 0;
            mctx.fillStyle = "#e07a5f";
            mctx.fillRect((ALC[0] - (on ? 1 : 0)) * C, (ALC[1] - (on ? 1 : 0)) * C, (on ? 3 : 1) * C, (on ? 3 : 1) * C);
            mctx.fillStyle = "#0b7470";
            mctx.fillRect((UPP[0] - (on ? 0 : 1)) * C, (UPP[1] - (on ? 0 : 1)) * C, (on ? 1 : 3) * C, (on ? 1 : 3) * C);
            // tortuguita viajera (2x2 celdas)
            const k = Math.floor((t / 90) % (path.length + 20));
            const [px, py] = path[Math.min(k, path.length - 1)];
            mctx.fillStyle = "#2e7d4f";
            mctx.fillRect(px * C - 2, py * C - 2, C * 2, C * 2);
            mctx.fillStyle = "#a6dd7a";
            mctx.fillRect(px * C + C * 2 - 2, py * C - 2, C, C);
        }
        if (reduceMotion) {
            drawMap(0);
        } else {
            const loop = t => { drawMap(t); requestAnimationFrame(loop); };
            requestAnimationFrame(loop);
        }
    }

    /* ---------------- Terminal ---------------- */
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

    const FILES = ["stories.txt", "outreach.doc", "music.wav", "map.exe", "turtle.sh"];
    const COMMANDS = {
        help: () => [
            "available commands:",
            "  whoami      who is this guy",
            "  ls          list files",
            "  cat <file>  read a file",
            "  hobbies     what I do when not doing physics",
            "  map         Alicante → Uppsala",
            "  play        some music",
            "  turtle      🐢",
            "  contact     say hi",
            "  date, pwd, echo, clear",
        ].join("\n"),
        whoami: () => "Cayetano Hernández Sánchez.\nMSc student in Astronomy & Space Physics at Uppsala University.\nBorn and raised in Alicante, by the Mediterranean.",
        ls: () => FILES.join("   "),
        dir: () => COMMANDS.ls(),
        pwd: () => "/home/cayetano/beach",
        date: () => new Date().toString(),
        hobbies: () => "- roundnet (especially outdoors)\n- football\n- writing short science fiction\n- music (see music.wav)",
        contact: () => 'email:     <a href="mailto:cayetano.he.sa@gmail.com">cayetano.he.sa@gmail.com</a>\n' +
            'github:    <a href="https://github.com/MrStreet371" target="_blank" rel="noopener noreferrer">MrStreet371</a>\n' +
            'goodreads: <a href="https://www.goodreads.com/user/show/182121532-mrstreet" target="_blank" rel="noopener noreferrer">mrstreet</a>',
        map: () => { showWindow("map-window"); return "opening map.exe ..."; },
        play: () => { showWindow("music-window"); return "♪ opening music.wav — pick a track ♪"; },
        music: () => COMMANDS.play(),
        turtle: () => {
            window.dispatchEvent(new Event("turtle:party"));
            return "🐢 glub glub";
        },
        clear: () => { out.innerHTML = ""; return null; },
        exit: () => "there is no exit. only beach.",
        cd: () => "you are already where you need to be.",
        sudo: () => "guest is not in the sudoers file. This incident will be reported to the turtle. 🐢",
        rm: () => "nice try.",
    };
    const CAT = {
        "stories.txt": () => 'I write short science fiction stories, which I occasionally publish here:\n→ <a href="https://mrstreet-fictions.netlify.app" target="_blank" rel="noopener noreferrer">mrstreet-fictions.netlify.app</a>',
        "outreach.doc": () => "I am passionate about sharing knowledge and bringing science closer to everyone.",
        "music.wav": () => "that's binary, my friend. try: play",
        "map.exe": () => "that's an executable. try: map",
        "turtle.sh": () => "#!/bin/sh\necho glub   # try: turtle",
    };

    function run(raw) {
        const line = raw.trim();
        print(esc(line), "cmd");
        if (!line) return;
        const [cmd, ...args] = line.split(/\s+/);
        const name = cmd.toLowerCase().replace(/^\.\//, "");
        let res;
        if (name === "cat") {
            const f = (args[0] || "").toLowerCase();
            res = CAT[f] ? CAT[f]() : (f ? `cat: ${esc(f)}: no such file` : "usage: cat <file>   (try: ls)");
        } else if (name === "echo") {
            res = esc(args.join(" "));
        } else if (name === "map.exe") {
            res = COMMANDS.map();
        } else if (name === "turtle.sh") {
            res = COMMANDS.turtle();
        } else if (COMMANDS[name]) {
            res = COMMANDS[name]();
        } else {
            res = `command not found: ${esc(cmd)}. try 'help'`;
        }
        if (res) print(res);
    }

    print("beachOS 1.0 — sun: on · waves: on", "dim");
    print("type <b>help</b> and press enter", "dim");

    const history = [];
    let hIdx = 0;
    input.addEventListener("keydown", e => {
        if (e.key === "Enter") {
            const v = input.value;
            if (v.trim()) history.push(v);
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
        }
    });
    term.addEventListener("click", () => {
        if (!window.getSelection().toString()) input.focus({ preventScroll: true });
    });
})();
