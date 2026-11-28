import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

from dog import _ease, merge
from common import TEX, activate, apply_modifiers, bsdf, link, material, reset_scene, srgb, tri_count, use_scene

SKIN = '#f6cfb4'
HAIR = '#8b664c'
INK = '#3b2a22'

LEG_H = 0.30
HIP_Z0, HIP_Z1 = LEG_H, LEG_H + 0.06
TORSO_Z0, TORSO_Z1 = HIP_Z1, HIP_Z1 + 0.32
TORSO_W0, TORSO_W1, TORSO_D = 0.30, 0.235, 0.15
NECK_Z1 = TORSO_Z1 + 0.025
HEAD_Z0, HEAD_H, HEAD_R0, HEAD_R1 = NECK_Z1, 0.27, 0.122, 0.134
ARM_LEN, ARM_R = 0.24, 0.04
SHOULDER = Vector((TORSO_W1 / 2 + ARM_R + 0.004, 0, TORSO_Z1 - 0.045))
ARM_SPREAD = 11

FACE_SPAN = math.radians(200)
EXPRESSIONS = ('smile', 'laugh', 'focus', 'sleep', 'smile_blink', 'focus_blink')

OUTFITS = [
    {'name': 'oxford', 'base': '#bfe0f3', 'sleeve': '#bfe0f3', 'fore': '#bfe0f3', 'pants': '#d8c3a2', 'shoes': '#f4f4f2'},
    {'name': 'border', 'base': '#fbfbf8', 'sleeve': '#fbfbf8', 'fore': SKIN, 'pants': '#5f82ab', 'shoes': '#2e3f5c'},
    {'name': 'cardigan', 'base': '#a8d9cc', 'sleeve': '#a8d9cc', 'fore': '#a8d9cc', 'pants': '#d3d8de', 'shoes': '#f4f4f2'},
    {'name': 'hoodie', 'base': '#7cc4e8', 'sleeve': '#7cc4e8', 'fore': '#7cc4e8', 'pants': '#33435c', 'shoes': '#f4f4f2'},
    {'name': 'denim', 'base': '#93b5da', 'sleeve': '#93b5da', 'fore': '#93b5da', 'pants': '#f2efe8', 'shoes': '#8a5a3c'},
    {'name': 'pajamas', 'base': '#e3f1fa', 'sleeve': '#e3f1fa', 'fore': '#e3f1fa', 'pants': '#cfe6f5', 'shoes': '#e9eef2'},
]


class Painter:

    def __init__(self, w, h, x0, x1, z0, z1, base):
        self.img = np.zeros((h, w, 3), np.float32)
        self.img[:] = _rgb(base)
        xs = np.linspace(x0, x1, w, dtype=np.float32)
        zs = np.linspace(z1, z0, h, dtype=np.float32)
        self.x, self.z = np.meshgrid(xs, zs)
        self.px = (x1 - x0) / w

    def fill(self, sdf, color, alpha=1.0):
        a = np.clip(0.5 - sdf / self.px, 0, 1) * alpha
        self.img = self.img * (1 - a[..., None]) + _rgb(color) * a[..., None]

    def soft(self, sdf, color, alpha, blur):
        a = np.clip(0.5 - sdf / blur, 0, 1) * alpha
        self.img = self.img * (1 - a[..., None]) + _rgb(color) * a[..., None]

    def ellipse(self, cx, cz, rx, rz, rot=0.0):
        c, s = math.cos(rot), math.sin(rot)
        dx, dz = self.x - cx, self.z - cz
        u, v = dx * c + dz * s, -dx * s + dz * c
        return (np.sqrt((u / rx) ** 2 + (v / rz) ** 2) - 1) * min(rx, rz)

    def line(self, pts, width):
        d = np.full(self.x.shape, 1e9, np.float32)
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            vx, vz = bx - ax, bz - az
            t = np.clip(((self.x - ax) * vx + (self.z - az) * vz) / (vx * vx + vz * vz + 1e-12), 0, 1)
            d = np.minimum(d, np.hypot(self.x - ax - t * vx, self.z - az - t * vz))
        return d - width / 2

    def box(self, cx, cz, hw, hh, r=0.0):
        qx = np.abs(self.x - cx) - hw + r
        qz = np.abs(self.z - cz) - hh + r
        return np.hypot(np.maximum(qx, 0), np.maximum(qz, 0)) + np.minimum(np.maximum(qx, qz), 0) - r


def _rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def arc(cx, cz, w, depth, n=16, tilt=0.0):
    return [(cx + x, cz - depth * (1 - (x / (w / 2)) ** 2) + tilt * x) for x in (-w / 2 + w * i / n for i in range(n + 1))]


def _save(name, rgb):
    h, w = rgb.shape[:2]
    rgba = np.concatenate([rgb, np.ones((h, w, 1), np.float32)], -1)
    os.makedirs(TEX, exist_ok=True)
    img = bpy.data.images.get(name)
    if img and tuple(img.size) != (w, h):
        bpy.data.images.remove(img)
        img = None
    img = img or bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = 'sRGB'
    img.pixels.foreach_set(rgba[::-1].ravel())
    img.filepath_raw = os.path.join(TEX, name + '.png')
    img.file_format = 'PNG'
    img.save()
    return img


