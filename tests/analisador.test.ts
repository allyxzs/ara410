// analisador.test.ts — cada regra, o exemplo embutido e o scan de pasta.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analisarArquivos, analisarCss, paraPx } from "../src/analisador.ts";
import type { Relatorio } from "../src/analisador.ts";
import { EXEMPLO_CSS, EXEMPLO_HTML, fontesDoExemplo } from "../src/exemplo.ts";
import { coletarFontes } from "../src/main.ts";
import { gerarGrafico } from "../src/grafico.ts";

function rel(html: string, css = ""): Relatorio {
  const fontes = [{ nome: "pagina.html", conteudo: html }];
  if (css) fontes.push({ nome: "estilo.css", conteudo: css });
  return analisarArquivos(fontes);
}

function regras(r: Relatorio): string[] {
  return r.achados.map((a) => a.regra);
}

const DOC_OK =
  '<!DOCTYPE html><html lang="pt-BR"><head><title>Oi</title></head>' +
  "<body><h1>Oi</h1></body></html>";

test("documento conforme não gera achado", () => {
  assert.equal(rel(DOC_OK).achados.length, 0);
});

test("html sem lang é erro", () => {
  const r = rel("<html><head><title>x</title></head><body><h1>x</h1></body></html>");
  assert.deepEqual(regras(r), ["lang-ausente"]);
});

test("lang vazio também conta como ausente", () => {
  const r = rel('<html lang=""><head><title>x</title></head><body></body></html>');
  assert.ok(regras(r).includes("lang-ausente"));
});

test("fragmento sem <html> não cobra lang nem título", () => {
  assert.equal(rel("<p>oi</p>").achados.length, 0);
});

test("documento sem title é erro", () => {
  const r = rel('<html lang="pt-BR"><body><h1>x</h1></body></html>');
  assert.deepEqual(regras(r), ["titulo-ausente"]);
});

test("img sem alt é erro; alt vazio e alt descritivo passam", () => {
  assert.deepEqual(regras(rel('<img src="a.jpg">')), ["img-sem-alt"]);
  assert.equal(rel('<img src="a.jpg" alt="">').achados.length, 0);
  assert.equal(rel('<img src="a.jpg" alt="Um gato">').achados.length, 0);
});

test("tabindex positivo é erro; 0 e -1 passam", () => {
  assert.deepEqual(regras(rel('<button tabindex="2">x</button>')), ["tabindex-positivo"]);
  assert.equal(rel('<button tabindex="0">x</button>').achados.length, 0);
  assert.equal(rel('<div tabindex="-1">x</div>').achados.length, 0);
});

test("aria desconhecido é erro", () => {
  assert.deepEqual(regras(rel('<div aria-oculto="sim">x</div>')), ["aria-invalido"]);
});

test("aria booleano com valor estranho é erro", () => {
  assert.deepEqual(regras(rel('<div aria-hidden="talvez">x</div>')), ["aria-invalido"]);
  assert.equal(rel('<div aria-hidden="true">x</div>').achados.length, 0);
});

test("aria-live só aceita off/polite/assertive", () => {
  assert.deepEqual(regras(rel('<div aria-live="gritando">x</div>')), ["aria-invalido"]);
  assert.equal(rel('<div aria-live="polite">x</div>').achados.length, 0);
});

test("aria-label e aria-labelledby válidos passam", () => {
  assert.equal(rel('<button aria-label="Fechar">×</button>').achados.length, 0);
});

test("input sem label é erro, placeholder não salva", () => {
  assert.deepEqual(
    regras(rel('<input id="n" type="text" placeholder="Nome">')),
    ["input-sem-label"],
  );
});

test("label for=, label envolvendo e aria-label rotulam", () => {
  assert.equal(rel('<label for="n">Nome</label><input id="n">').achados.length, 0);
  assert.equal(rel("<label>Nome <input></label>").achados.length, 0);
  assert.equal(rel('<input aria-label="Nome">').achados.length, 0);
  assert.equal(rel('<span id="r">Nome</span><input aria-labelledby="r">').achados.length, 0);
});

