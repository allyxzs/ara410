#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) do ARA 410 Acessa.

Identidade: sinalização urbana — placa preta/amarela com pictograma,
faixa podotátil de alerta, pista direcional guiando as placas e
travessia de pedestres na base. Os números desenhados são os reais da
demonstração (11 erros, 1 aviso, 7 pares, 2 reprovados).
Requer Pillow; não faz parte do runtime do agente.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
W, H = 820, 460
CALCADA = (233, 233, 226)
JUNTA = (213, 213, 204)
BRANCO = (255, 255, 255)
PRETO = (0, 0, 0)
TINTA = (17, 17, 17)
AMARELO = (255, 212, 0)
AMARELO_CLARO = (255, 230, 128)
RELEVO = (224, 170, 0)
RELEVO_ESC = (138, 90, 0)
VERMELHO = (143, 29, 18)
VERDE = (20, 83, 45)
CREME = (255, 251, 230)

FONTES = "/usr/share/fonts/truetype/dejavu/"
SANS = FONTES + "DejaVuSans.ttf"
SANS_B = FONTES + "DejaVuSans-Bold.ttf"
MONO = FONTES + "DejaVuSansMono.ttf"
MONO_B = FONTES + "DejaVuSansMono-Bold.ttf"


def fonte(caminho, tamanho):
    return ImageFont.truetype(caminho, tamanho)


ACHADOS = [
    ("lang-ausente", "pagina.html:2"),
    ("img-sem-alt", "pagina.html:11"),
    ("hierarquia-headings", "h1 → h3"),
    ("input-sem-label", "×2 campos"),
    ("tabindex-positivo", 'tabindex="3"'),
    ("aria-invalido", "×2 atributos"),
    ("contraste", "#aaaaaa = 2,32:1"),
    ("alvo-pequeno", "16px e 28px"),
]

PARES = [
    ("#222222", "#ffffff", "15,91:1", True),
    ("#aaaaaa", "#ffffff", "2,32:1", False),
    ("#ffffff", "#8a5a00", "5,93:1", True),
    ("#14213d", "#f7c948", "10,19:1", True),
    ("#8a8a8a", "#ffffff", "3,45:1 grande", True),
    ("#999999", "#ffffff", "2,85:1", False),
    ("#1a1a1a", "#ffffff", "17,40:1", True),
]


def hex_para_rgb(texto):
    return tuple(int(texto[i:i + 2], 16) for i in (1, 3, 5))


def pessoa_com_bengala(d, x, y, escala):
    """Pictograma desenhado à mão: pessoa com bengala sobre os pontos."""
    def p(px, py):
        return (x + px * escala, y + py * escala)
    r = 11 * escala
    cx, cy = p(50, 20)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=PRETO)
    grosso = max(3, round(11 * escala))
    for a, b in [((50, 34), (44, 64)), ((49, 44), (71, 58)),
                 ((44, 64), (31, 94)), ((44, 64), (61, 91))]:
        d.line([p(*a), p(*b)], fill=PRETO, width=grosso)
        for px, py in (a, b):
            ex, ey = p(px, py)
            rr = grosso / 2
            d.ellipse([ex - rr, ey - rr, ex + rr, ey + rr], fill=PRETO)
    d.line([p(71, 58), p(93, 101)], fill=PRETO, width=max(2, round(7 * escala)))
    for px, py in [(95, 104), (22, 106), (46, 106), (70, 106)]:
        ex, ey = p(px, py)
        rr = 5 * escala
        d.ellipse([ex - rr, ey - rr, ex + rr, ey + rr], fill=PRETO)


def faixa_alerta(d, y, altura=28):
    d.rectangle([0, y, W, y + altura], fill=AMARELO)
    cy = y + altura // 2
    for x in range(20, W, 40):
        d.ellipse([x - 8, cy - 8, x + 8, cy + 8], fill=RELEVO,
                   outline=RELEVO_ESC, width=2)
        d.ellipse([x - 5, cy - 5, x, cy], fill=AMARELO_CLARO)
    d.line([0, y + altura - 2, W, y + altura - 2], fill=PRETO, width=4)


def pista(d, y0, y1):
    """Pista podotátil direcional: barras em relevo na vertical."""
    d.rectangle([18, y0, 56, y1], fill=AMARELO)
    for x in range(25, 54, 8):
        d.line([x, y0, x, y1], fill=(217, 164, 0), width=3)
        d.line([x - 3, y0, x - 3, y1], fill=AMARELO_CLARO, width=2)
    d.line([18, y0, 18, y1], fill=PRETO, width=4)
    d.line([56, y0, 56, y1], fill=PRETO, width=4)
    # Placa de alerta (pontos) onde a pista encontra a placa de achados.
    d.rectangle([18, 128, 56, 196], fill=AMARELO)
    for cy in range(142, 192, 25):
        for cx in (30, 46):
            d.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=RELEVO,
                       outline=RELEVO_ESC, width=1)
    d.line([18, 128, 56, 128], fill=PRETO, width=4)
    d.line([18, 196, 56, 196], fill=PRETO, width=4)


