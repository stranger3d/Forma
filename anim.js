// Minimal exercise animations: a line figure that moves between the start and the
// end position of each exercise. Everything is drawn here (no images), so it works
// offline. Two views: side ('s') and front ('f').
// Loaded before app.js: declarations only.

// angles in degrees: 0 points down, 90 forward (right), 180 up, -90 back (left)
const AL = { T: 42, N: 4, H: 8, U: 25, F: 23, TH: 36, SH: 35, FT: 11, HD: 7 };
const GROUND = 140;
const adir = (a) => { const r = (a * Math.PI) / 180; return [Math.sin(r), Math.cos(r)]; };
const ap = (p, a, l) => { const d = adir(a); return [p[0] + d[0] * l, p[1] + d[1] * l]; };

// side view: root is the ankle (fx, fy) for standing exercises, otherwise the hip (hx, hy)
function sideJoints(p) {
  let hip, knee, ankle;
  if (p.fx != null) {
    ankle = [p.fx, p.fy != null ? p.fy : GROUND - 4];
    knee = ap(ankle, p.sh + 180, AL.SH);
    hip = ap(knee, p.th + 180, AL.TH);
  } else {
    hip = [p.hx, p.hy];
    knee = ap(hip, p.th, AL.TH);
    ankle = ap(knee, p.sh, AL.SH);
  }
  const sh = ap(hip, p.t, AL.T);
  const head = ap(sh, p.t + (p.hd || 0), AL.N + AL.H);
  const elbow = ap(sh, p.ua, AL.U), hand = ap(elbow, p.la, AL.F);
  const j = { hip, knee, ankle, sh, head, elbow, hand, toe: ap(ankle, p.ft != null ? p.ft : 90, AL.FT) };
  if (p.wr != null) j.fist = ap(hand, p.wr, 7);
  if (p.ua2 != null) { j.elbow2 = ap(sh, p.ua2, AL.U); j.hand2 = ap(j.elbow2, p.la2, AL.F); }
  if (p.th2 != null) { j.knee2 = ap(hip, p.th2, AL.TH); j.ankle2 = ap(j.knee2, p.sh2, AL.SH); j.toe2 = ap(j.ankle2, p.ft2 != null ? p.ft2 : 90, AL.FT); }
  return j;
}
// front view: right limbs use the angles as given, left limbs mirrored (or uaL/laL)
function frontJoints(p) {
  const cx = 100, hy = p.hy != null ? p.hy : 70;
  const top = hy - AL.T;
  const j = { hipC: [cx, hy], neck: [cx, top], head: [cx, top - AL.N - AL.H] };
  const side = (s) => {
    const m = (a) => (s > 0 ? a : -a);
    const shp = [cx + s * 14, top + 4];
    const L = s < 0;
    let elbow, hand, z = 0;
    if (p.el != null) {
      // 3D arm: el = elevation (+ up), hz = horizontal angle (0 to the side, 90 straight forward),
      // eb / ev = extra bend of the forearm, horizontal / vertical. Projected on the view plane.
      const el = (L && p.elL != null ? p.elL : p.el) * Math.PI / 180;
      const hz = (L && p.hzL != null ? p.hzL : (p.hz || 0)) * Math.PI / 180;
      const el2 = el + ((L && p.evL != null ? p.evL : (p.ev || 0)) * Math.PI / 180);
      const hz2 = hz + ((p.eb || 0) * Math.PI / 180);
      const v1 = [Math.cos(el) * Math.cos(hz), -Math.sin(el)], v2 = [Math.cos(el2) * Math.cos(hz2), -Math.sin(el2)];
      elbow = [shp[0] + s * v1[0] * AL.U, shp[1] + v1[1] * AL.U];
      hand = [elbow[0] + s * v2[0] * AL.F, elbow[1] + v2[1] * AL.F];
      z = (Math.cos(el) * Math.sin(hz) + Math.cos(el2) * Math.sin(hz2)) / 2;
    } else {
      const ua = s > 0 ? p.ua : (p.uaL != null ? p.uaL : p.ua);
      const la = s > 0 ? p.la : (p.laL != null ? p.laL : p.la);
      const fs = p.fs != null ? p.fs : 1; // arms pointing at the viewer look shorter
      elbow = ap(shp, m(ua), AL.U * fs); hand = ap(elbow, m(la), AL.F * fs);
      z = 1 - fs;
    }
    const hp = [cx + s * 6.5, hy + 1];
    const thl = p.sit ? 12 : AL.TH;
    const knee = ap(hp, m(p.th || 0), thl), ankle = ap(knee, m(p.sh || 0), AL.SH);
    return { sh: shp, elbow, hand, hip: hp, knee, ankle, toe: [ankle[0] + s * 6, ankle[1] + 1.5], z };
  };
  j.R = side(1); j.L = side(-1);
  return j;
}

const seg = (a, b, cls = 'fg') => `<line class="${cls}" x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}"/>`;
const poly = (pts, cls = 'fg') => `<polyline class="${cls}" points="${pts.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')}"/>`;
const dot = (c, r, cls) => `<circle class="${cls}" cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${r}"/>`;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const unit = (v) => { const L = Math.hypot(v[0], v[1]) || 1; return [v[0] / L, v[1] / L]; };
const f1 = (v) => v.toFixed(1);
// a filled body segment: two round ends of radius ra and rb joined by straight sides
function cap(a, b, ra, rb, cls = 'bd') {
  const d = sub(b, a);
  if (Math.hypot(d[0], d[1]) < 0.3) return dot(a, Math.max(ra, rb).toFixed(1), cls);
  const u = unit(d), n = [-u[1], u[0]];
  const p1 = add(a, mul(n, ra)), p2 = add(b, mul(n, rb)), p3 = sub(b, mul(n, rb)), p4 = sub(a, mul(n, ra));
  return `<path class="${cls}" d="M${f1(p1[0])} ${f1(p1[1])}L${f1(p2[0])} ${f1(p2[1])}A${f1(rb)} ${f1(rb)} 0 0 0 ${f1(p3[0])} ${f1(p3[1])}L${f1(p4[0])} ${f1(p4[1])}A${f1(ra)} ${f1(ra)} 0 0 0 ${f1(p1[0])} ${f1(p1[1])}Z"/>`;
}
const shape = (pts, cls = 'bd') => `<path class="${cls}" d="M${pts.map((q) => f1(q[0]) + ' ' + f1(q[1])).join('L')}Z"/>`;

// limb radii (start, end)
const R = { ua: [4.3, 3.3], fa: [3.2, 2.3], th: [6.2, 4.1], sh: [4.1, 2.6], ft: [2.6, 1.8], hand: [2.6, 2.1] };

