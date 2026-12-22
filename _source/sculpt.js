// Sculpts the avatar parts as signed-distance fields, meshes them with surface nets,
// bakes ambient occlusion, and writes compact binary-in-JSON for the page.
const fs = require('fs'), path = require('path');
const len = Math.hypot;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const sph = (p, c, r) => len(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r;
function ell(p, c, r) {
  const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2];
  const k0 = len(x / r[0], y / r[1], z / r[2]);
  if (k0 < 1e-9) return -Math.min(r[0], r[1], r[2]);
  const k1 = len(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k0 * (k0 - 1) / k1;
}
function cone(p, a, b, r1, r2) {
  const pax = p[0] - a[0], pay = p[1] - a[1], paz = p[2] - a[2], bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)));
  return len(pax - bax * h, pay - bay * h, paz - baz * h) - (r1 + (r2 - r1) * h);
}
const capS = (p, a, b, r) => cone(p, a, b, r, r);
const mir = p => [Math.abs(p[0]), p[1], p[2]];

/* ---------------- head (head-local units, before the 1.26 scale) ---------------- */
/* the mouth: an open smile whose corners come to a point. mouthTop = the upper lip's edge, mouthH = half the opening's
   height at x, mouth2 = true distance to its outline (negative inside), measured against the outline as a polyline */
const MW = .068, MH = .0205, clampX = x => Math.max(-MW, Math.min(MW, x));
const mouthTop = x => { const t = clampX(x); return .087 + 1.9 * t * t; };
const mouthH = x => { const u = clampX(x) / MW; return MH * (1 - u * u); };
const MSEG = (() => { const top = [], bot = [], n = 28; for (let i = 0; i <= n; i++) { const x = MW * i / n; top.push([x, mouthTop(x)]); bot.push([x, mouthTop(x) - 2 * mouthH(x)]); } const s = []; for (let i = 0; i < n; i++) { s.push([top[i], top[i + 1]], [bot[i], bot[i + 1]]); } return s; })();
function mouth2(p) {
  const x = Math.abs(p[0]), y = p[1];
  const bx = Math.max(0, x - MW), by = Math.max(0, .045 - y, y - .097), far = len(bx, by);
  if (far > .03) return far;                                                // well away from it: a lower bound is enough
  let d = 1e9;
  for (const [a, b] of MSEG) { const ex = b[0] - a[0], ey = b[1] - a[1], h = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey))); d = Math.min(d, len(x - a[0] - ex * h, y - a[1] - ey * h)); }
  const hh = mouthH(x);
  return x < MW && Math.abs(y - (mouthTop(x) - hh)) < hh ? -d : d;
}
/* the upper teeth: a band hanging from the upper lip that stops short of the corners, its lower edge a soft arc */
const TW = .056, TH = .025;
function teeth2(p) {
  const x = Math.abs(p[0]), u = Math.min(1, x / TW), low = mouthTop(x) - TH * Math.pow(1 - u * u, .62);
  return Math.max((low - p[1]) * .8, x - TW);
}
function fHeadBase(p) {
  const q = mir(p);
  let d = ell(p, [0, .168, -.004], [.17, .187, .178]);                      // round, generous skull
  d = smin(d, ell(p, [0, .074, .022], [.143, .108, .136]), .055);          // full jaw
  d = smin(d, sph(p, [0, -.006, .076], .05), .05);                         // soft chin
  d = smin(d, sph(q, [.085, .098, .1], .05), .045);                        // round cheeks
  d = smin(d, sph(p, [0, .13, .187], .0265), .016);                        // button nose
  d = smin(d, capS(p, [0, .176, .164], [0, .142, .18], .012), .02);        // a soft bridge
  let ear = ell(q, [.181, .146, -.008], [.02, .05, .036]);                 // big ears, slightly cupped
  ear = smax(ear, -ell(q, [.197, .146, .005], [.014, .034, .022]), .008);
  d = smin(d, ear, .012);
  d = smax(d, -sph(q, [.07, .168, .204], .032), .03);                      // barely-there eye dents
  d = smin(d, capS(p, [0, .02, -.012], [0, -.09, -.018], .041), .03);      // thin neck
  return d;
}
function fHead(p) {
  return smax(fHeadBase(p), -Math.max(mouth2(p), .13 - p[2]), .006);
}
const fTeeth = p => Math.max(smax(smax(mouth2(p) - .003, teeth2(p), .003), fHeadBase(p) + .0085, .004), .15 - p[2]);   // set back behind the lips, edges softened
/* smooth 2D noise in -1..1, to keep the hair from looking combed by a machine */
const hsh = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const nz2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return 2 * ((hsh(i, j) * (1 - u) + hsh(i + 1, j) * u) * (1 - v) + (hsh(i, j + 1) * (1 - u) + hsh(i + 1, j + 1) * u) * v) - 1; };
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* clumps of hair side by side: round tops, narrow furrows between them. 0 on top, 1 at the bottom of a furrow */
const furrow = u => 1 - Math.pow(Math.abs(Math.sin(u)), .55);
/* a lock of hair: a bent, tapered cone that ends in a point, flattened against the head like a leaf and combed along its length.
   a, m, b: root, middle and tip; r: its half width; fl: how flat */
