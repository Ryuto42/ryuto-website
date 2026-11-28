import math

import bpy
from mathutils import Vector

from common import activate, apply_modifiers, link, material, reset_scene, use_scene

H = 2.4
R = 1.8
WALL_T = 0.08

C = {
    'floor': '#d8b48e', 'wall': '#f4eee6', 'base': '#e3d8c9', 'wood': '#c99b70', 'wood_l': '#e6d2b8',
    'white': '#fbf8f3', 'mizu': '#5fbbe9', 'mizu_l': '#bfe6f7', 'mizu_xl': '#dff2fb', 'mizu_d': '#2585bd',
    'green': '#8cbf9a', 'green_d': '#5f9f78', 'pot': '#efe3d3', 'black': '#2a2c30', 'yellow': '#e9b84f',
    'lavender': '#b9b3e3', 'cream': '#f6ecd9', 'brass': '#d8b26a',
    'floor_line': '#c49d76', 'wood_l2': '#dcc4a6', 'black2': '#18191c', 'cream2': '#efe2cb',
}


def M(key, **kw):
    defaults = {'rough': 0.7, 'spec': 0.35}
    defaults.update(kw)
    return material(f'Room_{key}', C.get(key, key), **defaults)


def _finish(o, mat, bevel, seg=3):
    o.data.materials.append(mat)
    if bevel:
        b = o.modifiers.new('Bevel', 'BEVEL')
        b.width = bevel
        b.segments = seg
        b.limit_method = 'ANGLE'
    apply_modifiers(o)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def box(size, loc, mat, bevel=0.012, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(o, mat, bevel)


def cyl(r, h, loc, mat, verts=32, bevel=0.01, rot=(0, 0, 0), r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=verts, location=loc, rotation=rot)
    return _finish(bpy.context.object, mat, bevel)


def ball(r, loc, mat, scale=(1, 1, 1), segs=24, rings=14):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=segs, ring_count=rings)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _finish(o, mat, 0)


def torus(R_, r, loc, mat, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R_, minor_radius=r, major_segments=40, minor_segments=14, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return _finish(o, mat, 0)


def join(name, parts):
    activate(parts[0], parts[1:])
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
    return o


def floor_and_walls():
    floor = box((2 * R, 2 * R, 0.08), (0, 0, -0.04), M('floor', rough=0.6), bevel=0.02)
    planks = []
    for i in range(1, 12):
        x = -R + i * (2 * R / 12)
        planks.append(box((0.004, 2 * R - 0.04, 0.004), (x, 0, 0.0005), M('floor_line', rough=0.8), bevel=0))
    floor = join('Floor', [floor] + planks)

    back = box((2 * R + WALL_T, WALL_T, H), (-WALL_T / 2, R + WALL_T / 2, H / 2), M('wall', rough=0.9), bevel=0.01)
    left = box((WALL_T, 2 * R, H), (-R - WALL_T / 2, 0, H / 2), M('wall', rough=0.9), bevel=0.01)

    cut = box((0.4, 1.0, 1.0), (-R, 0.8, 1.45), M('wall'), bevel=0)
    mod = left.modifiers.new('Window', 'BOOLEAN')
    mod.object = cut
    mod.operation = 'DIFFERENCE'
    apply_modifiers(left)
    bpy.data.objects.remove(cut, do_unlink=True)

    door_cut = box((0.86, 0.4, 2.06), (1.3, R, 1.03), M('wall'), bevel=0)
    mod = back.modifiers.new('Door', 'BOOLEAN')
    mod.object = door_cut
    mod.operation = 'DIFFERENCE'
    apply_modifiers(back)
    bpy.data.objects.remove(door_cut, do_unlink=True)

    base = [
        box((0.84, 0.02, 0.08), (0.03 - 0.0, R - 0.01, 0.04), M('base'), bevel=0.004),
        box((2 * R - 0.86 - 1.2, 0.02, 0.08), (-R + (2 * R - 0.86 - 1.2) / 2 + 0.0, R - 0.01, 0.04), M('base'), bevel=0.004),
        box((0.02, 2 * R, 0.08), (-R + 0.01, 0, 0.04), M('base'), bevel=0.004),
    ]
    walls = join('Walls', [back, left] + base)
    return floor, walls


def window():
    frame_m = M('white', rough=0.5)
    parts = [
        box((0.1, 1.04, 0.05), (-R + 0.01, 0.8, 0.95 - 0.02), frame_m),
        box((0.1, 1.04, 0.05), (-R + 0.01, 0.8, 1.95 + 0.02), frame_m),
        box((0.1, 0.05, 1.04), (-R + 0.01, 0.3 - 0.02, 1.45), frame_m),
        box((0.1, 0.05, 1.04), (-R + 0.01, 1.3 + 0.02, 1.45), frame_m),
        box((0.06, 0.03, 1.0), (-R + 0.0, 0.8, 1.45), frame_m),
        box((0.16, 1.1, 0.04), (-R + 0.06, 0.8, 0.93), frame_m),
    ]
    sky = box((0.01, 1.2, 1.2), (-R - 0.2, 0.8, 1.45), material('Sky', '#bfe6f7', rough=1.0, spec=0.0, emission='#bfe6f7'), bevel=0)
    curtain_m = M('mizu_l', rough=0.95, sheen=0.4)
    for y0, y1 in ((0.12, 0.42), (1.18, 1.48)):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(-R + 0.1, (y0 + y1) / 2, 1.42))
        c = bpy.context.object
        c.scale = (1, y1 - y0, 1.18)
        c.rotation_euler = (0, math.pi / 2, 0)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.subdivide(number_cuts=12)
        bpy.ops.object.mode_set(mode='OBJECT')
        for v in c.data.vertices:
            v.co.x += 0.018 * math.sin((v.co.y - y0) / (y1 - y0) * math.pi * 4)
        sol = c.modifiers.new('Solid', 'SOLIDIFY')
        sol.thickness = 0.012
        parts.append(_finish(c, curtain_m, 0))
    rod = cyl(0.012, 1.5, (-R + 0.1, 0.8, 2.04), M('wood'), rot=(math.pi / 2, 0, 0), bevel=0)
    w = join('Window', parts + [rod])
    sky.name = sky.data.name = 'WindowSky'
    return [w, sky]


