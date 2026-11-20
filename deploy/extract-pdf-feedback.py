from pathlib import Path

pdf_path = Path(r"d:\GarageOne\docs\Untitled document (1).pdf")
print("exists", pdf_path.exists(), "size", pdf_path.stat().st_size)

text = None
errors = []

try:
    from pypdf import PdfReader
    reader = PdfReader(str(pdf_path))
    parts = []
    for i, page in enumerate(reader.pages):
        parts.append(f"\n===== PAGE {i+1} =====\n")
        parts.append(page.extract_text() or "")
    text = "".join(parts)
    print("engine=pypdf pages=", len(reader.pages))
except Exception as e:
    errors.append(f"pypdf: {e}")

if text is None:
    try:
        import fitz
        doc = fitz.open(str(pdf_path))
        parts = []
        for i, page in enumerate(doc):
            parts.append(f"\n===== PAGE {i+1} =====\n")
            parts.append(page.get_text() or "")
        text = "".join(parts)
        print("engine=fitz pages=", len(doc))
    except Exception as e:
        errors.append(f"fitz: {e}")

if text is None:
    try:
        import PyPDF2
        reader = PyPDF2.PdfReader(str(pdf_path))
        parts = []
        for i, page in enumerate(reader.pages):
            parts.append(f"\n===== PAGE {i+1} =====\n")
            parts.append(page.extract_text() or "")
        text = "".join(parts)
        print("engine=PyPDF2 pages=", len(reader.pages))
    except Exception as e:
        errors.append(f"PyPDF2: {e}")

if text is None:
    print("FAILED")
    for err in errors:
        print(err)
else:
    out = Path(r"d:\GarageOne\docs\_extracted_client_feedback.txt")
    out.write_text(text, encoding="utf-8")
    print("wrote", out)
    print(text[:20000])
