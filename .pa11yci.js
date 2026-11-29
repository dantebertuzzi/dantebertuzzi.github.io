// Verificação de acessibilidade (axe + HTML_CodeSniffer, WCAG 2 AA) do site
// compilado, servido em localhost:4000. Usada em .github/workflows/check.yml.
const base = "http://localhost:4000";
// Troca o tema; o "wait" (aplicado depois das ações) deixa a transição de cores
// de 0,25 s terminar antes de medir o contraste.
const theme = (name) => ({ url: `${base}/?theme=${name}`, actions: [`click element .themes button[data-set=${name}]`], wait: 800 });

module.exports = {
  defaults: {
    standard: "WCAG2AA",
    runners: ["axe", "htmlcs"],
    timeout: 30000,
    // O axe não mede o contraste de texto dentro de SVG e o marca como "a revisar";
    // essas cores são conferidas por scripts/check_contrast.rb.
    hideElements: "#fig1 svg text",
    chromeLaunchConfig: {
      executablePath: process.env.CHROME_PATH || undefined,
      args: ["--no-sandbox"],
    },
  },
  urls: [
    `${base}/`,
    `${base}/en/`,
    `${base}/it/`,
    `${base}/hu/`,
    `${base}/ro/`,
    theme("terminal"),
    theme("night"),
    theme("caatinga"),
    `${base}/404.html`,
  ],
};