function mkLock(a, m, b, r, fl) {
  fl = fl == null ? .8 : fl;
  const l = len(m[0], m[1] - .168, m[2] + .004), n = [m[0] / l, (m[1] - .168) / l, (m[2] + .004) / l], N = 7;
  const st = v => { const t = (v[0] - m[0]) * n[0] + (v[1] - m[1]) * n[1] + (v[2] - m[2]) * n[2]; return [v[0] + fl * t * n[0], v[1] + fl * t * n[1], v[2] + fl * t * n[2]]; };
  const c = [0, 1, 2].map(k => 2 * m[k] - (a[k] + b[k]) / 2), pt = t => st([0, 1, 2].map(k => (1 - t) * (1 - t) * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]));
  const Q = [], R = []; for (let i = 0; i < N; i++) { const t = i / (N - 1); Q.push(pt(t)); R.push(r * (t < .35 ? .82 + .18 * sst(0, .35, t) : .17 + .83 * Math.pow(1 - (t - .35) / .65, .8))); }
  const S = []; for (let i = 0; i < N - 1; i++) { const e = [0, 1, 2].map(k => Q[i + 1][k] - Q[i][k]), ee = e[0] * e[0] + e[1] * e[1] + e[2] * e[2], x = [e[1] * n[2] - e[2] * n[1], e[2] * n[0] - e[0] * n[2], e[0] * n[1] - e[1] * n[0]], xl = len(...x) || 1; S.push([Q[i], e, ee, R[i], R[i + 1] - R[i], x.map(v => v / xl)]); }
  const o = [0, 1, 2].map(k => (a[k] + 2 * m[k] + b[k]) / 4), far = Math.max(len(a[0] - o[0], a[1] - o[1], a[2] - o[2]), len(b[0] - o[0], b[1] - o[1], b[2] - o[2])) + r * 1.1;
  return p => {
    const off = len(p[0] - o[0], p[1] - o[1], p[2] - o[2]) - far; if (off > .03) return off;
    const q = st(p); let d = 1e9, w = 0, rr = r;
    for (const [s0, e, ee, r0, dr, x] of S) { const u = q[0] - s0[0], v = q[1] - s0[1], z = q[2] - s0[2], h = Math.max(0, Math.min(1, (u * e[0] + v * e[1] + z * e[2]) / ee)), ri = r0 + dr * h, cu = u - e[0] * h, cv = v - e[1] * h, cz = z - e[2] * h, k = len(cu, cv, cz) - ri; if (k < d) { d = k; rr = ri; w = (cu * x[0] + cv * x[1] + cz * x[2]) / ri; } }
    return (d + rr * .15 * sst(.01, .022, rr) * furrow(Math.max(-1, Math.min(1, w)) * 4.712)) / (1 + fl);
  };
}
/* the beard has a body of its own: nothing at its edge, where it leaves the skin, and thickest at the chin; its clumps run down to the point of the chin */
const beardTop = x => .062 + 2.9 * x * x + .016 * Math.exp(-Math.pow((x - .092) / .028, 2));                    // the cheek line, rising to meet the moustache
const CHIN = [
  [[0, .0, .124], [.003, -.034, .126], [-.004, -.068, .114], .027],
  [[.03, .004, .124], [.032, -.03, .12], [.022, -.064, .11], .026],
  [[.06, .014, .114], [.061, -.02, .106], [.047, -.053, .1], .026],
  [[.092, .03, .09], [.092, .0, .082], [.077, -.034, .078], .026],
  [[.118, .05, .06], [.12, .018, .05], [.106, -.016, .05], .026],
  [[.02, -.014, .09], [.022, -.044, .088], [.014, -.066, .084], .026],
].map(l => mkLock(...l, .5));
const TASH = [mkLock([-.004, .112, .197], [.034, .1095, .191], [.083, .087, .155], .0172, .25)];
function fBeard(p) {
  const q = mir(p), hb = fHeadBase(p);
  if (hb > .05) return hb - .035;
  const az = Math.atan2(p[0], p[2] + .02), ph = Math.atan2(az * .15, p[1] + .17), rd = len(az * .15, p[1] + .17), wob = nz2(ph * 5 + 9, rd * 22);
  let R = Math.max(ell(p, [0, .02, .02], [.205, .125, .19]), p[1] - beardTop(q[0]) - .0035 * nz2(p[0] * 95, 3.3));
  R = Math.max(R, Math.min(-.024 - p[1], .046 - p[2]));                     // not on the neck
  R = smin(R, capS(q, [.152, .1, .03], [.162, .21, .026], .03), .018);      // sideburns, up into the hair
  const chin = sst(.07, -.03, p[1]) * sst(-.01, .09, p[2]), in_ = sst(.001, -.026, R);
  const T = (.0095 + .0085 * chin) * Math.pow(in_, .6) - .0015 - .03 * sst(.001, .016, R);   // past its edge it dives under the skin and ends
  let d = hb - T + (.0014 + .0018 * chin) * in_ * furrow(ph * 15 + 1.1 * wob);
  let k = 1e9; for (const f of CHIN) k = smin(k, f(q), .006);
  d = smin(d, k, .012);
  d = Math.max(d, -(hb + .016));
  d = smax(d, -Math.max(mouth2(p) - .0085, .1 - p[2]), .012);               // clear of the mouth, rolling in to the lip
  let t = 1e9; for (const f of TASH) t = smin(t, f(q), .004);
  t = smax(t, -Math.max(mouth2(p) - .003 - .0055 * sst(.03, .064, q[0]), .1 - p[2]), .01);
  return smin(d, Math.max(t, -(hb + .016)), .018);
}
function fBrows(p) {
  const q = mir(p);   // short, thick, arched: friendly
  return smin(capS(q, [.044, .2395, .165], [.068, .2425, .158], .0136), capS(q, [.068, .2425, .158], [.091, .236, .148], .0136), .006);
}
const SIDE = [   // both sides alike
  [[.166, .262, .05], [.186, .204, .064], [.176, .142, .082], .027],        // in front of the ear
  [[.172, .268, .02], [.202, .214, .012], [.206, .156, .03], .028],
  [[.17, .27, -.012], [.216, .222, -.046], [.25, .168, -.082], .031],       // over the ear, flicking back
  [[.166, .24, -.05], [.208, .186, -.086], [.24, .122, -.116], .031],
  [[.15, .222, -.085], [.194, .152, -.114], [.216, .092, -.122], .033],     // behind the ear
  [[.118, .206, -.12], [.156, .13, -.156], [.186, .066, -.164], .033],
  [[.082, .196, -.15], [.112, .116, -.186], [.136, .044, -.188], .034],
  [[.045, .19, -.166], [.066, .108, -.2], [.074, .03, -.198], .033],        // nape
  [[.07, .13, -.16], [.092, .066, -.176], [.1, .004, -.168], .031],         // and a second row under it
  [[.022, .12, -.172], [.03, .056, -.186], [.034, -.008, -.172], .031],
  [[.125, .13, -.125], [.146, .07, -.134], [.154, .012, -.126], .03],
].map(l => mkLock(...l));
const NAPE = [[[-.004, .19, -.172], [.006, .112, -.206], [-.01, .034, -.204], .032]].map(l => mkLock(...l));
const TUFT = [   // the tuft out of the cap's opening, swept to one side, clear of the brows
  [[-.07, .33, .1], [.012, .338, .142], [.122, .3, .134], .03],
  [[-.075, .312, .112], [-.004, .312, .156], [.1, .272, .148], .029],
  [[-.04, .346, .086], [.05, .356, .118], [.16, .322, .088], .028],
  [[-.078, .3, .118], [-.034, .29, .156], [.04, .262, .162], .023],
  [[-.03, .334, .108], [-.092, .32, .13], [-.152, .278, .11], .026],
  [[-.045, .32, .118], [-.09, .298, .138], [-.128, .258, .132], .02],
].map(l => mkLock(...l, .7));
function fTufts(p) {
  const q = mir(p), hb = fHeadBase(p);
  if (hb > .1) return hb - .075;
  const h = fHead(p), az = Math.atan2(p[0], -p[2]);
  let R = Math.max(ell(p, [0, .13, -.1], [.21, .135, .132]), p[2] - .045);
  R = Math.min(R, Math.max(.172 - p[1], p[2] - .072 + .2 * Math.max(0, .23 - p[1]), p[1] - .34));   // above the ear, up under the cap
  let d = Math.max(h - .016 * Math.pow(sst(.002, -.02, R), .6) + .001 + .03 * sst(.001, .016, R) + .0022 * furrow(az * 11 + nz2(az * 4, p[1] * 18)), -(h + .017));
  let k = 1e9; for (const f of SIDE) k = smin(k, f(q), .006);
  for (const f of NAPE) k = smin(k, f(p), .006);
  for (const f of TUFT) k = smin(k, f(p), .006);
  const c = toCap(p);
  k = Math.min(k, Math.max(crownP(p, c) + .006, ARCH(c) - .004, -(h + .002)));   // hair filling the opening
  return smin(d, k, .005);
}
/* the hair the cap hides, for the clothes that go without one: it springs from the crown, falls to the sides and back, and is swept over the forehead */
const TOP = [
  [[-.1, .33, .06], [-.02, .384, .108], [.09, .366, .124], .038],           // the quiff, front row
  [[-.06, .35, .03], [.03, .404, .07], [.142, .36, .088], .038],
  [[-.12, .318, .075], [-.066, .35, .13], [.026, .338, .162], .032],
  [[-.09, .345, .04], [-.146, .336, .066], [-.186, .276, .066], .033],      // the short side of the parting
  [[-.07, .36, .0], [-.15, .34, .01], [-.2, .268, .008], .035],
  [[-.03, .366, .0], [.07, .398, .016], [.176, .33, .034], .04],            // over the top, to the long side
  [[0, .364, -.03], [.1, .378, -.03], [.194, .292, -.022], .04],
  [[0, .36, -.05], [.1, .35, -.09], [.198, .222, -.1], .042],
  [[-.03, .362, -.04], [-.13, .342, -.06], [-.214, .226, -.07], .042],
  [[-.01, .36, -.06], [-.086, .332, -.136], [-.156, .19, -.156], .044],       // the back, long enough to lie over the nape
  [[.02, .36, -.06], [.09, .322, -.146], [.136, .18, -.176], .044],
  [[0, .36, -.06], [.03, .334, -.162], [.056, .172, -.212], .044],
  [[-.01, .356, -.07], [-.04, .33, -.158], [-.06, .166, -.21], .044],
  [[-.02, .372, -.02], [0, .404, -.05], [.03, .39, -.108], .03],
].map(l => mkLock(...l, .8));
function fHairTop(p) {
  const h = ell(p, [0, .172, -.004], [.183, .2, .191]);
  if (h > .1) return h - .07;
  const az = Math.atan2(p[0] + .02, p[2] + .03);
  let d = Math.max(h - .008 + .0022 * furrow(az * 9 + nz2(az * 3, p[1] * 14)), (.165 + .19 * sst(-.03, .14, p[2])) - p[1]);
  let k = 1e9; for (const f of TOP) k = smin(k, f(p), .006);
  return Math.max(smin(d, k, .005), -(h + .02));
}
const fHair = p => Math.min(fBeard(p), fTufts(p));

