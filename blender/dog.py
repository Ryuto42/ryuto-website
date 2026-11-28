import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from common import TEX, activate, apply_modifiers, bsdf, link, material, reset_scene, srgb, tri_count

MAIN = '#80391c'
TOP = '#9a4f29'
FACE = '#8f4523'
EAR = '#6c2e17'
NOSE = '#b56e6c'
MIZU = '#5fbbe9'
FPS = 30

K = 1 / 0.575
HEAD_PIVOT = Vector((0, -0.07, 0.2))
HEAD_SCALE = 0.88
FEATURE_SCALE = HEAD_SCALE / 0.93
BODY_SCALE = 1.05
MUZZLE_C = Vector((0, -0.162, 0.226))
FEATURES = {'eye_x': 0.041, 'eye_z': 0.277, 'eye_r': 0.0125, 'nose_z': 0.243, 'nose_s': 0.85, 'mouth_z': 0.223}


def hz(z):
    return HEAD_PIVOT.z + (z - HEAD_PIVOT.z) * HEAD_SCALE


def proportion(blobs, all_head=False):
    out = []
    for kind, co, r, size, rot in blobs:
        co = Vector(co)
        if all_head or co.z > 0.195:
            co = HEAD_PIVOT + (co - HEAD_PIVOT) * HEAD_SCALE
            if co.z > 0.31:
                co.z -= 0.006
            r *= HEAD_SCALE
        else:
            r *= BODY_SCALE
        out.append((kind, tuple(co), r, size, rot))
    return out

BODY = [
    ('BALL', (0, -0.07, 0.255), 0.088, None, None),
    ('BALL', (0.053, -0.072, 0.236), 0.078, None, None),
    ('BALL', (-0.053, -0.072, 0.236), 0.078, None, None),
    ('BALL', (0, -0.066, 0.284), 0.064, None, None),
    ('BALL', (0.05, -0.07, 0.276), 0.052, None, None),
    ('BALL', (-0.05, -0.07, 0.276), 0.052, None, None),
    ('BALL', tuple(MUZZLE_C), 0.036, None, None),
    ('BALL', (0.034, -0.154, 0.227), 0.035, None, None),
    ('BALL', (-0.034, -0.154, 0.227), 0.035, None, None),
    ('BALL', (0.026, -0.152, 0.21), 0.029, None, None),
    ('BALL', (-0.026, -0.152, 0.21), 0.029, None, None),
    ('BALL', (0, -0.152, 0.205), 0.027, None, None),
    ('BALL', (0, -0.08, 0.174), 0.045, None, None),
    ('BALL', (0, -0.118, 0.196), 0.026, None, None),
    ('BALL', (0.032, -0.08, 0.184), 0.039, None, None),
    ('BALL', (-0.032, -0.08, 0.184), 0.039, None, None),
    ('BALL', (0, -0.074, 0.142), 0.047, None, None),
    ('BALL', (0.03, -0.068, 0.145), 0.04, None, None),
    ('BALL', (-0.03, -0.068, 0.145), 0.04, None, None),
    ('BALL', (0, -0.055, 0.175), 0.055, None, None),
    ('BALL', (0, -0.045, 0.13), 0.062, None, None),
    ('ELLIPSOID', (0, 0.03, 0.12), 0.06, (1.0, 1.4, 1.0), None),
    ('BALL', (0, 0.09, 0.12), 0.058, None, None),
    ('BALL', (0, 0.13, 0.15), 0.02, None, None),
    ('BALL', (0, 0.145, 0.19), 0.03, None, None),
    ('BALL', (0, 0.137, 0.216), 0.022, None, None),
]
LEGS = [(0.04, -0.045), (-0.04, -0.045), (0.045, 0.1), (-0.045, 0.1)]


def ear_blobs(s):
    return [
        ('ELLIPSOID', (s * 0.108, -0.088, 0.228), 0.066, (0.52, 0.8, 1.05), (0, s * 12, 0)),
        ('ELLIPSOID', (s * 0.12, -0.09, 0.168), 0.046, (0.7, 1.0, 0.8), (0, s * 16, 0)),
        ('BALL', (s * 0.124, -0.112, 0.156), 0.026, None, None),
        ('BALL', (s * 0.126, -0.07, 0.158), 0.025, None, None),
        ('BALL', (s * 0.09, -0.082, 0.292), 0.033, None, None),
    ]


def _blob(name, elements):
    mb = bpy.data.metaballs.new(name)
    mb.resolution = 0.004
    mb.render_resolution = 0.004
    mb.threshold = 0.6
    obj = link(bpy.data.objects.new(name, mb))
    for kind, co, r, size, rot in elements:
        e = mb.elements.new(type=kind)
        e.co = co
        e.radius = r * K
        e.stiffness = 2.0
        if size:
            e.size_x, e.size_y, e.size_z = size
        if rot:
            e.rotation = Matrix.Rotation(math.radians(rot[1]), 3, 'Y').to_quaternion() @ Matrix.Rotation(math.radians(rot[0]), 3, 'X').to_quaternion()
    activate(obj)
    bpy.context.view_layer.update()
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    o.name = o.data.name = name
    return o


