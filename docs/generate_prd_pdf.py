"""Generate Gita Recite simple PRD PDF (3–4 pages, Unicode-safe)."""
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

OUT = Path(__file__).with_name("GitaRecite-PRD.pdf")
FONTS = Path(r"C:\Windows\Fonts")

# Segoe UI supports Rs symbol and Latin text; avoid Helvetica black boxes
_reg = FONTS / "segoeui.ttf"
_bold = FONTS / "segoeuib.ttf"
if not _reg.exists():
    _reg = FONTS / "arial.ttf"
    _bold = FONTS / "arialbd.ttf"
if not _reg.exists():
    raise SystemExit("No suitable TTF font found")
pdfmetrics.registerFont(TTFont("AppFont", str(_reg)))
pdfmetrics.registerFont(TTFont("AppFont-Bold", str(_bold if _bold.exists() else _reg)))

BRAND = colors.HexColor("#1e140d")
GOLD = colors.HexColor("#b47b2c")
CREAM = colors.HexColor("#f8f1e4")
MUTE = colors.HexColor("#5c4e3e")
LINE = colors.HexColor("#d4c4a8")
WHITE = colors.white
SOFT = colors.HexColor("#fffaf2")


def S(name, **kw):
    defaults = dict(
        fontName="AppFont",
        fontSize=9.5,
        textColor=BRAND,
        leading=13,
        spaceAfter=5,
    )
    defaults.update(kw)
    return ParagraphStyle(name, **defaults)


STYLES = {
    "title": S("title", fontName="AppFont-Bold", fontSize=20, alignment=TA_CENTER, leading=24, spaceAfter=6),
    "sub": S("sub", fontSize=10, textColor=MUTE, alignment=TA_CENTER, spaceAfter=4),
    "h1": S("h1", fontName="AppFont-Bold", fontSize=12, textColor=BRAND, spaceBefore=12, spaceAfter=5, leading=15),
    "h2": S("h2", fontName="AppFont-Bold", fontSize=10, textColor=GOLD, spaceBefore=7, spaceAfter=3, leading=13),
    "body": S("body", fontSize=9.2, alignment=TA_JUSTIFY, leading=12.5, spaceAfter=4),
    "bullet": S("bullet", fontSize=9.2, leading=12, spaceAfter=2),
    "note": S("note", fontSize=8.5, textColor=MUTE, leading=11.5, spaceAfter=4),
    "cell": S("cell", fontSize=8, leading=10.5, spaceAfter=0),
    "cell_h": S("cell_h", fontName="AppFont-Bold", fontSize=8, leading=10.5, spaceAfter=0),
    "callout": S("callout", fontSize=9.2, alignment=TA_CENTER, leading=12.5),
    "footer": S("footer", fontSize=8, textColor=MUTE, alignment=TA_CENTER),
}


def P(text, style="body"):
    return Paragraph(text, STYLES[style])


def hr():
    return HRFlowable(width="100%", thickness=0.5, color=LINE, spaceBefore=2, spaceAfter=4)


def bullets(items):
    return [P(f"• {item}", "bullet") for item in items]


def make_table(data, widths):
    t = Table(data, colWidths=widths, repeatRows=1)
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), CREAM),
                ("FONTNAME", (0, 0), (-1, -1), "AppFont"),
                ("FONTSIZE", (0, 0), (-1, -1), 7.2),
                ("TEXTCOLOR", (0, 0), (-1, -1), BRAND),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("GRID", (0, 0), (-1, -1), 0.35, LINE),
                ("LEFTPADDING", (0, 0), (-1, -1), 3),
                ("RIGHTPADDING", (0, 0), (-1, -1), 3),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, SOFT]),
            ]
        )
    )
    return t


def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(LINE)
    canvas.line(1.5 * cm, 1.2 * cm, A4[0] - 1.5 * cm, 1.2 * cm)
    canvas.setFillColor(MUTE)
    canvas.setFont("AppFont", 7.5)
    canvas.drawString(1.5 * cm, 0.75 * cm, "Gita Recite — PRD v1.3 (Simple)")
    canvas.drawRightString(A4[0] - 1.5 * cm, 0.75 * cm, f"Page {doc.page}")
    canvas.restoreState()


