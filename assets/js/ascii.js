// No tema "terminal", troca o banner do sertão por uma cena de escritório
// desenhada em caracteres ASCII num <canvas>. A imagem (data-ascii-src no
// .desert-wrap) é recortada para cobrir o banner, centrada no ponto de foco
// (data-ascii-focus, frações x y), e amostrada numa grade de células; cada
// célula vira um caractere cuja densidade segue o brilho. A animação é leve:
// uma faixa de varredura de monitor CRT descendo e o ponteiro embaralhando os
// caracteres por onde passa. Fora do tema terminal, nada roda.
const RAMP = " .,:;-=+*#%@";
const NOISE = "01#%&*+=-:;<>?/\\|";
const FONT_PX = 8;
const FPS = 14;

export function initAscii() {
  const wrap = document.querySelector(".desert-wrap");
  const canvas = wrap?.querySelector("canvas.ascii");
  if (!wrap?.dataset.asciiSrc || !canvas) return;

  const root = document.documentElement;
  const ctx = canvas.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const [fx, fy] = (wrap.dataset.asciiFocus || "0.5 0.5").split(/\s+/).map(Number);
  let cols = 0, rows = 0, cw = 0, ch = 0, dpr = 1;
  let lum = null;          // brilho por célula, 0..1
  let edge = null;         // direção do contorno por célula (0 = nenhum)
  let ink = "#e2768b", gold = "#efb9c2", bg = "#17181f";
  let raf = 0, last = 0, visible = true, running = false;
  const pointer = { x: -1e3, y: -1e3 };

  const source = new Image();
  source.decoding = "async";
  let requested = false;   // a imagem só é baixada quando o tema terminal é usado

  const sample = () => {
    if (!cols || !rows || !source.naturalWidth) return;
    // Recorte "cover": a proporção da grade em pixels decide quanto da imagem entra.
    const want = (cols * cw) / (rows * ch);
    const iw = source.naturalWidth, ih = source.naturalHeight;
    let sw = iw, sh = iw / want;
    if (sh > ih) { sh = ih; sw = ih * want; }
    const sx = Math.min(Math.max(fx * iw - sw / 2, 0), iw - sw);
    const sy = Math.min(Math.max(fy * ih - sh / 2, 0), ih - sh);

    const off = document.createElement("canvas");
    off.width = cols; off.height = rows;
    const o = off.getContext("2d", { willReadFrequently: true });
    o.drawImage(source, sx, sy, sw, sh, 0, 0, cols, rows);
    const d = o.getImageData(0, 0, cols, rows).data;
    const n = cols * rows;
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i++) raw[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;

    // Equalização de histograma: o terno escuro e o rosto em meio-tom ganham
    // degraus próprios, em vez de sumirem contra as janelas claras.
    const hist = new Uint32Array(256);
    for (let i = 0; i < n; i++) hist[(raw[i] * 255) | 0]++;
    const cdf = new Float32Array(256);
    for (let k = 0, acc = 0; k < 256; k++) { acc += hist[k]; cdf[k] = acc / n; }
    lum = new Float32Array(n);
    for (let i = 0; i < n; i++) lum[i] = 0.12 + 0.88 * cdf[(raw[i] * 255) | 0];

    // Contornos (Sobel): onde o brilho muda forte, um traço na direção da borda.
    edge = new Uint8Array(n);
    const at = (x, y) => raw[Math.min(rows - 1, Math.max(0, y)) * cols + Math.min(cols - 1, Math.max(0, x))];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1);
        const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
        if (Math.hypot(gx, gy) < 0.55) continue;
        // Ângulo da borda (perpendicular ao gradiente), em 4 direções.
        const a = (Math.atan2(gy, gx) * 180 / Math.PI + 180) % 180;
        edge[y * cols + x] = a < 22.5 || a >= 157.5 ? 1 : a < 67.5 ? 2 : a < 112.5 ? 3 : 4;
      }
  };
  const EDGE = [" ", "|", "\\", "-", "/"];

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
    sample();
  };

  const draw = (t) => {
    if (!lum) return;
    const s = t / 1000;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${FONT_PX * dpr}px "JetBrains Mono", ui-monospace, monospace`;
    const px = pointer.x * dpr / cw, py = pointer.y * dpr / ch;
    // Faixa de varredura: desce devagar e realça um pouco as linhas por onde passa.
    const scan = ((s * 0.18) % 1.3 - 0.15) * rows;

    for (let y = 0; y < rows; y++) {
      const band = Math.max(0, 1 - Math.abs(y - scan) / 3);
      for (let x = 0; x < cols; x++) {
        let l = lum[y * cols + x];
        const dx = x - px, dy = (y - py) * 1.9;
        const near = dx * dx + dy * dy < 36;
        let c;
        const e = edge[y * cols + x];
        if (near) { c = NOISE[(Math.random() * NOISE.length) | 0]; l = Math.max(l, 0.85); }
        else if (e) { c = EDGE[e]; l = Math.max(l, 0.7); }
        else c = RAMP[Math.min(RAMP.length - 1, (l * RAMP.length) | 0)];
        if (c === " ") continue;
        // As janelas e as luzes saem no tom claro (--accent); o resto, no --ink.
        ctx.fillStyle = l > 0.78 ? gold : ink;
        ctx.globalAlpha = Math.min(1, 0.25 + 0.75 * l + 0.25 * band);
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
    cancelAnimationFrame(raf);
    running = false;
    if (on && !requested) { requested = true; source.src = wrap.dataset.asciiSrc; }
    // Só esconde o banner normal quando a imagem já chegou, para não piscar vazio.
    const ready = on && source.complete && source.naturalWidth > 0;
    wrap.classList.toggle("ascii-on", ready);
    if (!ready) return;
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
