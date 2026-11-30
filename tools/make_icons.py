#!/usr/bin/env python3
"""피클 비서실 아이콘 생성 (보라색 바탕 + 흰 ㅅ 마크)."""
from PIL import Image, ImageDraw

S = 1024
PX = 4  # 슈퍼샘플링 배수 (다운스케일로 안티앨리어싱)

def make_master():
    big = S * PX
    img = Image.new("RGB", (big, big), "#7c5cff")
    d = ImageDraw.Draw(img)

    # 세로 그라디언트
    top = (155, 123, 255)
    bottom = (107, 70, 229)
    for y in range(big):
        t = y / (big - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        d.line([(0, y), (big, y)], fill=c)

    # ㅅ 마크: 꼭짓점에서 두 발로 내려가는 둥근 획
    apex = (0.500 * big, 0.160 * big)
    left = (0.245 * big, 0.855 * big)
    right = (0.755 * big, 0.855 * big)
    w = int(0.145 * big)

    for a, b in ((apex, left), (apex, right)):
        d.line([a, b], fill="#ffffff", width=w)
    for p in (apex, left, right):
        r = w / 2
        d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill="#ffffff")

    # 눈 두 개 (귀여운 표정, 아이콘 크기에서도 보이도록 큼직하게)
    for cx in (0.408, 0.592):
        ex, ey = cx * big, 0.395 * big
        rx, ry = 0.035 * big, 0.043 * big
        d.ellipse([ex - rx, ey - ry, ex + rx, ey + ry], fill="#4c2fc4")

    return img.resize((S, S), Image.LANCZOS)

def rounded(img, radius_ratio=0.225, size=S):
    mask = Image.new("L", (size, size), 0)
    m = ImageDraw.Draw(mask)
    m.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out

def main():
    master = make_master()

    # iOS 홈 화면 아이콘은 투명 모서리가 없도록 꽉 찬 정사각형으로 둡니다
    master.resize((180, 180), Image.LANCZOS).convert("RGB").save("icons/icon-180.png")
    master.resize((192, 192), Image.LANCZOS).convert("RGB").save("icons/icon-192.png")
    master.resize((512, 512), Image.LANCZOS).convert("RGB").save("icons/icon-512.png")

    # maskable: 안전 영역(80%) 안에 마크가 들어가도록 축소 배치
    safe = Image.new("RGB", (S, S), "#7c5cff")
    inner = master.resize((int(S * 0.72), int(S * 0.72)), Image.LANCZOS)
    off = (S - inner.width) // 2
    safe.paste(inner, (off, off))
    safe.resize((512, 512), Image.LANCZOS).convert("RGB").save("icons/icon-maskable-512.png")

    print("icons written")

if __name__ == "__main__":
    main()
