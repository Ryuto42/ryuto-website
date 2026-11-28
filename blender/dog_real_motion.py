import math

TAU = 2 * math.pi


def clamp01(x):
    return max(0.0, min(1.0, x))


def smooth(e0, e1, x):
    t = clamp01((x - e0) / (e1 - e0))
    return t * t * (3 - 2 * t)


def window(t, a, b, c, d):
    return smooth(a, b, t) * (1 - smooth(c, d, t))


def wave(t, *terms):
    return sum(a * math.sin(TAU * (f * t + p)) for a, f, p in terms)


def keys(t, ks):
    if t <= ks[0][0]:
        return ks[0][1]
    for (t0, v0), (t1, v1) in zip(ks, ks[1:]):
        if t <= t1:
            u = smooth(t0, t1, t)
            if isinstance(v0, tuple):
                return tuple(a + (b - a) * u for a, b in zip(v0, v1))
            return v0 + (v1 - v0) * u
    return ks[-1][1]


def add(*rs):
    return tuple(sum(c) for c in zip(*rs))


def merge(*poses):
    out = {}
    for p in poses:
        for bone, d in p.items():
            o = out.setdefault(bone, {})
            for k, v in d.items():
                if k in ('rot', 'loc') and k in o:
                    o[k] = add(o[k], v)
                else:
                    o[k] = v
    return out


def lerp_pose(a, b, t):
    out = {}
    for bone in set(a) | set(b):
        pa, pb = a.get(bone, {}), b.get(bone, {})
        d = {}
        for k in ('rot', 'loc'):
            va, vb = pa.get(k, (0, 0, 0)), pb.get(k, (0, 0, 0))
            d[k] = tuple(x + (y - x) * t for x, y in zip(va, vb))
        sa, sb = pa.get('scale', (1, 1, 1)), pb.get('scale', (1, 1, 1))
        d['scale'] = tuple(x + (y - x) * t for x, y in zip(sa, sb))
        out[bone] = d
    return out


def stagger(a, b, t, groups):
    out = {}
    for bone in set(a) | set(b):
        s, e = groups.get(bone, (0.0, 1.0))
        out.update(lerp_pose({bone: a.get(bone, {})}, {bone: b.get(bone, {})}, smooth(s, e, t)))
    return out


def eyes(closed):
    sq = 1 - 0.9 * clamp01(closed)
    return {'eye.L': {'scale': (1, 1, sq)}, 'eye.R': {'scale': (1, 1, sq)}}


def blinks(t, times, width=0.012):
    return max((smooth(width, 0, abs(t - at)) for at in times), default=0.0)


def breath(t, n):
    p = (t * n) % 1
    return smooth(0, 0.38, p) * (1 - smooth(0.38, 1.0, p))


TAIL_SIT = -15
TAIL_REST = -68

SIT = {
    'root': {'loc': (0, 0, -0.021)},
    'hips': {'rot': (-56.8, 0, 0), 'loc': (0, -0.03, -0.36)},
    'spine': {'rot': (6.6, 0, 0)},
    'chest': {'rot': (1.5, 0, 0)},
    'neck': {'rot': (48.8, 0, 0)},
    'arm.L': {'rot': (46.4, 0.4, 1.3)}, 'arm.R': {'rot': (46.4, -0.4, -1.3)},
    'paw.L': {'rot': (8.5, -1.2, 0.2)}, 'paw.R': {'rot': (8.5, 1.2, -0.2)},
    'thigh.L': {'rot': (-95, 0, 8)}, 'thigh.R': {'rot': (-95, 0, -8)},
    'shin.L': {'rot': (165, 0, 0)}, 'shin.R': {'rot': (165, 0, 0)},
    'hfoot.L': {'rot': (-90, 0, 0)}, 'hfoot.R': {'rot': (-90, 0, 0)},
    'tail': {'rot': (TAIL_SIT, 0, 0)},
}

