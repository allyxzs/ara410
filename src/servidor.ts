// servidor.ts — interface web local e API JSON do ARA 410.
//
// Escuta somente em 127.0.0.1: nada sai da máquina, nenhuma página é
// enviada a serviço algum. A interface é sinalização urbana: placa
// preta/amarela, faixa podotátil em relevo guiando a leitura e
// pictogramas grandes. Ela segue o que prega: lang, rótulos, foco
// visível, alvos de 56px e contraste máximo (preto/amarelo/branco).

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { analisarArquivos } from "./analisador.ts";
import { EXEMPLO_CSS, EXEMPLO_HTML } from "./exemplo.ts";
import { avaliarContraste, contrasteTexto, formatarRazao } from "./cor.ts";

export const PORTA_PADRAO = 4100;
const LIMITE_CORPO = 512 * 1024;

const PAGINA = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 410 Acessa — acessibilidade local de HTML</title>
<style>
  /* Sinalização urbana: placas pretas/amarelas/brancas e a faixa
     podotátil amarela em relevo guiando a leitura da página. */
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin:0; background-color:#e9e9e2; color:#111111;
         background-image:
           linear-gradient(#d5d5cc 2px, transparent 2px),
           linear-gradient(90deg, #d5d5cc 2px, transparent 2px);
         background-size:220px 220px;
         font-family:Verdana, Geneva, Tahoma, sans-serif;
         font-size:1.1875rem; line-height:1.6; overflow-x:hidden; }
  ::selection { background:#ffd400; color:#000000; }
  .pular { position:absolute; left:-9999px; top:0; z-index:20;
           display:inline-flex; align-items:center; min-height:56px;
           background:#ffd400; color:#000000; font-weight:bold;
           padding:14px 22px; border:4px solid #000000; }
  .pular:focus { left:12px; top:12px; }
  :focus-visible { outline:4px solid #000000; outline-offset:3px;
                   box-shadow:0 0 0 8px #ffd400; }

  /* Placa mestra: a placa de sinalização da entrada. */
  .placa-mestra { background:#000000; color:#ffffff;
                  border-bottom:10px solid #ffd400; padding:30px 20px 34px; }
  .mestra-dentro { max-width:1080px; margin:0 auto; display:flex;
                   align-items:center; gap:26px; }
  .pictograma-mestre { flex:0 0 auto; width:128px; height:128px;
                       background:#ffd400; border:5px solid #ffffff;
                       border-radius:20px; display:grid; place-items:center; }
  .pictograma-mestre svg { width:104px; height:104px; }
  .linha-placa { margin:0 0 4px; color:#ffd400; font-weight:bold;
                 letter-spacing:.18em; font-size:.95rem; }
  h1 { margin:0; font-size:clamp(2.4rem, 6vw, 3.9rem); line-height:1.05;
       text-transform:uppercase; letter-spacing:.01em; }
  h1 .numero { color:#ffd400; }
  .slogan { margin:10px 0 0; font-size:1.25rem; max-width:34em; }
  .numero-grande { flex:0 0 auto; margin-left:auto; background:#ffd400;
                   color:#000000; border:5px solid #ffffff; border-radius:20px;
                   font-size:3.4rem; font-weight:bold; line-height:1;
                   padding:26px 20px; }

  /* Faixa podotátil de alerta: pontos em relevo, em CSS puro. */
  .faixa-alerta { height:54px; background-color:#ffd400;
    background-image:radial-gradient(circle at 14px 14px,
      #ffe680 3px, #e0aa00 8px, #8a5a00 10px, transparent 11px);
    background-size:40px 27px; background-position:6px 0;
    border-bottom:5px solid #000000; }
  .faixa-curta { height:44px; border:5px solid #000000; margin:30px 0; }

  /* Placas direcionais: siga a faixa. */
  .rota { max-width:1080px; margin:26px auto 0; padding:0 20px;
          display:flex; flex-wrap:wrap; gap:14px; align-items:stretch; }
  .rota-titulo { display:inline-flex; align-items:center; background:#000000;
                 color:#ffd400; font-weight:bold; letter-spacing:.14em;
                 padding:10px 18px; border:3px solid #000000; }
  .rota a { display:inline-flex; align-items:center; gap:10px; min-height:56px;
            background:#ffffff; color:#000000; font-weight:bold;
            font-size:1.1rem; text-decoration:none; padding:12px 20px;
            border:3px solid #000000; box-shadow:5px 5px 0 #000000; }
  .rota a:hover { background:#ffd400; color:#000000; }
  .rota .seta { font-size:1.5rem; line-height:1; }

  /* O percurso: pista podotátil direcional à esquerda, placas à direita. */
  .percurso { max-width:1080px; margin:0 auto; padding:30px 20px 46px;
              display:grid; grid-template-columns:76px minmax(0, 1fr);
              column-gap:28px; }
  .pista { border-left:5px solid #000000; border-right:5px solid #000000;
           background-color:#ffd400;
           background-image:repeating-linear-gradient(90deg,
             #b78f00 0 3px, #ffe680 3px 6px, #ffd400 6px 14px,
             #d9a400 14px 17px, #8a5a00 17px 19px); }
  .placas { min-width:0; }
  .placa { position:relative; background:#ffffff; color:#111111;
           border:5px solid #000000; border-radius:22px;
           box-shadow:9px 9px 0 #000000; scroll-margin-top:20px; }
  /* Placa de alerta (pontos) onde a pista encontra cada parada. */
  .placa::before { content:""; position:absolute; top:-5px; left:-109px;
                   width:76px; height:104px; background-color:#ffd400;
                   background-image:radial-gradient(circle at 13px 13px,
                     #ffe680 3px, #e0aa00 7px, #8a5a00 9px, transparent 10px);
                   background-size:25px 26px; background-position:1px 2px;
                   border-top:5px solid #000000; border-bottom:5px solid #000000; }
  .cabeca-placa { display:flex; align-items:center; gap:18px;
                  background:#000000; color:#ffffff;
                  border-radius:16px 16px 0 0; padding:16px 22px; }
  .picto-caixa { flex:0 0 auto; width:72px; height:72px; background:#ffd400;
                 border:4px solid #ffffff; border-radius:14px;
                 display:grid; place-items:center; }
  .picto-caixa svg { width:58px; height:58px; }
  h2 { margin:0; font-size:clamp(1.55rem, 3.4vw, 2.1rem); line-height:1.15;
       text-transform:uppercase; }
  .parada { margin-left:auto; flex:0 0 auto; background:#ffd400; color:#000000;
            font-weight:bold; letter-spacing:.12em; font-size:.95rem;
            padding:8px 14px; border:3px solid #ffffff; }
  .corpo-placa { padding:24px 26px 28px; }
  .corpo-placa p { margin-top:0; }
  label { display:block; font-weight:bold; font-size:1.15rem;
          text-transform:uppercase; letter-spacing:.06em; margin:22px 0 4px; }
  .dica { margin:0 0 8px; font-size:1.05rem; }
  textarea { width:100%; min-height:168px; padding:14px;
             font-family:"DejaVu Sans Mono", Consolas, monospace;
             font-size:1rem; line-height:1.5; border:3px solid #000000;
             border-radius:10px; background:#ffffff; color:#111111; }
  input[type="text"] { min-height:56px; padding:10px 14px; font-size:1.1rem;
             font-family:"DejaVu Sans Mono", Consolas, monospace;
             border:3px solid #000000; border-radius:10px;
             background:#ffffff; color:#111111; }
  input[type="color"] { width:76px; height:56px; padding:5px;
             border:3px solid #000000; border-radius:10px;
             background:#ffffff; vertical-align:middle; }
  .botoes { display:flex; flex-wrap:wrap; gap:14px; margin-top:24px; }
  button { min-height:56px; min-width:56px; padding:14px 26px;
           font:inherit; font-weight:bold; text-transform:uppercase;
           letter-spacing:.05em; border:3px solid #000000; border-radius:12px;
           cursor:pointer; background:#000000; color:#ffd400;
           box-shadow:5px 5px 0 #000000;
           transition:transform .12s ease, box-shadow .12s ease; }
  button.secundario { background:#ffd400; color:#000000; }
  button.terciario { background:#ffffff; color:#000000; }
  button:hover { transform:translate(-2px, -2px);
                 box-shadow:7px 7px 0 #000000; }
  button:active { transform:translate(3px, 3px); box-shadow:2px 2px 0 #000000; }

  .titulo-resultado { font-size:1.4rem; text-transform:uppercase;
                      border-left:16px solid #ffd400; padding-left:14px;
                      margin:30px 0 14px; }
  .resumo { display:flex; flex-wrap:wrap; gap:14px; margin:0 0 18px; }
  .selo { display:inline-flex; align-items:center; gap:12px;
          border:4px solid #000000; border-radius:16px; padding:10px 18px;
          font-weight:bold; font-size:1.1rem; background:#ffffff; color:#111111; }
  .selo strong { font-size:2rem; line-height:1; }
  .selo.erro { background:#8f1d12; color:#ffffff; }
  .selo.aviso { background:#ffd400; color:#000000; }
  .selo.ok { background:#14532d; color:#ffffff; }
  ul.achados { list-style:none; margin:0; padding:0; }
  ul.achados li { background:#fffbe6; color:#111111;
                  border:3px solid #000000; border-left:22px solid #ffd400;
                  border-radius:10px; padding:14px 18px; margin-bottom:12px; }
  .regra { font-family:"DejaVu Sans Mono", Consolas, monospace; font-size:.95rem;
           font-weight:bold; background:#000000; color:#ffd400;
           padding:3px 10px; border-radius:6px; white-space:nowrap; }
  .tabela-rolavel { overflow-x:auto; }
  table { border-collapse:collapse; width:100%; margin-top:16px;
          font-size:1.05rem; }
  caption { text-align:left; font-weight:bold; font-size:1.2rem;
            text-transform:uppercase; padding-bottom:10px; }
  th, td { border:3px solid #000000; padding:11px 14px; text-align:left; }
  th { background:#000000; color:#ffd400; text-transform:uppercase;
       letter-spacing:.06em; }
  td { background:#ffffff; color:#111111; }
  tr:nth-child(even) td { background:#f2f2ea; color:#111111; }
  .amostra { display:inline-block; width:32px; height:32px;
             border:3px solid #000000; border-radius:6px;
             vertical-align:middle; margin-right:10px; }

  .linha-cor { display:flex; flex-wrap:wrap; gap:18px; align-items:stretch;
               margin-top:8px; }
  .campo-cor { border:3px solid #000000; border-radius:14px; padding:16px 18px;
               background:#ffffff; color:#111111; }
  .campo-cor label { margin-top:0; }
  .campo-cor .controles { display:flex; gap:12px; align-items:center;
                          margin-top:10px; }
  #botao-contraste { align-self:center; }
  #resultado-contraste { font-size:1.45rem; font-weight:bold; line-height:1.45;
                         margin:24px 0 0; background:#000000; color:#ffd400;
                         border:5px solid #ffd400; outline:3px solid #000000;
                         border-radius:16px; padding:18px 22px; }
  #resultado-contraste:empty { display:none; }

  .travessia { height:46px; border-top:5px solid #000000;
               border-bottom:5px solid #000000;
               background-image:repeating-linear-gradient(90deg,
                 #ffffff 0 68px, #111111 68px 136px); }
  footer { background:#000000; color:#ffffff; padding:26px 20px 34px; }
  footer .dentro { max-width:1080px; margin:0 auto; font-size:1.1rem; }
  footer strong { color:#ffd400; }

  @media (max-width:760px) {
    .numero-grande { display:none; }
    .pictograma-mestre { width:92px; height:92px; }
    .pictograma-mestre svg { width:74px; height:74px; }
    .percurso { grid-template-columns:44px minmax(0, 1fr); column-gap:16px;
                padding-left:12px; padding-right:16px; }
    .placa::before { left:-65px; width:44px; background-size:22px 26px; }
    .corpo-placa { padding:20px 18px 24px; }
    .parada { display:none; }
  }
  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior:auto; }
    button { transition:none; }
    button:hover, button:active { transform:none; }
  }
  @media (forced-colors: active) {
    .faixa-alerta, .pista, .travessia, .placa::before { display:none; }
    .placa, button, .rota a, .selo { border:2px solid ButtonText;
                                     box-shadow:none; }
  }
</style>
</head>
<body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="placa-mestra">
  <div class="mestra-dentro">
    <div class="pictograma-mestre" aria-hidden="true">
      <svg viewBox="0 0 120 120" focusable="false">
        <circle cx="50" cy="20" r="11" fill="#000000"></circle>
        <path d="M50 34 L44 64 M49 44 L71 58 M44 64 L31 94 M44 64 L61 91"
              fill="none" stroke="#000000" stroke-width="11" stroke-linecap="round"></path>
        <path d="M71 58 L93 101" fill="none" stroke="#000000"
              stroke-width="7" stroke-linecap="round"></path>
        <circle cx="95" cy="104" r="5" fill="#000000"></circle>
        <circle cx="22" cy="106" r="5" fill="#000000"></circle>
        <circle cx="46" cy="106" r="5" fill="#000000"></circle>
        <circle cx="70" cy="106" r="5" fill="#000000"></circle>
      </svg>
    </div>
    <div>
      <p class="linha-placa">Sinalização · acessibilidade local</p>
      <h1><span class="numero">ARA 410</span> Acessa</h1>
      <p class="slogan">Todo mundo entra pela mesma porta — auditoria de acessibilidade que roda só na sua máquina.</p>
    </div>
    <div class="numero-grande" aria-hidden="true">410</div>
  </div>
</header>
<div class="faixa-alerta" aria-hidden="true"></div>
<nav class="rota" aria-label="Rota desta página">
  <span class="rota-titulo" aria-hidden="true">Siga a faixa</span>
  <a href="#analisar"><span class="seta" aria-hidden="true">1 →</span> Analisar HTML e CSS</a>
  <a href="#contraste"><span class="seta" aria-hidden="true">2 →</span> Calculadora de contraste</a>
</nav>
<main id="conteudo" class="percurso">
  <div class="pista" aria-hidden="true"></div>
  <div class="placas">
    <section class="placa" id="analisar" aria-labelledby="titulo-analise">
      <div class="cabeca-placa">
        <div class="picto-caixa" aria-hidden="true">
          <svg viewBox="0 0 120 120" focusable="false">
            <rect x="20" y="12" width="54" height="88" fill="#ffffff"
                  stroke="#000000" stroke-width="7"></rect>
            <path d="M31 34 H63 M31 50 H63 M31 66 H50" fill="none"
                  stroke="#000000" stroke-width="7" stroke-linecap="round"></path>
            <circle cx="79" cy="79" r="24" fill="#ffd400" fill-opacity="0.35"
                    stroke="#000000" stroke-width="9"></circle>
            <path d="M97 97 L111 111" fill="none" stroke="#000000"
                  stroke-width="11" stroke-linecap="round"></path>
          </svg>
        </div>
        <h2 id="titulo-analise">Analisar HTML e CSS</h2>
        <span class="parada" aria-hidden="true">Parada 1</span>
      </div>
      <div class="corpo-placa">
        <p>Cole o código abaixo. A análise acontece neste computador, em
        <strong>127.0.0.1</strong> — nenhuma página é enviada a serviço nenhum.</p>
        <label for="campo-html">HTML da página</label>
        <p class="dica" id="dica-html">O documento inteiro, do <code>&lt;!DOCTYPE html&gt;</code> ao fim.</p>
        <textarea id="campo-html" spellcheck="false" aria-describedby="dica-html" placeholder="&lt;!DOCTYPE html&gt;…"></textarea>
        <label for="campo-css">CSS (opcional)</label>
        <p class="dica" id="dica-css">As regras de estilo, para conferir contraste e alvos de toque.</p>
        <textarea id="campo-css" spellcheck="false" aria-describedby="dica-css" placeholder=".botao { color: …; }"></textarea>
        <div class="botoes">
          <button type="button" id="botao-analisar">Analisar</button>
          <button type="button" id="botao-exemplo" class="secundario">Carregar o exemplo da padaria</button>
          <button type="button" id="botao-limpar" class="terciario">Limpar</button>
        </div>
        <div id="resultado" aria-live="polite"></div>
      </div>
    </section>

    <div class="faixa-alerta faixa-curta" aria-hidden="true"></div>

    <section class="placa" id="contraste" aria-labelledby="titulo-contraste">
      <div class="cabeca-placa">
        <div class="picto-caixa" aria-hidden="true">
          <svg viewBox="0 0 120 120" focusable="false">
            <circle cx="60" cy="60" r="45" fill="#ffffff"
                    stroke="#000000" stroke-width="7"></circle>
            <path d="M60 15 A45 45 0 0 0 60 105 Z" fill="#000000"></path>
            <text x="40" y="76" text-anchor="middle" font-family="Verdana, sans-serif"
                  font-size="38" font-weight="bold" fill="#ffffff">A</text>
            <text x="81" y="76" text-anchor="middle" font-family="Verdana, sans-serif"
                  font-size="38" font-weight="bold" fill="#000000">a</text>
          </svg>
        </div>
        <h2 id="titulo-contraste">Calculadora de contraste WCAG</h2>
        <span class="parada" aria-hidden="true">Parada 2</span>
      </div>
      <div class="corpo-placa">
        <p>Escolha a cor do texto e a do fundo. O mínimo AA é
        <strong>4,50:1</strong> para texto normal e <strong>3,00:1</strong> para texto grande.</p>
        <div class="linha-cor">
          <div class="campo-cor">
            <label for="cor-frente">Cor do texto</label>
            <div class="controles">
              <input type="color" id="cor-frente" value="#1a1a1a">
              <input type="text" id="texto-frente" value="#1a1a1a" size="9" aria-label="Cor do texto em hexadecimal">
            </div>
          </div>
          <div class="campo-cor">
            <label for="cor-fundo">Cor do fundo</label>
            <div class="controles">
              <input type="color" id="cor-fundo" value="#ffffff">
              <input type="text" id="texto-fundo" value="#ffffff" size="9" aria-label="Cor do fundo em hexadecimal">
            </div>
          </div>
          <button type="button" id="botao-contraste">Calcular</button>
        </div>
        <p id="resultado-contraste" aria-live="polite"></p>
      </div>
    </section>
  </div>
</main>
<div class="travessia" aria-hidden="true"></div>
<footer>
  <div class="dentro">
    <p><strong>ARA 410 Acessa</strong> · família 4xx de ferramentas locais e
    privadas · análise estática de HTML/CSS declarado, sem renderizar a página.
    Fim da faixa — atravesse com segurança.</p>
  </div>
</footer>
<script>
"use strict";
const $ = (id) => document.getElementById(id);
function escapar(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
async function analisar() {
  const html = $("campo-html").value;
  const css = $("campo-css").value;
  const caixa = $("resultado");
  caixa.innerHTML = "<p>Analisando…</p>";
  try {
    const resposta = await fetch("/api/analisar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ html, css }),
    });
    const dados = await resposta.json();
    if (!resposta.ok) {
      caixa.innerHTML = "<p><strong>Não deu:</strong> " + escapar(dados.erro || resposta.status) + "</p>";
      return;
    }
    const r = dados.resumo;
    let htmlSaida = '<h3 class="titulo-resultado">Resultado da auditoria</h3>' +
      '<div class="resumo">' +
      '<span class="selo erro"><strong>' + r.erros + "</strong> erro(s)</span>" +
      '<span class="selo aviso"><strong>' + r.avisos + "</strong> aviso(s)</span>" +
      '<span class="selo ' + (r.paresReprovados === 0 ? "ok" : "erro") + '"><strong>' +
      r.paresReprovados + "</strong> de " + r.paresAvaliados +
      " par(es) de contraste reprovado(s)</span></div>";
    if (dados.achados.length === 0) {
      htmlSaida += "<p><strong>Nenhum achado.</strong> A porta está aberta para todo mundo.</p>";
    } else {
      htmlSaida += '<ul class="achados">';
      for (const a of dados.achados) {
        htmlSaida += "<li><span class=\\"regra\\">" + escapar(a.regra) + "</span> " +
          "<strong>" + escapar(a.arquivo) + ":" + a.linha + "</strong> (" +
          escapar(a.severidade) + ") — " + escapar(a.mensagem) + "</li>";
      }
      htmlSaida += "</ul>";
    }
    if (dados.pares.length > 0) {
      htmlSaida += '<div class="tabela-rolavel"><table><caption>Pares cor/fundo avaliados</caption>' +
        "<thead><tr><th>Origem</th><th>Texto</th><th>Fundo</th><th>Razão</th><th>AA</th></tr></thead><tbody>";
      for (const p of dados.pares) {
        htmlSaida += "<tr><td>" + escapar(p.origem) + "</td>" +
          '<td><span class="amostra" style="background:' + p.frente + '"></span>' + p.frente + "</td>" +
          '<td><span class="amostra" style="background:' + p.fundo + '"></span>' + p.fundo + "</td>" +
          "<td>" + p.razao.toFixed(2).replace(".", ",") + ":1</td>" +
          "<td>" + (p.passaAA ? "passa" : "reprova") + "</td></tr>";
      }
      htmlSaida += "</tbody></table></div>";
    }
    caixa.innerHTML = htmlSaida;
  } catch (e) {
    caixa.innerHTML = "<p><strong>Falha de comunicação local:</strong> " + escapar(e.message) + "</p>";
  }
}
$("botao-analisar").addEventListener("click", analisar);
$("botao-limpar").addEventListener("click", () => {
  $("campo-html").value = ""; $("campo-css").value = ""; $("resultado").innerHTML = "";
  $("campo-html").focus();
});
$("botao-exemplo").addEventListener("click", async () => {
  const resposta = await fetch("/api/exemplo");
  const dados = await resposta.json();
  $("campo-html").value = dados.html;
  $("campo-css").value = dados.css;
  analisar();
});
function sincronizar(corId, textoId) {
  $(corId).addEventListener("input", () => { $(textoId).value = $(corId).value; });
  $(textoId).addEventListener("change", () => {
    if (/^#[0-9a-fA-F]{6}$/.test($(textoId).value.trim())) $(corId).value = $(textoId).value.trim();
  });
}
sincronizar("cor-frente", "texto-frente");
sincronizar("cor-fundo", "texto-fundo");
$("botao-contraste").addEventListener("click", async () => {
  const frente = encodeURIComponent($("texto-frente").value.trim());
  const fundo = encodeURIComponent($("texto-fundo").value.trim());
  const resposta = await fetch("/api/contraste?frente=" + frente + "&fundo=" + fundo);
  const dados = await resposta.json();
  $("resultado-contraste").textContent = resposta.ok
    ? "Contraste " + dados.formatado + " — AA texto normal: " + (dados.aaNormal ? "passa" : "reprova") +
      "; AA texto grande: " + (dados.aaGrande ? "passa" : "reprova") +
      "; AAA texto normal: " + (dados.aaaNormal ? "passa" : "reprova") + "."
    : "Não deu: " + (dados.erro || resposta.status);
});
</script>
</body>
</html>
`;

function enviarJson(res: ServerResponse, status: number, corpo: unknown): void {
  const texto = JSON.stringify(corpo);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(texto),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  });
  res.end(texto);
}

function lerCorpo(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on("data", (parte: Buffer) => {
      total += parte.length;
      if (total > LIMITE_CORPO) {
        reject(new Error("corpo grande demais"));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on("end", () => resolve(Buffer.concat(partes).toString("utf-8")));
    req.on("error", reject);
  });
}

const ROTAS: Record<string, string[]> = {
  "/": ["GET"],
  "/api/saude": ["GET"],
  "/api/exemplo": ["GET"],
  "/api/contraste": ["GET"],
  "/api/analisar": ["POST"],
};

export function criarServidor(): Server {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const caminho = url.pathname;
    const metodo = req.method ?? "GET";

    if (!(caminho in ROTAS)) {
      enviarJson(res, 404, { erro: `rota não encontrada: ${caminho}` });
      return;
    }
    if (!ROTAS[caminho].includes(metodo)) {
      res.setHeader("Allow", ROTAS[caminho].join(", "));
      enviarJson(res, 405, {
        erro: `método ${metodo} não permitido em ${caminho}; use ${ROTAS[caminho].join(" ou ")}`,
      });
      return;
    }

    try {
      if (caminho === "/") {
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Length": Buffer.byteLength(PAGINA),
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "no-store",
          "Content-Security-Policy":
            "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'",
        });
        res.end(PAGINA);
        return;
      }

      if (caminho === "/api/saude") {
        enviarJson(res, 200, { ok: true, servico: "ara410-acessa", versao: "1.0.0" });
        return;
      }

      if (caminho === "/api/exemplo") {
        enviarJson(res, 200, { html: EXEMPLO_HTML, css: EXEMPLO_CSS });
        return;
      }

      if (caminho === "/api/contraste") {
        const frente = url.searchParams.get("frente") ?? "";
        const fundo = url.searchParams.get("fundo") ?? "";
        const razao = contrasteTexto(frente, fundo);
        if (razao === null) {
          enviarJson(res, 400, {
            erro: "informe frente e fundo como cores CSS válidas, ex.: ?frente=%231a1a1a&fundo=%23ffffff",
          });
          return;
        }
        const avaliacao = avaliarContraste(razao);
        enviarJson(res, 200, {
          frente,
          fundo,
          razao: Math.round(razao * 100) / 100,
          formatado: formatarRazao(razao),
          aaNormal: avaliacao.aaNormal,
          aaaNormal: avaliacao.aaaNormal,
          aaGrande: avaliacao.aaGrande,
          aaaGrande: avaliacao.aaaGrande,
        });
        return;
      }

      // POST /api/analisar
      const corpoTexto = await lerCorpo(req);
      let corpo: unknown;
      try {
        corpo = JSON.parse(corpoTexto);
      } catch {
        enviarJson(res, 400, { erro: "corpo não é JSON válido" });
        return;
      }
      const dados = corpo as { html?: unknown; css?: unknown };
      if (typeof dados.html !== "string" && typeof dados.css !== "string") {
        enviarJson(res, 400, {
          erro: 'informe ao menos um campo de texto: {"html": "…", "css": "…"}',
        });
        return;
      }
      if (
        (dados.html !== undefined && typeof dados.html !== "string") ||
        (dados.css !== undefined && typeof dados.css !== "string")
      ) {
        enviarJson(res, 400, { erro: "html e css devem ser textos" });
        return;
      }
      const fontes = [];
      if (typeof dados.html === "string" && dados.html.trim() !== "") {
        fontes.push({ nome: "pagina.html", conteudo: dados.html });
      }
      if (typeof dados.css === "string" && dados.css.trim() !== "") {
        fontes.push({ nome: "estilo.css", conteudo: dados.css });
      }
      if (fontes.length === 0) {
        enviarJson(res, 400, { erro: "html e css estão vazios: nada para analisar" });
        return;
      }
      enviarJson(res, 200, analisarArquivos(fontes));
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : "erro inesperado";
      if (mensagem === "corpo grande demais") {
        enviarJson(res, 400, { erro: `corpo acima do limite de ${LIMITE_CORPO} bytes` });
      } else if (!res.headersSent) {
        enviarJson(res, 400, { erro: mensagem });
      }
    }
  });
}

export function servir(porta = PORTA_PADRAO): Server {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 410 Acessa em http://127.0.0.1:${porta} (só nesta máquina)`);
  });
  return servidor;
}