// side view torso: a profile with glutes, waist and chest, facing the front normal
function sideTorso(j, p) {
  const f = adir(p.t - 90), bk = mul(f, -1);
  const prof = [[0, 5.2, 8.2], [0.28, 4.6, 6], [0.52, 6.6, 6.2], [0.78, 8.2, 7], [1, 5.4, 6]];
  const at = (s) => mix(j.hip, j.sh, s);
  const front = prof.map(([s, a]) => add(at(s), mul(f, a)));
  const back = prof.slice().reverse().map(([s, , b]) => add(at(s), mul(bk, b)));
  return shape(front.concat(back)) + dot(add(j.hip, mul(bk, 1.5)), 6.8, 'bd') + dot(j.sh, 6, 'bd');
}
function sideHead(j, p) {
  const f = adir(p.t - 90 + (p.hd || 0));
  const neckTop = ap(j.sh, p.t + (p.hd || 0), AL.N + 2);
  return cap(j.sh, neckTop, 3.4, 3.2) + dot(j.head, 7.6, 'bd') + cap(add(j.head, mul(f, 6)), add(j.head, mul(f, 8.6)), 1.9, 1.2);
}
// side of a two-segment limb toward which it bends (+1/-1 on the normal of the first segment)
function bendSide(a, b, c, fb) {
  const u = sub(b, a), v = sub(c, b);
  const cr = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(cr) < 8) return fb;
  return cr > 0 ? 1 : -1;
}
const nrm = (a, b) => { const u = unit(sub(b, a)); return [-u[1], u[0]]; };
function armSide(sh, el, ha, hand, cls, fist) {
  let s = cap(sh, el, R.ua[0], R.ua[1], cls) + cap(el, ha, R.fa[0], R.fa[1], cls);
  const u = unit(sub(ha, el));
  s += cap(ha, fist || add(ha, mul(u, 4.5)), R.hand[0], R.hand[1], cls);
  return s;
}
function legSide(hip, kn, an, toe, cls) {
  return cap(hip, kn, R.th[0], R.th[1], cls) + cap(kn, an, R.sh[0], R.sh[1], cls) + cap(an, toe, R.ft[0], R.ft[1], cls);
}
// muscle highlights, side view
function hlSide(parts, p, j, where) {
  let s = '';
  const f = adir(p.t - 90), bk = mul(f, -1);
  const at = (k) => mix(j.hip, j.sh, k);
  const fwd = (a, b) => { const n = nrm(a, b); return (n[0] * f[0] + n[1] * f[1]) >= 0 ? n : mul(n, -1); };
  parts.forEach((m) => {
    if (where === 'torso') {
      if (m === 'chest') s += cap(add(at(0.6), mul(f, 4.6)), add(at(0.84), mul(f, 4.4)), 3.4, 3.6, 'hl');
      if (m === 'abs') s += cap(add(at(0.18), mul(f, 2.4)), add(at(0.52), mul(f, 3.8)), 2.3, 2.6, 'hl');
      if (m === 'lats') s += cap(add(at(0.4), mul(bk, 3.6)), add(at(0.82), mul(bk, 4)), 2.6, 3.4, 'hl');
      if (m === 'lowback') s += cap(add(at(0.14), mul(bk, 4.4)), add(at(0.42), mul(bk, 3.6)), 2.4, 2.2, 'hl');
      if (m === 'glute') s += cap(add(j.hip, mul(bk, 5.2)), add(at(0.12), mul(bk, 5.4)), 4.2, 3, 'hl');
      if (m === 'traps') s += cap(add(at(0.86), mul(bk, 3)), ap(j.sh, p.t, 4), 2.4, 2, 'hl');
    }
    if (where === 'leg') {
      const sd = bendSide(j.hip, j.knee, j.ankle, 0) || 0;
      const n = nrm(j.hip, j.knee);
      const qd = sd ? mul(n, -sd) : fwd(j.hip, j.knee);
      if (m === 'quad') s += cap(add(mix(j.hip, j.knee, 0.22), mul(qd, 2.4)), add(mix(j.hip, j.knee, 0.85), mul(qd, 1.2)), 3.3, 2.4, 'hl');
      if (m === 'ham') s += cap(add(mix(j.hip, j.knee, 0.25), mul(qd, -2.4)), add(mix(j.hip, j.knee, 0.85), mul(qd, -1.4)), 3.2, 2.2, 'hl');
      if (m === 'calf') { const n2 = nrm(j.knee, j.ankle), sd2 = (n2[0] * qd[0] + n2[1] * qd[1]) > 0 ? -1 : 1; s += cap(add(mix(j.knee, j.ankle, 0.12), mul(n2, 1.6 * sd2)), add(mix(j.knee, j.ankle, 0.55), mul(n2, 0.8 * sd2)), 2.8, 1.8, 'hl'); }
    }
    if (where === 'arm') {
      const sd = bendSide(j.sh, j.elbow, j.hand, 0);
      const n = nrm(j.sh, j.elbow);
      const bi = sd ? mul(n, sd) : fwd(j.sh, j.elbow);
      if (m === 'delt') s += dot(add(j.sh, mul(unit(sub(j.elbow, j.sh)), 2.5)), 4.6, 'hl');
      if (m === 'reardelt') s += dot(add(add(j.sh, mul(unit(sub(j.elbow, j.sh)), 2.5)), mul(bk, 1.8)), 4, 'hl');
      if (m === 'biceps') s += cap(add(mix(j.sh, j.elbow, 0.28), mul(bi, 1.6)), add(mix(j.sh, j.elbow, 0.82), mul(bi, 1.1)), 2.6, 2, 'hl');
      if (m === 'triceps') s += cap(add(mix(j.sh, j.elbow, 0.22), mul(bi, -1.7)), add(mix(j.sh, j.elbow, 0.85), mul(bi, -1.1)), 2.7, 2, 'hl');
      if (m === 'forearm') s += cap(mix(j.elbow, j.hand, 0.1), mix(j.elbow, j.hand, 0.7), 2.6, 1.8, 'hl');
    }
  });
  return s;
}

function drawSide(p, j, spec) {
  const hl = spec.hl || [];
  let s = '';
  if (j.knee2) s += legSide(j.hip, j.knee2, j.ankle2, j.toe2, 'bd far');
  if (j.elbow2) s += armSide(j.sh, j.elbow2, j.hand2, null, 'bd far');
  s += sideTorso(j, p) + hlSide(hl, p, j, 'torso') + sideHead(j, p);
  s += legSide(j.hip, j.knee, j.ankle, j.toe, 'bd sep') + hlSide(hl, p, j, 'leg');
  s += armSide(j.sh, j.elbow, j.hand, null, 'bd sep', j.fist) + hlSide(hl, p, j, 'arm');
  return s;
}

