# Run with Blender in an extracted pack directory. See MODEL-AUDIT.md.
import bpy, sys, glob, os, collections

d = sys.argv[-2]
out = os.path.abspath(sys.argv[-1])
os.makedirs(out, exist_ok=True)
os.chdir(d)
f = glob.glob("source/*.blend") + glob.glob("source/*.[fF][bB][xX]")
if not f:
    print("none")
    quit()
if f[0].endswith("blend"):
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(f[0]), load_ui=False, use_scripts=False)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.abspath(f[0]), use_image_search=False)
from mathutils import Vector
import numpy as np, json, struct, re

spec = {
    "ford": ("mustang", 4.61),
    "honda": ("nsx", 4.43),
    "ac": ("alfa155", 4.45),
    "2021": ("giulia", 4.67),
    "toyota": ("supra", 4.51),
}
name, length = spec[d]
colors = {
    "paint": (0x35689E, 0.55, 0.24),
    "rubber": (0x1D1D23, 0, 0.81),
    "rim": (0xCCCCCE, 0.78, 0.28),
    "glass": (0x24384C, 0.35, 0.12),
    "trim": (0x24262D, 0.12, 0.48),
    "chrome": (0xCECED2, 0.8, 0.21),
    "light": (0xCDDFFF, 0.56, 0.14),
    "rear": (0xD60713, 0.5, 0.21),
    "amber": (0xFF9218, 0.4, 0.28),
    "leather": (0x502E26, 0.06, 0.68),
}


def kind(o, m):
    n = o.name.lower()
    k = m.lower()
    if d == "honda":
        if n.startswith("circle"):
            return "rubber" if k.endswith("011") else "rim"
        return {
            "Material.003": "paint",
            "Material.005": "glass",
            "Material.006": "glass",
            "Material.007": "rear",
            "Material.008": "amber",
            "Material.017": "chrome",
            "Material.016": "chrome",
            "Material.001": "light",
            "Material.012": "light",
        }.get(m, "trim")
    if d == "ford":
        if "tire front" in n:
            return "rubber"
        if "ring sport" in n or "breake" in n:
            return "rim"
        if k.startswith(("color_04", "color_00")):
            return "paint"
        if "brown" in k:
            return "leather"
    if k in ["paint", "carpaint"] or "giuliagtam_" in k and "base" in k:
        return "paint"
    if "tyre" in k or k == "wheel2a":
        return "rubber"
    if k in ["rim", "disk1", "disk2"] or k.startswith("w:alfa"):
        return "rim"
    if "glass_light" in k or k == "glass_headlight":
        return "lens"
    if "brake_disk" in k or "tire_disk" in k:
        return "rotor"
    if "caliper" in k:
        return "caliper"
    if "carbon" in k:
        return "carbon"
    if k.startswith("coloured"):
        return "trim"
    if "red" in k or "tail_lig" in k or "back main" in k:
        return "rear"
    if "amber" in k:
        return "amber"
    if "light" in k or "head_lig" in k:
        return "light"
    if "glass" in k or k == "windows":
        return "glass"
    if "mirror" in k or "metal part" in k or "miror" in k or "tire_disk" in k:
        return "chrome"
    return "trim"


colors.update(
    lens=(0xD7E9FC, 0.18, 0.08),
    rotor=(0x909096, 0.84, 0.42),
    caliper=(0x971D16, 0.28, 0.44),
    carbon=(0x272731, 0.32, 0.41),
)


