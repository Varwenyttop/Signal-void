# Генерирует иконки приложения и заставку SIGNAL VOID (PIL). Запуск: python3 tools/make_icons.py
import math, os
from PIL import Image, ImageDraw, ImageFilter
G = (125, 255, 154); R = (255, 58, 42); BG0 = (10, 34, 22); BG1 = (2, 8, 5)

def motif(S, safe=1.0):
    """Мачта связи, сигнальные дуги, красный маяк и глаза в темноте. Возвращает RGBA-слой SxS."""
    N = S * 2; im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx = N / 2; sc = N * safe; lw = max(2, int(N * 0.012))
    oy = sc * 0.125; top = (cx, N / 2 - sc * 0.34 + oy); bl = (cx - sc * 0.17, N / 2 + sc * 0.3 + oy); br = (cx + sc * 0.17, N / 2 + sc * 0.3 + oy)
    def line(a, b, w=lw, c=G, al=255): d.line([a, b], fill=c + (al,), width=w)
    line(top, bl); line(top, br)
    for i in range(1, 6):  # ярусы решётки
        t = i / 6.0; y = top[1] + (bl[1] - top[1]) * t; x0 = top[0] + (bl[0] - top[0]) * t; x1 = top[0] + (br[0] - top[0]) * t
        line((x0, y), (x1, y), int(lw * 0.8))
        if i < 6:
            t2 = (i + 1) / 6.0; y2 = top[1] + (bl[1] - top[1]) * t2; x2 = top[0] + (bl[0] - top[0]) * t2; x3 = top[0] + (br[0] - top[0]) * t2
            line((x0, y), (x3, y2), int(lw * 0.6), al=200); line((x1, y), (x2, y2), int(lw * 0.6), al=200)
    line((cx - sc * 0.26, bl[1]), (cx + sc * 0.26, bl[1]), int(lw * 1.4))  # земля
    # сигнальные дуги
    for k, r in enumerate([0.09, 0.15, 0.21]):
        rr = sc * r; box = [top[0] - rr, top[1] - rr, top[0] + rr, top[1] + rr]; al = 255 - k * 55
        d.arc(box, 215, 325, fill=G + (al,), width=int(lw * 1.1)); d.arc(box, 35, 145, fill=G + (al,), width=int(lw * 1.1))
    # маяк
    bR = sc * 0.028; d.ellipse([top[0] - bR, top[1] - bR, top[0] + bR, top[1] + bR], fill=R + (255,))
    # глаза в темноте между опорами
    ey = bl[1] - sc * 0.075
    for s in (-1, 1):
        ex = cx + s * sc * 0.032; d.ellipse([ex - sc * 0.011, ey - sc * 0.007, ex + sc * 0.011, ey + sc * 0.007], fill=(230, 236, 255, 235))
    glow = im.filter(ImageFilter.GaussianBlur(N * 0.018)); glow2 = im.filter(ImageFilter.GaussianBlur(N * 0.05))
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0)); out = Image.alpha_composite(out, glow2); out = Image.alpha_composite(out, glow); out = Image.alpha_composite(out, im)
    return out.resize((S, S), Image.LANCZOS)

def background(S):
    im = Image.new('RGB', (S, S), BG1); px = im.load(); c = S / 2
    for y in range(S):
        for x in range(S):
            t = min(1.0, math.hypot(x - c, y - c) / (S * 0.72)); px[x, y] = tuple(int(BG0[i] * (1 - t) + BG1[i] * t) for i in range(3))
    d = ImageDraw.Draw(im, 'RGBA')
    for y in range(0, S, max(3, S // 120)): d.line([(0, y), (S, y)], fill=(0, 0, 0, 40))
    return im.convert('RGBA')

def full(S):
    bg = background(S); return Image.alpha_composite(bg, motif(S, 0.9))
def round_icon(S):
    im = full(S); m = Image.new('L', (S * 4, S * 4), 0); ImageDraw.Draw(m).ellipse([0, 0, S * 4 - 1, S * 4 - 1], fill=255); m = m.resize((S, S), Image.LANCZOS); im.putalpha(m); return im
def foreground(S):  # адаптивный слой: 108dp, безопасная зона 66dp
    return motif(S, 0.62)

out = os.path.join(os.path.dirname(__file__), 'icons'); base = full(1024)
for name, px, fg in [('mdpi', 48, 108), ('hdpi', 72, 162), ('xhdpi', 96, 216), ('xxhdpi', 144, 324), ('xxxhdpi', 192, 432)]:
    dd = os.path.join(out, 'mipmap-' + name); os.makedirs(dd, exist_ok=True)
    base.resize((px, px), Image.LANCZOS).save(os.path.join(dd, 'ic_launcher.png')); round_icon(px * 4).resize((px, px), Image.LANCZOS).save(os.path.join(dd, 'ic_launcher_round.png'))
    foreground(fg * 2).resize((fg, fg), Image.LANCZOS).save(os.path.join(dd, 'ic_launcher_foreground.png'))
os.makedirs(os.path.join(out, 'values'), exist_ok=True)
open(os.path.join(out, 'values', 'ic_launcher_background.xml'), 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#04120A</color>\n</resources>\n')
base.save(os.path.join(out, 'icon-1024.png'))
# заставка: ландшафт и портрет
def splash(w, h):
    im = Image.new('RGBA', (w, h), BG1); d = ImageDraw.Draw(im, 'RGBA'); c = (w / 2, h / 2)
    for y in range(h):
        t = min(1.0, abs(y - h / 2) / (h * 0.7)); col = tuple(int(BG0[i] * (1 - t) + BG1[i] * t) for i in range(3)); d.line([(0, y), (w, y)], fill=col + (255,))
    m = motif(min(w, h), 0.9); im.alpha_composite(m, (int((w - m.width) / 2), int((h - m.height) / 2)))
    for y in range(0, h, 4): d.line([(0, y), (w, y)], fill=(0, 0, 0, 36))
    return im.convert('RGB')
splash(1920, 1080).save(os.path.join(out, 'splash-land.png'), optimize=True); splash(1080, 1920).save(os.path.join(out, 'splash-port.png'), optimize=True)
print('ok')
