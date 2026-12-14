# ARA 410 · Acessa

![Demonstração do ARA 410 Acessa: placa de sinalização preta e amarela, achados da página de exemplo aparecendo um a um na Parada 1, ao lado dos pares de contraste WCAG na Parada 2](assets/demo.gif)

<p align="center">
  <img src="assets/logo.svg" alt="Logotipo do ARA 410: placa de sinalização preta e amarela com pictograma de pessoa com bengala sobre piso podotátil e o número 410" width="140">
</p>

## Todo mundo entra pela mesma porta

Auditoria de acessibilidade de HTML e CSS que roda **só na sua máquina**:
nenhuma página é enviada a serviço nenhum, não há rede, conta nem
telemetria. Aponte para uma pasta do seu projeto e receba os achados com
arquivo, linha e a conta feita — em TypeScript no Node 24, com **zero
dependências** e sem etapa de build (tipos erasáveis, *type stripping*
nativo).

Faz parte da família **4xx**: ferramentas de desenvolvimento locais e
privadas, uma especialidade por número.

![Print da interface: placa mestra preta com pictograma amarelo, faixa podotátil de alerta, pista direcional guiando as placas Parada 1 (achados da Padaria Pão Dourado) e Parada 2 (pares de contraste), com travessia de pedestres na base](assets/print.png)

## O que ele examina

| Regra | O que procura |
|---|---|
| `contraste-insuficiente` | Pares cor/fundo declarados juntos (regra CSS, bloco `<style>` ou estilo inline) abaixo do mínimo WCAG AA — 4,50:1 para texto normal, 3,00:1 para texto grande |
| `img-sem-alt` | `<img>` sem atributo `alt` (`alt=""` decorativo passa) |
| `input-sem-label` | `input`/`select`/`textarea` sem `<label for>`, sem label envolvente e sem `aria-label`/`aria-labelledby` — placeholder não é rótulo |
| `hierarquia-headings` | Saltos de nível (`h1` → `h3`), página que não começa em `h1`, vários `h1` |
| `lang-ausente` | `<html>` sem `lang`: o leitor de tela não sabe em que idioma pronunciar |
| `titulo-ausente` | Documento sem `<title>` com texto |
| `tabindex-positivo` | `tabindex` maior que zero, que fura a ordem natural do Tab |
| `aria-invalido` | Atributo `aria-*` desconhecido ou com valor fora do aceito (`aria-hidden="talvez"`, `aria-live="gritando"`) |
| `alvo-pequeno` | Alvo de toque declarado em CSS abaixo de 44px (aviso, WCAG 2.5.5 AAA) ou de 24px (erro, WCAG 2.5.8 AA) |

A matemática de cor é a do WCAG 2.x, sem atalho: luminância relativa com
linearização sRGB e razão `(Lclara + 0,05) / (Lescura + 0,05)`. Preto
sobre branco dá exatamente **21,00:1**; o cinza clássico `#767676` sobre
branco dá **4,54:1** (passa) e `#777777` dá **4,48:1** (reprova) — os
testes conferem esses valores conhecidos.

Cores aceitas: `#rgb`, `#rrggbb`, com alfa, `rgb()`/`rgba()`,
`hsl()`/`hsla()` e nomes comuns (`navy`, `white`…). Comprimentos em
`px`, `rem`, `em` e `pt`.

## Valores reais da demonstração

A página embutida é a da **Padaria Pão Dourado** (`exemplo/pagina.html` +
`exemplo/estilo.css`): metade com violações de verdade, metade conforme
(o trecho “Como chegar” não gera achado algum). Rodando `bin/ara410 demo`:

- **11 erros e 1 aviso** em 2 arquivos;
- **7 pares de contraste** avaliados, **2 reprovados**:
  `#aaaaaa` sobre `#ffffff` = **2,32:1** e `#999999` sobre `#ffffff` =
  **2,85:1**;
- pares aprovados incluem `#1a1a1a`/`#ffffff` = **17,40:1**,
  `#14213d`/`#f7c948` = **10,19:1** e o texto grande `#8a8a8a` =
  **3,45:1** (mínimo de 3,00:1 para texto grande);
- alvos declarados de **28px** (aviso) e **16px** (erro), contra o link
  conforme de **48px** de altura.

![Placa de sinalização com gráfico de barras amarelas com pontos em relevo: achados do exemplo por regra, pista podotátil à esquerda e travessia de pedestres na base](assets/grafico.svg)

## Como rodar

Pré-requisito: **Node 24** (o *type stripping* de TypeScript é nativo).
Nada para instalar.

```sh
bin/ara410 demo                 # analisa a página de exemplo embutida
bin/ara410 scan minha-pasta/    # analisa os .html/.htm/.css da pasta
bin/ara410 scan minha-pasta/ --json
bin/ara410 serve                # interface web em http://127.0.0.1:4100
bin/ara410 grafico              # imprime o SVG determinístico
bin/ara410 help
```

