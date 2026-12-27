"""Convierte un personaje de Microsoft Rocketbox (licencia MIT) en dos modelos livianos para la web:
public/modelos/gente-<id>.glb y public/modelos/zombi-<id>.glb, con sus animaciones.

Uso: python convertir-personaje.py <carpeta con los .fbx y .tga> <Nombre_Rocketbox> <id> <carpeta temporal>
Necesita: pip install bpy pillow   (Python 3.13)
Los golpes, las mordidas y las caídas no vienen en Rocketbox: se arman acá, moviendo los huesos.
"""
import bpy, glob, math, os, random, sys
from mathutils import Matrix, Quaternion, Vector
from PIL import Image, ImageChops, ImageDraw, ImageFilter

BRUTO, NOMBRE, ID, TMP = sys.argv[1:5]
SALIDA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'modelos')
os.makedirs(SALIDA, exist_ok=True); os.makedirs(TMP, exist_ok=True)
B = 'Bip01 '
HUESOS = [('Pelvis', None), ('Spine', 'Pelvis'), ('Spine1', 'Spine'), ('Spine2', 'Spine1'), ('Neck', 'Spine2'), ('Head', 'Neck')]
for l in 'LR':
    HUESOS += [(f'{l} Clavicle', 'Neck'), (f'{l} UpperArm', f'{l} Clavicle'), (f'{l} Forearm', f'{l} UpperArm'), (f'{l} Hand', f'{l} Forearm'),
               (f'{l} Thigh', 'Pelvis'), (f'{l} Calf', f'{l} Thigh'), (f'{l} Foot', f'{l} Calf'), (f'{l} Toe0', f'{l} Foot')]
PADRE = dict(HUESOS); NOMBRES = [h for h, _ in HUESOS]
X = Vector((1, 0, 0)); Y = Vector((0, 1, 0)); Z = Vector((0, 0, 1))
def giro(eje, grados): return Quaternion(eje, math.radians(grados))

def importar(f):
    antes = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f)
    n = set(bpy.data.objects) - antes
    return next(o for o in n if o.type == 'ARMATURE'), [o for o in n if o.type == 'MESH'], n
