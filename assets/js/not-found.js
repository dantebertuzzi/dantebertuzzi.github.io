// Página 404: mostra o caminho pedido e escolhe o idioma pelo prefixo do
// endereço (/en/, /it/...) ou, sem prefixo, pelo idioma do navegador.
(() => {
  let all;
  try { all = JSON.parse(document.getElementById("nf-i18n").textContent); } catch { return; }
  const path = decodeURIComponent(location.pathname);
  document.querySelectorAll("[data-nf-path]").forEach((s) => { s.textContent = path; });

  const seg = path.split("/")[1];
  const nav = (navigator.language || "").slice(0, 2).toLowerCase();
  const lang = Object.hasOwn(all, seg) ? seg : Object.hasOwn(all, nav) ? nav : "pt";
  const t = all[lang];
  document.querySelectorAll("[data-nf]").forEach((el) => { el.textContent = t[el.dataset.nf]; });
  document.querySelectorAll("[data-nf-href]").forEach((a) => { a.href = t.url; });
  document.title = `404 · ${t.nf_title}`;
})();