test("hidden/submit/button não precisam de label; select e textarea precisam", () => {
  assert.equal(rel('<input type="hidden"><input type="submit" value="Vai">').achados.length, 0);
  assert.deepEqual(regras(rel("<select></select>")), ["input-sem-label"]);
  assert.deepEqual(regras(rel("<textarea></textarea>")), ["input-sem-label"]);
});

test("salto h1→h3 é erro de hierarquia", () => {
  assert.deepEqual(regras(rel("<h1>a</h1><h3>b</h3>")), ["hierarquia-headings"]);
});

test("h1→h2→h3→h2 é hierarquia sadia", () => {
  assert.equal(rel("<h1>a</h1><h2>b</h2><h3>c</h3><h2>d</h2>").achados.length, 0);
});

test("começar em h2 é aviso; dois h1 é aviso", () => {
  const r1 = rel("<h2>a</h2>");
  assert.equal(r1.achados[0].severidade, "aviso");
  const r2 = rel("<h1>a</h1><h1>b</h1>");
  assert.equal(r2.resumo.avisos, 1);
  assert.equal(r2.resumo.erros, 0);
});

test("contraste inline insuficiente é erro com a razão na mensagem", () => {
  const r = rel('<p style="color:#999999;background-color:#ffffff">x</p>');
  assert.deepEqual(regras(r), ["contraste-insuficiente"]);
  assert.match(r.achados[0].mensagem, /2,85:1/);
  assert.equal(r.pares[0].razao, 2.85);
  assert.equal(r.pares[0].passaAA, false);
});

test("contraste inline conforme passa e entra nos pares", () => {
  const r = rel('<p style="color:#1a1a1a;background:#fff">x</p>');
  assert.equal(r.achados.length, 0);
  assert.equal(r.pares.length, 1);
  assert.equal(r.pares[0].razao, 17.4);
});

test("só color sem fundo não vira par (não inventa fundo)", () => {
  const r = rel('<p style="color:#999999">x</p>');
  assert.equal(r.pares.length, 0);
  assert.equal(r.achados.length, 0);
});

test("regra CSS com cor e fundo é avaliada", () => {
  const r = rel("<p>x</p>", ".apagado { color:#aaaaaa; background-color:#ffffff; }");
  assert.deepEqual(regras(r), ["contraste-insuficiente"]);
  assert.equal(r.pares[0].razao, 2.32);
});

test("texto grande usa mínimo 3:1", () => {
  const css = ".chamada { font-size:28px; font-weight:bold; color:#8a8a8a; background-color:#fff; }";
  const r = rel("<p>x</p>", css);
  assert.equal(r.achados.length, 0);
  assert.equal(r.pares[0].textoGrande, true);
  assert.equal(r.pares[0].minimoAA, 3);
});

test("o mesmo cinza em texto normal reprova", () => {
  const r = rel("<p>x</p>", ".normal { color:#8a8a8a; background-color:#fff; }");
  assert.deepEqual(regras(r), ["contraste-insuficiente"]);
});

test("alvo de 28px é aviso; 16px é erro; 48px passa", () => {
  const aviso = rel("<p>x</p>", "button.a { width:28px; height:28px; }");
  assert.equal(aviso.achados[0].regra, "alvo-pequeno");
  assert.equal(aviso.achados[0].severidade, "aviso");
  const erro = rel("<p>x</p>", "button.b { width:16px; height:16px; }");
  assert.equal(erro.achados[0].severidade, "erro");
  assert.equal(rel("<p>x</p>", "a.menu { width:160px; height:48px; }").achados.length, 0);
});

test("min-height generoso salva alvo com height pequeno", () => {
  const r = rel("<p>x</p>", "button.c { height:20px; min-height:48px; }");
  assert.equal(r.achados.length, 0);
});

