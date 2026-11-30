"""Strip near-white background from FOODGOU logo and regenerate brand/PWA assets."""
from __future__ import annotations

import os
from collections import deque
from PIL import Image

SRC = r"C:\Users\novot\.cursor\projects\c-Users-novot-Desktop-cheapeats\assets\Logo_FOODGOU_Brno_se_zelen_mi_akcenty-642846d3-e6e8-45dd-8e37-5f8c9584171b.jpg"
OUT = r"C:\Users\novot\Desktop\cheapeats\public"


def is_background(r: int, g: int, b: int) -> bool:
    # Near-white / light gray paper — keep black ink and lime green.
    if r >= 232 and g >= 232 and b >= 232:
        return True
    if min(r, g, b) >= 210 and max(r, g, b) - min(r, g, b) <= 12:
        return True
    return False


def strip_white(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    pixels = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, _a = pixels[x, y]
            if is_background(r, g, b):
                pixels[x, y] = (255, 255, 255, 0)
            elif r >= 200 and g >= 200 and b >= 200 and abs(r - g) < 15 and abs(g - b) < 15:
                # Soft anti-aliased edge against white
                brightness = (r + g + b) / 3
                alpha = int(max(0, min(255, (255 - brightness) * 5.5)))
                # Darken slightly so cream page doesn't look chalky
                factor = alpha / 255
                pixels[x, y] = (
                    int(r * factor),
                    int(g * factor),
                    int(b * factor),
                    alpha,
                )
    return flood_clear_edges(im)


def flood_clear_edges(im: Image.Image) -> Image.Image:
    """Clear remaining background connected to the canvas edge."""
    pixels = im.load()
    w, h = im.size
    seen = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()

    def maybe(x: int, y: int) -> None:
        if x < 0 or y < 0 or x >= w or y >= h or seen[y][x]:
            return
        r, g, b, a = pixels[x, y]
        if a == 0:
            seen[y][x] = True
            q.append((x, y))
            return
        if is_background(r, g, b) or (r >= 200 and g >= 200 and b >= 200 and max(r, g, b) - min(r, g, b) <= 18):
            seen[y][x] = True
            pixels[x, y] = (255, 255, 255, 0)
            q.append((x, y))

    for x in range(w):
        maybe(x, 0)
        maybe(x, h - 1)
    for y in range(h):
        maybe(0, y)
        maybe(w - 1, y)

    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            maybe(nx, ny)
    return im


def fit_on_square(src: Image.Image, size: int, pad_ratio: float = 0.08) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    max_w = int(size * (1 - 2 * pad_ratio))
    max_h = int(size * (1 - 2 * pad_ratio))
    scale = min(max_w / src.size[0], max_h / src.size[1])
    nw = max(1, round(src.size[0] * scale))
    nh = max(1, round(src.size[1] * scale))
    resized = src.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2), resized)
    return canvas


def main() -> None:
    im = strip_white(Image.open(SRC))
    bbox = im.getbbox()
    trimmed = im.crop(bbox)
    print("trimmed", trimmed.size)

    tw = 629
    ratio = tw / trimmed.size[0]
    th = max(1, round(trimmed.size[1] * ratio))
    brand = trimmed.resize((tw, th), Image.Resampling.LANCZOS)
    print("brand", brand.size)

    brand_dir = os.path.join(OUT, "brand")
    os.makedirs(brand_dir, exist_ok=True)
    brand_png = os.path.join(brand_dir, "foodgo-logo.png")
    brand_webp = os.path.join(brand_dir, "foodgo-logo.webp")
    brand.save(brand_png, "PNG", optimize=True)
    brand.save(brand_webp, "WEBP", quality=92, method=6)

    mark512 = fit_on_square(trimmed, 512, 0.06)
    mark512.save(os.path.join(OUT, "logo-mark.png"), "PNG", optimize=True)

    apple = fit_on_square(trimmed, 180, 0.08)
    apple_bg = Image.new("RGBA", (180, 180), (255, 255, 255, 255))
    apple_bg.paste(apple, (0, 0), apple)
    apple_bg.save(os.path.join(OUT, "apple-touch-icon.png"), "PNG", optimize=True)

    fav64 = fit_on_square(trimmed, 64, 0.06)
    fav64.save(os.path.join(OUT, "favicon.png"), "PNG", optimize=True)
    fav32 = fit_on_square(trimmed, 32, 0.06)
    fav32.save(os.path.join(OUT, "favicon-32.png"), "PNG", optimize=True)

    px = brand.load()
    whiteish = 0
    for y in range(0, brand.size[1], 2):
        for x in range(0, brand.size[0], 2):
            r, g, b, a = px[x, y]
            if a > 200 and r > 240 and g > 240 and b > 240:
                whiteish += 1
    print("whiteish opaque samples", whiteish)
    print("corner", px[0, 0], "center", px[brand.size[0] // 2, brand.size[1] // 2])


if __name__ == "__main__":
    main()
