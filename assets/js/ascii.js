// No tema "terminal", redesenha o banner do sertão em caracteres ASCII, num
// <canvas> por cima da imagem. O SVG é amostrado numa grade de células; cada
// célula vira um caractere cuja densidade segue o brilho. A animação é leve:
// calor ondulando perto do horizonte, o rio correndo e o ponteiro embaralhando
// os caracteres por onde passa. Fora do tema terminal, nada roda.
const RAMP = " .,:;-=+*#%@";
const NOISE = "01#%&*+=-:;<>?/\\|";
const FONT_PX = 9;
const FPS = 14;

export function initAscii() {
  const wrap = document.querySelector(".desert-wrap");
  const img = wrap?.querySelector("img.desert");
  const canvas = wrap?.querySelector("canvas.ascii");
  if (!img || !canvas) return;

  const root = document.documentElement;
  const ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let cols = 0, rows = 0, cw = 0, ch = 0, dpr = 1;
  let lum = null;          // brilho por célula, 0..1
  let edge = null;         // 1 onde há contorno de serra
  let river = [0, 0];      // faixa de linhas do rio
  let ink = "#e2768b", gold = "#efb9c2", bg = "#17181f";
  let raf = 0, last = 0, visible = true, running = false;
  const pointer = { x: -1e3, y: -1e3 };

  const source = new Image();
  source.src = img.currentSrc || img.src;

  const sample = () => {
    if (!cols || !rows) return;   // banner oculto ou ainda sem layout
    const off = document.createElement("canvas");
    off.width = cols; off.height = rows;
    const o = off.getContext("2d", { willReadFrequently: true });
    o.drawImage(source, 0, 0, cols, rows);
    const d = o.getImageData(0, 0, cols, rows).data;
    lum = new Float32Array(cols * rows);
    let lo = 1, hi = 0;
    for (let i = 0; i < lum.length; i++) {
      const l = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
      lum[i] = l; lo = Math.min(lo, l); hi = Math.max(hi, l);
    }
    // Estica o contraste e aplica uma curva, para o céu não virar um bloco de "@";
    // o piso deixa as serras escuras com textura, em vez de sumirem.
    for (let i = 0; i < lum.length; i++) lum[i] = 0.1 + 0.9 * ((lum[i] - lo) / (hi - lo || 1)) ** 1.4;
    // Contornos: onde o brilho cai de uma linha para a de baixo começa uma serra.
    edge = new Uint8Array(cols * rows);
    for (let y = 1; y < rows; y++)
      for (let x = 0; x < cols; x++)
        if (lum[(y - 1) * cols + x] - lum[y * cols + x] > 0.12) edge[y * cols + x] = 1;
    // O rio fica em y 134–150 do viewBox de 161.
    river = [Math.floor(rows * 134 / 161), Math.ceil(rows * 150 / 161)];
  };

  const resize = () => {
    const r = wrap.getBoundingClientRect();
    if (!r.width || !r.height) { cols = rows = 0; lum = null; return; }
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.font = `${FONT_PX * dpr}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textBaseline = "top";
    cw = ctx.measureText("M").width;
    ch = FONT_PX * dpr * 1.05;
    cols = Math.ceil(canvas.width / cw);
    rows = Math.ceil(canvas.height / ch);
    const cs = getComputedStyle(root);
    ink = cs.getPropertyValue("--ink").trim() || ink;
    bg = cs.getPropertyValue("--bg").trim() || bg;
    gold = cs.getPropertyValue("--accent").trim() || gold;
    if (source.complete && source.naturalWidth) sample();
  };

  const draw = (t) => {
    if (!lum) return;
    const s = t / 1000;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${FONT_PX * dpr}px "JetBrains Mono", ui-monospace, monospace`;
    const px = pointer.x * dpr / cw, py = pointer.y * dpr / ch;
    const horizon = rows * 0.55;

    for (let y = 0; y < rows; y++) {
      // Ondulação de calor: mais forte perto do horizonte, quase nula no céu alto.
      const heat = Math.max(0, 1 - Math.abs(y - horizon) / (rows * 0.35));
      const shift = Math.sin(s * 2.1 + y * 0.9) * 1.4 * heat;
      const inRiver = y >= river[0] && y < river[1];
      for (let x = 0; x < cols; x++) {
        let sx = Math.round(x + shift);
        if (inRiver) sx = Math.round(x - s * 6) % cols;
        sx = ((sx % cols) + cols) % cols;
        let l = lum[y * cols + sx];
        if (inRiver) l *= 0.75 + 0.25 * Math.sin(x * 0.7 + y * 2.3 - s * 4);

        const dx = x - px, dy = (y - py) * 1.9;
        const near = dx * dx + dy * dy < 36;
        let c;
        if (near) { c = NOISE[(Math.random() * NOISE.length) | 0]; l = Math.max(l, 0.85); }
        else if (edge[y * cols + sx] && !inRiver) { c = "_"; l = Math.max(l, 0.8); }
        else c = RAMP[Math.min(RAMP.length - 1, (l * RAMP.length) | 0)];
        if (c === " ") continue;
        // O sol e o céu mais claro saem no tom claro (--accent); o resto, no --ink.
        ctx.fillStyle = l > 0.8 ? gold : ink;
        ctx.globalAlpha = 0.3 + 0.7 * l;
        ctx.fillText(c, x * cw, y * ch);
      }
    }
    ctx.globalAlpha = 1;
  };

  const loop = (t) => {
    raf = requestAnimationFrame(loop);
    if (t - last < 1000 / FPS) return;
    last = t;
    draw(t);
  };

  const start = () => {
    const on = root.dataset.theme === "terminal";
    wrap.classList.toggle("ascii-on", on);
    cancelAnimationFrame(raf);
    running = false;
    if (!on) return;
    resize();                     // redimensionar apaga o canvas: redesenha já
    last = performance.now();
    draw(last);
    if (still.matches || !visible) return;
    running = true;
    raf = requestAnimationFrame(loop);
  };

  source.addEventListener("load", start);
  new MutationObserver(start).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  new ResizeObserver(() => root.dataset.theme === "terminal" && start()).observe(wrap);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(wrap);
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; start(); });
  still.addEventListener("change", start);

  wrap.addEventListener("pointermove", (e) => {
    const r = wrap.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    if (!running) draw(0);
  });
  wrap.addEventListener("pointerleave", () => { pointer.x = pointer.y = -1e3; if (!running) draw(0); });
  start();
}
