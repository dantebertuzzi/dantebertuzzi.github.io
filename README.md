# dantebertuzzi.github.io

Personal site, laid out as a working paper: abstract, a figure, a table of
packages, research, methods and correspondence. Built with Jekyll 4 and
deployed to GitHub Pages by GitHub Actions. No JavaScript is needed to read
it, no third-party requests, no trackers.

## Languages

Each language is its own page, so search engines index all of them:

| Page | Language |
| --- | --- |
| `/` (`index.md`) | Português (default) |
| `/en/` | English |
| `/it/` | Italiano |
| `/hu/` | Magyar |
| `/ro/` | Română |

The prose of each page lives in its Markdown file. Interface strings (table,
figure, footer, meta description, package descriptions) live in
`_data/i18n.yml`, one block per language; the order of the blocks is the order
of the flags. To add a language: copy one block in `_data/i18n.yml`, copy one
page (for example `en/index.md`) and translate it, and add a flag in
`_includes/flags/`.

## Structure

```
_config.yml              site settings and colour themes
index.md, */index.md     page content per language (Markdown)
_layouts/default.html    HTML skeleton
_includes/               head (SEO), structured data, header, footer,
                         section heading, figure, packages table, sparkline,
                         flags, icons
_data/i18n.yml           interface strings per language
_data/packages.yml       Table 1: version, weekly commits, stars, latest release
_includes/cmd.html       command palette dialog
assets/css/style.css     all styles (five colour themes, self-hosted fonts)
assets/fonts/            JetBrains Mono and Press Start 2P, woff2, SIL Open Font License
assets/js/               ES modules: theme switcher, table sorting, command
                         palette, ASCII banner
assets/img/              favicon, sertão banner, social preview image
sitemap.xml, robots.txt  generated, with hreflang alternates
scripts/                 update_packages.rb
.github/workflows/       deploy; weekly package data update
```

## Terminal theme and command palette

The `terminal` theme is a CRT screen in the rose of Kanon.jl: scanlines, a vignette, Press Start
2P headings (loaded only in this theme) and, in place of the sertão banner, a
taller office scene (`assets/img/terminal-office.webp`, fetched only when the
theme is used) drawn as animated ASCII on a `<canvas>` (`assets/js/ascii.js`:
histogram equalisation, Sobel contours as `| - / \`, a CRT scan band,
characters scrambling under the pointer). The image and the focal point are set
by `data-ascii-src` / `data-ascii-focus` on `.desert-wrap` in
`_layouts/default.html`. It holds still under `prefers-reduced-motion`; without
JavaScript the banner falls back to a rose-tinted sertão.

The command palette opens with Ctrl/⌘ K, `>` or `/` and lists sections,
themes, languages and links, all read from the page itself
(`assets/js/palette.js`). Its button stays hidden without JavaScript.
It also works as a small shell (`assets/js/terminal.js`): `help`, `ls`,
`ls packages`, `cat <section>`, `open <package|site>`, `theme <name>`,
`lang <code>`, `whoami`, `date`, `echo`, `clear`; Ctrl+P/N walk the history.
Command names stay in English; their descriptions are under `term` in
`_data/i18n.yml`. In the terminal theme the MorrisonKühlsen logo is also
redrawn as ASCII (`assets/js/ascii-logo.js`).

## Interactive figure

`assets/js/rain-chart.js` makes Figure 1 interactive without changing the SVG:
it reads each year from the bars' `<title>` ("2012/13: 151 mm"), then shows a
guide line and a card with the rainfall, the difference from the 1963/64–2008/09
mean (536 mm, `data-mean` in `_includes/figure-rainfall.html`) and the rank
among the driest years. ← → Home End step through the years when the chart has
focus, and a button highlights the three driest. Without JavaScript the static
figure keeps its native tooltips.

## Citation and 404

The preprint data lives in `_data/preprint.yml`; `_includes/cite-copy.html`
turns it into BibTeX and APA, copied by the buttons under the citation
(`assets/js/copy.js`, hidden without JavaScript or the Clipboard API) and
printed by the `cite` / `cite apa` command. `404.html` is a terminal-style
page, `noindex`, that shows the requested path and picks its language from
the URL prefix or the browser (`assets/js/not-found.js`).

## Checks

`.github/workflows/check.yml` runs on every push (it does not block the deploy):
`scripts/check_contrast.rb` checks every theme's text colours against the
background and panels (≥ 4.5:1), html-proofer checks internal links (external
ones weekly and on manual runs), and pa11y-ci (`.pa11yci.js`) runs axe and
HTML_CodeSniffer, WCAG 2 AA, on the five languages, the dark themes and the 404.
Locally: `ruby scripts/check_contrast.rb`, `bundle exec htmlproofer _site`, and
with `_site` served on port 4000, `npx pa11y-ci --config .pa11yci.js`.

## SEO

Every page has its own title, description, canonical URL, `hreflang` links to
the other languages, Open Graph and Twitter card tags with
`assets/img/og.png`, and JSON-LD (WebSite, ProfilePage, Person, the preprint as
ScholarlyArticle and each package as SoftwareSourceCode). The sitemap lists all
languages with their alternates.

## Package data

`scripts/update_packages.rb` reads each package's weekly commits (GitHub
`/stats/commit_activity`), the version in its `Project.toml`, the repository's
stars and its latest published release (tag and date), and rewrites
`_data/packages.yml`. The *Update package data* workflow runs it every Monday,
commits any change and redeploys. To run it locally:

```sh
GITHUB_TOKEN=$(gh auth token) ruby scripts/update_packages.rb
```

## Local preview

```sh
bundle install
bundle exec jekyll serve
```

Then open http://localhost:4000. The scripts are ES modules, so open the site
through the server rather than as a file.