def face_tile(name, w=512, h=256):
    expr, blink = name.removesuffix('_blink'), name.endswith('_blink')
    arc_len = FACE_SPAN * HEAD_R1
    p = Painter(w, h, -arc_len / 2, arc_len / 2, 0, HEAD_H, SKIN)
    ex, ez = 0.044, 0.122
    p.soft(p.ellipse(-0.072, 0.082, 0.02, 0.012), '#f2a59a', 0.35, 0.012)
    p.soft(p.ellipse(0.072, 0.082, 0.02, 0.012), '#f2a59a', 0.35, 0.012)

    brow_z = 0.158 if expr != 'focus' else 0.152
    for s in (-1, 1):
        inner = 0.004 if expr == 'focus' else 0.0
        pts = [(s * 0.026, brow_z - inner), (s * 0.045, brow_z + 0.004), (s * 0.064, brow_z + 0.001)]
        p.fill(p.line(pts, 0.0058), '#5a3e2c')

    for s in (-1, 1):
        cx = s * ex
        if blink:
            p.fill(p.line(arc(cx, ez - 0.002, 0.026, 0.004), 0.0038), INK)
        elif expr in ('smile', 'focus'):
            p.fill(p.ellipse(cx, ez, 0.0125, 0.0105, rot=-s * 0.08), INK)
            p.fill(p.ellipse(cx - 0.004, ez + 0.004, 0.0036, 0.0036), '#ffffff')
            p.fill(p.ellipse(cx + 0.004, ez - 0.004, 0.0016, 0.0016), '#ffffff', 0.8)
            p.fill(p.line(arc(cx, ez - 0.017, 0.022, -0.003), 0.0016), '#e3a08a')
        elif expr == 'laugh':
            p.fill(p.line(arc(cx, ez - 0.002, 0.028, -0.008), 0.0045), INK)
            p.fill(p.line(arc(cx, ez - 0.015, 0.02, -0.0025), 0.0016), '#e3a08a')
        else:
            p.fill(p.line(arc(cx, ez, 0.026, 0.006), 0.0038), INK)

    p.fill(p.line([(0.002, 0.104), (0.0, 0.09), (-0.005, 0.087)], 0.0022), '#dc9a80')

    mz = 0.062
    if expr in ('smile', 'laugh'):
        w2 = 0.032 if expr == 'smile' else 0.036
        depth = 0.026 if expr == 'smile' else 0.032
        mouth = np.maximum(p.ellipse(0, mz, w2, depth), p.z - (mz + 0.004 * (1 - (p.x / w2) ** 2) - 0.0005))
        p.fill(mouth, '#8a3330')
        p.fill(np.maximum(mouth, p.ellipse(0, mz - depth * 0.95, w2 * 0.62, depth * 0.45)), '#e98e86')
        teeth = np.maximum(mouth, mz - 0.009 - p.z)
        p.fill(teeth, '#ffffff')
        p.fill(np.abs(mouth) - 0.0011, '#6b2724')
    elif expr == 'focus':
        p.fill(p.line(arc(0, mz - 0.002, 0.026, 0.0025), 0.0028), '#8a3330')
    else:
        p.fill(p.line(arc(0, mz - 0.002, 0.018, 0.003), 0.0026), '#8a3330')
    return np.clip(p.img, 0, 1)


def face_atlas():
    return _save('resident_face', np.concatenate([face_tile(e) for e in EXPRESSIONS], 0))


