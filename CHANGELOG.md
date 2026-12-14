# Changelog

## Redesenho da interface — 2026-12-14

- Nova identidade visual de sinalização urbana e piso podotátil: placa
  mestra preta com pictograma amarelo de pessoa com bengala, faixa de
  alerta em relevo, pista podotátil direcional guiando a leitura até as
  placas “Parada 1” (análise) e “Parada 2” (contraste), pictogramas
  grandes desenhados à mão em SVG, placas direcionais “siga a faixa”,
  travessia de pedestres no rodapé e contraste máximo
  preto/amarelo/branco com tipografia grande. Alvos sobem para 56px.
- A própria interface passa na auditoria do agente: 0 erros, 0 avisos,
  28 pares de contraste avaliados, nenhum reprovado (mínimo 8,93:1).
- `grafico.svg` (gerado pelo código, conferido byte a byte), `logo.svg`,
  `print.png` e `demo.gif` refeitos na nova identidade, com os mesmos
  valores reais da demonstração. Núcleo, CLI, API JSON e testes
  inalterados.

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