// front (or back, spec.bk) view
function frontTorso(j, bk) {
  const [cx] = j.hipC, top = j.neck[1], hy = j.hipC[1];
  const T = hy - top;
  const pts = [[cx - 17, top + 2.5], [cx - 13.5, top + 0.3], [cx + 13.5, top + 0.3], [cx + 17, top + 2.5], [cx + 15.5, top + 9], [cx + 12.5, top + 15], [cx + 10.2, top + T * 0.66], [cx + 11.5, hy + 1], [cx + 9, hy + 5], [cx, hy + 4], [cx - 9, hy + 5], [cx - 11.5, hy + 1], [cx - 10.2, top + T * 0.66], [cx - 12.5, top + 15], [cx - 15.5, top + 9]];
  let s = shape(pts, 'bd torso');
  if (bk) s += seg([cx, top + 5], [cx, hy - 2], 'spine');
  return s;
}
function hlFront(parts, j, bk) {
  let s = '';
  const [cx] = j.hipC, top = j.neck[1], hy = j.hipC[1];
  parts.forEach((m) => {
    if (m === 'chest' && !bk) [-1, 1].forEach((d) => { s += cap([cx + d * 4.5, top + 7], [cx + d * 10.5, top + 8.5], 4, 4, 'hl'); });
    if (m === 'abs' && !bk) s += cap([cx, top + 18], [cx, hy - 3], 3.6, 3.4, 'hl');
    if (m === 'lats') [-1, 1].forEach((d) => { s += cap([cx + d * 11.5, top + 10], [cx + d * 8.5, top + 25], 3.6, 2.2, 'hl'); });
    if (m === 'traps') [-1, 1].forEach((d) => { s += cap([cx + d * 3, top + 1], [cx + d * 10, top + 3], 2.6, 2, 'hl'); });
    if (m === 'lowback' && bk) [-1, 1].forEach((d) => { s += cap([cx + d * 3.5, top + 22], [cx + d * 3.5, hy - 3], 2.4, 2.4, 'hl'); });
    if (m === 'glute' && bk) [-1, 1].forEach((d) => { s += dot([cx + d * 5.5, hy + 1], 5, 'hl'); });
  });
  return s;
}
function hlFrontLimb(parts, q) {
  let s = '';
  parts.forEach((m) => {
    if (m === 'delt' || m === 'reardelt') s += dot(add(q.sh, mul(unit(sub(q.elbow, q.sh)), 2.2)), 4.6, 'hl');
    if (m === 'biceps' || m === 'triceps') s += cap(mix(q.sh, q.elbow, 0.25), mix(q.sh, q.elbow, 0.85), 2.8, 2.2, 'hl');
    if (m === 'forearm') s += cap(mix(q.elbow, q.hand, 0.1), mix(q.elbow, q.hand, 0.7), 2.6, 1.8, 'hl');
    if (m === 'quad') s += cap(mix(q.hip, q.knee, 0.2), mix(q.hip, q.knee, 0.85), 3.8, 2.6, 'hl');
  });
  return s;
}
function drawFront(p, j, spec) {
  const hl = spec.hl || [], bk = !!spec.bk;
  const arm = (q) => {
    const fa = sub(q.hand, q.elbow);
    const u = unit(Math.hypot(fa[0], fa[1]) > 6 ? fa : sub(q.hand, q.sh));
    return cap(q.sh, q.elbow, R.ua[0], R.ua[1], 'bd sep') + cap(q.elbow, q.hand, R.fa[0], R.fa[1], 'bd sep') + cap(q.hand, add(q.hand, mul(u, 4.2)), R.hand[0], R.hand[1], 'bd sep') + hlFrontLimb(hl, q);
  };
  let s = '';
  [j.L, j.R].forEach((q) => {
    s += cap(q.hip, q.knee, R.th[0], R.th[1], 'bd') + cap(q.knee, q.ankle, R.sh[0], R.sh[1], 'bd') + cap(q.ankle, q.toe, R.ft[0], R.ft[1], 'bd');
    hl.filter((m) => m === 'quad').forEach(() => { s += hlFrontLimb(['quad'], q); });
  });
  // seen from behind, arms that reach forward pass behind the body
  if (bk) [j.L, j.R].forEach((q) => { if (q.z > 0.35) s += arm(q); });
  s += frontTorso(j, bk) + hlFront(hl, j, bk);
  s += cap(j.neck, add(j.neck, [0, -AL.N - 2]), 3.6, 3.4) + dot(j.head, 7.6, 'bd');
  [j.L, j.R].forEach((q) => { if (!bk || q.z <= 0.35) s += arm(q); });
  return s;
}

// arrow along the path of the moving point during the effort (concentric) phase
function moveArrow(spec, name) {
  const pick = spec.mv || 'hand';
  if (pick === 'none') return '';
  const pt = (k) => {
    const p = lerpPose(spec.a, spec.b, k);
    if (spec.v === 'f') { const j = frontJoints(p); return pick === 'hip' ? j.hipC : pick === 'head' ? j.head : pick === 'foot' ? j.R.ankle : (spec.mvL ? j.L.hand : j.R.hand); }
    const j = sideJoints(p);
    return pick === 'foot' ? j.ankle : pick === 'hip' ? j.hip : pick === 'sh' ? j.sh : pick === 'head' ? j.head : pick === 'knee' ? j.knee : j.hand;
  };
  const rev = ECC_AB.has(name);
  const ks = []; for (let i = 0; i <= 10; i++) ks.push(0.12 + 0.76 * (i / 10));
  let pts = ks.map((k) => pt(rev ? 1 - k : k));
  const ch = sub(pts[pts.length - 1], pts[0]);
  if (Math.hypot(ch[0], ch[1]) < 5) return '';
  // offset the arrow to the side away from the body centre
  const c = spec.v === 'f' ? [100, 70] : sideJoints(spec.a).hip;
  const mid = pts[5];
  let n = unit([-ch[1], ch[0]]);
  const bow = sub(mid, mix(pts[0], pts[pts.length - 1], 0.5));
  if (Math.hypot(bow[0], bow[1]) > 4) n = unit(bow); // curved path: arrow on the outer side of the arc
  else if ((mid[0] - c[0]) * n[0] + (mid[1] - c[1]) * n[1] < 0) n = mul(n, -1);
  const off = spec.mo != null ? spec.mo : 11;
  pts = pts.map((q) => add(q, mul(n, off)));
  const e = pts[pts.length - 1], d = unit(sub(e, pts[pts.length - 3])), pn = [-d[1], d[0]];
  const head = [add(e, mul(d, 3)), add(sub(e, mul(d, 4)), mul(pn, 4)), add(sub(e, mul(d, 4)), mul(pn, -4))];
  return `<g class="arrow">${poly(pts.slice(0, -1), 'arw')}${shape(head, 'arwh')}</g>`;
}

