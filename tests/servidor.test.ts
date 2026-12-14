// servidor.test.ts — API JSON 200/400/404/405 em porta efêmera local.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { criarServidor } from "../src/servidor.ts";
import { analisarArquivos } from "../src/analisador.ts";

let servidor: Server;
let base = "";

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const endereco = servidor.address() as AddressInfo;
  base = `http://127.0.0.1:${endereco.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => servidor.close(() => resolve()));
});

test("GET / entrega a página, ela mesma acessível", async () => {
  const r = await fetch(base + "/");
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /<html lang="pt-BR">/);
  assert.match(html, /<title>ARA 410 Acessa/);
  assert.match(html, /for="campo-html"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /Todo mundo entra pela mesma porta/);
});

test("GET /api/saude responde 200", async () => {
  const r = await fetch(base + "/api/saude");
  assert.equal(r.status, 200);
  const dados = await r.json();
  assert.equal(dados.ok, true);
  assert.equal(dados.servico, "ara410-acessa");
});

test("GET /api/exemplo traz html e css da padaria", async () => {
  const r = await fetch(base + "/api/exemplo");
  assert.equal(r.status, 200);
  const dados = await r.json();
  assert.match(dados.html, /Padaria Pão Dourado/);
  assert.match(dados.css, /\.apagado/);
});

test("GET /api/contraste preto/branco = 21", async () => {
  const r = await fetch(base + "/api/contraste?frente=%23000000&fundo=%23ffffff");
  assert.equal(r.status, 200);
  const dados = await r.json();
  assert.equal(dados.razao, 21);
  assert.equal(dados.formatado, "21,00:1");
  assert.equal(dados.aaNormal, true);
  assert.equal(dados.aaaNormal, true);
});

test("GET /api/contraste com cor inválida é 400", async () => {
  const r = await fetch(base + "/api/contraste?frente=banana&fundo=%23fff");
  assert.equal(r.status, 400);
  const dados = await r.json();
  assert.ok(dados.erro);
});

test("POST /api/analisar encontra as violações do exemplo", async () => {
  const exemplo = await (await fetch(base + "/api/exemplo")).json();
  const r = await fetch(base + "/api/analisar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ html: exemplo.html, css: exemplo.css }),
  });
  assert.equal(r.status, 200);
  const dados = await r.json();
  assert.equal(dados.resumo.erros, 11);
  assert.equal(dados.resumo.avisos, 1);
  assert.equal(dados.resumo.paresAvaliados, 7);
});

test("POST /api/analisar só com css também funciona", async () => {
  const r = await fetch(base + "/api/analisar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ css: ".a { color:#aaaaaa; background-color:#fff; }" }),
  });
  assert.equal(r.status, 200);
  const dados = await r.json();
  assert.equal(dados.resumo.erros, 1);
});

test("POST /api/analisar com JSON quebrado é 400", async () => {
  const r = await fetch(base + "/api/analisar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{isto não é json",
  });
  assert.equal(r.status, 400);
});

test("POST /api/analisar vazio é 400", async () => {
  const r = await fetch(base + "/api/analisar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ html: "   ", css: "" }),
  });
  assert.equal(r.status, 400);
});

test("POST /api/analisar com tipo errado é 400", async () => {
  const r = await fetch(base + "/api/analisar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ html: 42 }),
  });
  assert.equal(r.status, 400);
});

test("rota desconhecida é 404 em JSON", async () => {
  const r = await fetch(base + "/api/nada");
  assert.equal(r.status, 404);
  const dados = await r.json();
  assert.match(dados.erro, /não encontrada/);
});

test("método errado é 405 com Allow", async () => {
  const r = await fetch(base + "/api/analisar", { method: "GET" });
  assert.equal(r.status, 405);
  assert.match(r.headers.get("allow") ?? "", /POST/);
  const r2 = await fetch(base + "/", { method: "DELETE" });
  assert.equal(r2.status, 405);
});

test("a própria interface passa na auditoria do ARA 410", async () => {
  const html = await (await fetch(base + "/")).text();
  const relatorio = analisarArquivos([{ nome: "index.html", conteudo: html }]);
  assert.equal(relatorio.resumo.erros, 0);
  assert.equal(relatorio.resumo.avisos, 0);
  assert.ok(relatorio.resumo.paresAvaliados >= 3);
  assert.equal(relatorio.resumo.paresReprovados, 0);
});