def smooth_mesh(obj, target):
    rm = obj.modifiers.new('Remesh', 'REMESH')
    rm.mode = 'VOXEL'
    rm.voxel_size = 0.0025
    tex = bpy.data.textures.get('DogFluff') or bpy.data.textures.new('DogFluff', 'CLOUDS')
    tex.noise_scale = 0.014
    d = obj.modifiers.new('Fluff', 'DISPLACE')
    d.texture = tex
    d.texture_coords = 'GLOBAL'
    d.strength = 0.003
    sm = obj.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.7
    sm.iterations = 6
    apply_modifiers(obj)
    dec = obj.modifiers.new('Decimate', 'DECIMATE')
    dec.ratio = min(1.0, target / max(1, tri_count(obj)))
    apply_modifiers(obj)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def boucle(obj, r=0.009, embed=0.42, target=14000, seed=1, voxel=0.002):
    import random
    import bmesh
    rng = random.Random(seed)
    me = obj.data
    me.calc_loop_triangles()
    tris = list(me.loop_triangles)
    cum = np.cumsum([t.area for t in tris])
    total = float(cum[-1])
    grid, pts, cell = {}, [], r * 2.5
    for _ in range(int(total / (r * 0.5) ** 2)):
        t = tris[int(np.searchsorted(cum, rng.random() * total))]
        a, b, c = (me.vertices[i].co for i in t.vertices)
        u, v = rng.random(), rng.random()
        if u + v > 1:
            u, v = 1 - u, 1 - v
        p = a + (b - a) * u + (c - a) * v
        rr = r * rng.uniform(0.8, 1.2)
        key = tuple(int(math.floor(x / cell)) for x in p)
        near = (q for dx in (-1, 0, 1) for dy in (-1, 0, 1) for dz in (-1, 0, 1)
                for q in grid.get((key[0] + dx, key[1] + dy, key[2] + dz), ()))
        if any((p - q).length < (rr + rq) * 0.7 for q, rq in near):
            continue
        grid.setdefault(key, []).append((p, rr))
        pts.append((p, Vector(t.normal), rr))
    bm = bmesh.new()
    for p, n, rr in pts:
        rot = n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        m = Matrix.Translation(p - n * rr * embed) @ rot @ Matrix.Diagonal((rr, rr, rr * 0.8, 1))
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0, matrix=m)
    cm = bpy.data.meshes.new(obj.name + 'Boucle')
    bm.to_mesh(cm)
    bm.free()
    bo = link(bpy.data.objects.new(obj.name + 'Boucle', cm))
    activate(obj, [bo])
    bpy.ops.object.join()
    rm = obj.modifiers.new('Remesh', 'REMESH')
    rm.mode = 'VOXEL'
    rm.voxel_size = voxel
    sm = obj.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.5
    sm.iterations = 2
    apply_modifiers(obj)
    dec = obj.modifiers.new('Decimate', 'DECIMATE')
    dec.ratio = min(1.0, target / max(1, tri_count(obj)))
    apply_modifiers(obj)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def build_fur():
    body = proportion(BODY)
    for x, y in LEGS:
        body.append(('CAPSULE', (x, y, 0.065), 0.0285, (0.035, 1, 1), (0, 90, 0)))
        body.append(('BALL', (x * 1.04, y - 0.008, 0.024), 0.031, None, None))
    fur = boucle(smooth_mesh(_blob('DogFur', body), 40000), r=0.0068, embed=0.32, target=22000, voxel=0.0016)
    ears = [boucle(smooth_mesh(_blob(f'DogEar.{"L" if s > 0 else "R"}', proportion(ear_blobs(s), all_head=True)), 12000), r=0.0064, embed=0.32, target=4500, seed=7 + i, voxel=0.0016)
            for i, s in enumerate((1, -1))]
    return fur, ears


def _save_image(name, rgba, color=True):
    h, w = rgba.shape[:2]
    os.makedirs(TEX, exist_ok=True)
    img = bpy.data.images.get(name)
    if img and tuple(img.size) != (w, h):
        bpy.data.images.remove(img)
        img = None
    img = img or bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    img.pixels.foreach_set(rgba[::-1].astype(np.float32).ravel())
    img.filepath_raw = os.path.join(TEX, name + '.png')
    img.file_format = 'PNG'
    img.save()
    return img


CURL_MEAN = 1.0


