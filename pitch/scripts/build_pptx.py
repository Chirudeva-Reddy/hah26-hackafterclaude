#!/usr/bin/env python3
"""Build pitch/dist/presentation.pptx from pitch/src/slides.cleaned.md + theme.json.

Deterministic: same source -> same slides, shapes, names and transitions.
Transitions are injected as native OOXML <p:transition> (wrapped in
mc:AlternateContent so p14 durations and p159 Morph degrade to plain
transitions in older viewers).

    python pitch/scripts/build_pptx.py [--check]
"""
import json
import re
import sys
from pathlib import Path

import yaml
from lxml import etree
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parents[1]
SRC, ASSETS, OUT = ROOT / "src", ROOT / "src" / "assets", ROOT / "dist" / "presentation.pptx"
T = json.loads((SRC / "theme.json").read_text())
C = {k: RGBColor.from_string(v) for k, v in T["color"].items()}
S, FONT = T["size"], T["font"]
W, H, M = T["canvas"]["w"], T["canvas"]["h"], T["canvas"]["margin"]
CW = W - 2 * M  # content width


def load_slides(md):
    # ponytail: the only "parser" is: every ```yaml fence is one slide
    return [yaml.safe_load(b) for b in re.findall(r"```yaml\n(.*?)```", md, re.S)]


# ---------- primitives ----------

def _run(p, text, size, color, bold=False, italic=False):
    r = p.add_run()
    r.text = text
    f = r.font
    f.name, f.size, f.bold, f.italic, f.color.rgb = FONT, Pt(size), bold, italic, C[color]
    return r


def text(slide, x, y, w, h, paras, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, name=None, space=6):
    """paras: list of paragraphs; each paragraph is a list of (text, size, color[, bold[, italic]])."""
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    if name:
        tb.name = name
    tf = tb.text_frame
    tf.word_wrap, tf.vertical_anchor = True, anchor
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    _fill(tf, paras, align, space)
    return tb


def _fill(tf, paras, align, space=6):
    for i, runs in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        if i:
            p.space_before = Pt(space)
        for r in runs:
            _run(p, *r)


def box(slide, x, y, w, h, fill="card", line="line", name=None, paras=None, align=PP_ALIGN.LEFT,
        anchor=MSO_ANCHOR.MIDDLE, pad=0.25):
    s = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    s.adjustments[0] = 0.08
    s.shadow.inherit = False
    s.fill.solid()
    s.fill.fore_color.rgb = C[fill]
    if line:
        s.line.color.rgb, s.line.width = C[line], Pt(1)
    else:
        s.line.fill.background()
    if name:
        s.name = name
    if paras:
        tf = s.text_frame
        tf.word_wrap, tf.vertical_anchor = True, anchor
        tf.margin_left = tf.margin_right = Inches(pad)
        tf.margin_top = tf.margin_bottom = Inches(0.12)
        _fill(tf, paras, align, space=4)
    return s


def step_card(slide, x, y, w, h, st, name_size=S["body"], body_size=S["small"]):
    """Numbered step card. Named !!sNN so PowerPoint Morph pairs it across slides."""
    return box(slide, x, y, w, h, name=f"!!actor-step{st['n']}", paras=[
        [(st["n"] + "  ", name_size, "accent", True), (st["name"], name_size, "text", True)],
        [(st["body"], body_size, "muted")],
    ])


def arrow(slide, kind, x, y, w=0.34, h=0.3):
    s = slide.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    s.fill.solid()
    s.fill.fore_color.rgb = C["accent"]
    s.line.fill.background()
    s.shadow.inherit = False
    return s