DOWN = {
    'root': {'loc': (0, 0, -0.325)},
    'hips': {'rot': (-4, 0, 0)},
    'chest': {'rot': (2, 0, 0)},
    'neck': {'rot': (18, 0, 0)},
    'head': {'rot': (6, 0, 0)},
    'arm.L': {'rot': (-80, 0, -3)}, 'arm.R': {'rot': (-80, 0, 3)},
    'paw.L': {'rot': (6, 0, 0)}, 'paw.R': {'rot': (6, 0, 0)},
    'thigh.L': {'rot': (-85, 0, 14)}, 'thigh.R': {'rot': (-85, 0, -14)},
    'shin.L': {'rot': (165, 0, 0)}, 'shin.R': {'rot': (165, 0, 0)},
    'hfoot.L': {'rot': (-80, 0, 0)}, 'hfoot.R': {'rot': (-80, 0, 0)},
    'tail': {'rot': (-95, 0, 0)},
}

SLEEP = {
    'root': {'loc': (-0.422, 0.011, 0.1759), 'rot': (0, 90, 0)},
    'neck': {'rot': (62, 0, 0)},
    'head': {'rot': (-22, 0, 0)},
    'ear.L': {'rot': (0, 40, 0)},
    'arm.L': {'rot': (-30, 0, 0)},
    'arm.R': {'rot': (-30, -40, 0)},
    'paw.L': {'rot': (85, 0, 0)},
    'paw.R': {'rot': (85, 0, 0)},
    'fpaw.L': {'rot': (40, 0, 0)},
    'fpaw.R': {'rot': (60, 0, 0)},
    'thigh.L': {'rot': (-60, 10, 0)},
    'thigh.R': {'rot': (-60, -25, 0)},
    'shin.L': {'rot': (100, 0, 0)},
    'shin.R': {'rot': (100, 0, 0)},
    'hfoot.L': {'rot': (-40, 0, 0)},
    'hfoot.R': {'rot': (-40, 0, 0)},
    'tail': {'rot': (-140, -20, 0)},
}

BOW = {
    'hips': {'rot': (31.4, 0, 0)},
    'spine': {'rot': (-3.5, 0, 0)},
    'chest': {'rot': (8.4, 0, 0)},
    'neck': {'rot': (-44.8, 0, 0)},
    'head': {'rot': (8.4, 0, 0)},
    'arm.L': {'rot': (-66.0, 0, 0)}, 'arm.R': {'rot': (-66.0, 0, 0)},
    'paw.L': {'rot': (-51.2, 0, 0)}, 'paw.R': {'rot': (-51.2, 0, 0)},
    'thigh.L': {'rot': (-31.4, 0, 0)}, 'thigh.R': {'rot': (-31.4, 0, 0)},
    'tail': {'rot': (-26.7, 0, 0)},
}


def gait_leg(p, stance, amp, lift):
    if p < stance:
        a = -amp + 2 * amp * (p / stance)
        f = 0.0
    else:
        u = (p - stance) / (1 - stance)
        a = amp - 2 * amp * smooth(0, 1, u)
        f = math.sin(math.pi * u) * lift
    return a, f


def legs(t, phases, stance, amp_f, amp_h, lift_f, lift_h):
    out = {}
    for leg, ph in phases.items():
        a, f = gait_leg((t - ph) % 1, stance, amp_f if leg[0] == 'F' else amp_h, 1.0)
        s = leg[1]
        if leg[0] == 'F':
            out[f'arm.{s}'] = {'rot': (a - 6 * f * lift_f, 0, 0)}
            out[f'paw.{s}'] = {'rot': (55 * f * lift_f, 0, 0)}
        else:
            out[f'thigh.{s}'] = {'rot': (a - 14 * f * lift_h, 0, 0)}
            out[f'shin.{s}'] = {'rot': (34 * f * lift_h, 0, 0)}
    return out


