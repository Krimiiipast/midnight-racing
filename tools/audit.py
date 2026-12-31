"""Inspect a prepared pack. Requires Python, Pillow and numpy."""

import io, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image


def inspect(file):
    raw = file.read_bytes()
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", raw)
    assert (magic, version, size, kind) == (b"glTF", 2, len(raw), b"JSON")
    model = json.loads(raw[20 : 20 + length])

    def view(i):
        v = model["bufferViews"][i]
        return memoryview(raw)[28 + length + v.get("byteOffset", 0) :][: v["byteLength"]]

    def read(i):
        a = model["accessors"][i]
        return np.frombuffer(
            view(a["bufferView"]), dtype={5126: "<f4", 5125: "<u4"}[a["componentType"]]
        ).reshape(a["count"], -1)

    groups = []
    tris = uvs = bad = 0
    assert {node["name"] for node in model["nodes"]} == {"Body", "FL", "FR", "RL", "RR"}
    for node in model["nodes"]:
        for primitive in model["meshes"][node["mesh"]]["primitives"]:
            attr = primitive["attributes"]
            idx = read(primitive["indices"])
            pos = read(attr["POSITION"])
            assert idx.max() < len(pos) and np.isfinite(pos).all()
            groups.append(pos + node["translation"])
            tris += len(idx) // 3
            if "TEXCOORD_0" in attr:
                uv = read(attr["TEXCOORD_0"])
                assert len(uv) == len(pos) and np.isfinite(uv).all()
                if np.ptp(uv) > 0:
                    uvs += len(idx) // 3
            norm = read(attr["NORMAL"])
            assert np.isfinite(norm).all()
            bad += np.sum(abs(np.linalg.norm(norm, axis=1) - 1) > 0.01)
    sizes = []
    for img in model.get("images", []):
        im = Image.open(io.BytesIO(view(img["bufferView"])))
        sizes.append(im.size)
        im.verify()
    print(
        file.name,
        tris,
        uvs,
        bad,
        len(sizes),
        max(sizes, default=None),
        np.ptp(np.concatenate(groups), axis=0).round(3),
    )


for folder in sys.argv[1:]:
    for file in sorted(Path(folder).glob("*.glb")):
        inspect(file)