def _front(p, o):
    n = o['name']
    hw = TORSO_W0 / 2
    top = TORSO_Z1 - TORSO_Z0
    if n == 'oxford':
        p.fill(np.maximum(p.ellipse(0, top, 0.06, 0.035), -p.ellipse(0, top, 0.042, 0.022)), '#f7fbfd')
        for s in (-1, 1):
            p.fill(p.line([(s * 0.01, top - 0.002), (s * 0.045, top - 0.045), (s * 0.06, top - 0.012)], 0.004), '#e9f3f9')
        p.fill(p.box(0, top / 2 - 0.02, 0.009, top / 2 - 0.02), '#cfe8f6')
        for i in range(5):
            p.fill(p.ellipse(0, top - 0.06 - i * 0.055, 0.004, 0.004), '#f7fbfd')
        p.fill(p.box(-0.06, top - 0.1, 0.028, 0.03, 0.004), '#b0d6ec')
        p.fill(np.abs(p.box(-0.06, top - 0.1, 0.028, 0.03, 0.004)) - 0.0012, '#9cc9e3')
        p.fill(p.box(0, 0.012, hw, 0.012), '#8a6a4c')
    elif n == 'border':
        for i in range(6):
            p.fill(p.box(0, 0.035 + i * 0.045, hw, 0.009), '#3d6fa8')
        p.fill(np.abs(p.ellipse(0, top, 0.05, 0.03)) - 0.004, '#3d6fa8')
    elif n == 'cardigan':
        p.fill(np.maximum(p.ellipse(0, top + 0.01, 0.05, 0.03), 0), '#ffffff')
        v = np.maximum(np.abs(p.x) - (p.z - 0.02) * 0.22, -(p.z - 0.0))
        p.fill(v, '#fbfbf8')
        p.fill(np.abs(v) - 0.006, '#93cbbd')
        for i in range(4):
            p.fill(p.ellipse(0.018 + i * 0.0, 0.05 + i * 0.035, 0.0045, 0.0045), '#f6f1e6')
        p.fill(p.box(0, 0.012, hw, 0.012), '#93cbbd')
    elif n == 'hoodie':
        p.fill(np.abs(p.ellipse(0, top, 0.07, 0.04)) - 0.01, '#69b6dd')
        for s in (-1, 1):
            p.fill(p.line([(s * 0.025, top - 0.035), (s * 0.03, top - 0.12)], 0.004), '#ffffff')
            p.fill(p.ellipse(s * 0.03, top - 0.125, 0.006, 0.006), '#ffffff')
        pocket = np.maximum(p.box(0, 0.08, 0.085, 0.05, 0.01), np.abs(p.x) - (0.085 - (p.z - 0.03) * 0.25))
        p.fill(pocket, '#72bde3')
        p.fill(np.abs(pocket) - 0.0015, '#5aa8d1')
        p.fill(p.box(0, 0.015, hw, 0.015), '#69b6dd')
    elif n == 'denim':
        v = np.maximum(np.abs(p.x) - 0.05 - (top - p.z) * 0.02, -1)
        p.fill(v, '#f4f4f2')
        p.fill(p.ellipse(0, top, 0.045, 0.02), '#e3e3e0')
        for s in (-1, 1):
            p.fill(np.abs(p.x - s * 0.05) - 0.003, '#7da2cb')
            p.fill(p.box(s * 0.085, top - 0.09, 0.025, 0.028, 0.004), '#86abd3')
            p.fill(p.box(s * 0.085, top - 0.066, 0.027, 0.006, 0.002), '#7da2cb')
    elif n == 'pajamas':
        for i in range(-8, 9):
            p.fill(np.abs(p.x - i * 0.03) - 0.006, '#a9d3ee')
        p.fill(np.maximum(p.ellipse(0, top, 0.065, 0.04), -p.ellipse(0, top, 0.045, 0.024)), '#7fbde6')
        p.fill(np.abs(p.x) - 0.002, '#7fbde6')
        for i in range(4):
            p.fill(p.ellipse(0.0, top - 0.06 - i * 0.06, 0.0045, 0.0045), '#ffffff')
        p.fill(p.box(-0.065, top - 0.1, 0.03, 0.032, 0.004), '#cfe7f6')
        p.fill(np.abs(p.box(-0.065, top - 0.1, 0.03, 0.032, 0.004)) - 0.0014, '#7fbde6')


def _back(p, o):
    top = TORSO_Z1 - TORSO_Z0
    if o['name'] == 'border':
        for i in range(6):
            p.fill(p.box(0, 0.035 + i * 0.045, TORSO_W0 / 2, 0.009), '#3d6fa8')
    elif o['name'] == 'pajamas':
        for i in range(-8, 9):
            p.fill(np.abs(p.x - i * 0.03) - 0.006, '#a9d3ee')
    elif o['name'] == 'hoodie':
        p.fill(p.ellipse(0, top + 0.01, 0.1, 0.06), '#6db9df')
        p.fill(np.abs(p.ellipse(0, top + 0.01, 0.1, 0.06)) - 0.002, '#5aa8d1')
    elif o['name'] == 'oxford':
        p.fill(p.box(0, top - 0.005, 0.06, 0.012, 0.004), '#f7fbfd')