// props: static ones use the start pose, moving ones follow the hands or feet.
// front = false draws what stands behind the body (benches, machines), true what is held.
const HELD = new Set(['bar', 'hbar', 'db', 'handle', 'cable', 'cable1', 'latbar', 'roller', 'plate', 'hipbar', 'kicklever', 'peclever']);
function drawProps(spec, j0, j, v, front) {
  let s = '';
  const hands = v === 'f' ? [j.L.hand, j.R.hand] : [j.hand].concat(j.hand2 ? [j.hand2] : []);
  (spec.props || []).forEach((pr) => {
    const [k, a, b] = Array.isArray(pr) ? pr : [pr];
    if (HELD.has(k) !== !!front) return;
    if (k === 'bar') hands.slice(0, 1).forEach((h) => { s += v === 'f' ? dot(h, 3, 'eq') : dot(h, 9, 'plate') + dot(h, 2.4, 'eq'); });
    if (k === 'hbar' && v === 'f') s += seg(add(j.L.hand, [-16, 0]), add(j.R.hand, [16, 0]), 'eq bar') + [j.L.hand, j.R.hand].map((h, i) => seg(add(h, [i ? 10 : -10, -9]), add(h, [i ? 10 : -10, 9]), 'eq db')).join('');
    if (k === 'db') hands.forEach((h) => { s += seg(add(h, [-5, 0]), add(h, [5, 0]), 'eq bar') + seg(add(h, [-7, -3.5]), add(h, [-7, 3.5]), 'eq db') + seg(add(h, [7, -3.5]), add(h, [7, 3.5]), 'eq db'); });
    if (k === 'handle') hands.forEach((h) => { s += seg(add(h, [0, -4]), add(h, [0, 4]), 'eq db'); });
    if (k === 'cable') {
      const anchors = v === 'f' ? [[100 - a, b], [100 + a, b]] : [[a, b]];
      anchors.forEach((an, i) => { const h = v === 'f' ? (i ? j.R.hand : j.L.hand) : j.hand; s += seg(an, h, 'cable') + dot(an, 3.5, 'pulley') + seg(add(h, [0, -3.5]), add(h, [0, 3.5]), 'eq db'); });
    }
    if (k === 'cable1') s += seg([100 + a, b], j.R.hand, 'cable') + dot([100 + a, b], 3.5, 'pulley') + seg(add(j.R.hand, [0, -3.5]), add(j.R.hand, [0, 3.5]), 'eq db');
    if (k === 'latbar') { const m = mix(j.L.hand, j.R.hand, 0.5); s += seg([100, -14], m, 'cable') + poly([add(j.L.hand, [-14, 5]), add(j.L.hand, [-6, 0]), add(j.R.hand, [6, 0]), add(j.R.hand, [14, 5])], 'eq bar'); }
    if (k === 'pullup') s += seg([100 - 50, a], [100 + 50, a], 'prop thick') + seg([52, a], [52, GROUND], 'mach') + seg([148, a], [148, GROUND], 'mach');
    if (k === 'back') { // pad under the back, from hip to past the shoulders
      const d = [j0.sh[0] - j0.hip[0], j0.sh[1] - j0.hip[1]]; const L = Math.hypot(d[0], d[1]); const n = [d[0] / L, d[1] / L];
      const off = a != null ? a : 10; const nn = [-n[1] * off * (n[0] < 0 ? -1 : 1), Math.abs(n[0]) * off];
      const p1 = add(add(j0.hip, nn), mul(n, -8)), p2 = add(add(j0.sh, nn), [n[0] * 14, n[1] * 14]);
      s += seg(p1, p2, 'prop thick') + seg(mix(p1, p2, 0.3), [mix(p1, p2, 0.3)[0], GROUND], 'mach') + seg(mix(p1, p2, 0.8), [mix(p1, p2, 0.8)[0], GROUND], 'mach');
    }
    if (k === 'backrest') s += seg(add(j0.hip, [-10, 2]), add(j0.sh, [-10, -8]), 'prop thick');
    if (k === 'seat') s += seg(add(j0.hip, [-12, 10]), add(j0.hip, [18, 10]), 'prop thick') + seg(add(j0.hip, [3, 12]), [j0.hip[0] + 3, GROUND], 'mach') + seg([j0.hip[0] - 10, GROUND], [j0.hip[0] + 16, GROUND], 'mach');
    if (k === 'benchF') s += `<rect class="prop-fill" x="84" y="${(j0.neck[1] - 18).toFixed(1)}" width="32" height="${(j0.hipC[1] - j0.neck[1] + 30).toFixed(1)}" rx="9"/>`;
    if (k === 'seatF') s += seg([78, j0.hipC[1] + 8], [122, j0.hipC[1] + 8], 'prop thick') + seg([100, j0.hipC[1] + 10], [100, GROUND], 'mach');
    if (k === 'bench') s += seg([a, b], [a + 50, b], 'prop thick') + seg([a + 8, b], [a + 8, GROUND], 'mach') + seg([a + 42, b], [a + 42, GROUND], 'mach');
    if (k === 'dipbar') s += seg(add(j0.hand, [-14, 2]), add(j0.hand, [12, 2]), 'prop thick') + seg(add(j0.hand, [0, 2]), [j0.hand[0], GROUND], 'mach');
    if (k === 'roller') s += dot(add(j.ankle, [a || 0, b || 0]), 5.5, 'pad');
    if (k === 'plate') { const t = adir((spec.b.th + spec.b.sh) / 2); s += seg(add(j.toe, [-t[1] * 16, t[0] * 16]), add(j.ankle, [t[1] * 16, -t[0] * 16]), 'prop thick front'); }
    if (k === 'step') s += `<rect class="prop-fill" x="${j0.ankle[0] - 6}" y="${GROUND - 10}" width="30" height="10" rx="3"/>`;
    if (k === 'hipbar') s += dot(add(j.hip, [0, -11]), 9, 'plate') + dot(add(j.hip, [0, -11]), 2.4, 'eq');
    if (k === 'pad') s += dot(add(j0.hip, [6, 10]), 9, 'prop-fill') + seg(add(j0.hip, [6, 16]), [j0.hip[0] + 6, GROUND], 'mach');
    // machine for chest flies / rear delts: frame, backrest and two levers that turn above the shoulders
    if (k === 'pecmach') {
      const top = j0.neck[1], hy = j0.hipC[1];
      s += poly([[52, GROUND], [52, top - 30], [148, top - 30], [148, GROUND]], 'mach') + seg([60, top - 30], [60, GROUND], 'mach thin') + seg([140, top - 30], [140, GROUND], 'mach thin');
      if (!spec.bk) s += `<rect class="prop-fill" x="86" y="${f1(top - 14)}" width="28" height="${f1(hy - top + 10)}" rx="8"/>`;
      s += seg([78, hy + 8], [122, hy + 8], 'prop thick') + seg([100, hy + 10], [100, GROUND], 'mach');
    }
    if (k === 'peclever') [[j.L.hand, -1], [j.R.hand, 1]].forEach(([h, d]) => { const pv = [100 + d * 16, j0.neck[1] - 26]; s += seg(pv, h, 'lever') + dot(pv, 3, 'pulley') + seg(add(h, [0, -5]), add(h, [0, 5]), 'eq db'); });
    // glute machine: knee and forearm pads, front column with handles, lever pushed by the sole
    if (k === 'kickmach') {
      const kn = j0.knee2, el = j0.elbow;
      s += seg(add(kn, [-14, 7]), add(kn, [16, 7]), 'prop thick') + seg(add(kn, [0, 9]), [kn[0], GROUND], 'mach') + seg(add(el, [-6, 6]), add(el, [22, 6]), 'prop thick');
      s += seg([j0.hand[0] + 6, j0.hand[1] - 8], [j0.hand[0] + 6, GROUND], 'mach') + seg([j0.hand[0] + 6, GROUND], [kn[0] - 30, GROUND], 'mach') + seg(add(el, [8, 8]), [el[0] + 8, GROUND], 'mach');
    }
    if (k === 'kicklever') { const pv = add(j0.hip, [-2, -4]); const n = unit(sub(j.ankle, j.knee)); const sole = add(j.ankle, mul(n, 3)); s += seg(pv, sole, 'lever') + dot(pv, 3.2, 'pulley') + cap(add(sole, mul([-n[1], n[0]], 6)), add(sole, mul([-n[1], n[0]], -6)), 3, 3, 'pad'); }
  });
  return s;
}