def build():
    doc = SimpleDocTemplate(
        str(OUT),
        pagesize=A4,
        leftMargin=1.5 * cm,
        rightMargin=1.5 * cm,
        topMargin=1.4 * cm,
        bottomMargin=1.7 * cm,
        title="Gita Recite PRD",
        author="Gita Recite",
    )
    W = A4[0] - 3 * cm
    story = []

    # Header
    story.append(P("Gita Recite", "title"))
    story.append(P("Product Requirements Document — Simple version", "sub"))
    story.append(P("For product, tech, and non-tech readers · Dec 2026 · v1.3", "sub"))
    story.append(hr())

    meta = [
        [P("<b>What</b>", "cell_h"), P("Website to practice Bhagavad Gita for tests (phone-first)", "cell")],
        [P("<b>Users</b>", "cell_h"), P("Often 35+, some from villages → login by phone number + OTP", "cell")],
        [P("<b>Payment</b>", "cell_h"), P("Cashfree (INR checkout + webhooks)", "cell")],
        [
            P("<b>Stack</b>", "cell_h"),
            P(
                "React (frontend/) · Python FastAPI (backend/) · PostgreSQL · Redis OTP · "
                "GitHub gitabhyas · CI: GitHub Actions · CD: Render · hard list private in DB",
                "cell",
            ),
        ],
    ]
    mt = Table(meta, colWidths=[2.4 * cm, W - 2.4 * cm])
    mt.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), CREAM),
                ("GRID", (0, 0), (-1, -1), 0.35, LINE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    story.append(mt)
    story.append(Spacer(1, 0.2 * cm))

    box = Table(
        [
            [
                P(
                    "<b>One line:</b> Ask gives a 2-word hint → user recites → Show checks with up to 7 shlokas "
                    "in book style. Free = chapters 1–5. A 3-day trial unlocks exam features. Paid plans unlock "
                    "more chapters, uvacha, numbering, and our private hard-shloka list.",
                    "callout",
                )
            ]
        ],
        colWidths=[W],
    )
    box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), CREAM),
                ("BOX", (0, 0), (-1, -1), 1, GOLD),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(box)

    # 1 Problem
    story.append(P("1. Problem", "h1"))
    story.append(
        P(
            "Students need test-like practice: a small hint first, then self-check. Teachers care about hard "
            "(“confusion”) shlokas. That hard list is our advantage — it must not be downloadable from the website.",
            "body",
        )
    )

    # 2 How it works
    story.append(P("2. How the app works", "h1"))
    story.append(
        make_table(
            [
                [P("<b>Action</b>", "cell_h"), P("<b>What happens</b>", "cell_h")],
                [
                    P("<b>Ask</b>", "cell"),
                    P(
                        "Short hint only — usually first <b>2 words</b> of a pada (half-line). "
                        "Never full shloka. Never full pada.",
                        "cell",
                    ),
                ],
                [
                    P("<b>Show</b>", "cell"),
                    P("Answer in book style (Telugu, verse numbers, two lines). User checks themselves.", "cell"),
                ],
            ],
            [2.6 * cm, W - 2.6 * cm],
        )
    )
    story.append(Spacer(1, 0.12 * cm))

    story.append(P("Show rules", "h2"))
    story.extend(
        bullets(
            [
                "Always try to show <b>7</b> shlokas in a row.",
                "Free / Trial (chapters 1–5): <b>never show chapter 6</b>. Near end of chapter 5, Show can be shorter "
                "(example: Ask at 3rd-last of ch 5 → Show only last 3).",
                "Paid (all 18 chapters): 7 shlokas may cross chapter boundaries.",
            ]
        )
    )

    story.append(P("Normal Ask (pada)", "h2"))
    story.append(
        P(
            "User chooses <b>Pada 1</b>, <b>Pada 2</b>, or <b>Both</b>. Hint = first <b>2 words</b> of that pada. "
            "Both = each round randomly picks pada 1 or 2.",
            "body",
        )
    )

    story.append(P("Hard (confusion) Ask", "h2"))
    story.extend(
        bullets(
            [
                "Hard item = a target shloka in our private list.",
                "Ask uses the <b>previous</b> shloka: first <b>2 words</b> of <b>pada 1</b> or <b>pada 2</b>.",
                "User can choose previous pada 1, 2, or both. Never full shloka/pada on Ask.",
            ]
        )
    )

    # 3 Login
    story.append(P("3. Login", "h1"))
    story.append(
        P(
            "<b>Phone number + OTP</b> (SMS). Best for 35+ and village users who may not use email. "
            "One trial per phone number.",
            "body",
        )
    )

    # 4 Plans
    story.append(P("4. Plans (buckets)", "h1"))
    story.append(
        P(
            "Higher plans include lower ones. Trial is opt-in (user starts it). "
            "After <b>3 days</b>, uvacha, numbering, and hard shlokas all stop together; user returns to Free.",
            "body",
        )
    )

    story.append(
        make_table(
            [
                [
                    P("<b>Plan</b>", "cell_h"),
                    P("<b>Price</b>", "cell_h"),
                    P("<b>Chapters</b>", "cell_h"),
                    P("<b>Pada 2w</b>", "cell_h"),
                    P("<b>Uvacha</b>", "cell_h"),
                    P("<b>Number</b>", "cell_h"),
                    P("<b>Hard shlokas</b>", "cell_h"),
                ],
                [
                    P("Free", "cell"),
                    P("Rs 0", "cell"),
                    P("1–5", "cell"),
                    P("Yes", "cell"),
                    P("No", "cell"),
                    P("No", "cell"),
                    P("No", "cell"),
                ],
                [
                    P("Trial", "cell"),
                    P("Rs 0", "cell"),
                    P("1–5", "cell"),
                    P("Yes", "cell"),
                    P("3 days", "cell"),
                    P("3 days", "cell"),
                    P("3 days — full list (1–5)", "cell"),
                ],
                [
                    P("Chapters", "cell"),
                    P("Rs 20/mo", "cell"),
                    P("1–18", "cell"),
                    P("Yes", "cell"),
                    P("No", "cell"),
                    P("No", "cell"),
                    P("~15–20% random", "cell"),
                ],
                [
                    P("Pro", "cell"),
                    P("Rs 50/mo", "cell"),
                    P("1–18", "cell"),
                    P("Yes", "cell"),
                    P("Yes", "cell"),
                    P("Yes", "cell"),
                    P("~15–20% random", "cell"),
                ],
                [
                    P("Confusion", "cell"),
                    P("Rs 80/mo", "cell"),
                    P("1–18", "cell"),
                    P("Yes", "cell"),
                    P("Yes", "cell"),
                    P("Yes", "cell"),
                    P("Full + filters", "cell"),
                ],
            ],
            [2.0 * cm, 1.7 * cm, 1.6 * cm, 1.6 * cm, 1.7 * cm, 1.7 * cm, 3.5 * cm],
        )
    )
    story.append(Spacer(1, 0.15 * cm))
    story.append(P("<b>Free (Rs 0)</b> — Chapters 1–5. Pada 1 / 2 / Both only. CTA to start trial.", "bullet"))
    story.append(
        P(
            "<b>Trial (Rs 0, 3 days)</b> — Still chapters 1–5. Unlocks uvacha + ask by number + "
            "<b>full</b> hard list (within 1–5). Then: “Choose a plan for better practice.”",
            "bullet",
        )
    )
    story.append(
        P(
            "<b>Chapters (Rs 20/mo)</b> — All 18 chapters. Pada practice. Hard rounds ~15–20% of the time (random).",
            "bullet",
        )
    )
    story.append(
        P(
            "<b>Pro (Rs 50/mo)</b> — Chapters + uvacha filters + ask by number + same ~15–20% hard mix.",
            "bullet",
        )
    )
    story.append(
        P(
            "<b>Confusion (Rs 80/mo)</b> — Everything + full hard list + multi-select previous pada 1 / 2 / both. "
            "Market line: <b>Rs 80 = full practice</b>.",
            "bullet",
        )
    )

    # 5 Random mix
    story.append(P("5. 15–20% hard mix (Chapters & Pro)", "h1"))
    story.append(
        P(
            "We do not intentionally stop hard practice. Each Ask is random: about <b>15–20%</b> chance of a hard "
            "round, otherwise normal pada. On Rs 80, hard practice is a clear full mode, not only a low % mix.",
            "body",
        )
    )

    # 6 Public vs private
    story.append(P("6. Public vs private", "h1"))
    story.append(
        make_table(
            [
                [P("<b>Item</b>", "cell_h"), P("<b>Public?</b>", "cell_h"), P("<b>Why</b>", "cell_h")],
                [P("Gita verse text", "cell"), P("Yes", "cell"), P("Needed for Show; widely available", "cell")],
                [
                    P("Full hard-shloka list", "cell"),
                    P("<b>No</b> — database only", "cell"),
                    P("Competitive advantage", "cell"),
                ],
                [
                    P("One hard round at a time", "cell"),
                    P("Yes, if entitled", "cell"),
                    P("Practice without exporting the list", "cell"),
                ],
            ],
            [4.2 * cm, 4.5 * cm, W - 8.7 * cm],
        )
    )

    # 7 Journeys
    story.append(P("7. User journeys", "h1"))
    story.extend(
        bullets(
            [
                "<b>Free:</b> Phone OTP → chapters 1–5 → Ask / Show → optional start trial.",
                "<b>Trial:</b> 3 days uvacha + number + full hard (1–5) → all end → Free + upgrade message.",
                "<b>Paid:</b> Choose Rs 20 / 50 / 80 → Cashfree checkout → features unlock.",
            ]
        )
    )

    story.append(PageBreak())

    # 8 Locked decisions
    story.append(P("8. Decisions locked", "h1"))
    story.append(
        make_table(
            [
                [P("<b>Topic</b>", "cell_h"), P("<b>Decision</b>", "cell_h")],
                [P("Hard-shloka trial", "cell"), P("3 days — full list within chapters 1–5", "cell")],
                [P("Uvacha + numbering trial", "cell"), P("3 days (same clock as hard shlokas)", "cell")],
                [P("Chapters / Pro hard mix", "cell"), P("~15–20% random per Ask (not forced stop)", "cell")],
                [P("Login", "cell"), P("Phone OTP + daily password; one device", "cell")],
                [P("Payment gateway", "cell"), P("Cashfree", "cell")],
                [P("Ask never shows", "cell"), P("Full shloka or full pada", "cell")],
                [P("Show default", "cell"), P("7 shlokas; free never goes to chapter 6", "cell")],
                [
                    P("Confusion Ask", "cell"),
                    P("First 2 words of pada 1 or 2 of the previous shloka", "cell"),
                ],
            ],
            [5.2 * cm, W - 5.2 * cm],
        )
    )

    # 9 Build + done
    story.append(P("9. Build order", "h1"))
    story.append(
        P(
            "<b>M0</b> Current Ask/Show · <b>M1</b> Pada 1/2/Both + Show 7 + free ch 1–5 · "
            "<b>M2</b> Phone OTP + password · <b>M3</b> Plans + 3-day trial · <b>M4</b> Cashfree payments · "
            "<b>M5</b> Hard list in DB + 15–20% mix + Rs 80 filters",
            "body",
        )
    )

    story.append(P("10. Done checklist", "h1"))
    story.extend(
        bullets(
            [
                "Free: chapters 1–5, 2-word pada Ask only.",
                "Ask never shows full shloka/pada; Show aims for 7; free never shows ch 6.",
                "Hard Ask = 2 words from previous shloka’s pada 1 or 2.",
                "Trial: 3 days uvacha + number + full hard (1–5); then Free.",
                "Chapters/Pro: ~15–20% random hard rounds; Rs 80 = full hard + filters.",
                "Hard list not in frontend; login works with phone OTP.",
            ]
        )
    )

    story.append(P("11. Out of scope (v1)", "h1"))
    story.append(
        P(
            "Voice listening / auto scoring · public hard-list file · microservices.",
            "body",
        )
    )

    story.append(hr())
    story.append(P("End of PRD v1.3 · Share with product, design, and engineering", "footer"))

    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    build()
