# Third-Party Licenses (Newsroom Ingest Pipeline)

All dependencies used by `agents/newsroom_crawlee.py`, `agents/ocr_notice.py`, and `agents/preeti_convert.py` are commercially permissive (MIT / Apache-2.0). No GPL or AGPL libraries are used.

| Package | Version / Pin | License | Purpose |
| --- | --- | --- | --- |
| `preeti-unicode-converter` | `0.1.1` | MIT | Preeti-to-Unicode Devanagari text conversion (`preeti_unicode.convert_text`) |
| `crawlee[beautifulsoup]` | `>=0.6.0` | Apache-2.0 | Polite HTTP + BeautifulSoup crawling with optional Playwright fallback |
| `pytesseract` | `>=0.3.13` | Apache-2.0 | Python wrapper for Tesseract OCR (`-l nep+eng`) |
| `pdf2image` | `>=1.17.0` | MIT | Converts scanned PDF pages to images via `poppler-utils` (`pdftoppm`) |
| `tesseract-ocr`, `tesseract-ocr-nep`, `tesseract-ocr-eng` | Ubuntu apt | Apache-2.0 | System OCR engine and Nepali + English traineddata |
| `poppler-utils` | Ubuntu apt | GPL-2.0+ (system CLI binary, invoked out-of-process by `pdf2image`, not linked) | PDF-to-PPM page rasterizer |
| `pdfplumber` | `0.11.11` | MIT | Digital-first PDF text, table, and hyperlink annotation extraction |
| `pdfminer.six` | `20260107` | MIT | Underlying PDF text/layout parser for `pdfplumber` |
| `pillow` | `13.0.0` | MIT-CMU | Image preprocessing and PDF rasterization support |
| `pypdfium2` | `5.15.2` | BSD-3-Clause / Apache-2.0 | PDF rendering backend bundled with `pdfplumber` |
