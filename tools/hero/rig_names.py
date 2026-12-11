"""Bone names of an auto-rig -> the game's UAL skeleton (tools/hero/build.py).

Meshy's ue5_mannequin rig already uses UAL names (pelvis, spine_01, upperarm_l ...). Other rigs (Tripo's biped,
Mixamo, Blender's Rigify-like names) name the same joints otherwise: `to_ual(names)` maps each name it knows to its UAL
bone and returns the names it could not place, for the report - a rig is checked on its own file before it is used.

    python3 -I tools/hero/rig_names.py            # the self-test
    python3 -I tools/hero/rig_names.py a b c ...  # how these names map

Matching is by a normalised name: prefixes of the tools (mixamorig:, Bip001, DEF-, J_ ...) dropped, case and separators
ignored, the side read from Left/Right, L/R, _l/_r, .L/.R, and the rest compared with the aliases below. A chain of
the spine is counted from the hips: the first spine joint is spine_01, the next spine_02, the last spine_03 (UAL has
three; a rig with more puts the extra ones out, to the report).
"""
import re
import sys

# The game's skeleton (public/models/hero/child.glb, 65 bones): a name already among them stays as it is.
UAL = set('''root pelvis spine_01 spine_02 spine_03 clavicle_l upperarm_l lowerarm_l hand_l index_01_l index_02_l index_03_l
index_04_leaf_l middle_01_l middle_02_l middle_03_l middle_04_leaf_l pinky_01_l pinky_02_l pinky_03_l pinky_04_leaf_l
ring_01_l ring_02_l ring_03_l ring_04_leaf_l thumb_01_l thumb_02_l thumb_03_l thumb_04_leaf_l clavicle_r upperarm_r
lowerarm_r hand_r index_01_r index_02_r index_03_r index_04_leaf_r middle_01_r middle_02_r middle_03_r middle_04_leaf_r
pinky_01_r pinky_02_r pinky_03_r pinky_04_leaf_r ring_01_r ring_02_r ring_03_r ring_04_leaf_r thumb_01_r thumb_02_r
thumb_03_r thumb_04_leaf_r neck_01 Head thigh_l calf_l foot_l ball_l ball_leaf_l thigh_r calf_r foot_r ball_r
ball_leaf_r'''.split())
assert len(UAL) == 65
# UAL names of the joints a rig is expected to give; fingers are UAL's <finger>_0<n>_<side>.
CENTRE = {
    'pelvis': ['hips', 'hip', 'pelvis', 'roothips', 'cog'],
    'neck_01': ['neck', 'neck1', 'neck01'],
    'Head': ['head'],
}
SIDED = {
    'clavicle': ['shoulder', 'clavicle', 'collar', 'collarbone'],
    'upperarm': ['arm', 'upperarm', 'uparm'],
    'lowerarm': ['forearm', 'lowerarm', 'elbow'],
    'hand': ['hand', 'wrist'],
    'thigh': ['upleg', 'upperleg', 'thigh'],
    'calf': ['leg', 'lowerleg', 'calf', 'shin', 'knee'],
    'foot': ['foot', 'ankle'],
    'ball': ['toebase', 'toe', 'toes', 'ball'],
}
FINGERS = {'thumb': ['thumb'], 'index': ['index', 'indexfinger'], 'middle': ['middle', 'middlefinger'],
           'ring': ['ring', 'ringfinger'], 'pinky': ['pinky', 'little', 'littlefinger', 'pinkie']}
SPINE = ['spine', 'chest', 'upperchest', 'spine1', 'spine2', 'spine3', 'spine01', 'spine02', 'spine03']
PREFIX = re.compile(r'^(mixamorig\d*[:_]?|bip0*1[ _]?|def[-_]|j_|jnt_|tripo[:_]?|armature[|:_])', re.I)
END = re.compile(r'(_?end|_?tip|_?nub|_?leaf)$')


def norm(name):
    """(base, side, number): the name without tool prefixes and separators, its side 'l'/'r'/'' and a trailing number."""
    n = PREFIX.sub('', name.strip())
    side = ''
    m = re.match(r'^(left|right)[ _.-]?(.*)$', n, re.I) or re.match(r'^(.*?)[ _.-]?(left|right)$', n, re.I)
    if m:
        a, b = m.groups()
        side, n = ('l' if 'left' in (a.lower() + b.lower()) else 'r'), (b if a.lower() in ('left', 'right') else a)
    else:
        m = re.match(r'^(.*?)[ _.-]([lr])$', n, re.I) or re.match(r'^([lr])[ _.-](.*)$', n, re.I)
        if m:
            a, b = m.groups()
            if a.lower() in ('l', 'r'):
                side, n = a.lower(), b
            else:
                side, n = b.lower(), a
    n = re.sub(r'[^a-z0-9]', '', n.lower())
    m = re.match(r'^(.*?)(\d+)$', n)
    num = int(m.group(2)) if m and m.group(1) else None
    return n, side, num


