"""Generate icon-192.png and icon-512.png without external dependencies."""
import struct, zlib, math

def make_png(size):
    bg    = (13, 17, 23)      # --bg0
    blue  = (88, 166, 255)    # --blue
    green = (63, 185, 80)     # --green
    white = (230, 237, 243)

    px = bytearray(size * size * 3)

    def set_px(x, y, r, g, b):
        if 0 <= x < size and 0 <= y < size:
            i = (y * size + x) * 3
            px[i], px[i+1], px[i+2] = r, g, b

    # Background fill
    for i in range(0, len(px), 3):
        px[i], px[i+1], px[i+2] = *bg,

    s = size
    pad = s // 8

    # Draw a rounded-ish square gradient background using blue tint at centre
    cx, cy = s // 2, s // 2
    for y in range(s):
        for x in range(s):
            d = math.sqrt((x - cx)**2 + (y - cy)**2) / (s * 0.7)
            d = min(d, 1.0)
            r = int(bg[0] + (blue[0] - bg[0]) * (1 - d) * 0.25)
            g = int(bg[1] + (blue[1] - bg[1]) * (1 - d) * 0.25)
            b = int(bg[2] + (blue[2] - bg[2]) * (1 - d) * 0.25)
            idx = (y * s + x) * 3
            px[idx], px[idx+1], px[idx+2] = r, g, b

    # Draw a simple up-arrow / chart line
    # Chart line: zigzag then up-trend across the icon
    pts = [
        (pad,         s*6//10),
        (s*2//8,      s*7//10),
        (s*3//8,      s*4//10),
        (s*5//8,      s*5//10),
        (s*6//8,      s*2//10),
        (s - pad,     s*3//10),
    ]

    def draw_line(x0, y0, x1, y1, col, thick=1):
        dx, dy = x1 - x0, y1 - y0
        steps  = max(abs(dx), abs(dy), 1)
        for i in range(steps + 1):
            fx = x0 + dx * i / steps
            fy = y0 + dy * i / steps
            for ty in range(-thick, thick + 1):
                for tx in range(-thick, thick + 1):
                    set_px(round(fx + tx), round(fy + ty), *col)

    th = max(1, size // 64)
    for i in range(len(pts) - 1):
        draw_line(pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], blue, th + 1)

    # Up-arrow at the end
    tip = pts[-1]
    draw_line(tip[0] - s//10, tip[1] + s//10, tip[0], tip[1], green, th + 1)
    draw_line(tip[0] + s//10, tip[1] + s//10, tip[0], tip[1], green, th + 1)

    # Build PNG
    def chunk(tag, data):
        crc = zlib.crc32(tag + data) & 0xffffffff
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', crc)

    ihdr  = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)
    raw   = b''.join(b'\x00' + bytes(px[y*size*3:(y+1)*size*3]) for y in range(size))
    idat  = zlib.compress(raw, 9)

    return (b'\x89PNG\r\n\x1a\n'
            + chunk(b'IHDR', ihdr)
            + chunk(b'IDAT', idat)
            + chunk(b'IEND', b''))

import os
base = os.path.dirname(os.path.abspath(__file__))
for size, name in [(192, 'icon-192.png'), (512, 'icon-512.png')]:
    path = os.path.join(base, name)
    with open(path, 'wb') as f:
        f.write(make_png(size))
    print(f'Generated {name} ({size}x{size})')
