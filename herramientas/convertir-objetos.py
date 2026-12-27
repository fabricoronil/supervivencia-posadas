"""Aliviana objetos y texturas de Poly Haven (licencia CC0) para la web.
Uso: python convertir-objetos.py <carpeta con mod/ y tex/>      Necesita: pip install bpy pillow
"""
import bpy, glob, os, sys
from PIL import Image
E_ = sys.argv[1]; RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PUB = os.path.join(RAIZ, 'public')
os.makedirs(PUB + '/texturas', exist_ok=True)
NOM = {'asphalt_02': 'asfalto', 'pavement_03': 'vereda', 'leafy_grass': 'pasto', 'red_dirt_mud_01': 'tierra', 'worn_plaster_wall': 'pared-gastada',
       'brick_wall_001': 'ladrillo', 'rusty_corrugated_iron': 'chapa', 'concrete_floor_worn_001': 'terraza', 'coast_sand_01': 'arena', 'painted_plaster_wall': 'pared'}
for a, b in NOM.items():
    Image.open(f'{E_}/tex/{a}_Diffuse.jpg').convert('RGB').resize((768, 768), Image.LANCZOS).save(f'{PUB}/texturas/{b}.webp', quality=80)
    if b in ('asfalto', 'vereda', 'tierra', 'ladrillo'):
        Image.open(f'{E_}/tex/{a}_nor_gl.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{PUB}/texturas/{b}-relieve.webp', quality=80)
OBJ = {'baseball_bat': ('bate', 700), 'concrete_road_barrier': ('barrera', 500), 'trashbag': ('bolsa', 700), 'covered_car': ('auto-tapado', 3500),
       'painted_wooden_bench': ('banco', 900), 'cardboard_box_01': ('caja', 400), 'street_lamp_01': ('farol', 1800), 'old_tyre': ('goma', 700), 'medical_box': ('botiquin', 700)}
for a, (b, caras) in OBJ.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{E_}/mod/{a}/{a}.gltf')
    ms = [o for o in bpy.data.objects if o.type == 'MESH']
    # queda la imagen de color y la de relieve, chicas
    for im in bpy.data.images:
        if im.size[0] > 512: im.scale(512, 512)
    for o in ms:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
    if len(ms) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > caras:
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = caras / n; bpy.ops.object.modifier_apply(modifier='d')
    f = f'{PUB}/modelos/{b}.glb'
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_image_format='WEBP', export_image_quality=78, export_yup=True)
    print('OBJ', b, n, '->', sum(len(p.vertices) - 2 for p in o.data.polygons), [round(x, 2) for x in o.dimensions], os.path.getsize(f) // 1024, 'KB')
