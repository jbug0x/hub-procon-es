"""Gera as fontes estáticas (um peso por arquivo) a partir das fontes variáveis.

O React Native no Android não usa os eixos das fontes variáveis, então cada peso vira
uma família (ver `fontFamilies` em src/typography.ts). Rodar só se trocar as fontes:

    pip install fonttools
    python packages/ui/scripts/static_fonts.py

Nunito e Open Sans não têm nome reservado na licença OFL, por isso podem ser derivadas.
Press Start 2P (com nome reservado) é usada sem modificação.
"""

from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FONTS = Path(__file__).resolve().parent.parent / "fonts"
JOBS = [
    ("Nunito[wght].ttf", "Nunito", {600: "SemiBold", 700: "Bold", 800: "ExtraBold", 900: "Black"}, {}),
    ("OpenSans[wdth,wght].ttf", "OpenSans", {400: "Regular", 600: "SemiBold", 700: "Bold"}, {"wdth": 100}),
]

(FONTS / "static").mkdir(exist_ok=True)
for src, family, weights, extra in JOBS:
    for weight, style in weights.items():
        font = instantiateVariableFont(TTFont(FONTS / src), {"wght": weight, **extra}, updateFontNames=True)
        name = font["name"]
        ps = f"{family}-{style}"
        for rec in list(name.names):
            if rec.nameID in (1, 4, 6, 16, 17):
                name.removeNames(nameID=rec.nameID)
        # Nome da família igual ao do arquivo: é assim que o Android referencia a fonte.
        name.setName(ps, 1, 3, 1, 0x409)
        name.setName("Regular", 2, 3, 1, 0x409)
        name.setName(ps, 4, 3, 1, 0x409)
        name.setName(ps, 6, 3, 1, 0x409)
        font.save(FONTS / "static" / f"{ps}.ttf")
        print(ps)
