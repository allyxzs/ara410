// grafico.ts — SVG determinístico gerado a partir da análise do exemplo.
//
// Piso podotátil sobre concreto: barras amarelas com pontos em relevo,
// fundo cinza de calçada. Sem datas nem aleatoriedade: regenerar com
// `bin/ara410 grafico` produz exatamente os mesmos bytes.

import { analisarArquivos, REGRAS } from "./analisador.ts";
import { fontesDoExemplo } from "./exemplo.ts";
import { formatarRazao } from "./cor.ts";

function escapar(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function gerarGrafico(): string {
  const relatorio = analisarArquivos(fontesDoExemplo());
  const entradas = Object.entries(relatorio.resumo.porRegra).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  const maximo = Math.max(...entradas.map((e) => e[1]), 1);

  const largura = 820;
  const altura = 460;
  const margemEsq = 250;
  const areaBarras = 470;
  const topo = 100;
  const alturaBarra = 22;
  const passo = 32;

  const linhas: string[] = [];
  linhas.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Gráfico de barras: achados do exemplo do ARA 410 por regra">`);
  linhas.push(`<title>ARA 410 Acessa — achados do exemplo por regra</title>`);
  linhas.push(`<rect width="${largura}" height="${altura}" fill="#d8d5cf"/>`);
  // Juntas do concreto.
  for (let x = 0; x <= largura; x += 205) {
    linhas.push(`<line x1="${x}" y1="0" x2="${x}" y2="${altura}" stroke="#c4c0b8" stroke-width="2"/>`);
  }
  for (let y = 0; y <= altura; y += 115) {
    linhas.push(`<line x1="0" y1="${y}" x2="${largura}" y2="${y}" stroke="#c4c0b8" stroke-width="2"/>`);
  }
  linhas.push(`<text x="36" y="48" font-family="Georgia, serif" font-size="27" font-weight="bold" fill="#1c1c1c">ARA 410 · Acessa</text>`);
  linhas.push(`<text x="36" y="76" font-family="Verdana, sans-serif" font-size="14" fill="#333333">Achados da página de exemplo, por regra — ${relatorio.resumo.erros} erros e ${relatorio.resumo.avisos} aviso em 2 arquivos</text>`);

  entradas.forEach(([regra, quantidade], i) => {
    const y = topo + i * passo;
    const w = Math.round((quantidade / maximo) * areaBarras);
    linhas.push(`<text x="${margemEsq - 14}" y="${y + 18}" text-anchor="end" font-family="Verdana, sans-serif" font-size="13" fill="#1c1c1c">${escapar(regra)}</text>`);
    linhas.push(`<rect x="${margemEsq}" y="${y}" width="${w}" height="${alturaBarra}" rx="4" fill="#f7c948" stroke="#8a5a00" stroke-width="1.5"/>`);
    // Pontos em relevo do piso tátil dentro da barra.
    for (let px = margemEsq + 14; px < margemEsq + w - 6; px += 26) {
      linhas.push(`<circle cx="${px}" cy="${y + alturaBarra / 2}" r="5" fill="#e0a800" stroke="#8a5a00" stroke-width="1"/>`);
    }
    linhas.push(`<text x="${margemEsq + w + 12}" y="${y + 18}" font-family="Verdana, sans-serif" font-size="14" font-weight="bold" fill="#1c1c1c">${quantidade}</text>`);
  });

  const rodapeY = topo + entradas.length * passo + 26;
  const pares = relatorio.pares
    .map((p) => `${p.frente}/${p.fundo} ${formatarRazao(p.razao)}${p.passaAA ? " ✓" : " ✗"}`)
    .join("   ");
  linhas.push(`<text x="36" y="${rodapeY}" font-family="Verdana, sans-serif" font-size="12.5" fill="#333333">Pares de contraste avaliados (${relatorio.resumo.paresAvaliados}, ${relatorio.resumo.paresReprovados} reprovados):</text>`);
  linhas.push(`<text x="36" y="${rodapeY + 22}" font-family="'DejaVu Sans Mono', monospace" font-size="12" fill="#1c1c1c">${escapar(pares)}</text>`);

  // Faixa podotátil na base.
  linhas.push(`<rect x="0" y="${altura - 34}" width="${largura}" height="34" fill="#f7c948"/>`);
  for (let x = 22; x < largura; x += 44) {
    linhas.push(`<circle cx="${x}" cy="${altura - 17}" r="8" fill="#e0a800" stroke="#8a5a00" stroke-width="1.5"/>`);
  }
  linhas.push(`</svg>`);
  return linhas.join("\n") + "\n";
}

export { REGRAS };