def curl_maps(size=1024, across=7.0, seed=3):
    rng = np.random.default_rng(seed)
    rc = size / across / 2
    pts = np.empty((0, 2))
    for p in rng.uniform(0, size, (6000, 2)):
        d = (pts - p + size / 2) % size - size / 2
        if not len(pts) or np.hypot(d[:, 0], d[:, 1]).min() > rc * 0.95:
            pts = np.vstack([pts, p])
    h = np.zeros((size, size), np.float32)
    win = int(rc * 1.5)
    oy, ox = np.mgrid[-win:win + 1, -win:win + 1].astype(np.float32)
    for cx, cy in pts:
        turns = rng.uniform(1.1, 1.7)
        a0 = rng.uniform(0, 6.283)
        spin = rng.choice((-1, 1))
        r_out = rc * rng.uniform(0.7, 1.15)
        squash = rng.uniform(0.75, 1.0)
        tilt = rng.uniform(0, 6.283)
        n_seg = int(30 * turns)
        t = np.linspace(0, 1, n_seg)
        ang = a0 + spin * t * turns * 6.283
        rad = r_out * (1 - 0.85 * t) * (1 + 0.08 * np.sin(t * 17 + a0))
        lx, ly = rad * np.cos(ang), rad * np.sin(ang) * squash
        px = lx * np.cos(tilt) - ly * np.sin(tilt) + cx % 1
        py = lx * np.sin(tilt) + ly * np.cos(tilt) + cy % 1
        lift = 0.5 + 0.5 * np.sin(np.pi * np.clip(t * 1.25, 0, 1))
        tile = np.zeros_like(ox)
        for strand in range(3):
            off = (strand - 1) * rc * 0.15
            w = rc * 0.19 * (1 - 0.3 * t)
            qx = px + off * np.cos(ang)
            qy = py + off * np.sin(ang)
            for k in range(n_seg - 1):
                ax, ay = qx[k], qy[k]
                vx, vy = qx[k + 1] - ax, qy[k + 1] - ay
                u = np.clip(((ox - ax) * vx + (oy - ay) * vy) / (vx * vx + vy * vy + 1e-6), 0, 1)
                d = np.hypot(ox - ax - u * vx, oy - ay - u * vy) / w[k]
                tube = np.sqrt(np.clip(1 - d * d, 0, None))
                np.maximum(tile, (0.3 + 0.7 * lift[k]) * tube * (0.9 + 0.1 * strand % 2), out=tile)
        ys = (np.arange(-win, win + 1) + int(cy)) % size
        xs = (np.arange(-win, win + 1) + int(cx)) % size
        sub = h[np.ix_(ys, xs)]
        h[np.ix_(ys, xs)] = np.maximum(sub, tile * rng.uniform(0.75, 1.0))
    h = np.maximum(h, 0.25 + 0.1 * rng.random((size, size), np.float32))

    fy = np.fft.fftfreq(size)[:, None]
    fx = np.fft.rfftfreq(size)[None, :]
    blur = lambda a, r: np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * r) ** 2 * (fx * fx + fy * fy)), s=a.shape).astype(np.float32)
    cav = np.clip(blur(h, rc * 0.35) - h + 0.25, 0, 1)
    shade = np.clip(0.6 + 0.4 * blur(h, 1.2) - 0.25 * cav, 0.45, 1.0)
    shade /= shade.max()
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 4.0
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 4.0
    n = np.stack([-gx, gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    one = np.ones((size, size, 1), np.float32)
    normal = np.concatenate([n * 0.5 + 0.5, one], -1)
    gray = np.concatenate([np.repeat(shade[..., None], 3, -1), one], -1)
    global CURL_MEAN
    CURL_MEAN = float((shade ** 2.2).mean())
    return _save_image('curl_normal', normal, color=False), _save_image('curl_shade', gray)


def surface_point(obj, origin, direction):
    bvh = BVHTree.FromObject(obj, bpy.context.evaluated_depsgraph_get())
    loc, nor, _, _ = bvh.ray_cast(Vector(origin), Vector(direction).normalized())
    return loc, nor


def ellipsoid(name, loc, scale, mat, rot=None, segs=18, rings=10):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=1, location=loc)
    o = bpy.context.object
    o.name = o.data.name = name
    o.scale = scale
    if rot is not None:
        o.rotation_euler = rot
    o.data.materials.append(mat)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def unwrap(obj, tile_m=0.045):
    activate(obj)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0.004, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    me = obj.data
    uv = me.uv_layers.active.data
    uv_area = 0.0
    for p in me.polygons:
        pts = [uv[i].uv for i in p.loop_indices]
        for i in range(1, len(pts) - 1):
            e1, e2 = pts[i] - pts[0], pts[i + 1] - pts[0]
            uv_area += abs(e1.x * e2.y - e1.y * e2.x) / 2
    k = math.sqrt(sum(p.area for p in me.polygons) / max(uv_area, 1e-9)) / tile_m
    for d in uv:
        d.uv = d.uv * k


def fur_material(maps):
    nimg, simg = maps
    old = bpy.data.materials.get('DogFur')
    if old:
        bpy.data.materials.remove(old)
    m = material('DogFur', '#ffffff', rough=0.78, sheen=0.25, sheen_tint='#e9a27c', spec=0.3)
    nt = m.node_tree
    p = bsdf(m)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    ca = nt.nodes.new('ShaderNodeVertexColor')
    ca.layer_name = 'Col'
    st = nt.nodes.new('ShaderNodeTexImage')
    st.image = simg
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = 1.0
    sock = lambda ss, n: next(x for x in ss if x.name == n and x.type == 'RGBA')
    nt.links.new(tc.outputs['UV'], st.inputs['Vector'])
    nt.links.new(st.outputs['Color'], sock(mix.inputs, 'A'))
    nt.links.new(ca.outputs['Color'], sock(mix.inputs, 'B'))
    nt.links.new(sock(mix.outputs, 'Result'), p.inputs['Base Color'])
    tx = nt.nodes.new('ShaderNodeTexImage')
    tx.image = nimg
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = 1.0
    nt.links.new(tc.outputs['UV'], tx.inputs['Vector'])
    nt.links.new(tx.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    return m


def front_hit(obj, x, z):
    loc, nor = surface_point(obj, (x, -0.6, z), (0, 1, 0))
    return loc, nor


def surface_curve(fur, name, pts2d, color, bevel=0.001):
    pts = [front_hit(fur, x, z)[0] - Vector((0, 0.0004, 0)) for x, z in pts2d]
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = bevel
    cu.bevel_resolution = 2
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts):
        p.co = (*co, 1)
    o = link(bpy.data.objects.new(name, cu))
    activate(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    o.data.materials.append(material(name.split('.')[0], color, rough=0.6))
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def mouth_curve(fur, z0, w=0.0105):
    stem = surface_curve(fur, 'DogMouth', [(0, z0 + 0.0085 - 0.0085 * i / 8) for i in range(9)], '#4a2219')
    lip = surface_curve(fur, 'DogMouth.lip', [(x, z0 - 0.0032 * (abs(x) / w) ** 1.3) for x in (-w + 2 * w * i / 20 for i in range(21))], '#4a2219')
    activate(stem, [lip])
    bpy.ops.object.join()
    return stem


def lid_curve(fur, side, cx, cz, w=0.0105):
    pts = [(cx + x, cz - 0.0035 * (1 - (x / w) ** 2)) for x in (-w + 2 * w * i / 16 for i in range(17))]
    return surface_curve(fur, f'DogLid.{side}', pts, '#3a1a14', bevel=0.0011)


def face(fur):
    eye_m = material('DogEye', '#0d0807', rough=0.05, spec=1.0)
    shine_m = material('DogEyeShine', '#ffffff', rough=0.3, emission='#ffffff')
    nose_m = material('DogNose', NOSE, rough=0.22, spec=0.8)
    parts = []
    for s in (1, -1):
        side = 'L' if s > 0 else 'R'
        loc, _ = front_hit(fur, s * FEATURES['eye_x'] * FEATURE_SCALE, hz(FEATURES['eye_z']))
        r = FEATURES['eye_r'] * FEATURE_SCALE
        c = loc + Vector((0, r * 0.3, 0))
        parts.append(ellipsoid(f'DogEye.{side}', c, (r, r * 0.75, r * 1.08), eye_m, segs=20, rings=12))
        hl = c + Vector((-0.003, -r * 0.7, r * 0.42))
        parts.append(ellipsoid(f'DogShine.{side}', hl, (0.0019, 0.0012, 0.002), shine_m, segs=10, rings=5))
        parts.append(lid_curve(fur, side, c.x, c.z, w=0.0105 * FEATURE_SCALE))
    loc, _ = front_hit(fur, 0, hz(FEATURES['nose_z']))
    ns = FEATURES['nose_s'] * FEATURE_SCALE
    nose = ellipsoid('DogNose', loc + Vector((0, 0.002, 0.0)), (0.0125 * ns, 0.009 * ns, 0.0092 * ns), nose_m, rot=(math.radians(-12), 0, 0))
    cz = sum((v.co.z for v in nose.data.vertices), 0.0) / len(nose.data.vertices)
    for v in nose.data.vertices:
        t = _sm(0.006, -0.009, v.co.z - cz)
        v.co.x *= 1 - 0.35 * t
    parts.append(nose)
    parts.append(mouth_curve(fur, hz(FEATURES['mouth_z']), w=0.0105 * FEATURE_SCALE))
    return parts


def collar(fur, center=(0, -0.06, 0.18), tilt=16, n_pts=64, inset=-0.002):
    c = Vector(center)
    t = math.radians(tilt)
    n = Vector((0, -math.sin(t), math.cos(t)))
    fwd = Vector((0, -math.cos(t), -math.sin(t)))
    side = n.cross(fwd).normalized()
    bvh = BVHTree.FromObject(fur, bpy.context.evaluated_depsgraph_get())
    dirs, dist = [], []
    for i in range(n_pts):
        a = 2 * math.pi * i / n_pts
        d = (fwd * math.cos(a) + side * math.sin(a)).normalized()
        hit = bvh.ray_cast(c, d)[0]
        dirs.append(d)
        dist.append((hit - c).length if hit else 0.06)
    k = 3
    smooth = [sum(dist[(i + j) % n_pts] for j in range(-k, k + 1)) / (2 * k + 1) for i in range(n_pts)]
    cu = bpy.data.curves.new('DogCollar', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 0.0065
    cu.bevel_resolution = 3
    sp = cu.splines.new('NURBS')
    sp.points.add(n_pts - 1)
    for p, d, r in zip(sp.points, dirs, smooth):
        p.co = (*(c + d * (r - inset)), 1)
    sp.use_cyclic_u = True
    sp.order_u = 4
    sp.resolution_u = 2
    ring = link(bpy.data.objects.new('DogCollar', cu))
    activate(ring)
    bpy.ops.object.convert(target='MESH')
    ring = bpy.context.object
    ring.name = ring.data.name = 'DogCollar'
    ring.data.materials.append(material('DogCollar', MIZU, rough=0.45, spec=0.5))
    for p in ring.data.polygons:
        p.use_smooth = True
    return [ring]


def _sm(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def paint(fur, ears, aos):
    import random
    main, top, face_c, ear = (Vector(srgb(c)[:3]) for c in (MAIN, TOP, FACE, EAR))
    eyes = Vector((0, -0.145, hz(0.258)))
    rng = random.Random(4)

    def fur_col(p):
        col = main.lerp(top, _sm(0.3, 0.37, p.z) * 0.85)
        col = col.lerp(face_c, _sm(0.06, 0.03, (p - eyes).length) * 0.6)
        return col.lerp(main * 0.85, _sm(0.04, 0.01, p.z) * 0.6)

    def ear_col(p):
        return ear.lerp(main, _sm(0.27, 0.31, p.z))

    for o, fn in ((fur, fur_col), *((e, ear_col) for e in ears)):
        me = o.data
        attr = me.color_attributes['Col']
        ao = aos[o.name]
        ao_sum = [0.0] * len(me.vertices)
        ao_n = [0] * len(me.vertices)
        for li, lp in enumerate(me.loops):
            ao_sum[lp.vertex_index] += ao[li]
            ao_n[lp.vertex_index] += 1
        per_v = {v.index: fn(v.co) / CURL_MEAN * (0.95 + 0.1 * rng.random()) * (0.55 + 0.45 * ao_sum[v.index] / max(1, ao_n[v.index]))
                 for v in me.vertices}
        for li, lp in enumerate(me.loops):
            c = per_v[lp.vertex_index]
            attr.data[li].color = (c.x, c.y, c.z, 1.0)


BONES = {
    'root': ((0, 0, 0), (0, 0.08, 0), None),
    'hips': ((0, 0.1, 0.12), (0, 0.02, 0.12), 'root'),
    'spine': ((0, 0.02, 0.12), (0, -0.04, 0.13), 'hips'),
    'chest': ((0, -0.04, 0.13), (0, -0.055, 0.17), 'spine'),
    'neck': ((0, -0.055, 0.17), (0, -0.065, 0.21), 'chest'),
    'head': ((0, -0.065, 0.21), (0, -0.065, 0.35), 'neck'),
    'jaw': ((0, -0.15, 0.212), (0, -0.19, 0.205), 'head'),
    'tail': ((0, 0.125, 0.145), (0, 0.142, 0.22), 'hips'),
}
for _side, _sx in (('L', 1), ('R', -1)):
    BONES[f'ear.{_side}'] = (tuple(HEAD_PIVOT + (Vector((0.1 * _sx, -0.086, 0.29)) - HEAD_PIVOT) * FEATURE_SCALE),
                             tuple(HEAD_PIVOT + (Vector((0.12 * _sx, -0.092, 0.16)) - HEAD_PIVOT) * FEATURE_SCALE), 'head')
    BONES[f'arm.{_side}'] = ((0.04 * _sx, -0.045, 0.11), (0.04 * _sx, -0.045, 0.06), 'chest')
    BONES[f'paw.{_side}'] = ((0.04 * _sx, -0.045, 0.06), (0.042 * _sx, -0.053, 0.01), f'arm.{_side}')
    BONES[f'thigh.{_side}'] = ((0.045 * _sx, 0.1, 0.11), (0.045 * _sx, 0.102, 0.06), 'hips')
    BONES[f'shin.{_side}'] = ((0.045 * _sx, 0.102, 0.06), (0.047 * _sx, 0.095, 0.01), f'thigh.{_side}')


def part_bone(name):
    if name.startswith(('DogEye', 'DogShine')):
        return 'eye.' + name[-1]
    if name.startswith('DogLid'):
        return 'lid.' + name[-1]
    return {'DogNose': 'head', 'DogMouth': 'jaw', 'DogTongue': 'jaw', 'DogCollar': 'neck'}[name]


def bake_ao(objs):
    scn = bpy.context.scene
    prev = scn.render.engine
    scn.render.engine = 'CYCLES'
    scn.cycles.samples = 48
    scn.cycles.device = 'CPU'
    scn.render.bake.target = 'VERTEX_COLORS'
    aos = {}
    for o in objs:
        me = o.data
        attr = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
        me.color_attributes.active_color = attr
        activate(o)
        bpy.ops.object.bake(type='AO')
        aos[o.name] = [attr.data[i].color[0] for i in range(len(attr.data))]
    scn.render.engine = prev
    return aos


def center_of(obj):
    vs = [obj.matrix_world @ v.co for v in obj.data.vertices]
    return sum(vs, Vector()) / len(vs)


def make_armature(parts):
    for side in ('L', 'R'):
        c = center_of(next(p for p in parts if p.name == f'DogEye.{side}'))
        BONES[f'eye.{side}'] = (tuple(c), tuple(c + Vector((0, -0.02, 0))), 'head')
        BONES[f'lid.{side}'] = (tuple(c), tuple(c + Vector((0, -0.02, 0))), 'head')
    arm_data = bpy.data.armatures.new('DogRig')
    arm = link(bpy.data.objects.new('DogRig', arm_data))
    activate(arm)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    for name, (h, t, parent) in BONES.items():
        b = eb.new(name)
        b.head, b.tail = h, t
        b.roll = 0
        if parent:
            b.parent = eb[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    arm_data.bones['root'].use_deform = False
    return arm


def _smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def rig(fur, ears, parts):
    arm = make_armature(parts)
    skip = ('root', 'jaw', 'eye.L', 'eye.R', 'lid.L', 'lid.R', 'ear.L', 'ear.R')
    for n in skip:
        arm.data.bones[n].use_deform = False
    activate(arm, [fur])
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    for n in skip[1:]:
        arm.data.bones[n].use_deform = True
    fur.modifiers.clear()
    fur.parent = None

    for e in ears:
        side = e.name.split('.')[-1][0]
        ge = e.vertex_groups.new(name=f'ear.{side}')
        gh = e.vertex_groups.new(name='head')
        for v in e.data.vertices:
            w = _smooth(HEAD_PIVOT.z + 0.09 * FEATURE_SCALE, HEAD_PIVOT.z + 0.045 * FEATURE_SCALE, v.co.z)
            ge.add([v.index], w, 'REPLACE')
            gh.add([v.index], 1 - w, 'REPLACE')
    for p in parts:
        p.vertex_groups.new(name=part_bone(p.name)).add([v.index for v in p.data.vertices], 1.0, 'REPLACE')
        while p.data.uv_layers:
            p.data.uv_layers.remove(p.data.uv_layers[0])
    activate(fur, ears + parts)
    bpy.ops.object.join()
    fur.name = fur.data.name = 'Dog'
    fur.parent = arm
    fur.modifiers.new('Armature', 'ARMATURE').object = arm
    return arm, fur


def _q(arm, bone, rx=0.0, ry=0.0, rz=0.0):
    B = arm.data.bones[bone].matrix_local.to_3x3()
    R = Matrix.Rotation(math.radians(rz), 3, 'Z') @ Matrix.Rotation(math.radians(ry), 3, 'Y') @ Matrix.Rotation(math.radians(rx), 3, 'X')
    return (B.inverted() @ R @ B).to_quaternion()


def _loc(arm, bone, dx=0.0, dy=0.0, dz=0.0):
    return arm.data.bones[bone].matrix_local.to_3x3().inverted() @ Vector((dx, dy, dz))


def _bake(arm, name, frames, pose_fn, step=2):
    act = bpy.data.actions.get(name)
    if act:
        bpy.data.actions.remove(act)
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = act
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    fs = list(range(0, frames + 1, step))
    if fs[-1] != frames:
        fs.append(frames)
    poses = {f: pose_fn(f / frames) for f in fs}
    eps = 1e-5

    def used(bone, key):
        for pose in poses.values():
            r = pose.get(bone, {})
            if key == 'scale':
                if any(abs(v - 1) > eps for v in _vec3(r.get('scale', _default_scale(bone)))):
                    return True
            elif any(abs(v) > eps for v in r.get(key, (0, 0, 0))):
                return True
        return False

    keys = {pb.name: [k for k in ('rot', 'loc', 'scale') if used(pb.name, k)] for pb in arm.pose.bones}
    prop = {'rot': 'rotation_quaternion', 'loc': 'location', 'scale': 'scale'}
    for f in fs:
        pose = poses[f]
        for pb in arm.pose.bones:
            r = pose.get(pb.name, {})
            pb.rotation_quaternion = _q(arm, pb.name, *r.get('rot', (0, 0, 0)))
            pb.location = _loc(arm, pb.name, *r.get('loc', (0, 0, 0)))
            pb.scale = _vec3(r.get('scale', _default_scale(pb.name)))
            for k in keys[pb.name]:
                pb.keyframe_insert(prop[k], frame=f)
    act.frame_range = (0, frames)
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)
    return act


LID_HIDDEN = 0.01


def _default_scale(bone):
    return LID_HIDDEN if bone.startswith('lid.') else 1.0


def _vec3(v):
    return (v, v, v) if isinstance(v, (int, float)) else tuple(v)


def _ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def lerp_pose(a, b, t):
    out = {}
    for bone in set(a) | set(b):
        pa, pb_ = a.get(bone, {}), b.get(bone, {})
        d = {}
        for k, zero in (('rot', (0, 0, 0)), ('loc', (0, 0, 0))):
            va, vb = pa.get(k, zero), pb_.get(k, zero)
            d[k] = tuple(x + (y - x) * t for x, y in zip(va, vb))
        sa, sb = _vec3(pa.get('scale', _default_scale(bone))), _vec3(pb_.get('scale', _default_scale(bone)))
        d['scale'] = tuple(x + (y - x) * t for x, y in zip(sa, sb))
        out[bone] = d
    return out


def merge(*poses):
    out = {}
    for p in poses:
        for bone, d in p.items():
            out.setdefault(bone, {}).update(d)
    return out


def eyes(closed):
    squash = max(LID_HIDDEN, 1 - closed)
    k = 1 - (1 - LID_HIDDEN) * _smooth(0.7, 0.95, closed)
    lid = LID_HIDDEN + (1 - LID_HIDDEN) * _smooth(0.55, 0.9, closed)
    return {f'eye.{s}': {'scale': (k, k, squash)} for s in 'LR'} | {f'lid.{s}': {'scale': lid} for s in 'LR'}


def _blink(t, at, width=0.05):
    d = abs(t - at)
    return _smooth(width, 0, d) if d < width else 0.0


def pose_idle(t):
    w = 2 * math.pi * t
    return merge({
        'spine': {'rot': (0.8 * math.sin(w), 0, 0)},
        'chest': {'rot': (-1.2 * math.sin(w), 0, 0)},
        'neck': {'rot': (0, 0, 3 * math.sin(w))},
        'head': {'rot': (2 * math.sin(w + 1), 7 * math.sin(w), 0)},
        'ear.L': {'rot': (0, -4 * math.sin(w + 0.6), 0)},
        'ear.R': {'rot': (0, -4 * math.sin(w + 0.6), 0)},
        'tail': {'rot': (0, 0, 16 * math.sin(2 * w))},
    }, eyes(_blink(t, 0.72)))


def pose_walk(t):
    w = 2 * math.pi * t

    def leg(upper, lower, ph, bend):
        lift = max(0.0, math.cos(w + ph))
        return {upper: {'rot': (28 * math.sin(w + ph), 0, 0)}, lower: {'rot': (bend * 40 * lift, 0, 0)}}

    pose = {}
    pose.update(leg('arm.L', 'paw.L', 0, 1))
    pose.update(leg('thigh.R', 'shin.R', 0, -1))
    pose.update(leg('arm.R', 'paw.R', math.pi, 1))
    pose.update(leg('thigh.L', 'shin.L', math.pi, -1))
    pose['hips'] = {'loc': (0, 0, 0.005 * math.cos(2 * w)), 'rot': (0, 3 * math.sin(w), 0)}
    pose['chest'] = {'rot': (0, -3 * math.sin(w), 0)}
    pose['head'] = {'rot': (3 * math.cos(2 * w), -2 * math.sin(w), 0)}
    pose['ear.L'] = {'rot': (0, -12 * math.cos(2 * w), 0)}
    pose['ear.R'] = {'rot': (0, 12 * math.cos(2 * w), 0)}
    pose['tail'] = {'rot': (0, 0, 24 * math.sin(2 * w))}
    return pose


def pose_run(t):
    w = 2 * math.pi * t
    s = math.sin(w)
    return {
        'root': {'loc': (0, 0, 0.012 * max(0.0, math.sin(w + 0.6)))},
        'hips': {'rot': (-7 * s, 0, 0)},
        'spine': {'rot': (6 * s, 0, 0)},
        'chest': {'rot': (4 * s, 0, 0)},
        'head': {'rot': (-6 * s, 0, 0)},
        'arm.L': {'rot': (46 * math.sin(w + 0.25), 0, 0)}, 'arm.R': {'rot': (46 * math.sin(w - 0.25), 0, 0)},
        'paw.L': {'rot': (55 * max(0.0, math.cos(w + 0.25)), 0, 0)}, 'paw.R': {'rot': (55 * max(0.0, math.cos(w - 0.25)), 0, 0)},
        'thigh.L': {'rot': (-40 * math.sin(w + 0.25), 0, 0)}, 'thigh.R': {'rot': (-40 * math.sin(w - 0.25), 0, 0)},
        'shin.L': {'rot': (-45 * max(0.0, -math.cos(w + 0.25)), 0, 0)}, 'shin.R': {'rot': (-45 * max(0.0, -math.cos(w - 0.25)), 0, 0)},
        'ear.L': {'rot': (-14 * math.cos(w), -18, 0)}, 'ear.R': {'rot': (-14 * math.cos(w), 18, 0)},
        'tail': {'rot': (-20, 0, 14 * math.sin(2 * w))},
    }


def pose_sniff(t):
    w = 2 * math.pi * t
    return {
        'chest': {'rot': (8, 0, 0)},
        'neck': {'rot': (30 + 3 * math.sin(2 * w), 0, 0)},
        'head': {'rot': (20 + 2.5 * math.sin(12 * w), 0, 14 * math.sin(w))},
        'arm.L': {'rot': (-6, 0, 0)}, 'arm.R': {'rot': (-6, 0, 0)},
        'ear.L': {'rot': (6, -6, 0)}, 'ear.R': {'rot': (6, 6, 0)},
        'tail': {'rot': (-10, 0, 12 * math.sin(2 * w))},
    }


SIT = {
    'hips': {'loc': (0, 0.012, -0.05), 'rot': (-34, 0, 0)},
    'spine': {'rot': (10, 0, 0)},
    'chest': {'rot': (8, 0, 0)},
    'neck': {'rot': (12, 0, 0)},
    'arm.L': {'rot': (16, 0, 0)}, 'arm.R': {'rot': (16, 0, 0)},
    'thigh.L': {'rot': (-52, 0, 8)}, 'thigh.R': {'rot': (-52, 0, -8)},
    'shin.L': {'rot': (100, 0, 0)}, 'shin.R': {'rot': (100, 0, 0)},
    'tail': {'rot': (60, 0, 0)},
}


def pose_sit(t):
    w = 2 * math.pi * t
    return merge(SIT, {
        'spine': {'rot': (10 + 0.8 * math.sin(w), 0, 0)},
        'head': {'rot': (0, 9 * math.sin(w), 0)},
        'tail': {'rot': (60, 0, 18 * math.sin(2 * w))},
    }, eyes(_blink(t, 0.4)))


def pose_sleep(t):
    br = math.sin(2 * math.pi * t)
    return merge({
        'hips': {'loc': (0, 0, -0.062)},
        'spine': {'scale': (1 + 0.03 * br, 1, 1 + 0.03 * br)},
        'chest': {'rot': (2, 0, 0)},
        'neck': {'rot': (24 + 1.2 * br, 0, 0)},
        'head': {'rot': (12, 9, 4)},
        'arm.L': {'rot': (-86, 0, -4)},
        'arm.R': {'rot': (-86, 0, 4)},
        'thigh.L': {'rot': (-72, 0, 10)},
        'shin.L': {'rot': (135, 0, 0)},
        'thigh.R': {'rot': (-72, 0, -10)},
        'shin.R': {'rot': (135, 0, 0)},
        'tail': {'rot': (-65, 0, 45)},
        'ear.L': {'rot': (6, -4, 0)},
        'ear.R': {'rot': (6, 4, 0)},
    }, eyes(1))


def pose_lie(t):
    base = lerp_pose({}, pose_sleep(0), _ease(t / 0.85))
    return merge(base, {'tail': lerp_pose({}, pose_sleep(0), _ease(t))['tail']}, eyes(_smooth(0.55, 0.95, t)))


BOW = {
    'hips': {'loc': (0, 0, 0.006), 'rot': (12, 0, 0)},
    'spine': {'rot': (10, 0, 0)},
    'chest': {'rot': (8, 0, 0)},
    'neck': {'rot': (-22, 0, 0)},
    'head': {'rot': (-12, 0, 0)},
    'arm.L': {'rot': (-62, 0, 0)}, 'arm.R': {'rot': (-62, 0, 0)},
    'paw.L': {'rot': (14, 0, 0)}, 'paw.R': {'rot': (14, 0, 0)},
    'thigh.L': {'rot': (-12, 0, 0)}, 'thigh.R': {'rot': (-12, 0, 0)},
    'tail': {'rot': (-35, 0, 0)},
}


def pose_wake(t):
    sleep = merge(pose_sleep(0), eyes(0))
    if t < 0.3:
        p = lerp_pose(sleep, BOW, _ease(t / 0.3))
    elif t < 0.62:
        p = merge(BOW, {'hips': {'loc': (0, 0, 0.006 + 0.004 * math.sin((t - 0.3) * 40)), 'rot': (12, 0, 0)}})
    else:
        p = lerp_pose(BOW, {}, _ease((t - 0.62) / 0.38))
    yawn = _smooth(0.08, 0.2, t) * _smooth(0.42, 0.3, t)
    p = merge(p, {'jaw': {'rot': (24 * yawn, 0, 0), 'scale': 1 + 0.45 * yawn}})
    p['head']['rot'] = tuple(x + y for x, y in zip(p['head'].get('rot', (0, 0, 0)), (-14 * yawn, 0, 0)))
    p['tail']['rot'] = tuple(x + y for x, y in zip(p['tail'].get('rot', (0, 0, 0)), (0, 0, 20 * math.sin(t * 30) * _smooth(0.3, 0.5, t))))
    return merge(p, eyes(_smooth(0.18, 0.04, t) + _smooth(0.12, 0.2, t) * _smooth(0.42, 0.3, t) * 0.8))


def pose_bark(t):
    crouch = _smooth(0.0, 0.2, t) * _smooth(0.42, 0.28, t)
    bark = _smooth(0.24, 0.36, t) * _smooth(0.7, 0.48, t)
    hop = math.sin(math.pi * _smooth(0.26, 0.5, t)) if 0.26 < t < 0.5 else 0.0
    return {
        'root': {'loc': (0, 0, 0.012 * hop)},
        'hips': {'loc': (0, 0, -0.01 * crouch)},
        'chest': {'rot': (6 * crouch - 6 * bark, 0, 0)},
        'neck': {'rot': (6 * crouch - 8 * bark, 0, 0)},
        'head': {'rot': (8 * crouch - 14 * bark, 0, 0)},
        'jaw': {'rot': (16 * bark, 0, 0), 'scale': 1 + 0.35 * bark},
        'arm.L': {'rot': (-12 * hop, 0, 0)},
        'arm.R': {'rot': (-12 * hop, 0, 0)},
        'paw.L': {'rot': (20 * crouch, 0, 0)},
        'paw.R': {'rot': (20 * crouch, 0, 0)},
        'ear.L': {'rot': (10 * bark, -16 * bark, 0)},
        'ear.R': {'rot': (10 * bark, 16 * bark, 0)},
        'tail': {'rot': (-10 * bark, 0, 26 * math.sin(4 * math.pi * t))},
    }


def pose_jump(t):
    crouch = _smooth(0.0, 0.2, t) * _smooth(0.32, 0.24, t)
    air = (t - 0.26) / 0.48
    h = math.sin(math.pi * air) if 0 < air < 1 else 0.0
    land = _smooth(0.74, 0.8, t) * _smooth(1.0, 0.86, t)
    tuck = h
    return {
        'root': {'loc': (0, 0, 0.12 * h)},
        'hips': {'loc': (0, 0, -0.018 * crouch - 0.012 * land), 'rot': (-8 * (air - 0.5) * 2 * h, 0, 0)},
        'chest': {'rot': (8 * crouch, 0, 0)},
        'head': {'rot': (-10 * h + 6 * crouch, 0, 0)},
        'arm.L': {'rot': (-38 * tuck + 14 * crouch, 0, 0)}, 'arm.R': {'rot': (-38 * tuck + 14 * crouch, 0, 0)},
        'paw.L': {'rot': (50 * tuck + 20 * crouch, 0, 0)}, 'paw.R': {'rot': (50 * tuck + 20 * crouch, 0, 0)},
        'thigh.L': {'rot': (34 * tuck - 18 * crouch, 0, 0)}, 'thigh.R': {'rot': (34 * tuck - 18 * crouch, 0, 0)},
        'shin.L': {'rot': (-30 * tuck + 28 * crouch, 0, 0)}, 'shin.R': {'rot': (-30 * tuck + 28 * crouch, 0, 0)},
        'ear.L': {'rot': (-20 * h + 14 * land, -16 * h, 0)}, 'ear.R': {'rot': (-20 * h + 14 * land, 16 * h, 0)},
        'tail': {'rot': (-30 * h, 0, 0)},
    }


def pose_eat(t):
    w = 2 * math.pi * t
    chew = max(0.0, math.sin(3 * w))
    return {
        'chest': {'rot': (10, 0, 0)},
        'neck': {'rot': (40, 0, 0)},
        'head': {'rot': (34 + 3 * chew, 0, 0)},
        'jaw': {'rot': (12 * chew, 0, 0), 'scale': 1 + 0.15 * chew},
        'arm.L': {'rot': (-8, 0, 0)}, 'arm.R': {'rot': (-8, 0, 0)},
        'ear.L': {'rot': (10, -4, 0)}, 'ear.R': {'rot': (10, 4, 0)},
        'tail': {'rot': (-8, 0, 20 * math.sin(2 * w))},
    }


def pose_play(t):
    w = 2 * math.pi * t
    b = abs(math.sin(w))
    return merge(BOW, {
        'root': {'loc': (0, 0, 0.012 * b)},
        'hips': {'loc': (0, 0, 0.006 + 0.008 * b), 'rot': (12, 0, 4 * math.sin(w))},
        'head': {'rot': (-12, 14 * math.sin(w), 0)},
        'paw.L': {'rot': (14 + 20 * max(0.0, math.sin(w)), 0, 0)},
        'paw.R': {'rot': (14 + 20 * max(0.0, -math.sin(w)), 0, 0)},
        'tail': {'rot': (-40, 0, 32 * math.sin(4 * w))},
    })


def pose_wag(t):
    w = 2 * math.pi * t
    return {
        'hips': {'rot': (0, 0, 5 * math.sin(w))},
        'chest': {'rot': (0, 0, -3 * math.sin(w))},
        'head': {'rot': (0, 6 * math.sin(w + 0.5), 0)},
        'ear.L': {'rot': (0, -6 * math.sin(w), 0)}, 'ear.R': {'rot': (0, -6 * math.sin(w), 0)},
        'tail': {'rot': (-25, 0, 40 * math.sin(2 * w))},
    }


ANIMS = {
    'idle': (60, pose_idle), 'walk': (16, pose_walk), 'run': (10, pose_run), 'sniff': (48, pose_sniff),
    'sit': (60, pose_sit), 'sleep': (90, pose_sleep), 'lie': (30, pose_lie), 'wake': (54, pose_wake),
    'bark': (24, pose_bark), 'jump': (26, pose_jump), 'eat': (36, pose_eat), 'play': (24, pose_play),
    'wag': (16, pose_wag),
}


def animate(arm):
    bpy.context.scene.render.fps = FPS
    return {n: _bake(arm, n, f, fn).name for n, (f, fn) in ANIMS.items()}


def build(with_rig=True):
    reset_scene()
    fur, ears = build_fur()
    fm = fur_material(curl_maps())
    for o in (fur, *ears):
        unwrap(o)
        o.data.materials.append(fm)
    parts = face(fur) + collar(fur)
    aos = bake_ao([fur, *ears])
    paint(fur, ears, aos)
    info = {'fur_tris': tri_count(fur), 'ear_tris': sum(tri_count(e) for e in ears),
            'part_tris': sum(tri_count(p) for p in parts)}
    if with_rig:
        arm, dog = rig(fur, ears, parts)
        info['actions'] = list(animate(arm))
        info['tris'] = tri_count(dog)
    return info


def show(name, frame):
    arm = bpy.data.objects['DogRig']
    arm.animation_data.action = bpy.data.actions[name]
    bpy.context.scene.frame_set(frame)
