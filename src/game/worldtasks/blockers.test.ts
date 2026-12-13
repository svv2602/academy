/**
 * What stands between the camera and an open task in the world (./blockers.ts): a wall on the way is named by its
 * topmost named parent; the task's own things, the heroine and the cat, what is hidden, see-through or a cloud of
 * points are not.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TASK_MARGIN, blockersOf, inTask, insideOf, offTask } from './blockers';

const show = (targets: THREE.Vector3[] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0)]) => ({
  center: new THREE.Vector3(0, 0, 0), facing: 0, extent: { side: 1.2, depth: 0.8 },
  targets: () => targets.map((pos) => ({ pos, right: false })),
});
// the camera behind the task (facing 0 looks along +z: the camera stands at -z), up over it
const EYE = new THREE.Vector3(0, 4, -4);

function box(at: THREE.Vector3, name = '', size = 1, mat: THREE.Material = new THREE.MeshBasicMaterial()) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(size * 4, size, size), mat);
  m.position.copy(at);
  if (name) m.name = name;
  return m;
}
const scene = (...things: THREE.Object3D[]) => { const s = new THREE.Scene(); s.add(...things); s.updateMatrixWorld(true); return s; };
const WAY = new THREE.Vector3(0, 2, -2);       // half way from the camera to the task

describe('blockersOf', () => {
  it('nothing on the way: the task is seen whole', () => {
    expect(blockersOf(scene(box(new THREE.Vector3(0, 0, 8), 'behind')), EYE, show())).toEqual([]);
  });

  it('a hull on the way is named by its topmost named parent, with the lines it crosses', () => {
    const ship = new THREE.Group(); ship.name = 'landmark-ship';
    const hull = new THREE.Group(); hull.name = 'hull'; hull.add(box(WAY));
    ship.add(hull);
    expect(blockersOf(scene(ship), EYE, show())).toEqual([{ name: 'landmark-ship', lines: 3 }]);
  });

  it('the task\'s own things, the heroine and the cat are not in the way', () => {
    const own = box(new THREE.Vector3(0, 0.5, -0.5), 'valve', 0.3);
    expect(inTask(show(), own.position)).toBe(true);
    const hero = new THREE.Group(); hero.add(box(WAY));
    expect(blockersOf(scene(own, hero), EYE, show(), [hero])).toEqual([]);
  });

  it('the things the task names its own (WorldTaskShow.own) are not in the way, wherever they stand', () => {
    const facade = new THREE.Group(); facade.name = 'facade'; facade.add(box(WAY));
    expect(blockersOf(scene(facade), EYE, { ...show(), own: [facade] })).toEqual([]);
    expect(blockersOf(scene(facade), EYE, show()).map((b) => b.name)).toEqual(['facade']);
  });

  it('hidden, see-through things and points are not in the way; a solid one is', () => {
    const hidden = box(WAY, 'hidden'); hidden.visible = false;
    const parentHidden = new THREE.Group(); parentHidden.visible = false; parentHidden.add(box(WAY, 'under-hidden'));
    const glass = box(WAY, 'glass', 1, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.1 }));
    const pts = new THREE.Points(new THREE.BufferGeometry().setFromPoints([WAY]), new THREE.PointsMaterial()); pts.name = 'bubbles';
    expect(blockersOf(scene(hidden, parentHidden, glass, pts), EYE, show())).toEqual([]);
    const smoke = box(WAY, 'smoke', 1, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6 }));
    expect(blockersOf(scene(smoke), EYE, show()).map((b) => b.name)).toEqual(['smoke']);
  });

  it('a light added to what is behind it (the cat\'s beacon over a goal) is not in the way', () => {
    const beacon = box(WAY, 'guide-beacon', 1, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    expect(blockersOf(scene(beacon), EYE, show())).toEqual([]);
  });

  it('a thing only in front of one target crosses one line', () => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshBasicMaterial()); post.name = 'post';
    post.position.set(0.5, 2, -2);
    expect(blockersOf(scene(post), EYE, show()).map((b) => [b.name, b.lines])).toEqual([['post', 1]]);
  });
});

describe('insideOf: what stands on the task\'s own place', () => {
  const tree = () => { const t = new THREE.Group(); t.name = 'landmark-owl'; t.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 6).translate(0, 3, 0), new THREE.MeshBasicMaterial())); return t; };

  it('a tall thing standing on the place is named; one beside it or far under it is not', () => {
    const on = tree(), beside = tree(); beside.name = 'beside'; beside.position.set(5, 0, 0);
    const deep = box(new THREE.Vector3(0, -30, 0), 'cloud-sea');
    expect(insideOf(scene(on, beside, deep), show())).toEqual([{ name: 'landmark-owl', lines: 1 }]);
  });

  it('copies of one mesh are counted each where it stands (a tree of the islands), not by the box of them all', () => {
    const geo = new THREE.CylinderGeometry(0.2, 0.2, 3).translate(0, 1.5, 0);
    const trees = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 3); trees.name = 'trees';
    const m = new THREE.Matrix4();
    trees.setMatrixAt(0, m.makeTranslation(0.5, 0, 0.3)); trees.setMatrixAt(1, m.makeTranslation(-20, 0, 0)); trees.setMatrixAt(2, m.makeTranslation(20, 0, 0));
    expect(insideOf(scene(trees), show())).toEqual([{ name: 'trees (copies)', lines: 1 }]);
    trees.setMatrixAt(0, m.makeTranslation(-25, 0, 0));
    expect(insideOf(scene(trees), show()), 'the copies round about, the box of them all over the place').toEqual([]);
  });

  it('a mesh merged of many shapes is judged shape by shape (userData.parts), not by the box of them all', () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(40, 1, 40), new THREE.MeshBasicMaterial()); mesh.name = 'shore';
    const part = (x: number) => new THREE.Box3(new THREE.Vector3(x - 0.2, 0, -0.2), new THREE.Vector3(x + 0.2, 0.5, 0.2));
    mesh.userData.parts = [part(-20), part(20)];
    expect(insideOf(scene(mesh), show()), 'the shapes round about, the box of them all over the place').toEqual([]);
    mesh.userData.parts = [part(-20), part(0)];
    expect(insideOf(scene(mesh), show()), 'one shape of it over the task: still named').toEqual([{ name: 'shore (parts)', lines: 1 }]);
    delete mesh.userData.parts;
    expect(insideOf(scene(mesh), show()), 'a mesh that names no shapes is judged by its own box, as before').toEqual([{ name: 'shore', lines: 1 }]);
  });

  it('a resident\'s little things (look_*) are judged with its body: a cap by its head over the place is not named', () => {
    const model = new THREE.Group(); model.name = 'pantsyr'; model.position.set(0, 0, 3);
    const body = box(new THREE.Vector3(0, 0.3, 0)), cap = box(new THREE.Vector3(0, 0.6, -2.9), 'look_things', 0.3);
    model.add(body, cap);
    expect(insideOf(scene(model), show())).toEqual([]);
    cap.name = 'hat';
    expect(insideOf(scene(model), show()), 'the same thing of its own, not a look: the resident is named').toEqual([{ name: 'pantsyr', lines: 1 }]);
  });

  it('a model\'s generic root is named with its file; the heroine and the task\'s own are not counted', () => {
    const model = new THREE.Group(); model.name = 'Root_Scene';
    const body = box(new THREE.Vector3(0, 0.5, 0)); body.geometry.name = 'characters/king.glb:Body'; model.add(body);
    const hero = box(new THREE.Vector3(0.2, 0.5, 0), 'heroine'), own = box(new THREE.Vector3(-0.2, 0.5, 0), 'facade');
    expect(insideOf(scene(model, hero, own), { ...show(), own: [own] }, [hero])).toEqual([{ name: 'Root_Scene (characters/king.glb)', lines: 1 }]);
    const loaded = new THREE.Group(); loaded.userData.model = 'fairy/king'; const inner = new THREE.Group(); inner.name = 'Root_Scene'; loaded.add(inner);
    inner.add(box(new THREE.Vector3(0, 0.5, 0)));
    expect(insideOf(scene(loaded.clone()), show()), 'a copy of a loaded model, by its file').toEqual([{ name: 'Root_Scene (fairy/king)', lines: 1 }]);
  });
});

describe('off the place of a task (offTask)', () => {
  it('a point on the place goes to the nearer edge and a little beyond; a point off it stays', () => {
    const out = new THREE.Vector3();
    for (const facing of [0, 0.7, 2.5]) {
      const t = { ...show(), facing };
      for (const [x, z] of [[0.9, 0.1], [-0.2, 0.6], [0, 0], [1.4, -0.9]]) {
        const p = new THREE.Vector3(x, 0.5, z);
        offTask(t, p, out);
        if (!inTask(t, p)) { expect(out.lengthSq()).toBe(0); continue; }
        const moved = p.clone().add(out);
        expect(inTask(t, moved)).toBe(false);
        expect(out.length()).toBeLessThanOrEqual(1.2 + TASK_MARGIN + 0.3 + 1e-9);
        expect(out.y).toBe(0);
      }
    }
    expect(offTask(show(), new THREE.Vector3(5, 0, 5), out).lengthSq()).toBe(0);
  });
});
