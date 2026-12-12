#!/usr/bin/env python3
"""Extract learning modules from the ASHP "Competence Assessment Tools for
Health-System Pharmacies" chapter PDFs in the repository root.

Produces content/modules.json with, per chapter:
  - learning objectives
  - study-guide sections (headings, paragraphs, bullet lists) -> slides
  - competency checklist items ("KNOWLEDGE AND SKILLS")
  - written-test questions joined with the chapter answer key

Everything is taken from the source PDFs; nothing clinical is authored here.

Usage:  pip install pymupdf && python3 tools/extract_content.py
"""
import glob
import json
import os
import random
import re
import sys

import pymupdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "content", "modules.json")

# Glyph names used by the embedded Mathematical Pi fonts (verified by rendering).
MATHPI = {
    "H11001": "+", "H11002": "−", "H11003": "×", "H11004": "÷",
    "H11005": "=", "H11006": "±", "H11021": "<", "H11022": ">",
    "H11032": "′", "H11033": "″", "H11034": "°",
    "H11349": "≤", "H11350": "≥", "H20881": "√",
}

SECTIONS = [
    (1, 2, "Introduction"),
    (9, 12, "New Employee Assessment"),
    (13, 20, "General Competencies"),
    (21, 34, "Pharmaceutical Care Competencies"),
    (35, 41, "Compounding and Dispensing Competencies"),
]

SKIP_CHAPTERS = {9, 12}          # orientation form / fragment without answer key
READING_ONLY = {1, 2}            # program-design chapters, no test
TEST_ONLY = {10, 11}             # initial skills assessments

END_HEADINGS = re.compile(r"^(references?|resources|suggested reading.*|additional resources)$", re.I)


def section_for(ch):
    for lo, hi, name in SECTIONS:
        if lo <= ch <= hi:
            return name
    return "Other"


def clean(t):
    t = t.replace("ﬁ ", "fi").replace("ﬂ ", "fl").replace("ﬁ", "fi").replace("ﬂ", "fl")
    t = t.replace(" ", " ").replace("TM", "™") if "CommissionTM" in t else t.replace(" ", " ")
    t = t.replace("™", "")
    t = re.sub(r"[\x00-\x08\x0b-\x1f]", "", t)
    return re.sub(r"[ \t]+", " ", t).strip()


def page_mathpi(doc, page):
    encs = {}
    for fo in page.get_fonts():
        if "Mathematical" not in fo[3]:
            continue
        obj = doc.xref_object(fo[0])
        m = re.search(r"/Encoding (\d+) 0 R", obj)
        if not m:
            continue
        names = re.findall(r"/(H\d+)", doc.xref_object(int(m.group(1))))
        key = "Three" if "Three" in fo[3] else "One"
        encs.setdefault(key, []).append(names)
    return encs


def decode_span(span, encs):
    if "Mathematical" not in span["font"]:
        return span["text"]
    key = "Three" if "Three" in span["font"] else "One"
    out = []
    for ch in span["text"]:
        c = ord(ch)
        if c == 32:
            out.append(" ")
            continue
        sym = None
        for names in encs.get(key, []):
            if 0 < c <= len(names):
                cand = MATHPI.get(names[c - 1])
                if sym is None:
                    sym = cand
                elif cand and cand != sym:
                    sym = sym  # ambiguous; keep first
        out.append(sym or "")
    return "".join(out)


def read_lines(path):
    """Return list of dicts: page, size, font, bold, x, y, text."""
    doc = pymupdf.open(path)
    lines = []
    for pno, page in enumerate(doc):
        encs = page_mathpi(doc, page)
        pw = page.rect.width
        for b in page.get_text("dict")["blocks"]:
            for l in b.get("lines", []):
                spans = [s for s in l["spans"] if s["text"].strip() or s["text"] == " "]
                if not spans:
                    continue
                # split a line where there is a wide horizontal gap (two columns)
                groups, cur = [], [spans[0]]
                for s in spans[1:]:
                    if s["bbox"][0] - cur[-1]["bbox"][2] > 40:
                        groups.append(cur)
                        cur = [s]
                    else:
                        cur.append(s)
                groups.append(cur)
                for g in groups:
                    text = clean("".join(decode_span(s, encs) for s in g))
                    if not text:
                        continue
                    main = max(g, key=lambda s: len(s["text"].strip()))
                    size = round(main["size"])
                    if size <= 9 and re.match(r"^(\d+|Chapter [A-Z][\w-]*( [\w-]+)?|Competence Assessment Tools.*)$", text):
                        continue  # running header/footer
                    if main["font"].startswith("Helvetica") and size <= 6:
                        continue
                    lines.append({
                        "page": pno, "size": size, "font": main["font"],
                        "x": g[0]["bbox"][0], "y": g[0]["bbox"][1], "text": text,
                        "pw": pw,
                    })
    lines.sort(key=lambda l: (l["page"], round(l["y"] / 3), l["x"]))
    # per-page base x of body text
    base = {}
    for ln in lines:
        if ln["size"] == 13 and "Amerigo" in ln["font"]:
            base[ln["page"]] = min(base.get(ln["page"], 1e9), ln["x"])
    for ln in lines:
        ln["rel"] = ln["x"] - base.get(ln["page"], ln["x"])
    return lines


