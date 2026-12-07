#!/usr/bin/env python3
"""icons/icon-192.png তৈরি করুন (কোনো লাইব্রেরি লাগে না):  python make-icons.py"""
import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(ROOT, "icons")
OUT = os.path.join(OUT_DIR, "icon-192.png")

SIZE = 192
SS = 4                      # supersampling → মসৃণ কিনারা
W = H = SIZE * SS
SCALE = W / 512.0
SAFE = 0.74                 # maskable safe-zone: একই ফাইল any + maskable দুটোতেই ঠিক থাকে


def rgb(h):
    return ((h >> 16) & 255, (h >> 8) & 255, h & 255)


BG = [(0.0, rgb(0x4F46E5)), (0.55, rgb(0x7C3AED)), (1.0, rgb(0xA855F7))]
CORE = [(0.0, rgb(0xFBBF24)), (1.0, rgb(0xF97316))]
CYAN = rgb(0x22D3EE)
CREAM = rgb(0xFFF8E7)


def ramp(stops, t):
    if t <= stops[0][0]:
        return stops[0][1]
    for i in range(len(stops) - 1):
        t0, c0 = stops[i]
        t1, c1 = stops[i + 1]
        if t <= t1:
            u = (t - t0) / (t1 - t0)
            return (c0[0] + (c1[0] - c0[0]) * u,
                    c0[1] + (c1[1] - c0[1]) * u,
                    c0[2] + (c1[2] - c0[2]) * u)
    return stops[-1][1]


def seg_dist(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    length = vx * vx + vy * vy
    t = 0.0 if length == 0 else max(0.0, min(1.0, (wx * vx + wy * vy) / length))
    return math.hypot(wx - vx * t, wy - vy * t)


def render():
    buf = bytearray(W * H * 3)
    i = 0
    hypot = math.hypot
    for y in range(H):
        dy = (y + 0.5) / SCALE
        my = (dy - 256.0) / SAFE + 264.0
        ddy = my - 264.0
        arrow_row = 91.0 <= my <= 277.0
        for x in range(W):
            dx = (x + 0.5) / SCALE
            mx = (dx - 256.0) / SAFE + 248.0
            r, g, b = ramp(BG, (dx + dy) / 1024.0)

            ddx = mx - 248.0
            dist = hypot(ddx, ddy)

            if abs(dist - 150.0) <= 11.0:
                r += (255 - r) * 0.26
                g += (255 - g) * 0.26
                b += (255 - b) * 0.26
            if abs(dist - 104.0) <= 11.0:
                r += (255 - r) * 0.55
                g += (255 - g) * 0.55
                b += (255 - b) * 0.55
            if dist <= 56.0:
                t = ((mx - 192.0) + (my - 208.0)) / 224.0
                r, g, b = ramp(CORE, 0.0 if t < 0 else (1.0 if t > 1 else t))
            if arrow_row and 235.0 <= mx <= 417.0:
                if (seg_dist(mx, my, 248, 264, 392, 120) <= 13.0
                        or seg_dist(mx, my, 318, 104, 404, 104) <= 13.0
                        or seg_dist(mx, my, 404, 104, 404, 190) <= 13.0):
                    r, g, b = CYAN
            if dist <= 18.0:
                r, g, b = CREAM

            buf[i] = int(r + 0.5)
            buf[i + 1] = int(g + 0.5)
            buf[i + 2] = int(b + 0.5)
            i += 3
    return buf


def downsample(buf):
    rows = []
    inv = 1.0 / (SS * SS)
    for oy in range(SIZE):
        row = bytearray(SIZE * 3)
        for ox in range(SIZE):
            rs = gs = bs = 0
            for sy in range(SS):
                base = ((oy * SS + sy) * W + ox * SS) * 3
                for sx in range(SS):
                    p = base + sx * 3
                    rs += buf[p]
                    gs += buf[p + 1]
                    bs += buf[p + 2]
            q = ox * 3
            row[q] = int(rs * inv + 0.5)
            row[q + 1] = int(gs * inv + 0.5)
            row[q + 2] = int(bs * inv + 0.5)
        rows.append(row)
    return rows


def write_png(path, rows):
    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    raw = b"".join(b"\x00" + bytes(r) for r in rows)
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    print("রেন্ডার হচ্ছে…")
    write_png(OUT, downsample(render()))
    print(f"✅ তৈরি হয়েছে: {OUT}  ({SIZE}×{SIZE}, {os.path.getsize(OUT) / 1024:.1f} KB)")
    print("এবার সব ফাইল GitHub-এ আপলোড করুন।")


if __name__ == "__main__":
    main()