/* trucker cap worn backwards: it hugs the skull, the rim sits high on the forehead and the snap opening lets the hair out */
const CAP_O = [0, .252, .004], CAP_A = .3, ca = Math.cos(CAP_A), sa = Math.sin(CAP_A);
const toCap = p => { const y = p[1] - CAP_O[1], z = -p[2] - CAP_O[2]; return [-p[0], y * ca + z * sa, -y * sa + z * ca]; };
const fromCap = c => { const y = c[1] * ca - c[2] * sa, z = c[1] * sa + c[2] * ca; return [-c[0], y + CAP_O[1], -(z + CAP_O[2])]; };
function crownP(p, c) {
  let d = ell(p, [0, .172, -.004], [.185, .2, .193]);
  d = smin(d, ell(p, [0, .236, -.022], [.176, .188, .182]), .04);
  return smax(d, -c[1], .008);
}
const crownC = c => crownP(fromCap(c), c);
const surfZ = (x, y) => { let z = .4; while (z > 0 && crownC([x, y, z]) > 0) z -= .001; return z; };
const ARCH = c => Math.max((len(c[0] / .09, c[1] / .072) - 1) * .072, c[2] + .07);
const surfZn = (x, y) => { let z = -.4; while (z < 0 && crownC([x, y, z]) > 0) z += .001; return z; };
const STRAP = [-.1, -.05, 0, .05, .1].map(x => [x, .012, surfZn(x, .012) + .004]);
const SPLIT = .022;
const fCapFront = p => { const c = toCap(p); return Math.max(crownP(p, c) - .003, SPLIT - c[2]); };
const fCapBack = p => { const c = toCap(p); let d = smax(Math.max(crownP(p, c), c[2] - SPLIT + .002), -ARCH(c), .006); for (let i = 0; i < 4; i++) d = Math.min(d, capS(c, STRAP[i], STRAP[i + 1], .0085)); return d; };
/* the brim: half an oval that leaves the crown along its sides, arched across and dipping a little, with a rounded edge.
   The page tucks the hair under it with the same shape (see STRAND in walk-template.html: keep both in step) */