def is_h1(ln):
    return ln["size"] == 19 and "Humanist" in ln["font"] and "Bold" not in ln["font"]


def is_h2(ln):
    return ln["size"] == 15 and ("Humanist" in ln["font"] or "Bold" in ln["font"])


def is_h3(ln):
    return (ln["size"] == 14 and "Italic" in ln["font"]) or ("BoldItalic" in ln["font"] and ln["size"] == 13)


def is_title(ln):
    return ln["size"] == 30 and "Humanist" in ln["font"] and "Roman" in ln["font"]


def is_body(ln):
    return ln["size"] == 13 and "Amerigo" in ln["font"] and "Bold" not in ln["font"]


def join_text(a, b):
    if not a:
        return b
    if a.endswith("-") and b[:1].islower():
        return a[:-1] + b
    if a.endswith("−") or a.endswith("/"):
        return a + b
    return a + " " + b


# ---------------------------------------------------------------- segmentation

def segment(lines, ch):
    """Split into title, objectives, guide, checklist, test, key line lists."""
    seg = {"title": [], "objectives": [], "guide": [], "checklist": [], "test": [], "key": []}
    mode = "pre"
    title_seen = False
    chap_pages = [l["page"] for l in lines if re.match(r"^Chapter \d+$", l["text"]) and l["size"] >= 18]
    chap_page = chap_pages[0] if chap_pages else 0
    for i, ln in enumerate(lines):
        t = ln["text"]
        if ln["page"] < chap_page:
            continue
        if is_title(ln):
            if not title_seen or (mode == "pre"):
                seg["title"].append(t)
                title_seen = True
                mode = "pre"
                continue
            # repeated title marks the test or answer-key page
            if mode not in ("key",):
                mode = "after_title"
            continue
        if ln["size"] >= 18 and t.upper().startswith("KNOWLEDGE AND SKILLS"):
            mode = "checklist"
            continue
        if ln["size"] >= 18 and t.strip() in ("YES", "NO"):
            continue
        if t.startswith("SECTION") and ln["size"] >= 12 and ln["size"] != 13:
            continue
        if re.match(r"^Chapter \d+$", t) and ln["size"] >= 18:
            continue
        if is_h1(ln) and t.lower() == "answer key":
            mode = "key"
            continue
        if is_h1(ln) and t.lower() == "learning objectives":
            mode = "objectives"
            continue
        if mode == "objectives" and is_h1(ln):
            mode = "guide"
        if mode == "pre" and title_seen:
            if ch in TEST_ONLY:
                mode = "test"
            else:
                mode = "guide"
        if mode == "after_title":
            mode = "test"
        if mode in ("guide",) and is_h1(ln) and END_HEADINGS.match(t):
            mode = "refs"
            continue
        if mode == "key" and is_h1(ln) and END_HEADINGS.match(t):
            mode = "refs"
            continue
        if mode == "checklist":
            if t.startswith("Competence certified by") or t.startswith("Competence certiﬁ ed by"):
                mode = "post_checklist"
                continue
            if t.startswith("Name:") or t.startswith("Date:") or "Humanist" in ln["font"] and ln["size"] == 13:
                continue
        if mode == "post_checklist":
            continue
        if mode in seg and mode != "title":
            seg[mode].append(ln)
    return seg


# ---------------------------------------------------------------- objectives

def parse_objectives(lines):
    objs = []
    for ln in lines:
        if not is_body(ln):
            continue
        m = re.match(r"^(\d+)\.\s*(.*)$", ln["text"])
        if m:
            objs.append(m.group(2))
        elif objs:
            objs[-1] = join_text(objs[-1], ln["text"])
    return objs