// base poses
const STAND = { fx: 100, fy: GROUND - 4, th: 0, sh: 0, t: 180, ua: 4, la: 2 };
const FSTAND = { hy: 74, ua: 8, la: 4, th: 6, sh: 0 };
const FSIT = { hy: 88, ua: 8, la: 4, th: 20, sh: 0, sit: true };
const LIE_INC = { hx: 122, hy: 96, t: -122, th: 72, sh: 4, ua: 170, la: 172 };
const LIE_FLAT = { hx: 124, hy: 92, t: -90, th: 62, sh: 0, ua: 180, la: 180, hd: 0 };
const SIT = { hx: 96, hy: 98, t: 185, th: 90, sh: 0, ua: 0, la: 0 };
const X = (base, o) => Object.assign({}, base, o);

const ANIMS = {
  'Panca inclinata bilanciere': { v: 's', a: X(LIE_INC, { ua: 168, la: 170 }), b: X(LIE_INC, { ua: 30, la: 168 }), props: ['back', 'bar'] },
  'Panca inclinata manubri': { v: 's', a: X(LIE_INC, { ua: 168, la: 170 }), b: X(LIE_INC, { ua: 30, la: 168 }), props: ['back', 'db'] },
  'Croci su panca inclinata': { v: 'f', a: X(FSTAND, { ua: -35, la: -35, fs: 0.55 }), b: X(FSTAND, { ua: 92, la: 98 }), props: ['benchF', 'db'] },
  'Chest press': { v: 's', a: X(SIT, { ua: -45, la: 88 }), b: X(SIT, { ua: 88, la: 90 }), props: ['seat', 'backrest', 'handle'] },
  'Panca piana manubri': { v: 's', a: X(LIE_FLAT, {}), b: X(LIE_FLAT, { ua: 8, la: 178 }), props: ['back', 'db'] },
  'Panca piana': { v: 's', a: X(LIE_FLAT, {}), b: X(LIE_FLAT, { ua: 8, la: 178 }), props: ['back', 'bar'] },
  'Croci su panca piana': { v: 'f', a: X(FSTAND, { ua: -35, la: -35, fs: 0.55 }), b: X(FSTAND, { ua: 92, la: 96 }), props: ['benchF', 'db'] },
  'Croci ai cavi': { v: 'f', a: X(FSTAND, { ua: 105, la: 112 }), b: X(FSTAND, { ua: -35, la: -35, fs: 0.6 }), props: [['cable', 82, 22], 'handle'] },
  'Croci ai cavi dal basso': { v: 'f', a: X(FSTAND, { ua: 38, la: 42 }), b: X(FSTAND, { ua: -165, la: -172 }), props: [['cable', 82, 132], 'handle'] },
  'Pectoral machine': { v: 'f', a: X(FSIT, { ua: 92, la: 178 }), b: X(FSIT, { ua: -30, la: 180, fs: 0.6 }), props: ['seatF', 'handle'] },
  'Dip alle parallele': { v: 's', a: { hx: 100, hy: 58, t: 165, th: 12, sh: -75, ua: 2, la: 0 }, b: { hx: 96, hy: 74, t: 155, th: 12, sh: -75, ua: -58, la: 16 }, props: ['dipbar'] },
  'Shoulder press': { v: 'f', a: X(FSIT, { ua: 95, la: 178 }), b: X(FSIT, { ua: 165, la: 176 }), props: ['seatF', 'handle'] },
  'Lento avanti manubri': { v: 'f', a: X(FSIT, { ua: 95, la: 178 }), b: X(FSIT, { ua: 165, la: 176 }), props: ['seatF', 'db'] },
  'Military press': { v: 'f', a: X(FSTAND, { ua: 95, la: 178 }), b: X(FSTAND, { ua: 165, la: 176 }), props: ['hbar'] },
  'Alzate laterali stripping': { v: 'f', a: X(FSTAND, { ua: 12, la: 10 }), b: X(FSTAND, { ua: 88, la: 84 }), props: ['db'] },
  'Alzate laterali': { v: 'f', a: X(FSTAND, { ua: 12, la: 10 }), b: X(FSTAND, { ua: 88, la: 84 }), props: ['db'] },
  'Alzate laterali ai cavi': { v: 'f', a: X(FSTAND, { ua: -12, la: -14, uaL: 10, laL: 6 }), b: X(FSTAND, { ua: 88, la: 84, uaL: 10, laL: 6 }), props: [['cable1', -60, 132]] },
  'Reverse pec deck': { v: 'f', a: X(FSIT, { ua: -35, la: -35, fs: 0.55 }), b: X(FSIT, { ua: 92, la: 92 }), props: ['seatF', 'handle'] },
  'Croci inverse ai cavi alti': { v: 'f', a: X(FSTAND, { ua: -35, la: -35, fs: 0.6 }), b: X(FSTAND, { ua: 100, la: 100 }), props: [['cable', 70, 26], 'handle'] },
  'Face pull': { v: 's', a: X(STAND, { ua: 105, la: 105 }), b: X(STAND, { ua: -100, la: 150 }), props: [['cable', 182, 44], 'handle'] },
  'Curl bilanciere EZ': { v: 's', a: X(STAND, { ua: 6, la: 6 }), b: X(STAND, { ua: 12, la: 162 }), props: ['bar'] },
  'Curl bilanciere': { v: 's', a: X(STAND, { ua: 6, la: 6 }), b: X(STAND, { ua: 12, la: 162 }), props: ['bar'] },
  'Curl manubri': { v: 's', a: X(STAND, { ua: 6, la: 6 }), b: X(STAND, { ua: 12, la: 162 }), props: ['db'] },
  'Curl a martello': { v: 's', a: X(STAND, { ua: 6, la: 6 }), b: X(STAND, { ua: 12, la: 162 }), props: ['db'] },
  'Curl inverso': { v: 's', a: X(STAND, { ua: 6, la: 6 }), b: X(STAND, { ua: 12, la: 158 }), props: ['bar'] },
  'Curl su panca inclinata': { v: 's', a: { hx: 112, hy: 98, t: -148, th: 82, sh: 0, ua: -8, la: -6 }, b: { hx: 112, hy: 98, t: -148, th: 82, sh: 0, ua: -8, la: 150 }, props: ['back', 'db'] },
  'Curl concentrato': { v: 's', a: { hx: 88, hy: 98, t: 142, th: 90, sh: 0, ua: 12, la: 12 }, b: { hx: 88, hy: 98, t: 142, th: 90, sh: 0, ua: 12, la: 168 }, props: ['seat', 'db'] },
  'Dip tricipiti': { v: 's', a: { hx: 100, hy: 58, t: 178, th: 12, sh: -75, ua: 2, la: 0 }, b: { hx: 100, hy: 74, t: 178, th: 12, sh: -75, ua: -72, la: 8 }, props: ['dipbar'] },
  'Dip': { v: 's', a: { hx: 100, hy: 58, t: 172, th: 12, sh: -75, ua: 2, la: 0 }, b: { hx: 100, hy: 74, t: 168, th: 12, sh: -75, ua: -66, la: 10 }, props: ['dipbar'] },
  'Estensioni sopra la testa al cavo': { v: 's', a: { fx: 118, fy: GROUND - 4, th: 8, sh: 0, th2: -28, sh2: -28, t: 168, ua: 158, la: -30 }, b: { fx: 118, fy: GROUND - 4, th: 8, sh: 0, th2: -28, sh2: -28, t: 168, ua: 150, la: 140 }, props: [['cable', 22, 118], 'handle'] },
  'Pushdown ai cavi': { v: 's', a: X(STAND, { t: 172, ua: 6, la: 125 }), b: X(STAND, { t: 172, ua: 6, la: 4 }), props: [['cable', 128, 8], 'handle'] },
  'French press': { v: 's', a: X(LIE_FLAT, { ua: -165, la: -95 }), b: X(LIE_FLAT, { ua: -168, la: -172 }), props: ['back', 'bar'] },
  'Curl polsi': { v: 's', a: { hx: 92, hy: 98, t: 160, th: 90, sh: 0, ua: 40, la: 92, wr: 40 }, b: { hx: 92, hy: 98, t: 160, th: 90, sh: 0, ua: 40, la: 92, wr: 150 }, props: ['seat'] },
  'Lat machine': { v: 'f', a: X(FSIT, { ua: 158, la: 168 }), b: X(FSIT, { ua: 42, la: 150 }), props: ['seatF', 'latbar'] },
  'Pulley basso': { v: 's', a: { hx: 78, hy: 114, t: 160, th: 86, sh: 98, ft: 170, ua: 96, la: 94 }, b: { hx: 78, hy: 114, t: 184, th: 86, sh: 98, ft: 170, ua: -58, la: 96 }, props: ['seat', [ 'cable', 192, 116]] },
  'Rematore manubrio': { v: 's', a: { fx: 70, fy: GROUND - 4, th: 6, sh: 0, t: 100, ua: 2, la: 0, ua2: 12, la2: 6 }, b: { fx: 70, fy: GROUND - 4, th: 6, sh: 0, t: 100, ua: -72, la: 6, ua2: 12, la2: 6 }, props: ['db', ['bench', 104, 116]] },
  'Rematore bilanciere': { v: 's', a: { fx: 100, fy: GROUND - 4, th: 18, sh: -12, t: 115, ua: 2, la: 0 }, b: { fx: 100, fy: GROUND - 4, th: 18, sh: -12, t: 115, ua: -70, la: 6 }, props: ['bar'] },
  'Trazioni': { v: 'f', a: X(FSTAND, { hy: 70, ua: 162, la: 172, th: 4, sh: -2 }), b: X(FSTAND, { hy: 36, ua: 60, la: 170, th: 4, sh: -2 }), props: [['pullup', -13]] },
  'Pulldown braccia tese': { v: 's', a: X(STAND, { t: 165, ua: 140, la: 142 }), b: X(STAND, { t: 165, ua: 8, la: 8 }), props: [['cable', 172, 10], 'handle'] },
  'Hyperextension': { v: 's', a: { hx: 112, hy: 80, t: 22, th: -50, sh: -50, ft: 20, ua: 222, la: -8 }, b: { hx: 112, hy: 80, t: 128, th: -50, sh: -50, ft: 20, ua: 328, la: 98 }, props: ['pad', ['roller', -3, -6]] },
  'Squat': { v: 's', a: X(STAND, { ua: -40, la: 150 }), b: X(STAND, { th: 82, sh: -28, t: 142, ua: -75, la: 115 }), props: ['bar'] },
  'Stacco rumeno': { v: 's', a: X(STAND, {}), b: X(STAND, { th: 14, sh: -6, t: 98, ua: 0, la: 0 }), props: ['bar'] },
  'Stacco da terra': { v: 's', a: X(STAND, { th: 62, sh: -22, t: 120, ua: 0, la: 0 }), b: X(STAND, {}), props: ['bar'] },
  'Affondi bulgari': { v: 's', a: { fx: 122, fy: GROUND - 4, th: 8, sh: 0, th2: -22, sh2: -118, ft2: -170, t: 180, ua: 2, la: 0 }, b: { fx: 122, fy: GROUND - 4, th: 76, sh: -10, th2: -2, sh2: -98, ft2: -170, t: 176, ua: 2, la: 0 }, props: ['db', ['bench', 18, 102]] },
  'Affondi': { v: 's', a: { fx: 124, fy: GROUND - 4, th: 16, sh: 0, th2: -22, sh2: -22, ft2: 90, t: 180, ua: 2, la: 0 }, b: { fx: 124, fy: GROUND - 4, th: 80, sh: -8, th2: -4, sh2: -86, ft2: 150, t: 178, ua: 2, la: 0 }, props: ['db'] },
  'Leg press': { v: 's', a: { hx: 64, hy: 104, t: -128, th: 142, sh: 66, ua: 40, la: 40 }, b: { hx: 64, hy: 104, t: -128, th: 112, sh: 112, ua: 40, la: 40 }, props: ['back', 'plate'] },
  'Leg extension': { v: 's', a: X(SIT, { ua: 10, la: 10 }), b: X(SIT, { sh: 88, ua: 10, la: 10 }), props: ['seat', 'backrest', ['roller', 4, -4]] },
  'Leg curl': { v: 's', a: { hx: 104, hy: 96, t: -92, th: 92, sh: 92, ua: -150, la: -100, ft: 180 }, b: { hx: 104, hy: 96, t: -92, th: 92, sh: 182, ua: -150, la: -100, ft: 270 }, props: [['back', -8], ['roller', 0, -6]] },
  'Hip thrust': { v: 's', a: { fx: 152, fy: GROUND - 4, th: 132, sh: -6, t: -118, ua: 60, la: 120 }, b: { fx: 152, fy: GROUND - 4, th: 96, sh: -2, t: -96, ua: 70, la: 120 }, props: ['hipbar', ['bench', 34, 104]] },
  'Calf raise': { v: 's', a: X(STAND, { fy: GROUND - 14, ft: 76 }), b: X(STAND, { fy: GROUND - 24, ft: 140 }), props: ['step'] },
  'Plank': { v: 's', a: { hx: 104, hy: 116, t: -84, th: 96, sh: 96, ua: 0, la: -90, ft: 10 }, b: { hx: 104, hy: 112, t: -86, th: 98, sh: 98, ua: 0, la: -90, ft: 10 }, props: [] },
  'Crunch ai cavi': { v: 's', a: { hx: 112, hy: 98, t: 172, th: 2, sh: -92, ft: -90, ua: 142, la: -73 }, b: { hx: 112, hy: 98, t: 66, th: 2, sh: -92, ft: -90, ua: 36, la: -179 }, props: [['cable', 128, -16]] },
  'Crunch': { v: 's', a: { hx: 112, hy: 132, t: -90, th: 135, sh: 33, ua: -132, la: -337 }, b: { hx: 112, hy: 132, t: -124, th: 135, sh: 33, ua: -166, la: -371 }, props: [] },
};

