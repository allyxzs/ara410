// grafico.ts — SVG determinístico gerado a partir da análise do exemplo.
//
// Placa de sinalização urbana: cabeçalho preto com pictograma amarelo,
// faixa podotátil de alerta, pista direcional à esquerda, barras
// amarelas com pontos em relevo e travessia de pedestres na base.
// Sem datas nem aleatoriedade: regenerar com `bin/ara410 grafico`
// produz exatamente os mesmos bytes.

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
  const margemEsq = 262;
  const areaBarras = 424;
  const topo = 142;
  const alturaBarra = 19;
  const passo = 27;

  const linhas: string[] = [];
  linhas.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}" role="img" aria-label="Placa de sinalização com gráfico de barras amarelas: achados do exemplo do ARA 410 por regra">`);
  linhas.push(`<title>ARA 410 Acessa — achados do exemplo por regra</title>`);
  linhas.push(`<rect width="${largura}" height="${altura}" fill="#ffffff"/>`);
  // Juntas da calçada.
  for (let x = 220; x < largura; x += 220) {
    linhas.push(`<line x1="${x}" y1="112" x2="${x}" y2="${altura - 34}" stroke="#d5d5cc" stroke-width="2"/>`);
  }
  for (let y = 332; y < altura - 34; y += 220) {
    linhas.push(`<line x1="0" y1="${y}" x2="${largura}" y2="${y}" stroke="#d5d5cc" stroke-width="2"/>`);
  }

  // Placa mestra preta com pictograma (pessoa com bengala) em amarelo.
  linhas.push(`<rect width="${largura}" height="84" fill="#000000"/>`);
  linhas.push(`<rect x="24" y="12" width="60" height="60" rx="12" fill="#ffd400" stroke="#ffffff" stroke-width="3"/>`);
  linhas.push(`<g transform="translate(24 12) scale(0.5)">`);
  linhas.push(`<circle cx="50" cy="20" r="11" fill="#000000"/>`);
  linhas.push(`<path d="M50 34 L44 64 M49 44 L71 58 M44 64 L31 94 M44 64 L61 91" fill="none" stroke="#000000" stroke-width="11" stroke-linecap="round"/>`);
  linhas.push(`<path d="M71 58 L93 101" fill="none" stroke="#000000" stroke-width="7" stroke-linecap="round"/>`);
  linhas.push(`<circle cx="95" cy="104" r="5" fill="#000000"/><circle cx="22" cy="106" r="5" fill="#000000"/><circle cx="46" cy="106" r="5" fill="#000000"/><circle cx="70" cy="106" r="5" fill="#000000"/>`);
  linhas.push(`</g>`);
  linhas.push(`<text x="104" y="42" font-family="Verdana, sans-serif" font-size="29" font-weight="bold" fill="#ffffff"><tspan fill="#ffd400">ARA 410</tspan> ACESSA</text>`);
  linhas.push(`<text x="104" y="68" font-family="Verdana, sans-serif" font-size="14.5" fill="#ffd400">Achados da página de exemplo, por regra — ${relatorio.resumo.erros} erros e ${relatorio.resumo.avisos} aviso em 2 arquivos</text>`);

  // Faixa podotátil de alerta sob a placa.
  linhas.push(`<rect x="0" y="84" width="${largura}" height="28" fill="#ffd400"/>`);
  for (let x = 20; x < largura; x += 40) {
    linhas.push(`<circle cx="${x}" cy="98" r="8" fill="#e0aa00" stroke="#8a5a00" stroke-width="1.5"/>`);
    linhas.push(`<circle cx="${x - 3}" cy="95" r="2.5" fill="#ffe680"/>`);
  }
  linhas.push(`<line x1="0" y1="112" x2="${largura}" y2="112" stroke="#000000" stroke-width="4"/>`);

  // Pista podotátil direcional (barras em relevo) guiando as barras.
  linhas.push(`<rect x="18" y="112" width="38" height="${altura - 34 - 112}" fill="#ffd400"/>`);
  for (let x = 25; x <= 49; x += 8) {
    linhas.push(`<line x1="${x}" y1="112" x2="${x}" y2="${altura - 34}" stroke="#d9a400" stroke-width="3"/>`);
  }
  linhas.push(`<line x1="18" y1="112" x2="18" y2="${altura - 34}" stroke="#000000" stroke-width="4"/>`);
  linhas.push(`<line x1="56" y1="112" x2="56" y2="${altura - 34}" stroke="#000000" stroke-width="4"/>`);

  entradas.forEach(([regra, quantidade], i) => {
    const y = topo + i * passo;
    const w = Math.round((quantidade / maximo) * areaBarras);
    linhas.push(`<text x="${margemEsq - 14}" y="${y + 15}" text-anchor="end" font-family="Verdana, sans-serif" font-size="13.5" font-weight="bold" fill="#111111">${escapar(regra)}</text>`);
    linhas.push(`<rect x="${margemEsq}" y="${y}" width="${w}" height="${alturaBarra}" rx="5" fill="#ffd400" stroke="#000000" stroke-width="2.5"/>`);
    // Pontos em relevo do piso tátil dentro da barra.
    for (let px = margemEsq + 15; px < margemEsq + w - 6; px += 27) {
      linhas.push(`<circle cx="${px}" cy="${y + alturaBarra / 2}" r="4.5" fill="#e0aa00" stroke="#8a5a00" stroke-width="1"/>`);
    }
    linhas.push(`<text x="${margemEsq + w + 12}" y="${y + 16}" font-family="Verdana, sans-serif" font-size="16" font-weight="bold" fill="#111111">${quantidade}</text>`);
  });

  const rodapeY = topo + entradas.length * passo + 24;
  const pares = relatorio.pares.map(
    (p) => `${p.frente}/${p.fundo} ${formatarRazao(p.razao)}${p.passaAA ? " ✓" : " ✗"}`,
  );
  linhas.push(`<text x="72" y="${rodapeY}" font-family="Verdana, sans-serif" font-size="13" font-weight="bold" fill="#111111">Pares de contraste avaliados (${relatorio.resumo.paresAvaliados}, ${relatorio.resumo.paresReprovados} reprovados):</text>`);
  linhas.push(`<text x="72" y="${rodapeY + 21}" font-family="'DejaVu Sans Mono', monospace" font-size="11" fill="#111111">${escapar(pares.slice(0, 4).join("   "))}</text>`);
  linhas.push(`<text x="72" y="${rodapeY + 42}" font-family="'DejaVu Sans Mono', monospace" font-size="11" fill="#111111">${escapar(pares.slice(4).join("   "))}</text>`);

  // Travessia de pedestres na base.
  linhas.push(`<line x1="0" y1="${altura - 34}" x2="${largura}" y2="${altura - 34}" stroke="#000000" stroke-width="4"/>`);
  for (let x = 0; x < largura; x += 136) {
    linhas.push(`<rect x="${x}" y="${altura - 32}" width="68" height="32" fill="#ffffff"/>`);
    linhas.push(`<rect x="${x + 68}" y="${altura - 32}" width="68" height="32" fill="#111111"/>`);
  }
  linhas.push(`</svg>`);
  return linhas.join("\n") + "\n";
}

export { REGRAS };