def pose_idle(t):
    look = keys(t, [(0, (0, 0, 0)), (0.12, (0, 0, 0)), (0.2, (-4, 0, 22)), (0.34, (-4, 4, 22)), (0.42, (2, 0, 0)),
                    (0.55, (2, 0, 0)), (0.6, (-8, -6, -14)), (0.68, (-8, -10, -14)), (0.76, (0, 0, 0)), (1, (0, 0, 0))])
    sniff_air = window(t, 0.8, 0.83, 0.9, 0.94)
    br = breath(t, 4)
    shift = wave(t, (1, 1, 0.1), (0.4, 2, 0.3))
    return merge({
        'root': {'loc': (0.004 * shift, 0, -0.003 * br)},
        'hips': {'rot': (0, 1.5 * shift, 0)},
        'spine': {'rot': (0.8 * br, 0, 0)},
        'chest': {'rot': (-1.2 * br, -1.0 * shift, 0)},
        'neck': {'rot': (look[0] * 0.5 - 6 * sniff_air, 0, look[2] * 0.45)},
        'head': {'rot': (look[0] * 0.5 - 4 * sniff_air + 1.2 * math.sin(TAU * 18 * t) * sniff_air, look[1], look[2] * 0.55)},
        'ear.L': {'rot': (0, -10 * window(t, 0.2, 0.23, 0.3, 0.36) + 3 * wave(t, (1, 3, 0.2)), 0)},
        'ear.R': {'rot': (0, 10 * window(t, 0.62, 0.64, 0.7, 0.75) - 3 * wave(t, (1, 3, 0.4)), 0)},
        'tail': {'rot': (TAIL_REST + wave(t, (3, 2, 0.1)), 0, wave(t, (10, 2, 0), (4, 5, 0.3)) + 18 * math.sin(TAU * 8 * t) * window(t, 0.42, 0.46, 0.56, 0.6))},
        'arm.L': {'rot': (1.5 * shift, 0, 0)}, 'arm.R': {'rot': (-1.5 * shift, 0, 0)},
    }, eyes(blinks(t, [0.09, 0.31, 0.345, 0.58, 0.86])))


def pose_walk(t):
    ph = {'HL': 0.0, 'FL': 0.26, 'HR': 0.5, 'FR': 0.76}
    lg = legs(t, ph, 0.62, 17, 19, 1.0, 1.0)
    bob = math.cos(TAU * 2 * (t - 0.08))
    return merge(lg, {
        'root': {'loc': (0, 0, -0.008 * bob - 0.006)},
        'hips': {'rot': (0, 3.5 * math.sin(TAU * t), 2.5 * math.sin(TAU * t))},
        'spine': {'rot': (1.0 * bob, 0, -1.5 * math.sin(TAU * t))},
        'chest': {'rot': (0, -3 * math.sin(TAU * (t - 0.26)), -2 * math.sin(TAU * (t - 0.26)))},
        'neck': {'rot': (2 + 2.5 * math.cos(TAU * 2 * (t - 0.2)), 0, 2 * math.sin(TAU * (t - 0.3)))},
        'head': {'rot': (-1.5 * math.cos(TAU * 2 * (t - 0.24)), 1.5 * math.sin(TAU * t), 0)},
        'ear.L': {'rot': (5 * math.cos(TAU * 2 * (t - 0.32)), -3 * math.sin(TAU * (t - 0.4)), 0)},
        'ear.R': {'rot': (5 * math.cos(TAU * 2 * (t - 0.34)), 3 * math.sin(TAU * (t - 0.9)), 0)},
        'tail': {'rot': (TAIL_REST + 12 + 3 * math.cos(TAU * 2 * (t - 0.3)), 0, 16 * math.sin(TAU * (t - 0.15)) + 5 * math.sin(TAU * 3 * t))},
    })


RUN_PHASES = {'HL': 0.0, 'HR': 0.18, 'FL': 0.18, 'FR': 0.36}
RUN_STANCE = 0.40
RUN_DZ = []


def run_dz(t):
    if not RUN_DZ:
        return 0.0
    x = (t % 1) * len(RUN_DZ)
    i = int(x)
    a, b = RUN_DZ[i % len(RUN_DZ)], RUN_DZ[(i + 1) % len(RUN_DZ)]
    return a + (b - a) * (x - i)