# ---------------------------------------------------------------- study guide

def parse_guide(lines):
    """Return list of sections: {heading, sub, blocks:[{type, text}]}"""
    sections = []
    cur = None
    pending_h1 = None

    def new_section(h1, h2=None):
        nonlocal cur
        cur = {"heading": h1, "sub": h2, "blocks": []}
        sections.append(cur)

    last_kind = None
    for ln in lines:
        t = ln["text"]
        if is_h1(ln):
            if cur is not None and cur["heading"] == t:
                continue
            pending_h1 = t
            new_section(t)
            last_kind = "heading"
            continue
        if is_h2(ln):
            h1 = cur["heading"] if cur else (pending_h1 or "Overview")
            if cur and not cur["blocks"] and cur["sub"] is None:
                cur["sub"] = t
            else:
                new_section(h1, t)
            last_kind = "heading"
            continue
        if cur is None:
            new_section("Overview")
        if is_h3(ln):
            cur["blocks"].append({"type": "h3", "text": t})
            last_kind = "h3"
            continue
        if not is_body(ln):
            continue  # tables, figures, captions in small fonts
        rel = ln["rel"]
        blocks = cur["blocks"]
        if re.match(r"^[•▪●•]\s*", t):
            blocks.append({"type": "bullet", "text": re.sub(r"^[•▪●•]\s*", "", t), "rel": rel})
        elif re.match(r"^\d+\.\s+\S", t) and rel > 5:
            blocks.append({"type": "num", "text": re.sub(r"^\d+\.\s+", "", t), "rel": rel})
        elif not blocks or last_kind in ("heading", "h3"):
            blocks.append({"type": "para", "text": t, "rel": rel})
        elif blocks[-1]["type"] in ("bullet", "num"):
            if rel > blocks[-1]["rel"] + 4:
                blocks[-1]["text"] = join_text(blocks[-1]["text"], t)
            else:
                blocks.append({"type": "para", "text": t, "rel": rel})
        elif blocks[-1]["type"] == "h3":
            blocks.append({"type": "para", "text": t, "rel": rel})
        elif 10 <= rel <= 26:
            blocks.append({"type": "para", "text": t, "rel": rel})
        else:
            blocks[-1]["text"] = join_text(blocks[-1]["text"], t)
        last_kind = "body"
    for s in sections:
        for b in s["blocks"]:
            b.pop("rel", None)
            b["text"] = re.sub(r"(\w)(\d)$", r"\1", b["text"]) if b["type"] != "para" else b["text"]
    return [s for s in sections if s["blocks"]]


def first_sentences(text, n=1, limit=260):
    parts = re.split(r"(?<=[a-z0-9\)%])\.\s+(?=[A-Z(])", text)
    out = ". ".join(parts[:n]).strip()
    if len(parts) > 1 and out and not out.endswith((".", ":", "?")):
        out += "."
    if len(out) > limit:
        cut = out[:limit].rsplit(" ", 1)[0]
        out = cut + "…"
    return out


def join_notes(notes):
    out = ""
    for n in notes:
        if not out:
            out = n
        elif n.startswith("\u2022") and out.split("\n")[-1].startswith("\u2022"):
            out += "\n" + n
        else:
            out += "\n\n" + n
    return out


def build_slides(title, objectives, sections, max_items=6):
    slides = [{"kind": "title", "title": title, "bullets": [], "notes": ""}]
    if objectives:
        for i in range(0, len(objectives), max_items):
            slides.append({
                "kind": "objectives",
                "title": "Learning Objectives" + (" (cont.)" if i else ""),
                "bullets": objectives[i:i + max_items],
                "notes": "",
            })
    for s in sections:
        items, notes = [], []
        for b in s["blocks"]:
            if b["type"] == "h3":
                items.append({"text": b["text"], "level": 0, "h": True})
                notes.append(b["text"].upper())
            elif b["type"] in ("bullet", "num"):
                items.append({"text": b["text"], "level": 1})
                notes.append("• " + b["text"])
            else:
                txt = first_sentences(b["text"])
                if not txt.endswith((".", ":", "?", "\u2026", ")")):
                    txt += ":"
                items.append({"text": txt, "level": 0})
                notes.append(b["text"])
        heading = s["heading"] + (" — " + s["sub"] if s["sub"] else "")
        # chunk items onto slides, keeping notes for the chunk
        chunk, chunk_notes, idx = [], [], 0
        for it, nt in zip(items, notes):
            weight = 2 if len(it["text"]) > 180 else 1
            if chunk and (sum(2 if len(c["text"]) > 180 else 1 for c in chunk) + weight > max_items):
                slides.append({"kind": "content", "title": heading + (" (cont.)" if idx else ""),
                               "items": chunk, "notes": join_notes(chunk_notes)})
                idx += 1
                chunk, chunk_notes = [], []
            chunk.append(it)
            chunk_notes.append(nt)
        if chunk:
            slides.append({"kind": "content", "title": heading + (" (cont.)" if idx else ""),
                           "items": chunk, "notes": join_notes(chunk_notes)})
    return slides


