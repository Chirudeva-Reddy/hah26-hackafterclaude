import csv
import re
from io import BytesIO, StringIO
from pathlib import PurePath
from xml.etree import ElementTree
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

from pypdf import PdfReader

MAX_SIZE = 8 * 1024 * 1024
WORD_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
CATEGORIES = {
    "Responsibility": r"\b(owns?|assigned|responsib\w*|rotation)\b",
    "Tool / System": r"\b(tool|cluster|dashboard|repository|database|service|system)\b",
    "Procedure": r"\b(steps?|procedure|runbook|checklist|follow)\b",
    "Troubleshooting": r"\b(failure|incident|error|troubleshoot|timeout|outage|retry)\b",
    "Escalation": r"\b(escalat\w*|page|on-call|handoff)\b",
    "Decision": r"\b(if|unless|decid\w*|trade-off|threshold)\b",
    "Dependency": r"\b(depends|dependenc\w*|uses|requires|upstream|downstream)\b",
}


def extract(name, raw):
    ext = PurePath(name).suffix.lower()
    if ext == ".pdf":
        pdf = PdfReader(BytesIO(raw))
        if pdf.is_encrypted or len(pdf.pages) > 200:
            raise ValueError("Upload an unencrypted PDF with at most 200 pages.")
        parts = [(f"Page {i}", page.extract_text() or "") for i, page in enumerate(pdf.pages, 1)]
    elif ext == ".docx":
        with ZipFile(BytesIO(raw)) as archive:
            if sum(file.file_size for file in archive.infolist()) > 30 * 1024 * 1024:
                raise ValueError("The DOCX expands beyond the supported limit.")
            xml = archive.read("word/document.xml")
        if b"<!DOCTYPE" in xml.upper() or b"<!ENTITY" in xml.upper():
            raise ValueError("Unsupported XML declaration in the DOCX.")
        root = ElementTree.fromstring(xml)
        parts = [
            (f"Paragraph {i}", "".join(t.text or "" for t in paragraph.iter(f"{{{WORD_NS}}}t")))
            for i, paragraph in enumerate(root.iter(f"{{{WORD_NS}}}p"), 1)
        ]
    elif ext == ".csv":
        if raw.startswith(b"\xef\xbb\xbf"):
            raw = raw[3:]
        rows = csv.DictReader(StringIO(raw.decode("utf-8")))
        parts = [(f"Row {i}", " | ".join(f"{k}: {v}" for k, v in row.items() if k and v)) for i, row in enumerate(rows, 2)]
    elif ext == ".txt":
        parts = [(f"Line {i}", line) for i, line in enumerate(raw.decode("utf-8-sig").splitlines(), 1)]
    else:
        raise ValueError("Choose a PDF, TXT, DOCX or CSV file.")

    passages = []
    for location, value in parts:
        clean = " ".join(value.split())
        for start in range(0, len(clean), 850):
            if len(passages) == 600:
                return passages
            passages.append({"index": len(passages), "location": location, "text": clean[max(0, start - 100):start + 850]})
    if not passages:
        raise ValueError("The file contains no extractable text. Scanned PDFs require OCR first.")
    return passages


def categorized(passages):
    findings = []
    for passage in passages:
        matches = [name for name, pattern in CATEGORIES.items() if re.search(pattern, passage["text"], re.I)]
        findings.extend({"category": category, "index": passage["index"], "summary": passage["text"][:240]} for category in matches)
    return findings[:100]


def matches_term(text, terms):
    return any(re.search(r"(?<!\w)" + re.escape(term.casefold()) + r"(?!\w)", text.casefold()) for term in terms)


def reference(document, passage):
    return {
        "kind": "document", "id": document.id, "title": document.name,
        "location": passage["location"], "excerpt": passage["text"][:450],
    }


def export_docx(content):
    paragraphs = []
    for style, text in content:
        formatting = {"Title": '<w:b/><w:sz w:val="44"/>', "Heading1": '<w:b/><w:sz w:val="28"/>'}.get(style, "")
        for line in text.splitlines() or [""]:
            clean = re.sub(r"[\x00-\x08\x0b-\x1f\ufffe\uffff]", "", line)
            paragraphs.append(f'<w:p><w:r><w:rPr>{formatting}</w:rPr><w:t xml:space="preserve">{escape(clean)}</w:t></w:r></w:p>')
    body = "".join(paragraphs)
    buffer = BytesIO()
    with ZipFile(buffer, "w", ZIP_DEFLATED) as archive:
        archive.writestr("word/document.xml", f'<w:document xmlns:w="{WORD_NS}"><w:body>{body}</w:body></w:document>')
        archive.writestr("[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
        archive.writestr("_rels/.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
    return buffer.getvalue()