def pose_run(t):
    lg = legs(t, RUN_PHASES, RUN_STANCE, 20, 21, 1.45, 1.3)
    rock = math.cos(TAU * (t - 0.62))
    pitch = 5.0 * rock
    flex = math.sin(TAU * (t - 0.2))
    spine = 3.0 * flex
    chest = -2.0 * flex
    front = pitch + spine + chest
    air = smooth(0.15, 0.85, 0.5 + 0.5 * math.cos(TAU * (t - 0.9)))
    comp = {f'thigh.{s}': {'rot': (-pitch, 0, 0)} for s in 'LR'}
    comp.update({f'arm.{s}': {'rot': (-front, 0, 0)} for s in 'LR'})
    return merge(lg, comp, {
        'root': {'loc': (0, 0, 0.035 * air - 0.022 + run_dz(t))},
        'hips': {'rot': (pitch, 0, 1.5 * math.sin(TAU * t))},
        'spine': {'rot': (spine, 0, 0)},
        'chest': {'rot': (chest, 0, 0)},
        'neck': {'rot': (-4 - 0.6 * front + 3 * math.cos(TAU * (t - 0.55)), 0, 0)},
        'head': {'rot': (4 - 0.3 * front, 0, 0)},
        'ear.L': {'rot': (-16 + 12 * math.sin(TAU * (t - 0.75)), -8, 0)},
        'ear.R': {'rot': (-16 + 12 * math.sin(TAU * (t - 0.78)), 8, 0)},
        'tail': {'rot': (TAIL_REST - 8 + 7 * math.sin(TAU * (t - 0.85)), 0, 5 * math.sin(TAU * t))},
        'tail.001': {'rot': (6 * math.sin(TAU * (t - 0.95)), 0, 0)},
    })


def pose_sniff(t):
    spot = keys(t, [(0, (0, 0)), (0.28, (0, 0)), (0.36, (-14, 0.01)), (0.6, (-14, 0.01)), (0.68, (10, 0)), (0.9, (10, 0)), (1, (0, 0))])
    burst = max(window(t, 0.04, 0.07, 0.24, 0.27), window(t, 0.4, 0.43, 0.56, 0.59), window(t, 0.71, 0.74, 0.86, 0.89))
    sn = burst * (math.sin(TAU * 26 * t) * 0.5 + 0.5 * math.sin(TAU * 13 * t))
    step = window(t, 0.3, 0.34, 0.38, 0.42)
    return merge({
        'root': {'loc': (0, 0, -0.03)},
        'hips': {'rot': (4, 0, 0)},
        'chest': {'rot': (8, 0, spot[0] * 0.2)},
        'neck': {'rot': (52, 0, spot[0] * 0.5)},
        'head': {'rot': (24 + 2.2 * sn, 0, spot[0] * 0.5)},
        'arm.L': {'rot': (-4 - 10 * step, 0, 0)}, 'paw.L': {'rot': (30 * step, 0, 0)},
        'arm.R': {'rot': (4, 0, 0)},
        'ear.L': {'rot': (8, -3 * sn, 0)}, 'ear.R': {'rot': (8, 3 * sn, 0)},
        'tail': {'rot': (TAIL_REST + 15, 0, wave(t, (9, 3, 0), (4, 7, 0.2)))},
    }, eyes(blinks(t, [0.5, 0.95])))


def pose_sit(t):
    look = keys(t, [(0, (0, 0, 0)), (0.15, (0, 0, 0)), (0.22, (-2, 10, -18)), (0.4, (-2, 12, -18)), (0.47, (-10, 0, 4)),
                    (0.6, (-10, -4, 6)), (0.68, (0, 0, 0)), (1, (0, 0, 0))])
    br = breath(t, 3)
    pant = window(t, 0.72, 0.76, 0.93, 0.97)
    return merge(SIT, {
        'spine': {'rot': (0.8 * br, 0, 0)},
        'chest': {'rot': (-1.2 * br - 1.5 * pant * math.sin(TAU * 24 * t), 0, 0)},
        'neck': {'rot': (look[0] * 0.5, 0, look[2] * 0.45)},
        'head': {'rot': (look[0] * 0.5, look[1], look[2] * 0.55)},
        'jaw': {'rot': (10 * pant + 2 * pant * math.sin(TAU * 24 * t), 0, 0)},
        'tongue': {'loc': (0, -0.02 * pant, -0.004 * pant)},
        'ear.L': {'rot': (0, -8 * window(t, 0.2, 0.23, 0.38, 0.44), 0)},
        'ear.R': {'rot': (0, 8 * window(t, 0.2, 0.24, 0.38, 0.45), 0)},
        'tail': {'rot': (0, 0, wave(t, (6, 2, 0)) + 22 * math.sin(TAU * 10 * t) * window(t, 0.5, 0.53, 0.62, 0.66))},
    }, eyes(blinks(t, [0.08, 0.33, 0.55, 0.585, 0.9])))


