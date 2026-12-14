// cor.test.ts — matemática WCAG conhecida e interpretação de cores CSS.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avaliarContraste,
  contraste,
  contrasteTexto,
  formatarRazao,
  interpretarCor,
  luminancia,
  paraHex,
} from "../src/cor.ts";

function perto(atual: number | null, esperado: number, tolerancia = 0.01): void {
  assert.ok(atual !== null, "razão não deveria ser null");
  assert.ok(
    Math.abs((atual as number) - esperado) <= tolerancia,
    `esperado ~${esperado}, veio ${atual}`,
  );
}

test("preto sobre branco é exatamente 21:1", () => {
  perto(contrasteTexto("#000000", "#ffffff"), 21, 1e-9);
});

test("branco sobre preto também é 21:1 (simetria)", () => {
  perto(contrasteTexto("#ffffff", "#000000"), 21, 1e-9);
});

test("mesma cor contra si mesma é 1:1", () => {
  perto(contrasteTexto("#f7c948", "#f7c948"), 1, 1e-9);
});

test("#767676 sobre branco é 4,54:1 — o cinza clássico que passa no AA", () => {
  perto(contrasteTexto("#767676", "#ffffff"), 4.54);
});

test("#777777 sobre branco é 4,48:1 — um degrau acima e já reprova", () => {
  perto(contrasteTexto("#777777", "#ffffff"), 4.48);
});

test("#999999 sobre branco é 2,85:1", () => {
  perto(contrasteTexto("#999999", "#ffffff"), 2.85);
});

test("#aaaaaa sobre branco é 2,32:1", () => {
  perto(contrasteTexto("#aaaaaa", "#ffffff"), 2.32);
});

test("#1a1a1a sobre branco é 17,40:1", () => {
  perto(contrasteTexto("#1a1a1a", "#ffffff"), 17.4);
});

test("luminância do preto é 0 e a do branco é 1", () => {
  assert.equal(luminancia({ r: 0, g: 0, b: 0, a: 1 }), 0);
  perto(luminancia({ r: 255, g: 255, b: 255, a: 1 }), 1, 1e-9);
});

test("vermelho puro sobre branco fica perto de 4,00:1", () => {
  perto(contrasteTexto("#ff0000", "#ffffff"), 4.0);
});

test("azul puro sobre branco fica perto de 8,59:1", () => {
  perto(contrasteTexto("#0000ff", "#ffffff"), 8.59);
});

test("hex curto #fff e #000 equivalem aos longos", () => {
  perto(contrasteTexto("#000", "#fff"), 21, 1e-9);
});

test("rgb() e rgba() são interpretados", () => {
  perto(contrasteTexto("rgb(0, 0, 0)", "rgb(255 255 255)"), 21, 1e-9);
  const comAlfa = interpretarCor("rgba(0, 0, 0, 0.5)");
  assert.equal(comAlfa?.a, 0.5);
});

test("percentuais em rgb() viram canais 0–255", () => {
  const cor = interpretarCor("rgb(100%, 0%, 0%)");
  assert.equal(cor?.r, 255);
  assert.equal(cor?.g, 0);
});

test("hsl(0, 100%, 50%) é vermelho puro", () => {
  const cor = interpretarCor("hsl(0, 100%, 50%)");
  assert.deepEqual([cor?.r, cor?.g, cor?.b], [255, 0, 0]);
});

test("hsl cinza sem saturação", () => {
  const cor = interpretarCor("hsl(210, 0%, 50%)");
  assert.equal(cor?.r, cor?.g);
  assert.equal(cor?.g, cor?.b);
});

test("nomes de cor comuns funcionam", () => {
  perto(contrasteTexto("black", "white"), 21, 1e-9);
  perto(contrasteTexto("navy", "white"), contrasteTexto("#000080", "#ffffff") as number, 1e-9);
});

test("cor inválida devolve null, não explode", () => {
  assert.equal(interpretarCor("banana"), null);
  assert.equal(interpretarCor("#12"), null);
  assert.equal(interpretarCor(""), null);
  assert.equal(contrasteTexto("banana", "#fff"), null);
});

test("alfa compõe sobre o fundo: preto 50% sobre branco vira cinza médio", () => {
  const razao = contrasteTexto("rgba(0, 0, 0, 0.5)", "#ffffff");
  perto(razao, contrasteTexto("#808080", "#ffffff") as number, 0.05);
});

test("avaliarContraste aplica os limiares AA/AAA", () => {
  const a = avaliarContraste(4.54);
  assert.equal(a.aaNormal, true);
  assert.equal(a.aaaNormal, false);
  assert.equal(a.aaGrande, true);
  assert.equal(a.aaaGrande, true);
  const b = avaliarContraste(2.85);
  assert.equal(b.aaNormal, false);
  assert.equal(b.aaGrande, false);
  assert.equal(avaliarContraste(7).aaaNormal, true);
  assert.equal(avaliarContraste(3).aaGrande, true);
});

test("formatarRazao usa vírgula decimal", () => {
  assert.equal(formatarRazao(4.5422), "4,54:1");
  assert.equal(formatarRazao(21), "21,00:1");
});

test("paraHex normaliza", () => {
  assert.equal(paraHex({ r: 247, g: 201, b: 72, a: 1 }), "#f7c948");
  assert.equal(paraHex({ r: 0, g: 0, b: 0, a: 1 }), "#000000");
});

test("contraste aceita objetos Cor diretamente", () => {
  const razao = contraste(
    { r: 0, g: 0, b: 0, a: 1 },
    { r: 255, g: 255, b: 255, a: 1 },
  );
  perto(razao, 21, 1e-9);
});
