// Ponto de entrada (módulo: já é adiado até o DOM estar pronto).
import { initTheme } from "./theme.js";
import { initTableSort } from "./table-sort.js";
import { initPalette } from "./palette.js";
import { initAscii } from "./ascii.js";
import { initAsciiLogo } from "./ascii-logo.js";
import { initCopy } from "./copy.js";
import { initRainChart } from "./rain-chart.js";

initTheme();
initTableSort(document.getElementById("pkgs"));
initPalette();
initCopy();
initRainChart();
initAsciiLogo();
initAscii();
