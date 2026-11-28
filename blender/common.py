import os

import bpy

ROOT = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(ROOT, 'tex')


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


def reset_scene():
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    for o in list(bpy.context.scene.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.metaballs, bpy.data.materials, bpy.data.armatures,
                 bpy.data.actions, bpy.data.textures, bpy.data.cameras, bpy.data.lights, bpy.data.curves):
        for d in list(coll):
            if d.users == 0:
                coll.remove(d)
    for img in list(bpy.data.images):
        if img.users == 0:
            bpy.data.images.remove(img)


def activate(obj, select=()):
    bpy.ops.object.select_all(action='DESELECT')
    for o in (obj, *select):
        o.select_set(True)
    bpy.context.view_layer.objects.active = obj


def bsdf(m):
    return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def material(name, color, rough=0.6, sheen=0.0, sheen_tint=None, spec=0.5, emission=None, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    p = bsdf(m)
    p.inputs['Base Color'].default_value = srgb(color) if isinstance(color, str) else color
    p.inputs['Roughness'].default_value = rough
    p.inputs['Specular IOR Level'].default_value = spec
    p.inputs['Metallic'].default_value = metal
    if sheen:
        p.inputs['Sheen Weight'].default_value = sheen
        p.inputs['Sheen Roughness'].default_value = 0.5
        p.inputs['Sheen Tint'].default_value = srgb(sheen_tint or '#ffffff')
    if emission:
        p.inputs['Emission Color'].default_value = srgb(emission)
        p.inputs['Emission Strength'].default_value = 1.0
    return m


def link(obj, coll=None):
    (coll or bpy.context.scene.collection).objects.link(obj)
    return obj


def apply_modifiers(obj):
    activate(obj)
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def tri_count(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def preview_stage(target=(0, 0, 0.2), dist=1.25, elev=0.32, azim=-0.75, floor='#eef8fd', size=(1200, 1200)):
    import math
    from mathutils import Vector
    scn = bpy.context.scene
    scn.render.engine = 'BLENDER_EEVEE'
    scn.render.resolution_x, scn.render.resolution_y = size
    scn.render.film_transparent = False
    scn.view_settings.view_transform = 'AgX'
    scn.view_settings.look = 'AgX - Base Contrast'
    try:
        scn.eevee.use_shadows = True
        scn.eevee.use_raytracing = True
        scn.eevee.taa_render_samples = 64
    except AttributeError:
        pass

    world = bpy.data.worlds.get('Preview') or bpy.data.worlds.new('Preview')
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = srgb('#dff2fb')
    bg.inputs['Strength'].default_value = 0.9
    scn.world = world

    for n in ('PreviewFloor', 'PreviewCam', 'PreviewKey', 'PreviewFill'):
        o = bpy.data.objects.get(n)
        if o:
            bpy.data.objects.remove(o, do_unlink=True)

    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=3, fill_type='NGON', location=(0, 0, 0))
    fl = bpy.context.object
    fl.name = 'PreviewFloor'
    fl.data.materials.append(material('PreviewFloor', floor, rough=0.9))

    cam_data = bpy.data.cameras.new('PreviewCam')
    cam_data.lens = 70
    cam = link(bpy.data.objects.new('PreviewCam', cam_data))
    t = Vector(target)
    cam.location = t + Vector((math.cos(azim) * math.cos(elev), math.sin(azim) * math.cos(elev), math.sin(elev))) * dist
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scn.camera = cam

    key = bpy.data.lights.new('PreviewKey', 'AREA')
    key.energy = 120
    key.size = 1.5
    key.color = srgb('#fff4e6')[:3]
    k = link(bpy.data.objects.new('PreviewKey', key))
    k.location = (-1.2, -1.4, 2.0)
    k.rotation_euler = (Vector((0, 0, 0.2)) - k.location).to_track_quat('-Z', 'Y').to_euler()

    fill = bpy.data.lights.new('PreviewFill', 'AREA')
    fill.energy = 40
    fill.size = 2
    fill.color = srgb('#dff2fb')[:3]
    f = link(bpy.data.objects.new('PreviewFill', fill))
    f.location = (1.6, 0.6, 1.0)
    f.rotation_euler = (Vector((0, 0, 0.2)) - f.location).to_track_quat('-Z', 'Y').to_euler()
    return cam


def render(path):
    scn = bpy.context.scene
    scn.render.filepath = path
    scn.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
    return path


def contact_sheet(paths, out, cols=2):
    import numpy as np
    imgs = []
    for p in paths:
        im = bpy.data.images.load(p, check_existing=False)
        w, h = im.size
        a = np.empty(w * h * 4, np.float32)
        im.pixels.foreach_get(a)
        imgs.append(a.reshape(h, w, 4))
        bpy.data.images.remove(im)
    h, w = imgs[0].shape[:2]
    rows = (len(imgs) + cols - 1) // cols
    sheet = np.ones((rows * h, cols * w, 4), np.float32)
    for i, a in enumerate(imgs):
        r, c = divmod(i, cols)
        sheet[(rows - 1 - r) * h:(rows - r) * h, c * w:(c + 1) * w] = a
    img = bpy.data.images.new('sheet', cols * w, rows * h, alpha=True)
    img.pixels.foreach_set(sheet.ravel())
    img.filepath_raw = out
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)
    return out


def use_scene(name):
    scn = bpy.data.scenes.get(name) or bpy.data.scenes.new(name)
    bpy.context.window.scene = scn
    return scn
