// Paleta de comandos: Ctrl/Cmd+K, ">" ou "/" abre; ↑↓ navega, Enter executa, Esc fecha.
// Os itens saem da própria página (seções, botões de tema, bandeiras, links),
// então não há lista para manter em dia nem texto a traduzir aqui.
import { makeTerminal } from "./terminal.js";

const fold = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function collect(dialog) {
  const { sec, themeLabel, lang, link } = dialog.dataset;
  const items = [];

  document.querySelectorAll("main section[id]").forEach((s) => {
    const num = s.querySelector(".sec .num")?.textContent.trim() ?? "";
    const title = s.querySelector("h2")?.textContent.trim() ?? s.id;
    items.push({ group: sec, label: title, hint: num,
      run: () => { s.scrollIntoView(); history.replaceState(null, "", `#${s.id}`); } });
  });

  document.querySelectorAll(".themes button").forEach((b) =>
    items.push({ group: themeLabel, label: b.getAttribute("aria-label"),
      hint: b.getAttribute("aria-pressed") === "true" ? "●" : "", run: () => b.click() }));

  document.querySelectorAll(".langs a").forEach((a) =>
    items.push({ group: lang, label: a.title,
      hint: a.hasAttribute("aria-current") ? "●" : a.hreflang, run: () => { location.href = a.href; } }));

  document.querySelectorAll("header a.gh, main a.site-url, footer a").forEach((a) =>
    items.push({ group: link, label: a.textContent.replace("↗","").trim(), hint: "↗",
      run: () => { location.href = a.href; } }));

  return items;
}

export function initPalette() {
  const dialog = document.getElementById("cmd");
  if (!dialog || typeof dialog.showModal !== "function") return;
  const input = dialog.querySelector("input");
  const list = dialog.querySelector("ul");
  const empty = dialog.querySelector(".cmd-empty");
  const out = dialog.querySelector(".cmd-out");
  let term = {};
  try { term = JSON.parse(document.getElementById("cmd-term")?.textContent || "{}"); } catch {}
  const sh = makeTerminal(term);
  const history = [];
  let back = -1;

  // Executa uma linha no "shell" e escreve o resultado na área de saída.
  const runLine = (line) => {
    const cmd = sh.parse(line);
    if (!cmd) return;
    history.unshift(line.trim()); back = -1;
    const r = sh.run(cmd);
    if (r.clear) { out.textContent = ""; out.hidden = true; return; }
    out.textContent += (out.textContent ? "\n\n" : "") + "$ " + line.trim() + (r.text ? "\n" + r.text : "");
    out.hidden = false;
    out.scrollTop = out.scrollHeight;
    if (r.go) setTimeout(() => { location.href = r.go; }, 250);
  };
  let items = [];
  let shown = [];
  let active = 0;

  const setActive = (i) => {
    if (!shown.length) return;
    active = (i + shown.length) % shown.length;
    list.querySelectorAll("li[role=option]").forEach((li, k) => li.setAttribute("aria-selected", String(k === active)));
    const el = document.getElementById(`cmd-o${active}`);
    input.setAttribute("aria-activedescendant", el.id);
    el.scrollIntoView({ block: "nearest" });
  };

  const render = () => {
    const q = fold(input.value.trim());
    const line = input.value.trim();
    const cmd = sh.parse(line);
    // Linha com comando conhecido: um único item que a executa.
    if (cmd) shown = [{ group: term.group, label: line, hint: "⏎ " + (term.run ?? ""), keep: true, run: () => runLine(line) }];
    else shown = items.concat(sh.names.map((c) => ({ group: term.group, label: c, hint: sh.describe(c), keep: true,
      run: () => runLine(c) }))).filter((it) => !q || fold(`${it.group} ${it.label}`).includes(q));
    list.replaceChildren();
    let group = null;
    shown.forEach((it, k) => {
      if (it.group !== group) {
        group = it.group;
        const h = document.createElement("li");
        h.className = "cmd-group mono";
        h.setAttribute("role", "presentation");
        h.textContent = group;
        list.append(h);
      }
      const li = document.createElement("li");
      li.id = `cmd-o${k}`;
      li.setAttribute("role", "option");
      li.innerHTML = "<span></span><span class=\"mono\"></span>";
      li.firstChild.textContent = it.label;
      li.lastChild.textContent = it.hint;
      li.addEventListener("pointermove", () => active !== k && setActive(k));
      li.addEventListener("click", () => exec(k));
      list.append(li);
    });
    empty.hidden = shown.length > 0;
    if (!shown.length) input.removeAttribute("aria-activedescendant");
    setActive(0);
  };

  const exec = (k) => {
    const it = shown[k];
    if (!it) return;
    if (it.keep) { it.run(); input.value = ""; render(); input.focus(); return; }
    dialog.close();
    it.run();
  };

  const open = () => {
    if (dialog.open) return;
    items = collect(dialog);
    input.value = "";
    render();
    dialog.showModal();
    input.focus();
  };

  input.addEventListener("input", render);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
    else if (e.key === "Enter") { e.preventDefault(); exec(active); }
    // Histórico do shell: Ctrl+↑/↓ (as setas sozinhas navegam na lista).
    else if (e.ctrlKey && (e.key === "p" || e.key === "n") && history.length) {
      e.preventDefault();
      back = Math.max(-1, Math.min(history.length - 1, back + (e.key === "p" ? 1 : -1)));
      input.value = back < 0 ? "" : history[back];
      render();
    }
  });
  // Clique no fundo (fora da caixa) fecha.
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });

  document.addEventListener("keydown", (e) => {
    const typing = e.target.closest?.("input, textarea, select, [contenteditable]");
    if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); open(); }
    else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === ">" || e.key === "/")) { e.preventDefault(); open(); }
  });

  const mac = /Mac|iP(hone|ad)/.test(navigator.platform);
  document.querySelectorAll("[data-cmd-open]").forEach((b) => {
    if (mac) b.querySelector("kbd").textContent = "⌘K";
    b.hidden = false;
    b.addEventListener("click", open);
  });
}
