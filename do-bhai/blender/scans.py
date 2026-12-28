"""Poly Haven CC0 scans -> light GLBs with one 512px webp-able atlas each.  blender -b -P scans.py -- <mod dir> <out dir> name:tris ..."""
import bpy, sys, os
a = sys.argv[sys.argv.index('--') + 1:]; D, OUT = a[0], a[1]
for spec in a[2:]:
    n, t = spec.split(':'); t = int(t); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{D}/{n}/{n}.gltf')
    ms = [o for o in bpy.data.objects if o.type == 'MESH']; tot = sum(len(o.data.loop_triangles) or (o.data.calc_loop_triangles() or len(o.data.loop_triangles)) for o in ms)
    for o in ms:
        bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, t / tot); bpy.ops.object.modifier_apply(modifier='d')
    for im in bpy.data.images:
        if im.size[0] > 512: im.scale(512, 512)
    print('SCAN', n, tot, '->', sum((o.data.calc_loop_triangles(), len(o.data.loop_triangles))[1] for o in ms), [(m.name, m.blend_method) for m in bpy.data.materials], [tuple(round(x, 2) for x in o.dimensions) for o in ms][:6])
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{n}.glb', export_format='GLB', export_image_format='JPEG' if not any(m.blend_method != 'OPAQUE' for m in bpy.data.materials) else 'AUTO', export_jpeg_quality=75, export_apply=True, export_yup=True)