def line(slide, x1, y1, x2, y2, color="line", width=0.75, head=False, kind=MSO_CONNECTOR.STRAIGHT):
    c = slide.shapes.add_connector(kind, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    c.line.color.rgb, c.line.width = C[color], Pt(width)
    if head:
        etree.SubElement(c.line._get_or_add_ln(), qn("a:tailEnd"), type="triangle", w="lg", len="lg")
    return c


def title(slide, t, kicker=None):
    if kicker:  # section heading the judging rubric looks for: it is the slide title, the claim sits under it
        text(slide, M, 0.35, CW, 0.7, [[(kicker, S["title"] - 6, "text", True)]], anchor=MSO_ANCHOR.BOTTOM,
             name="!!actor-kicker")
        text(slide, M, 1.08, CW, 0.45, [[(t, S["lead"] - 2, "accent", True)]], name="!!actor-title")
        return
    text(slide, M, 0.55, CW, 0.9, [[(t, S["title"], "text", True)]], anchor=MSO_ANCHOR.BOTTOM, name="!!actor-title")


def caption(slide, t, y=6.7, h=0.4):
    text(slide, M, y, CW, h, [[(t, S["caption"], "caption")]])


# Morph scene actors (morph-ppt method): the same four art pieces live on every slide
# under fixed !!scene-* names. Between slides they glide; on content slides they are
# "ghosted" just past an edge instead of deleted, so Morph slides them out, not pops them.
# Ghost moves happen beyond one edge only, so the early->late swap is never visible.
# (file, title, early content, late content, closing) as (x, y, width) in inches
SCENE = {
    "!!scene-blob-a": ("blob.png", (-2.2, 4.73, 7.87), (-9.0, 4.73, 7.87), (-7.5, -2.0, 5.87), (-1.6, -2.0, 5.87)),
    "!!scene-blob-b": ("blob.png", (9.53, -2.48, 5.33), (14.0, -2.48, 5.33), (14.0, 4.47, 7.73), (8.93, 4.47, 7.73)),
    "!!scene-orb-corner": ("bubbles.png", (10.21, 5.2, 2.8), (12.27, -0.73, 1.87), (12.27, -0.73, 1.87),
                           (10.67, 0.4, 1.76)),
    "!!scene-orb-b": ("bubbles.png", (-0.84, -0.6, 2.67), (-3.5, -0.6, 2.67), (-3.5, 5.81, 1.71), (0.32, 5.81, 1.71)),
}
STAGE = {"title": 1, "early": 2, "late": 3, "closing": 4}


def scene(slide, stage):
    for name, spec in SCENE.items():
        x, y, w = spec[STAGE[stage]]
        pic = slide.shapes.add_picture(str(ASSETS / spec[0]), Inches(x), Inches(y), width=Inches(w))
        pic.name = name


# ---------- layouts (one per layout family in the source deck) ----------

def lay_title(s, d):
    text(s, 2, 1.6, W - 4, 4.2, [
        [(d["kicker"].upper(), S["caption"] + 2, "accent", True)],
        [(d["title"].upper(), S["display"] + 12, "accent", True)],
        [(d["subtitle"], S["lead"] + 4, "text", True)],
        [(d["tagline"], S["lead"], "muted", False, True)],
    ], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, name="!!actor-title", space=10)


def lay_stats(s, d):
    title(s, d["title"], d.get("kicker"))
    text(s, M, 1.7, CW, 0.65, [[(d["intro"], S["small"], "text")]])
    n, g = len(d["stats"]), T["gap"]
    w = (CW - g * (n - 1)) / n
    for i, st in enumerate(d["stats"]):
        box(s, M + i * (w + g), 2.45, w, 2.35, anchor=MSO_ANCHOR.TOP, pad=0.3, paras=[
            [(st["value"], S["stat"] - 12, "accent", True)],
            [(st["label"], S["small"] - 2, "muted")],
        ])
    text(s, M, 5.05, CW, 0.3, [[(d["costs_label"].upper(), S["caption"], "accent", True)]])
    w = CW / 2  # 2 x 2 grid of consequences
    for i, c in enumerate(d["costs"]):
        x, y = M + (i % 2) * w, 5.45 + (i // 2) * 0.5
        dot = s.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(y + 0.1), Inches(0.12), Inches(0.12))
        dot.fill.solid()
        dot.fill.fore_color.rgb = C["accent"]
        dot.line.fill.background()
        text(s, x + 0.3, y, w - 0.5, 0.4, [[(c, S["small"], "text")]])
    caption(s, d["source"])


def _rows(s, head, rows, cols, y0, rh, styles):
    x = M
    for j, (hd, cw) in enumerate(zip(head, cols)):
        text(s, x, y0, cw - 0.2, 0.4, [[(hd.upper(), S["caption"], "accent", True)]],
             align=PP_ALIGN.LEFT if j == 0 or len(cols) == 2 else PP_ALIGN.CENTER)
        x += cw
    line(s, M, y0 + 0.5, M + CW, y0 + 0.5)
    for i, row in enumerate(rows):
        y, x = y0 + 0.5 + i * rh, M
        for j, (cell, cw) in enumerate(zip(row, cols)):
            text(s, x, y, cw - 0.2, rh, [[(cell, *styles(j, cell))]], anchor=MSO_ANCHOR.MIDDLE,
                 align=PP_ALIGN.LEFT if j == 0 or len(cols) == 2 else PP_ALIGN.CENTER)
            x += cw
        line(s, M, y + rh, M + CW, y + rh)


def lay_table(s, d):
    title(s, d["title"], d.get("kicker"))
    _rows(s, d["head"], d["rows"], [4.4, CW - 4.4], 1.95, 0.88,
          lambda j, _: (S["body"], "text", True) if j == 0 else (S["body"], "muted"))


def lay_loop(s, d):
    title(s, d["title"], d.get("kicker"))
    g, h = 0.6, 1.85
    w = (CW - 2 * g) / 3
    xs, y1, y2 = [M + i * (w + g) for i in range(3)], 1.95, 1.95 + h + g
    # snake: 01 02 03 on top, 06 05 04 below (03 drops to 04)
    pos = [(xs[0], y1), (xs[1], y1), (xs[2], y1), (xs[2], y2), (xs[1], y2), (xs[0], y2)]
    for st, (x, y) in zip(d["steps"], pos):
        step_card(s, x, y, w, h, st)
    ay = y1 + h / 2 - 0.15
    for x in xs[:2]:
        arrow(s, MSO_SHAPE.RIGHT_ARROW, x + w + 0.13, ay)
    arrow(s, MSO_SHAPE.DOWN_ARROW, xs[2] + w / 2 - 0.15, y1 + h + 0.15, 0.3, 0.3)
    for x in xs[1:]:
        arrow(s, MSO_SHAPE.LEFT_ARROW, x - g + 0.13, y2 + h / 2 - 0.15)
    text(s, M, y2 + h + 0.3, CW, 0.4, [[(d["footer"], S["small"], "accent", True)]], align=PP_ALIGN.CENTER)


def lay_rows(s, d):
    title(s, d["title"], d.get("kicker"))
    h, g = 1.1, 0.3
    for i, st in enumerate(d["rows"]):
        step_card(s, M, 1.9 + i * (h + g), CW, h, st, name_size=S["lead"] - 2, body_size=S["body"])
    text(s, M, 6.05, CW, 0.5, [[(d["takeaway"], S["lead"], "accent", True)]])
    caption(s, d["caption"], y=6.65)


def lay_flow(s, d):
    title(s, d["title"], d.get("kicker"))
    g, h, y = 0.8, 1.55, 1.95
    w = (CW - 2 * g) / 3
    xs = [M + i * (w + g) for i in range(3)]
    for st, x in zip((d["kb"], d["transfer"], d["assess"]), xs):
        step_card(s, x, y, w, h, st)
    for x in xs[:2]:
        arrow(s, MSO_SHAPE.RIGHT_ARROW, x + w + 0.23, y + h / 2 - 0.15)
    # outcomes stacked under 06
    oh, oy1 = 0.95, y + h + 0.55
    oy2 = oy1 + oh + 0.3
    arrow(s, MSO_SHAPE.DOWN_ARROW, xs[2] + w / 2 - 0.15, y + h + 0.12, 0.3, 0.3)
    for o, oy, fill in ((d["pass"], oy1, "card"), (d["fail"], oy2, "card_hi")):
        box(s, xs[2], oy, w, oh, fill=fill, paras=[[(o["name"], S["small"], "text", True)],
                                                     [(o["body"], S["small"], "muted")]])
    # closed loop: "gaps remain" back up into 05
    cx = xs[1] + w / 2
    line(s, xs[2], oy2 + oh / 2, cx, oy2 + oh / 2, color="accent", width=2)
    line(s, cx, oy2 + oh / 2, cx, y + h + 0.02, color="accent", width=2, head=True)
    text(s, cx + 0.15, oy2 + oh / 2 - 0.45, xs[2] - cx - 0.3, 0.4,
         [[("loop until understood", S["caption"], "accent")]])
    text(s, M, oy1, cx - M - 0.4, 2.2, [
        [(d["usp"], S["lead"] + 4, "accent", True)],
        [(d["usp_body"], S["body"], "text")],
    ], anchor=MSO_ANCHOR.TOP, space=10)


def lay_privacy(s, d):
    title(s, d["title"], d.get("kicker"))
    a, x0, w, y = d["arch"], M, 6.0, 2.35
    text(s, x0, 1.85, w, 0.35, [[(d["arch_label"].upper(), S["caption"], "accent", True)]], align=PP_ALIGN.CENTER)
    node = lambda n, x, yy, ww: box(s, x, yy, ww, 0.95, align=PP_ALIGN.CENTER, paras=[
        [(n["name"], S["small"], "text", True)], [(n["body"], S["caption"] + 2, "muted")]])
    hw = (w - 0.3) / 2
    node(a["top"], x0, y, w)
    arrow(s, MSO_SHAPE.DOWN_ARROW, x0 + w / 2 - 0.15, y + 1.05, 0.3, 0.3)
    node(a["left"], x0, y + 1.45, hw)
    node(a["right"], x0 + hw + 0.3, y + 1.45, hw)
    arrow(s, MSO_SHAPE.DOWN_ARROW, x0 + w / 2 - 0.15, y + 2.5, 0.3, 0.3)
    node(a["bottom"], x0, y + 2.9, w)
    bx = x0 + w + 0.8
    text(s, bx, y, M + CW - bx, 3.9, [
        [(c["k"] + ": ", S["body"], "accent", True), (c["v"], S["body"], "text")] for c in d["controls"]
    ], anchor=MSO_ANCHOR.MIDDLE, space=18)
    caption(s, d["caption"])


def lay_compare(s, d):
    title(s, d["title"], d.get("kicker"))
    cols = [4.9, 2.2, 2.2, CW - 9.3]
    n, y0 = len(d["rows"]), 1.7
    rh = min(0.85, 3.2 / n)
    b = S["body"] if n <= 5 else S["small"] - 2  # 16pt when the full feature list is shown
    hl = M + sum(cols[:3])  # tint "our" column instead of a border
    box(s, hl - 0.05, y0 - 0.1, cols[3] + 0.05, 0.6 + rh * n + 0.15, fill="card", line=None)

    def style(j, cell):
        if j == 0:
            return b, "text", True
        if cell == "✓":
            return b + 6, "accent", True
        return b, "accent" if j == 3 else "muted", j == 3

    _rows(s, d["head"], d["rows"], cols, y0, rh, style)
    yb = y0 + 0.5 + rh * n + 0.2
    text(s, M, yb, CW, 7.25 - yb, [
        [(d["note"], b, "muted")],
        [(d["claim"], b, "accent", True)],
        [(d["caption"], S["caption"], "caption")],
    ], space=6)


def lay_closing(s, d):
    text(s, 2, 1.5, W - 4, 4.3, [
        [(d["kicker"].upper(), S["caption"] + 4, "accent", True)],
        [(d["title"], S["title"] + 4, "text", True)],
        [(d["tagline"], S["lead"] + 4, "accent", True)],
    ], align=PP_ALIGN.CENTER, anchor=MSO_ANCHOR.MIDDLE, name="!!actor-title", space=14)
    if d.get("team"):
        text(s, 2, 6.2, W - 4, 0.4, [[(d["team"], S["small"], "muted")]], align=PP_ALIGN.CENTER)
    if d.get("credit"):
        text(s, 2, 6.85, W - 4, 0.3, [[(d["credit"], S["caption"], "caption")]], align=PP_ALIGN.CENTER)


def lay_ai(s, d):
    """2 x 2 grid: what each AI part does + how it was tested, then the test evidence line."""
    title(s, d["title"], d.get("kicker"))
    g, h = T["gap"], 2.0
    w = (CW - g) / 2
    for i, c in enumerate(d["parts"]):
        box(s, M + (i % 2) * (w + g), 1.75 + (i // 2) * (h + 0.3), w, h, anchor=MSO_ANCHOR.TOP, pad=0.3,
            name=f"!!actor-ai{i}", paras=[
                [(c["name"], S["body"], "text", True)],
                [(c["does"], S["small"] - 2, "muted")],
                [("Tested: ", S["small"] - 2, "accent", True), (c["tested"], S["small"] - 2, "accent")],
            ])
    text(s, M, 6.2, CW, 0.9, [
        [(d["evidence"], S["small"], "text", True)],
        [(d["caption"], S["caption"], "caption")],
    ], space=4)


def lay_impact(s, d):
    """Two columns: who benefits / what we build next, then how we'd measure success."""
    title(s, d["title"], d.get("kicker"))
    g = 0.6
    w = (CW - g) / 2
    for j, label in enumerate((d["benefits"], d["next"])):
        x = M + j * (w + g)
        text(s, x, 1.75, w, 0.35, [[(label["label"].upper(), S["caption"], "accent", True)]])
        for i, it in enumerate(label["items"]):
            box(s, x, 2.2 + i * 0.98, w, 0.82, pad=0.25, paras=[
                [(it["k"], S["small"], "text", True)],
                [(it["v"], S["small"] - 2, "muted")],
            ])
    text(s, M, 6.25, CW, 0.6, [[(d["measure"], S["small"], "accent", True)]])


LAYOUTS = {k[4:]: v for k, v in globals().items() if k.startswith("lay_")}

# ---------- transitions (OOXML injection) ----------

NS = {
    "mc": "http://schemas.openxmlformats.org/markup-compatibility/2006",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "p14": "http://schemas.microsoft.com/office/powerpoint/2010/main",
    "p159": "http://schemas.microsoft.com/office/powerpoint/2015/09/main",
}
EFFECT = {
    "fade": lambda t: '<p:fade thruBlk="0"/>',
    "push": lambda t: f'<p:push dir="{t.get("dir", "l")}"/>',
    "wipe": lambda t: f'<p:wipe dir="{t.get("dir", "r")}"/>',
    "cover": lambda t: f'<p:cover dir="{t.get("dir", "l")}"/>',
    "zoom": lambda t: '<p:zoom dir="in"/>',
    "morph": lambda t: '<p159:morph option="byObject"/>',
}


def transition_xml(t):
    eff = EFFECT[t["type"]](t)
    fallback = '<p:fade thruBlk="0"/>' if t["type"] == "morph" else eff
    req = "p159" if t["type"] == "morph" else "p14"
    spd = "slow" if t["dur"] >= 0.75 else "med"
    ms = int(round(t["dur"] * 1000))
    return (
        f'<mc:AlternateContent xmlns:mc="{NS["mc"]}" xmlns:p="{NS["p"]}">'
        f'<mc:Choice xmlns:p14="{NS["p14"]}" xmlns:p159="{NS["p159"]}" Requires="{req}">'
        f'<p:transition spd="{spd}" advClick="1" p14:dur="{ms}">{eff}</p:transition></mc:Choice>'
        f'<mc:Fallback><p:transition spd="{spd}" advClick="1">{fallback}</p:transition></mc:Fallback>'
        f"</mc:AlternateContent>"
    )


def inject_transition(slide, t):
    sld = slide._element
    for old in sld.findall(qn("p:transition")):
        sld.remove(old)
    # schema order: cSld, clrMapOvr, transition, timing, extLst
    anchor = sld.find(qn("p:clrMapOvr"))
    anchor.addnext(etree.fromstring(transition_xml(t)))


# ---------- build ----------

def build(slides):
    prs = Presentation()
    prs.slide_width, prs.slide_height = Inches(W), Inches(H)
    blank = prs.slide_layouts[6]
    for i, d in enumerate(slides):
        s = prs.slides.add_slide(blank)
        s.background.fill.solid()
        s.background.fill.fore_color.rgb = C["bg"]
        lay = d["layout"]
        # content slides next to a full-art slide (demo, Q&A) park art on the "late" ghosts so it
        # glides straight in/out; elsewhere the early/late swap happens off-screen
        near = {slides[k]["layout"] for k in (i - 1, i + 1) if 0 <= k < len(slides)}
        scene(s, lay if lay in ("title", "closing") else "late" if "closing" in near else "early")
        LAYOUTS[lay](s, d)
        s.notes_slide.notes_text_frame.text = d.get("notes", "").strip()
        inject_transition(s, d["transition"])
    return prs


def check(slides):
    """Self-check: copy caps from the de-slop brief. Fails loudly instead of shipping slop."""
    banned = re.compile(r"\b(delve|tapestry|leverag|utiliz|foster|spearhead|unlock|unleash|navigat|elevat|"
                        r"empower|revolution|transform|streamlin|catalyz|orchestrat|crucial|pivotal|seamless|"
                        r"robust|cutting-edge|game-chang|holistic|dynamic|vibrant|intricate|testament|ever-evolving)",
                        re.I)
    on_slide = lambda d: json.dumps({k: v for k, v in d.items() if k not in ("notes", "transition")},
                                    ensure_ascii=False)
    for i, d in enumerate(slides, 1):
        assert d["layout"] in LAYOUTS and d["transition"]["type"] in EFFECT, f"slide {i}: bad layout/transition"
        assert d["layout"] in ("title", "closing") or len(d["title"]) <= 40, f"slide {i}: title > 40 chars"
        hit = banned.search(on_slide(d))
        assert not hit, f"slide {i}: banned word {hit.group()!r}"
        x = etree.fromstring(transition_xml(d["transition"]))  # well-formed
        assert x.tag == f"{{{NS['mc']}}}AlternateContent"
    print(f"check ok: {len(slides)} slides")


if __name__ == "__main__":
    slides = load_slides((SRC / "slides.cleaned.md").read_text())
    check(slides)
    if "--check" not in sys.argv:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        build(slides).save(OUT)
        print(f"wrote {OUT.relative_to(ROOT.parent)}")