def borrar(objs):
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    for o in list(objs): bpy.data.objects.remove(o, do_unlink=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
esc = bpy.context.scene

# --- animaciones: rotación en el mundo de cada hueso, cuadro por cuadro (15 por segundo)
def muestrear(nombre, desde=0, cuantos=9999, paso=2):
    arm, _, objs = importar(os.path.join(BRUTO, nombre + '.max.fbx'))
    fin = int(arm.animation_data.action.frame_range[1])
    cuadros = []
    for f in range(1 + desde, min(fin, desde + cuantos) + 1, paso):
        esc.frame_set(f)
        W = {h: arm.matrix_world @ arm.pose.bones[B + h].matrix for h in NOMBRES}
        cuadros.append(({h: W[h].to_quaternion() for h in NOMBRES}, W['Pelvis'].to_translation()))
    borrar(objs)
    return cuadros
def en_el_lugar(c):
    """Saca el avance del cuerpo (lo mueve el juego) y lo deja mirando siempre para adelante."""
    n = len(c); av = c[-1][1] - c[0][1]
    g = Quaternion()
    if av.xy.length > 0.4: g = Quaternion(Z, math.atan2(-1, 0) - math.atan2(av.y, av.x))
    r = []
    med = sum((p - av * (i / (n - 1)) for i, (_, p) in enumerate(c)), Vector()) / n
    for i, (q, p) in enumerate(c):
        d = p - av * (i / (n - 1)) - med; d = g @ d
        r.append(({h: g @ v for h, v in q.items()}, Vector((d.x, d.y, p.z))))
    return r
def mezclar(a, b, t):
    q = {}
    for h in NOMBRES:
        v = b[0][h].copy()
        if a[0][h].dot(v) < 0: v.negate()
        q[h] = a[0][h].slerp(v, t)
    return q, a[1].lerp(b[1], t)
def en_bucle(c, n=6):
    """Funde el final con el principio para que no salte al repetirse."""
    r = c[:-n]
    return [mezclar(c[len(c) - n + i], r[i], (i + 1) / (n + 1)) if i < n else r[i] for i in range(len(r))]
HIJOS = {h: [k for k, p in HUESOS if p == h] for h in NOMBRES}
def rama(h): return [h] + [k for c in HIJOS[h] for k in rama(c)]
def rotar(pose, hueso, *giros):
    q, p = dict(pose[0]), pose[1]
    for eje, grados in giros:
        g = giro(eje, grados)
        for h in rama(hueso): q[h] = g @ q[h]
    return q, p
def suave(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def curva(t, puntos):
    for (a, va), (b, vb) in zip(puntos, puntos[1:]):
        if t <= b: return va + (vb - va) * suave((t - a) / (b - a))
    return puntos[-1][1]

quieto = en_bucle(en_el_lugar(muestrear('m_idle_breathe_01', 0, 100)))
caminar = en_el_lugar(muestrear('m_walk_neutral_01'))[:-1]
correr = en_el_lugar(muestrear('m_run_neutral_01'))[:-1]
saquear = en_bucle(en_el_lugar(muestrear('m_work_mid', 0, 100)))
borracho = en_bucle(en_el_lugar(muestrear('m_idle_drunk_01', 30, 110)), 8)
zcam = en_el_lugar(muestrear('m_walk_drunk'))[:-1]
zcam2 = en_el_lugar(muestrear('m_walk_bruised'))[:-1]
zcor = en_el_lugar(muestrear('m_run_injured'))[:-1]

def brazos(p, izq, der, cabeza=0):
    p = rotar(p, 'L UpperArm', (X, -izq)); p = rotar(p, 'R UpperArm', (X, -der))
    p = rotar(p, 'L Forearm', (X, -15)); p = rotar(p, 'R Forearm', (X, -25))
    return rotar(p, 'Neck', (Y, cabeza), (X, 8)) if cabeza else p
def golpe(base, n=10):
    r = []
    for i in range(n):
        t = i / (n - 1)
        s = curva(t, [(0, 0), (.3, -35), (.55, 45), (1, 0)])
        b = curva(t, [(0, 20), (.3, 150), (.55, 55), (1, 20)])
        c = curva(t, [(0, 30), (.3, 80), (.55, 5), (1, 30)])
        p = rotar(base, 'Spine1', (Z, s), (X, curva(t, [(0, 0), (.3, -8), (.55, 18), (1, 0)])))
        p = rotar(p, 'R UpperArm', (X, -b)); p = rotar(p, 'R Forearm', (X, -c))
        p = rotar(p, 'L UpperArm', (X, -b * .35))
        r.append(p)
    return r
def mordida(base, n=12):
    r = []
    for i in range(n):
        t = i / (n - 1); a = curva(t, [(0, 45), (.4, 105), (.7, 70), (1, 45)])
        p = rotar(base, 'Spine', (X, curva(t, [(0, 5), (.4, 28), (.7, 22), (1, 5)])))
        p = brazos(p, a, a * .95); p = rotar(p, 'Neck', (X, curva(t, [(0, 0), (.4, 20), (1, 0)])))
        r.append((p[0], p[1] + Vector((0, curva(t, [(0, 0), (.4, -.22), (1, 0)]), 0))))
    return r
def caida(base, sentido, n=16):
    """sentido -1: de espaldas; 1: de frente."""
    r = []
    for i in range(n):
        t = i / (n - 1); a = curva(t, [(0, 0), (.75, 1), (1, 1)]) ** 1.5; rod = curva(t, [(0, 0), (.35, 1), (.8, .25), (1, .2)])
        p = rotar(base, 'Pelvis', (X, sentido * 88 * a), (Z, 12 * a))
        eje = giro(Z, 12 * a) @ X
        for l, k in (('L', 1), ('R', .6)):
            p = rotar(p, f'{l} Thigh', (eje, -55 * rod * k)); p = rotar(p, f'{l} Calf', (eje, 80 * rod * k))
        lado = giro(Z, 12 * a) @ Y
        p = rotar(p, 'L UpperArm', (Z, 40 * a), (eje, -25 * a)); p = rotar(p, 'R UpperArm', (Z, -55 * a), (eje, 15 * a))
        p = rotar(p, 'Neck', (Z, 25 * a))
        z = base[1].z * (1 - a) + .13 * a
        r.append((p[0], Vector((base[1].x, base[1].y - sentido * .45 * a, z))))
    return r
CLIPS = {
    'gente': {'quieto': quieto, 'caminar': caminar, 'correr': correr, 'saquear': saquear, 'golpear': golpe(quieto[0]), 'morir': caida(quieto[0], -1)},
    'zombi': {'quieto': [brazos(p, 8, 14, 14) for p in borracho], 'caminar': [brazos(p, 38, 22, 16) for p in zcam],
              'caminar2': [brazos(p, 15, 48, -14) for p in zcam2], 'correr': [brazos(p, 55, 60, 8) for p in zcor],
              'morder': mordida(borracho[0]), 'morir': caida(borracho[0], -1), 'morir2': caida(borracho[0], 1)},
}
ALTO_ORIGEN = quieto[0][1].z

# --- cuerpo: malla + esqueleto limpio de 22 huesos
arm0, mallas, objs = importar(os.path.join(BRUTO, f'{NOMBRE}__{NOMBRE}.fbx'))
arm0.data.pose_position = 'REST'; esc.frame_set(1); bpy.context.view_layer.update()
malla = mallas[0]
reposo = {h: (arm0.matrix_world @ arm0.data.bones[B + h].matrix_local) for h in NOMBRES}
reposo = {h: Matrix.LocRotScale(m.to_translation(), m.to_quaternion(), None) for h, m in reposo.items()}
hueso_padre0 = {b.name: b.parent.name if b.parent else None for b in arm0.data.bones}
mw = malla.matrix_world.copy()
malla.parent = None
for mo in list(malla.modifiers): malla.modifiers.remove(mo)
malla.data.transform(mw); malla.matrix_world = Matrix()
malla.shape_key_clear() if malla.data.shape_keys else None

# atlas: todas las texturas en una sola imagen, así cada personaje se dibuja de una vez
W_, H_ = 1536, 1024
ZONAS = {'body': (0, 0, 1024, 1024), 'head': (1024, 0, 512, 512), 'opacity': (1024, 512, 512, 512), 'equipment': (1024, 512, 512, 512)}
def armar_atlas(clase):
    at = Image.new('RGBA', (W_, H_), (128, 128, 255, 255) if clase == 'normal' else (90, 80, 75, 255))
    for z, (x, y, w, h) in ZONAS.items():
        fs = [f for f in glob.glob(os.path.join(BRUTO, f'{NOMBRE}__*_{z}_{clase}.tga'))]
        if fs: at.paste(Image.open(fs[0]).convert('RGBA').resize((w, h), Image.LANCZOS), (x, y))
    return at
color = armar_atlas('color')
normal = armar_atlas('normal').convert('RGB')
uv = malla.data.uv_layers[0].data
zona_de = {}
for i, mt in enumerate(malla.data.materials):
    zona_de[i] = next((z for z in ZONAS if z in mt.name), None)
print(ID, 'materiales', [m.name for m in malla.data.materials], zona_de)
for pol in malla.data.polygons:
    z = zona_de[pol.material_index]
    if not z: continue
    x, y, w, h = ZONAS[z]
    for li in pol.loop_indices:
        u, v = uv[li].uv; u = min(max(u, 0), 1) if -.01 < u < 1.01 else u % 1; v = min(max(v, 0), 1) if -.01 < v < 1.01 else v % 1
        uv[li].uv = ((x + u * w) / W_, 1 - (y + (1 - v) * h) / H_)
import bmesh
bm = bmesh.new(); bm.from_mesh(malla.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if zona_de[f.material_index] is None], context='FACES')
bm.to_mesh(malla.data); bm.free()

# pesos: dedos -> mano, cara -> cabeza
def destino(n):
    while n and n.removeprefix(B) not in PADRE: n = hueso_padre0.get(n)
    return n.removeprefix(B) if n else 'Pelvis'
grupos = {g.index: destino(g.name) for g in malla.vertex_groups}
pesos = []
for v in malla.data.vertices:
    d = {}
    for g in v.groups: d[grupos[g.group]] = d.get(grupos[g.group], 0) + g.weight
    s = sorted(d.items(), key=lambda k: -k[1])[:4]; t = sum(w for _, w in s) or 1
    pesos.append([(h, w / t) for h, w in s])
malla.vertex_groups.clear()
vg = {h: malla.vertex_groups.new(name=h.replace(' ', '')) for h in NOMBRES}
for i, s in enumerate(pesos):
    for h, w in s: vg[h].add([i], w, 'REPLACE')

ad = bpy.data.armatures.new('Esqueleto'); arm = bpy.data.objects.new('Esqueleto', ad); esc.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
for h in NOMBRES:
    b = ad.edit_bones.new(h.replace(' ', '')); b.length = .1; b.matrix = reposo[h]
    if PADRE[h]: b.parent = ad.edit_bones[PADRE[h].replace(' ', '')]
bpy.ops.object.mode_set(mode='OBJECT')
borrar([o for o in objs if o != malla])
malla.parent = arm; mod = malla.modifiers.new('Esqueleto', 'ARMATURE'); mod.object = arm
RQ = {h: ad.bones[h.replace(' ', '')].matrix_local.to_quaternion() for h in NOMBRES}
RP = ad.bones['Pelvis'].matrix_local.to_translation()
escala = RP.z / ALTO_ORIGEN

def crear_clips(clips):
    arm.animation_data_create()
    for nombre, cuadros in clips.items():
        a = bpy.data.actions.new(nombre); a.use_fake_user = True; arm.animation_data.action = a
        previo = {}
        for i, (q, p) in enumerate(cuadros):
            for h in NOMBRES:
                pb = arm.pose.bones[h.replace(' ', '')]; pb.rotation_mode = 'QUATERNION'
                if PADRE[h]:
                    k = PADRE[h]; b = (RQ[k].inverted() @ RQ[h]).inverted() @ (q[k].inverted() @ q[h])
                else:
                    b = RQ[h].inverted() @ q[h]
                    pb.location = RQ[h].inverted() @ (Vector((p.x, p.y, p.z)) * escala - RP); pb.keyframe_insert('location', frame=i * 2)
                if h in previo and previo[h].dot(b) < 0: b.negate()
                previo[h] = b; pb.rotation_quaternion = b; pb.keyframe_insert('rotation_quaternion', frame=i * 2)

def material(nombre, img, nor):
    m = bpy.data.materials.new(nombre); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    p = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); p.inputs['Roughness'].default_value = .85; p.inputs['Metallic'].default_value = 0
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img); l.new(t.outputs['Color'], p.inputs['Base Color'])
    if any(z == 'opacity' for z in zona_de.values()): l.new(t.outputs['Alpha'], p.inputs['Alpha'])
    if nor:
        t2 = n.new('ShaderNodeTexImage'); t2.image = bpy.data.images.load(nor); t2.image.colorspace_settings.name = 'Non-Color'
        nm = n.new('ShaderNodeNormalMap'); l.new(t2.outputs['Color'], nm.inputs['Color']); l.new(nm.outputs['Normal'], p.inputs['Normal'])
    malla.data.materials.clear(); malla.data.materials.append(m)
    for pol in malla.data.polygons: pol.material_index = 0

