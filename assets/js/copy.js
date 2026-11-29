// Botões que copiam o texto de um <template> (citação em BibTeX e APA).
// Sem JavaScript ou sem a API de área de transferência, os botões ficam ocultos.
export function initCopy() {
  if (!navigator.clipboard) return;
  document.querySelectorAll("[data-copy-tools]").forEach((box) => { box.hidden = false; });
  document.querySelectorAll("button[data-copy]").forEach((b) => {
    const label = b.textContent;
    let timer = 0;
    b.addEventListener("click", async () => {
      const text = document.getElementById(b.dataset.copy)?.content.textContent.trim();
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        b.textContent = `${b.dataset.ok} ✓`;
        b.classList.add("ok");
      } catch { return; }
      clearTimeout(timer);
      timer = setTimeout(() => { b.textContent = label; b.classList.remove("ok"); }, 1800);
    });
  });
}
