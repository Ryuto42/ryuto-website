import math

import bpy
from mathutils import Vector

VERSION = 1
EYE_DROP = 0.026
NOSE_DROP = 0.015
CHIN_DROP = 0.007
TAIL_TIP = 'tail.001'


def sm(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def read_weights(o):
    gi = {g.index: g.name for g in o.vertex_groups}
    return [{gi[g.group]: g.weight for g in v.groups if g.weight > 0} for v in o.data.vertices]


def write_weights(o, before, after):
    for name in {n for w in after for n in w}:
        if name not in o.vertex_groups:
            o.vertex_groups.new(name=name)
    for i, (a, b) in enumerate(zip(before, after)):
        if a == b:
            continue
        tot = sum(b.values()) or 1.0
        for name in a:
            if b.get(name, 0) <= 1e-4:
                o.vertex_groups[name].remove([i])
        for name, w in b.items():
            if w > 1e-4:
                o.vertex_groups[name].add([i], w / tot, 'REPLACE')


def face_drop(p):
    if p.z >= 0.89 or p.z <= 0.6:
        return 0.0
    front = sm(-0.29, -0.37, p.y)
    side = sm(0.14, 0.09, abs(p.x))
    if p.z > 0.80:
        d = EYE_DROP * sm(0.89, 0.80, p.z)
    elif p.z > 0.745:
        d = EYE_DROP
    elif p.z > 0.70:
        d = NOSE_DROP + (EYE_DROP - NOSE_DROP) * sm(0.70, 0.745, p.z)
    elif p.z > 0.655:
        d = CHIN_DROP + (NOSE_DROP - CHIN_DROP) * sm(0.655, 0.70, p.z)
    else:
        d = CHIN_DROP * sm(0.6, 0.655, p.z)
    return d * front * side


def fix_weights(o, eyes):
    before = read_weights(o)
    after = []
    for v, w0 in zip(o.data.vertices, before):
        w = dict(w0)
        p = v.co
        if 'jaw' in w:
            keep = sm(0.703, 0.683, p.z) * sm(-0.37, -0.42, p.y)
            moved = w['jaw'] * (1 - keep)
            w['jaw'] *= keep
            neck = sm(0.66, 0.6, p.z)
            w['head'] = w.get('head', 0) + moved * (1 - neck)
            w['neck'] = w.get('neck', 0) + moved * neck
        if 'tail' in w:
            keep = sm(0.535, 0.575, p.z) * sm(0.085, 0.06, math.hypot(p.x, p.y - 0.4))
            moved = w['tail'] * (1 - keep)
            w['tail'] *= keep
            w['hips'] = w.get('hips', 0) + moved
            tip = w['tail'] * sm(0.655, 0.72, p.z)
            w['tail'] -= tip
            w[TAIL_TIP] = tip
        for s, c in eyes.items():
            d = (p - c).length
            if d < 0.042 and p.y < c.y + 0.02:
                f = sm(0.042, 0.024, d)
                for k in w:
                    w[k] *= 1 - f
                w[f'eye.{s}'] = w.get(f'eye.{s}', 0) + f
        after.append({k: x for k, x in w.items() if x > 1e-4})
    after = [dict(sorted(w.items(), key=lambda kv: -kv[1])[:4]) for w in after]
    write_weights(o, before, after)


def edit_bones(arm):
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    for n in ('eye.L', 'eye.R', 'lid.L', 'lid.R'):
        eb[n].head.z -= EYE_DROP
        eb[n].tail.z -= EYE_DROP
    for n in ('jaw', 'tongue'):
        eb[n].head.z -= NOSE_DROP
        eb[n].tail.z -= NOSE_DROP
    if TAIL_TIP not in eb:
        b = eb.new(TAIL_TIP)
        b.head = (0, 0.3878, 0.68)
        b.tail = (0, 0.402, 0.80)
        b.roll = 0
        b.parent = eb['tail']
        b.use_deform = True
    bpy.ops.object.mode_set(mode='OBJECT')


def run():
    o = bpy.data.objects['DogWeb']
    if o.get('fix_version', 0) >= VERSION:
        return {'skipped': True}
    arm = bpy.data.objects['StandRig']
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    fix_weights(o, {s: arm.data.bones[f'eye.{s}'].head_local.copy() for s in 'LR'})
    edit_bones(arm)
    eyes_mesh = bpy.data.objects['DogWebEyes']
    for v in o.data.vertices:
        v.co.z -= face_drop(v.co)
    for v in eyes_mesh.data.vertices:
        v.co.z -= EYE_DROP
    nt = bpy.data.objects['NoseTip']
    m = nt.matrix_world.copy()
    m.translation.z -= face_drop(arm.matrix_world.inverted() @ m.translation)
    nt.matrix_world = m
    o.data.update()
    eyes_mesh.data.update()
    o['fix_version'] = VERSION
    return {'ok': True}


SHAPE_VERSION = 1
MUZZLE_NARROW = 0.12
BODY_NARROW = 0.17
BODY_ROUND = 0.12
BODY_ZC, BODY_HZ = 0.44, 0.17
BODY_YC, BODY_HY, BODY_OVAL = 0.08, 0.26, 0.13


def muzzle_mask(p):
    return sm(-0.335, -0.39, p.y) * sm(0.6, 0.63, p.z) * sm(0.765, 0.73, p.z) * sm(0.15, 0.1, abs(p.x))


def reshape():
    o = bpy.data.objects['DogWeb']
    if o.get('shape_version', 0) >= SHAPE_VERSION:
        return {'skipped': True}
    gi = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        p = v.co
        w = {gi[g.group]: g.weight for g in v.groups}
        body = min(1.0, w.get('hips', 0) + w.get('spine', 0) + w.get('chest', 0) + 0.4 * w.get('neck', 0))
        t = max(-1.0, min(1.0, (p.z - BODY_ZC) / BODY_HZ))
        u = max(-1.0, min(1.0, (p.y - BODY_YC) / BODY_HY))
        k = 1 - body * (BODY_NARROW + BODY_ROUND * t * t + BODY_OVAL * u * u)
        k *= 1 - MUZZLE_NARROW * muzzle_mask(p)
        p.x *= k
    o.data.update()
    o['shape_version'] = SHAPE_VERSION
    return {'ok': True}


TOES = {'FL': 'fpaw.L', 'FR': 'fpaw.R', 'HL': 'hfoot.L', 'HR': 'hfoot.R'}


def ground_run(passes=2):
    import dog
    import dog_real_motion as M
    arm = bpy.data.objects['StandRig']
    sc = bpy.context.scene
    frames, fn = M.ANIMS['run']
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
    bpy.context.view_layer.update()
    rest = {k: (arm.matrix_world @ arm.pose.bones[b].tail).z for k, b in TOES.items()}
    for _ in range(passes):
        dog._bake(arm, 'run', frames, fn, step=1)
        arm.animation_data.action = bpy.data.actions['run']
        dz = []
        for f in range(frames):
            sc.frame_set(f)
            t = f / frames
            gaps = [rest[k] - (arm.matrix_world @ arm.pose.bones[b].tail).z
                    for k, b in TOES.items() if (t - M.RUN_PHASES[k]) % 1 < M.RUN_STANCE]
            dz.append(max(gaps) if gaps else None)
        known = [i for i, d in enumerate(dz) if d is not None]
        for i, d in enumerate(dz):
            if d is None:
                a = max([j for j in known if j < i], default=known[-1] - frames)
                b = min([j for j in known if j > i], default=known[0] + frames)
                da, db = dz[a % frames], dz[b % frames]
                dz[i] = da + (db - da) * (i - a) / (b - a)
        M.RUN_DZ[:] = [old + d for old, d in zip(M.RUN_DZ or [0.0] * frames, dz)]
    dog._bake(arm, 'run', frames, fn, step=1)
    return [round(x, 3) for x in M.RUN_DZ]


SHAPE2 = 2
THROAT_BACK = 0.032
CHIN_LIFT = 0.016
MUZZLE_NARROW2 = 0.1


def reshape2():
    o = bpy.data.objects['DogWeb']
    if o.get('shape_version', 0) >= SHAPE2:
        return {'skipped': True}
    if o.get('shape_version', 0) < SHAPE_VERSION:
        reshape()
    for v in o.data.vertices:
        p = v.co
        side = sm(0.11, 0.06, abs(p.x))
        throat = sm(-0.33, -0.37, p.y) * sm(0.5, 0.54, p.z) * sm(0.632, 0.585, p.z) * side
        chin = sm(-0.375, -0.43, p.y) * sm(0.675, 0.625, p.z) * sm(0.13, 0.08, abs(p.x))
        p.y += THROAT_BACK * throat
        p.z += CHIN_LIFT * chin * sm(0.6, 0.625, p.z)
        p.x *= 1 - MUZZLE_NARROW2 * muzzle_mask(p)
    o.data.update()
    o['shape_version'] = SHAPE2
    return {'ok': True}


SHAPE3 = 3
THROAT_RETURN = 0.014
CHIN_RETURN = 0.006
JAW_NARROW = 0.32
BODY_NARROW3 = 0.08
BODY_ROUND3 = 0.09


def reshape3():
    o = bpy.data.objects['DogWeb']
    if o.get('shape_version', 0) >= SHAPE3:
        return {'skipped': True}
    if o.get('shape_version', 0) < SHAPE2:
        reshape2()
    gi = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        p = v.co
        w = {gi[g.group]: g.weight for g in v.groups}
        ear = min(1.0, w.get('ear.L', 0) + w.get('ear.R', 0))
        side = sm(0.11, 0.06, abs(p.x))
        throat = sm(-0.31, -0.35, p.y) * sm(0.5, 0.54, p.z) * sm(0.645, 0.6, p.z) * side
        chin = sm(-0.37, -0.42, p.y) * sm(0.675, 0.63, p.z) * sm(0.6, 0.625, p.z) * sm(0.13, 0.08, abs(p.x))
        jaw = sm(-0.16, -0.27, p.y) * sm(0.71, 0.66, p.z) * sm(0.56, 0.6, p.z) * (1 - ear) * (0.55 + 0.45 * sm(0.69, 0.62, p.z))
        p.y -= THROAT_RETURN * throat
        p.z -= CHIN_RETURN * chin
        body = min(1.0, w.get('hips', 0) + w.get('spine', 0) + w.get('chest', 0) + 0.4 * w.get('neck', 0))
        t = max(-1.0, min(1.0, (p.z - BODY_ZC) / BODY_HZ))
        p.x *= (1 - JAW_NARROW * jaw) * (1 - body * (BODY_NARROW3 + BODY_ROUND3 * t * t))
    o.data.update()
    o['shape_version'] = SHAPE3
    return {'ok': True}


SHAPE4 = 4
BODY_NARROW4 = 0.1
BODY_ROUND4 = 0.08
FRONT_IN = 0.022
HIND_IN = 0.03
LEGS = {'arm': FRONT_IN, 'paw': FRONT_IN, 'thigh': HIND_IN, 'shin': HIND_IN, 'hfoot': HIND_IN}


def reshape4():
    o = bpy.data.objects['DogWeb']
    if o.get('shape_version', 0) >= SHAPE4:
        return {'skipped': True}
    if o.get('shape_version', 0) < SHAPE3:
        reshape3()
    gi = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        p = v.co
        w = {gi[g.group]: g.weight for g in v.groups}
        body = min(1.0, w.get('hips', 0) + w.get('spine', 0) + w.get('chest', 0) + 0.4 * w.get('neck', 0))
        t = max(-1.0, min(1.0, (p.z - BODY_ZC) / BODY_HZ))
        p.x *= 1 - body * (BODY_NARROW4 + BODY_ROUND4 * t * t)
        for side, sign in (('L', 1), ('R', -1)):
            p.x -= sign * sum(d * w.get(f'{n}.{side}', 0) for n, d in LEGS.items())
    arm = bpy.data.objects['StandRig']
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for n, d in LEGS.items():
        for side, sign in (('L', 1), ('R', -1)):
            b = arm.data.edit_bones[f'{n}.{side}']
            b.head.x -= sign * d
            b.tail.x -= sign * d
    bpy.ops.object.mode_set(mode='OBJECT')
    o.data.update()
    o['shape_version'] = SHAPE4
    return {'ok': True}


FEET_VERSION = 1
WRIST_Z = 0.08


def add_front_feet():
    o = bpy.data.objects['DogWeb']
    if o.get('feet_version', 0) >= FEET_VERSION:
        return {'skipped': True}
    arm = bpy.data.objects['StandRig']
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    for side in 'LR':
        paw = eb[f'paw.{side}']
        t = (paw.head.z - WRIST_Z) / (paw.head.z - paw.tail.z)
        head = paw.head.lerp(paw.tail, t)
        b = eb.get(f'fpaw.{side}') or eb.new(f'fpaw.{side}')
        b.head = head
        b.tail = (head.x, head.y - 0.06, 0.02)
        b.roll = 0
        b.parent = paw
        b.use_deform = True
    bpy.ops.object.mode_set(mode='OBJECT')
    before = read_weights(o)
    after = []
    for v, w0 in zip(o.data.vertices, before):
        w = dict(w0)
        for side in 'LR':
            n = f'paw.{side}'
            if n in w:
                f = sm(WRIST_Z + 0.02, WRIST_Z - 0.03, v.co.z)
                moved = w[n] * f
                w[n] -= moved
                w[f'fpaw.{side}'] = w.get(f'fpaw.{side}', 0) + moved
        after.append({k: x for k, x in w.items() if x > 1e-4})
    after = [dict(sorted(w.items(), key=lambda kv: -kv[1])[:4]) for w in after]
    write_weights(o, before, after)
    o['feet_version'] = FEET_VERSION
    return {'ok': True}


def ground_clip(name, passes=2):
    import dog
    import dog_real_motion as M
    arm = bpy.data.objects['StandRig']
    web = bpy.data.objects['DogWeb']
    sc = bpy.context.scene
    frames, fn = M.ANIMS[name]
    M.GROUND[name] = [0.0] * (frames + 1)
    for _ in range(passes):
        dog._bake(arm, name, frames, fn, step=1)
        arm.animation_data.action = bpy.data.actions[name]
        lift = []
        for f in range(frames + 1):
            sc.frame_set(f)
            e = web.evaluated_get(bpy.context.evaluated_depsgraph_get())
            m = e.to_mesh()
            lift.append(-min((web.matrix_world @ v.co).z for v in m.vertices))
            e.to_mesh_clear()
        M.GROUND[name] = [old + max(d, 0.0) for old, d in zip(M.GROUND[name], lift)]
    dog._bake(arm, name, frames, fn, step=2)
    return [round(x, 3) for x in M.GROUND[name][::6]]


def bake_all():
    import dog
    import dog_real_motion as motion
    arm = bpy.data.objects['StandRig']
    bpy.context.scene.render.fps = 30
    for name, (frames, fn) in motion.ANIMS.items():
        if name not in ('run', 'lie', 'wake'):
            dog._bake(arm, name, frames, fn, step=1 if name == 'wag' else 2)
    ground_run()
    ground_clip('lie')
    ground_clip('wake')
    return list(motion.ANIMS)


def main(save=True):
    res = {'fix': run(), 'baked': bake_all()}
    if save:
        bpy.ops.wm.save_mainfile()
    return res