def pose_sleep(t):
    br = breath(t, 3)
    twitch = window(t, 0.62, 0.63, 0.65, 0.67)
    dream = window(t, 0.8, 0.82, 0.86, 0.88) * math.sin(TAU * 20 * t)
    return merge(SLEEP, {
        'root': {'loc': (0, 0, 0.004 * br)},
        'spine': {'rot': (-1.5 * br, 0, 0)},
        'chest': {'rot': (1.5 * br, 0, 0)},
        'neck': {'rot': (0.6 * br, 0, 0)},
        'ear.L': {'rot': (0, -10 * twitch, 0)},
        'arm.R': {'rot': (6 * dream, 0, 0)}, 'paw.R': {'rot': (10 * dream, 0, 0)},
        'tail': {'rot': (0, 0, 4 * window(t, 0.3, 0.33, 0.36, 0.4))},
    }, eyes(1))


def pose_lie(t):
    end = pose_sleep(0)
    down = merge(DOWN, eyes(0))
    groups = {'arm.L': (0.0, 0.5), 'arm.R': (0.05, 0.55), 'paw.L': (0.0, 0.5), 'paw.R': (0.05, 0.55),
              'chest': (0.05, 0.55), 'spine': (0.1, 0.65), 'root': (0.1, 0.8), 'hips': (0.3, 0.85),
              'thigh.L': (0.3, 0.85), 'thigh.R': (0.35, 0.9), 'shin.L': (0.3, 0.85), 'shin.R': (0.35, 0.9),
              'hfoot.L': (0.3, 0.85), 'hfoot.R': (0.35, 0.9), 'neck': (0.4, 0.9), 'head': (0.4, 0.9), 'tail': (0.5, 1.0)}
    if t < 0.45:
        p = stagger({}, down, t / 0.45, groups)
    else:
        u = (t - 0.45) / 0.55
        roll = smooth(0.0, 0.75, u)
        p = lerp_pose(down, end, roll)
        p = merge(p, eyes(smooth(0.55, 1.0, u)))
        p['eye.L'] = p['eye.R'] = eyes(smooth(0.55, 1.0, u))['eye.L']
    sigh = window(t, 0.8, 0.88, 0.92, 0.99)
    return merge(p, {'chest': {'rot': (-2 * sigh, 0, 0)}})


def pose_wake(t):
    sleep = merge(pose_sleep(0), eyes(0))
    head_up = merge(DOWN, {'neck': {'rot': (-4, 0, 0)}, 'head': {'rot': (-4, 0, 0)}})
    sphinx = lerp_pose(sleep, head_up, smooth(0.1, 0.3, t))
    if t < 0.5:
        p = sphinx
    elif t < 0.66:
        p = lerp_pose(sphinx, BOW, smooth(0.5, 0.66, t))
    elif t < 0.78:
        p = merge(BOW, {'root': {'loc': (0, 0.01 * math.sin(TAU * 4 * (t - 0.66)), 0)}})
    else:
        p = lerp_pose(BOW, {}, smooth(0.78, 1.0, t))
    yawn = window(t, 0.28, 0.36, 0.44, 0.52)
    shake = window(t, 0.9, 0.93, 0.97, 1.0) * math.sin(TAU * 14 * t)
    open_eye = 1 - smooth(0.02, 0.12, t)
    squint = 0.7 * yawn
    return merge(p, {
        'jaw': {'rot': (26 * yawn, 0, 0)},
        'head': {'rot': (-16 * yawn, 4 * shake, 0)},
        'tongue': {'loc': (0, -0.015 * yawn, -0.005 * yawn)},
        'ear.L': {'rot': (-8 * yawn, 0, 0)}, 'ear.R': {'rot': (-8 * yawn, 0, 0)},
        'tail': {'rot': (0, 0, 20 * math.sin(TAU * 6 * t) * smooth(0.8, 0.9, t))},
    }, eyes(max(open_eye, squint, blinks(t, [0.6]))))


