"""Build the original DEADBALL lettering and score figures. No source fonts needed.
Run with Python, fonttools and brotli from the Advanced project root.
"""
from pathlib import Path
from tempfile import TemporaryDirectory

from fontTools.designspaceLib import DesignSpaceDocument
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools import varLib

# 1 em = cap height. Both DEAD and BALL advance 2696 units at normal width.
# Width changes add exactly the same amount to every glyph. That lets the
# four positions trade width without shifting either edge of the lockup.
ADVANCE = {"D": 670, "E": 530, "A": 730, "B": 690, "L": 590}
GAP = 24


def draw(letter, change):
    pen = TTGlyphPen(None)
    w = ADVANCE[letter] + change
    stem = 272 + round(change * 0.20)

    def contour(*segments):
        pen.moveTo(segments[0])
        for segment in segments[1:]:
            if len(segment) == 4:
                pen.qCurveTo(segment[:2], segment[2:])
            else:
                pen.lineTo(segment)
        pen.closePath()

    if letter == "D":
        contour((0, 0), (0, 1000), (w-254, 1000), (w, 1000, w, 741),
                (w, 178), (w-170, 0))
        contour((stem, 202), (w-stem-48, 202), (w-stem, 253), (w-stem, 719),
                (w-stem, 798, w-stem-60, 798), (stem, 798))
    if letter == "E":
        contour((0, 0), (0, 1000), (w+145, 1000), (w+113, 779), (stem, 779),
                (stem, 607), (w+50, 607), (w+20, 402), (stem, 402),
                (stem, 221), (w+32, 221), (w, 0))
    if letter == "A":
        rim = stem-6
        tip = w // 2
        contour((0, 0), (145, 1000), (w-145, 1000), (w, 0),
                (w-rim, 0), (w-rim-16, 151), (rim+16, 151), (rim, 0))
        contour((rim+34, 341), (w-rim-34, 341), (tip+21, 776), (tip-21, 776))
    if letter == "B":
        w += 24
        contour((0, 0), (0, 1000), (w-225, 1000), (w-21, 1000, w-21, 791),
                (w-21, 655), (w-21, 547, w-141, 512),
                (w, 482, w, 356), (w, 178), (w-170, 0))
        contour((stem, 197), (w-stem-45, 197), (w-stem, 244), (w-stem, 339),
                (w-stem, 413, w-stem-75, 413), (stem, 413))
        contour((stem, 605), (w-stem-60, 605), (w-stem-15, 605, w-stem-15, 673),
                (w-stem-15, 737), (w-stem-15, 803, w-stem-60, 803), (stem, 803))
    if letter == "L":
        contour((0, 0), (0, 1000), (stem+9, 1000), (stem+9, 247),
                (w, 247), (w, 120), (w-114, 0))
    return pen.glyph()


# Figures open the counters out for reading at score-strip sizes.
FIGURES = {**{str(i): 620 for i in range(10)}, "1": 405, "V": 618, ",": 196, "₹": 608}


