// No tema "terminal", redesenha o logo da MorrisonKühlsen em caracteres ASCII,
// do mesmo jeito que o banner do sertão: o SVG do logo é amostrado numa grade
// de células e cada célula vira um caractere cuja densidade segue a cobertura.
// Parado por padrão; com o ponteiro em cima, os caracteres perto dele se
// embaralham. Fora do tema terminal, nada roda e o SVG normal aparece.
const RAMP = " .:-=+*#%@";
const NOISE = "01#%&*+=-:;<>?/\\|";
const FONT_PX = 5;
const LINE = 1.05;

export function initAsciiLogo() {
  const root = document.documentElement;
  document.querySelectorAll("a.mk").forEach((link) => {
    const svg = link.querySelector("svg.mk-logo");
    if (!svg) return;
    const canvas = document.createElement("canvas");
    canvas.className = "mk-ascii";
    canvas.setAttribute("aria-hidden", "true");
    link.appendChild(canvas);
    const ctx = canvas.getContext("2d");

    // O SVG usa currentColor; para amostrar, pinta de preto sobre branco.
    const copy = svg.cloneNode(true);
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", "3736");
    copy.setAttribute("height", "1266");
    const src = new XMLSerializer().serializeToString(copy).replace(/currentColor/g, "#000");
    const source = new Image();
    source.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(src);

    let cols = 0, rows = 0, cw = 0, ch = 0, dpr = 1, cov = null;
    let ink = "#e2768b", glow = "#efb9c2";
    let raf = 0;
    const pointer = { x: -1e3, y: -1e3 };

    const sample = () => {
      const off = document.createElement("canvas");
      // Amostra com folga e tira a média por célula, para as bordas saírem suaves.
      const k = 4;
      off.width = cols * k; off.height = rows * k;
      const o = off.getContext("2d", { willReadFrequently: true });
      o.fillStyle = "#fff"; o.fillRect(0, 0, off.width, off.height);
      o.drawImage(source, 0, 0, off.width, off.height);
      const d = o.getImageData(0, 0, off.width, off.height).data;
      cov = new Float32Array(cols * rows);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          let s = 0;
          for (let j = 0; j < k; j++)
            for (let i = 0; i < k; i++) s += d[((y * k + j) * off.width + x * k + i) * 4];
          cov[y * cols + x] = Math.min(1, 1.35 * (1 - s / (k * k * 255)));
        }
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width) return false;
      dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.font = `${FONT_PX * dpr}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textBaseline = "top";
      cw = ctx.measureText("M").width;
      ch = FONT_PX * dpr * LINE;
      cols = Math.floor(canvas.width / cw);
      rows = Math.floor(canvas.height / ch);
      const cs = getComputedStyle(root);
      ink = cs.getPropertyValue("--ink").trim() || ink;
      glow = cs.getPropertyValue("--accent").trim() || glow;
      sample();
      return true;
    };

    const draw = () => {
      if (!cov) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = `${FONT_PX * dpr}px "JetBrains Mono", ui-monospace, monospace`;
      const ox = (canvas.width - cols * cw) / 2, oy = (canvas.height - rows * ch) / 2;
      const px = (pointer.x * dpr - ox) / cw, py = (pointer.y * dpr - oy) / ch;
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const l = cov[y * cols + x];
          const dx = x - px, dy = (y - py) * 1.9;
          const near = l > 0.05 && dx * dx + dy * dy < 30;
          const c = near ? NOISE[(Math.random() * NOISE.length) | 0]
            : RAMP[Math.min(RAMP.length - 1, (l * RAMP.length) | 0)];
          if (c === " ") continue;
          ctx.fillStyle = near ? glow : ink;
          ctx.globalAlpha = near ? 1 : 0.35 + 0.65 * l;
          ctx.fillText(c, ox + x * cw, oy + y * ch);
        }
      ctx.globalAlpha = 1;
    };

    const start = () => {
      if (root.dataset.theme !== "terminal") return;
      if (source.complete && source.naturalWidth && resize()) draw();
    };

    source.addEventListener("load", start);
    new MutationObserver(start).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    new ResizeObserver(start).observe(canvas);

    // Só redesenha enquanto o ponteiro se mexe, a no máximo um quadro por frame.
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const tick = () => { raf = 0; draw(); };
    link.addEventListener("pointermove", (e) => {
      if (still.matches || root.dataset.theme !== "terminal") return;
      const r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
      if (!raf) raf = requestAnimationFrame(tick);
    });
    link.addEventListener("pointerleave", () => {
      pointer.x = pointer.y = -1e3;
      if (root.dataset.theme === "terminal") draw();
    });
    start();
  });
}
