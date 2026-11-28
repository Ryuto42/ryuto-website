import json
import os
from contextlib import contextmanager

import bpy

from common import ROOT, activate

OUT = os.path.join(ROOT, 'out')
LOOKS_JSON = os.path.join(ROOT, '..', 'app', 'data', 'resident-looks.json')


@contextmanager
def only_actions(keep):
    import io_scene_gltf2 as g
    if not hasattr(bpy.types.Scene, 'gltf_action_filter'):
        bpy.types.Scene.gltf_action_filter = bpy.props.CollectionProperty(type=g.GLTF2_filter_action)
        bpy.types.Scene.gltf_action_filter_active = bpy.props.IntProperty()
    f = bpy.data.scenes[0].gltf_action_filter
    f.clear()
    for a in bpy.data.actions:
        item = f.add()
        item.action = a
        item.keep = keep(a)
    try:
        yield
    finally:
        f.clear()


def _reset_pose(arm):
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.scale = (1, 1, 1)
    bpy.context.scene.frame_set(0)


def _export_rigged(path, arm, meshes, keep_static=False):
    activate(arm, meshes)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        use_active_scene=True,
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_animation_mode='ACTIONS',
        export_force_sampling=True,
        export_frame_step=1,
        export_anim_slide_to_zero=True,
        export_optimize_animation_size=True,
        export_optimize_animation_keep_anim_armature=keep_static,
        export_def_bones=False,
        export_skins=True,
        export_morph_animation=False,
        export_vertex_color='MATERIAL',
        export_image_format='AUTO',
    )


def export_dog(name='dog'):
    os.makedirs(OUT, exist_ok=True)
    bpy.context.window.scene = bpy.data.scenes['Scene']
    arm = bpy.data.objects['DogRig']
    _reset_pose(arm)
    path = os.path.join(OUT, f'{name}.glb')
    with only_actions(lambda a: not a.name.startswith('Res_')):
        _export_rigged(path, arm, [bpy.data.objects['Dog']])
    blend = os.path.join(ROOT, f'{name}.blend')
    bpy.ops.wm.save_as_mainfile(filepath=blend, copy=True, compress=True)
    return {'glb': path, 'glb_bytes': os.path.getsize(path), 'blend': blend}


REAL_DOG_ANIMS = {'idle', 'walk', 'run', 'sniff', 'sit', 'sleep', 'lie', 'wake', 'bark', 'jump', 'eat', 'play', 'wag'}
REAL_DOG_SCALE = 0.4


def _fcurves(action):
    if hasattr(action, 'layers') and action.layers:
        return [fc for layer in action.layers for strip in layer.strips for bag in strip.channelbags for fc in bag.fcurves]
    return list(action.fcurves)


def export_dog_real(name='dog'):
    from mathutils import Matrix
    os.makedirs(OUT, exist_ok=True)
    arm = bpy.data.objects['StandRig']
    _reset_pose(arm)
    for a in bpy.data.actions:
        if a.name in REAL_DOG_ANIMS:
            for fc in _fcurves(a):
                if fc.data_path.endswith('.location'):
                    for k in fc.keyframe_points:
                        k.co.y *= REAL_DOG_SCALE
                        k.handle_left.y *= REAL_DOG_SCALE
                        k.handle_right.y *= REAL_DOG_SCALE
    arm.location, arm.scale = (0, 0, 0), (REAL_DOG_SCALE,) * 3
    activate(arm)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    meshes = []
    for nm in ('DogWeb', 'DogWebEyes'):
        o = bpy.data.objects[nm]
        o.data.transform(Matrix.Scale(REAL_DOG_SCALE, 4))
        o.parent = arm
        o.matrix_parent_inverse = Matrix()
        o.matrix_basis = Matrix()
        meshes.append(o)
    bpy.context.view_layer.update()
    path = os.path.join(OUT, f'{name}.glb')
    with only_actions(lambda a: a.name in REAL_DOG_ANIMS):
        _export_rigged(path, arm, meshes, keep_static=True)
    return {'glb': path, 'glb_bytes': os.path.getsize(path)}

def export_resident(name='resident'):
    import resident
    os.makedirs(OUT, exist_ok=True)
    bpy.context.window.scene = bpy.data.scenes['Resident']
    resident.apply_look(0, 'smile')
    arm = bpy.data.objects['ResidentRig']
    _reset_pose(arm)
    path = os.path.join(OUT, f'{name}.glb')
    with only_actions(lambda a: a.name.startswith('Res_')):
        _export_rigged(path, arm, [bpy.data.objects[n] for n in ('Resident', 'ResidentBook', 'ResidentPhone')])
    looks = {
        'outfits': [{k: o[k] for k in ('name', 'sleeve', 'fore', 'pants', 'shoes')} for o in resident.OUTFITS],
        'expressions': list(resident.EXPRESSIONS),
        'throwRelease': resident.THROW_RELEASE,
    }
    with open(LOOKS_JSON, 'w') as fp:
        json.dump(looks, fp, ensure_ascii=False, indent=2)
        fp.write('\n')
    return {'glb': path, 'glb_bytes': os.path.getsize(path), 'looks': os.path.abspath(LOOKS_JSON)}


def export_room(name='room'):
    os.makedirs(OUT, exist_ok=True)
    scn = bpy.data.scenes['Room']
    bpy.context.window.scene = scn
    objs = [o for o in scn.objects if o.type == 'MESH' and not o.name.startswith('Preview')]
    activate(objs[0], objs[1:])
    path = os.path.join(OUT, f'{name}.glb')
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        use_active_scene=True,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_vertex_color='MATERIAL',
    )
    return {'glb': path, 'glb_bytes': os.path.getsize(path)}
