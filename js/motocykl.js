/* =====================================================================
   MOTOCYKL ŻUŻLOWY

   Maszyna zbudowana od zera na wzór współczesnego motocykla żużlowego:
   leżący, żebrowany silnik, szerokie boczne osłony z białą lamówką, osłona
   kierownicy, wydech po prawej, sprzęgło i łańcuchy po lewej, brak hamulców.

   Cała maszyna ma JEDNĄ teksturę (malowanie) i jeden materiał. Barwę, połysk
   i metaliczność niesie każdy wierzchołek (atrybuty color i _rm), więc zamiast
   kilkudziesięciu siatek rysują się cztery: motocykl, przód i dwa koła.

   Układ: X w lewo, Y w górę, Z do przodu, zero na torze pod maszyną.
   Punkty zaczepienia zawodnika opisuje Motocykl.KOTWY.
   ===================================================================== */

/* ---------- wspólny materiał: połysk i metal z wierzchołków, fałdy z mapy ---------- */
function materialModelu(o) {
  const m = new THREE.MeshStandardMaterial({ map: o.map || null, vertexColors: !!o.kolory, skinning: !!o.skin,
    roughness: 1, metalness: 1, side: o.side || THREE.FrontSide });
  m.envMapIntensity = o.odbicia || 1;
  const faldy = o.faldy;
  m.extensions = { derivatives: true };
  m.onBeforeCompile = s => {
    if (faldy) s.uniforms.faldy = { value: faldy };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 _rm; varying vec2 vRm;' + (faldy ? 'attribute vec2 uvF; varying vec2 vUvF;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm = _rm.xy;' + (faldy ? 'vUvF = uvF;' : ''));
    let f = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vRm;' + (faldy ? `
        varying vec2 vUvF; uniform sampler2D faldy;
        vec3 zFald(vec3 oko, vec3 n, vec2 g) {
          vec3 q0 = dFdx(oko), q1 = dFdy(oko); vec2 s0 = dFdx(vUvF), s1 = dFdy(vUvF);
          vec3 p1 = cross(q1, n), p0 = cross(n, q0);
          vec3 T = p1 * s0.x + p0 * s1.x, B = p1 * s0.y + p0 * s1.y;
          float d = max(dot(T, T), dot(B, B)), k = d == 0.0 ? 0.0 : inversesqrt(d);
          return normalize(T * (g.x * k) + B * (g.y * k) + n * sqrt(max(0.05, 1.0 - dot(g, g))));
        }` : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRm.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRm.y;');
    if (faldy) f = f
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 fald = texture2D(faldy, vUvF).xyz; diffuseColor.rgb *= min(1.0, fald.z * 1.25);')
      .replace('#include <normal_fragment_maps>', 'normal = zFald(-vViewPosition, normal, (fald.xy * 2.0 - 1.0) * 1.15 * faceDirection);');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'model' + (faldy ? 'F' : '');
  // odpowiednik dla słabego sprzętu (materialDlaJakosci w js/gra.js): światło liczone
  // w wierzchołkach, odbicia tylko tam, gdzie część jest metalowa
  m.userData.shaderLambert = s => {
    if (faldy) s.uniforms.faldy = { value: faldy };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 _rm; varying float vMet;' + (faldy ? 'attribute vec2 uvF; varying vec2 vUvF;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMet = _rm.y;' + (faldy ? 'vUvF = uvF;' : ''));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vMet;' + (faldy ? 'varying vec2 vUvF; uniform sampler2D faldy;' : ''))
      .replace('#include <specularmap_fragment>', 'float specularStrength = vMet; diffuseColor.rgb *= 1.0 - 0.45 * vMet;');
    if (faldy) s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= min(1.0, texture2D(faldy, vUvF).z * 1.25);');
  };
  return m;
}

/* ---------- budowniczy siatki ---------- */
const kolorLin = h => { const c = new THREE.Color(h).convertSRGBToLinear(); return [c.r, c.g, c.b]; };
const _bv = new THREE.Vector3(), _bn = new THREE.Vector3(), _bnm = new THREE.Matrix3();

class Bryla {
  // g: gęstość siatki, 1 = pełna; mniejsza zagęszcza łuki rzadziej (słabszy sprzęt)
  constructor(g) { this.g = g || 1; this.p = []; this.n = []; this.u = []; this.c = []; this.r = []; this.i = []; this.cz = []; }
  czesc(n) { this.cz.push([this.i.length, n]); }          // nazwa części: przydaje się w podglądzie modelu
  get ile() { return this.p.length / 3; }
  // mat: { k: [r,g,b], r: chropowatość, m: metal }
  w(x, y, z, nx, ny, nz, u, v, mat, k) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v);
    k = k === undefined ? 1 : k;
    this.c.push(mat.k[0] * k, mat.k[1] * k, mat.k[2] * k); this.r.push(mat.r, mat.m);
    return this.ile - 1;
  }
  ile2(n, min) { return this.g === 1 ? n : Math.max(Math.min(n, min), Math.round(n * this.g)); }
  geometria(g, M, mat) {
    const P = g.attributes.position, N = g.attributes.normal, b = this.ile;
    if (M) _bnm.getNormalMatrix(M); else _bnm.identity();
    for (let i = 0; i < P.count; i++) {
      _bv.fromBufferAttribute(P, i); if (M) _bv.applyMatrix4(M);
      _bn.fromBufferAttribute(N, i).applyMatrix3(_bnm).normalize();
      this.w(_bv.x, _bv.y, _bv.z, _bn.x, _bn.y, _bn.z, BIALY[0], BIALY[1], mat);
    }
    const I = g.index; for (let i = 0; i < I.count; i++) this.i.push(b + I.getX(i));
    return b;
  }
  // powierzchnia z siatki punktów: f(u,v) -> [x,y,z]; uv(u,v,p) -> [s,t]; mat może być funkcją (u,v)
  pow(nu, nv, f, mat, o) {
    o = o || {};
    nu = this.ile2(nu, 3); nv = this.ile2(nv, 1);
    const b = this.ile, T = [], h = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v);
      const a = f(Math.min(1, u + h), v), a2 = f(Math.max(0, u - h), v), c = f(u, Math.min(1, v + h)), c2 = f(u, Math.max(0, v - h));
      const ux = a[0] - a2[0], uy = a[1] - a2[1], uz = a[2] - a2[2], vx = c[0] - c2[0], vy = c[1] - c2[1], vz = c[2] - c2[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1, s = o.odwroc ? -1 / l : 1 / l;
      const t = o.uv ? o.uv(u, v, p) : BIALY, m = typeof mat === 'function' ? mat(u, v, p) : mat;
      this.w(p[0], p[1], p[2], nx * s, ny * s, nz * s, t[0], t[1], m, o.ao ? o.ao(u, v, p) : 1); T.push(p);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = b + j * (nu + 1) + i, c = a + 1, d = a + nu + 1, e = d + 1;
      if (o.odwroc) this.i.push(a, d, c, c, d, e); else this.i.push(a, c, d, c, e, d);
    }
    return b;
  }
  rurka(pkt, r, mat, o) {
    o = o || {};
    const seg = this.ile2(o.seg || 7, 4), dl = this.ile2(o.dl || pkt.length * 5, 4);
    if (pkt.length === 2 && !o.krzywa) {
      const a = new THREE.Vector3(...pkt[0]), b = new THREE.Vector3(...pkt[1]), d = b.clone().sub(a), L = d.length();
      const g = new THREE.CylinderGeometry(o.r2 || r, r, L, seg, 1, !o.denka);
      const M = new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
      this.geometria(g, M, mat); return;
    }
    const k = new THREE.CatmullRomCurve3(pkt.map(q => new THREE.Vector3(...q)), !!o.petla, 'catmullrom', o.napiecie === undefined ? 0.35 : o.napiecie);
    const g = new THREE.TubeGeometry(k, dl, r, seg, !!o.petla), b = this.geometria(g, null, mat);
    if (o.barwa) { const n = dl; for (let i = 0; i <= n; i++) { const m = o.barwa(i / n); for (let j = 0; j <= seg; j++) { const q = b + i * (seg + 1) + j; for (let c = 0; c < 3; c++) this.c[q * 3 + c] = m.k[c]; this.r[q * 2] = m.r; this.r[q * 2 + 1] = m.m; } } }
    if (o.denka) for (const t of [0, 1]) { const s = k.getPoint(t), d = k.getTangent(t).multiplyScalar(t ? 1 : -1); this.krazek([s.x, s.y, s.z], [d.x, d.y, d.z], r, mat, seg); }
  }
  krazek(s, n, r, mat, seg) {
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...s), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n).normalize()), new THREE.Vector3(1, 1, 1));
    this.geometria(new THREE.CircleGeometry(r, seg || 16), M, mat);
  }
  // bryła obrotowa: profil [[r, a]...] wokół osi `os` w punkcie s, ostre krawędzie
  toczone(s, os, profil, mat, seg, o) {
    if (this.g < 0.6 && Math.max(...profil.map(q => q[0])) < 0.012) return;      // śruby i nity giną na niskiej grafice
    o = o || {}; seg = this.ile2(seg || 20, 5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...os).normalize());
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...s), q, new THREE.Vector3(1, 1, 1));
    if (o.sx) M.multiply(new THREE.Matrix4().makeScale(o.sx, 1, o.sz || 1));
    _bnm.getNormalMatrix(M);
    // kierunek profilu nie ma znaczenia: bryła ma być zwrócona na zewnątrz
    let ob = 0; for (let j = 0; j < profil.length - 1; j++) { const [r0, a0] = profil[j], [r1, a1] = profil[j + 1]; ob += (r0 * r0 + r0 * r1 + r1 * r1) * (a1 - a0); }
    const zn = (ob < 0 ? -1 : 1) * (o.wnetrze ? -1 : 1);
    for (let j = 0; j < profil.length - 1; j++) {
      const [r0, a0] = profil[j], [r1, a1] = profil[j + 1], L = Math.hypot(r1 - r0, a1 - a0); if (L < 1e-6) continue;
      const nr = (a1 - a0) / L, na = -(r1 - r0) / L, b = this.ile, mt = Array.isArray(mat) ? mat[Math.min(j, mat.length - 1)] : mat;
      for (let i = 0; i <= seg; i++) { const t = i / seg * Math.PI * 2, c = Math.cos(t), z = Math.sin(t);
        for (const [r, a] of [[r0, a0], [r1, a1]]) { _bv.set(r * c, a, r * z).applyMatrix4(M); _bn.set(nr * c * zn, na * zn, nr * z * zn).applyMatrix3(_bnm).normalize();
          const uv = o.uv ? o.uv(t, r, a) : BIALY; this.w(_bv.x, _bv.y, _bv.z, _bn.x, _bn.y, _bn.z, uv[0], uv[1], mt, o.ao); } }
      for (let i = 0; i < seg; i++) { const a = b + i * 2; zn > 0 ? this.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
  }
  // wypukły obrys 2D wyciągnięty na grubość d (oś trzecia), ze ściętą krawędzią
  wycisk(obrys, d, f, M, mat, o) {
    o = o || {};
    if (this.g < 0.6) { f = 0; if (obrys.length === 16) obrys = obrys.filter((q, i) => i % 4 === 0 || i % 4 === 3); }   // naroża ścięte zamiast zaokrąglonych
    const odb = M.determinant() < 0, tr3 = (a, b, c) => odb ? this.i.push(a, c, b) : this.i.push(a, b, c);
    const n = obrys.length; let cx = 0, cy = 0; obrys.forEach(q => { cx += q[0] / n; cy += q[1] / n; });
    const skala = q => { const l = Math.hypot(q[0] - cx, q[1] - cy) || 1, k = (l - f) / l; return [cx + (q[0] - cx) * k, cy + (q[1] - cy) * k]; };
    const zew = obrys, wew = f ? obrys.map(skala) : obrys;
    const p3 = f ? [[wew, -d / 2], [zew, -d / 2 + f], [zew, d / 2 - f], [wew, d / 2]] : [[zew, -d / 2], [zew, d / 2]];
    _bnm.getNormalMatrix(M);
    const T = (q, z) => _bv.set(q[0], q[1], z).applyMatrix4(M).toArray();
    for (let j = 0; j < p3.length - 1; j++) for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n, [A, za] = p3[j], [B, zb] = p3[j + 1];
      const a = T(A[i], za), b = T(A[i2], za), c = T(B[i2], zb), e = T(B[i], zb);
      const nn = i => { const u = A[(i + 1) % n], w = A[(i + n - 1) % n]; let x = u[1] - w[1], y = -(u[0] - w[0]); const l = Math.hypot(x, y) || 1; const zz = zb - za ? 0 : 0; const dz = (j === 0 && f) ? -1 : (j === 2) ? 1 : 0; _bn.set(x / l, y / l, dz + zz).normalize().applyMatrix3(_bnm).normalize(); return _bn.toArray(); };
      const n1 = o.ostre ? nn2(A[i], A[i2]) : nn(i), n2 = o.ostre ? n1 : nn(i2);
      function nn2(q, w) { let x = w[1] - q[1], y = -(w[0] - q[0]); const l = Math.hypot(x, y) || 1, dz = (j === 0 && f) ? -1 : (j === 2) ? 1 : 0; _bn.set(x / l, y / l, dz).normalize().applyMatrix3(_bnm).normalize(); return _bn.toArray(); }
      const s = this.ile, k = o.ao || 1;
      this.w(...a, ...n1, ...BIALY, mat, k); this.w(...b, ...n2, ...BIALY, mat, k); this.w(...c, ...n2, ...BIALY, mat, k); this.w(...e, ...n1, ...BIALY, mat, k);
      tr3(s, s + 1, s + 2); tr3(s, s + 2, s + 3);
    }
    for (const z of [-1, 1]) {
      _bn.set(0, 0, z).applyMatrix3(_bnm).normalize(); const N = _bn.toArray(), s = this.ile;
      wew.forEach(q => { const t = T(q, z * d / 2); this.w(...t, ...N, ...(o.uv ? o.uv(q, z) : BIALY), mat); });
      for (let i = 1; i < n - 1; i++) z > 0 ? tr3(s, s + i, s + i + 1) : tr3(s, s + i + 1, s + i);
    }
  }
  kostka(s, ex, ey, ez, mat, f) {      // wektory pół-boków
    const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez)).setPosition(...s);
    const lx = Math.hypot(...ex), ly = Math.hypot(...ey), lz = Math.hypot(...ez);
    M.scale(_bv.set(1 / lx, 1 / ly, 1 / lz)); f = f || 0;
    this.wycisk([[-lx, -ly], [lx, -ly], [lx, ly], [-lx, ly]], lz * 2, f, M, mat, { ostre: true });
  }
  siatka(material, dy) {
    const g = new THREE.BufferGeometry(), A = (q, k) => new THREE.BufferAttribute(new Float32Array(q), k);
    g.setAttribute('position', A(this.p, 3)); g.setAttribute('normal', A(this.n, 3)); g.setAttribute('uv', A(this.u, 2)); g.setAttribute('color', A(this.c, 3));
    const rm = new Uint8Array(this.ile * 4); for (let i = 0; i < this.ile; i++) { rm[i * 4] = this.r[i * 2] * 255; rm[i * 4 + 1] = this.r[i * 2 + 1] * 255; }
    g.setAttribute('_rm', new THREE.BufferAttribute(rm, 4, true));
    g.setIndex(this.ile > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    const m = new THREE.Mesh(g, material); m.userData.czesci = this.cz; return m;
  }
  // pył z toru: osiada nisko i tam, gdzie wyrzuca go tylne koło
  zapyl(ile, dy) {
    const B = [0.20, 0.135, 0.088];
    for (let i = 0; i < this.ile; i++) {
      const x = this.p[i * 3], y = this.p[i * 3 + 1] + (dy || 0), z = this.p[i * 3 + 2];
      const sz = 0.5 + 0.25 * Math.sin(x * 61 + z * 37) + 0.25 * Math.sin(y * 83 - z * 53 + x * 29);
      const k = Math.min(0.62, Math.max(0, (0.62 - y) / 0.62) * ile * sz * sz * 2.2) * (this.czyste && i >= this.czyste[0] && i < this.czyste[1] ? .12 : 1);
      for (let c = 0; c < 3; c++) this.c[i * 3 + c] += (B[c] - this.c[i * 3 + c]) * k;
      this.r[i * 2] += (0.92 - this.r[i * 2]) * k; this.r[i * 2 + 1] *= 1 - k;
    }
  }
}
const BIALY = [0.996, 0.004];                              // biały piksel malowania: części jednobarwne
const zaokr = (w, h, r, n) => { const o = []; n = n || 3; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const a = (a0 + i / n) * Math.PI / 2; o.push([sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a)]); } return o; };
const kolo2 = (r, n) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * Math.PI * 2), r * Math.sin(i / n * Math.PI * 2)]);
// krzywa z punktów [t, wartość] — gładka, bez przeregulowania
const krz = P => t => { if (t <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (t <= P[i][0]) { const k = (t - P[i - 1][0]) / (P[i][0] - P[i - 1][0]), s = k * k * (3 - 2 * k) * 0.45 + k * 0.55; return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * s; } return P[P.length - 1][1]; };

const Motocykl = (() => {
  const OSKR = [0, 0.791, 0.5425];                         // oś skrętu
  const OS = 0.385, OS_T = [0, OS, -0.672], OS_P = [0, OS, 0.812];      // koła 23-calowe: duże i wąskie
  // punkty, których trzyma się zawodnik (kostka nad podnóżkiem, środek manetki)
  const KOTWY = { podX: 0.165, podY: 0.372, podZ: -0.250, chwX: 0.350, chwY: 1.070, chwZ: -0.115, os: 0.385, but: 0.05, palce: 0.24, wylot: [-0.17, 0.215, -0.86],
    // pozy pod nową maszynę: w ślizgu wyprostowane plecy i wyciągnięte ręce, prawa noga prosta na podnóżku
    pozy: { luk: { bx: 0.03, by: 0.985, bz: -0.20, pochyl: 0.40, bok: 0.00, skret: -0.42, lokL: 0.45, lokP: 0.10, lx: 0.43, lz: 0.36 }, wejscie: { by: 0.96, bz: -0.18, pochyl: 0.40, bok: 0.03, skret: -0.36, lokP: 0.10 }, prosta: { by: 0.90, bz: -0.22 }, kolo: { by: 0.95 }, meta: { by: 0.90 } } };

  /* ---- malowanie ---- */
  const UV = {                                             // [x, y, szer, wys] w ułamkach kanwy
    L: [0, 0, 0.78, 0.41], P: [0, 0.41, 0.78, 0.41], oslona: [0, 0.822, 0.40, 0.176], widly: [0.785, 0, 0.14, 0.19],
    blotT: [0.785, 0.20, 0.10, 0.40], blotP: [0.89, 0.20, 0.10, 0.40], gora: [0.785, 0.61, 0.21, 0.21], siodlo: [0.41, 0.822, 0.30, 0.10] };
  const PZ = [-0.62, 0.56], PY = [0.32, 0.94];             // zakres bocznej osłony w metrach
  const wPole = (k, s, t) => { const q = UV[k]; return [q[0] + Math.min(1, Math.max(0, s)) * q[2], 1 - (q[1] + Math.min(1, Math.max(0, t)) * q[3])]; };

  function maluj(o, R) {
    const c = document.createElement('canvas'); c.width = c.height = R;
    const x = c.getContext('2d'), F = Malowanie;
    x.fillStyle = o.akcent; x.fillRect(0, 0, R, R);
    const pole = (k, w, h, f) => { const q = UV[k]; x.save(); x.beginPath(); x.rect(q[0] * R, q[1] * R, q[2] * R, q[3] * R); x.clip(); x.translate(q[0] * R, q[1] * R); x.scale(q[2] * R / w, q[3] * R / h); f(x, w, h); x.restore(); };
    for (const str of ['L', 'P']) pole(str, 1180, 620, (x) => {
      // punkt (z,y) w metrach -> milimetry kanwy; lewa strona jest odbiciem prawej
      const X = z => str === 'P' ? (z - PZ[0]) * 1000 : (PZ[1] - z) * 1000, Y = y => (PY[1] - y) * 1000;
      const wiel = (kol, ...q) => { x.fillStyle = kol; x.beginPath(); q.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); x.closePath(); x.fill(); };
      x.fillStyle = o.baza; x.fillRect(0, 0, 1180, 620);
      wiel(o.akcent, [-.62, .76], [-.24, .77], [-.27, .60], [-.36, .52], [-.62, .54]);
      wiel(F.ciemniej(o.akcent, .62), [-.62, .54], [-.36, .52], [-.33, .44], [-.62, .43]);
      wiel(o.akcent, [.02, .545], [.24, .66], [.53, .87], [.56, .92], [.50, .93], [.30, .82], [.06, .66], [-.10, .60]);
      wiel(F.ciemniej(o.akcent, .5), [-.62, .43], [-.33, .44], [-.22, .36], [-.40, .32], [-.62, .32]);
      // szwy tworzywa
      x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 3;
      for (const q of [[[-.62, .54], [-.36, .52], [-.27, .60], [-.24, .77]], [[-.62, .43], [-.33, .44], [-.12, .50]]]) { x.beginPath(); q.forEach((p, i) => i ? x.lineTo(X(p[0]), Y(p[1])) : x.moveTo(X(p[0]), Y(p[1]))); x.stroke(); }
      // biało-czerwona strzała wzdłuż górnej krawędzi
      x.lineCap = 'round';
      for (const [kol, dy, g] of [['#f4f4f2', 0, 13], [o.lamowka, -.017, 11]]) { x.strokeStyle = kol; x.lineWidth = g; x.beginPath(); x.moveTo(X(-.13), Y(.672 + dy)); x.quadraticCurveTo(X(.08), Y(.668 + dy), X(.22), Y(.715 + dy)); x.stroke(); }
      const nap = (t, z, y, w, st) => F.nalepka(x, t, X(z), Y(y), w, st);
      const kat = str === 'P' ? -1 : 1;
      F.plytka(x, X(-.44), Y(.685), 215, 92, o); F.tekst(x, String(o.numer), X(-.44), Y(.683), 86, '#101216', 800);
      nap('SZPRYCHA', -.455, .575, 200, { kol: '#fff', obr: '#0b0d12' });
      nap('OLEJ KRZEMIEŃ', -.475, .485, 210, { kol: o.lamowka, obr: '#fff' });
      nap('ŻWIR', -.47, .385, 130, { kol: '#fff' });
      nap('METANOL 500', .03, .738, 215, { kol: '#fff', znak: o.lamowka, kat: kat * .16 });
      nap('ZĄBEK', -.13, .555, 125, { kol: '#fff', znak: o.lamowka });
      nap('CZWARTY BIEG', .335, .855, 150, { kol: F.kontrast(o.baza), kat: kat * .5 });
      nap('MROZY', .30, .765, 120, { kol: F.kontrast(o.akcent), kat: kat * .60 });
      nap('SZPRYCHA', -.15, .610, 150, { kol: '#c9d2dc' });
      F.brud(x, 1180, 620, 260, .75, o.ziarno + (str === 'L' ? 3 : 9));
    });
    pole('oslona', 560, 260, (x) => {
      const g = x.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, F.jasniej(o.akcent, .12)); g.addColorStop(1, F.ciemniej(o.akcent, .72)); x.fillStyle = g; x.fillRect(0, 0, 560, 260);
      const k = F.kontrast(o.akcent);
      x.fillStyle = k; F.kolowy(x, 280, 46, 27); F.tekst(x, 'ŻWIR', 280, 116, 82, k, 800); F.tekst(x, 'OPONY ŻUŻLOWE', 280, 170, 24, k, 700);
      x.fillStyle = 'rgba(255,255,255,.10)'; x.beginPath(); x.moveTo(0, 40); x.lineTo(150, 60); x.lineTo(110, 150); x.lineTo(0, 110); x.fill(); x.beginPath(); x.moveTo(560, 40); x.lineTo(410, 60); x.lineTo(450, 150); x.lineTo(560, 110); x.fill();
      F.brud(x, 560, 260, 60, .5, o.ziarno + 21);
    });
    pole('widly', 200, 280, (x) => { x.fillStyle = F.ciemniej(o.akcent, .45); x.fillRect(0, 0, 200, 280); F.nalepka(x, 'SZPRYCHA', 100, 98, 104, { kol: '#fff' }); F.brud(x, 200, 280, 60, .8, o.ziarno + 5); });
    for (const k of ['blotT', 'blotP']) pole(k, 140, 560, (x) => { x.fillStyle = o.akcent; x.fillRect(0, 0, 140, 560); x.fillStyle = '#f4f4f2'; x.fillRect(16, 0, 5, 560); x.fillRect(119, 0, 5, 560); F.brud(x, 140, 560, 160, .9, o.ziarno + 13); });
    pole('gora', 300, 300, (x) => { x.fillStyle = o.baza; x.fillRect(0, 0, 300, 300); x.fillStyle = o.akcent; x.fillRect(120, 0, 60, 300); F.brud(x, 300, 300, 40, .4, o.ziarno + 17); });
    pole('siodlo', 300, 100, (x) => { x.fillStyle = o.akcent; x.fillRect(0, 0, 300, 100); F.nalepka(x, 'ZĄBEK', 90, 55, 110, { kol: F.kontrast(o.akcent) }); F.brud(x, 300, 100, 40, .6, o.ziarno + 19); });
    x.fillStyle = '#fff'; x.fillRect(R * 0.985, R * 0.985, R, R);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    return t;
  }

  /* ---- koło ---- */
  function kolo(B, tyl, mt) {
    const R = OS - 0.002, szer = tyl ? 0.045 : 0.036, r0 = 0.306, os = [1, 0, 0];
    // opona: przekrój beczułkowaty
    const N = tyl ? 40 : 40, K = 10;
    B.pow(N, K, (u, v) => { const t = u * Math.PI * 2, a = (v - 0.5) * Math.PI * 1.32, x = szer * Math.sin(a) * 1.02, r = r0 + 0.010 + (R - 0.018 - r0) * Math.pow(Math.max(0, Math.cos(a * 0.74)), 0.62); return [x, r * Math.cos(t), r * Math.sin(t)]; },
      (u, v) => Math.abs(v - 0.5) < 0.28 ? mt.gumaP : mt.guma, { odwroc: false, ao: (u, v) => Math.abs(v - 0.5) < 0.28 ? 0.62 : 1 });
    // klocki bieżnika: środek na przemian parami i pojedynczo, barki skośnie
    const n = B.ile2(tyl ? 40 : 46, 20) & ~1, kl = (t, x, w, d, h, skos) => {
      const c = Math.cos(t), s = Math.sin(t), nach = x / szer * 0.55, r = R - 0.015 - Math.abs(x) * Math.abs(nach) * 0.62;
      const cn = Math.cos(nach), sn = Math.sin(nach), rad = [sn, cn * c, cn * s], bok = [cn, -sn * c, -sn * s], obw = [0, -s, c];
      const so = Math.sin(skos), co = Math.cos(skos), e1 = bok.map((v, i) => v * co + obw[i] * so), e2 = obw.map((v, i) => v * co - bok[i] * so);
      const sr = [x + rad[0] * h / 2, r * c + rad[1] * h / 2, r * s + rad[2] * h / 2], b = B.ile;
      for (const [q, k] of [[1, 1], [0, .6]]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const f = q ? 0.84 : 1.05, pp = [0, 1, 2].map(m => sr[m] + rad[m] * (q ? h / 2 : -h / 2) + e1[m] * i * w / 2 * f + e2[m] * j * d / 2 * f);
        const nn = [0, 1, 2].map(m => rad[m] * (q ? 1.2 : .2) + (e1[m] * i + e2[m] * j) * .7), l = Math.hypot(...nn);
        B.w(...pp, nn[0] / l, nn[1] / l, nn[2] / l, ...BIALY, q ? mt.gumaK : mt.gumaP, k); }
      const sg = (e1[1] * e2[2] - e1[2] * e2[1]) * rad[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * rad[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * rad[2] > 0;
      const tr = [0, 1, 2, 0, 2, 3, 4, 5, 1, 4, 1, 0, 5, 6, 2, 5, 2, 1, 6, 7, 3, 6, 3, 2, 7, 4, 0, 7, 0, 3];
      for (let i = 0; i < tr.length; i += 3) sg ? B.i.push(b + tr[i], b + tr[i + 1], b + tr[i + 2]) : B.i.push(b + tr[i], b + tr[i + 2], b + tr[i + 1]);
    };
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2, d = 0.028 * Math.min(1.5, (tyl ? 40 : 46) / n), q = Math.PI / n;
      if (i % 2) { kl(t, 0.0115, 0.017, d, 0.013, 0.12); kl(t, -0.0115, 0.017, d, 0.013, -0.12); } else kl(t, 0, 0.026, d * 0.85, 0.013, 0);
      for (const s of [-1, 1]) kl(t + q * (i % 2 ? 0 : 0.35), s * szer * 0.80, 0.015, d * 0.80, 0.011, s * 0.3);
    }
    // obręcz
    const o = tyl ? 0.027 : 0.022;
    B.toczone([0, 0, 0], os, [[r0 + 0.004, -o - .004], [r0 + 0.014, -o - .003], [r0 + .014, -o + .001], [r0 - 0.006, -o + .004], [r0 - 0.013, -0.008], [r0 - 0.013, 0.008], [r0 - 0.006, o - .004], [r0 + .014, o - .001], [r0 + 0.014, o + .003], [r0 + 0.004, o + .004]], mt.obrecz, 40, { wnetrze: true });
    // piasta
    const p = tyl ? 0.034 : 0.022, ps = tyl ? 0.058 : 0.046;
    B.toczone([0, 0, 0], os, [[0.004, ps + .012], [.013, ps + .012], [.013, ps], [p + .008, ps], [p + .008, ps - .006], [p * .72, ps - .016], [p * .72, -ps + .016], [p + .008, -ps + .006], [p + .008, -ps], [.013, -ps], [.013, -ps - .012], [.004, -ps - .012]], mt.alu, 18);
    // szprychy zaplecione na krzyż
    const ns = 36;
    for (let i = 0; i < ns; i++) {
      const bok = i % 2 ? 1 : -1, a = i / ns * Math.PI * 2, sk = (i % 4 < 2 ? 1 : -1) * 0.62;
      const r1 = p + .004, a1 = a + sk;
      B.rurka([[bok * (ps - .004), r1 * Math.cos(a1), r1 * Math.sin(a1)], [bok * .004, (r0 - .012) * Math.cos(a), (r0 - .012) * Math.sin(a)]], 0.0016, mt.szprycha, { seg: 3 });
    }
    if (tyl) {
      // zębatka łańcucha po lewej, z otworami odciążającymi zaznaczonymi ramionami
      const X = 0.078, z = 0.108;
      B.toczone([X, 0, 0], os, [[z - .020, .003], [z, .003], [z, -.003], [z - .020, -.003], [z - .020, .003]].reverse(), mt.ciemnaStal, 40);
      for (let i = 0; i < 44; i++) { const a = i / 44 * 6.2832; B.kostka([X, (z + .003) * Math.cos(a), (z + .003) * Math.sin(a)], [.0022, 0, 0], [0, -.0035 * Math.sin(a), .0035 * Math.cos(a)], [0, .005 * Math.cos(a), .005 * Math.sin(a)], mt.ciemnaStal); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; B.rurka([[X, .034 * Math.cos(a), .034 * Math.sin(a)], [X, (z - .018) * Math.cos(a), (z - .018) * Math.sin(a)]], .0065, mt.ciemnaStal, { seg: 5 }); }
      B.toczone([X, 0, 0], os, [[0, -.008], [.040, -.008], [.040, .006], [0, .006]].reverse(), mt.alu, 18);
    }
  }

  function zbuduj(o) {
    const R = o.R || 2048;
    const material = materialModelu({ map: maluj(o, R), kolory: true, odbicia: o.odbicia || 1 });
    const k = kolorLin, mt = {
      chrom: { k: k('#e6eaee'), r: .16, m: 1 }, stal: { k: k('#b9bec4'), r: .34, m: 1 }, ciemnaStal: { k: k('#6b7076'), r: .42, m: 1 },
      alu: { k: k('#a4a7a9'), r: .40, m: .95 }, odlew: { k: k('#8a867d'), r: .50, m: .86 }, odlewC: { k: k('#4f4b45'), r: .62, m: .70 }, zebro: { k: k('#959086'), r: .42, m: .90 },
      czarny: { k: k('#17191c'), r: .50, m: .1 }, guma: { k: k('#161617'), r: .74, m: 0 }, gumaP: { k: k('#31271f'), r: .95, m: 0 }, gumaK: { k: k('#453728'), r: .93, m: 0 },
      obrecz: { k: k('#9ea3a8'), r: .32, m: .95 }, szprycha: { k: k('#cfd3d6'), r: .28, m: 1 }, lak: { k: k(o.akcent), r: .22, m: .1 }, lamowka: { k: k('#f2f2f0'), r: .30, m: 0 },
      tworz: { k: [1, 1, 1], r: .30, m: 0 }, matowy: { k: [1, 1, 1], r: .55, m: 0 }, tlumik: { k: k('#15171b'), r: .34, m: 0 }, zloto: { k: k('#b58a3c'), r: .32, m: .95 }, plastik: { k: k('#22252a'), r: .42, m: 0 }, czerw: { k: k('#b3231d'), r: .4, m: .1 }, ciemny: { k: k('#101319'), r: .55, m: 0 }
    };
    const g = o.gestosc, mot = new Bryla(g), prz = new Bryla(g), kt = new Bryla(g), kp = new Bryla(g);
    const F = (p) => [p[0] - OSKR[0], p[1] - OSKR[1], p[2] - OSKR[2]];

    kt.czesc('tylne koło');
    kp.czesc('przednie koło');
    kolo(kt, true, mt); kolo(kp, false, mt);

    /* ================= SILNIK ================= */
    const C = [0, 0.302, -0.075], D = [0, 0.469, 0.883], U = [0, 0.883, -0.469];      // środek karteru, oś cylindra, kierunek „w górę” cylindra
    const S = (x, u, d) => [C[0] + x, C[1] + U[1] * u + D[1] * d, C[2] + U[2] * u + D[2] * d];
    const lustro = (x, u, d) => new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...U), new THREE.Vector3(...D)).setPosition(...S(x, u, d));
    mot.czesc('silnik');
    mot.toczone(C, [1, 0, 0], [[0, .062], [.098, .062], [.108, .052], [.108, .006], [.113, .006], [.113, -.006], [.108, -.006], [.108, -.052], [.098, -.062], [0, -.062]], mt.odlew, 32);
    // prawa pokrywa: rozrząd i zapłon
    mot.toczone([C[0] - .060, C[1], C[2]], [-1, 0, 0], [[.092, 0], [.092, .016], [.086, .022], [.046, .024], [.044, .034], [.040, .037], [.016, .037], [.014, .032], [0, .032]].reverse(), mt.odlew, 32);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .2; mot.toczone([C[0] - .080, C[1] + .078 * Math.cos(a), C[2] + .078 * Math.sin(a)], [-1, 0, 0], [[.0075, 0], [.0075, .006], [0, .006]].reverse(), mt.stal, 6); }
    // miska i łączenie z cylindrem
    mot.wycisk(zaokr(.140, .164, .030), .090, .008, lustro(0, 0, .098), mt.odlew);
    mot.wycisk(zaokr(.158, .180, .034), .012, .003, lustro(0, 0, .140), mt.odlewC);
    mot.wycisk(zaokr(.112, .11, .03), .15, .010, new THREE.Matrix4().makeTranslation(0, .222, -.035), mt.odlewC);
    // żebra: dziewięć na cylindrze, cztery większe na głowicy
    for (let i = 0; i < 9; i++) mot.wycisk(zaokr(.182, .184, .020), .0062, .0016, lustro(0, 0, .156 + i * .0142), mt.zebro);
    mot.wycisk(zaokr(.140, .142, .03), .16, 0, lustro(0, 0, .225), mt.odlewC, { ao: .35 });
    for (let i = 0; i < 4; i++) mot.wycisk(zaokr(.192, .194, .018), .0074, .0018, lustro(0, 0, .290 + i * .0155), mt.zebro);
    mot.wycisk(zaokr(.152, .154, .025), .066, 0, lustro(0, 0, .312), mt.odlewC, { ao: .35 });
    // gładkie pole na żebrach i kanał łańcuszka rozrządu po prawej
    mot.wycisk(zaokr(.030, .080, .010), .150, .005, lustro(-.088, .020, .200), mt.odlew);
    // pokrywa zaworów: duży, kanciasty odlew
    mot.wycisk(zaokr(.178, .176, .022), .052, .008, lustro(0, 0, .374), mt.odlew);
    mot.wycisk(zaokr(.146, .140, .024), .030, .012, lustro(0, .004, .410), mt.odlew);
    for (const [x, u] of [[-.074, .072], [.074, .072], [-.074, -.072], [.074, -.072], [0, .076]]) mot.toczone(S(x, u, .398), D, [[.0090, 0], [.0090, .010], [0, .010]], mt.stal, 6);
    // gaźnik i króciec, świeca z przewodem
    mot.rurka([S(.0, .080, .31), S(0, .115, .285), S(0, .125, .25)], .021, mt.czarny, { seg: 10, dl: 8 });
    mot.rurka([S(.096, .02, .32), S(.118, .03, .325)], .009, mt.lamowka, { seg: 7, denka: true });
    mot.rurka([S(.116, .03, .325), S(.135, .07, .30), S(.09, .13, .23)], .0042, mt.czerw, { seg: 5 });
    // blachy mocujące: silnik wisi wprost na ramie, bez rur pod spodem
    const boczna = (x, y, z) => new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(x, y, z);
    for (const s of [-1, 1]) {
      mot.wycisk([[-.02, -.075], [.13, -.085], [.205, -.02], [.18, .055], [.06, .100], [-.03, .070]], .008, .002, boczna(s * .072, .330, -.13), mt.alu);
      mot.wycisk([[-.045, -.045], [.030, -.050], [.045, .035], [-.025, .050]], .008, .002, boczna(s * .066, .555, .235), mt.alu);          // przy głowicy
      for (const [y, z] of [[.30, -.17], [.27, -.29], [.385, -.20], [.40, -.29]]) mot.toczone([s * .076, y, z], [s, 0, 0], [[0, .009], [.0095, .009], [.0095, 0]], mt.stal, 6);
    }

    /* ================= WYDECH (prawa strona) ================= */
    mot.czesc('wydech');
    const br = k('#8a6a45'), br2 = k('#5d4a3a'), br3 = k('#4c5668');
    const barwaW = t => { const a = t < .16 ? br3 : t < .4 ? br2 : br, b = t < .16 ? br2 : br, q = t < .16 ? t / .16 : t < .4 ? (t - .16) / .24 : 1; return { k: a.map((v, i) => v + (b[i] - v) * q), r: .34, m: .95 }; };
    mot.rurka([S(-.046, -.070, .325), S(-.052, -.112, .345), [-.078, .322, .335], [-.112, .222, .300], [-.142, .172, .170], [-.160, .164, -.02], [-.170, .172, -.22], [-.176, .196, -.40]], .0260, mt.stal, { seg: 14, dl: 48, barwa: barwaW, napiecie: .5 });
    for (const [p, q] of [[[-.0785, .320, .3345], [-.034, -.10, -.03]], [[-.1425, .1715, .165], [-.018, -.010, -.17]], [[-.162, .1645, -.06], [-.01, .002, -.19]], [[-.1715, .1755, -.26], [-.006, .02, -.18]]])
      mot.toczone(p, q, [[.0268, -.008], [.0292, -.006], [.0292, .006], [.0268, .008]], { k: br, r: .3, m: .95 }, 14);
    // kołnierz wydechu: stos pierścieni przy głowicy
    for (let i = 0; i < 4; i++) mot.toczone(S(-.047, -.082 - i * .011, .328 + i * .003), [-.05, -U[1], -U[2]], [[.026, -.004], [.0385 - i * .002, -.003], [.0385 - i * .002, .003], [.026, .004]], i % 2 ? mt.odlewC : mt.zebro, 16);

    mot.czesc('tłumik');
    const t0 = mot.ile; const tl = [-.180, .212, -.605], td = [-.01, .05, -1];
    mot.toczone(tl, td, [[.026, -.225], [.034, -.20], [.060, -.168], [.0645, -.160], [.0645, .170], [.060, .182], [.040, .205], [.027, .210], [.027, .232], [.021, .232], [.021, .20], [0, .20]].reverse(), [mt.stal, mt.tlumik, mt.tlumik, mt.tlumik, mt.tlumik, mt.tlumik, mt.tlumik, mt.tlumik, mt.tlumik, mt.tlumik, mt.tlumik], 22, { sx: .92, sz: 1.12 });
    for (const d of [-.13, .13]) mot.toczone([tl[0] - .01 * d, tl[1] + .05 * d, tl[2] - d], td, [[.0655, -.007], [.0675, -.005], [.0675, .005], [.0655, .007]].reverse(), mt.stal, 22, { sx: .92, sz: 1.12 });
    mot.rurka([[-.150, .272, -.52], [-.105, .375, -.61]], .006, mt.ciemnaStal, { seg: 6 });

    /* ================= NAPĘD (lewa strona) ================= */
    mot.czyste = [t0, mot.ile];                            // gorący tłumik jest czarny, pył prawie się go nie trzyma
    mot.czesc('sprzęgło i łańcuch');
    const Sp = [0, .350, -.288];
    mot.toczone(Sp, [1, 0, 0], [[0, .080], [.050, .080], [.052, -.060], [0, -.060]], mt.odlewC, 20);
    // kosz sprzęgła
    mot.toczone([.092, Sp[1], Sp[2]], [1, 0, 0], [[0, .034], [.030, .034], [.034, .028], [.064, .028], [.070, .022], [.070, -.012], [.050, -.014], [0, -.014]], mt.alu, 28);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; mot.toczone([.120, Sp[1] + .046 * Math.cos(a), Sp[2] + .046 * Math.sin(a)], [1, 0, 0], [[0, .011], [.009, .011], [.009, 0]], mt.chrom, 8); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; mot.kostka([.097, Sp[1] + .070 * Math.cos(a), Sp[2] + .070 * Math.sin(a)], [.012, 0, 0], [0, -.0035 * Math.sin(a), .0035 * Math.cos(a)], [0, .003 * Math.cos(a), .003 * Math.sin(a)], mt.ciemnaStal); }
    mot.toczone([.090, C[1], C[2]], [1, 0, 0], [[0, .016], [.018, .016], [.034, .010], [.034, -.006], [0, -.006]], mt.ciemnaStal, 20);
    const lancuch = (a, ra, b, rb, X, pod, sz) => {          // dwie proste między zębatkami
      for (const s of [-1, 1]) { const A = [a[0] + s * ra, a[1]], E = [b[0] + s * rb, b[1]], L = Math.hypot(E[0] - A[0], E[1] - A[1]), n = Math.round(L / pod), dy = (E[0] - A[0]) / L, dz = (E[1] - A[1]) / L;
        for (let i = 0; i < n; i++) { const t = (i + .5) / n, w = i % 2 ? sz : sz * .62; mot.kostka([X, A[0] + (E[0] - A[0]) * t, A[1] + (E[1] - A[1]) * t], [w, 0, 0], [0, -dz * .0052, dy * .0052], [0, dy * pod * .62, dz * pod * .62], i % 2 ? mt.ciemnaStal : mt.stal); } } };
    lancuch([C[1], C[2]], .034, [Sp[1], Sp[2]], .072, .092, .0135, .006);
    lancuch([Sp[1], Sp[2]], .030, [OS_T[1], OS_T[2]], .110, .078, .0150, .006);
    // osłona łańcucha pierwotnego: wąska blacha
    mot.rurka([[.104, .390, C[2] + .02], [.112, .424, -.18], [.112, .440, -.29], [.110, .405, -.375]], .009, mt.alu, { seg: 6 });

    /* ================= RAMA ================= */
    mot.czesc('rama');
    const rura = (r, m, ...q) => mot.rurka(q, r, m, { seg: 7, napiecie: .3 });
    mot.toczone([0, .815, .5285], [0, .87, -.5], [[0, .075], [.027, .075], [.030, .065], [.030, -.065], [.027, -.075], [0, -.075]], mt.lak, 14);
    // Rama: od główki dwie rury schodzą skosem NAD silnikiem do blach przy skrzyni, stamtąd wahacz do osi.
    // Pod silnikiem nic nie biegnie — najniżej jest karter i wydech.
    rura(.0190, mt.lak, [0, .790, .520], [0, .735, .440], [0, .650, .330]);
    for (const s of [-1, 1]) {
      rura(.0140, mt.lak, [s * .016, .800, .515], [s * .044, .690, .350], [s * .066, .575, .190], [s * .076, .480, .030], [s * .078, .420, -.120], [s * .078, .345, -.250], [s * .078, .306, -.305]);
      mot.toczone([s * .078, .306, -.303], [s, 0, 0], [[0, .017], [.013, .017], [.019, .012], [.019, -.012], [.013, -.017], [0, -.017]].reverse(), mt.alu, 14);      // sworzeń wahacza zamyka obie rury
      rura(.0130, mt.chrom, [s * .078, .306, -.300], [s * .084, .315, -.420], [s * .096, .378, -.640]);
      rura(.0115, mt.chrom, [s * .058, .705, -.300], [s * .064, .560, -.500], [s * .066, .470, -.612], [s * .097, .400, -.668]);
      // hak osi i nakrętka
      mot.wycisk([[-.045, -.022], [.030, -.024], [.045, 0], [.030, .024], [-.045, .022]], .010, .002, new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(s * .096, OS, -.672), mt.alu);
      mot.toczone([s * .101, OS, -.672], [s, 0, 0], [[0, .018], [.008, .018], [.008, .012], [.015, .012], [.015, 0]], mt.chrom, 6);
      // podnóżek: rurka z ząbkami, łapa mocująca
      mot.rurka([[s * .074, .262, -.225], [s * .125, .212, KOTWY.podZ + .012]], .010, mt.ciemnaStal, { seg: 7 });
      mot.kostka([s * .168, .208, KOTWY.podZ + .012], [.046, 0, 0], [0, .007, 0], [0, 0, .017], mt.stal, .002);
      for (let i = 0; i < 5; i++) mot.kostka([s * (.130 + i * .019), .217, KOTWY.podZ + .012], [.0022, 0, 0], [0, .004, 0], [0, 0, .016], mt.stal);
    }
    mot.czesc('pałąk i fartuch przeciwbłotny');
    // Fartuch: pozioma listwa nisko za tylnym kołem, na dwóch rurkach od osi.
    for (const s of [-1, 1]) mot.rurka([[s * .104, .372, -.700], [s * .118, .300, -.840], [s * .122, .215, -.965], [s * .118, .184, -1.022]], .0070, mt.czarny, { seg: 7, dl: 16 });
    mot.rurka([[-.140, .182, -1.026], [.140, .182, -1.026]], .0070, mt.czarny, { seg: 7, denka: true });
    const list = d => (u, v) => { const x = (u - .5) * .29; return [x, .186 + d - .016 * v - .010 * v * v, -1.010 - v * .066 - x * x * .25]; };
    mot.pow(8, 4, list(0), mt.plastik, { odwroc: false }); mot.pow(8, 4, list(-.004), mt.plastik, { odwroc: true });

    /* ================= OSŁONY BOCZNE ================= */
    mot.czesc('osłona boczna');
    const gor = krz([[-.60, .772], [-.30, .768], [-.02, .778], [.22, .832], [.40, .895], [.53, .930]]);
    const dol = krz([[-.60, .430], [-.55, .378], [-.40, .335], [-.30, .345], [-.20, .405], [-.10, .440], [.02, .472], [.12, .516], [.22, .578], [.36, .690], [.53, .850]]);
    const pol = krz([[-.60, .098], [-.30, .104], [-.05, .100], [.20, .080], [.42, .054], [.53, .040]]);
    const bok = (s, wsp) => (u, v) => { const z = -.60 + u * 1.13, g = gor(z), d = dol(z), y = g + (d - g) * v, q = 1 - Math.pow(Math.abs(v * 2 - 1), 3);
      const zal = .012 * Math.sin(Math.min(1, Math.max(0, (v - .22) / .5)) * Math.PI) * Math.min(1, Math.max(0, (.25 - z) * 4));
      return [s * (pol(z) - .014 + .016 * q - zal * .7 + (wsp || 0)), y, z]; };
    for (const s of [-1, 1]) {
      const uvB = (u, v, p) => wPole(s > 0 ? 'L' : 'P', s > 0 ? (PZ[1] - p[2]) / 1.18 : (p[2] - PZ[0]) / 1.18, (PY[1] - p[1]) / .62);
      mot.pow(34, 8, bok(s), mt.tworz, { odwroc: s < 0, uv: uvB });
      mot.pow(17, 2, bok(s, -.004), mt.plastik, { odwroc: s > 0 });
      // biała lamówka na krawędzi: rurka ramy, na której wisi osłona
      const kraw = []; const f = bok(s, .001);
      for (let i = 0; i <= 14; i++) kraw.push(f(i / 14, 1)); for (let i = 14; i >= 0; i--) kraw.push(f(i / 14, 0));
      mot.rurka(kraw, .0052, mt.lamowka, { seg: 5, dl: 72, petla: true, napiecie: .15 });
      for (const [u, v] of [[.06, .08], [.06, .9], [.33, .1], [.62, .12], [.62, .86], [.93, .5]]) { const p = f(u, v); mot.toczone([p[0] + s * .001, p[1], p[2]], [s, 0, 0], [[0, .003], [.006, .003], [.008, 0]], mt.stal, 8); }
    }
    mot.czesc('zbiornik');
    // ciemne wypełnienie pod przednią częścią osłon: między ramą a głowicą nie ma prześwitu
    for (const s of [-1, 1]) mot.pow(10, 5, (u, v) => { const z = .16 + u * .30, g = dol(z) + .012, d = g - (.075 * Math.sin(Math.min(1, u * 1.5 + .12) * Math.PI * .5) * (1 - .55 * u * u)); return [s * (pol(z) - .016 - .012 * v), g + (d - g) * v, z]; }, mt.ciemny, { odwroc: s < 0 });
    mot.pow(6, 10, (u, v) => { const z = .16 + v * .30, g = dol(z) + .012, d = g - (.075 * Math.sin(Math.min(1, v * 1.5 + .12) * Math.PI * .5) * (1 - .55 * v * v)); return [(u - .5) * 2 * (pol(z) - .028), d, z]; }, mt.ciemny, { odwroc: false });
    // wierzch między osłonami: zbiornik zwężający się ku główce
    mot.pow(12, 24, (u, v) => { const z = -.10 + v * .62, w = pol(z) - .012, a = (u - .5) * Math.PI; return [w * Math.sin(a), gor(z) - .004 + (.030 * (1 - v) + .012) * Math.cos(a), z]; }, mt.tworz, { odwroc: false, uv: (u, v) => wPole('gora', u, v) });
    mot.toczone([0, .845, .155], [0, 1, -.25], [[0, .020], [.020, .020], [.026, .014], [.026, 0]], mt.chrom, 14);

    /* ================= SIODŁO I BŁOTNIK ================= */
    mot.czesc('siodło');
    const sGor = krz([[-.36, .845], [-.32, .862], [-.26, .842], [-.14, .822], [.0, .826], [.09, .842]]), sSz = krz([[-.36, .078], [-.2, .092], [-.05, .080], [.09, .050]]);
    mot.pow(14, 16, (u, v) => { const z = -.36 + v * .45, a = (u - .5) * Math.PI, w = sSz(z), g = sGor(z), d = gor(z) - .012; const c = Math.pow(Math.max(0, Math.cos(a)), .55), q = Math.sign(a) * Math.pow(Math.abs(Math.sin(a)), .6); return [w * q, d + (g - d) * c, z]; },
      (u) => Math.abs(u - .5) < .27 ? mt.czarny : mt.tworz, { uv: (u, v) => Math.abs(u - .5) < .27 ? BIALY : wPole('siodlo', v, Math.abs(u - .5) * 2) });
    mot.pow(12, 3, (u, v) => { const a = (u - .5) * Math.PI, w = sSz(-.36), g = sGor(-.36), d = gor(-.36) - .012; const c = Math.pow(Math.max(0, Math.cos(a)), .55) * v, q = Math.sign(a) * Math.pow(Math.abs(Math.sin(a)), .6); return [w * q * (.4 + .6 * v), d + (g - d) * c, -.36 - .006 * (1 - v)]; }, mt.czarny, {});
    mot.czesc('tylny błotnik');
    const blot = (d) => (u, v) => { const kon = v > .72 ? Math.sqrt(Math.max(.0004, 1 - Math.pow((v - .72) / .28, 2))) : 1, w = (.080 - .014 * v) * kon, a = (u - .5) * Math.PI * .92, z = -.33 - v * .63;
      return [w * Math.sin(a), .812 - .020 * v - .070 * Math.pow(v, 2.4) - .046 * kon * (1 - Math.cos(a)) + d, z]; };
    mot.pow(14, 20, blot(0), mt.tworz, { uv: (u, v) => wPole('blotT', u, v) }); mot.pow(10, 20, blot(-.004), mt.plastik, { odwroc: true });
    mot.rurka([[-.080, .775, -.36], [-.084, .838, -.45], [-.044, .850, -.490], [.044, .850, -.490], [.084, .838, -.45], [.080, .775, -.36]], .0075, mt.czarny, { seg: 7, dl: 24 });
    for (const s of [-1, 1]) mot.rurka([[s * .066, .768, -.60], [s * .092, .62, -.645], [s * .098, .40, -.668]], .006, mt.chrom, { seg: 6 });

    /* ================= PRZÓD (układ osi skrętu) ================= */
    prz.czesc('widelec');
    const gor2 = [.985, .430], kier = [-.866, .5];                  // goleń: punkt górny (y,z), kierunek w dół
    const G = (x, t) => F([x, gor2[0] + kier[0] * t, gor2[1] + kier[1] * t]);
    for (const s of [-1, 1]) {
      const X = s * .084;
      prz.rurka([G(X, 0), G(X, .36)], .0165, mt.lak, { seg: 12, denka: true });
      prz.rurka([G(X, .55), G(X, .635)], .0165, mt.chrom, { seg: 12 });
      // długie czarne osłony teleskopów z pierścieniami, jak na wzorze
      for (const [a, b, r] of [[.330, .352, .0245], [.352, .430, .0215], [.430, .444, .0238], [.444, .520, .0215], [.520, .534, .0238], [.534, .566, .0205]]) prz.toczone(G(X, (a + b) / 2), [0, ...kier], [[r - .003, -(b - a) / 2], [r, -(b - a) / 2 + .003], [r, (b - a) / 2 - .003], [r - .003, (b - a) / 2]], mt.guma, 16);
      // wahacz przedniej osi z łącznikiem
      const w = G(X, .63), osP = F(OS_P);
      prz.toczone(w, [1, 0, 0], [[0, .016], [.015, .016], [.018, .011], [.018, -.011], [.015, -.016], [0, -.016]], mt.stal, 12);
      prz.rurka([w, [X * .86, osP[1], osP[2]]], .010, mt.stal, { seg: 7 });
      prz.toczone([X * .86, osP[1], osP[2]], [1, 0, 0], [[0, .014], [.012, .014], [.017, .010], [.017, -.010], [.012, -.014], [0, -.014]], mt.alu, 10);
      prz.rurka([[X * 1.12, osP[1] + .01, osP[2] - .012], G(X * 1.22, .50)], .0055, mt.stal, { seg: 6 });
    }
    for (const t of [.075, .270]) prz.wycisk(zaokr(.206, .052, .022), .018, .003, new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, .5, .866), new THREE.Vector3(0, kier[0], kier[1]).negate()).setPosition(...G(0, t)), mt.alu);
    prz.czesc('przedni błotnik');
    // przedni błotnik obejmuje oponę od góry do tyłu
    const blP = d => (u, v) => { const a = 1.22 + v * 1.72, x = .046 * Math.sin((u - .5) * Math.PI * .95), r = OS + .030 + d - .030 * (1 - Math.cos((u - .5) * Math.PI * .95)); return F([x, OS_P[1] + r * Math.sin(a), OS_P[2] + r * Math.cos(a)]); };
    prz.pow(10, 20, blP(0), mt.tworz, { uv: (u, v) => wPole('blotP', u, v) }); prz.pow(8, 12, blP(-.004), mt.plastik, { odwroc: true });
    for (const s of [-1, 1]) prz.rurka([F([s * .044, OS_P[1] + (OS + .008) * Math.sin(1.9), OS_P[2] + (OS + .008) * Math.cos(1.9)]), G(s * .084, .40)], .004, mt.ciemnaStal, { seg: 5 });

    prz.czesc('kierownica i manetki');
    // kierownica: szeroka, z manetkami cofniętymi i lekko opuszczonymi
    const chw = s => [s * KOTWY.chwX, KOTWY.chwY - OSKR[1], KOTWY.chwZ];
    const kon = s => { const c = chw(s); return [[c[0] - s * .062, c[1] + .004, c[2] + .012], [c[0] + s * .066, c[1] - .004, c[2] - .014]]; };
    const kL = kon(1), kP = kon(-1);
    prz.rurka([kP[1], kP[0], [-.225, .296, -.092], [-.135, .256, -.090], [-.06, .232, -.105], [.06, .232, -.105], [.135, .256, -.090], [.225, .296, -.092], kL[0], kL[1]], .0112, mt.chrom, { seg: 9, dl: 50, napiecie: .5 });
    
    for (const s of [-1, 1]) {
      const [a, b] = kon(s), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d);
      prz.toczone([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], d, [[0, L / 2 + .006], [.016, L / 2 + .006], [.019, L / 2 + .002], [.0165, L / 2 - .004], [.0165, -L / 2 + .008], [.024, -L / 2 + .006], [.024, -L / 2], [.0115, -L / 2]], mt.guma, 12);
      const m = a.map((v, i) => v - d[i] / L * .030);
      prz.toczone(m, d, [[.012, .013], [.021, .011], [.021, -.011], [.012, -.013]], s > 0 ? mt.alu : mt.czarny, 12);
      // lewa: klamka sprzęgła; prawa: rolgaz z przewodem
      if (s > 0) prz.rurka([[m[0], m[1] - .004, m[2] + .020], [m[0] + .030, m[1] - .004, m[2] + .050], [m[0] + .095, m[1] - .008, m[2] + .046], [m[0] + .150, m[1] - .012, m[2] + .034]], .0052, mt.alu, { seg: 6, dl: 16, denka: true });
      prz.rurka([[m[0], m[1] - .012, m[2] + .018], [s * .21, .235, -.085], [s * .11, .15, -.075], [s * .045, .03, -.05], [s * .035, -.05, -.06]], .0038, mt.czarny, { seg: 5, dl: 18 });
      for (const t of [0]) prz.wycisk(zaokr(.030, .040, .006, 1), .034, .003, new THREE.Matrix4().setPosition(s * .045, .216, -.104), mt.alu);
    }
    prz.czesc('kierownica: przednia płyta');
    /* Skrzydło kierownicy i płyta między goleniami to JEDEN arkusz tworzywa, równoległy
       do widelca: szeroki u góry, niżej zwęża się i schodzi wzdłuż goleni do łuku nad oponą. */
    const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    const ark = (x, y, d) => { const a = Math.max(0, Math.abs(x) - .05); return [x, y, -.1125 - (y - .194) * .577 + (.036 + .040 * sm(.04, .21, y)) / .866 - .98 * a * a + .010 * Math.cos(Math.min(1, Math.abs(x) / .09) * Math.PI / 2) + d]; };
    const wG = krz([[0, .352], [.06, .354], [.12, .334], [.17, .322], [.22, .322], [.252, .312], [.274, .288]]);
    const wD = krz([[0, .128], [.05, .142], [.085, .178], [.12, .214], [.17, .236], [.22, .250], [.252, .264], [.274, .286]]);
    const lD = krz([[0, -.002], [.035, -.012], [.056, -.050], [.068, -.110], [.080, -.140], [.094, -.140]]);
    const uvA = (u, v, p) => wPole('oslona', .5 + p[0] / .56, (.360 - p[1]) / .260);
    const uvW = (u, v, p) => wPole('widly', .5 + p[0] / .200, (.185 - p[1]) / .330);
    const skrz = d => (u, v) => { const x = (u * 2 - 1) * .274, a = Math.abs(x); return ark(x, wG(a) + (wD(a) - wG(a)) * v, d); };
    const plyta = d => (u, v) => { const x = (u * 2 - 1) * .094, a = Math.abs(x), g = wD(a) + .002; return ark(x, g + (lD(a) - g) * v, d); };
    prz.pow(36, 8, skrz(0), mt.tworz, { odwroc: true, uv: uvA }); prz.pow(24, 3, skrz(-.005), mt.plastik, {});
    prz.pow(20, 8, plyta(0), mt.tworz, { odwroc: true, uv: uvW }); prz.pow(12, 3, plyta(-.005), mt.plastik, {});
    // biała krawędź biegnie nieprzerwanie dookoła całego arkusza
    const ob = []; for (let i = -20; i <= 20; i++) { const x = i / 20 * .274; ob.push([x, wG(Math.abs(x))]); }
    for (let i = 19; i >= 0; i--) { const x = .094 + i / 20 * .180; ob.push([x, wD(x)]); }
    for (const y of [.12, .05, -.02, -.09]) ob.push([.094, y]); for (let i = 10; i >= -10; i--) { const x = i / 10 * .092; ob.push([x, lD(Math.abs(x))]); }
    for (const y of [-.09, -.02, .05, .12]) ob.push([-.094, y]); for (let i = 0; i < 20; i++) { const x = -.094 - i / 20 * .180; ob.push([x, wD(-x)]); }
    prz.rurka(ob.map(q => ark(q[0], q[1], .0015)), .0046, mt.lamowka, { seg: 5, dl: 170, petla: true, napiecie: .3 });
    const sz = []; for (let i = -9; i <= 9; i++) { const x = i / 9 * .094; sz.push(ark(x, wD(Math.abs(x)), .0005)); } prz.rurka(sz, .0028, mt.lamowka, { seg: 5, dl: 36, napiecie: .3 });
    for (const [x, y] of [[-.075, .300], [.075, .300], [-.078, .06], [.078, .06]]) { const p = ark(x, y, .001); prz.toczone(p, [0, .5, .87], [[0, .004], [.006, .004], [.008, 0]], mt.stal, 8); }

    mot.zapyl(.55); prz.zapyl(.35, OSKR[1]); kt.zapyl(.28, .1); kp.zapyl(.2, .1);
    const M = mot.siatka(material), Pz = prz.siatka(material), Kt = kt.siatka(material), Kp = kp.siatka(material);
    Pz.position.set(...OSKR); Kt.position.set(...OS_T); Kp.position.set(...F(OS_P)); Pz.add(Kp); M.add(Pz, Kt);
    M.name = 'motocykl'; Pz.name = 'przod'; Kt.name = 'koloTyl'; Kp.name = 'koloPrzod';
    const troj = [mot, prz, kt, kp].reduce((s, b) => s + b.i.length / 3, 0);
    return { grupa: M, przod: Pz, tyl: Kt, przodK: Kp, material, troj, wylot: new THREE.Vector3(...KOTWY.wylot), OSKR };
  }
  return { zbuduj, KOTWY };
})();