def torso_tile(o, w=512, h=256):
    hw, top = TORSO_W0 / 2, TORSO_Z1 - TORSO_Z0
    tiles = []
    for fn in (_front, _back):
        p = Painter(w // 2, h, -hw, hw, 0, top, o['base'])
        fn(p, o)
        tiles.append(np.clip(p.img, 0, 1))
    return np.concatenate(tiles, 1)


def torso_atlas():
    return _save('resident_top', np.concatenate([torso_tile(o) for o in OUTFITS], 0))


def rounded_box(name, size, loc, mat, bevel=0.02, taper_top=1.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if v.co.z > 0:
            v.co.x *= taper_top
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = link(bpy.data.objects.new(name, me))
    o.location = loc
    if bevel:
        b = o.modifiers.new('Bevel', 'BEVEL')
        b.width = bevel
        b.segments = 3
        apply_modifiers(o)
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    activate(o)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    return o


def lathe(name, profile, mat, segs=40):
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        rings.append([bm.verts.new((r * math.sin(2 * math.pi * i / segs), -r * math.cos(2 * math.pi * i / segs), z)) for i in range(segs)])
    for a, b in zip(rings, rings[1:]):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((a[i], a[j], b[j], b[i]))
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        if ring[0].co.xy.length > 1e-5:
            f = bm.faces.new(ring[::-1] if flip else ring)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = link(bpy.data.objects.new(name, me))
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def head(skin_m, face_m):
    z0, H = HEAD_Z0, HEAD_H
    prof = []
    for i in range(7):
        t = i / 6
        prof.append((HEAD_R0 * 0.55 + HEAD_R0 * 0.45 * math.sin(t * math.pi / 2), z0 + 0.03 * (1 - math.cos(t * math.pi / 2))))
    for i in range(1, 9):
        t = i / 8
        prof.append((HEAD_R0 + (HEAD_R1 - HEAD_R0) * t, z0 + 0.03 + (H - 0.075) * t))
    for i in range(1, 9):
        t = i / 8
        prof.append((HEAD_R1 * math.cos(t * math.pi / 2) ** 0.8, z0 + H - 0.045 + 0.045 * math.sin(t * math.pi / 2)))
    prof[-1] = (0.0, prof[-1][1])
    o = lathe('ResidentHead', [p for p in prof if p[0] > 1e-4] + [(0.0001, z0 + H)], skin_m, segs=48)
    o.data.materials.append(face_m)
    me = o.data
    uv = me.uv_layers.new(name='UVMap').data
    for poly in me.polygons:
        c = poly.center
        front = abs(math.atan2(c.x, -c.y)) < FACE_SPAN / 2 - 0.05 and z0 + 0.02 < c.z < z0 + H - 0.03
        poly.material_index = 1 if front else 0
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            a = math.atan2(v.x, -v.y)
            if poly.material_index == 1 and abs(a) > math.pi * 0.9:
                a = math.copysign(math.pi * 0.9, a)
            uv[li].uv = (min(1, max(0, 0.5 + a / FACE_SPAN)), min(1, max(0, (v.z - z0) / H)))
    return o


def torso(top_m):
    o = rounded_box('ResidentTorso', (TORSO_W0, TORSO_D, TORSO_Z1 - TORSO_Z0), (0, 0, (TORSO_Z0 + TORSO_Z1) / 2), top_m,
                    bevel=0.022, taper_top=TORSO_W1 / TORSO_W0)
    me = o.data
    uv = me.uv_layers.new(name='UVMap').data
    hw, h = TORSO_W0 / 2, TORSO_Z1 - TORSO_Z0
    for poly in me.polygons:
        back = poly.center.y > 0
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            x = max(-1, min(1, v.x / hw))
            u = 0.25 + x * 0.25 if not back else 0.75 - x * 0.25
            uv[li].uv = (u, min(1, max(0, (v.z - TORSO_Z0) / h)))
    return o


def _meta(name, elems, res=0.005):
    mb = bpy.data.metaballs.new(name)
    mb.resolution = mb.render_resolution = res
    mb.threshold = 0.6
    obj = link(bpy.data.objects.new(name, mb))
    for co, r, size, rot in elems:
        e = mb.elements.new(type='ELLIPSOID' if size else 'BALL')
        e.co = co
        e.radius = r / 0.575
        e.stiffness = 2.0
        if size:
            e.size_x, e.size_y, e.size_z = size
        if rot:
            e.rotation = (Matrix.Rotation(rot[2], 3, 'Z') @ Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[0], 3, 'X')).to_quaternion()
    activate(obj)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    o.name = o.data.name = name
    return o


def _lock(a, b, r, flat=0.75):
    a, b = Vector(a), Vector(b)
    d = b - a
    q = d.normalized().to_track_quat('Z', 'Y').to_euler()
    return ((a + b) / 2, r, (flat, 1.0, (d.length / 2 + r) / r), (q.x, q.y, q.z))


def hair(m):
    zt = HEAD_Z0 + HEAD_H
    R = HEAD_R1
    cap = [((0, 0.015, zt - 0.05), R * 1.03, (1.05, 0.97, 0.72), None),
           ((0, 0.04, zt - 0.11), R * 0.98, (1.08, 0.94, 1.0), None),
           ((0, 0.075, zt - 0.18), R * 0.75, (1.2, 0.8, 0.9), None)]
    part = -0.022
    left, right = [], []
    for t in (0.0, 0.25, 0.5, 0.75, 1.0):
        left.append(_lock((part - 0.014 - 0.035 * t, -0.07 + 0.01 * t, zt - 0.004),
                          (part - 0.045 - 0.065 * t, -R - 0.008 + 0.03 * t, zt - 0.075 - 0.045 * t), 0.026 + 0.004 * t, flat=0.6))
    for t in (0.0, 0.2, 0.4, 0.6, 0.8, 1.0):
        right.append(_lock((part + 0.014 + 0.04 * t, -0.07 + 0.01 * t, zt - 0.002),
                           (part + 0.055 + 0.1 * t, -R - 0.008 + 0.035 * t, zt - 0.07 - 0.05 * t), 0.026 + 0.005 * t, flat=0.6))
    sides = []
    for s in (-1, 1):
        for y, z0, z1 in ((-0.06, zt - 0.08, zt - 0.17), (-0.01, zt - 0.08, zt - 0.19), (0.04, zt - 0.08, zt - 0.19), (0.085, zt - 0.09, zt - 0.18)):
            sides.append(_lock((s * (R - 0.004), y, z0), (s * (R + 0.008), y + 0.006, z1), 0.032, flat=0.8))
            sides.append(((s * (R + 0.006), y + 0.008, z1 + 0.004), 0.024, None, None))
        sides.append(_lock((s * 0.07, 0.11, zt - 0.1), (s * 0.06, 0.12, zt - 0.2), 0.03))
    sides.append(((0, 0.125, zt - 0.2), 0.035, None, None))
    pieces = [_meta('HairCap', cap), _meta('HairL', left), _meta('HairR', right), _meta('HairSide', sides)]
    activate(pieces[0], pieces[1:])
    bpy.context.view_layer.objects.active = pieces[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = 'ResidentHair'
    rm = o.modifiers.new('Remesh', 'REMESH')
    rm.mode = 'VOXEL'
    rm.voxel_size = 0.0035
    sm = o.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.6
    sm.iterations = 4
    apply_modifiers(o)
    dec = o.modifiers.new('Decimate', 'DECIMATE')
    dec.ratio = min(1.0, 3200 / max(1, tri_count(o)))
    apply_modifiers(o)
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def arm(side, sleeve_m, fore_m, skin_m):
    s = 1 if side == 'L' else -1
    sh = Vector((s * SHOULDER.x, SHOULDER.y, SHOULDER.z))
    prof = [(ARM_R * 0.7, 0.0), (ARM_R * 0.95, -0.012), (ARM_R, -0.03), (ARM_R * 0.97, -ARM_LEN * 0.5), (ARM_R * 0.92, -ARM_LEN), (ARM_R * 0.75, -ARM_LEN - 0.008)]
    o = lathe(f'ResidentArm.{side}', prof, sleeve_m, segs=20)
    o.data.materials.append(fore_m)
    for p in o.data.polygons:
        if p.center.z < -ARM_LEN * 0.5:
            p.material_index = 1
    hand = bpy.data.meshes.new(f'ResidentHand.{side}')
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1.0,
                              matrix=Matrix.Translation((0, -0.004, -ARM_LEN - 0.035)) @ Matrix.Diagonal((0.037, 0.034, 0.042, 1)))
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=1.0,
                              matrix=Matrix.Translation((-s * 0.028, -0.02, -ARM_LEN - 0.024)) @ Matrix.Diagonal((0.014, 0.014, 0.02, 1)))
    bm.to_mesh(hand)
    bm.free()
    h = link(bpy.data.objects.new(f'ResidentHand.{side}', hand))
    h.data.materials.append(skin_m)
    for p in h.data.polygons:
        p.use_smooth = True
    for ob in (o, h):
        ob.matrix_world = Matrix.Translation(sh) @ Matrix.Rotation(math.radians(-s * ARM_SPREAD), 4, 'Y')
        activate(ob)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
    return o, h


