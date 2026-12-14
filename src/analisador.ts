// analisador.ts — regras de acessibilidade sobre HTML e CSS declarados.
//
// Escopo honesto: análise estática de texto. Não renderiza a página,
// não executa JavaScript e não resolve a cascata inteira — examina o
// que está declarado (atributos, estilos inline, regras CSS e blocos
// <style>) e aponta o que dá para afirmar a partir daí.

import {
  avaliarContraste,
  contraste,
  formatarRazao,
  interpretarCor,
  paraHex,
} from "./cor.ts";

export type Severidade = "erro" | "aviso";

export interface Achado {
  regra: string;
  severidade: Severidade;
  arquivo: string;
  linha: number;
  mensagem: string;
}

export interface ParContraste {
  arquivo: string;
  linha: number;
  origem: string; // seletor CSS ou "estilo inline"
  frente: string; // #rrggbb
  fundo: string; // #rrggbb
  razao: number;
  textoGrande: boolean;
  minimoAA: number;
  passaAA: boolean;
}

export interface Relatorio {
  arquivos: string[];
  achados: Achado[];
  pares: ParContraste[];
  resumo: {
    erros: number;
    avisos: number;
    porRegra: Record<string, number>;
    paresAvaliados: number;
    paresReprovados: number;
  };
}

export const REGRAS: Record<string, string> = {
  "lang-ausente": "Página sem atributo lang",
  "titulo-ausente": "Página sem <title> com texto",
  "img-sem-alt": "Imagem sem atributo alt",
  "tabindex-positivo": "tabindex positivo quebra a ordem natural de foco",
  "aria-invalido": "Atributo aria-* desconhecido ou com valor inválido",
  "input-sem-label": "Campo de formulário sem rótulo associado",
  "hierarquia-headings": "Hierarquia de títulos (h1–h6) quebrada",
  "contraste-insuficiente": "Contraste cor/fundo abaixo do mínimo WCAG AA",
  "alvo-pequeno": "Alvo de toque declarado menor que o recomendado",
};

const ARIA_CONHECIDOS = new Set([
  "aria-activedescendant", "aria-atomic", "aria-autocomplete", "aria-busy",
  "aria-checked", "aria-colcount", "aria-colindex", "aria-colspan",
  "aria-controls", "aria-current", "aria-describedby", "aria-description",
  "aria-details", "aria-disabled", "aria-dropeffect", "aria-errormessage",
  "aria-expanded", "aria-flowto", "aria-grabbed", "aria-haspopup",
  "aria-hidden", "aria-invalid", "aria-keyshortcuts", "aria-label",
  "aria-labelledby", "aria-level", "aria-live", "aria-modal",
  "aria-multiline", "aria-multiselectable", "aria-orientation",
  "aria-owns", "aria-placeholder", "aria-posinset", "aria-pressed",
  "aria-readonly", "aria-relevant", "aria-required", "aria-roledescription",
  "aria-rowcount", "aria-rowindex", "aria-rowspan", "aria-selected",
  "aria-setsize", "aria-sort", "aria-valuemax", "aria-valuemin",
  "aria-valuenow", "aria-valuetext",
]);

const ARIA_BOOLEANOS = new Set([
  "aria-atomic", "aria-busy", "aria-disabled", "aria-expanded",
  "aria-hidden", "aria-modal", "aria-multiline", "aria-multiselectable",
  "aria-readonly", "aria-required", "aria-selected",
]);

const ARIA_ENUMERADOS: Record<string, string[]> = {
  "aria-live": ["off", "polite", "assertive"],
  "aria-current": ["page", "step", "location", "date", "time", "true", "false"],
  "aria-invalid": ["grammar", "false", "spelling", "true"],
  "aria-orientation": ["horizontal", "vertical", "undefined"],
  "aria-sort": ["ascending", "descending", "none", "other"],
  "aria-autocomplete": ["inline", "list", "both", "none"],
  "aria-haspopup": ["false", "true", "menu", "listbox", "tree", "grid", "dialog"],
};

function linhaDe(texto: string, indice: number): number {
  let linha = 1;
  const fim = Math.min(indice, texto.length);
  for (let i = 0; i < fim; i++) if (texto[i] === "\n") linha++;
  return linha;
}

/** Apaga comentários preservando quebras de linha (para não deslocar linhas). */
function apagarComentarios(texto: string, abertura: string, fecho: string): string {
  let saida = "";
  let i = 0;
  while (i < texto.length) {
    if (texto.startsWith(abertura, i)) {
      const fim = texto.indexOf(fecho, i + abertura.length);
      const ate = fim === -1 ? texto.length : fim + fecho.length;
      for (let j = i; j < ate; j++) saida += texto[j] === "\n" ? "\n" : " ";
      i = ate;
    } else {
      saida += texto[i];
      i++;
    }
  }
  return saida;
}

