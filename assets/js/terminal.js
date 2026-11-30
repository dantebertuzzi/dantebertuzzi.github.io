// Comandos de terminal para a paleta (Ctrl K): help, ls, cat, open, theme,
// lang, whoami, date, echo, clear. Como os itens da paleta, tudo sai da própria
// página (seções, tabela de pacotes, links, botões), então não há lista a manter.
// Os nomes dos comandos ficam em inglês, como num shell; as descrições vêm de
// _data/i18n.yml (chave term) pelo JSON em #cmd-term.
const fold = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const squash = (s) => s.replace(/\s+/g, " ").trim();
const pad = (s, n) => s + " ".repeat(Math.max(1, n - s.length));

const sections = () =>
  [...document.querySelectorAll("main section[id]")].map((s) => ({
    id: s.id, el: s,
    num: s.querySelector(".sec .num")?.textContent.trim() ?? "",
    title: s.querySelector("h2")?.textContent.trim() ?? s.id,
  }));

const packages = () =>
  [...document.querySelectorAll("#pkgs tbody tr")].map((tr) => {
    const a = tr.querySelector(".c-pkg a");
    return { name: a?.textContent.trim() ?? "", href: a?.href, ver: tr.dataset.version ?? "",
      stars: tr.dataset.stars ?? "0", released: tr.dataset.released ?? "" };
  }).filter((p) => p.name);

// Destinos de "open": pacotes, sites, GitHub, DOI e código do preprint.
const targets = () => {
  const out = packages().map((p) => ({ name: p.name, href: p.href }));
  document.querySelectorAll("main a.site-url").forEach((a) =>
    out.push({ name: a.textContent.replace("↗", "").trim(), href: a.href }));
  const gh = document.querySelector("header a.gh");
  if (gh) out.push({ name: "github", href: gh.href });
  document.querySelectorAll(".cite a").forEach((a) =>
    out.push({ name: a.textContent.trim(), href: a.href }));
  return out;
};

const find = (list, arg, key = (x) => x.name) => {
  const q = fold(arg);
  return list.find((x) => fold(key(x)) === q)
    ?? list.find((x) => fold(key(x)).startsWith(q))
    ?? list.find((x) => fold(key(x)).includes(q));
};

export function makeTerminal(term) {
  const cmds = {
    help: () => Object.keys(cmds).filter((c) => c !== "sudo").map((c) => pad(c, 8) + (term[c] ?? "")).join("\n"),

    ls: (arg) => {
      if (arg && /^pac|^pkg|^pack/.test(fold(arg)))
        return packages().map((p) => pad(p.name, 24) + pad(p.ver, 9) + pad(`★${p.stars}`, 6) + (p.released || "—")).join("\n");
      return sections().map((s) => pad(s.id + "/", 12) + `${s.num} ${s.title}`).join("\n");
    },

    cat: (arg) => {
      if (!arg) return "usage: cat <" + sections().map((s) => s.id).join("|") + ">";
      const s = find(sections(), arg, (x) => x.id) ?? find(sections(), arg, (x) => x.title);
      if (!s) return `cat: ${arg}: ${term.nomatch}`;
      if (s.id === "packages") return cmds.ls("packages");
      const body = s.el.cloneNode(true);
      body.querySelector(".sec")?.remove();
      body.querySelectorAll("svg, canvas, script").forEach((n) => n.remove());
      body.querySelectorAll(".stat .v").forEach((n) => n.after(" — "));
      body.querySelectorAll("p, li, h3, .stat, .corr, .site").forEach((n) => n.after("\n"));
      const lede = s.el.querySelector(".lede")?.textContent.trim();
      const text = body.textContent.split("\n").map(squash).filter(Boolean).join("\n");
      return [lede, text.length > 700 ? text.slice(0, 700) + "…" : text].filter(Boolean).join("\n\n");
    },

    open: (arg) => {
      const list = targets();
      if (!arg) return list.map((t) => t.name).join("\n");
      const t = find(list, arg, (x) => x.name.replace(/\.jl$/i, ""));
      if (!t) return `open: ${arg}: ${term.nomatch}`;
      return { text: `→ ${t.href}`, go: t.href };
    },

    theme: (arg) => {
      const bs = [...document.querySelectorAll(".themes button")];
      if (!arg) return bs.map((b) => (b.getAttribute("aria-pressed") === "true" ? "* " : "  ") + b.dataset.set).join("\n");
      const b = find(bs, arg, (x) => x.dataset.set) ?? find(bs, arg, (x) => x.getAttribute("aria-label"));
      if (!b) return `theme: ${arg}: ${term.nomatch}`;
      b.click();
      return `theme → ${b.dataset.set}`;
    },

    lang: (arg) => {
      const as = [...document.querySelectorAll(".langs a")];
      if (!arg) return as.map((a) => (a.hasAttribute("aria-current") ? "* " : "  ") + pad(a.hreflang, 7) + a.title).join("\n");
      const a = find(as, arg, (x) => x.hreflang) ?? find(as, arg, (x) => x.title);
      if (!a) return `lang: ${arg}: ${term.nomatch}`;
      return { text: `→ ${a.title}`, go: a.href };
    },

    whoami: () => {
      const who = squash(document.querySelector(".who")?.textContent ?? "");
      const dek = squash(document.querySelector(".dek")?.textContent ?? "");
      return [who, dek].filter(Boolean).join("\n");
    },

    cite: (arg) => {
      const id = /^apa/i.test(arg) ? "cite-apa" : "cite-bib";
      return document.getElementById(id)?.content.textContent.trim() ?? `cite: ${term.nomatch}`;
    },

    date: () => new Date().toLocaleString(document.documentElement.lang),

    echo: (arg) => arg,

    sudo: () => "dante is not in the sudoers file. This incident will be reported.",

    clear: () => ({ clear: true }),
  };

  return {
    names: Object.keys(cmds).filter((c) => c !== "sudo"),
    describe: (c) => term[c] ?? "",
    // Devolve null se a linha não começa com um comando conhecido.
    parse(line) {
      const m = line.trim().match(/^(\S+)\s*(.*)$/);
      if (!m || !Object.hasOwn(cmds, m[1].toLowerCase())) return null;
      return { name: m[1].toLowerCase(), arg: m[2].trim() };
    },
    run({ name, arg }) {
      const r = cmds[name](arg);
      return typeof r === "string" ? { text: r } : r;
    },
  };
}