def legs(pants_m, shoes_m):
    out = [rounded_box('ResidentHips', (0.27, TORSO_D * 0.96, HIP_Z1 - HIP_Z0 + 0.01), (0, 0, (HIP_Z0 + HIP_Z1) / 2), pants_m, bevel=0.015)]
    for side, s in (('L', 1), ('R', -1)):
        out.append(rounded_box(f'ResidentLeg.{side}', (0.122, 0.14, LEG_H - 0.06), (s * 0.067, 0.004, 0.06 + (LEG_H - 0.06) / 2 - 0.005), pants_m, bevel=0.018))
        out.append(rounded_box(f'ResidentShoe.{side}', (0.128, 0.19, 0.075), (s * 0.067, -0.015, 0.0375), shoes_m, bevel=0.03))
    return out


def tiled_material(name, img, tiles):
    m = material(name, '#ffffff', rough=0.42, spec=0.45)
    nt = m.node_tree
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = img
    tx.interpolation = 'Linear'
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.name = 'Tile'
    mp.inputs['Scale'].default_value = (1, 1 / tiles, 1)
    mp.inputs['Location'].default_value = (0, (tiles - 1) / tiles, 0)
    nt.links.new(tc.outputs['UV'], mp.inputs['Vector'])
    nt.links.new(mp.outputs['Vector'], tx.inputs['Vector'])
    nt.links.new(tx.outputs['Color'], bsdf(m).inputs['Base Color'])
    return m


def set_tile(m, i, tiles):
    m.node_tree.nodes['Tile'].inputs['Location'].default_value = (0, (tiles - 1 - i) / tiles, 0)


def apply_look(outfit=0, expr='smile'):
    o = OUTFITS[outfit]
    set_tile(bpy.data.materials['ResidentTop'], outfit, len(OUTFITS))
    set_tile(bpy.data.materials['ResidentFace'], EXPRESSIONS.index(expr), len(EXPRESSIONS))
    for key, name in (('sleeve', 'ResidentSleeve'), ('fore', 'ResidentFore'), ('pants', 'ResidentPants'), ('shoes', 'ResidentShoes')):
        bsdf(bpy.data.materials[name]).inputs['Base Color'].default_value = srgb(o[key])