def bed():
    x0, x1, y0, y1 = -R, -R + 1.0, R - 2.0, R
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    wood, white = M('wood'), M('white', rough=0.85, sheen=0.3)
    parts = [
        box((1.0, 2.0, 0.22), (cx, cy, 0.17), wood, bevel=0.03),
        box((1.0, 0.06, 0.75), (cx, y1 - 0.03, 0.38), wood, bevel=0.025),
        box((0.96, 1.94, 0.18), (cx, cy - 0.01, 0.37), white, bevel=0.06),
    ]
    duvet = box((1.02, 1.35, 0.1), (cx + 0.01, cy - 0.3, 0.49), M('mizu_xl', rough=0.9, sheen=0.5), bevel=0.05)
    pillow = ball(0.3, (cx, y1 - 0.28, 0.52), white, scale=(1.25, 0.55, 0.3))
    return [join('Bed', parts + [duvet, pillow])]


def bookshelf():
    x, y0, y1 = -R + 0.17, -1.35, -0.25
    w, d, h = y1 - y0, 0.32, 1.8
    cy = (y0 + y1) / 2
    m = M('wood_l', rough=0.65)
    parts = [
        box((d, 0.03, h), (x, y0 + 0.015, h / 2), m),
        box((d, 0.03, h), (x, y1 - 0.015, h / 2), m),
        box((0.02, w, h), (x - d / 2 + 0.01, cy, h / 2), M('wood_l2', rough=0.7)),
    ]
    for i in range(6):
        z = 0.04 + i * (h - 0.06) / 5
        parts.append(box((d, w - 0.04, 0.03), (x, cy, z), m))
    return [join('Bookshelf', parts)]