interface Tag {
  nome: string;
  atributos: Record<string, string>;
  indice: number;
  linha: number;
  fechamento: boolean;
  autofechada: boolean;
}

function analisarTags(html: string): Tag[] {
  const limpo = apagarComentarios(html, "<!--", "-->");
  const tags: Tag[] = [];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s=\/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(limpo)) !== null) {
    const atributos: Record<string, string> = {};
    const reAttr = /([^\s=\/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let a: RegExpExecArray | null;
    while ((a = reAttr.exec(m[3])) !== null) {
      const nome = a[1].toLowerCase();
      atributos[nome] = a[2] ?? a[3] ?? a[4] ?? "";
    }
    tags.push({
      nome: m[2].toLowerCase(),
      atributos,
      indice: m.index,
      linha: linhaDe(limpo, m.index),
      fechamento: m[1] === "/",
      autofechada: m[4] === "/",
    });
  }
  return tags;
}

// ---------------------------------------------------------------- CSS

export interface RegraCss {
  seletor: string;
  declaracoes: Record<string, string>;
  linha: number;
}

export function analisarCss(css: string, deslocamentoLinha = 0): RegraCss[] {
  const limpo = apagarComentarios(css, "/*", "*/");
  const regras: RegraCss[] = [];

  function varrer(texto: string, base: number): void {
    let i = 0;
    while (i < texto.length) {
      const abre = texto.indexOf("{", i);
      if (abre === -1) return;
      const cabecalho = texto.slice(i, abre).trim();
      // Acha o fechamento casado.
      let profundidade = 1;
      let j = abre + 1;
      while (j < texto.length && profundidade > 0) {
        if (texto[j] === "{") profundidade++;
        else if (texto[j] === "}") profundidade--;
        j++;
      }
      const corpo = texto.slice(abre + 1, j - 1);
      if (cabecalho.startsWith("@")) {
        // @media/@supports: examina as regras de dentro.
        if (corpo.includes("{")) varrer(corpo, base + abre + 1);
      } else if (cabecalho !== "") {
        const declaracoes: Record<string, string> = {};
        for (const parte of corpo.split(";")) {
          const dp = parte.indexOf(":");
          if (dp === -1) continue;
          const prop = parte.slice(0, dp).trim().toLowerCase();
          const valor = parte.slice(dp + 1).trim().replace(/!important\s*$/i, "").trim();
          if (prop !== "") declaracoes[prop] = valor;
        }
        const inicioSeletor = texto.indexOf(cabecalho, i);
        regras.push({
          seletor: cabecalho.replace(/\s+/g, " "),
          declaracoes,
          linha: deslocamentoLinha + linhaDe(limpo, base + Math.max(i, inicioSeletor)),
        });
      }
      i = j;
    }
  }

  varrer(limpo, 0);
  return regras;
}

function declaracoesInline(estilo: string): Record<string, string> {
  const declaracoes: Record<string, string> = {};
  for (const parte of estilo.split(";")) {
    const dp = parte.indexOf(":");
    if (dp === -1) continue;
    const prop = parte.slice(0, dp).trim().toLowerCase();
    const valor = parte.slice(dp + 1).trim().replace(/!important\s*$/i, "").trim();
    if (prop !== "") declaracoes[prop] = valor;
  }
  return declaracoes;
}

/** Extrai a primeira cor interpretável de um valor como "url(x) #fff repeat". */
function primeiraCor(valor: string): string | null {
  const tokens = valor.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|[a-zA-Z]+/g) ?? [];
  for (const token of tokens) {
    if (interpretarCor(token)) return token;
  }
  return null;
}

