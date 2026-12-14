// main.ts — CLI do ARA 410 Acessa.
//
//   bin/ara410 demo            analisa a página de exemplo embutida
//   bin/ara410 scan <pasta>    analisa os .html/.css de uma pasta
//   bin/ara410 serve [porta]   interface web em 127.0.0.1:4100
//   bin/ara410 grafico         imprime o SVG determinístico
//   bin/ara410 help            esta ajuda
//
// Tudo local: nenhum arquivo sai da máquina.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { analisarArquivos, REGRAS } from "./analisador.ts";
import type { ArquivoFonte, Relatorio } from "./analisador.ts";
import { fontesDoExemplo } from "./exemplo.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, PORTA_PADRAO } from "./servidor.ts";
import { formatarRazao } from "./cor.ts";

const VERSAO = "1.0.0";
const PASTAS_IGNORADAS = new Set(["node_modules", ".git", "dist", "build"]);
const LIMITE_ARQUIVO = 2 * 1024 * 1024;

const AJUDA = `ARA 410 · Acessa ${VERSAO}
Todo mundo entra pela mesma porta.

Auditoria local de acessibilidade de HTML/CSS em TypeScript (Node 24,
zero dependências): contraste WCAG de pares cor/fundo declarados,
img sem alt, tabindex positivo, aria-* inválido, campos sem rótulo,
hierarquia de títulos, lang ausente e alvos de toque pequenos.
Nada é enviado a serviço nenhum — a análise roda só nesta máquina.

Uso:
  bin/ara410 demo              analisa a página de exemplo embutida
  bin/ara410 scan <pasta>      analisa os .html/.htm/.css da pasta (recursivo)
  bin/ara410 scan <pasta> --json
                               o mesmo, em JSON
  bin/ara410 serve [porta]     interface web em http://127.0.0.1:${PORTA_PADRAO}
  bin/ara410 grafico           imprime assets/grafico.svg (determinístico)
  bin/ara410 help              esta ajuda
  bin/ara410 --version         versão

Códigos de saída do scan: 0 sem erros, 1 com erros de acessibilidade,
2 uso incorreto ou pasta ilegível.
`;

export function coletarFontes(pasta: string): ArquivoFonte[] {
  const raiz = resolve(pasta);
  const fontes: ArquivoFonte[] = [];

  function varrer(dir: string): void {
    const entradas = readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name));
    for (const entrada of entradas) {
      const caminho = join(dir, entrada.name);
      if (entrada.isDirectory()) {
        if (!PASTAS_IGNORADAS.has(entrada.name)) varrer(caminho);
      } else if (entrada.isFile() && /\.(html?|css)$/i.test(entrada.name)) {
        if (statSync(caminho).size <= LIMITE_ARQUIVO) {
          fontes.push({
            nome: relative(raiz, caminho).split("\\").join("/"),
            conteudo: readFileSync(caminho, "utf-8"),
          });
        }
      }
    }
  }

  varrer(raiz);
  return fontes;
}

export function formatarRelatorio(relatorio: Relatorio, titulo: string): string {
  const linhas: string[] = [];
  linhas.push(titulo);
  linhas.push("=".repeat(titulo.length));
  linhas.push(
    `Arquivos analisados: ${relatorio.arquivos.length} ` +
      `(${relatorio.arquivos.join(", ")})`,
  );
  linhas.push(
    `Achados: ${relatorio.resumo.erros} erro(s), ${relatorio.resumo.avisos} aviso(s)`,
  );
  linhas.push("");

  if (relatorio.pares.length > 0) {
    linhas.push("Pares de contraste cor/fundo declarados:");
    for (const par of relatorio.pares) {
      linhas.push(
        `  ${par.passaAA ? "✓" : "✗"} ${par.frente} sobre ${par.fundo} = ` +
          `${formatarRazao(par.razao)} (mínimo AA ${formatarRazao(par.minimoAA)}` +
          `${par.textoGrande ? ", texto grande" : ""}) — ${par.origem}, ` +
          `${par.arquivo}:${par.linha}`,
      );
    }
    linhas.push("");
  }

  if (relatorio.achados.length === 0) {
    linhas.push("Nenhum achado. A porta está aberta para todo mundo.");
  } else {
    linhas.push("Achados, na ordem dos arquivos:");
    for (const achado of relatorio.achados) {
      linhas.push(
        `  [${achado.severidade}] ${achado.arquivo}:${achado.linha} ` +
          `(${achado.regra}) ${achado.mensagem}`,
      );
    }
    linhas.push("");
    linhas.push("Por regra:");
    const entradas = Object.entries(relatorio.resumo.porRegra).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    );
    for (const [regra, quantidade] of entradas) {
      linhas.push(`  ${regra}: ${quantidade} — ${REGRAS[regra] ?? regra}`);
    }
  }
  return linhas.join("\n") + "\n";
}

function demo(): void {
  const relatorio = analisarArquivos(fontesDoExemplo());
  process.stdout.write(
    formatarRelatorio(
      relatorio,
      "ARA 410 Acessa — demonstração (Padaria Pão Dourado)",
    ),
  );
  process.stdout.write(
    "\nO trecho \"Como chegar\" da página é conforme e não gera achado algum:\n" +
      "alt descritivo, alt=\"\" no divisor, labels associados e alvo de 48px.\n",
  );
}

function scan(args: string[]): number {
  const json = args.includes("--json");
  const pasta = args.find((a) => !a.startsWith("--"));
  if (!pasta) {
    console.error("uso: bin/ara410 scan <pasta> [--json]");
    return 2;
  }
  let fontes: ArquivoFonte[];
  try {
    if (!statSync(pasta).isDirectory()) throw new Error("não é pasta");
    fontes = coletarFontes(pasta);
  } catch {
    console.error(`não consegui ler a pasta: ${pasta}`);
    return 2;
  }
  if (fontes.length === 0) {
    console.error(`nenhum arquivo .html/.htm/.css em ${pasta}`);
    return 2;
  }
  const relatorio = analisarArquivos(fontes);
  if (json) {
    console.log(JSON.stringify(relatorio, null, 2));
  } else {
    process.stdout.write(
      formatarRelatorio(relatorio, `ARA 410 Acessa — scan de ${pasta}`),
    );
  }
  return relatorio.resumo.erros > 0 ? 1 : 0;
}

export function principal(argv: string[]): number {
  const comando = argv[0] ?? "help";
  switch (comando) {
    case "demo":
      demo();
      return 0;
    case "scan":
      return scan(argv.slice(1));
    case "serve": {
      const porta = argv[1] ? parseInt(argv[1], 10) : PORTA_PADRAO;
      if (Number.isNaN(porta) || porta < 1 || porta > 65535) {
        console.error(`porta inválida: ${argv[1]}`);
        return 2;
      }
      servir(porta);
      return 0;
    }
    case "grafico":
      process.stdout.write(gerarGrafico());
      return 0;
    case "help":
    case "--help":
    case "-h":
      process.stdout.write(AJUDA);
      return 0;
    case "--version":
    case "-v":
      console.log(`ara410-acessa ${VERSAO}`);
      return 0;
    default:
      console.error(`comando desconhecido: ${comando}\n`);
      process.stdout.write(AJUDA);
      return 2;
  }
}

const executadoDireto =
  process.argv[1] !== undefined &&
  import.meta.url.endsWith(process.argv[1].split("/").pop() ?? "");
if (executadoDireto) {
  process.exitCode = principal(process.argv.slice(2));
}
