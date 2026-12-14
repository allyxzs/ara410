// cor.ts — matemática de cor do WCAG 2.x, sem dependências.
//
// Luminância relativa (WCAG): cada canal sRGB é linearizado
//   c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ^ 2.4
// e combinado como L = 0.2126·R + 0.7152·G + 0.0722·B.
// Razão de contraste = (Lclara + 0.05) / (Lescura + 0.05), de 1 a 21.

export interface Cor {
  r: number; // 0–255
  g: number; // 0–255
  b: number; // 0–255
  a: number; // 0–1
}

const NOMES: Record<string, string> = {
  black: "#000000", silver: "#c0c0c0", gray: "#808080", grey: "#808080",
  white: "#ffffff", maroon: "#800000", red: "#ff0000", purple: "#800080",
  fuchsia: "#ff00ff", green: "#008000", lime: "#00ff00", olive: "#808000",
  yellow: "#ffff00", navy: "#000080", blue: "#0000ff", teal: "#008080",
  aqua: "#00ffff", orange: "#ffa500", pink: "#ffc0cb", brown: "#a52a2a",
  gold: "#ffd700", beige: "#f5f5dc", ivory: "#fffff0", coral: "#ff7f50",
  salmon: "#fa8072", khaki: "#f0e68c", lavender: "#e6e6fa",
  turquoise: "#40e0d0", violet: "#ee82ee", indigo: "#4b0082",
  crimson: "#dc143c", tomato: "#ff6347", steelblue: "#4682b4",
  seagreen: "#2e8b57", skyblue: "#87ceeb", darkgray: "#a9a9a9",
  darkgrey: "#a9a9a9", lightgray: "#d3d3d3", lightgrey: "#d3d3d3",
  dimgray: "#696969", dimgrey: "#696969", slategray: "#708090",
  whitesmoke: "#f5f5f5", snow: "#fffafa", transparent: "#00000000",
};

function limitar(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** Interpreta uma cor CSS (#rgb, #rrggbb, rgb(), rgba(), hsl(), hsla(), nome). */
export function interpretarCor(texto: string): Cor | null {
  if (typeof texto !== "string") return null;
  let t = texto.trim().toLowerCase();
  if (t === "") return null;
  if (Object.prototype.hasOwnProperty.call(NOMES, t)) t = NOMES[t];

  const hex = t.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 3 || h.length === 4) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1,
      };
    }
    if (h.length === 6 || h.length === 8) {
      return {
        r: parseInt(h.slice(0, 2), 16),
        g: parseInt(h.slice(2, 4), 16),
        b: parseInt(h.slice(4, 6), 16),
        a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
      };
    }
    return null;
  }

  const rgb = t.match(
    /^rgba?\(\s*([\d.]+)(%?)[\s,]+([\d.]+)(%?)[\s,]+([\d.]+)(%?)(?:\s*[/,]\s*([\d.]+)(%?))?\s*\)$/,
  );
  if (rgb) {
    const canal = (v: string, pct: string): number =>
      limitar(pct === "%" ? (parseFloat(v) / 100) * 255 : parseFloat(v), 0, 255);
    let a = 1;
    if (rgb[7] !== undefined) {
      a = rgb[8] === "%" ? parseFloat(rgb[7]) / 100 : parseFloat(rgb[7]);
    }
    return {
      r: canal(rgb[1], rgb[2]),
      g: canal(rgb[3], rgb[4]),
      b: canal(rgb[5], rgb[6]),
      a: limitar(a, 0, 1),
    };
  }

  const hsl = t.match(
    /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:\s*[/,]\s*([\d.]+)(%?))?\s*\)$/,
  );
  if (hsl) {
    const h = ((parseFloat(hsl[1]) % 360) + 360) % 360 / 360;
    const s = limitar(parseFloat(hsl[2]) / 100, 0, 1);
    const l = limitar(parseFloat(hsl[3]) / 100, 0, 1);
    let a = 1;
    if (hsl[4] !== undefined) {
      a = hsl[5] === "%" ? parseFloat(hsl[4]) / 100 : parseFloat(hsl[4]);
    }
    const f = (p: number, q: number, tt: number): number => {
      let x = tt;
      if (x < 0) x += 1;
      if (x > 1) x -= 1;
      if (x < 1 / 6) return p + (q - p) * 6 * x;
      if (x < 1 / 2) return q;
      if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
      return p;
    };
    if (s === 0) {
      const v = Math.round(l * 255);
      return { r: v, g: v, b: v, a: limitar(a, 0, 1) };
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return {
      r: Math.round(f(p, q, h + 1 / 3) * 255),
      g: Math.round(f(p, q, h) * 255),
      b: Math.round(f(p, q, h - 1 / 3) * 255),
      a: limitar(a, 0, 1),
    };
  }

  return null;
}