def pose_bark(t):
    load = window(t, 0.0, 0.12, 0.16, 0.22)
    b1 = window(t, 0.16, 0.2, 0.26, 0.38)
    b2 = window(t, 0.5, 0.53, 0.58, 0.7) * 0.75
    b = max(b1, b2)
    hop = window(t, 0.17, 0.2, 0.24, 0.3)
    return {
        'root': {'loc': (0, 0, 0.02 * hop - 0.015 * load)},
        'hips': {'rot': (-2 * load, 0, 0)},
        'chest': {'rot': (5 * load - 6 * b, 0, 0)},
        'neck': {'rot': (6 * load - 10 * b, 0, 0)},
        'head': {'rot': (6 * load - 10 * b, 0, 0)},
        'jaw': {'rot': (24 * b, 0, 0)},
        'arm.L': {'rot': (-10 * hop, 0, 0)}, 'arm.R': {'rot': (-10 * hop, 0, 0)},
        'paw.L': {'rot': (14 * load, 0, 0)}, 'paw.R': {'rot': (14 * load, 0, 0)},
        'ear.L': {'rot': (-10 * b, -10 * b, 0)}, 'ear.R': {'rot': (-10 * b, 10 * b, 0)},
        'tail': {'rot': (TAIL_REST + 30 + 8 * b, 0, 18 * math.sin(TAU * 3 * t) * (1 - t))},
    }


def pose_jump(t):
    crouch = window(t, 0.0, 0.24, 0.27, 0.33)
    push = window(t, 0.26, 0.31, 0.34, 0.42)
    air_u = clamp01((t - 0.32) / 0.38)
    h = math.sin(math.pi * air_u) if 0.32 < t < 0.7 else 0.0
    tuck = smooth(0.34, 0.45, t) * (1 - smooth(0.58, 0.68, t))
    land = window(t, 0.68, 0.73, 0.78, 0.92)
    settle = window(t, 0.8, 0.86, 0.9, 1.0)
    pitch = keys(t, [(0, 0), (0.3, 6), (0.38, -16), (0.55, 4), (0.68, 12), (0.76, 2), (1, 0)])
    return {
        'root': {'loc': (0, -0.05 * smooth(0.3, 0.7, t), 0.32 * h - 0.09 * crouch - 0.06 * land + 0.01 * settle)},
        'hips': {'rot': (pitch * 0.6 - 10 * crouch, 0, 0)},
        'spine': {'rot': (8 * crouch - 6 * push + 6 * tuck, 0, 0)},
        'chest': {'rot': (pitch * 0.4 + 6 * crouch, 0, 0)},
        'neck': {'rot': (6 * crouch - 12 * push - 4 * tuck + 8 * land, 0, 0)},
        'head': {'rot': (-6 * push + 4 * land, 0, 0)},
        'arm.L': {'rot': (12 * crouch - 50 * tuck - 10 * land, 0, 0)}, 'arm.R': {'rot': (12 * crouch - 48 * tuck - 10 * land, 0, 0)},
        'paw.L': {'rot': (28 * crouch + 60 * tuck + 10 * land, 0, 0)}, 'paw.R': {'rot': (28 * crouch + 58 * tuck + 10 * land, 0, 0)},
        'thigh.L': {'rot': (-30 * crouch + 30 * push + 20 * tuck - 22 * land, 0, 0)}, 'thigh.R': {'rot': (-30 * crouch + 30 * push + 20 * tuck - 22 * land, 0, 0)},
        'shin.L': {'rot': (40 * crouch - 20 * push + 30 * tuck + 30 * land, 0, 0)}, 'shin.R': {'rot': (40 * crouch - 20 * push + 30 * tuck + 30 * land, 0, 0)},
        'ear.L': {'rot': (-20 * h + 18 * land, -10 * h, 0)}, 'ear.R': {'rot': (-20 * h + 18 * land, 10 * h, 0)},
        'tail': {'rot': (TAIL_REST + 20 - 14 * h + 10 * land, 0, 14 * math.sin(TAU * 4 * t) * settle)},
    }


def pose_eat(t):
    lift = window(t, 0.55, 0.6, 0.68, 0.74)
    chew_on = 1 - window(t, 0.5, 0.54, 0.72, 0.76) * 0.2
    chew = max(0.0, math.sin(TAU * 9 * t)) * chew_on
    gulp = window(t, 0.6, 0.62, 0.64, 0.67)
    pull = window(t, 0.2, 0.22, 0.25, 0.3) + window(t, 0.86, 0.88, 0.9, 0.95)
    return merge({
        'root': {'loc': (0, 0, -0.02)},
        'chest': {'rot': (10, 0, 0)},
        'neck': {'rot': (42 - 26 * lift, 0, 3 * wave(t, (1, 2, 0.1)))},
        'head': {'rot': (28 - 14 * lift + 3 * chew - 6 * pull - 4 * gulp, 0, 0)},
        'jaw': {'rot': (12 * chew * (1 - lift) + 8 * chew * lift, 0, 0)},
        'arm.L': {'rot': (-8, 0, 0)}, 'arm.R': {'rot': (-6, 0, 0)},
        'ear.L': {'rot': (12 - 8 * lift, -4, 0)}, 'ear.R': {'rot': (12 - 8 * lift, 4, 0)},
        'tail': {'rot': (TAIL_REST + 5, 0, wave(t, (12, 2, 0), (6, 5, 0.3)))},
    }, eyes(blinks(t, [0.35, 0.66])))


