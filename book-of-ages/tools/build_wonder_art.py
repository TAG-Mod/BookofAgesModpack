"""Embed Civ VII wonder icons into the Book of Ages Reader.

Usage: python3 build_wonder_art.py <icon folder> <reader.html>

Each icon is cropped to its frame (the transparent margin trimmed), shrunk to
SIZE px, saved as WebP and inlined as a data URL in the WONDER_ART table between
the /* WONDER_ART:BEGIN */ and /* WONDER_ART:END */ markers. Keys are folded
wonder names, taken from the file name: "Angkor_Wat_29.webp" -> "angkor wat".
"""
import base64, io, json, re, sys, unicodedata
from pathlib import Path
from PIL import Image

SIZE = 80


def fold(name: str) -> str:
    n = unicodedata.normalize("NFD", name)
    n = "".join(c for c in n if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", n).strip()


# File names Fandom's downloads garbled (accents and apostrophes), by their
# folded form, to the wonder's real name.
RENAME = {
    "ha27a maui": "Ha'amonga 'a Maui",
    "th3f": "Thành Huế",
    "world28civ7 29": "World's Fair",
}


def key_of(path: Path) -> str:
    stem = path.stem
    stem = re.sub(r"(_|\s)*\(civ ?7\)$", "", stem, flags=re.I)   # "Buseoksa_(Civ7)"
    stem = re.sub(r"_\d+$", "", stem)                              # "Angkor_Wat_29"
    key = fold(stem.replace("_", " "))
    return fold(RENAME.get(key, key))


def main(folder: str, reader: str) -> None:
    art = {}
    for f in sorted(Path(folder).iterdir()):
        if f.suffix.lower() not in {".webp", ".png", ".jpg", ".jpeg"}:
            continue
        im = Image.open(f).convert("RGBA")
        box = im.split()[3].getbbox()
        if box:
            im = im.crop(box)
        im = im.resize((SIZE, SIZE), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=82, method=6)
        art[key_of(f)] = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()
    table = "const WONDER_ART = " + json.dumps(dict(sorted(art.items())), separators=(",", ":")) + ";"
    page = Path(reader).read_text(encoding="utf-8")
    begin, end = "/* WONDER_ART:BEGIN */", "/* WONDER_ART:END */"
    i, j = page.index(begin), page.index(end)
    page = page[: i + len(begin)] + "\n" + table + "\n" + page[j:]
    Path(reader).write_text(page, encoding="utf-8")
    kb = sum(len(v) for v in art.values()) / 1024
    print(f"{len(art)} icons, {kb:.0f} KB embedded: {', '.join(sorted(art))}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
