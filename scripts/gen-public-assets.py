#!/usr/bin/env python3
"""Generate the favicon set + WhatsApp/OG share card for KeepSake.

Inputs : /home/z/my-project/upload/gemini-svg.svg  (the 64x64 keepsake logo)
Outputs: wrapped-vault/public/{favicon.svg, favicon.ico, favicon-16.png,
         favicon-32.png, apple-touch-icon.png, icon-192.png, icon-512.png,
         og-image.png, site.webmanifest}

Run:    python3 scripts/gen-public-assets.py
"""

import json
import pathlib

import cairosvg
from PIL import Image, ImageDraw, ImageFilter, ImageFont

UPLOAD = pathlib.Path("/home/z/my-project/upload/gemini-svg.svg")
PUBLIC = pathlib.Path("/home/z/my-project/wrapped-vault/public")

BRAND_BG_TOP = (11, 16, 32)      # #0b1020 aurora bg
BRAND_BG_BOTTOM = (27, 42, 74)   # #1b2a4a
BRAND_ACCENT = (124, 196, 255)   # #7cc4ff
BRAND_INK = (238, 244, 255)      # #eef4ff
BRAND_MUTED = (157, 176, 214)    # #9db0d6

FONT_PATHS = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def rasterize(size: int) -> Image.Image:
    """Render the SVG logo at `size` px with a transparent background."""
    png = cairosvg.svg2png(bytestring=UPLOAD.read_bytes(), output_width=size, output_height=size)
    import io

    return Image.open(io.BytesIO(png)).convert("RGBA")


def save_png(img: Image.Image, name: str) -> None:
    img.save(PUBLIC / name, "PNG", optimize=True)
    print(f"  {name:24s} {img.size[0]}x{img.size[1]}")


def build_favicons() -> None:
    print("favicon set:")
    # SVG icon itself (modern browsers pick this first)
    (PUBLIC / "favicon.svg").write_bytes(UPLOAD.read_bytes())
    print("  favicon.svg              64x64 (vector, from upload)")

    for s in (16, 32, 180, 192, 512):
        save_png(rasterize(s), {16: "favicon-16.png", 32: "favicon-32.png", 180: "apple-touch-icon.png", 192: "icon-192.png", 512: "icon-512.png"}[s])

    # classic multi-size .ico for legacy browsers / bookmarks
    ico_frames = [rasterize(s).resize((s, s), Image.LANCZOS) for s in (16, 32, 48)]
    ico_frames[0].save(PUBLIC / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico_frames[1:])
    print("  favicon.ico              16+32+48 multi-size")


def heatmap_motif(draw: ImageDraw.ImageDraw, x: int, y: int, cols: int, rows: int, cell: int, gap: int, seed: int = 5) -> None:
    """A faint GitHub-style contribution grid — the app's signature."""
    import math

    levels = [(20, 30, 53), (27, 44, 77), (39, 74, 120), (55, 112, 168), (79, 154, 217), (142, 202, 255)]
    for c in range(cols):
        for r in range(rows):
            v = (math.sin(seed * 9.2 + c * 1.7 + r * 3.1) + 1) / 2
            lvl = levels[min(int(v * 6), 5)] if (c * rows + r) % 11 != 3 else levels[0]
            draw.rounded_rectangle(
                [x + c * (cell + gap), y + r * (cell + gap), x + c * (cell + gap) + cell, y + r * (cell + gap) + cell],
                radius=2,
                fill=lvl + (66,),  # translucent
            )


def build_og_image() -> None:
    """1200x630 WhatsApp / Twitter / iMessage share card."""
    print("share card:")
    W, H = 1200, 630
    img = Image.new("RGBA", (W, H), BRAND_BG_TOP)

    # vertical gradient like the aurora theme
    grad = Image.new("L", (1, H))
    for y in range(H):
        grad.putpixel((0, y), int(255 * y / H))
    grad = grad.resize((W, H))
    bottom = Image.new("RGBA", (W, H), BRAND_BG_BOTTOM + (255,))
    img = Image.composite(bottom, img, grad)

    # faint contribution grid along the bottom edge — the signature
    motif = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    heatmap_motif(ImageDraw.Draw(motif), x=90, y=396, cols=53, rows=7, cell=15, gap=4)
    motif = motif.filter(ImageFilter.GaussianBlur(0.6))
    img.alpha_composite(motif)

    d = ImageDraw.Draw(img)

    # logo, floating above the wordmark
    logo = rasterize(132)
    # soft accent glow behind the logo
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gg)
    gd.ellipse([600 - 110, 74 - 110, 600 + 110, 74 + 110], fill=BRAND_ACCENT + (40,))
    glow = gg.filter(ImageFilter.GaussianBlur(48))
    img.alpha_composite(glow)
    img.alpha_composite(logo, (int(600 - logo.width / 2), int(74 - logo.height / 2)))

    bold = ImageFont.truetype(FONT_PATHS[1], 92)
    regular = ImageFont.truetype(FONT_PATHS[0], 34)
    mono_ish = ImageFont.truetype(FONT_PATHS[0], 26)

    def center(text: str, y: int, font, fill, tracking: int = 0):
        if tracking:
            widths = [font.getlength(ch) + tracking for ch in text]
            total = int(sum(widths) - tracking)
            x = (W - total) // 2
            for ch, wch in zip(text, widths):
                d.text((x, y), ch, font=font, fill=fill)
                x += wch
        else:
            w = int(font.getlength(text))
            d.text(((W - w) // 2, y), text, font=font, fill=fill)

    center("KeepSake", 258, bold, BRAND_INK)
    center("A year of messages, wrapped.", 382, regular, BRAND_MUTED)
    # spaced-out eyebrow, like the app's act labels
    center("MADE FROM YOUR WHATSAPP YEAR  ·  HAPPY NEW YEAR 2026", 460, mono_ish, BRAND_ACCENT, tracking=6)

    save_png(img.convert("RGB"), "og-image.png")


def build_manifest() -> None:
    print("manifest:")
    manifest = {
        "name": "KeepSake",
        "short_name": "KeepSake",
        "description": "Turn a year of WhatsApp messages into a private, interactive gift your friend opens for the New Year.",
        "start_url": "/",
        "display": "standalone",
        "background_color": "#0b1020",
        "theme_color": "#2563eb",
        "icons": [
            {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
            {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
            {"src": "/favicon.svg", "sizes": "any", "type": "image/svg+xml"},
        ],
    }
    (PUBLIC / "site.webmanifest").write_text(json.dumps(manifest, indent=2) + "\n")
    print("  site.webmanifest         icons 192/512/svg")


if __name__ == "__main__":
    PUBLIC.mkdir(parents=True, exist_ok=True)
    build_favicons()
    build_og_image()
    build_manifest()
    print("done.")
