// servidor.ts — interface web local e API JSON do ARA 410.
//
// Escuta somente em 127.0.0.1: nada sai da máquina, nenhuma página é
// enviada a serviço algum. A própria interface segue o que prega:
// lang, rótulos, foco visível, alvos de 48px e contraste folgado.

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
  :root { --concreto:#e6e2d9; --painel:#fffdf6; --tinta:#1c1c1c;
          --amarelo:#f7c948; --amarelo-escuro:#8a5a00; --azul:#14213d; }
  * { box-sizing: border-box; }
  body { margin:0; background:#e6e2d9; color:#1c1c1c;
         font-family: Verdana, Geneva, sans-serif; line-height:1.55; }
  .pular { position:absolute; left:-9999px; top:0; background:var(--azul);
           color:#fff; padding:14px 20px; z-index:10; }
  .pular:focus { left:12px; top:12px; }
  header { background:#14213d; color:#ffffff; padding:28px 20px 22px; }
  header .dentro, main .dentro { max-width:920px; margin:0 auto; }
  h1 { font-family:Georgia, serif; font-size:2rem; margin:0 0 6px; }
  h1 .numero { color:var(--amarelo); }
  .slogan { margin:0; font-size:1.05rem; }
  .faixa-tatil { height:30px; background-color:var(--amarelo);
    background-image: radial-gradient(circle at 15px 15px, #e0a800 7px, #8a5a00 8px, transparent 9px);
    background-size:44px 30px; border-bottom:3px solid var(--amarelo-escuro); }
  main { padding:24px 20px 40px; }
  section { background:var(--painel); border:1px solid #b9b3a4; border-radius:10px;
            padding:22px; margin-bottom:22px; }
  h2 { font-family:Georgia, serif; margin-top:0; font-size:1.4rem; }
  label { display:block; font-weight:bold; margin:16px 0 6px; }
  textarea { width:100%; min-height:150px; padding:12px; font-family:"DejaVu Sans Mono", monospace;
             font-size:.9rem; border:2px solid #6b6656; border-radius:6px; background:#fff; color:var(--tinta); }
  input[type="text"] { min-height:48px; padding:10px 12px; font-size:1rem;
             border:2px solid #6b6656; border-radius:6px; background:#fff; color:var(--tinta); }
  input[type="color"] { width:64px; height:48px; padding:4px; border:2px solid #6b6656;
             border-radius:6px; background:#fff; vertical-align:middle; }
  .botoes { display:flex; flex-wrap:wrap; gap:12px; margin-top:18px; }
  button { min-height:48px; min-width:48px; padding:12px 22px; font-size:1rem; font-weight:bold;
           border-radius:6px; border:2px solid var(--azul); cursor:pointer;
           background:#f7c948; color:#1c1c1c; }
  button.secundario { background:#fff; color:var(--azul); }
  button:hover { filter:brightness(1.06); }
  :focus-visible { outline:3px solid var(--amarelo-escuro); outline-offset:3px; }
  .resumo { display:flex; flex-wrap:wrap; gap:10px; margin:14px 0; }
  .selo { border:2px solid var(--azul); border-radius:999px; padding:6px 16px; font-weight:bold; background:#fff; }
  .selo.erro { background:#fbe3e0; border-color:#8f1d12; }
  .selo.ok { background:#e2f2df; border-color:#1e5c1a; }
  ul.achados { padding-left:22px; }
  ul.achados li { margin-bottom:10px; }
  .regra { font-family:"DejaVu Sans Mono", monospace; font-size:.85rem; background:#efe9d8;
           padding:2px 8px; border-radius:4px; }
  table { border-collapse:collapse; width:100%; margin-top:12px; }
  caption { text-align:left; font-weight:bold; padding-bottom:8px; }
  th, td { border:1px solid #b9b3a4; padding:9px 11px; text-align:left; }
  th { background:#efe9d8; }
  .amostra { display:inline-block; width:26px; height:26px; border:2px solid #6b6656;
             border-radius:4px; vertical-align:middle; margin-right:8px; }
  .linha-cor { display:flex; flex-wrap:wrap; gap:18px; align-items:end; }
  .linha-cor label { margin-top:0; }
  #resultado-contraste { font-size:1.15rem; font-weight:bold; margin-top:16px; }
  footer { padding:0 20px 34px; }
  footer .dentro { max-width:920px; margin:0 auto; }
  @media (max-width:640px) { h1 { font-size:1.6rem; } section { padding:16px; } }
</style>
</head>
<body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header>
  <div class="dentro">
    <h1><span class="numero">ARA 410</span> · Acessa</h1>
    <p class="slogan">Todo mundo entra pela mesma porta — auditoria de acessibilidade que roda só na sua máquina.</p>
  </div>
</header>
<div class="faixa-tatil" aria-hidden="true"></div>
<main id="conteudo">
  <div class="dentro">
    <section aria-labelledby="titulo-analise">
      <h2 id="titulo-analise">Analisar HTML e CSS</h2>
      <p>Cole o código abaixo. A análise acontece neste computador, em
      <strong>127.0.0.1</strong> — nenhuma página é enviada a serviço nenhum.</p>
      <label for="campo-html">HTML da página</label>
      <textarea id="campo-html" spellcheck="false" placeholder="&lt;!DOCTYPE html&gt;…"></textarea>
      <label for="campo-css">CSS (opcional)</label>
      <textarea id="campo-css" spellcheck="false" placeholder=".botao { color: …; }"></textarea>
      <div class="botoes">
        <button type="button" id="botao-analisar">Analisar</button>
        <button type="button" id="botao-exemplo" class="secundario">Carregar o exemplo da padaria</button>
        <button type="button" id="botao-limpar" class="secundario">Limpar</button>
      </div>
      <div id="resultado" aria-live="polite"></div>
    </section>

    <section aria-labelledby="titulo-contraste">
      <h2 id="titulo-contraste">Calculadora de contraste WCAG</h2>
      <p>Escolha a cor do texto e a do fundo. O mínimo AA é
      <strong>4,50:1</strong> para texto normal e <strong>3,00:1</strong> para texto grande.</p>
      <div class="linha-cor">
        <div>
          <label for="cor-frente">Cor do texto</label>
          <input type="color" id="cor-frente" value="#1a1a1a">
          <input type="text" id="texto-frente" value="#1a1a1a" size="9" aria-label="Cor do texto em hexadecimal">
        </div>
        <div>
          <label for="cor-fundo">Cor do fundo</label>
          <input type="color" id="cor-fundo" value="#ffffff">
          <input type="text" id="texto-fundo" value="#ffffff" size="9" aria-label="Cor do fundo em hexadecimal">
        </div>
        <button type="button" id="botao-contraste">Calcular</button>
      </div>
      <p id="resultado-contraste" aria-live="polite"></p>
    </section>
  </div>
</main>
<footer>
  <div class="dentro">
    <p>ARA 410 Acessa · família 4xx de ferramentas locais e privadas ·
    análise estática de HTML/CSS declarado, sem renderizar a página.</p>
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
    let htmlSaida = '<div class="resumo">' +
      '<span class="selo erro">' + r.erros + " erro(s)</span>" +
      '<span class="selo">' + r.avisos + " aviso(s)</span>" +
      '<span class="selo ' + (r.paresReprovados === 0 ? "ok" : "erro") + '">' +
      r.paresAvaliados + " par(es) de contraste, " + r.paresReprovados + " reprovado(s)</span></div>";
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
      htmlSaida += "<table><caption>Pares cor/fundo avaliados</caption>" +
        "<thead><tr><th>Origem</th><th>Texto</th><th>Fundo</th><th>Razão</th><th>AA</th></tr></thead><tbody>";
      for (const p of dados.pares) {
        htmlSaida += "<tr><td>" + escapar(p.origem) + "</td>" +
          '<td><span class="amostra" style="background:' + p.frente + '"></span>' + p.frente + "</td>" +
          '<td><span class="amostra" style="background:' + p.fundo + '"></span>' + p.fundo + "</td>" +
          "<td>" + p.razao.toFixed(2).replace(".", ",") + ":1</td>" +
          "<td>" + (p.passaAA ? "passa" : "reprova") + "</td></tr>";
      }
      htmlSaida += "</tbody></table>";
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