// what each animation highlights (hl), which point the arrow follows (mv) and,
// for flies and raises, arms moved in 3D (el/hz) so they sweep instead of folding
const ARM3 = (o) => Object.assign({ ua: null, la: null, fs: null }, o);
Object.assign(ANIMS, {
  'Croci su panca inclinata': { v: 'f', a: X(FSTAND, ARM3({ el: -12, hz: -8, eb: 18 })), b: X(FSTAND, ARM3({ el: 0, hz: 76, eb: 6 })), props: ['benchF', 'db'] },
  'Croci su panca piana': { v: 'f', a: X(FSTAND, ARM3({ el: -12, hz: -8, eb: 18 })), b: X(FSTAND, ARM3({ el: 0, hz: 76, eb: 6 })), props: ['benchF', 'db'] },
  'Croci ai cavi': { v: 'f', a: X(FSTAND, ARM3({ el: 22, hz: -12, eb: 16 })), b: X(FSTAND, ARM3({ el: -28, hz: 98, eb: 8 })), props: [['cable', 84, 18]] },
  'Croci ai cavi dal basso': { v: 'f', a: X(FSTAND, ARM3({ el: -52, hz: 0, eb: 12 })), b: X(FSTAND, ARM3({ el: 28, hz: 94, eb: 6 })), props: [['cable', 84, 134]] },
  'Pectoral machine': { v: 'f', a: X(FSIT, ARM3({ el: -2, hz: -16, eb: 14 })), b: X(FSIT, ARM3({ el: -6, hz: 100, eb: 4 })), props: ['pecmach', 'peclever'] },
  'Reverse pec deck': { v: 'f', bk: true, a: X(FSIT, ARM3({ el: 0, hz: 100, eb: 0 })), b: X(FSIT, ARM3({ el: 2, hz: -12, eb: 0 })), props: ['pecmach', 'peclever'] },
  'Croci inverse ai cavi alti': { v: 'f', bk: true, a: X(FSTAND, ARM3({ el: 16, hz: 108, eb: 0 })), b: X(FSTAND, ARM3({ el: 6, hz: -8, eb: 0 })), props: [['cable', 78, 14]] },
  'Alzate laterali stripping': { v: 'f', a: X(FSTAND, ARM3({ el: -80, hz: 18, ev: 4 })), b: X(FSTAND, ARM3({ el: 0, hz: 18, ev: 6 })), props: ['db'] },
  'Alzate laterali': { v: 'f', a: X(FSTAND, ARM3({ el: -80, hz: 18, ev: 4 })), b: X(FSTAND, ARM3({ el: 0, hz: 18, ev: 6 })), props: ['db'] },
  'Alzate laterali ai cavi': { v: 'f', a: X(FSTAND, ARM3({ el: -72, hz: 10, ev: 4, elL: -84, evL: 0 })), b: X(FSTAND, ARM3({ el: 0, hz: 10, ev: 6, elL: -84, evL: 0 })), props: [['cable1', -62, 134]] },
  // kneeling on the glute machine: forearms on the pad, the working leg pushes the lever back and up
  'Glute kickback alla macchina': { v: 's', a: { hx: 96, hy: 84, t: 82, hd: -6, th: 22, sh: -112, ft: -150, th2: 2, sh2: -86, ft2: -150, ua: 18, la: 90 },
    b: { hx: 96, hy: 84, t: 82, hd: -6, th: -112, sh: -122, ft: -175, th2: 2, sh2: -86, ft2: -150, ua: 18, la: 90 }, props: ['kickmach', 'kicklever'] },
});
const HL = {
  petto: ['chest'], spalle: ['delt'], schiena: ['lats'], gambe: ['quad'], braccia: ['biceps'], altro: ['abs'],
};
const HL_BY = {
  'Dip alle parallele': ['chest', 'triceps'], 'Dip tricipiti': ['triceps'], 'Dip': ['chest', 'triceps'], 'Estensioni sopra la testa al cavo': ['triceps'],
  'Pushdown ai cavi': ['triceps'], 'French press': ['triceps'], 'Curl polsi': ['forearm'], 'Curl inverso': ['forearm'],
  'Curl bilanciere': ['biceps'], 'Curl manubri': ['biceps'], 'Reverse pec deck': ['reardelt', 'traps'], 'Croci inverse ai cavi alti': ['reardelt', 'traps'], 'Face pull': ['reardelt', 'traps'],
  'Military press': ['delt'], 'Alzate laterali': ['delt'], 'Panca piana': ['chest'], 'Panca inclinata manubri': ['chest'], 'Rematore bilanciere': ['lats', 'reardelt'], 'Rematore manubrio': ['lats', 'reardelt'],
  'Pulley basso': ['lats', 'reardelt'], 'Hyperextension': ['lowback', 'glute'], 'Stacco rumeno': ['ham', 'glute'], 'Stacco da terra': ['glute', 'ham', 'lowback'],
  'Affondi bulgari': ['quad', 'glute'], 'Affondi': ['quad', 'glute'], 'Leg press': ['quad', 'glute'], 'Squat': ['quad', 'glute'], 'Leg curl': ['ham'], 'Hip thrust': ['glute', 'ham'],
  'Calf raise': ['calf'], 'Glute kickback alla macchina': ['glute', 'ham'], 'Plank': ['abs'], 'Crunch': ['abs'], 'Crunch ai cavi': ['abs'],
};
const MV = {
  'Squat': 'hip', 'Stacco rumeno': 'sh', 'Stacco da terra': 'hip', 'Affondi': 'hip', 'Affondi bulgari': 'hip', 'Leg press': 'foot', 'Leg extension': 'foot', 'Leg curl': 'foot',
  'Hip thrust': 'hip', 'Calf raise': 'head', 'Hyperextension': 'head', 'Crunch': 'head', 'Crunch ai cavi': 'head', 'Plank': 'none', 'Dip alle parallele': 'sh', 'Dip tricipiti': 'sh', 'Dip': 'sh',
  'Trazioni': 'head', 'Glute kickback alla macchina': 'foot',
};
['Lat machine', 'Trazioni', 'Pulley basso'].forEach((n) => { if (ANIMS[n].v === 'f') ANIMS[n].bk = true; });
Object.keys(ANIMS).forEach((n) => {
  const sp = ANIMS[n];
  const g = typeof EXLIB !== 'undefined' && EXLIB[n] ? EXLIB[n].group : 'altro';
  if (!sp.hl) sp.hl = HL_BY[n] || HL[g] || [];
  if (!sp.mv && MV[n]) sp.mv = MV[n];
});