def add_checklist_slides(slides, checklist, max_items=5):
    for i in range(0, len(checklist), max_items):
        slides.append({
            "kind": "checklist",
            "title": "Competencies You Must Demonstrate" + (" (cont.)" if i else ""),
            "items": [{"text": c, "level": 0} for c in checklist[i:i + max_items]],
            "notes": "These are the knowledge and skills items your supervisor will certify on the competence checklist.",
        })
    return slides


# ---------------------------------------------------------------- checklist

def parse_checklist(lines):
    items = []
    prev_y, prev_page = None, None
    for ln in lines:
        if not is_body(ln):
            continue
        t = ln["text"]
        new = (prev_y is None or ln["page"] != prev_page or ln["y"] - prev_y > 22)
        if t.startswith("Demonstrates") or t.startswith("Provides") or t.startswith("Uses") or t.startswith("Complies"):
            new = new or True if not items or items[-1].endswith(".") else new
        if new or not items:
            items.append(t)
        else:
            items[-1] = join_text(items[-1], t)
        prev_y, prev_page = ln["y"], ln["page"]
    return [re.sub(r"\s+", " ", i).strip() for i in items if len(i) > 8]


# ---------------------------------------------------------------- test

RANGE_RE = re.compile(r"questions?\s+(\d+)\s*(?:through|to|and|–|-)\s*(\d+)", re.I)


def parse_test(lines):
    questions, contexts = [], []
    cur = None          # current target dict for continuation
    cur_kind = None     # 'q', 'opt', 'ctx'
    section_label = None
    ctx_block = None
    q_rel, opt_rel = 0, 30

    def start_q(number, stem, rel):
        nonlocal cur, cur_kind, q_rel
        q = {"number": number, "stem": stem, "options": [], "section": section_label, "context": None}
        if ctx_block is not None:
            ctx_block["applies"].append(q)
        questions.append(q)
        cur, cur_kind, q_rel = q, "q", rel

    for ln in lines:
        t = ln["text"]
        if is_h1(ln):
            section_label = t
            cur_kind = None
            continue
        if t.startswith("Name:") or t.startswith("Date:"):
            continue
        if not (ln["size"] in (12, 13, 14) or is_body(ln)):
            continue
        rel = ln["rel"]
        t = re.sub(r"^_+\s*", "", t)
        mq = re.match(r"^(\d{1,2})\.\s*(.*)$", t)
        mo = re.match(r"^([a-f])[\.\)]\s+(.*)$", t)
        expected = questions[-1]["number"] + 1 if questions else 1
        if mq and (int(mq.group(1)) in (expected, expected + 1) or not questions):
            start_q(int(mq.group(1)), mq.group(2), rel)
            continue
        if mo and cur_kind in ("q", "opt"):
            q = questions[-1]
            q["options"].append({"key": mo.group(1), "text": mo.group(2)})
            cur, cur_kind, opt_rel = q["options"][-1], "opt", rel
            continue
        if cur_kind == "opt":
            if rel >= opt_rel + 3:
                cur["text"] = join_text(cur["text"], t)
                continue
            if q_rel + 5 < rel < opt_rel - 5 and len(questions[-1]["options"]) >= 2:
                start_q(expected, t, q_rel)   # question number missing in source
                continue
        elif cur_kind == "q":
            if rel > q_rel + 5:
                sep = "\n" if (rel > q_rel + 35) else " "
                cur["stem"] = cur["stem"] + "\n" + t if sep == "\n" else join_text(cur["stem"], t)
                continue
        elif cur_kind == "ctx":
            if rel >= 8 or re.match(r"^[A-Z]", t):
                cur["text"] = cur["text"] + "\n" + t
            else:
                cur["text"] = join_text(cur["text"], t)
            continue
        ctx_block = {"text": t, "applies": []}
        contexts.append(ctx_block)
        cur, cur_kind = ctx_block, "ctx"
    # attach contexts
    for c in contexts:
        m = RANGE_RE.search(c["text"])
        text = c["text"].strip()
        if m:
            lo, hi = int(m.group(1)), int(m.group(2))
            targets = [q for q in questions if lo <= q["number"] <= hi]
        else:
            targets = c["applies"][:1]
        for q in targets:
            q["context"] = (q["context"] + "\n\n" if q["context"] else "") + text
    return questions