def placa(d, x0, y0, x1, y1, titulo):
    d.rounded_rectangle([x0 + 6, y0 + 6, x1 + 6, y1 + 6], radius=16, fill=PRETO)
    d.rounded_rectangle([x0, y0, x1, y1], radius=16, fill=BRANCO,
                        outline=PRETO, width=4)
    d.rounded_rectangle([x0, y0, x1, y0 + 44], radius=14, fill=PRETO)
    d.rectangle([x0, y0 + 28, x1, y0 + 44], fill=PRETO)
    d.text((x0 + 18, y0 + 10), titulo, font=fonte(SANS_B, 17), fill=BRANCO)


def quadro(passo):
    """passo 0..len(ACHADOS): quantos achados já foram 'encontrados'."""
    img = Image.new("RGB", (W, H), CALCADA)
    d = ImageDraw.Draw(img)
    for x in range(220, W, 220):
        d.line([x, 112, x, 426], fill=JUNTA, width=2)

    # Placa mestra preta com pictograma amarelo e número da parada.
    d.rectangle([0, 0, W, 84], fill=PRETO)
    d.rounded_rectangle([24, 12, 84, 72], radius=12, fill=AMARELO,
                        outline=BRANCO, width=3)
    pessoa_com_bengala(d, 24, 12, 0.5)
    d.text((104, 12), "ARA 410", font=fonte(SANS_B, 30), fill=AMARELO)
    d.text((266, 12), "ACESSA", font=fonte(SANS_B, 30), fill=BRANCO)
    d.text((104, 52), "Todo mundo entra pela mesma porta — auditoria local, sem nuvem",
           font=fonte(SANS, 15), fill=AMARELO)
    d.rounded_rectangle([712, 12, 796, 72], radius=12, fill=AMARELO,
                        outline=BRANCO, width=3)
    d.text((728, 24), "410", font=fonte(SANS_B, 32), fill=PRETO)
    faixa_alerta(d, 84)
    pista(d, 112, 426)

    # Placa 1: achados da padaria.
    placa(d, 72, 128, 492, 410, "PARADA 1 · ACHADOS")
    d.text((92, 184), "Padaria Pão Dourado", font=fonte(SANS_B, 18), fill=TINTA)
    d.rounded_rectangle([92, 212, 196, 242], radius=10, fill=VERMELHO,
                        outline=PRETO, width=3)
    d.text((106, 218), "11 erros", font=fonte(SANS_B, 15), fill=BRANCO)
    d.rounded_rectangle([208, 212, 300, 242], radius=10, fill=AMARELO,
                        outline=PRETO, width=3)
    d.text((222, 218), "1 aviso", font=fonte(SANS_B, 15), fill=PRETO)
    d.text((312, 218), "2 arquivos", font=fonte(SANS, 14), fill=TINTA)
    y = 254
    for i, (regra, detalhe) in enumerate(ACHADOS):
        if i < passo:
            d.rectangle([92, y, 108, y + 16], fill=AMARELO, outline=PRETO, width=2)
            d.text((118, y - 1), regra, font=fonte(MONO_B, 13), fill=TINTA)
            d.text((348, y), detalhe, font=fonte(SANS, 13), fill=TINTA)
        else:
            d.rectangle([92, y, 108, y + 16], outline=(170, 170, 160), width=2)
            d.text((118, y - 1), "· · ·", font=fonte(SANS, 13), fill=(150, 150, 140))
        y += 19

    # Placa 2: pares de contraste.
    placa(d, 508, 128, 792, 410, "PARADA 2 · CONTRASTE")
    d.text((528, 184), "Cor/fundo (WCAG)", font=fonte(SANS_B, 18), fill=TINTA)
    d.text((528, 212), "7 pares · 2 reprovados · AA ≥ 4,50:1",
           font=fonte(SANS, 14), fill=TINTA)
    y = 244
    for frente, fundo, razao, passa in PARES:
        d.rounded_rectangle([528, y, 592, y + 21], radius=5,
                            fill=hex_para_rgb(fundo), outline=PRETO, width=2)
        d.text((538, y + 3), "Aa", font=fonte(SANS_B, 14),
               fill=hex_para_rgb(frente))
        d.text((602, y + 2), razao, font=fonte(MONO, 13), fill=TINTA)
        marca, cor = ("passa", VERDE) if passa else ("reprova", VERMELHO)
        d.text((716, y + 3), marca, font=fonte(SANS_B, 13), fill=cor)
        y += 24

    # Travessia de pedestres na base.
    d.line([0, 426, W, 426], fill=PRETO, width=4)
    for x in range(0, W, 136):
        d.rectangle([x, 428, x + 68, H], fill=BRANCO)
        d.rectangle([x + 68, 428, x + 136, H], fill=TINTA)
    return img


def main():
    final = quadro(len(ACHADOS))
    final.save(RAIZ / "assets" / "print.png")
    quadros = []
    for passo in range(len(ACHADOS) + 1):
        quadros.extend([quadro(passo)] * 3)
    quadros.extend([final] * 6)
    quadros[0].save(
        RAIZ / "assets" / "demo.gif",
        save_all=True,
        append_images=quadros[1:],
        duration=450,
        loop=0,
    )
    print(f"print.png e demo.gif gerados ({len(quadros)} quadros, {W}x{H})")


if __name__ == "__main__":
    main()