def figure(letter):
    pen = TTGlyphPen(None)

    def outline(*points):
        def transform(x, y):
            return (620-x, 1000-y) if letter == "6" else (x, y)
        pen.moveTo(transform(*points[0]))
        for p in points[1:]:
            if len(p) == 4:
                pen.qCurveTo(transform(*p[:2]), transform(*p[2:]))
            else:
                pen.lineTo(transform(*p))
        pen.closePath()

    def counter(low, high):
        outline((201, low+59), (201, low, 265, low), (355, low),
                (419, low, 419, low+59), (419, high-59), (419, high, 355, high),
                (265, high), (201, high, 201, high-59))

    if letter == "0":
        outline((0, 204), (0, 802), (0, 1000, 205, 1000), (415, 1000),
                (620, 1000, 620, 798), (620, 157), (470, 0), (205, 0),
                (0, 0, 0, 204))
        counter(172, 828)
    elif letter == "1":
        outline((0, 688), (0, 889), (197, 1000), (405, 1000), (405, 0), (197, 0), (197, 790))
    elif letter == "2":
        outline((0, 0), (0, 299), (0, 406, 127, 477), (375, 612), (415, 632, 415, 675),
                (415, 766), (415, 829, 353, 829), (261, 829), (202, 829, 202, 766),
                (202, 661), (0, 661), (0, 804), (0, 1000, 196, 1000), (422, 1000),
                (620, 1000, 620, 802), (620, 611), (620, 504, 498, 439),
                (252, 302), (205, 274, 205, 234), (205, 181), (620, 181),
                (620, 103), (521, 0))
    elif letter == "3":
        outline((0, 198), (0, 336), (203, 336), (203, 235), (203, 172, 263, 172),
                (355, 172), (417, 172, 417, 235), (417, 366), (417, 423, 348, 423),
                (200, 423), (200, 595), (346, 595), (406, 595, 406, 655),
                (406, 768), (406, 828, 345, 828), (264, 828), (203, 828, 203, 768),
                (203, 687), (0, 687), (0, 804), (0, 1000, 195, 1000), (417, 1000),
                (609, 1000, 609, 804), (609, 656), (609, 549, 500, 512),
                (620, 482, 620, 363), (620, 157), (470, 0), (195, 0), (0, 0, 0, 198))
    elif letter == "4":
        outline((0, 168), (0, 351), (265, 1000), (526, 1000), (526, 345), (620, 345),
                (620, 168), (526, 168), (526, 0), (331, 0), (331, 168))
        outline((159, 345), (331, 345), (339, 805))
    elif letter == "5":
        outline((0, 194), (0, 304), (203, 304), (203, 234), (203, 172, 266, 172),
                (355, 172), (417, 172, 417, 234), (417, 421), (417, 482, 357, 482),
                (279, 482), (208, 482, 197, 425), (0, 425), (0, 1000), (616, 1000),
                (586, 820), (194, 820), (194, 604), (240, 653, 336, 653), (430, 653),
                (620, 653, 620, 461), (620, 157), (470, 0), (196, 0), (0, 0, 0, 194))
    elif letter in "69":
        outline((0, 188), (0, 285), (201, 285), (201, 231), (201, 172, 265, 172),
                (355, 172), (419, 172, 419, 231), (419, 411), (389, 368, 308, 368),
                (184, 368), (0, 368, 0, 558), (0, 802), (0, 1000, 205, 1000),
                (415, 1000), (620, 1000, 620, 798), (620, 157), (470, 0),
                (191, 0), (0, 0, 0, 188))
        counter(530, 828)
    elif letter == "7":
        outline((0, 1000), (620, 1000), (620, 836), (346, 0), (121, 0),
                (400, 813), (0, 813))
    elif letter == "8":
        outline((0, 198), (0, 367), (0, 474, 109, 512), (10, 541, 10, 650),
                (10, 804), (10, 1000, 205, 1000), (415, 1000), (610, 1000, 610, 804),
                (610, 654), (610, 544, 511, 512), (620, 482, 620, 365), (620, 157),
                (470, 0), (195, 0), (0, 0, 0, 198))
        counter(166, 422)
        counter(588, 834)
    elif letter == "V":
        outline((0, 1000), (212, 1000), (298, 252), (320, 252),
                (406, 1000), (618, 1000), (452, 0), (166, 0))
    elif letter == ",":
        outline((0, 0), (0, 202), (196, 202), (196, 0), (73, -167), (0, -167), (50, 0))
    elif letter == "₹":
        outline((0, 1000), (608, 1000), (584, 868), (455, 868), (495, 826, 510, 766),
                (608, 766), (584, 637), (513, 637), (496, 438, 247, 412),
                (597, 0), (346, 0), (0, 420), (0, 551), (161, 551),
                (284, 551, 307, 637), (0, 637), (0, 766), (304, 766),
                (276, 845, 162, 845), (0, 845))
    return pen.glyph()


def master(file, value):
    change = (value - 100) * 4
    font = FontBuilder(1000, isTTF=True)
    font.setupGlyphOrder([".notdef", "space", *ADVANCE, *FIGURES])
    font.setupCharacterMap({32: "space", **{ord(k): k for k in [*ADVANCE, *FIGURES]}})
    empty = TTGlyphPen(None).glyph()
    font.setupGlyf({".notdef": empty, "space": empty,
                    **{k: draw(k, change) for k in ADVANCE},
                    **{k: figure(k) for k in FIGURES}})
    metrics = {k: (w+GAP+change, 0) for k, w in ADVANCE.items()}
    metrics.update({k: (w+58, 0) for k, w in FIGURES.items()})
    font.setupHorizontalMetrics({".notdef": (500, 0), "space": (250, 0), **metrics})
    # Leave room for antialiased edges when a width change repaints the glyph.
    # Equal margins keep the baseline in place in the site's 1em line boxes.
    margin = 20
    font.setupHorizontalHeader(ascent=1000+margin, descent=-margin)
    font.setupOS2(version=4, sTypoAscender=1000+margin, sTypoDescender=-margin,
                  usWinAscent=1000+margin, usWinDescent=167, sCapHeight=1000, fsSelection=192)
    font.setupNameTable({"familyName": "Deadball", "styleName": "Regular",
                         "psName": "Deadball-Regular", "fullName": "Deadball"})
    font.setupPost(keepGlyphNames=False)
    font.font["head"].created = font.font["head"].modified = 3860000000
    font.save(file)


def build(folder):
    design = DesignSpaceDocument()
    design.addAxisDescriptor(tag="wdth", name="Width", minimum=70, default=100, maximum=165)
    for value in (70, 100, 165):
        file = Path(folder, f"{value}.ttf")
        master(file, value)
        design.addSourceDescriptor(path=str(file), name=f"Width{value}", location={"Width": value})
    result, _, _ = varLib.build(design)
    result.recalcTimestamp = False
    result.flavor = "woff2"
    result.save("public/deadball.woff2")


if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        build(directory)