def build(with_rig=True):
    use_scene('Resident')
    reset_scene()
    for n in ('ResidentFace', 'ResidentTop'):
        if bpy.data.materials.get(n):
            bpy.data.materials.remove(bpy.data.materials[n])
    skin_m = material('ResidentSkin', SKIN, rough=0.45, spec=0.4)
    face_m = tiled_material('ResidentFace', face_atlas(), len(EXPRESSIONS))
    top_m = tiled_material('ResidentTop', torso_atlas(), len(OUTFITS))
    hair_m = material('ResidentHair', HAIR, rough=0.38, spec=0.5)
    sleeve_m = material('ResidentSleeve', OUTFITS[0]['sleeve'], rough=0.5, spec=0.4)
    fore_m = material('ResidentFore', OUTFITS[0]['fore'], rough=0.5, spec=0.4)
    pants_m = material('ResidentPants', OUTFITS[0]['pants'], rough=0.5, spec=0.4)
    shoes_m = material('ResidentShoes', OUTFITS[0]['shoes'], rough=0.45, spec=0.45)
    neck = lathe('ResidentNeck', [(0.05, TORSO_Z1 - 0.01), (0.05, NECK_Z1 + 0.01)], skin_m, segs=24)
    parts = [head(skin_m, face_m), hair(hair_m), torso(top_m), neck]
    for side in ('L', 'R'):
        parts += arm(side, sleeve_m, fore_m, skin_m)
    parts += legs(pants_m, shoes_m)
    apply_look(0, 'smile')
    info = {'tris': sum(tri_count(p) for p in parts)}
    if with_rig:
        armature, _ = rig(parts, [make_book(), make_phone()])
        info['actions'] = list(animate(armature))
    return info


HIP_J = Vector((0, 0, HIP_Z0 + 0.03))
NECK_J = Vector((0, 0, NECK_Z1 - 0.02))


def _arm_end(s, length):
    d = Matrix.Rotation(math.radians(-s * ARM_SPREAD), 3, 'Y') @ Vector((0, 0, -length))
    return Vector((s * SHOULDER.x, SHOULDER.y, SHOULDER.z)) + d


def bones():
    b = {
        'root': ((0, 0, 0), (0, 0, 0.2), None),
        'hips': (tuple(HIP_J), (0, 0, TORSO_Z0 + 0.04), 'root'),
        'torso': ((0, 0, TORSO_Z0), (0, 0, TORSO_Z1), 'hips'),
        'head': (tuple(NECK_J), (0, 0, HEAD_Z0 + HEAD_H), 'torso'),
    }
    for side, s in (('L', 1), ('R', -1)):
        b[f'arm.{side}'] = (tuple(_arm_end(s, 0)), tuple(_arm_end(s, ARM_LEN)), 'torso')
        b[f'hand.{side}'] = (tuple(_arm_end(s, ARM_LEN)), tuple(_arm_end(s, ARM_LEN + 0.06)), f'arm.{side}')
        b[f'leg.{side}'] = ((s * 0.067, 0, HIP_J.z), (s * 0.067, 0, 0.02), 'hips')
    return b


def part_bone(name):
    base = name.split('.')[0]
    side = name.split('.')[-1]
    return {'ResidentHead': 'head', 'ResidentHair': 'head', 'ResidentNeck': 'head', 'ResidentTorso': 'torso',
            'ResidentHips': 'hips', 'ResidentBook': 'torso', 'ResidentPhone': 'torso', 'ResidentArm': f'arm.{side}', 'ResidentHand': f'hand.{side}',
            'ResidentLeg': f'leg.{side}', 'ResidentShoe': f'leg.{side}'}[base]


def make_book():
    cover = material('ResidentBookCover', '#5fbbe9', rough=0.6, spec=0.3)
    paper = material('ResidentBookPaper', '#fbf8f1', rough=0.8, spec=0.2)
    c = Vector((0, -0.2, TORSO_Z0 + 0.2))
    halves = []
    for s in (-1, 1):
        o = rounded_box(f'BookHalf{s}', (0.11, 0.012, 0.15), (0, 0, 0), cover, bevel=0.004)
        pg = rounded_box(f'BookPage{s}', (0.1, 0.012, 0.14), (0, -0.006, 0), paper, bevel=0.003)
        for ob in (o, pg):
            ob.matrix_world = (Matrix.Translation(c) @ Matrix.Rotation(math.radians(55), 4, 'X') @ Matrix.Rotation(math.pi, 4, 'Z')
                               @ Matrix.Rotation(math.radians(-s * 20), 4, 'Z') @ Matrix.Translation((s * 0.053, 0, 0)))
            activate(ob)
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
        halves += [o, pg]
    activate(halves[0], halves[1:])
    bpy.ops.object.join()
    book = bpy.context.object
    book.name = book.data.name = 'ResidentBook'
    return book


def make_phone():
    body = rounded_box('ResidentPhone', (0.062, 0.009, 0.118), (0, 0, 0), material('ResidentPhoneBody', '#2f3440', rough=0.35, spec=0.6), bevel=0.004)
    screen = rounded_box('PhoneScreen', (0.054, 0.002, 0.108), (0, 0.0045, 0), material('ResidentPhoneScreen', '#d6ecf8', rough=0.2, spec=0.6, emission='#d6ecf8'), bevel=0.0)
    for ob in (body, screen):
        ob.matrix_world = Matrix.Translation((0, -0.215, TORSO_Z0 + 0.115)) @ Matrix.Rotation(math.radians(50), 4, 'X')
        activate(ob)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
    activate(body, [screen])
    bpy.ops.object.join()
    return bpy.context.object