def parse_ranges(s):
    nums = set()
    for a, b in re.findall(r"(\d+)\s*[–\-]\s*(\d+)", s):
        nums.update(range(int(a), int(b) + 1))
    s2 = re.sub(r"(\d+)\s*[–\-]\s*(\d+)", "", s)
    nums.update(int(n) for n in re.findall(r"\d+", s2))
    return nums


def parse_key(lines):
    answers = {}
    facility = set()
    active = []  # (x, number)
    for ln in lines:
        t = ln["text"]
        if re.search(r"facility[- ]specific", t, re.I) and re.match(r"^(Questions?|Answers? to questions?)", t, re.I):
            facility |= parse_ranges(t.split(":")[0] if ":" in t else t.split("are")[0])
            continue
        m = re.match(r"^(\d{1,2})\.\s*(.*)$", t)
        if m and int(m.group(1)) not in answers:
            n = int(m.group(1))
            answers[n] = m.group(2)
            active.append((ln["x"], n, ln["page"]))
            continue
        # continuation: nearest answer on same page whose x is left of this line
        cands = [a for a in active if a[0] <= ln["x"] + 2 and ln["x"] - a[0] < 150]
        if not cands:
            cands = active[-1:]
        if cands:
            best = cands[-1]
            n = best[1]
            sep = "\n" if t.startswith("•") else " "
            answers[n] = answers[n] + sep + t if sep == "\n" else join_text(answers[n], t)
    for n, a in list(answers.items()):
        if re.search(r"facility[- ]specific", a, re.I):
            facility.add(n)
    return answers, facility


NUM_RE = re.compile(r"^([\d,]*\.?\d+)\s*([A-Za-z\u00b5%][A-Za-z\u00b5%/]*(?: per [a-z]+)?)\.?$")


# Typographical errors in the source, corrected so the keyed answer reads correctly.
ERRATA = {
    (18, 2, "d"): ("a and b", "Option d is printed as \u201ca and d\u201d in the source; it is read here as \u201ca and b\u201d to match the answer key."),
}
SUPP_FILE = os.path.join(ROOT, "content", "supplementary_questions.json")


def supplementary_for(chap):
    if not os.path.exists(SUPP_FILE):
        return []
    with open(SUPP_FILE, encoding="utf-8") as fh:
        data = json.load(fh)["chapters"].get(str(chap), [])
    out = []
    for i, q in enumerate(data, 1):
        keys = "abcdef"
        assert q["answer"] in keys[:len(q["options"])], (chap, q["stem"])
        correct = q["options"][keys.index(q["answer"])]
        texts = list(q["options"])
        # deterministic shuffle so the correct answer is not always in the same position
        random.Random(f"ashp-{chap}-{i}").shuffle(texts)
        opts = [{"key": keys[j], "text": t} for j, t in enumerate(texts)]
        q = dict(q, answer=keys[texts.index(correct)])
        out.append({
            "id": f"ch{chap:02d}-s{i:02d}", "number": 100 + i, "section": "Supplementary review",
            "context": None, "stem": q["stem"], "type": "mcq", "options": opts, "answer": q["answer"],
            "explanation": "Source: " + q["basis"], "supplementary": True,
        })
    return out