def exportar(tipo):
    f = os.path.join(SALIDA, f'{tipo}-{ID}.glb')
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_animation_mode='ACTIONS', export_force_sampling=False, export_image_format='WEBP',
        export_image_quality=82, export_anim_slide_to_zero=True, export_optimize_animation_size=True, export_yup=True, export_skins=True, export_materials='EXPORT')
    print(tipo, ID, os.path.getsize(f) // 1024, 'KB', len(malla.data.polygons), 'caras')
def limpiar():
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)

def pudrir(img):
    """Piel gris verdosa, ropa sucia y sangre seca."""
    az = random.Random(ID); r, g, b, a = img.split(); rgb = Image.merge('RGB', (r, g, b))
    gris = rgb.convert('L')
    piel = Image.merge('RGB', (gris.point(lambda v: int(v * .80)), gris.point(lambda v: int(v * .86)), gris.point(lambda v: int(v * .68))))
    h, s, v = rgb.convert('HSV').split()
    mh = h.point(lambda x: 255 if x < 24 or x > 246 else 0); ms = s.point(lambda x: 255 if 45 < x < 175 else 0); mv = v.point(lambda x: 255 if x > 95 else 0)
    mascara = ImageChops.multiply(ImageChops.multiply(mh, ms), mv).filter(ImageFilter.GaussianBlur(2)).point(lambda x: int(x * .8))
    ropa = Image.blend(rgb, Image.new('RGB', img.size, (62, 50, 38)), .34)
    out = Image.composite(piel, ropa, mascara)
    def manchas(n, rmin, rmax, cajas):
        m = Image.new('L', img.size, 0); d = ImageDraw.Draw(m)
        for _ in range(n):
            x0, y0, x1, y1 = az.choice(cajas); x, y = az.uniform(x0, x1), az.uniform(y0, y1); R = az.uniform(rmin, rmax)
            for _ in range(26):
                k = az.gauss(0, R * .6), az.gauss(0, R * .6); t = az.uniform(R * .08, R * .42)
                d.ellipse((x+k[0]-t, y+k[1]-t, x+k[0]+t, y+k[1]+t), fill=az.randint(150, 235))
            if az.random() < .6: d.line((x, y, x + az.uniform(-6, 6), y + R * 2.4), fill=200, width=int(max(2, R * .16)))
        return m.filter(ImageFilter.GaussianBlur(1.3))
    out = Image.composite(Image.new('RGB', img.size, (30, 24, 18)), out, manchas(16, 30, 80, [(0, 0, 1024, 1024)]).point(lambda x: x // 3))
    out = Image.composite(Image.new('RGB', img.size, (72, 8, 6)), out, manchas(17, 14, 58, [(0, 0, 1024, 1024)]))
    out = Image.composite(Image.new('RGB', img.size, (88, 10, 8)), out, manchas(4, 14, 34, [(1130, 190, 1400, 470)]))
    out.putalpha(a); return out

c1 = os.path.join(TMP, f'{ID}-c.png'); c2 = os.path.join(TMP, f'{ID}-z.png'); n1 = os.path.join(TMP, f'{ID}-n.png')
color.save(c1); pudrir(color).resize((768, 512), Image.LANCZOS).save(c2); normal.resize((768, 512)).save(n1)
crear_clips(CLIPS['gente']); material('gente', c1, n1); exportar('gente'); limpiar()
dec = malla.modifiers.new('Aliviar', 'DECIMATE'); dec.ratio = .5
bpy.context.view_layer.objects.active = malla; malla.modifiers.move(malla.modifiers.find('Aliviar'), 0); bpy.ops.object.modifier_apply(modifier='Aliviar')
crear_clips(CLIPS['zombi']); material('zombi', c2, None); exportar('zombi')
