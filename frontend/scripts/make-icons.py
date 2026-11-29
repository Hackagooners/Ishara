"""Draws the Ishara launcher icons and splash screens into the Android project.

    uv run --with pillow python frontend/scripts/make-icons.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

RES = Path(__file__).resolve().parent.parent / "android/app/src/main/res"
BLUE = (2, 132, 199, 255)  # Tailwind sky-600, same as the app's main button
WHITE = (255, 255, 255, 255)
S = 1024  # drawing size; everything is scaled down from here


def hand(size: int = S) -> Image.Image:
    """An open hand, white on transparent, filling the square."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    u = size / 100
    d.rounded_rectangle([32 * u, 46 * u, 80 * u, 92 * u], radius=14 * u, fill=WHITE)  # palm
    for x, top in ((33, 16), (45, 6), (57, 8), (69, 18)):  # index → little finger
        d.rounded_rectangle([x * u, top * u, (x + 10) * u, 60 * u], radius=5 * u, fill=WHITE)
    thumb = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(thumb).rounded_rectangle([30 * u, 40 * u, 41 * u, 84 * u], radius=5.5 * u, fill=WHITE)
    img.alpha_composite(thumb.rotate(38, center=(36 * u, 82 * u), resample=Image.BICUBIC))
    return img


def badge(size: int, round_: bool) -> Image.Image:
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if round_:
        d.ellipse([0, 0, S - 1, S - 1], fill=BLUE)
    else:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=S // 5, fill=BLUE)
    h = hand(int(S * 0.62))
    img.alpha_composite(h, ((S - h.width) // 2, (S - h.height) // 2))
    return img.resize((size, size), Image.LANCZOS)


def foreground(size: int) -> Image.Image:
    # Adaptive icons are 108 dp with a 66 dp safe zone in the middle.
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    h = hand(int(S * 0.5))
    img.alpha_composite(h, ((S - h.width) // 2, (S - h.height) // 2))
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    for dpi, scale in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
        folder = RES / f"mipmap-{dpi}"
        badge(int(48 * scale), round_=False).save(folder / "ic_launcher.png")
        badge(int(48 * scale), round_=True).save(folder / "ic_launcher_round.png")
        foreground(int(108 * scale)).save(folder / "ic_launcher_foreground.png")

    for splash in RES.glob("drawable*/splash.png"):
        w, h = Image.open(splash).size
        img = Image.new("RGBA", (w, h), WHITE)
        b = badge(int(min(w, h) * 0.3), round_=False)
        img.alpha_composite(b, ((w - b.width) // 2, (h - b.height) // 2))
        img.convert("RGB").save(splash)

    (RES / "values/ic_launcher_background.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
        '    <color name="ic_launcher_background">#0284C7</color>\n</resources>\n'
    )
    badge(192, round_=False).save(Path(__file__).resolve().parent.parent / "public/favicon.png")
    print("icons and splash screens written to", RES)


if __name__ == "__main__":
    main()