/** Compõe uma cor com alfa sobre um fundo opaco (padrão: branco). */
export function comporSobre(cor: Cor, fundo: Cor): Cor {
  const a = cor.a;
  return {
    r: cor.r * a + fundo.r * (1 - a),
    g: cor.g * a + fundo.g * (1 - a),
    b: cor.b * a + fundo.b * (1 - a),
    a: 1,
  };
}

function linearizar(canal255: number): number {
  const c = limitar(canal255, 0, 255) / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Luminância relativa WCAG, de 0 (preto) a 1 (branco). */
export function luminancia(cor: Cor): number {
  const opaca = cor.a < 1 ? comporSobre(cor, { r: 255, g: 255, b: 255, a: 1 }) : cor;
  return (
    0.2126 * linearizar(opaca.r) +
    0.7152 * linearizar(opaca.g) +
    0.0722 * linearizar(opaca.b)
  );
}

/** Razão de contraste WCAG entre duas cores, de 1 a 21. Simétrica. */
export function contraste(a: Cor, b: Cor): number {
  const fundoB: Cor = b.a < 1 ? comporSobre(b, { r: 255, g: 255, b: 255, a: 1 }) : b;
  const frenteA: Cor = a.a < 1 ? comporSobre(a, fundoB) : a;
  const la = luminancia(frenteA);
  const lb = luminancia(fundoB);
  const clara = Math.max(la, lb);
  const escura = Math.min(la, lb);
  return (clara + 0.05) / (escura + 0.05);
}

/** Atalho por texto CSS; devolve null se alguma cor não for interpretável. */
export function contrasteTexto(frente: string, fundo: string): number | null {
  const a = interpretarCor(frente);
  const b = interpretarCor(fundo);
  if (!a || !b) return null;
  return contraste(a, b);
}

export interface AvaliacaoContraste {
  razao: number;
  /** Texto normal: AA exige 4.5, AAA exige 7. */
  aaNormal: boolean;
  aaaNormal: boolean;
  /** Texto grande (>= 24px, ou >= 18.66px em negrito): AA 3, AAA 4.5. */
  aaGrande: boolean;
  aaaGrande: boolean;
}

export function avaliarContraste(razao: number): AvaliacaoContraste {
  return {
    razao,
    aaNormal: razao >= 4.5,
    aaaNormal: razao >= 7,
    aaGrande: razao >= 3,
    aaaGrande: razao >= 4.5,
  };
}

/** Formata a razão como "4,54:1" (vírgula decimal, pt-BR). */
export function formatarRazao(razao: number): string {
  return razao.toFixed(2).replace(".", ",") + ":1";
}

/** Hex normalizado "#rrggbb" para exibição. */
export function paraHex(cor: Cor): string {
  const parte = (v: number): string =>
    Math.round(limitar(v, 0, 255)).toString(16).padStart(2, "0");
  return "#" + parte(cor.r) + parte(cor.g) + parte(cor.b);
}
