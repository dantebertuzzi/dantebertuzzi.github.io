#!/usr/bin/env ruby
# frozen_string_literal: true

# Confere o contraste (WCAG 2 AA, 4.5:1 para texto normal) das cores de texto de
# cada tema contra o fundo e os painéis, lendo as variáveis de assets/css/style.css.
# Cobre o que o axe não consegue medir, como o texto dentro do SVG da Figura 1.
# Uso: ruby scripts/check_contrast.rb  (sai com código 1 se algum par falhar)

CSS = File.read(File.expand_path("../assets/css/style.css", __dir__))
MIN = 4.5
TEXT = %w[ink muted accent river].freeze
BACK = %w[bg panel].freeze

def luminance(hex)
  r, g, b = hex.delete("#").scan(/../).map { |c| c.to_i(16) / 255.0 }
    .map { |c| c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055)**2.4 }
  0.2126 * r + 0.7152 * g + 0.0722 * b
end

def ratio(a, b)
  la, lb = luminance(a), luminance(b)
  (([la, lb].max + 0.05) / ([la, lb].min + 0.05)).round(2)
end

# Cada bloco que define --bg é um tema: [data-theme="x"]{...} ou :root,...{...}.
themes = CSS.scan(/([^{}]+)\{([^{}]*--bg:[^{}]*)\}/).map do |sel, body|
  vars = body.scan(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/).to_h
  [sel.strip.gsub(/\s+/, " "), vars]
end
abort "Nenhum tema encontrado em style.css" if themes.empty?

fails = 0
themes.each do |sel, v|
  TEXT.product(BACK).each do |fg, bg|
    next unless v[fg] && v[bg]
    r = ratio(v[fg], v[bg])
    next if r >= MIN
    fails += 1
    puts format("✘ %-34s --%-6s %s sobre --%-5s %s: %.2f:1", sel, fg, v[fg], bg, v[bg], r)
  end
end

puts fails.zero? ? "✓ #{themes.size} temas, contraste ≥ #{MIN}:1 em todos os pares" : "#{fails} par(es) abaixo de #{MIN}:1"
exit(fails.zero? ? 0 : 1)