O `scan` é recursivo, ignora `node_modules/`, `.git/`, `dist/` e
`build/`, e devolve código de saída **0** sem erros, **1** com erros de
acessibilidade e **2** para uso incorreto — dá para plugar no seu CI
local. Arquivos acima de 2 MB são pulados.

Também dá para experimentar na pasta de exemplo:

```sh
bin/ara410 scan exemplo   # sai com código 1: a padaria tem violações
```

## Interface web

`bin/ara410 serve` sobe em **127.0.0.1:4100** (só nesta máquina) uma
página que é, ela mesma, **sinalização urbana**: placa mestra preta com
pictograma amarelo de pessoa com bengala, faixa podotátil de alerta em
relevo (pontos em CSS puro) e uma **pista podotátil direcional** amarela
descendo a página e guiando a leitura até cada “parada” — placas brancas
de borda preta grossa com pictogramas grandes desenhados à mão (documento
com lupa, círculo meio preto/meio branco), placas direcionais “siga a
faixa” e travessia de pedestres no rodapé. Contraste máximo
(preto/amarelo/branco) e tipografia grande fazem parte do desenho — e ela
segue o que prega: `lang="pt-BR"`, link para pular ao conteúdo, rótulos e
dicas em todos os campos, foco bem visível, alvos de 56px, `aria-live`
nos resultados, respeito a `prefers-reduced-motion` e `forced-colors`.
Rodando o próprio analisador sobre a página servida: **0 erros, 0 avisos,
28 pares de contraste avaliados e nenhum reprovado** (o menor é 8,93:1) —
há um teste que garante isso. Nela dá para colar HTML e CSS, carregar o
exemplo da padaria e usar a calculadora de contraste.

### API JSON

| Rota | Método | Resposta |
|---|---|---|
| `/` | GET | A interface (HTML) |
| `/api/saude` | GET | `{"ok": true, "servico": "ara410-acessa", "versao": "1.0.0"}` |
| `/api/exemplo` | GET | `{"html": "…", "css": "…"}` da padaria |
| `/api/contraste?frente=%231a1a1a&fundo=%23ffffff` | GET | Razão e vereditos AA/AAA |
| `/api/analisar` | POST | `{"html": "…", "css": "…"}` → relatório completo |

Erros em JSON com o status certo: **400** para corpo inválido, vazio ou
cor ilegível; **404** para rota desconhecida; **405** para método errado
(com cabeçalho `Allow`). Corpo máximo de 512 KB.

## Privacidade

- Sem rede: o servidor escuta apenas em `127.0.0.1` e a CLI não faz
  requisição alguma.
- Sem dependências: nada é baixado, nem na instalação (não há instalação).
- O código analisado fica na memória do processo e some ao encerrar.
- Sem conta, sem telemetria, sem cookie.

## Testes

```sh
node --test tests/*.test.ts   # ou: make test
```

**70 testes** com `node:test`, cobrindo a matemática WCAG conhecida
(preto/branco = 21, `#767676` = 4,54, `#777777` = 4,48…), cada regra do
analisador, o exemplo embutido (11 erros, 1 aviso, 7 pares), o scan de
pasta, a API inteira (200/400/404/405) numa porta efêmera local e a
autoauditoria da própria interface (0 erros, 0 avisos, 28 pares).

## Estrutura

```
ara410/
├── bin/ara410            lançador (sh → node src/main.ts)
├── src/
│   ├── cor.ts            luminância, contraste e cores CSS
│   ├── analisador.ts     regras sobre HTML/CSS declarado
│   ├── exemplo.ts        a Padaria Pão Dourado embutida
│   ├── grafico.ts        SVG determinístico dos achados
│   ├── servidor.ts       interface web + API JSON (127.0.0.1:4100)
│   └── main.ts           CLI: demo, scan, serve, grafico, help
├── exemplo/              pagina.html e estilo.css da demonstração
├── tests/                cor, analisador e servidor (node:test)
├── tools/gerar_assets.py print.png e demo.gif (Pillow, fora do runtime)
├── assets/               demo.gif, print.png, grafico.svg, logo.svg
└── Makefile              test, demo, grafico, serve
```

## Limitações honestas

- É **análise estática do que está declarado**: não renderiza a página,
  não executa JavaScript e não resolve a cascata inteira. Contraste só é
  avaliado quando cor e fundo aparecem **juntos** na mesma regra ou
  estilo inline — fundo herdado de um ancestral não entra na conta, e
  gradientes/imagens de fundo ficam de fora.
- Alvo de toque só é medido quando `width`/`height` (ou `min-*`) estão
  declarados em CSS para seletor interativo; padding e conteúdo não
  entram.
- `aria-*` é conferido de forma simples (nome conhecido e valores
  enumerados/booleanos comuns), sem validar o papel ARIA do elemento.
- Não substitui testar com leitor de tela e teclado de verdade — ele
  aponta a rampa faltando; quem confirma a entrada é gente.

## Licença

MIT © 2026 allyxzs — veja [LICENSE](LICENSE).