/** Converte um comprimento CSS para px (px, rem/em a 16px, pt). */
export function paraPx(valor: string): number | null {
  const m = valor.trim().toLowerCase().match(/^(-?[\d.]+)(px|rem|em|pt)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (Number.isNaN(n)) return null;
  switch (m[2] ?? "px") {
    case "rem":
    case "em":
      return n * 16;
    case "pt":
      return n * (96 / 72);
    default:
      return n;
  }
}

function ehTextoGrande(decl: Record<string, string>): boolean {
  const tamanho = decl["font-size"] ? paraPx(decl["font-size"]) : null;
  if (tamanho === null) return false;
  if (tamanho >= 24) return true;
  const peso = (decl["font-weight"] ?? "").toLowerCase();
  const negrito = peso === "bold" || peso === "bolder" || parseInt(peso, 10) >= 700;
  return negrito && tamanho >= 18.66;
}

const SELETOR_INTERATIVO =
  /(^|[\s,>+~])(a|button|input|select|textarea|summary)(?=[\s,>+~.:#\[]|$)|\[role\s*=\s*["']?(button|link|checkbox|tab|menuitem)|\.(btn|botao|button|link|chip|icone-btn)\b/i;

function avaliarDeclaracoes(
  decl: Record<string, string>,
  arquivo: string,
  linha: number,
  origem: string,
  interativo: boolean,
  achados: Achado[],
  pares: ParContraste[],
): void {
  // Contraste: cor e fundo declarados juntos.
  const frenteTxt = decl["color"] ? primeiraCor(decl["color"]) : null;
  const fundoBruto = decl["background-color"] ?? decl["background"];
  const fundoTxt = fundoBruto ? primeiraCor(fundoBruto) : null;
  if (frenteTxt && fundoTxt) {
    const frente = interpretarCor(frenteTxt);
    const fundo = interpretarCor(fundoTxt);
    if (frente && fundo) {
      const razao = contraste(frente, fundo);
      const grande = ehTextoGrande(decl);
      const minimoAA = grande ? 3 : 4.5;
      const passaAA = avaliarContraste(razao).aaNormal || (grande && razao >= 3);
      pares.push({
        arquivo,
        linha,
        origem,
        frente: paraHex(frente),
        fundo: paraHex(fundo),
        razao: Math.round(razao * 100) / 100,
        textoGrande: grande,
        minimoAA,
        passaAA,
      });
      if (!passaAA) {
        achados.push({
          regra: "contraste-insuficiente",
          severidade: "erro",
          arquivo,
          linha,
          mensagem:
            `${origem}: texto ${paraHex(frente)} sobre fundo ${paraHex(fundo)} ` +
            `tem contraste ${formatarRazao(razao)}, abaixo do mínimo AA de ` +
            `${formatarRazao(minimoAA)}${grande ? " para texto grande" : ""}.`,
        });
      }
    }
  }

  // Alvo de toque declarado.
  if (interativo) {
    const largura = decl["width"] ? paraPx(decl["width"]) : null;
    const altura = decl["height"] ? paraPx(decl["height"]) : null;
    const minLargura = decl["min-width"] ? paraPx(decl["min-width"]) : null;
    const minAltura = decl["min-height"] ? paraPx(decl["min-height"]) : null;
    const w = Math.max(largura ?? 0, minLargura ?? 0) || null;
    const h = Math.max(altura ?? 0, minAltura ?? 0) || null;
    const menor = Math.min(w ?? Infinity, h ?? Infinity);
    if (menor !== Infinity && menor < 44) {
      const grave = menor < 24;
      const medidas = [
        w !== null ? `largura ${Math.round(w)}px` : null,
        h !== null ? `altura ${Math.round(h)}px` : null,
      ].filter(Boolean).join(", ");
      achados.push({
        regra: "alvo-pequeno",
        severidade: grave ? "erro" : "aviso",
        arquivo,
        linha,
        mensagem:
          `${origem}: alvo declarado com ${medidas} — ` +
          (grave
            ? "abaixo dos 24px mínimos do WCAG 2.5.8 (AA)."
            : "abaixo dos 44px recomendados pelo WCAG 2.5.5 (AAA)."),
      });
    }
  }
}

// ---------------------------------------------------------------- HTML

const TIPOS_SEM_LABEL = new Set([
  "hidden", "submit", "button", "reset", "image",
]);

export function analisarHtml(
  html: string,
  arquivo: string,
  achados: Achado[],
  pares: ParContraste[],
): void {
  const tags = analisarTags(html);
  const aberturas = tags.filter((t) => !t.fechamento);

  // lang
  const tagHtml = aberturas.find((t) => t.nome === "html");
  if (tagHtml && !(tagHtml.atributos["lang"] ?? "").trim()) {
    achados.push({
      regra: "lang-ausente",
      severidade: "erro",
      arquivo,
      linha: tagHtml.linha,
      mensagem:
        "<html> sem atributo lang: leitores de tela não sabem em que " +
        "idioma pronunciar a página. Ex.: <html lang=\"pt-BR\">.",
    });
  }

  // title (só em documento completo)
  if (tagHtml) {
    const titulo = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (!titulo || titulo[1].trim() === "") {
      achados.push({
        regra: "titulo-ausente",
        severidade: "erro",
        arquivo,
        linha: tagHtml.linha,
        mensagem: "Documento sem <title> com texto: é o primeiro nome que a página anuncia.",
      });
    }
  }

  // labels existentes (for=) e intervalos <label>…</label>
  const fors = new Set<string>();
  for (const t of aberturas) {
    if (t.nome === "label" && t.atributos["for"]) fors.add(t.atributos["for"]);
  }
  const intervalosLabel: Array<[number, number]> = [];
  {
    const pilha: number[] = [];
    for (const t of tags) {
      if (t.nome !== "label") continue;
      if (!t.fechamento) pilha.push(t.indice);
      else if (pilha.length > 0) intervalosLabel.push([pilha.pop() as number, t.indice]);
    }
  }
  const dentroDeLabel = (indice: number): boolean =>
    intervalosLabel.some(([ini, fim]) => indice > ini && indice < fim);

  const titulos: Array<{ nivel: number; linha: number }> = [];

  for (const tag of aberturas) {
    const at = tag.atributos;

    if (tag.nome === "img" && !("alt" in at)) {
      achados.push({
        regra: "img-sem-alt",
        severidade: "erro",
        arquivo,
        linha: tag.linha,
        mensagem:
          `<img${at["src"] ? ` src="${at["src"]}"` : ""}> sem alt: ` +
          "descreva a imagem ou use alt=\"\" se ela for decorativa.",
      });
    }

    if ("tabindex" in at) {
      const valor = parseInt(at["tabindex"], 10);
      if (!Number.isNaN(valor) && valor > 0) {
        achados.push({
          regra: "tabindex-positivo",
          severidade: "erro",
          arquivo,
          linha: tag.linha,
          mensagem:
            `<${tag.nome} tabindex="${valor}">: tabindex positivo fura a fila ` +
            "natural do Tab. Use 0 ou -1 e ordene o próprio HTML.",
        });
      }
    }

    for (const nome of Object.keys(at)) {
      if (!nome.startsWith("aria-")) continue;
      const valor = at[nome].trim().toLowerCase();
      if (!ARIA_CONHECIDOS.has(nome)) {
        achados.push({
          regra: "aria-invalido",
          severidade: "erro",
          arquivo,
          linha: tag.linha,
          mensagem: `<${tag.nome} ${nome}="…">: atributo ARIA desconhecido — tecnologia assistiva ignora o que não conhece.`,
        });
      } else if (ARIA_BOOLEANOS.has(nome) && valor !== "true" && valor !== "false") {
        achados.push({
          regra: "aria-invalido",
          severidade: "erro",
          arquivo,
          linha: tag.linha,
          mensagem: `<${tag.nome} ${nome}="${at[nome]}">: ${nome} só aceita "true" ou "false".`,
        });
      } else if (
        ARIA_ENUMERADOS[nome] &&
        !ARIA_ENUMERADOS[nome].includes(valor)
      ) {
        achados.push({
          regra: "aria-invalido",
          severidade: "erro",
          arquivo,
          linha: tag.linha,
          mensagem:
            `<${tag.nome} ${nome}="${at[nome]}">: valores aceitos são ` +
            ARIA_ENUMERADOS[nome].join(", ") + ".",
        });
      } else if (
        (nome === "aria-level" || nome === "aria-posinset" || nome === "aria-setsize") &&
        !/^\d+$/.test(valor)
      ) {
        achados.push({
          regra: "aria-invalido",
          severidade: "erro",
          arquivo,
          linha: tag.linha,
          mensagem: `<${tag.nome} ${nome}="${at[nome]}">: ${nome} espera um número inteiro.`,
        });
      }
    }

    if (tag.nome === "input" || tag.nome === "select" || tag.nome === "textarea") {
      const tipo = (at["type"] ?? "text").toLowerCase();
      const dispensado = tag.nome === "input" && TIPOS_SEM_LABEL.has(tipo);
      if (!dispensado) {
        const rotulado =
          (at["id"] !== undefined && fors.has(at["id"])) ||
          dentroDeLabel(tag.indice) ||
          (at["aria-label"] ?? "").trim() !== "" ||
          (at["aria-labelledby"] ?? "").trim() !== "";
        if (!rotulado) {
          achados.push({
            regra: "input-sem-label",
            severidade: "erro",
            arquivo,
            linha: tag.linha,
            mensagem:
              `<${tag.nome}${at["id"] ? ` id="${at["id"]}"` : ""}` +
              `${tag.nome === "input" ? ` type="${tipo}"` : ""}> sem rótulo: ` +
              "associe um <label for=\"…\">, envolva o campo num <label> ou use aria-label. " +
              "Placeholder não é rótulo.",
          });
        }
      }
    }

    const nivel = tag.nome.match(/^h([1-6])$/);
    if (nivel) titulos.push({ nivel: parseInt(nivel[1], 10), linha: tag.linha });

    if (at["style"]) {
      const decl = declaracoesInline(at["style"]);
      const interativo = ["a", "button", "input", "select", "textarea"].includes(tag.nome);
      avaliarDeclaracoes(decl, arquivo, tag.linha, `estilo inline de <${tag.nome}>`, interativo, achados, pares);
    }
  }

  // Hierarquia de headings.
  if (titulos.length > 0) {
    if (titulos[0].nivel !== 1) {
      achados.push({
        regra: "hierarquia-headings",
        severidade: "aviso",
        arquivo,
        linha: titulos[0].linha,
        mensagem: `Primeiro título da página é <h${titulos[0].nivel}>: comece pelo <h1>, como quem abre a porta principal.`,
      });
    }
    let anterior = titulos[0].nivel;
    let quantidadeH1 = titulos[0].nivel === 1 ? 1 : 0;
    for (let i = 1; i < titulos.length; i++) {
      const atual = titulos[i];
      if (atual.nivel === 1) quantidadeH1++;
      if (atual.nivel > anterior + 1) {
        achados.push({
          regra: "hierarquia-headings",
          severidade: "erro",
          arquivo,
          linha: atual.linha,
          mensagem:
            `Salto de <h${anterior}> para <h${atual.nivel}>: quem navega por ` +
            "títulos perde um degrau da escada. Desça um nível por vez.",
        });
      }
      anterior = atual.nivel;
    }
    if (quantidadeH1 > 1) {
      achados.push({
        regra: "hierarquia-headings",
        severidade: "aviso",
        arquivo,
        linha: titulos.find((t, i) => i > 0 && t.nivel === 1)?.linha ?? 1,
        mensagem: `Página com ${quantidadeH1} elementos <h1>: um título principal basta para orientar.`,
      });
    }
  }

  // Blocos <style> dentro do HTML.
  const reStyle = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  let ms: RegExpExecArray | null;
  while ((ms = reStyle.exec(html)) !== null) {
    const deslocamento = linhaDe(html, ms.index + ms[0].indexOf(ms[1])) - 1;
    for (const regra of analisarCss(ms[1], deslocamento)) {
      avaliarDeclaracoes(
        regra.declaracoes, arquivo, regra.linha,
        `regra "${regra.seletor}"`, SELETOR_INTERATIVO.test(regra.seletor),
        achados, pares,
      );
    }
  }
}

export function analisarFolhaCss(
  css: string,
  arquivo: string,
  achados: Achado[],
  pares: ParContraste[],
): void {
  for (const regra of analisarCss(css)) {
    avaliarDeclaracoes(
      regra.declaracoes, arquivo, regra.linha,
      `regra "${regra.seletor}"`, SELETOR_INTERATIVO.test(regra.seletor),
      achados, pares,
    );
  }
}

export interface ArquivoFonte {
  nome: string;
  conteudo: string;
}

/** Analisa um conjunto de arquivos .html/.htm/.css e monta o relatório. */
export function analisarArquivos(fontes: ArquivoFonte[]): Relatorio {
  const achados: Achado[] = [];
  const pares: ParContraste[] = [];
  const arquivos: string[] = [];
  const ordenadas = [...fontes].sort((a, b) => a.nome.localeCompare(b.nome));
  for (const fonte of ordenadas) {
    arquivos.push(fonte.nome);
    if (/\.css$/i.test(fonte.nome)) {
      analisarFolhaCss(fonte.conteudo, fonte.nome, achados, pares);
    } else {
      analisarHtml(fonte.conteudo, fonte.nome, achados, pares);
    }
  }
  achados.sort(
    (a, b) =>
      a.arquivo.localeCompare(b.arquivo) ||
      a.linha - b.linha ||
      a.regra.localeCompare(b.regra),
  );
  pares.sort(
    (a, b) => a.arquivo.localeCompare(b.arquivo) || a.linha - b.linha,
  );
  const porRegra: Record<string, number> = {};
  for (const achado of achados) {
    porRegra[achado.regra] = (porRegra[achado.regra] ?? 0) + 1;
  }
  return {
    arquivos,
    achados,
    pares,
    resumo: {
      erros: achados.filter((a) => a.severidade === "erro").length,
      avisos: achados.filter((a) => a.severidade === "aviso").length,
      porRegra,
      paresAvaliados: pares.length,
      paresReprovados: pares.filter((p) => !p.passaAA).length,
    },
  };
}
