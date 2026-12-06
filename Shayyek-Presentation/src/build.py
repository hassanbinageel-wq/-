# Builds the single-file presentation: fonts, logo, mark and QR are embedded, so it opens anywhere offline.
import base64, re, pathlib
here = pathlib.Path(__file__).parent
s = (here / "deck.html").read_text(encoding="utf-8")
b64 = lambda f: base64.b64encode((here / f).read_bytes()).decode()
svg = lambda f: re.sub(r"<\?xml[^>]*\?>", "", (here / f).read_text(encoding="utf-8")).strip()
qr = svg("qr.svg").replace('width="27mm" height="27mm" ', "")
for k, v in {"FONT_REG": b64("thmanyahsans-Regular.woff2"), "FONT_MED": b64("thmanyahsans-Medium.woff2"), "FONT_BOLD": b64("thmanyahsans-Bold.woff2"), "FONT_BLACK": b64("thmanyahsans-Black.woff2"), "LOGO": svg("logo-light.svg"), "MARK": svg("mark.svg").replace('id="g"', 'id="g2"').replace("url(#g)", "url(#g2)"), "QR": qr}.items():
    s = s.replace("{{" + k + "}}", v)
out = here.parent / "Shayyek-Presentation.html"
out.write_text(s, encoding="utf-8")
print(out, len(s) // 1024, "KB")
