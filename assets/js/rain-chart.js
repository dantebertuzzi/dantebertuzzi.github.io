// Figura 1 interativa: ao passar o ponteiro (ou tocar) perto de um ano, uma
// linha vertical marca o ano e um cartão mostra a chuva, a diferença para a
// média e a posição entre os anos mais secos. Com o gráfico em foco, ← → Home
// End percorrem os anos, e um botão destaca os três anos mais secos.
// Os dados saem dos <title> das próprias barras ("2012/13: 151 mm"), então o
// SVG estático continua sendo a fonte única; sem JavaScript, nada muda.
const VIEW_W = 1000;

export function initRainChart() {
  const fig = document.getElementById("fig1");
  const svg = fig?.querySelector("svg");
  const box = fig?.querySelector(".fig-scroll");
  if (!svg || !box) return;
  const { mean, vs, rank, hint, dry, nodata } = fig.dataset;
  const lang = document.documentElement.lang;
  const nf = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 });

  // Um registro por ano, em ordem; barras e marcadores de falta.
  const years = [...svg.querySelectorAll("rect.bar, circle.miss")].map((el) => {
    const t = el.querySelector("title");
    const m = t?.textContent.match(/^(\d{4}\/\d{2}):\s*(\d+)?/);
    t?.remove();                                     // o cartão substitui o tooltip nativo
    const x = el.tagName === "rect" ? +el.getAttribute("x") + +el.getAttribute("width") / 2 : +el.getAttribute("cx");
    const top = el.tagName === "rect" ? +el.getAttribute("y") : +el.getAttribute("cy");
    return { el, label: m?.[1] ?? "", mm: m?.[2] ? +m[2] : null, x, top };
  }).filter((d) => d.label).sort((a, b) => a.x - b.x);
  if (!years.length) return;

  const valid = years.filter((d) => d.mm !== null);
  const order = [...valid].sort((a, b) => a.mm - b.mm);
  valid.forEach((d) => { d.rank = order.indexOf(d) + 1; });
  const driest = order.slice(0, 3);

  // Linha-guia no SVG e cartão em HTML, dentro da área que rola no celular.
  const NS = "http://www.w3.org/2000/svg";
  const guide = document.createElementNS(NS, "line");
  guide.setAttribute("class", "guide");
  guide.setAttribute("y1", "22"); guide.setAttribute("y2", "334");
  guide.style.display = "none";
  svg.querySelector("line.axis")?.before(guide);

  const card = document.createElement("div");
  card.className = "fig-tip";
  card.hidden = true;
  box.append(card);

  const live = document.createElement("p");
  live.className = "sr-only";
  live.setAttribute("aria-live", "polite");
  fig.append(live);

  // Barra de controles: dica e botão dos anos mais secos.
  const bar = document.createElement("div");
  bar.className = "fig-tools mono";
  bar.innerHTML = '<span></span><button type="button" aria-pressed="false"></button>';
  bar.firstChild.textContent = hint;
  const btn = bar.lastChild;
  btn.textContent = dry;
  fig.querySelector("figcaption")?.before(bar);
  btn.addEventListener("click", () => {
    const on = btn.getAttribute("aria-pressed") !== "true";
    btn.setAttribute("aria-pressed", String(on));
    svg.classList.toggle("dry-on", on);
    driest.forEach((d) => d.el.classList.toggle("dry", on));
  });

  let cur = -1;
  const show = (i) => {
    if (i === cur) return;
    if (cur >= 0) years[cur].el.classList.remove("on");
    cur = i;
    if (i < 0) { guide.style.display = "none"; card.hidden = true; return; }
    const d = years[i];
    d.el.classList.add("on");
    guide.setAttribute("x1", d.x); guide.setAttribute("x2", d.x);
    guide.style.display = "";

    card.replaceChildren();
    const h = document.createElement("b");
    h.textContent = d.label;
    const v = document.createElement("span");
    v.className = "v";
    const lines = [];
    if (d.mm === null) {
      v.textContent = nodata;
    } else {
      v.textContent = `${nf.format(d.mm)} mm`;
      const pct = Math.round((d.mm / +mean - 1) * 100);
      lines.push(`${pct > 0 ? "+" : pct < 0 ? "−" : "±"}${Math.abs(pct)}% ${vs}`);
      lines.push(rank.replace("{n}", d.rank).replace("{N}", valid.length));
    }
    card.append(h, v, ...lines.map((s) => { const e = document.createElement("span"); e.textContent = s; return e; }));
    card.hidden = false;

    // Posição: acima da barra, centrado no ano, sem sair da área do gráfico.
    const s = svg.getBoundingClientRect().width / VIEW_W;
    const w = card.offsetWidth, hgt = card.offsetHeight;
    const left = Math.min(Math.max(d.x * s - w / 2, 4), svg.clientWidth - w - 4);
    const top = Math.max(d.top * s - hgt - 10, 0);
    card.style.transform = `translate(${left}px, ${top}px)`;
    live.textContent = [d.label, v.textContent, ...lines].join(", ");
  };

  const nearest = (clientX) => {
    const r = svg.getBoundingClientRect();
    const x = (clientX - r.left) * VIEW_W / r.width;
    let best = 0;
    years.forEach((d, i) => { if (Math.abs(d.x - x) < Math.abs(years[best].x - x)) best = i; });
    return Math.abs(years[best].x - x) < 20 ? best : -1;
  };

  svg.addEventListener("pointermove", (e) => show(nearest(e.clientX)));
  svg.addEventListener("pointerdown", (e) => show(nearest(e.clientX)));
  svg.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") show(-1); });

  svg.setAttribute("tabindex", "0");
  svg.addEventListener("focus", () => { if (cur < 0) show(years.indexOf(order[0] ?? years[0])); });
  svg.addEventListener("blur", () => show(-1));
  svg.addEventListener("keydown", (e) => {
    const k = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[e.key];
    if (k === undefined) { if (e.key === "Escape") show(-1); return; }
    e.preventDefault();
    const n = k === -Infinity ? 0 : k === Infinity ? years.length - 1 : Math.min(years.length - 1, Math.max(0, cur + k));
    show(n);
    const s = svg.getBoundingClientRect().width / VIEW_W;   // no celular, rola até o ano
    const x = years[n].x * s;
    if (x < box.scrollLeft + 40 || x > box.scrollLeft + box.clientWidth - 40) box.scrollLeft = x - box.clientWidth / 2;
  });
}