def rig(parts, props):
    arm_data = bpy.data.armatures.new('ResidentRig')
    arm = link(bpy.data.objects.new('ResidentRig', arm_data))
    activate(arm)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    for name, (h, t, parent) in bones().items():
        b = eb.new(name)
        b.head, b.tail = h, t
        b.roll = 0
        if parent:
            b.parent = eb[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    arm_data.bones['root'].use_deform = False
    for p in parts + props:
        p.vertex_groups.new(name=part_bone(p.name)).add([v.index for v in p.data.vertices], 1.0, 'REPLACE')
    activate(parts[0], parts[1:])
    bpy.ops.object.join()
    body = bpy.context.object
    body.name = body.data.name = 'Resident'
    for o in (body, *props):
        o.parent = arm
        o.modifiers.new('Armature', 'ARMATURE').object = arm
    return arm, body


FPS = 30


def _s(t, k=1.0):
    return math.sin(2 * math.pi * t * k)


def _sym(arm=None, leg=None):
    p = {}
    if arm:
        p['arm.L'] = {'rot': arm[0]}
        p['arm.R'] = {'rot': arm[1]}
    if leg:
        p['leg.L'] = {'rot': leg[0]}
        p['leg.R'] = {'rot': leg[1]}
    return p


SIT = _sym(arm=((-12, 0, 0), (-12, 0, 0)), leg=((-90, 0, 0), (-90, 0, 0)))


def pose_idle(t):
    return {'torso': {'rot': (0, 0, 2 * _s(t))}, 'head': {'rot': (2 * _s(t, 2), 0, 4 * _s(t))},
            'arm.L': {'rot': (3 * _s(t), 0, 0)}, 'arm.R': {'rot': (-3 * _s(t), 0, 0)}}


def pose_walk(t):
    a = _s(t)
    return {'leg.L': {'rot': (-30 * a, 0, 0)}, 'leg.R': {'rot': (30 * a, 0, 0)},
            'arm.L': {'rot': (26 * a, 0, 0)}, 'arm.R': {'rot': (-26 * a, 0, 0)},
            'hips': {'loc': (0, 0, 0.014 * abs(math.cos(2 * math.pi * t)))}, 'torso': {'rot': (3, 0, 4 * a)},
            'head': {'rot': (0, 0, -3 * a)}}


def pose_run(t):
    a = _s(t)
    return {'leg.L': {'rot': (-45 * a, 0, 0)}, 'leg.R': {'rot': (45 * a, 0, 0)},
            'arm.L': {'rot': (50 * a, 0, 0)}, 'arm.R': {'rot': (-50 * a, 0, 0)},
            'hips': {'loc': (0, 0, 0.03 * abs(math.cos(2 * math.pi * t)))}, 'torso': {'rot': (10, 0, 6 * a)}}


def pose_sit(t):
    return merge(SIT, {'torso': {'rot': (0, 0, 2 * _s(t))}, 'head': {'rot': (3 * _s(t, 2), 0, 5 * _s(t))}})


def pose_type(t):
    tap = lambda k: 5 * max(0.0, _s(t, 4) if k else -_s(t, 4))
    return merge(SIT, {'arm.L': {'rot': (-72 + tap(1), 0, -9)}, 'arm.R': {'rot': (-72 + tap(0), 0, 9)},
                       'torso': {'rot': (6, 0, 0)}, 'head': {'rot': (8 + 2 * _s(t), 0, 3 * _s(t, 0.5))}})


def pose_read(t):
    turn = _ease((t - 0.7) / 0.08) * (1 - _ease((t - 0.82) / 0.08))
    return merge(SIT, {'arm.L': {'rot': (-58, 0, -22)}, 'arm.R': {'rot': (-58 - 10 * turn, 0, 22 - 30 * turn)},
                       'torso': {'rot': (4, 0, 0)}, 'head': {'rot': (16 + 2 * _s(t), 0, 4 * _s(t) - 6 * turn)}})


def pose_eat(t):
    up = _ease(min(1, t / 0.3)) * (1 - _ease((t - 0.6) / 0.3))
    return merge(SIT, {'arm.L': {'rot': (-60, 0, -8)}, 'arm.R': {'rot': (-60 - 75 * up, 0, 22 * up)},
                       'head': {'rot': (6 - 8 * up + 3 * up * _s(t, 6), 0, 0)}})


def pose_sleep(t):
    return {'root': {'rot': (-90, 0, 0)}, 'torso': {'loc': (0, 0, 0.004 * _s(t))}, 'head': {'rot': (0, 0, 12)},
            'arm.L': {'rot': (0, 4, 0)}, 'arm.R': {'rot': (0, -4, 0)}}


def pose_stretch(t):
    up = _ease(t / 0.35) * (1 - _ease((t - 0.75) / 0.25))
    return {'arm.L': {'rot': (-165 * up, -10 * up, 0)}, 'arm.R': {'rot': (-165 * up, 10 * up, 0)},
            'hips': {'loc': (0, 0, 0.025 * up)}, 'torso': {'rot': (-6 * up, 0, 0)}, 'head': {'rot': (-14 * up, 0, 0)}}


def pose_wave(t):
    return {'arm.R': {'rot': (0, 140 + 18 * _s(t, 2), 0)}, 'arm.L': {'rot': (4, 0, 0)},
            'head': {'rot': (0, -6, 6)}, 'torso': {'rot': (0, -3, 0)}}


def pose_phone(t):
    tap = 4 * max(0.0, _s(t, 3))
    return merge(SIT, {'arm.L': {'rot': (-50, 0, -25)}, 'arm.R': {'rot': (-50 + tap, 0, 25)},
                       'torso': {'rot': (5, 0, 0)}, 'head': {'rot': (22 + 2 * _s(t), 0, 3 * _s(t, 0.5))}})


def pose_sitstretch(t):
    up = _ease(t / 0.35) * (1 - _ease((t - 0.7) / 0.3))
    return merge(SIT, {'arm.L': {'rot': (-165 * up, -10 * up, 0)}, 'arm.R': {'rot': (-165 * up, 10 * up, 0)},
                       'torso': {'rot': (-6 * up, 0, 0)}, 'head': {'rot': (-14 * up, 0, 0)}})


def pose_sitwave(t):
    return merge(SIT, {'arm.R': {'rot': (0, 140 + 18 * _s(t, 2), 0)}, 'arm.L': {'rot': (-12, 0, 0)},
                       'head': {'rot': (0, -6, 6)}})


def pose_pet(t):
    pat = 0.5 - 0.5 * math.cos(2 * math.pi * t * 2)
    return merge(SIT, {'arm.R': {'rot': (-82 + 12 * pat, 0, 6)}, 'arm.L': {'rot': (-15, -12, 0)},
                       'torso': {'rot': (10, 0, 4)}, 'head': {'rot': (14, 0, 6 + 3 * _s(t))}})


def pose_gaze(t):
    return merge(SIT, {'arm.L': {'rot': (28, -8, 0)}, 'arm.R': {'rot': (28, 8, 0)},
                       'torso': {'rot': (-6, 0, 2 * _s(t))}, 'head': {'rot': (-16 + 3 * _s(t, 0.5), 0, 6 * _s(t))}})


def _bump(t, a, b, edge=0.08):
    return _ease((t - a) / edge) * (1 - _ease((t - b + edge) / edge))


def pose_browse(t):
    high, mid = _bump(t, 0.1, 0.38), _bump(t, 0.58, 0.86)
    return {'arm.R': {'rot': (-150 * high - 95 * mid, 0, 0)}, 'arm.L': {'rot': (6 * _s(t), 0, 0)},
            'hips': {'loc': (0, 0, 0.02 * high)}, 'torso': {'rot': (-3 * high + 4 * mid, 0, 3 * _s(t))},
            'head': {'rot': (-20 * high + 8 * mid + 3 * _s(t, 2), 0, 10 * _s(t, 0.5))}}


THROW_RELEASE = 0.45


def pose_throw(t):
    wind = _ease(t / 0.3) * (1 - _ease((t - 0.3) / 0.15))
    swing = _ease((t - 0.3) / 0.15) * (1 - _ease((t - 0.6) / 0.4))
    return {'arm.R': {'rot': (70 * wind - 150 * swing, 0, 0)}, 'arm.L': {'rot': (-30 * wind + 20 * swing, 0, 0)},
            'torso': {'rot': (-6 * wind + 10 * swing, 0, 12 * wind - 14 * swing)},
            'leg.L': {'rot': (-14 * swing, 0, 0)}, 'leg.R': {'rot': (10 * swing, 0, 0)},
            'head': {'rot': (-6 * wind, 0, 0)}}


ANIMS = {
    'idle': (90, pose_idle), 'walk': (20, pose_walk), 'run': (14, pose_run), 'sit': (90, pose_sit),
    'type': (30, pose_type), 'read': (150, pose_read), 'eat': (60, pose_eat), 'sleep': (120, pose_sleep),
    'stretch': (60, pose_stretch), 'wave': (30, pose_wave), 'throw': (30, pose_throw),
    'phone': (90, pose_phone), 'sitstretch': (70, pose_sitstretch), 'sitwave': (30, pose_sitwave), 'pet': (60, pose_pet),
    'gaze': (150, pose_gaze), 'browse': (150, pose_browse),
}


def animate(arm):
    from dog import _bake
    bpy.context.scene.render.fps = FPS
    for a in list(bpy.data.actions):
        if a.name.startswith('Res_') and a.name[4:] not in ANIMS:
            bpy.data.actions.remove(a)
    return {n: _bake(arm, 'Res_' + n, f, fn).name for n, (f, fn) in ANIMS.items()}


def show(name, frame):
    arm = bpy.data.objects['ResidentRig']
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.scale = (1, 1, 1)
    arm.animation_data.action = bpy.data.actions['Res_' + name]
    bpy.data.objects['ResidentBook'].hide_render = name != 'read'
    bpy.data.objects['ResidentPhone'].hide_render = name != 'phone'
    bpy.context.scene.frame_set(frame)