function hasAnim(name) { return !!ANIMS[name]; }
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
function lerpPose(a, b, k) {
  const out = {};
  const keys = new Set(Object.keys(a).concat(Object.keys(b)));
  keys.forEach((key) => {
    const x = a[key] != null ? a[key] : (key === 'fs' ? 1 : b[key]);
    const y = b[key] != null ? b[key] : (key === 'fs' ? 1 : a[key]);
    out[key] = typeof x === 'number' && typeof y === 'number' ? x + (y - x) * k : x;
  });
  return out;
}
function frameSvg(spec, k) {
  const p = lerpPose(spec.a, spec.b, k);
  if (spec.v === 'f') {
    const j0 = frontJoints(spec.a), j = frontJoints(p);
    return drawProps(spec, j0, j, 'f') + drawFront(p, j, spec) + drawProps(spec, j0, j, 'f', true);
  }
  const j0 = sideJoints(spec.a), j = sideJoints(p);
  return drawProps(spec, j0, j, 's') + drawSide(p, j, spec) + drawProps(spec, j0, j, 's', true);
}
// markup for an exercise animation (empty when there is none)
function exerciseAnim(name, cls = '') {
  const spec = ANIMS[name];
  if (!spec) return '';
  return `<div class="ex-anim g-${exInfo(name).group} ${cls}" data-anim="${esc(name)}"><svg viewBox="0 -28 200 178" role="img" aria-label="Animazione: ${esc(name)}">
    <line class="ground" x1="10" y1="${GROUND}" x2="190" y2="${GROUND}"/><g class="fig">${frameSvg(spec, 0)}</g>${moveArrow(spec, name)}</svg></div>`;
}
// Loop at the real rhythm of the lift: concentric (effort) fast, hold at contraction,
// eccentric (lowering) slow, short pause in stretch. Seconds per kind:
// main 2-0-1, secondary 2-1-1, isolation 3-1-1 (lowering - hold - lifting).
const RHYTHM = {
  main: { con: 1, top: 0.4, ecc: 2, bottom: 0.3 },
  acc: { con: 1, top: 1, ecc: 2, bottom: 0.3 },
  iso: { con: 1, top: 1, ecc: 3, bottom: 0.3 },
};
// exercises drawn from the top (A) to the bottom (B): there A→B is the lowering
const ECC_AB = new Set(['Panca inclinata bilanciere', 'Panca inclinata manubri', 'Panca piana manubri', 'Panca piana', 'Dip alle parallele', 'Dip tricipiti', 'Dip',
  'Squat', 'Stacco rumeno', 'Affondi bulgari', 'Affondi']);