def build_questions(qs, answers, facility, chap):
    out = []
    for q in qs:
        n = q["number"]
        if n in facility or n not in answers:
            continue
        a = answers[n].strip()
        if not q["options"] and q["context"]:
            ctx_opts = re.findall(r"^([a-f])\.\s+(.+)$", q["context"], re.M)
            if len(ctx_opts) >= 2:
                q["options"] = [{"key": k, "text": v.strip()} for k, v in ctx_opts]
        keys = [o["key"] for o in q["options"]]
        item = {
            "id": f"ch{chap:02d}-q{n:02d}",
            "number": n,
            "section": q["section"],
            "context": q["context"],
            "stem": q["stem"].strip(),
        }
        m = re.match(r"^([a-f])(?:\.\s*(.*)|\s*$)", a, re.S)
        multipart = bool(re.match(r"^a[\.\)]", a) and re.search(r"(^|\s)b[\.\)]\s", a[2:]))
        if keys and m and m.group(1) in keys and len(keys) >= 2 and not multipart:
            note = None
            for o in q["options"]:
                fix = ERRATA.get((chap, n, o["key"]))
                if fix:
                    o["text"], note = fix
            item.update(type="mcq", options=q["options"], answer=m.group(1),
                        explanation=(m.group(2) or "").strip() or note)
        elif re.match(r"^(true|false)\b", a, re.I):
            tf = a.split()[0].rstrip(".").lower()
            item.update(type="tf", options=[{"key": "true", "text": "True"}, {"key": "false", "text": "False"}],
                        answer=tf, explanation=a[len(tf):].strip(" .") or None)
        elif NUM_RE.match(a) and not q["options"]:
            mm = NUM_RE.match(a)
            item.update(type="numeric", options=None, answer=a.rstrip("."),
                        value=float(mm.group(1).replace(",", "")), unit=mm.group(2), explanation=None)
        else:
            item.update(type="short", options=q["options"] or None, answer=a, explanation=None)
        out.append(item)
    return out


# ---------------------------------------------------------------- main

def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def chapter_files():
    files = {}
    for f in sorted(glob.glob(os.path.join(ROOT, "48008_ch*_p*.pdf"))):
        m = re.search(r"_ch(\d+)_p\d", os.path.basename(f))
        if not m:
            continue
        files.setdefault(int(m.group(1)), []).append(f)
    return files


def main():
    modules = []
    report = []
    for ch, files in sorted(chapter_files().items()):
        if ch in SKIP_CHAPTERS:
            continue
        lines = []
        for f in files:
            lines.extend(read_lines(f))
        if ch == 26:
            # Partial chapter in the repo: test pages 318-319 plus answer key page.
            test_lines = read_lines([f for f in files if "p318-319" in f][0])
            key_lines = read_lines([f for f in files if "p305-322" in f][0])
            seg = {"title": ["Oncology Patients"], "objectives": [], "guide": [], "checklist": [],
                   "test": [l for l in test_lines if l["size"] >= 12], "key": []}
            after = False
            for l in key_lines:
                if l["text"].lower() == "answer key":
                    after = True
                    continue
                if after:
                    seg["key"].append(l)
            # test pages have no base reference for the question indent; fix rel
            for l in seg["test"]:
                l["rel"] = 0 if re.match(r"^\d+\.", l["text"]) else 20
        else:
            seg = segment(lines, ch)
        title = re.sub(r"\s+", " ", " ".join(seg["title"])).strip()
        title = title.replace("lnitial", "Initial")
        objectives = parse_objectives(seg["objectives"])
        guide = [] if ch in TEST_ONLY else parse_guide(seg["guide"])
        checklist = parse_checklist(seg["checklist"])
        questions = []
        if ch not in READING_ONLY:
            qs = parse_test(seg["test"])
            answers, facility = parse_key(seg["key"])
            questions = build_questions(qs, answers, facility, ch)
            report.append(f"ch{ch:02d} {title[:40]:40s} q_parsed={len(qs):3d} answers={len(answers):3d} "
                          f"facility={len(facility):2d} kept={len(questions):3d} "
                          f"mcq={sum(q['type']=='mcq' for q in questions):3d} tf={sum(q['type']=='tf' for q in questions):2d} "
                          f"short={sum(q['type']=='short' for q in questions):2d} slides_sections={len(guide)} chk={len(checklist)}")
        else:
            report.append(f"ch{ch:02d} {title[:40]:40s} reading-only sections={len(guide)}")
        supp = supplementary_for(ch)
        questions += supp
        if supp:
            report[-1] += f" +supp={len(supp)}"
        slides = add_checklist_slides(build_slides(title, objectives, guide), checklist)
        modules.append({
            "id": f"ch{ch:02d}-{slugify(title)}"[:60],
            "chapter": ch,
            "title": title,
            "section": section_for(ch),
            "objectives": objectives,
            "slides": slides,
            "checklist": checklist,
            "questions": questions,
            "source": [os.path.basename(f) for f in files],
        })
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump({"book": "Competence Assessment Tools for Health-System Pharmacies (ASHP)",
                   "modules": modules}, fh, ensure_ascii=False, indent=1)
    print("\n".join(report))
    print(f"wrote {OUT}: {len(modules)} modules")


if __name__ == "__main__":
    sys.exit(main())
