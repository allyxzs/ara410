# Changelog

## 1.0.0 — 2026-12-14

- Lançamento do ARA 410 Acessa: auditoria local de acessibilidade de
  HTML/CSS em TypeScript no Node 24 (tipos erasáveis, zero dependências).
- Regras: contraste WCAG de pares cor/fundo declarados, `img` sem `alt`,
  `tabindex` positivo, `aria-*` inválido, campos sem rótulo, hierarquia
  de headings, `lang`/`title` ausentes e alvos de toque pequenos.
- CLI `bin/ara410` com `demo`, `scan <pasta>` (texto ou `--json`, códigos
  de saída 0/1/2), `serve`, `grafico` e `help`.
- Interface web em 127.0.0.1:4100 com tema de piso podotátil, ela mesma
  acessível, e API JSON com 200/400/404/405.
- Exemplo embutido da Padaria Pão Dourado: 11 erros, 1 aviso, 7 pares de
  contraste (2 reprovados). 70 testes com `node:test`.