const BRIM = { z: .1, a: .162, b: .19 };
function fBrim(p) {
  const c = toCap(p), x = c[0], z = c[2] - BRIM.z, { a, b } = BRIM;
  const y = (c[1] - (.006 - 1.45 * x * x - .1 * Math.max(0, z - .1))) / Math.hypot(1, 2.9 * x);
  const k = len(x / a, z / b), e = k * (k - 1) / (len(x / (a * a), z / (b * b)) || 1);
  const R = .007, u = Math.max(e, -z) + R, v = Math.abs(y) - .0095 + R;
  return Math.min(Math.max(u, v), 0) + len(Math.max(u, 0), Math.max(v, 0)) - R;
}
const ROPE = [0, .052, .1, .14].map(x => { const y = .011 - .18 * x * x; return [x, y, surfZ(x, y) + .007]; });
function fRope(p) {
  const q = mir(toCap(p));
  return Math.min(capS(q, ROPE[0], ROPE[1], .006), capS(q, ROPE[1], ROPE[2], .006), capS(q, ROPE[2], ROPE[3], .006));
}
const fHeadAll = p => Math.min(fHead(p), fHair(p), fBrows(p), fCapFront(p), fCapBack(p), fBrim(p), fTeeth(p));
/* a little colour in the skin: lips, nose tip, cheeks and ears */
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function skinTint(p) {
  const q = mir(p), mix = (c, t, w) => [c[0] + (t[0] - c[0]) * w, c[1] + (t[1] - c[1]) * w, c[2] + (t[2] - c[2]) * w];
  let c = [1, 1, 1];
  c = mix(c, [1, .8, .78], .85 * (1 - sstep(.02, .062, len(q[0] - .09, q[1] - .1, q[2] - .112))));
  c = mix(c, [1, .76, .74], .85 * (1 - sstep(.012, .04, len(p[0], p[1] - .13, p[2] - .2))));
  c = mix(c, [1, .84, .82], .7 * (1 - sstep(.012, .045, len(q[0] - .185, q[1] - .146, q[2]))));
  if (p[2] > .1) {
    const m = mouth2(p);
    c = mix(c, [.95, .68, .68], .8 * (1 - sstep(.0005, .0055, m)));         // lips
    if (m < .003) c = mix(c, [.2, .07, .07], sstep(.004, .011, -fHeadBase(p)));   // and the inside of the mouth is dark
  }
  return c;
}

/* ---------------- the body: clothes, arms and legs in one piece each (hips-local, in the pose they are bound in) ----------------
   The page bends them with the skeleton (see BIND in walk-template.html: keep both in step). Bound with the arms ARM out from the
   sides, the elbows ELB forward and the legs LEG apart, so that armpits, elbows and crotch have cloth to give. */
