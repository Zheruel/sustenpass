"""Cut sprays from the three CC0 fir_sapling scans cached by foliage_source.py."""
import json
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree


def branches(folder):
    path = Path(folder)
    scene = json.loads((path / 'fir_sapling.gltf').read_text())
    data = np.memmap(path / 'fir_sapling.bin', mode='r', dtype='u1')

    def read(index):
        a = scene['accessors'][index]
        view = scene['bufferViews'][a['bufferView']]
        n = dict(VEC2=2, VEC3=3, SCALAR=1)[a['type']]
        typ = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(data, typ, a['count'] * n, start).reshape(-1, n)

    def mesh(part):
        triangles = read(part['indices']).reshape(-1, 3)
        return [read(part['attributes'][k])[triangles] for k in ('POSITION', 'TEXCOORD_0', 'NORMAL')]

    for tree in scene['meshes']:
        wood, green = map(mesh, sorted(tree['primitives'], key=lambda p: p['material']))
        # Weld the seams of the bark. The one vertical component is the trunk.
        points, ids = np.unique(wood[0].reshape(-1, 3).round(5), axis=0, return_inverse=True)
        a = ids.reshape(-1, 3)
        graph = coo_matrix((np.ones(a.size), (a.ravel(), a[:, [1, 2, 0]].ravel())),
                           shape=(len(points), len(points)))
        count, component = connected_components(graph, directed=False)
        owner = component[a[:, 0]]
        trunk = np.argmax([np.ptp(points[component == i, 1]) for i in range(count)])

        # Each stalk is shorter than its spray of needles. Follow its last
        # segment out to the tip when assigning foliage to neighbouring limbs.
        centres = wood[0].mean(axis=1)
        bone, group, cut = [], [], {}
        for i in range(count):
            pts = centres[owner == i]
            bone.extend(pts)
            group.extend([i] * len(pts))
            if i == trunk:
                continue
            r = np.linalg.norm(pts[:, ::2], axis=1)
            p, q = pts[r.argmin()], pts[r.argmax()]
            if np.linalg.norm(q - p) < .19:
                continue
            bone.extend(q + np.linspace(.05, .43, 10)[:, None] * (q - p))
            group.extend([i] * 10)
            cut[i] = (p, q)
        tips = green[0].mean(axis=1)
        leaf = np.asarray(group)[cKDTree(bone).query(tips)[1]]
        for i, (p, q) in cut.items():
            along = q - p
            root = p + .60 * along
            end = (leaf == i) & ((tips - root) @ along > 0)
            if end.sum() < 850:
                continue
            axis = tips[end].mean(axis=0) - root
            axis /= np.linalg.norm(axis)
            side = np.cross(axis, np.float32([0, 1, 0]))
            side /= np.linalg.norm(side)
            frame = np.stack((axis, np.cross(side, axis), side), axis=1)
            xyz = (tips - root) @ frame
            length = np.percentile(xyz[end, 0], 99)
            end &= (abs(xyz[:, 1]) < .37 * length) & (abs(xyz[:, 2]) < .46 * length)
            pieces = []
            for (p0, uv, n), mask, t in [(green, end, 0), (wood, owner == i, 1)]:
                shape = (p0[mask] - root) @ frame / length
                keep = shape.mean(axis=1)[:, 0] > -.04
                pieces.append([shape[keep], uv[mask][keep], n[mask][keep] @ frame,
                               np.ones((keep.sum(), 3), 'f4'), t])
            yield pieces


# A solidly needled spot of the twig scan and its colour, for needles that
# are modelled by hand.
SPOT, SPOT_COLOUR = np.float32((.076904, .121338)), np.float32((.353, .302, .204))


def pine_shoots(tube, frame, scan_average, needle):
    """Shoots of mountain pine (Pinus mugo), one long like the fir sprays:
    a brown stalk with stiff needles in pairs all round, leaning forward.
    needle: the reflectance wanted, scan_average: what the fir scan has."""
    rng = np.random.default_rng(1877)
    tint = np.float32((.158, .212, .128)) * scan_average / (SPOT_COLOUR * needle)
    for _ in range(6):
        bend = rng.uniform(-.05, .09)
        axis = lambda s: np.float32((.92 * s, bend * s * s + .05 * s, 0))
        points, uvs, normals, tints = [], [], [], []
        for s in np.arange(.04, 1.0, .0085):
            turn = rng.uniform(0, 6.283)
            for k in range(5):
                a = turn + k * 1.257 + rng.uniform(-.3, .3)
                out = np.float32((0, np.cos(a), np.sin(a)))
                lean = rng.uniform(.55, .85) + .5 * max(0, s - .8)
                way = np.float32((np.cos(1.3 - lean), 0, 0)) + out * np.sin(1.3 - lean)
                way /= np.linalg.norm(way)
                wide = np.cross(way, out + np.float32((.01, .02, .03)))
                wide *= .0085 / np.linalg.norm(wide)
                base = axis(min(s, .97))
                tip = base + way * rng.uniform(.19, .27) * (1 - .25 * max(0, s - .85) / .15)
                normal = np.cross(wide, way)
                normal /= np.linalg.norm(normal)
                if normal @ out < 0:
                    normal = -normal
                # Young needles at the end of the shoot are paler.
                shade = rng.uniform(.82, 1.14) * (1 + .22 * max(0, s - .7))
                points.append((base - wide, base + wide, tip))
                uvs.append((SPOT, SPOT, SPOT))
                normals.append((normal + out * .6,) * 3)
                tints.append(tint * shade * np.float32((1, 1.02, .97)))
        stalk = tube([axis(s) for s in np.linspace(0, .97, 7)],
                     [.017 * (1 - s) + .007 for s in np.linspace(0, 1, 7)], .7)
        unit = np.float32(normals)
        unit /= np.linalg.norm(unit, axis=2, keepdims=True)
        yield [[np.float32(points), np.float32(uvs), unit, np.float32(tints), 0], stalk]
