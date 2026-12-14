import { InstancedMesh, Object3D } from 'three';

const turn = 2 * Math.PI;
const sector = turn / 6;
const localRadius = 10.64;
const localPitch = .5;

// Six five-car locals stop at the spokes. The opposing express line
// has longer, swept cabs and a cooler roof light.
export function buildRail({ fixed, local, express, radial, hullGeometry,
  steel, gold, brass, white, aqua, rose, blue, teal, wine, vitreous }) {
  const pose = new Object3D();
  function fittings(parent, material, count, sections) {
    const mesh = new InstancedMesh(hullGeometry(sections.map(rings => [0xffffff, rings])), material, count);
    parent.add(mesh);
    let i = 0;
    return (r, angle, direction = 1) => {
      pose.position.set(r * Math.cos(angle), 0, r * Math.sin(angle));
      pose.rotation.y = -angle + (direction < 0 ? Math.PI : 0);
      pose.updateMatrix();
      mesh.setMatrixAt(i++, pose.matrix);
    };
  }

  function line(group, radius, count, pitch, trim, inset, direction) {
    const rapid = group === express;
    const step = pitch / radius;
    const tip = rapid ? .4 : .32;
    // A pair of tapered shells meet the flat ends of the passenger cabins.
    // The observation car has a raised glass roof over its central bay.
    const hood = fittings(group, trim, count * 2, [[
      [0, .136, .065, .144, .10], [0, .132, .172, .145, .098],
      [0, .108, tip - .054, rapid ? .085 : .125, .072], [0, .103, tip, .069, .05]
    ]]);
    const glass = fittings(group, vitreous, count * 2, [[
      [0, .202, .058, .116, .069], [0, .192, .164, .115, .067],
      [0, .149, tip - .063, .077, .036]
    ]]);
    const dome = fittings(group, rapid ? blue : wine, count, [[
      [0, .23, -.208, .085, .025], [0, .234, -.124, .111, .099],
      [0, .234, .124, .111, .099], [0, .23, .208, .085, .025]
    ]]);

    for (let i = 0; i < count; i++) {
      const center = (i + (rapid ? .1 : 0)) * turn / count;
      dome(radius, center);
      for (let car = -2; car <= 2; car++) {
        const angle = center + car * step;
        const end = Math.abs(car) === 2 ? Math.sign(car) : 0;
        const span = pitch - .04 - (end ? .145 : 0);
        const offset = -end * .0725;
        const part = (mat, y, depth, height, length, z = offset) =>
          radial(group, mat, radius, y, angle, depth, height, length, z);

        // One cross-car piece supplies both sides of each paired window,
        // mullion and skirt. Each gangway follows the bisector between cars.
        if (car < 2) radial(group, steel, radius, .126, angle + step / 2, .17, .12, .078);
        part(steel, .131, .267, .174, span);
        part(trim, .066, .275, .033, span - .016);
        part(white, .143, .275, .066, span - .042);
        for (const sign of [-1, 1]) {
          part(steel, .142, .283, .087, .023, offset + sign * span * .159);
        }
        part(inset, .205, .275, .024, span);
        part(trim, .231, .25, .032, span - .014);
        if (car === 0) {
          part(gold, .274, .232, .043, .031);
          part(white, .32, .044, .014, .224);
        } else {
          part(steel, .257, .138, .028, span - .075);
          part(trim, .274, .046, .012, span - .12);
        }
        if (end) {
          hood(radius, angle, end);
          glass(radius, angle, end);
          // Cab marker, paired headlights and twin tail lights.
          part(trim, .26, .092, .022, .041, end * .142);
          part(steel, .11, .148, .059, .029, end * (tip - .01));
          for (const side of [-1, 1]) {
            radial(group, end === direction ? white : rose, radius + side * .046,
              .114, angle, .036, .034, .022, end * (tip + .01));
          }
        }
      }
    }
  }
  line(local, localRadius, 6, localPitch, rose, wine, 1);
  line(express, 10, 8, .54, aqua, teal, -1);

  // Curve the island platforms with the track. Straight decks would sweep
  // into the local cars at the ends. Arches straddle the two gangways.
  for (let stop = 0; stop < 6; stop++) {
    const center = stop * sector;
    for (let bay = -2; bay <= 2; bay++) {
      const angle = center + bay * localPitch / localRadius;
      radial(fixed, steel, 10.32, -.055, angle, .237, .199, .49);
      radial(fixed, brass, 10.32, .048, angle, .246, .019, .481);
      radial(fixed, white, 10.424, .061, angle, .024, .012, .398);
      radial(fixed, gold, 10.219, .079, angle, .018, .064, .474);
    }
    for (const side of [-1, 1]) {
      const a = center + side * 1.5 * localPitch / localRadius;
      radial(fixed, steel, 10.94, -.12, a, .178, .263, .214);
      for (const r of [10.335, 10.94]) {
        radial(fixed, gold, r, .21, a, .062, .458, .089);
        radial(fixed, brass, r, .386, a, .112, .065, .126);
        radial(fixed, white, r, .464, a, .062, .051, .07);
      }
      radial(fixed, gold, localRadius, .43, a, .63, .051, .077);
      radial(fixed, white, localRadius, .411, a, .478, .025, .087);
      radial(fixed, wine, localRadius, .464, a, .285, .022, .061);
      radial(fixed, rose, localRadius, .481, a, .118, .016, .043);
    }
  }
}