def pose_play(t):
    big = window(t, 0.0, 0.08, 0.14, 0.32)
    small1 = window(t, 0.4, 0.46, 0.5, 0.6)
    small2 = window(t, 0.66, 0.71, 0.75, 0.84)
    b = big + 0.55 * small1 + 0.4 * small2
    tilt = keys(t, [(0, 0), (0.3, 0), (0.38, 14), (0.62, 14), (0.7, -8), (0.92, -8), (1, 0)])
    return merge(BOW, {
        'root': {'loc': (0.01 * math.sin(TAU * t), 0, 0.05 * b)},
        'hips': {'rot': (0, 0, 6 * math.sin(TAU * t))},
        'chest': {'rot': (-6 * b, 0, 0)},
        'neck': {'rot': (-6 * b, 0, 0)},
        'head': {'rot': (0, tilt, 0)},
        'arm.L': {'rot': (-12 * b, 0, 0)}, 'arm.R': {'rot': (-8 * b, 0, 0)},
        'paw.L': {'rot': (20 * b, 0, 0)}, 'paw.R': {'rot': (16 * b, 0, 0)},
        'ear.L': {'rot': (-10 * b, 0, 0)}, 'ear.R': {'rot': (-10 * b, 0, 0)},
        'jaw': {'rot': (8 * b, 0, 0)},
        'tail': {'rot': (0, 0, 32 * math.sin(TAU * 8 * t) * (0.8 + 0.2 * math.sin(TAU * 2 * t)))},
    })


def pose_wag(t):
    inten = 0.85 + 0.1 * math.sin(TAU * t) + 0.05 * math.sin(TAU * 3 * t + 1)
    sway = wave(t, (1, 1, 0.1), (0.35, 2, 0.6))
    br = breath(t, 2)
    w = TAU * 12 * t
    return merge({
        'spine': {'rot': (0.5 * br, 0, 0)},
        'neck': {'rot': (-14 + 0.6 * br, 0, wave(t, (1.5, 1, 0.3)))},
        'head': {'rot': (-8 + wave(t, (1, 1, 0.7)), wave(t, (5, 1, 0.0), (1.5, 2, 0.4)), wave(t, (2, 1, 0.55)))},
        'ear.L': {'rot': (-6, -1.5 * sway, 0)}, 'ear.R': {'rot': (-6, -1.5 * sway, 0)},
        'tail': {'rot': (-14, 34 * math.sin(w) * inten, 0)},
        'tail.001': {'rot': (0, 30 * math.sin(w - 1.0) * inten, 0)},
    }, eyes(blinks(t, [0.22, 0.64, 0.675], width=0.006)))


GROUND = {}


def grounded(name, fn):
    def pose(t):
        lift = GROUND.get(name)
        if not lift:
            return fn(t)
        x = min(max(t, 0.0), 1.0) * (len(lift) - 1)
        i = min(int(x), len(lift) - 2)
        z = lift[i] + (lift[i + 1] - lift[i]) * (x - i)
        return merge(fn(t), {'root': {'loc': (0, 0, z)}})
    return pose


ANIMS = {
    'idle': (240, pose_idle), 'walk': (32, pose_walk), 'run': (20, pose_run), 'sniff': (120, pose_sniff),
    'sit': (180, pose_sit), 'sleep': (180, pose_sleep), 'lie': (60, grounded('lie', pose_lie)), 'wake': (96, grounded('wake', pose_wake)),
    'bark': (36, pose_bark), 'jump': (40, pose_jump), 'eat': (90, pose_eat), 'play': (48, pose_play),
    'wag': (120, pose_wag),
}