const ARM = .62, ELB = .35, LEG = .07, TY = .05;                              // TY: the torso's origin above the hips'
const SH = [.255, .49 + TY, 0], HP = [.108, -.02, 0], UP = .27, FO = .262, TH_ = .4;
const mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const aDir = [Math.sin(ARM), -Math.cos(ARM), 0];
const EL = [SH[0] + aDir[0] * UP, SH[1] + aDir[1] * UP, 0];
const fDir = [Math.sin(ARM) * Math.cos(ELB), -Math.cos(ARM) * Math.cos(ELB), Math.sin(ELB)];
const WR = [EL[0] + fDir[0] * FO, EL[1] + fDir[1] * FO, EL[2] + fDir[2] * FO];
const lDir = [Math.sin(LEG), -Math.cos(LEG), 0];
const KN = [HP[0] + lDir[0] * TH_, HP[1] + lDir[1] * TH_, 0], AN = [KN[0] + lDir[0] * .4, KN[1] + lDir[1] * .4, 0];
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x, c, w) => { const t = (x - c) / w; return Math.exp(-t * t); };
/* a tapering column: its half width and half depth at a few heights, eased between */
function column(p, K) {
  const y = p[1]; let i = 0; while (i < K.length - 2 && y > K[i + 1][0]) i++;
  const t = ss(K[i][0], K[i + 1][0], y), a = K[i][1] + (K[i + 1][1] - K[i][1]) * t, b = K[i][2] + (K[i + 1][2] - K[i][2]) * t, c = K[i][3] + (K[i + 1][3] - K[i][3]) * t;
  const x = p[0] / a, z = (p[2] - c) / b, r = Math.pow(Math.pow(Math.abs(x), 2.3) + Math.pow(Math.abs(z), 2.3), 1 / 2.3);
  return (r - 1) * Math.min(a, b);
}
/* where p falls along a limb: distance down it from its top, and its angle around it */
const along = (p, o, d) => (p[0] - o[0]) * d[0] + (p[1] - o[1]) * d[1] + (p[2] - o[2]) * d[2];
const TORSO = [[-.07, .222, .174, .002], [.1, .209, .161, .005], [.27, .212, .157, .01], [.42, .226, .152, .004], [.52, .222, .13, -.004], [.6, .16, .1, -.006]];
function fChest(p) {
  const q = mir(p);
  let d = column(p, TORSO);
  d = smax(d, p[1] - (.612 - .2 * Math.max(0, q[0] - .07)), .045);            // the slope from collar to shoulder
  return d;
}
/* cloth: long soft folds from the armpits towards the waist, and a little slack gathered above the hem. Not the same on both sides */
const teeFolds = p => {
  const s = p[0] > 0 ? 1 : -1, x = Math.abs(p[0]), y = p[1], f = p[2] > 0 ? 1 : .8;
  const pull = bump(y, .33 + .02 * s, .1) * ss(.06, .17, x) * Math.sin((y * .8 + x * 1.15) * 62 + s * 1.3) * .005;
  const slack = bump(y, .05, .075) * Math.sin(y * 68 + p[0] * (15 + 4 * s) + Math.sin(p[0] * 13 + p[2] * 9) * 1.4) * .0052;
  const drop = bump(y, -.03, .09) * Math.sin(Math.atan2(p[0], p[2]) * 7 + .8) * .0042;
  return f * (pull + slack + drop);
};
const collar = (p, d, dip, w) => {                                            // the neck opening and its ribbed band
  const yc = .598 - dip * p[2], n = (len(p[0] / w, (p[2] - .004) / (w * .87)) - 1) * w * .87;
  d = smax(d, p[1] - yc - .004, .01);
  d = smax(d, -Math.max(n, yc - .11 - p[1]), .01);
  return smin(d, len(n - .004, p[1] - yc) - .0125, .008);
};
const HEM = -.062;
function hemmed(p, d) {                                                        // open at the bottom, with a stitched edge
  const inner = column(p, TORSO) + .026;
  d = smax(d, HEM - p[1], .014);
  d = smax(d, -Math.max(inner, p[1] - (HEM + .034)), .008);
  const g = p[1] - (HEM + .026);
  return d + .0024 * Math.exp(-g * g / .00006);
}
function fSleeve(p, L, long) {
  const q = mir(p), s = p[0] > 0 ? 1 : -1, t = along(q, SH, aDir);
  let d;
  if (!long) {
    d = cone(q, [SH[0] - .02, SH[1] - .034, 0], [SH[0] + aDir[0] * L, SH[1] + aDir[1] * L, 0], .07, .096);
    d += bump(t, .06, .05) * Math.sin(t * 95 + q[2] * 26 + s) * .0026;
    const c = [q[0] - SH[0] - aDir[0] * t, q[1] - SH[1] - aDir[1] * t, q[2]], r = len(c[0], c[1], c[2]);
    d = smax(d, t - (L - .004), .014);
    d = smax(d, -Math.max(r - .064, (L - .026) - t), .008);
    const g = t - (L - .03);
    return d + .0024 * Math.exp(-g * g / .00006);
  }
  const u = along(q, EL, fDir);
  d = smin(cone(q, [SH[0] - .02, SH[1] - .034, 0], EL, .072, .073), cone(q, EL, mixv(EL, WR, .93), .074, .062), .02);
  d += bump(u, -.005, .07) * Math.sin(u * 120 + q[2] * 20 + s) * .0036 * (q[2] > 0 ? 1.2 : .7) + bump(u, .19, .05) * Math.sin(u * 130 + s * 2) * .003;
  d = smax(d, u - FO * .93, .013);
  const c = [q[0] - EL[0] - fDir[0] * u, q[1] - EL[1] - fDir[1] * u, q[2] - EL[2] - fDir[2] * u], r = len(c[0], c[1], c[2]);
  d = smax(d, -Math.max(r - .041, FO * .82 - u), .008);
  const g = u - FO * .8;
  return d + .0024 * Math.exp(-g * g / .00006);
}
const topOf = long => p => {
  let d = fChest(p) + teeFolds(p);
  d = smin(d, fSleeve(p, .165, long), .07);
  return collar(p, hemmed(p, d), .2, .094);
};
const fTee = topOf(false), fTeeL = topOf(true);
function fTank(p) {
  const q = mir(p);
  let d = fChest(p) + teeFolds(p) * .8;
  d = smax(d, -(len((q[0] - .262) / .094, (q[1] - .497) / .125) - 1) * .094, .012);   // the armholes
  return collar(p, hemmed(p, d), .34, .1);
}
/* bare arms, from the shoulder to the wrist */
function fArms(p) {
  const q = mir(p);
  let d = cone(q, SH, mixv(SH, EL, .5), .071, .0605);
  d = smin(d, cone(q, mixv(SH, EL, .5), EL, .0605, .053), .02);
  d = smin(d, cone(q, EL, mixv(EL, WR, .3), .052, .056), .02);
  d = smin(d, cone(q, mixv(EL, WR, .3), WR, .056, .0455), .02);
  d = smin(d, ell(q, [SH[0] + .012, SH[1] - .03, 0], [.07, .085, .072]), .03);         // the shoulder's own roundness
  return smin(d, capS(q, [.13, .53, -.004], [.24, .535, -.002], .05), .05);            // and what a vest leaves bare towards the neck
}
/* bare legs, from mid thigh to the ankle */
function fLegs(p) {
  const q = mir(p);
  let d = cone(q, mixv(HP, KN, .45), KN, .092, .073);
  d = smin(d, sph(q, [KN[0], KN[1] + .004, .014], .066), .03);
  const c = mixv(KN, AN, .32); d = smin(d, cone(q, KN, [c[0], c[1], -.012], .069, .073), .03);
  return smin(d, cone(q, [c[0], c[1], -.012], [AN[0], AN[1] + .01, -.006], .073, .05), .03);
}
const WAIST = [[-.16, .196, .149, -.004], [-.07, .2, .15, -.004], [0, .178, .132, -.002], [.12, .165, .12, 0]];   // drawn in above the shirt's hem, which hides it
function fSeat(p) {
  let d = smax(column(p, WAIST), Math.max(p[1] - .115, -.15 - p[1]), .07);
  return smin(d, ell(mir(p), [.082, -.105, -.056], [.092, .082, .09]), .04);           // the seat
}
function legFolds(p, s) {
  const q = mir(p), t = along(q, HP, lDir), z = p[2];
  const w = Math.atan2(q[0] - HP[0] - lDir[0] * t, z), part = (c, k) => Math.pow(.5 + .5 * Math.cos(w - c), k);   // each fold covers part of the leg only
  const crotch = bump(t, .12, .06) * ss(.17, .03, q[0]) * Math.sin(t * 74 - q[0] * 66 + s) * .0042;
  const knee = bump(t, .41, .06) * (part(Math.PI, 1.5) * Math.sin(t * 88 + w * 1.6 * s) * .0052 + part(.5 * s, 3) * Math.sin(t * 64 - w * 2.2 + s) * .0032);
  const stack = bump(t, .67, .06) * (part(.7 * s, 1.4) * Math.sin(t * 92 + w * 2.1 * s) * .0052 + part(-2.2 * s, 2) * Math.sin(t * 84 - w * 1.7) * .0042);   // where it breaks over the shoe
  return crotch + knee + stack;
}
function fJeans(p) {
  const q = mir(p), s = p[0] > 0 ? 1 : -1, t = along(q, HP, lDir);
  const foot = mixv(HP, AN, .955), top = [HP[0], -.07, 0];
  let leg = smin(cone(q, top, KN, .112, .091), cone(q, KN, foot, .091, .086), .03);
  let d = smin(fSeat(p), leg, .05);
  d += legFolds(p, s);
  const end = .955 * .8;
  d = smax(d, t - end, .006);
  const r = len(q[0] - HP[0] - lDir[0] * t, q[1] - HP[1] - lDir[1] * t, q[2]);
  const roll = len(Math.max(Math.abs(t - (end - .03)) - .022, 0), Math.max(r - .092, 0)) - .0085;   // the turned-up hem
  d = Math.min(d, Math.max(roll, .07 - r));
  return smax(d, -Math.max(r - .07, (end - .034) - t), .008);
}
function fShorts(p) {
  const q = mir(p), s = p[0] > 0 ? 1 : -1, t = along(q, HP, lDir), end = .37;
  let d = smin(fSeat(p), cone(q, [HP[0], -.07, 0], mixv(HP, KN, .93), .113, .113), .05);
  d += legFolds(p, s) + bump(t, .3, .07) * Math.sin(Math.atan2(q[0] - HP[0], q[2]) * 5 + s) * .004;
  d = smax(d, t - end, .014);
  const r = len(q[0] - HP[0] - lDir[0] * t, q[1] - HP[1] - lDir[1] * t, q[2]);
  d = smax(d, -Math.max(r - .084, (end - .026) - t), .008);
  const g = t - (end - .026);
  return d + .0024 * Math.exp(-g * g / .00006);
}
/* ---------------- hand (wrist at origin, fingers toward -y, thumb on -x) ---------------- */
function fHand(p) {
  let d = ell(p, [0, -.046, 0], [.037, .05, .0205]);
  const fx = [-.027, -.009, .009, .027], ft = [-.127, -.14, -.137, -.121];
  for (let i = 0; i < 4; i++) d = smin(d, cone(p, [fx[i], -.08, .002], [fx[i] * 1.06, ft[i], .024], .0126, .0104), .011);
  d = smin(d, cone(p, [-.03, -.03, .008], [-.053, -.082, .03], .015, .0118), .014);
  return smin(d, capS(p, [0, .004, 0], [0, -.02, 0], .04), .02);
}
/* the same hand closed around a bar that runs along x (through about y -.08, z .014) */
function fFist(p) {
  let d = ell(p, [0, -.046, -.004], [.038, .046, .022]);
  for (const x of [-.027, -.009, .009, .027]) {
    const K = [[x, -.078, -.014], [x * 1.02, -.104, .01], [x * 1.02, -.086, .038], [x, -.058, .038]];
    for (let i = 0; i < 3; i++) d = smin(d, capS(p, K[i], K[i + 1], .0118), .008);
  }
  d = smin(d, capS(p, [-.032, -.03, .006], [-.031, -.058, .038], .0135), .012);   // thumb, wrapped over
  d = smin(d, capS(p, [-.031, -.058, .038], [-.006, -.072, .048], .012), .008);
  return smin(d, capS(p, [0, .004, 0], [0, -.02, 0], .04), .02);
}
/* ---------------- shoe (ankle at origin, toes toward +z) ---------------- */
function fShoe(p) {
  let d = ell(p, [0, -.046, .072], [.063, .05, .132]);
  d = smin(d, ell(p, [0, -.04, -.022], [.056, .056, .06]), .03);
  d = smin(d, capS(p, [0, .0, -.008], [0, -.03, -.008], .05), .025);
  d = smin(d, ell(p, [0, -.006, .048], [.03, .02, .05]), .012);              // tongue
  for (let i = 0; i < 3; i++) d = smin(d, capS(p, [-.03, -.012 - i * .006, .06 + i * .024], [.03, -.012 - i * .006, .06 + i * .024], .0055), .004); // laces
  d = smin(d, sph(p, [0, -.05, .178], .034), .03);                           // toe cap
  return Math.max(d, -(p[1] + .084));
}
function fSole(p) {
  const e = (len(p[0] / .07, (p[2] - .064) / .148) - 1) * .07;
  return Math.max(e, Math.abs(p[1] + .09) - .0115) - .004;
}
const fFoot = p => Math.min(fShoe(p), fSole(p));

