#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) do ARA 410 Acessa.

Tema: piso podotátil amarelo sobre concreto. Os números desenhados são
os reais da demonstração (11 erros, 1 aviso, 7 pares, 2 reprovados).
Requer Pillow; não faz parte do runtime do agente.
"""
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
W, H = 820, 460
CONCRETO = (216, 213, 207)
PAINEL = (255, 253, 246)
TINTA = (28, 28, 28)
AZUL = (20, 33, 61)
AMARELO = (247, 201, 72)
AMARELO_ESC = (138, 90, 0)
RELEVO = (224, 168, 0)
VERMELHO = (143, 29, 18)
VERDE = (30, 92, 26)

FONTES = "/usr/share/fonts/truetype/dejavu/"
SERIF_B = FONTES + "DejaVuSerif-Bold.ttf"
SANS = FONTES + "DejaVuSans.ttf"
SANS_B = FONTES + "DejaVuSans-Bold.ttf"
MONO = FONTES + "DejaVuSansMono.ttf"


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


def faixa_tatil(d, y, altura=30):
    d.rectangle([0, y, W, y + altura], fill=AMARELO)
    d.line([0, y + altura - 2, W, y + altura - 2], fill=AMARELO_ESC, width=3)
    for x in range(22, W, 44):
        cy = y + altura // 2
        d.ellipse([x - 8, cy - 8, x + 8, cy + 8], fill=RELEVO, outline=AMARELO_ESC, width=2)
        d.ellipse([x - 3, cy - 5, x + 2, cy], fill=(255, 224, 130))


def quadro(passo):
    """passo 0..len(ACHADOS): quantos achados já foram 'encontrados'."""
    img = Image.new("RGB", (W, H), CONCRETO)
    d = ImageDraw.Draw(img)
    # Textura de concreto determinística + juntas.
    rng = random.Random(410)
    for _ in range(1400):
        x, y = rng.randrange(W), rng.randrange(H)
        tom = rng.choice([(205, 201, 194), (226, 223, 217), (198, 194, 186)])
        d.point((x, y), fill=tom)
    for x in range(0, W + 1, 205):
        d.line([x, 0, x, H], fill=(196, 192, 184), width=2)

    # Cabeçalho azul-marinho.
    d.rectangle([0, 0, W, 86], fill=AZUL)
    d.text((34, 16), "ARA 410", font=fonte(SERIF_B, 34), fill=AMARELO)
    d.text((196, 16), "· Acessa", font=fonte(SERIF_B, 34), fill=(255, 253, 246))
    d.text((36, 58), "Todo mundo entra pela mesma porta — auditoria local, sem nuvem",
           font=fonte(SANS, 15), fill=(255, 253, 246))
    faixa_tatil(d, 86)

    # Painel esquerdo: achados.
    d.rounded_rectangle([28, 132, 470, 404], radius=10, fill=PAINEL, outline=(150, 143, 128), width=2)
    d.text((48, 146), "Padaria Pão Dourado — achados", font=fonte(SANS_B, 17), fill=TINTA)
    d.text((48, 172), "11 erros · 1 aviso · 2 arquivos", font=fonte(SANS, 14), fill=VERMELHO)
    y = 202
    for i, (regra, detalhe) in enumerate(ACHADOS):
        if i < passo:
            d.ellipse([50, y + 3, 64, y + 17], fill=(251, 227, 224), outline=VERMELHO, width=2)
            d.line([54, y + 7, 60, y + 13], fill=VERMELHO, width=2)
            d.line([60, y + 7, 54, y + 13], fill=VERMELHO, width=2)
            d.text((74, y), regra, font=fonte(MONO, 15), fill=TINTA)
            d.text((300, y), detalhe, font=fonte(SANS, 14), fill=(70, 66, 56))
        else:
            d.ellipse([50, y + 3, 64, y + 17], outline=(170, 164, 150), width=2)
            d.text((74, y), "· · ·", font=fonte(SANS, 15), fill=(170, 164, 150))
        y += 25

    # Painel direito: pares de contraste.
    d.rounded_rectangle([490, 132, 792, 404], radius=10, fill=PAINEL, outline=(150, 143, 128), width=2)
    d.text((510, 146), "Contraste cor/fundo (WCAG)", font=fonte(SANS_B, 17), fill=TINTA)
    d.text((510, 172), "7 pares · 2 reprovados · AA ≥ 4,50:1", font=fonte(SANS, 14), fill=(70, 66, 56))
    y = 202
    for frente, fundo, razao, passa in PARES:
        d.rounded_rectangle([510, y, 574, y + 21], radius=4,
                            fill=hex_para_rgb(fundo), outline=(107, 102, 86), width=2)
        d.text((518, y + 3), "Aa", font=fonte(SANS_B, 14), fill=hex_para_rgb(frente))
        d.text((584, y + 2), razao, font=fonte(MONO, 14), fill=TINTA)
        marca, cor = ("passa", VERDE) if passa else ("reprova", VERMELHO)
        d.text((714, y + 3), marca, font=fonte(SANS_B, 13), fill=cor)
        y += 28

    faixa_tatil(d, H - 30)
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