def desk_set():
    cx, cy = 0.0, R - 0.34
    wood = M('wood')
    parts = [box((1.2, 0.6, 0.04), (cx, cy, 0.72), wood, bevel=0.01)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(box((0.04, 0.04, 0.7), (cx + sx * 0.56, cy + sy * 0.26, 0.35), wood, bevel=0.008))
    parts.append(box((0.4, 0.5, 0.16), (cx + 0.36, cy, 0.62), M('wood_l'), bevel=0.01))
    parts.append(box((0.08, 0.02, 0.02), (cx + 0.36, cy - 0.255, 0.62), M('brass', metal=0.8, rough=0.35), bevel=0.004))
    desk = join('Desk', parts)

    blk = M('black', metal=0.75, rough=0.35, spec=0.6)
    lx, ly, lz = cx - 0.05, cy + 0.02, 0.74
    base = box((0.31, 0.215, 0.012), (lx, ly, lz + 0.006), blk, bevel=0.004)
    keys = box((0.27, 0.1, 0.002), (lx, ly + 0.02, lz + 0.0125), M('black2', rough=0.6), bevel=0)
    tilt = -0.26
    lid_c = Vector((lx, ly + 0.108 + 0.105 * math.sin(-tilt), lz + 0.012 + 0.105 * math.cos(tilt)))
    lid = box((0.31, 0.008, 0.21), lid_c, blk, bevel=0.004, rot=(tilt, 0, 0))
    scr_c = lid_c + Vector((0, -0.0045 * math.cos(tilt), -0.0045 * math.sin(-tilt) + 0.004))
    screen = box((0.285, 0.002, 0.18), scr_c, material('Screen', '#dff2fb', rough=0.3, spec=0.5, emission='#dff2fb'), bevel=0, rot=(tilt, 0, 0))
    laptop = join('Laptop', [base, keys, lid, screen])

    lamp_m = M('mizu', rough=0.45)
    lamp = [
        cyl(0.06, 0.02, (cx - 0.45, cy + 0.12, 0.75), lamp_m, bevel=0.006),
        cyl(0.008, 0.36, (cx - 0.45, cy + 0.12, 0.93), M('white', rough=0.5), bevel=0),
        cyl(0.008, 0.2, (cx - 0.39, cy + 0.08, 1.11), M('white', rough=0.5), rot=(0.6, 0.9, 0), bevel=0),
    ]
    shade = cyl(0.075, 0.1, (cx - 0.31, cy + 0.03, 1.13), material('LampShade', '#5fbbe9', rough=0.45, emission='#000000'), r2=0.03, rot=(0.4, -0.5, 0), bevel=0.004)
    lamp = join('DeskLamp', lamp + [shade])

    seat_m = M('mizu_l', rough=0.9, sheen=0.3)
    chair = [box((0.42, 0.42, 0.05), (cx - 0.05, cy - 0.55, 0.45), seat_m, bevel=0.02)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            chair.append(cyl(0.017, 0.43, (cx - 0.05 + sx * 0.17, cy - 0.55 + sy * 0.17, 0.215), wood, bevel=0))
    chair.append(box((0.4, 0.04, 0.32), (cx - 0.05, cy - 0.74, 0.7), wood, bevel=0.015, rot=(0.12, 0, 0)))
    chair = join('Chair', chair)

    mug = [cyl(0.032, 0.08, (cx + 0.38, cy - 0.12, 0.78), M('mizu', rough=0.4), bevel=0.004),
           torus(0.022, 0.006, (cx + 0.415, cy - 0.12, 0.78), M('mizu', rough=0.4), rot=(math.pi / 2, 0, 0))]
    mug = join('Mug', mug)
    return [desk, laptop, lamp, chair, mug]


def photo_frame():
    x, z = -1.3, 1.45
    parts = [box((0.34, 0.025, 0.27), (x, R - 0.015, z), M('wood'), bevel=0.006)]
    pic = box((0.27, 0.004, 0.2), (x, R - 0.03, z), material('Photo', '#bfe6f7', rough=0.6, spec=0.2), bevel=0)
    return [join('PhotoFrame', parts + [pic])]


def door_and_mailbox():
    x, w = 1.3, 0.8
    door_m = M('cream', rough=0.6)
    parts = [
        box((w, 0.05, 2.0), (x, R - 0.005, 1.0), door_m, bevel=0.01),
        box((w * 0.7, 0.012, 0.7), (x, R - 0.035, 1.42), M('cream2', rough=0.6), bevel=0.01),
        box((w * 0.7, 0.012, 0.7), (x, R - 0.035, 0.52), M('cream2', rough=0.6), bevel=0.01),
        ball(0.028, (x - w / 2 + 0.09, R - 0.06, 1.0), M('brass', metal=0.85, rough=0.3)),
    ]
    frame = [
        box((0.06, 0.07, 2.08), (x - w / 2 - 0.03, R, 1.04), M('white', rough=0.5)),
        box((0.06, 0.07, 2.08), (x + w / 2 + 0.03, R, 1.04), M('white', rough=0.5)),
        box((w + 0.12, 0.07, 0.06), (x, R, 2.05), M('white', rough=0.5)),
    ]
    door = join('Door', parts + frame)
    mb_m = M('mizu', rough=0.45)
    mb = [
        box((0.22, 0.12, 0.26), (0.75, R - 0.07, 1.15), mb_m, bevel=0.02),
        box((0.24, 0.14, 0.03), (0.75, R - 0.07, 1.295), M('mizu_d', rough=0.45), bevel=0.012),
        box((0.14, 0.005, 0.015), (0.75, R - 0.131, 1.2), M('black2'), bevel=0),
        box((0.012, 0.03, 0.2), (0.75 + 0.115, R - 0.07, 1.15), M('mizu_d'), bevel=0.004),
    ]
    return [door, join('Mailbox', mb)]


def dog_corner():
    bx, by = 1.05, -0.95
    bed_ = [
        cyl(0.33, 0.06, (bx, by, 0.03), M('mizu_l', rough=0.95, sheen=0.4), bevel=0.025, verts=48),
        torus(0.31, 0.07, (bx, by, 0.09), M('mizu', rough=0.95, sheen=0.4), scale=(1, 1, 0.85)),
        cyl(0.27, 0.05, (bx, by, 0.075), M('cream', rough=0.95, sheen=0.5), bevel=0.02, verts=48),
    ]
    dogbed = join('DogBed', bed_)
    bowl = [cyl(0.085, 0.05, (1.55, -0.25, 0.025), M('mizu_d', rough=0.4), r2=0.07, bevel=0.01),
            cyl(0.06, 0.012, (1.55, -0.25, 0.047), M('wood', rough=0.9), bevel=0.004)]
    bowl = join('Bowl', bowl)
    ball_ = ball(0.045, (0.35, -0.55, 0.045), M('yellow', rough=0.6))
    ball_.name = ball_.data.name = 'Ball'
    return [dogbed, bowl, ball_]


def decor():
    rug = cyl(1.0, 0.012, (0.25, -0.25, 0.006), M('mizu_xl', rough=1.0, sheen=0.3), verts=64, bevel=0.005)
    rug.scale = (0.85, 0.6, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ring = torus(0.97, 0.01, (0.25, -0.25, 0.012), M('mizu_l'), scale=(0.85, 0.6, 0.6))
    rug = join('Rug', [rug, ring])

    px, py = 0.82, R - 0.25
    plant = [cyl(0.12, 0.26, (px, py, 0.13), M('pot', rough=0.8), r2=0.09, bevel=0.012),
             cyl(0.105, 0.02, (px, py, 0.255), M('wood', rough=0.9), bevel=0)]
    for i in range(7):
        a = i / 7 * math.tau
        r = 0.09 + 0.03 * (i % 2)
        plant.append(ball(0.09, (px + math.cos(a) * r * 0.6, py + math.sin(a) * r * 0.6, 0.42 + 0.08 * (i % 3)),
                          M('green' if i % 2 else 'green_d', rough=0.8), scale=(0.55, 0.55, 1.4)))
    plant = join('Plant', plant)

    mat = cyl(0.07, 0.62, (-R + 0.2, -R + 0.2, 0.31), M('lavender', rough=0.9), bevel=0.02)
    mat.name = mat.data.name = 'YogaMat'
    return [rug, plant, mat]


def build():
    use_scene('Room')
    reset_scene()
    objs = []
    objs += list(floor_and_walls())
    objs += window()
    objs += bed()
    objs += bookshelf()
    objs += desk_set()
    objs += photo_frame()
    objs += door_and_mailbox()
    objs += dog_corner()
    objs += decor()
    tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs if o.type == 'MESH'}
    return {'objects': len(objs), 'tris': sum(tris.values()), 'top': sorted(tris.items(), key=lambda kv: -kv[1])[:6]}