def maps(o, m):
    if d == "ac":
        return {
            "Brake_Disk": ("Brake_Disk_D.png", "Brake_Disk_N.png"),
            "Tyre": ("Tyre_D.png", "TYRE_d_2_N.png"),
            "Details_AT": ("Details_D.png", "Details_N.png"),
            "Tail_Lights": ("Tail_Light_D.png", None),
            "Mechanicals": ("Mechanicals_D.png", "Mechanicals_N.png"),
            "INT_Stickers": ("INT_Stickers.png", "INT_Stickers_NM.png"),
            "Brake_Caliper": ("Caliper.png", "Brake_Caliper_N.png"),
            "INT_Belt": ("Cintura_COLOR.png", "Cintura_COLOR_NM.png"),
        }.get(m, (None, None))
    if d == "2021":
        for k in [
            "Details_EXT",
            "Details_INT",
            "Details_MAT",
            "Details_Chassis_0001",
            "Tire_Disk",
            "Tire_Hub",
            "Grid_01",
            "Grid_04",
            "Lights1",
        ]:
            if k in m:
                key = {"Lights1": "Light_On", "Grid_04": "Details_Grid_02", "Grid_01": "Details_Grid_01"}.get(
                    k, k
                )
                return ("TEX_" + key + "_D.png", "TEX_" + key.replace("Light_On", "Light") + "_N.png")
        if m.startswith("W:Alfa"):
            return ("AlfaRomeo_GiuliaGTAm_2021_Wheel1A_DiffuseAOSO.png", None)
    if d == "toyota":
        key = m.split(".")[0]
        if key in ("Wheel2A", "DISK1", "DISK2"):
            return ("Porsche_RWB993_1993_Wheel2A_DiffuseAOSO.png", "Porsche_RWB993_1993_Wheel2A_Normal.png")
        if key in [
            "InteriorA",
            "LightD",
            "EngineA",
            "Grille6A",
            "Grille7A",
            "Grille8A",
            "Grille9A",
            "TexturedA",
            "Hood3BGrille1",
            "BadgeD",
        ]:
            prefix = "Toyota_SupraMK4TNR_1994_" + key.replace("3B", "3b")
            return (
                prefix + ("_Diffuse.png" if key == "LightD" else "_DiffuseAOSO.png"),
                prefix + "_Normal.png",
            )
    if d == "honda" and m == "Material.011":
        return "tire.png", "tire_normal.png"
    if d == "ford":
        if m in [
            "detail01",
            "detail02",
            "grille1",
            "tail_lig",
            "head_lig",
            "interior",
            "textur01",
            "textured",
        ]:
            return m + "_baseColor.png", None
        if m == "Carpet":
            return "carpet_BaseColor.jpeg", "carpet_Normal.jpeg"
        if m in ["bfgoodri", "2011_06"]:
            return m + "_baseColor.jpeg", None
    return None, None


def field(seq, key, n, t=np.float32):
    a = np.empty(len(seq) * n, dtype=t)
    seq.foreach_get(key, a)
    return a.reshape(-1, n)


dg = bpy.context.evaluated_depsgraph_get()
batches = collections.defaultdict(list)
flip = -1
axis = np.array([[flip, 0, 0], [0, 0, 1], [0, -flip, 0]])
for source in bpy.context.scene.objects:
    if source.type not in ("MESH", "CURVE") or source.hide_render or source.name in ["HoodCarbon1"]:
        continue
    o = source.evaluated_get(dg)
    mesh = o.to_mesh()
    if not mesh or not len(mesh.polygons):
        continue
    mat = np.array(o.matrix_world)
    pos = (field(mesh.vertices, "co", 3) @ mat[:3, :3].T + mat[:3, 3]) @ axis.T
    normals = field(mesh.corner_normals, "vector", 3) @ np.linalg.pinv(mat[:3, :3]) @ axis.T
    normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 0.00001)
    tri = field(mesh.loop_triangles, "loops", 3, np.int32)
    if np.linalg.det(mat[:3, :3]) < 0:
        tri = tri[:, ::-1]
    midx = field(mesh.loop_triangles, "material_index", 1, np.int32)[:, 0]
    co = pos[field(mesh.loops, "vertex_index", 1, np.int32)[:, 0]]
    uv = field(mesh.uv_layers.active.data, "uv", 2) if mesh.uv_layers.active else np.zeros((len(co), 2))
    uv[:, 1] = 1 - uv[:, 1]
    for i in np.unique(midx):
        m = mesh.materials[i].name if len(mesh.materials) > i and mesh.materials[i] else ""
        part = kind(o, m)
        wh = (
            d == "honda"
            and o.name.startswith("Circle")
            or d == "ford"
            and o.name.startswith(("Tire Front", "Ring Sport", "Disk Breake"))
            or d == "ac"
            and m in ("Rim", "Tyre", "Brake_Disk")
            or d == "toyota"
            and o.name.startswith("WHEEL")
            or d == "2021"
            and ("Tire_" in m or "W:Alfa" in m)
        )
        tex = tuple(
            t if t and os.path.isfile("textures/" + t) and mesh.uv_layers.active else None for t in maps(o, m)
        )
        ids = tri[midx == i]
        if wh:
            ctr = co[ids].mean(1)
            wheels = (
                1 + (ctr[:, 0] > 0).astype(int) + 2 * (ctr[:, 2] > (-0.87 if d == "honda" else 0)).astype(int)
            )
        else:
            wheels = np.zeros(len(ids), int)
        for wheel in np.unique(wheels):
            idx = ids[wheels == wheel].flatten()
            batches[int(wheel), part, tex].append(np.hstack((co[idx], normals[idx], uv[idx])))
    o.to_mesh_clear()
