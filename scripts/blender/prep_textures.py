"""Безшовні текстури з фото товару: букле, горіх, пледи.

Використання: py prep_textures.py <папка з фото> <папка для текстур>
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]


def load(name):
    return Image.open(f"{SRC}/{name}").convert("RGB")


def to_np(im):
    return np.asarray(im, dtype=np.float32) / 255.0


def to_img(a):
    return Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8))


def flatten_light(a, radius):
    """Прибирає градієнт освітлення: ділимо на сильно розмите й повертаємо середній тон."""
    im = to_img(a)
    blur = to_np(im.filter(ImageFilter.GaussianBlur(radius))) + 1e-3
    mean = a.reshape(-1, 3).mean(0)
    return a / blur * mean


def make_tileable(a, axes=(0, 1)):
    """Безшовність: змішуємо з копією, зсунутою на половину, по м'якій масці."""
    h, w = a.shape[:2]
    out = a
    if 1 in axes:
        rolled = np.roll(out, w // 2, axis=1)
        x = np.abs(np.linspace(-1, 1, w))
        m = np.clip((1 - x) * 1.6, 0, 1)[None, :, None]  # 1 у центрі, 0 на краях
        out = out * m + rolled * (1 - m)
    if 0 in axes:
        rolled = np.roll(out, h // 2, axis=0)
        y = np.abs(np.linspace(-1, 1, h))
        m = np.clip((1 - y) * 1.6, 0, 1)[:, None, None]
        out = out * m + rolled * (1 - m)
    return out


def luminance(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722


# --- Букле: бічна грань подушки крупним планом ---------------------------
detal = load("pufa-detal.webp")
patch = to_np(detal.crop((60, 440, 460, 840)))
patch = flatten_light(patch, 40)
patch = make_tileable(patch)
lum = luminance(patch)
# Деталь у сірому: середнє ≈ 0.82, щоб колір товару множився без пересвіту
detail = lum / lum.mean() * 0.82
detail = np.clip((detail - 0.82) * 0.8 + 0.82, 0, 1)
to_img(np.repeat(detail[..., None], 3, axis=2)).resize((1024, 1024), Image.LANCZOS).save(
    f"{OUT}/boucle_detail.png"
)
# Висота для рельєфу: петлі світліші за западини
height = (lum - lum.min()) / (lum.max() - lum.min())
to_img(np.repeat(height[..., None], 3, axis=2)).resize((1024, 1024), Image.LANCZOS).save(
    f"{OUT}/boucle_height.png"
)

# --- Горіх: передня грань рами, випрямлена з перспективи -------------------
frame = detal.crop((0, 950, 900, 1600))
# Чотирикутник грані: TL, BL, BR, TR (координати в кропі)
quad = (2, 46, 2, 292, 792, 560, 792, 244)
strip = frame.transform((1400, 400), Image.QUAD, quad, Image.BICUBIC)
w = to_np(strip)
w = flatten_light(w, 120)
w = make_tileable(w, axes=(1,))
# Тон горіха — як на загальних фото (крупний план пересвічений)
target = np.array([128, 82, 52]) / 255.0
w = w / w.reshape(-1, 3).mean(0) * target
to_img(w).save(f"{OUT}/walnut.png")

# --- Пледи з відкритого фото ----------------------------------------------
opened = load("pufa.webp")
blankets = {
    "knit_cream": (660, 1385, 1100, 1435),
    "knit_taupe": (1070, 1270, 1370, 1360),
    "knit_fringe": (1230, 1180, 1500, 1260),
    "knit_rust": (980, 1415, 1130, 1450),
}
for name, box in blankets.items():
    p = to_np(opened.crop(box))
    p = flatten_light(p, 30)
    p = make_tileable(p)
    to_img(p).resize((512, 512), Image.LANCZOS).save(f"{OUT}/{name}.png")

print("ok")