def to_ual(names):
    """{rig name: UAL name} for the names it knows, and the list of names it does not."""
    out, rest, spine = {}, [], []
    for name in names:
        if name in UAL:
            out[name] = name
            continue
        base, side, num = norm(name)
        if END.search(base):
            rest.append(name)
            continue
        hit = None
        if not side:
            for ual, al in CENTRE.items():
                if base in al:
                    hit = ual
            if hit is None and base in SPINE:
                spine.append((name, base))
                continue
        else:
            for ual, al in SIDED.items():
                if base in al:
                    hit = f'{ual}_{side}'
            if hit is None:
                stem = re.sub(r'\d+$', '', base)
                stem = stem[4:] if stem.startswith('hand') else stem   # Mixamo: LeftHandIndex3
                for ual, al in FINGERS.items():
                    if stem in al and num is not None:
                        hit = f'{ual}_{num:02d}_{side}'
        if hit is None or hit in out.values():
            rest.append(name)
        else:
            out[name] = hit
    # the spine in the order the rig lists it (a rig lists from the hips up): spine_01 .. spine_03
    order = sorted(spine, key=lambda s: (re.sub(r'\d+$', '', s[1]) != 'spine', int(re.sub(r'\D', '', s[1]) or 0)))
    for i, (name, _) in enumerate(order):
        if i < 3:
            out[name] = f'spine_0{i + 1}'
        else:
            rest.append(name)
    return out, rest


def _self_test():
    mixamo = ['mixamorig:Hips', 'mixamorig:Spine', 'mixamorig:Spine1', 'mixamorig:Spine2', 'mixamorig:Neck', 'mixamorig:Head',
              'mixamorig:HeadTop_End', 'mixamorig:LeftShoulder', 'mixamorig:LeftArm', 'mixamorig:LeftForeArm', 'mixamorig:LeftHand',
              'mixamorig:LeftHandThumb1', 'mixamorig:LeftHandIndex3', 'mixamorig:RightUpLeg', 'mixamorig:RightLeg',
              'mixamorig:RightFoot', 'mixamorig:RightToeBase', 'mixamorig:RightToe_End']
    m, rest = to_ual(mixamo)
    want = {'mixamorig:Hips': 'pelvis', 'mixamorig:Spine': 'spine_01', 'mixamorig:Spine1': 'spine_02', 'mixamorig:Spine2': 'spine_03',
            'mixamorig:Neck': 'neck_01', 'mixamorig:Head': 'Head', 'mixamorig:LeftShoulder': 'clavicle_l', 'mixamorig:LeftArm': 'upperarm_l',
            'mixamorig:LeftForeArm': 'lowerarm_l', 'mixamorig:LeftHand': 'hand_l', 'mixamorig:RightUpLeg': 'thigh_r',
            'mixamorig:RightLeg': 'calf_r', 'mixamorig:RightFoot': 'foot_r', 'mixamorig:RightToeBase': 'ball_r'}
    for k, v in want.items():
        assert m.get(k) == v, (k, m.get(k), v)
    assert set(rest) >= {'mixamorig:HeadTop_End', 'mixamorig:RightToe_End'}, rest
    assert m['mixamorig:LeftHandThumb1'] == 'thumb_01_l' and m['mixamorig:LeftHandIndex3'] == 'index_03_l', m
    other = ['Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head', 'L_Shoulder', 'L_UpperArm', 'L_LowerArm', 'L_Hand',
             'R_UpperLeg', 'R_LowerLeg', 'R_Foot', 'R_Toes', 'thigh.L', 'Left_Thumb_2']
    m, rest = to_ual(other)
    assert m['Spine'] == 'spine_01' and m['Chest'] == 'spine_02' and m['UpperChest'] == 'spine_03', m
    assert m['L_UpperArm'] == 'upperarm_l' and m['R_LowerLeg'] == 'calf_r' and m['R_Toes'] == 'ball_r', m
    assert m['Left_Thumb_2'] == 'thumb_02_l', m
    # thigh.L: a second thigh_l would collide with none here, so it maps
    assert m['thigh.L'] == 'thigh_l', m
    m, rest = to_ual(sorted(UAL))
    assert m == {n: n for n in UAL} and not rest, rest
    ual = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'upperarm_l', 'calf_r', 'ball_l']
    m, rest = to_ual(ual)
    assert m == {'pelvis': 'pelvis', 'spine_01': 'spine_01', 'spine_02': 'spine_02', 'spine_03': 'spine_03', 'neck_01': 'neck_01',
                 'Head': 'Head', 'upperarm_l': 'upperarm_l', 'calf_r': 'calf_r', 'ball_l': 'ball_l'}, m
    print('rig_names: self-test ok')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        m, rest = to_ual(sys.argv[1:])
        for k, v in m.items():
            print(f'{k} -> {v}')
        print('not placed:', rest)
    else:
        _self_test()