G = dict(
    asset={"version": "2.0"},
    scene=0,
    scenes=[{"nodes": []}],
    nodes=[],
    meshes=[],
    materials=[],
    bufferViews=[],
    accessors=[],
    images=[],
    textures=[],
)
buf = bytearray()


def view(raw):
    i = len(G["bufferViews"])
    G["bufferViews"].append(dict(buffer=0, byteOffset=len(buf), byteLength=len(raw)))
    buf.extend(raw)
    buf.extend(bytes((-len(buf)) % 4))
    return i


def acc(a, t=5126):
    i = len(G["accessors"])
    v = view(a.tobytes())
    G["accessors"].append(
        dict(
            bufferView=v,
            componentType=t,
            count=len(a),
            type={1: "SCALAR", 2: "VEC2", 3: "VEC3"}[a.shape[1]],
            min=a.min(0).tolist(),
            max=a.max(0).tolist(),
        )
    )
    return i


allpos = np.concatenate([a[:, :3] for vs in batches.values() for a in vs])
lo = allpos.min(0)
hi = allpos.max(0)
scale = length / (hi[2] - lo[2])
offset = (lo + hi) / 2
offset[1] = lo[1]
print("BOUNDS", lo, hi, (hi - lo) * scale)
cache = {}
textures = {}


def embed(path):
    if path not in textures:
        data = open("textures/" + path, "rb").read()
        textures[path] = len(G["textures"])
        G["textures"].append(dict(source=len(G["images"])))
        G["images"].append(
            dict(
                name=path,
                bufferView=view(data),
                mimeType="image/png" if data.startswith(b"\x89PNG") else "image/jpeg",
            )
        )
    return dict(index=textures[path])


for wheel in range(5):
    prim = []
    group = np.concatenate([a[:, :3] for (w, _, _), vs in batches.items() if w == wheel for a in vs])
    pivot = (group.max(0) + group.min(0)) / 2 if wheel else offset
    print("PIVOT", wheel, (pivot - offset) * scale, (group.max(0) - group.min(0)) * scale)
    for (w, kindname, tex), vs in batches.items():
        if w != wheel:
            continue
        arr = np.concatenate(vs)
        arr[:, :3] = (arr[:, :3] - pivot) * scale
        a, ix = np.unique(arr.astype("f"), axis=0, return_inverse=True)
        attr = dict(POSITION=acc(a[:, :3]), NORMAL=acc(a[:, 3:6]))
        if len(a):
            attr["TEXCOORD_0"] = acc(a[:, 6:])
        if (kindname, tex) not in cache:
            cache[kindname, tex] = len(G["materials"])
            col, met, rough = colors[kindname]
            pbr = dict(
                baseColorFactor=[((col >> i & 255) / 255) ** 2.2 for i in (16, 8, 0)]
                + [0.6 if kindname == "glass" else 1],
                metallicFactor=met,
                roughnessFactor=rough,
            )
            if tex[0]:
                pbr["baseColorTexture"] = embed(tex[0])
                pbr["baseColorFactor"] = [1, 1, 1, 1]
            if kindname == "lens":
                pbr["baseColorFactor"][3] = 0.21
            material = dict(
                name=kindname,
                pbrMetallicRoughness=pbr,
                alphaMode="BLEND" if kindname in ["glass", "lens"] else "OPAQUE",
                doubleSided=True,
            )
            if tex[1]:
                material["normalTexture"] = dict(**embed(tex[1]), scale=0.68)
            G["materials"].append(material)
        prim.append(
            dict(
                attributes=attr,
                indices=acc(ix.astype("I").reshape(-1, 1), 5125),
                material=cache[kindname, tex],
            )
        )
    G["nodes"].append(
        dict(
            name=["Body", "FL", "FR", "RL", "RR"][wheel],
            translation=((pivot - offset) * scale).tolist(),
            mesh=wheel,
        )
    )
    G["meshes"].append(dict(primitives=prim))
    G["scenes"][0]["nodes"].append(wheel)
if not G["images"]:
    del G["images"], G["textures"]
G["buffers"] = [dict(byteLength=len(buf))]
s = json.dumps(G).encode()
s += b" " * ((-len(s)) % 4)
open(out + "/" + name + ".glb", "wb").write(
    struct.pack("<4sIII4s", b"glTF", 2, 28 + len(buf) + len(s), len(s), b"JSON")
    + s
    + struct.pack("<I4s", len(buf), b"BIN\0")
    + buf
)