/* ---------------- surface nets ---------------- */
function build(name, f, fao, bmin, bmax, cell, hid, tint, aoMin) {
  const n = [0, 1, 2].map(a => Math.ceil((bmax[a] - bmin[a]) / cell) + 1), [nx, ny, nz] = n;
  const g = new Float32Array(nx * ny * nz), at = (i, j, k) => g[i + nx * (j + ny * k)];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    g[i + nx * (j + ny * k)] = f([bmin[0] + i * cell, bmin[1] + j * cell, bmin[2] + k * cell]);
  const cx = nx - 1, cy = ny - 1, cz = nz - 1, vid = new Int32Array(cx * cy * cz).fill(-1), P = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    const v = [], c = [];
    for (let q = 0; q < 8; q++) { const a = i + (q & 1), b = j + ((q >> 1) & 1), d = k + ((q >> 2) & 1); v.push(at(a, b, d)); c.push([a, b, d]); }
    let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q;
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); sx += c[a][0] + (c[b][0] - c[a][0]) * t; sy += c[a][1] + (c[b][1] - c[a][1]) * t; sz += c[a][2] + (c[b][2] - c[a][2]) * t; cnt++; }
    vid[i + cx * (j + cy * k)] = P.length / 3;
    P.push(bmin[0] + sx / cnt * cell, bmin[1] + sy / cnt * cell, bmin[2] + sz / cnt * cell);
  }
  const I = [], cid = (i, j, k) => vid[i + cx * (j + cy * k)];
  // faces are kept as quads (four corners; the page splits each into the triangles 0-1-2 and 0-2-3)
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, d, c, b); else I.push(a, b, c, d); };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const s = at(i, j, k) < 0;
    if (i < nx - 1 && j > 0 && k > 0 && j < ny - 1 && k < nz - 1 && s !== (at(i + 1, j, k) < 0)) quad(cid(i, j - 1, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i, j - 1, k), !s);
    if (j < ny - 1 && i > 0 && k > 0 && i < nx - 1 && k < nz - 1 && s !== (at(i, j + 1, k) < 0)) quad(cid(i - 1, j, k - 1), cid(i - 1, j, k), cid(i, j, k), cid(i, j, k - 1), !s);
    if (k < nz - 1 && i > 0 && j > 0 && i < nx - 1 && j < ny - 1 && s !== (at(i, j, k + 1) < 0)) quad(cid(i - 1, j - 1, k), cid(i, j - 1, k), cid(i, j, k), cid(i - 1, j, k), !s);
  }
  const nv = P.length / 3, N = new Float32Array(nv * 3), A = new Uint8Array(nv * 3), e = cell * .35;
  const grad = p => { const gx = f([p[0] + e, p[1], p[2]]) - f([p[0] - e, p[1], p[2]]), gy = f([p[0], p[1] + e, p[2]]) - f([p[0], p[1] - e, p[2]]), gz = f([p[0], p[1], p[2] + e]) - f([p[0], p[1], p[2] - e]), l = len(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l]; };
  for (let v = 0; v < nv; v++) {
    let p = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
    for (let it = 0; it < 2; it++) { const d = f(p), q = grad(p), st = Math.max(-cell * .6, Math.min(cell * .6, d)); p = [p[0] - q[0] * st, p[1] - q[1] * st, p[2] - q[2] * st]; }
    const nr = grad(p); P[v * 3] = p[0]; P[v * 3 + 1] = p[1]; P[v * 3 + 2] = p[2]; N[v * 3] = nr[0]; N[v * 3 + 1] = nr[1]; N[v * 3 + 2] = nr[2];
    let occ = 0; const W = [.3, .25, .2, .15, .1];
    for (let s = 0; s < 5; s++) { const h = .011 * (s + 1), d = fao([p[0] + nr[0] * h, p[1] + nr[1] * h, p[2] + nr[2] * h]); occ += Math.max(0, (h - d) / h) * W[s]; }
    const ao = Math.max(aoMin || .34, 1 - (aoMin ? .5 : .8) * occ), tc = tint ? tint(p) : [1, 1, 1];
    for (let a = 0; a < 3; a++) A[v * 3 + a] = Math.round(255 * Math.min(1, ao * tc[a]));
  }
  // make every quad face outward
  for (let t = 0; t < I.length; t += 4) {
    const a = I[t], b = I[t + 1], c = I[t + 2], ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    if (fx * (N[a * 3] + N[b * 3] + N[c * 3]) + fy * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + fz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]) < 0) { I[t + 1] = I[t + 3]; I[t + 3] = b; }
  }
  if (hid) { // drop triangles buried inside other parts
    const H = new Uint8Array(nv); for (let v = 0; v < nv; v++) H[v] = hid([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]) < -.007 ? 1 : 0;
    const K = []; for (let t = 0; t < I.length; t += 4) if (!(H[I[t]] && H[I[t + 1]] && H[I[t + 2]] && H[I[t + 3]])) K.push(I[t], I[t + 1], I[t + 2], I[t + 3]);
    const map = new Int32Array(nv).fill(-1); let m = 0; for (const v of K) if (map[v] < 0) map[v] = m++;
    const P2 = new Float32Array(m * 3), N2 = new Float32Array(m * 3), A2 = new Uint8Array(m * 3);
    for (let v = 0; v < nv; v++) { const w = map[v]; if (w < 0) continue; for (let a = 0; a < 3; a++) { P2[w * 3 + a] = P[v * 3 + a]; N2[w * 3 + a] = N[v * 3 + a]; A2[w * 3 + a] = A[v * 3 + a]; } }
    I.length = 0; for (const v of K) I.push(map[v]); return pack(name, n, bmin, bmax, P2, A2, I, !!tint);
  }
  return pack(name, n, bmin, bmax, P, A, I, !!tint);
}
/* the body's big, soft pieces are stored to a fifth of a millimetre and 64 shades: nobody can tell, and they travel lighter */
const SOFT = new Set(['beard', 'hair', 'hairTop', 'tee', 'teeL', 'tank', 'jeans', 'shorts', 'arms', 'legs']);
function pack(name, n, bmin, bmax, P, A, I, rgb) {
  const fur = name === 'beard' || name === 'hair' || name === 'hairTop', st = fur ? 32 : SOFT.has(name) ? 16 : 1, sa = fur ? 8 : SOFT.has(name) ? 4 : 1;
  const nv = A.length / 3;
  const q = new Int16Array(nv * 3), sh = rgb ? A : new Uint8Array(nv);       // untinted parts carry one byte of shade per point
  for (let v = 0; v < nv; v++) { for (let a = 0; a < 3; a++) q[v * 3 + a] = Math.min(65535, Math.round((P[v * 3 + a] - bmin[a]) / (bmax[a] - bmin[a]) * 65535 / st) * st) - 32768; if (!rgb) sh[v] = Math.min(255, Math.round(A[v * 3] / sa) * sa); }
  const idx = nv < 65536 ? new Uint16Array(I) : new Uint32Array(I), b64 = t => Buffer.from(t.buffer, t.byteOffset, t.byteLength).toString('base64');
  console.log(name.padEnd(9), 'verts', String(nv).padStart(6), 'quads', String(I.length / 4).padStart(6), 'grid', n.join('x'));
  return { bmin, bmax, wide: nv >= 65536, p: b64(q), a: b64(sh), q: b64(idx) };
}

