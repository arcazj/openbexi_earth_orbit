"""Original telescope finishes. All colour maps are unlit, in glTF UV order."""
import math
import random
import struct
import zlib
from functools import lru_cache

BLANKETS = {
    "Observatory silver blanket": ([.93,.94,.96], .87, .49),
    "Sunshield silicon coating": ([.70,.48,.58], .75, .44),
    "Gold observatory insulation": ([1,.52,.072], .77, .52),
    "Silver observatory insulation": ([.86,.91,.99], .79, .57),
    "Graphite observatory insulation": ([.062,.079,.11], .52, .68),
}
SOLAR = "Observatory photovoltaic glass"


def png(width, height, rows):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    pixels = b"".join(b"\0" + row for row in rows)
    assert len(pixels) == (width * 3 + 1) * height
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(pixels)) + chunk(b"IEND", b"")


def radiator(black):
    def line(y):
        pixels = bytearray()
        for x in range(2048):
            u, v = x%64, y%256
            value = 225+(x//64*13)%23 + (v%5)
            if not black and (u < 2 or v < 4):
                value = 153 if u*v == 0 else 195
            pixels.extend((value,)*3)
        return bytes(pixels)
    lines = [line(y) for y in range(10)]
    return png(2048, 2048, (lines[y%256 if y%256 < 5 else 5+y%5] for y in range(2048)))


def photovoltaic(g, material, back):
    material["pbrMetallicRoughness"]["baseColorTexture"] = g.texture(solar_panel(back), panel=True)
    used = g.g.setdefault("extensionsUsed", [])
    if "KHR_materials_clearcoat" not in used:
        used.append("KHR_materials_clearcoat")
    # Broad reflections over the cover slips keep cell strings visible when
    # a large, flat sunshade is viewed straight down the incident light ray.
    coating = (.38,.4) if material["name"]==SOLAR else (.72,.17)
    material["extensions"] = {"KHR_materials_clearcoat":{"clearcoatFactor":coating[0],"clearcoatRoughnessFactor":coating[1]}}


@lru_cache(maxsize=2)
def solar_panel(back=False):
    """Four parallel strings, fine contact fingers, clipped cell corners and bus bars."""
    def row(v, bank):
        pixels = bytearray()
        for cell in range(32):
            tone = (cell*17 + bank*3) % 13
            blue = (17+tone, 32+tone, 59+tone) if not back else (44+tone, 48+tone, 68+tone)
            for u in range(128):
                dx, dy = min(u, 127-u), min(v, 63-v)
                if cell % 8 == 0 and u < 10:
                    color = (201, 191, 163) if u in (2, 3, 7) else (127, 126, 119)
                elif dx < 2 or dy < 1 or dx+dy < 8:
                    color = (6, 9, 18)
                elif dx in (28, 29):
                    color = (170, 159, 126) if dy < 5 else (90, 103, 118)
                elif v % 8 == 3:
                    color = tuple(v+24 for v in blue)
                else:
                    color = blue
                pixels.extend(color)
        return bytes(pixels)

    scanlines = [[row(v, i) for v in range(64)] for i in range(4)]
    return png(4096, 2048, (scanlines[(y//64) % 4][y % 64] for y in range(2048)))


@lru_cache(maxsize=2)
def foil_color(shield=False):
    """Seam tape, overlaps and foil widths. One wrap around a Hubble barrel."""
    height = 4096 if shield else 1024
    def line(y):
        pixels = bytearray()
        for x in range(4096):
            u = x % (256 if shield else 512)
            value = 243 + (x//512*17) % 8
            if u < 4 or y < 3:
                value = 146
            elif u < 18 or y < 12:
                value = 213 if u != 15 else 173
            if 6 <= u <= 12 and 20 <= y <= 27:
                value = 113
            pixels.extend((value,)*3)
        return bytes(pixels)

    lines = [line(v) for v in range(32)]
    return png(4096, height, (lines[min(31, y % 1024, 1023-y % 1024)] for y in range(height)))


@lru_cache(maxsize=2)
def foil_maps(shield=False):
    """Build tangent normals and packed occlusion/roughness/metalness from buckled film.

    Work in texels to keep ridges narrow on the long cylindrical unwrap. The same
    slopes feed the OBJ maps, with the bitangent reversed for its flipped V axis.
    """
    w, h = (1024, 1024) if shield else (2048, 512)
    height = [0.] * (w*h)
    rng = random.Random(229 if shield else 20580)
    for count, span, width, lift in [(190, 118, 12, 5), (910, 53, 4, 2.6), (2700, 16, 1.6, .9)]:
        for _ in range(count):
            cx, cy = rng.uniform(0, w), rng.uniform(0, h)
            angle = rng.uniform(0, math.tau)
            if shield:
                angle = math.atan2(cy-h/2, cx-w/2) + rng.uniform(-.25, .25)
            ax, ay = math.cos(angle), math.sin(angle)
            length = span*rng.uniform(.3, 1.3)
            radius = width*rng.uniform(.5, 1.5)
            peak = lift*rng.uniform(-1, 1)
            bend = rng.uniform(-1.5, 1.5)
            # Rasterize a narrow, curved ridge along its major axis.
            if abs(ax) < abs(ay):
                ax, ay, cx, cy = ay, ax, cy, cx
                sx, sy, columns, rows = w, 1, h, w
            else:
                sx, sy, columns, rows = 1, w, w, h
            for x in range(max(0, int(cx-length)), min(columns, int(cx+length)+1)):
                t = (x-cx)/(length*ax)
                if abs(t) >= 1:
                    continue
                center = cy+length*t*ay + bend*radius*t*t
                amp = peak*(1-t*t)**2
                for y in range(max(0, int(center-3*radius)), min(rows, int(center+3*radius)+1)):
                    height[x*sx+y*sy] += amp*math.exp(-abs((y-center)*ax)/radius)

    normals, packed, wave, rough = (bytearray() for _ in range(4))
    for i, z in enumerate(height):
        x, y = i % w, i // w
        dx = (height[i-1]-height[i+1])*.5 if 0 < x < w-1 else 0
        dy = (height[i-w]-height[i+w])*.5 if 0 < y < h-1 else 0
        scale = 127.5/math.sqrt(1+dx*dx+dy*dy)
        a, b, c = round(127.5+dx*scale), round(127.5+dy*scale), round(127.5+scale)
        normals.extend((a, b, c))
        wave.extend((a, 255-b, c))
        seam = x % (64 if shield else 256) < (4 if shield else 9)
        r = min(254, 187 if seam else 108+int(115*math.hypot(dx, dy)))
        ao = max(160, min(255, 251+int(z*6)) - (22 if seam else 0))
        packed.extend((ao, r, 235 if seam else 255))
        rough.extend((r, r, r))
    return tuple(png(w, h, (data[i:i+3*w] for i in range(0, len(data), 3*w)))
                 for data in (normals, packed, wave, rough))


def insulation(g, material, shield):
    if not hasattr(g, "membrane"):
        normal, packed, _, _ = foil_maps(shield)
        g.membrane = [g.texture(image, panel=True) for image in (foil_color(shield), normal, packed)]
    color, normal, packed = g.membrane
    material["pbrMetallicRoughness"].update(baseColorTexture=color, metallicRoughnessTexture=packed)
    material["normalTexture"] = {**normal, "scale": .42 if shield else .94}
    material["occlusionTexture"] = packed