function animK(t, name) {
  const kind = typeof exInfo === 'function' ? exInfo(name).kind : 'acc';
  const r = RHYTHM[kind] || RHYTHM.acc;
  const tot = r.con + r.top + r.ecc + r.bottom;
  let x = (t / 1000) % tot;
  // c = 0 stretched, 1 contracted
  let c;
  if (x < r.con) c = ease(x / r.con);
  else if ((x -= r.con) < r.top) c = 1;
  else if ((x -= r.top) < r.ecc) c = 1 - ease(x / r.ecc);
  else c = 0;
  return ECC_AB.has(name) ? 1 - c : c;
}
// The movement is the content (it shows how to do the exercise), so it always plays,
// also with "Riduci movimento" on in iOS: there it only goes a bit slower.
function startAnims(root) {
  const boxes = Array.from(root.querySelectorAll('[data-anim]'));
  if (!boxes.length) return;
  const slow = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.4 : 1;
  const t0 = performance.now();
  const step = (now) => {
    if (!boxes.some((b) => b.isConnected)) return;
    boxes.forEach((b) => {
      const spec = ANIMS[b.dataset.anim]; if (!spec) return;
      const g = b.querySelector('.fig');
      g.innerHTML = frameSvg(spec, animK((now - t0) / slow, b.dataset.anim));
    });
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