test("div pequena não é alvo de toque", () => {
  assert.equal(rel("<p>x</p>", "div.caixa { width:10px; height:10px; }").achados.length, 0);
});

test("paraPx converte px, rem, em e pt", () => {
  assert.equal(paraPx("44px"), 44);
  assert.equal(paraPx("2.75rem"), 44);
  assert.equal(paraPx("1em"), 16);
  assert.equal(paraPx("33pt"), 44);
  assert.equal(paraPx("50%"), null);
  assert.equal(paraPx("auto"), null);
});

test("CSS dentro de <style> é analisado com linha certa", () => {
  const html = "<style>\n.apagado { color:#aaaaaa; background-color:#fff; }\n</style><p>x</p>";
  const r = rel(html);
  assert.deepEqual(regras(r), ["contraste-insuficiente"]);
  assert.equal(r.achados[0].linha, 2);
});

test("@media não esconde regras de dentro", () => {
  const css = "@media (max-width:600px) { .a { color:#aaaaaa; background-color:#fff; } }";
  assert.deepEqual(regras(rel("<p>x</p>", css)), ["contraste-insuficiente"]);
});

test("comentários não geram achado nem deslocam linha", () => {
  const html = "<!-- <img src=x> -->\n<img src=\"y.jpg\">";
  const r = rel(html);
  assert.equal(r.achados.length, 1);
  assert.equal(r.achados[0].linha, 2);
  const regrasCss = analisarCss("/* .a{color:red} */\n.b { color:#000; }");
  assert.equal(regrasCss.length, 1);
  assert.equal(regrasCss[0].linha, 2);
});

test("exemplo embutido: 11 erros, 1 aviso, 7 pares, 2 reprovados", () => {
  const r = analisarArquivos(fontesDoExemplo());
  assert.equal(r.resumo.erros, 11);
  assert.equal(r.resumo.avisos, 1);
  assert.equal(r.resumo.paresAvaliados, 7);
  assert.equal(r.resumo.paresReprovados, 2);
  assert.equal(r.resumo.porRegra["aria-invalido"], 2);
  assert.equal(r.resumo.porRegra["input-sem-label"], 2);
  assert.equal(r.resumo.porRegra["contraste-insuficiente"], 2);
  assert.equal(r.resumo.porRegra["alvo-pequeno"], 2);
});

test("arquivos de exemplo/ são idênticos aos embutidos", () => {
  const raiz = new URL("..", import.meta.url).pathname;
  assert.equal(readFileSync(join(raiz, "exemplo/pagina.html"), "utf-8"), EXEMPLO_HTML);
  assert.equal(readFileSync(join(raiz, "exemplo/estilo.css"), "utf-8"), EXEMPLO_CSS);
});

test("scan coleta .html/.css recursivo e ignora node_modules", () => {
  const pasta = mkdtempSync(join(tmpdir(), "ara410-"));
  writeFileSync(join(pasta, "index.html"), DOC_OK);
  mkdirSync(join(pasta, "sub"));
  writeFileSync(join(pasta, "sub", "extra.css"), "body { color:#000; background-color:#fff; }");
  mkdirSync(join(pasta, "node_modules"));
  writeFileSync(join(pasta, "node_modules", "lixo.html"), "<img src=x>");
  writeFileSync(join(pasta, "notas.txt"), "<img src=x>");
  const fontes = coletarFontes(pasta);
  assert.deepEqual(fontes.map((f) => f.nome), ["index.html", "sub/extra.css"]);
  assert.equal(analisarArquivos(fontes).achados.length, 0);
});

test("grafico é determinístico e cita os números do exemplo", () => {
  const a = gerarGrafico();
  const b = gerarGrafico();
  assert.equal(a, b);
  assert.match(a, /11 erros e 1 aviso/);
  assert.match(a, /2,32:1/);
  assert.ok(a.startsWith("<svg"));
  assert.ok(a.endsWith("</svg>\n"));
});