const HB = [[-.25, -.12, -.25], [.25, .44, .36]];
const PARTS = {
  head: () => build('head', fHead, fHeadAll, HB[0], HB[1], .0064, p => Math.min(fHair(p), fCapFront(p), fCapBack(p)), skinTint, .66),
  teeth: () => build('teeth', fTeeth, p => Math.min(fTeeth(p), fHead(p)), [-.075, .03, .13], [.075, .115, .225], .0021, null, null, .7),
  beard: () => build('beard', fBeard, p => Math.min(fHair(p), fHead(p)), [-.21, -.1, -.06], [.21, .23, .25], .0053, p => Math.min(fHead(p), fTufts(p))),
  hair: () => build('hair', fTufts, fHeadAll, [-.29, -.04, -.25], [.29, .4, .2], .0068, p => Math.min(fHead(p), fCapFront(p), fCapBack(p))),
  hairTop: () => build('hairTop', fHairTop, p => Math.min(fHairTop(p), fHair(p), fHead(p)), [-.27, .12, -.27], [.27, .46, .23], .0066, p => Math.min(fHead(p), fHair(p))),
  brows: () => build('brows', fBrows, fHeadAll, [-.13, .19, .11], [.13, .27, .2], .0032, fHead),
  capFront: () => build('capFront', fCapFront, fHeadAll, HB[0], HB[1], .0066, fHead),
  capBack: () => build('capBack', fCapBack, fHeadAll, HB[0], HB[1], .0066, p => Math.min(fHead(p), fTufts(p))),
  brim: () => build('brim', fBrim, fHeadAll, [-.19, .1, -.31], [.19, .27, -.06], .005, p => Math.min(fHead(p), fCapFront(p), fCapBack(p))),
  rope: () => build('rope', fRope, fHeadAll, HB[0], HB[1], .0036),
  tee: () => build('tee', fTee, fTee, [-.47, -.1, -.22], [.47, .66, .22], .0122),
  jeans: () => build('jeans', fJeans, fJeans, [-.31, -.86, -.22], [.31, .16, .22], .0118),
  arms: () => build('arms', fArms, fArms, [-.63, .05, -.1], [.63, .64, .2], .012),
  teeL: () => build('teeL', fTeeL, fTeeL, [-.66, -.1, -.22], [.66, .66, .22], .0132),
  tank: () => build('tank', fTank, fTank, [-.3, -.1, -.22], [.3, .66, .22], .012),
  shorts: () => build('shorts', fShorts, fShorts, [-.31, -.46, -.22], [.31, .16, .22], .012),
  legs: () => build('legs', fLegs, fLegs, [-.28, -.9, -.15], [.28, -.06, .15], .0125),
  hand: () => build('hand', fHand, fHand, [-.08, -.17, -.05], [.06, .06, .06], .0042),
  fist: () => build('fist', fFist, fFist, [-.08, -.17, -.05], [.06, .06, .075], .0042),
  shoe: () => build('shoe', fShoe, fFoot, [-.09, -.11, -.1], [.09, .07, .23], .0052, fSole),
  sole: () => build('sole', fSole, fFoot, [-.09, -.12, -.1], [.09, -.06, .23], .0052, fShoe),
};
/* node sculpt.js            every part, spread over the machine's cores
   node sculpt.js tee jeans  only those; the rest stay as they are in avatar.json */
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
if (!isMainThread) { parentPort.postMessage([workerData, PARTS[workerData]()]); return; }
const FILE = path.join(__dirname, 'avatar.json'), only = process.argv.slice(2), names = only.length ? only : Object.keys(PARTS), had = only.length ? JSON.parse(fs.readFileSync(FILE)) : {};
const made = {}, queue = names.slice();
const lane = async () => { while (queue.length) { const [k, v] = await new Promise((ok, no) => { const w = new Worker(__filename, { workerData: queue.shift() }); w.on('message', ok); w.on('error', no); }); made[k] = v; } };
Promise.all(Array.from({ length: Math.min(4, names.length) }, lane)).then(() => {
const out = {}; for (const k of Object.keys(PARTS)) { const v = made[k] || had[k]; if (v) out[k] = v; }
// the tongue: a low mound at the bottom of the mouth, behind the line of the teeth
{ const y = mouthTop(0) - 2 * MH; let z = .26; while (z > .14 && fHeadBase([0, y, z]) > 0) z -= .0004; out.tongue = [y - .004, z - .021]; }
// the cap's badge: a square patch LS wide laid over the crown's curve, as LN x LN points from its top left corner, each a hair above the cloth
{ const LS = .082, LN = 9, on = (x, y) => { let a = 0, b = .4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (crownC([x, y, m]) > 0) b = m; else a = m; } return a; };
  const row = []; for (let j = 0; j < LN; j++) { let y = .085, s = (.5 - j / (LN - 1)) * LS; const st = Math.sign(s) * .0005; for (let k = Math.round(Math.abs(s) / .0005); k > 0; k--) y += st / Math.hypot(1, (on(0, y + .001) - on(0, y - .001)) / .002); row.push(y); }   // measured along the cloth
  const g = [], e = .001; for (const y of row) for (let i = 0; i < LN; i++) { const x = (i / (LN - 1) - .5) * LS, z = on(x, y), n = [crownC([x + e, y, z]) - crownC([x - e, y, z]), crownC([x, y + e, z]) - crownC([x, y - e, z]), crownC([x, y, z + e]) - crownC([x, y, z - e])], l = len(...n); g.push(...[x, y, z].map((v, a) => +(v + n[a] / l * .0052).toFixed(5))); }
  out.cap = { o: CAP_O, a: CAP_A, logo: g }; }
const js = JSON.stringify(out);
fs.writeFileSync(path.join(__dirname, 'avatar.json'), js);
console.log('avatar.json', (js.length / 1024).toFixed(0) + ' KB');
});
