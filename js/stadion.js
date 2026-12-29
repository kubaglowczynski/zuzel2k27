/* =====================================================================
   STADION

   Trybuny z krzesełkami i schodami, dmuchana banda z reklamami, zadaszenie
   prostych, maszty, telebim, wieża sędziowska i kibice.

   Wszystko, co stoi w miejscu, ma światło WYPIECZONE w wierzchołkach
   (Swiatlo.natezenie), więc karta graficzna rysuje stadion najtańszym
   możliwym shaderem: tekstura razy kolor. Zaoszczędzony czas idzie na
   nawierzchnię i motocykle, na które gracz naprawdę patrzy.

   Funkcje korzystają z TRK, G, Jakosc i pomocników z gra.js — wywoływane są
   dopiero po wczytaniu wszystkich skryptów.
   ===================================================================== */

const TRYB = {
  start: 4.0,           // odległość pierwszego rzędu od bandy [m]
  rzedy: 9, glebokosc: 1.55, stopien: 0.92, dol: 1.2,
  sektor: 13,           // długość sektora wzdłuż osi toru [m]
  schody: 1.3,          // szerokość przejścia między sektorami [m]
  krzeslo: 0.54,
  dachY: 13.2, dachOd: 3.2, dachDo: 19.5
};
// barwa zapisana jak w CSS (sRGB) -> wartości liniowe, na których liczy shader
function linKolor(hex) { const c = new THREE.Color(hex).convertSRGBToLinear(); return [c.r, c.g, c.b]; }
// barwy klubu na farbie i plastiku: lekko przygaszone, żeby nie świeciły neonem
function kolorKlubu(hex) { const c = linKolor(hex), j = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; return c.map(v => (v * 0.78 + j * 0.22) * 0.72); }
const yTrybun = s => surfaceY(s, TRK.HW);      // trybuny idą za przechyłką toru

/* ---------- tekstury (raz na całą grę) ---------- */
const _texStadionu = {};
function texStad(nazwa, rob) { return _texStadionu[nazwa] || (_texStadionu[nazwa] = rob()); }
function texZPlotna(c, powt, aniz) {
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  if (powt) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (aniz) t.anisotropy = Math.min(Jakosc.p0.aniz, renderer.capabilities.getMaxAnisotropy());
  return t;
}

// Beton trybun: zacieki, spoiny, wytarta krawędź. Jasny, bo barwę niesie wierzchołek.
const texBeton = () => texStad('beton', () => {
  const W = 512, H = 128, c = plotno(W, H), x = c.getContext('2d');
  x.fillStyle = '#d2d0cb'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) {
    const j = Math.random();
    x.fillStyle = j > 0.5 ? `rgba(255,255,255,${j * 0.10})` : `rgba(30,28,26,${0.14 - j * 0.2})`;
    x.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  for (let i = 0; i < 40; i++) {                 // plamy i zacieki
    const px = Math.random() * W, py = Math.random() * H, r = 10 + Math.random() * 34, a = 0.05 + Math.random() * 0.09;
    for (const d of [-W, 0, W]) {
      const g = x.createRadialGradient(px + d, py, 0, px + d, py, r);
      g.addColorStop(0, `rgba(44,40,36,${a})`); g.addColorStop(1, 'rgba(44,40,36,0)');
      x.fillStyle = g; x.fillRect(px + d - r, py - r, 2 * r, 2 * r);
    }
  }
  x.fillStyle = 'rgba(25,24,24,.55)';
  for (let i = 0; i < 2; i++) x.fillRect(i * 256, 0, 1.5, H);
  x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, H - 6, W, 6);
  return texZPlotna(c, true);
});

// Krzesełko: górna połowa to oparcie, dolna siedzisko. Szare — kolor sektora
// przychodzi z wierzchołków. Przerwy między krzesełkami wycina alphaTest.
const texKrzeslo = () => texStad('krzeslo', () => {
  const c = plotno(128, 128), x = c.getContext('2d');
  const bryla = (y0, h, r, jasny, ciemny) => {
    const g = x.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, jasny); g.addColorStop(1, ciemny);
    x.fillStyle = g; x.beginPath();
    x.moveTo(8, y0 + h); x.lineTo(6, y0 + r); x.quadraticCurveTo(7, y0, 8 + r, y0);
    x.lineTo(120 - r, y0); x.quadraticCurveTo(121, y0, 122, y0 + r); x.lineTo(120, y0 + h); x.closePath(); x.fill();
  };
  bryla(2, 62, 20, '#ffffff', '#a4a4a4');
  x.fillStyle = 'rgba(0,0,0,.16)'; x.beginPath(); x.ellipse(64, 40, 40, 20, 0, 0, 7); x.fill();
  x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(48, 13, 32, 6);
  bryla(68, 60, 8, '#8e8e8e', '#e8e8e8');
  x.fillStyle = 'rgba(0,0,0,.20)'; x.beginPath(); x.ellipse(64, 98, 42, 17, 0, 0, 7); x.fill();
  return texZPlotna(c, true);
});

// Reklamy na bandzie: 16 paneli w atlasie 2×8. Firmy są zmyślone.
const REKLAMY = [
  ['ŻUŻEL 2K27', '#10233f', '#f4f1e8', '#e0382c'], ['OPONY ŻWIR', '#f0ede4', '#1b1d20', '#e0382c'],
  ['METANOL 500', '#c5281f', '#ffffff', '#ffd23c'], ['CEGIELNIA ŁUK', '#7e3520', '#f6e4c9', '#f6e4c9'],
  ['RADIO WIRAŻ', '#f2c21a', '#14161a', '#14161a'], ['WARSZTAT U ZDZICHA', '#17202b', '#ffb21f', '#ffffff'],
  ['KAWA CZWARTY BIEG', '#3a2115', '#f0d9b4', '#d08a3a'], ['HURTOWNIA SZPRYCHA', '#e9edf0', '#0f4c81', '#0f4c81'],
  ['PIEKARNIA POD TAŚMĄ', '#f6efe0', '#8c2f1b', '#d99a2b'], ['OLEJ KRZEMIEŃ', '#0c5a3c', '#ffffff', '#ffd23c'],
  ['BANK KOLEINA', '#122d5e', '#ffffff', '#57b5ff'], ['SZATNIA NR 4', '#202225', '#e8e8e8', '#e0382c'],
  ['TRANS-GLINA', '#e6e2d6', '#214f2d', '#214f2d'], ['MROZY I SYN', '#d9f0fa', '#0a3a5c', '#e0382c'],
  ['SPRZĘGŁO SERWIS', '#e0601c', '#ffffff', '#14161a'], ['ŻUŻEL 2K27', '#c5281f', '#ffffff', '#ffffff']
];
const texReklam = () => texStad('reklamy', () => {
  const W = Jakosc.p0.torW, kom = W / 2, wys = W / 16, c = plotno(W, W / 2), x = c.getContext('2d');
  REKLAMY.forEach(([napis, tlo, lit, akc], i) => {
    x.save(); x.translate((i % 2) * kom, (i >> 1) * wys);
    x.beginPath(); x.rect(0, 0, kom, wys); x.clip();
    x.fillStyle = tlo; x.fillRect(0, 0, kom, wys);
    x.fillStyle = akc;
    if (i % 3 === 0) { x.beginPath(); x.moveTo(0, 0); x.lineTo(kom * 0.10, 0); x.lineTo(kom * 0.05, wys); x.lineTo(0, wys); x.fill();
      x.beginPath(); x.moveTo(kom, 0); x.lineTo(kom * 0.95, 0); x.lineTo(kom * 0.90, wys); x.lineTo(kom, wys); x.fill(); }
    else if (i % 3 === 1) { x.fillRect(0, wys * 0.86, kom, wys * 0.14); }
    else { x.beginPath(); x.arc(wys * 0.62, wys * 0.5, wys * 0.27, 0, 7); x.fill(); x.fillStyle = tlo; x.beginPath(); x.arc(wys * 0.62, wys * 0.5, wys * 0.13, 0, 7); x.fill(); }
    let r = wys * 0.66; const font = q => `italic 800 ${q}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;
    x.font = font(r); const m = x.measureText(napis).width, miejsce = kom * 0.74;
    if (m > miejsce) { r *= miejsce / m; x.font = font(r); }
    x.fillStyle = lit; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(napis, kom * 0.52, wys * 0.52);
    // brud: ziemia nachlapana spod kół zbiera się u dołu
    const g = x.createLinearGradient(0, wys * 0.35, 0, wys);
    g.addColorStop(0, 'rgba(92,76,62,0)'); g.addColorStop(1, 'rgba(92,76,62,.60)');
    x.fillStyle = g; x.fillRect(0, 0, kom, wys);
    for (let k = 0; k < 70; k++) {
      const q = Math.pow(Math.random(), 0.5);
      x.fillStyle = `rgba(66,52,41,${0.25 + Math.random() * 0.4})`;
      x.beginPath(); x.arc(Math.random() * kom, q * wys, 0.6 + Math.random() * wys * 0.022, 0, 7); x.fill();
    }
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, 2, wys); x.fillRect(kom - 2, 0, 2, wys);
    x.restore();
  });
  return texZPlotna(c, false, true);
});

function texSiatka() {
  return texStad('siatka', () => {
    const c = plotno(64, 64), x = c.getContext('2d');
    x.strokeStyle = 'rgba(196,206,214,1)'; x.lineWidth = 2.4;
    for (const d of [-64, 0, 64]) {               // oczka na skos, jak w siatce ogrodzeniowej
      x.beginPath(); x.moveTo(d, 0); x.lineTo(d + 64, 64); x.stroke();
      x.beginPath(); x.moveTo(d + 64, 0); x.lineTo(d, 64); x.stroke();
    }
    return texZPlotna(c, true);
  });
}

// Panel z diodami na głowicy masztu.
const texLamp = () => texStad('lampy', () => {
  const c = plotno(128, 64), x = c.getContext('2d');
  x.fillStyle = '#15181c'; x.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
    const px = 11 + i * 21.2, py = 11 + j * 21, g = x.createRadialGradient(px, py, 0, px, py, 10);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#fff6e2'); g.addColorStop(0.85, '#c9b58c'); g.addColorStop(1, '#15181c');
    x.fillStyle = g; x.fillRect(px - 10, py - 10, 20, 20);
  }
  return texZPlotna(c, false);
});

/* ---------- budowniczy siatek z wypieczonym światłem ---------- */
// Zbiera czworokąty; każdy wierzchołek dostaje kolor = barwa × światło × cień
// w zakamarku (ao). Normalna podawana jest wprost, a kolejność wierzchołków
// dobieramy tak, żeby ściana była zwrócona w jej stronę.
class Wypiek {
  // swieci: źródła światła — barwa bez wypiekania
  constructor(swieci) { this.pos = []; this.uv = []; this.kol = []; this.swieci = swieci; }
  // p: [a,b,c,d] po obwodzie, każdy {x,y,z,u,v,ao}; n: normalna; barwa: [r,g,b]
  czworokat(p, n, barwa, zaslona) {
    const [a, b, , d] = p;
    const cx = (b.y - a.y) * (d.z - a.z) - (b.z - a.z) * (d.y - a.y);
    const cy = (b.z - a.z) * (d.x - a.x) - (b.x - a.x) * (d.z - a.z);
    const cz = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
    const kol = (cx * n[0] + cy * n[1] + cz * n[2] >= 0) ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    const sw = this.swieci ? p.map(() => barwa) : p.map(q => {
      const e = Swiatlo.natezenie(q.x, q.y, q.z, n[0], n[1], n[2], zaslona), k = q.ao === undefined ? 1 : q.ao;
      const c = q.kol || barwa;
      return [e[0] * k * c[0], e[1] * k * c[1], e[2] * k * c[2]];
    });
    for (const i of kol) {
      const q = p[i], s = sw[i];
      this.pos.push(q.x, q.y, q.z); this.uv.push(q.u || 0, q.v || 0); this.kol.push(s[0], s[1], s[2]);
    }
  }
  pudlo(x, y, z, sx, sy, sz, kat, barwa, zaslona) {
    const c = Math.cos(kat), s = Math.sin(kat);
    const P = (a, b, d) => ({ x: x + (a * c + d * s) * sx / 2, y: y + b * sy / 2, z: z + (-a * s + d * c) * sz / 2, u: a + 1, v: b * 0.5 + 0.5 });
    // przy sx ≠ sz obrót i skala nie są przemienne — liczymy rogi wprost
    const Q = (a, b, d) => { const px = a * sx / 2, pz = d * sz / 2; return Object.assign(P(a, b, d), { x: x + px * c + pz * s, z: z - px * s + pz * c }); };
    const N = (a, b, d) => [a * c + d * s, b, -a * s + d * c];
    [[[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], [1, 0, 0]], [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1], [-1, 0, 0]],
     [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1], [0, 1, 0]], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [0, 0, 1]],
     [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [0, 0, -1]]].forEach(f =>
      this.czworokat(f.slice(0, 4).map(q => Q(...q)), N(...f[4]), barwa, zaslona));
  }
  // zwykła siatka three.js (np. walec) z materiałem bez tekstury
  siatka(m, zaslona) {
    m.updateMatrixWorld(true);
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, N = g.attributes.normal;
    const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), v = new THREE.Vector3(), n = new THREE.Vector3(), c = m.material.color;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      const e = Swiatlo.natezenie(v.x, v.y, v.z, n.x, n.y, n.z, zaslona);
      this.pos.push(v.x, v.y, v.z); this.uv.push(0, 0); this.kol.push(e[0] * c.r, e[1] * c.g, e[2] * c.b);
    }
    m.geometry.dispose();
  }
  gotowe(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.kol, 3));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
}
const matWypieku = (nazwa, o) => _texStadionu['m_' + nazwa] ||
  (_texStadionu['m_' + nazwa] = new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true }, o)));

// Podział odcinka toru: na prostych rzadko, w łukach gęsto; granice prostych
// i łuków są zawsze wierzchołkami, więc proste są naprawdę proste.
function podzialToru(s0, s1, krokP, krokL) {
  const wynik = [s0], gr = [0, TRK.SEG1, TRK.SEG2, TRK.SEG3, TRK.L];
  for (let i = 0; i < 4; i++) {
    const a = Math.max(s0, gr[i]), b = Math.min(s1, gr[i + 1]);
    if (b - a < 1e-6) continue;
    const n = Math.max(1, Math.ceil((b - a) / (i % 2 ? krokL : krokP)));
    for (let k = 1; k <= n; k++) wynik.push(a + (b - a) * k / n);
  }
  return wynik;
}
// Wstęga wzdłuż toru między (lat0,y0) a (lat1,y1). o: {barwa, uM (metrów na
// powtórzenie), v0, v1, ao0, ao1, zaslona, plasko, krokP, krokL, uCale}
// strona: poziome wstęgi 1 = w górę, -1 = w dół; pionowe DO_TORU / OD_TORU
const DO_TORU = 1, OD_TORU = -1;
function wstegaWyp(w, s0, s1, lat0, y0, lat1, y1, strona, o) {
  const st = podzialToru(s0, s1, o.krokP || 6, o.krokL || 2.4);
  const dl = lat1 - lat0, dy = y1 - y0, l = Math.hypot(dl, dy) || 1;
  // normalna prostopadła do przekroju; strona: +1 / -1 wybiera kierunek
  const nl = -dy / l * strona, ny = dl / l * strona;
  let dlug = 0; const odl = [0];
  const pk = st.map((s, i) => {
    const a = fromTrack(s, lat0), b = fromTrack(s, lat1), h = o.plasko ? 0 : yTrybun(s);
    const srx = (a.x + b.x) / 2, srz = (a.z + b.z) / 2;
    const p = { a, b, h, srx, srz, nx: -a.hz, nz: a.hx };
    return p;
  });
  for (let i = 1; i < pk.length; i++) { dlug += Math.hypot(pk[i].srx - pk[i - 1].srx, pk[i].srz - pk[i - 1].srz); odl.push(dlug); }
  const uSk = o.uCale ? Math.max(1, Math.round(dlug / o.uM)) / dlug : 1 / (o.uM || 4);
  for (let i = 1; i < pk.length; i++) {
    const p = pk[i - 1], q = pk[i], u0 = odl[i - 1] * uSk, u1 = odl[i] * uSk, v0 = o.v0 || 0, v1 = o.v1 === undefined ? 1 : o.v1;
    const nx = (p.nx + q.nx) / 2 * nl, nz = (p.nz + q.nz) / 2 * nl;
    w.czworokat([
      { x: p.a.x, y: y0 + p.h, z: p.a.z, u: u0, v: v0, ao: o.ao0 }, { x: q.a.x, y: y0 + q.h, z: q.a.z, u: u1, v: v0, ao: o.ao0 },
      { x: q.b.x, y: y1 + q.h, z: q.b.z, u: u1, v: v1, ao: o.ao1 }, { x: p.b.x, y: y1 + p.h, z: p.b.z, u: u0, v: v1, ao: o.ao1 }
    ], [nx, ny, nz], o.barwa, o.zaslona);
  }
  return dlug;
}

// Czy dach zasłania dany maszt: prowadzimy promień do lampy i sprawdzamy, czy na
// wysokości dachu jest nad trybuną krytą. Cień kładzie się więc tam, gdzie powinien.
const podDachem = s => { s = mod(s, TRK.L); return s < TRK.SEG1 || (s > TRK.SEG2 && s < TRK.SEG3); };
function zaslonaDachu(x, y, z, m) {
  // reflektory celują w tor — na trybuny pada ich poboczne światło
  const POZA = 0.52;
  if (y >= TRYB.dachY) return POZA;
  const t = (TRYB.dachY - y) / (m.ly - y);
  const q = toTrack(x + (m.lx - x) * t, z + (m.lz - z) * t);
  const l = q.lat - TRK.HW;
  return l > TRYB.dachOd && l < TRYB.dachDo && podDachem(q.s) ? 0.09 : POZA;
}

/* ---------- KIBICE ----------
   Każdy kibic to jeden czworokąt z atlasu 16 narysowanych postaci (przód
   i plecy), zawsze zwrócony do kamery. Dwa trójkąty zamiast 32–60, więc
   trybuny mogą być pełne, a i tak kosztują mniej niż dawne pudełka. */
const Kibice = (() => {
  const POSTACI = 8;
  const atlas = () => texStad('kibice', () => {
    const KW = 128, KH = 256, c = plotno(KW * POSTACI, KH * 2), x = c.getContext('2d');
    const cera = ['#d9a884', '#c98f6b', '#e2b796', '#b97e5b', '#dcae8c', '#cf9a78', '#e6bfa0', '#c48a66'];
    const wlos = ['#2a1d14', '#4a3220', '#8a8078', '#15110e', '#6e4a25', '#b08a4c', '#3a261a', '#55504a'];
    const elipsa = (px, py, a, b, kol, kat) => { x.fillStyle = kol; x.beginPath(); x.ellipse(px, py, a, b, kat || 0, 0, 7); x.fill(); };
    const konczyna = (gr, kol, ...p) => { x.strokeStyle = kol; x.lineWidth = gr; x.lineCap = x.lineJoin = 'round';
      x.beginPath(); p.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); };
    for (let t = 0; t < 2; t++) for (let i = 0; i < POSTACI; i++) {
      x.save(); x.translate(i * KW, t * KH); x.beginPath(); x.rect(2, 2, KW - 4, KH - 4); x.clip();
      const gora = i === 5, stoi = i % 3 === 2, dz = stoi ? 0 : 26;     // siedzący są niżsi
      const gl = 44 + dz, bk = gl + 38, pas = bk + 82;
      // nogi: u siedzących uda idą do widza, więc są krótkie
      const sp = ['#23272f', '#2d3a52', '#1c1c1f', '#3b3630'][i % 4];
      if (stoi) { konczyna(24, sp, [50, pas - 4], [48, 250]); konczyna(24, sp, [78, pas - 4], [80, 250]); }
      else if (t === 0) { konczyna(28, sp, [44, pas], [38, pas + 22], [40, 250]); konczyna(28, sp, [84, pas], [90, pas + 22], [88, 250]); }
      // kurtka w odcieniach szarości — kolor nakłada shader
      const g = x.createLinearGradient(24, 0, 104, 0);
      g.addColorStop(0, '#8c8c8c'); g.addColorStop(0.35, '#ededed'); g.addColorStop(0.7, '#cfcfcf'); g.addColorStop(1, '#747474');
      x.fillStyle = g; x.beginPath();
      x.moveTo(30, bk + 14); x.quadraticCurveTo(34, bk - 6, 56, bk - 8); x.lineTo(72, bk - 8); x.quadraticCurveTo(94, bk - 6, 98, bk + 14);
      x.lineTo(93, pas); x.quadraticCurveTo(64, pas + 9, 35, pas); x.closePath(); x.fill();
      if (t === 0) { x.strokeStyle = '#6a6a6a'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(64, bk - 4); x.lineTo(64, pas + 2); x.stroke(); }
      else { x.fillStyle = 'rgba(120,120,120,.5)'; x.fillRect(42, bk + 10, 44, 5); }
      // ręce
      const rk = '#c2c2c2', sk = cera[i];
      if (gora) {
        konczyna(18, rk, [34, bk + 12], [18, bk - 14], [26, bk - 42]); konczyna(18, rk, [94, bk + 12], [110, bk - 14], [102, bk - 42]);
        elipsa(26, bk - 52, 8, 10, sk); elipsa(102, bk - 52, 8, 10, sk);
        if (i === 5) { x.fillStyle = '#fafafa'; x.fillRect(16, bk - 74, 96, 17); x.fillStyle = '#9a9a9a'; for (let q = 0; q < 6; q++) x.fillRect(16 + q * 17, bk - 74, 8, 17); }
      } else if (t === 0) {
        konczyna(18, '#b4b4b4', [35, bk + 14], [27, bk + 52], [50, pas - 2]); konczyna(18, '#a8a8a8', [93, bk + 14], [101, bk + 52], [78, pas - 2]);
        elipsa(54, pas - 1, 8, 7, sk); elipsa(74, pas - 1, 8, 7, sk);
      } else { konczyna(18, '#a4a4a4', [35, bk + 14], [28, bk + 60]); konczyna(18, '#9a9a9a', [93, bk + 14], [100, bk + 60]); }
      // głowa
      konczyna(17, sk, [64, bk - 8], [64, gl + 8]);
      elipsa(64, gl, 18, 23, t ? wlos[i] : sk);
      if (t === 0) {
        const s = x.createLinearGradient(46, 0, 84, 0); s.addColorStop(0, 'rgba(60,20,5,.30)'); s.addColorStop(0.45, 'rgba(255,240,220,.10)'); s.addColorStop(1, 'rgba(60,20,5,.38)');
        elipsa(64, gl, 18, 23, s);
        // tylko światłocień: oczodoły, nos i broda — rysowane oczy robiły z kibiców lalki
        elipsa(64, gl - 1, 13, 3.4, 'rgba(70,32,18,.42)'); elipsa(64, gl + 13, 6, 2.2, 'rgba(110,46,34,.45)');
        elipsa(64, gl + 20, 13, 5, 'rgba(50,22,12,.30)'); elipsa(64, gl + 4, 2.6, 6, 'rgba(255,232,210,.22)');
        x.fillStyle = wlos[i]; x.beginPath(); x.ellipse(64, gl - 11, 19, 14, 0, Math.PI, 0); x.fill();
      }
      if (i === 1 || i === 6) { konczyna(9, wlos[i], [47, gl - 6], [45, gl + 24]); konczyna(9, wlos[i], [81, gl - 6], [83, gl + 24]); }
      if (i === 0 || i === 4) {                    // czapka w barwach — też szara
        x.fillStyle = '#e4e4e4'; x.beginPath(); x.ellipse(64, gl - 9, 20, 17, 0, Math.PI, 0); x.fill();
        if (t === 0) { x.fillStyle = '#8f8f8f'; x.fillRect(46, gl - 11, 36, 5); }
        if (i === 4) elipsa(64, gl - 27, 6, 6, '#ffffff');
      }
      if (i === 3 || i === 7) {                    // szalik
        x.fillStyle = '#f4f4f4'; x.beginPath(); x.ellipse(64, bk - 6, 24, 9, 0, 0, 7); x.fill();
        if (t === 0) for (let q = 0; q < 5; q++) { x.fillStyle = q % 2 ? '#f4f4f4' : '#858585'; x.fillRect(70, bk - 4 + q * 11, 13, 11); }
      }
      x.restore();
    }
    const t = texZPlotna(c, false);
    t.premultiplyAlpha = true;                   // bez tego filtrowanie dawało czarne obwódki
    return t;
  });
  const uCzas = { value: 0 };
  let mat = null;
  const material = () => mat || (mat = new THREE.ShaderMaterial({
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), { mapa: { value: atlas() }, czas: uCzas }),
    vertexShader: `
      attribute vec4 iPoz; attribute vec4 iInfo; attribute vec4 iKol;
      uniform float czas; varying vec2 vUv; varying vec4 vKol; varying float vBlysk;
      #include <fog_pars_vertex>
      void main() {
        vec2 oko = cameraPosition.xz - iPoz.xz;
        oko /= max(length(oko), 0.001);
        // falowanie: każdy buja się po swojemu, a co kilkanaście sekund
        // wzdłuż trybun idzie poruszenie i część kibiców wstaje
        float ruch = sin(czas * (1.6 + fract(iInfo.y * 3.7) * 2.2) + iInfo.y * 6.28);
        float fala = smoothstep(0.93, 1.0, sin(czas * 0.35 - atan(iPoz.z, iPoz.x) * 2.0)) * step(0.35, fract(iInfo.y * 7.3));
        vec3 p = iPoz.xyz;
        float bok = position.x + ruch * 0.05 * uv.y;
        p.x += oko.y * bok * 0.74 * iPoz.w; p.z -= oko.x * bok * 0.74 * iPoz.w;
        p.y += position.y * 1.48 * iPoz.w + max(ruch, 0.0) * 0.035 + fala * 0.26 * abs(sin(czas * 5.0 + iInfo.y * 6.28));
        float tyl = step(dot(oko, iInfo.zw), 0.0);
        vUv = vec2((iInfo.x + mix(uv.x, 1.0 - uv.x, step(0.5, fract(iInfo.y * 5.1)))) / ${POSTACI}.0, 0.5 * uv.y + 0.5 * (1.0 - tyl));
        vKol = iKol;
        vBlysk = step(0.99965, fract(sin(floor(czas * 11.0) * 12.9898 + iInfo.y * 4373.13) * 43758.5453));
        vec4 mvPosition = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D mapa; varying vec2 vUv; varying vec4 vKol; varying float vBlysk;
      #include <fog_pars_fragment>
      void main() {
        vec4 t = texture2D(mapa, vUv);
        if (t.a < 0.42) discard;
        t.rgb /= t.a;
        // odcienie szarości to ubranie — barwimy je; skóra i włosy zostają
        float nas = max(t.r, max(t.g, t.b)) - min(t.r, min(t.g, t.b));
        vec3 c = t.rgb * t.rgb;
        c *= mix(vKol.rgb, vec3(1.0), smoothstep(0.03, 0.10, nas)) * vKol.a;
        vec2 q = vec2(fract(vUv.x * ${POSTACI}.0) - 0.5, fract(vUv.y * 2.0) - 0.66);
        c += vBlysk * 14.0 * smoothstep(0.14, 0.0, length(q * vec2(1.0, 2.0)));   // lampa błyskowa
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <encodings_fragment>
        #include <fog_fragment>
      }`,
    fog: true, side: THREE.DoubleSide
  }));
  return {
    // miejsca: lista {x,y,z,nx,nz} — krzesełka; wybieramy z nich losowo
    buduj(root, miejsca, kl) {
      for (let i = miejsca.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = miejsca[i]; miejsca[i] = miejsca[j]; miejsca[j] = t; }
      const ILE = Math.min(Jakosc.p.kibice, Math.floor(miejsca.length * 0.93));
      const poz = new Float32Array(ILE * 4), info = new Float32Array(ILE * 4), kol = new Float32Array(ILE * 4);
      const paleta = ['#1d2733', '#2c3a4c', '#5f2a27', '#2c4560', '#7d786d', '#15191f', '#4f3c30', '#7d6838', '#33513f', '#3d4450',
        '#858177', '#4a2623', '#1f1f24', '#5d6d7c', '#232a26', '#2a2622', '#40474f'].map(linKolor);
      const barwy = kl ? [kolorKlubu(kl.b1), kolorKlubu(kl.b2)] : [linKolor('#b52a22'), linKolor('#e7e2d6')];
      for (let i = 0; i < ILE; i++) {
        const m = miejsca[i], o = i * 4;
        poz[o] = m.x; poz[o + 1] = m.y; poz[o + 2] = m.z; poz[o + 3] = 0.90 + Math.random() * 0.2;
        // ręce w górze (postać 5) mają nieliczni
        info[o] = [0, 1, 2, 3, 4, 6, 7, 0, 1, 3, 4, 6, 7, 1, 6, 5][(Math.random() * 16) | 0]; info[o + 1] = Math.random(); info[o + 2] = -m.nx; info[o + 3] = -m.nz;
        const b = Math.random() < 0.22 ? barwy[(Math.random() * 2) | 0] : paleta[(Math.random() * paleta.length) | 0];
        const e = Swiatlo.natezenie(m.x, m.y + 0.9, m.z, -m.nx * 0.8, 0.6, -m.nz * 0.8, zaslonaDachu);
        kol[o] = b[0]; kol[o + 1] = b[1]; kol[o + 2] = b[2];
        kol[o + 3] = (e[0] * 0.3 + e[1] * 0.6 + e[2] * 0.1) * (0.8 + Math.random() * 0.35);
      }
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('iPoz', new THREE.InstancedBufferAttribute(poz, 4));
      g.setAttribute('iInfo', new THREE.InstancedBufferAttribute(info, 4));
      g.setAttribute('iKol', new THREE.InstancedBufferAttribute(kol, 4));
      g.instanceCount = ILE;
      const mesh = new THREE.Mesh(g, material());
      mesh.frustumCulled = false; mesh.renderOrder = 4;
      root.add(mesh);
    },
    krok(t) { uCzas.value = t; }
  };
})();

/* ---------- MURAWA ----------
   Pasy po kosiarce, kępki i ziemia nawiana przy krawężniku liczone są
   w shaderze z tekstury ziarna, którą i tak trzymamy dla toru. */
function budujMurawe() {
  const N = 144, PIER = 9, pos = [], idx = [], nor = [], brz = [];
  for (let r = 0; r <= PIER; r++) for (let i = 0; i <= N; i++) {
    const k = r / PIER, p = fromTrack(i / N * TRK.L, -TRK.HW - 0.05);
    // pierścienie zwężają się do odcinka w osi boiska, nie do punktu
    const sx = clamp(p.x, -TRK.S, TRK.S);
    pos.push(lerp(sx, p.x, k), -0.02, p.z * k); nor.push(0, 1, 0); brz.push((1 - k) * (TRK.R - TRK.HW));
  }
  for (let r = 0; r < PIER; r++) for (let i = 0; i < N; i++) {
    const a = r * (N + 1) + i, b = a + N + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aBrzeg', new THREE.Float32BufferAttribute(brz, 1));
  g.setIndex(idx);
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.mapaZiarna = { value: texZiarno };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBrzeg; varying vec3 vMiejsce;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMiejsce = vec3(position.xz, aBrzeg);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D mapaZiarna; varying vec3 vMiejsce;')
      .replace('#include <map_fragment>', `
        vec3 zd = texture2D(mapaZiarna, vMiejsce.xy * vec2(0.62, 0.55)).rgb;
        float kepy = texture2D(mapaZiarna, vMiejsce.xy * 0.061 + 0.4).r;
        float pas = smoothstep(-0.12, 0.12, sin(vMiejsce.x * 0.7854));
        vec3 trawa = mix(vec3(0.036, 0.074, 0.018), vec3(0.060, 0.112, 0.030), pas);
        trawa *= 0.42 + 0.62 * zd.r + 0.62 * kepy + (zd.g - 0.5) * 1.1;
        trawa = mix(trawa, trawa * vec3(1.55, 1.16, 0.95), smoothstep(0.52, 0.72, kepy) * 0.55);
        // pas przy krawężniku jest zasypany ziemią spod kół
        float pyl = smoothstep(2.6, 0.0, vMiejsce.z + (kepy - 0.5) * 3.0) * 0.72;
        diffuseColor.rgb = mix(trawa, vec3(0.175, 0.142, 0.112) * (0.5 + zd.r), pyl);`)
      // cień rzuca tylko jeden z czterech masztów
      .replace('getShadowMask()', 'mix(0.70, 1.0, getShadowMask())');
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

/* ---------- CAŁOŚĆ ---------- */
function budujStadion(root) {
  const dodaj = (m, kolej) => { m.renderOrder = kolej; root.add(m); };   // patrz zbudujSwiat
  const kl = G.klubGosp, T = TRYB, HW = TRK.HW, L = TRK.L;
  Swiatlo.ustawMaszty(TRK.S, TRK.R);
  Swiatlo.otoczenie();

  dodaj(budujMurawe(), 2);

  const beton = new Wypiek(), gladkie = new Wypiek(), krzesla = new Wypiek(), rekl = new Wypiek();
  const BET = linKolor('#8f8d88'), BIEL = [0.72, 0.71, 0.68], STAL = linKolor('#8b939b');

  // --- krawężnik: biała, betonowa opaska z odlewów po 1,5 m, każdy trochę inaczej zabrudzony ---
  const ileK = Math.round((TRK.LEN_INNER) / 1.5 / 2) * 2;
  for (let i = 0; i < ileK; i++) {
    const s0 = i / ileK * L, s1 = (i + 1) / ileK * L, bar = linKolor(['#e4e2da', '#d9d6cc', '#e8e6df', '#d3cfc4'][(i * 7 + (i >> 2)) % 4]);
    const o = { barwa: bar, krokP: 9, krokL: 9, plasko: true };
    wstegaWyp(gladkie, s0, s1, -HW - 0.42, 0.13, -HW - 0.04, 0.13, 1, o);
    wstegaWyp(gladkie, s0, s1, -HW - 0.42, 0.0, -HW - 0.42, 0.13, 1, Object.assign({ ao0: 0.5 }, o));
    wstegaWyp(gladkie, s0, s1, -HW - 0.04, 0.0, -HW - 0.04, 0.13, -1, Object.assign({ ao0: 0.5 }, o));
  }

  // --- banda: panele reklamowe po ok. 4 m, lekko wybrzuszone jak dmuchane moduły ---
  const ileP = Math.round(L / 4), tM = HW + 0.15;
  const profil = [[0.10, 0.0, 0.55], [0.0, 0.34, 0.92], [-0.02, 0.86, 1.0], [0.10, 1.16, 1.0], [0.26, 1.27, 1.0]];
  const kolejnosc = REKLAMY.map((_, i) => (i * 7 + 3) % REKLAMY.length);
  for (let i = 0; i < ileP; i++) {
    const s0 = i / ileP * L, s1 = (i + 1) / ileP * L, r = kolejnosc[i % REKLAMY.length];
    const u0 = (r % 2) / 2 + 0.002, u1 = u0 + 0.496, v1 = 1 - (r >> 1) / 8 - 0.004, v0 = v1 - 0.117;
    const DZ = 2;
    for (let d = 0; d < DZ; d++) {
      const a = s0 + (s1 - s0) * d / DZ, b = s0 + (s1 - s0) * (d + 1) / DZ, ha = yTrybun(a), hb = yTrybun(b);
      for (let k = 0; k < profil.length - 1; k++) {
        const [l0, y0, a0] = profil[k], [l1, y1, a1] = profil[k + 1];
        const pa0 = fromTrack(a, tM + l0), pb0 = fromTrack(b, tM + l0), pa1 = fromTrack(a, tM + l1), pb1 = fromTrack(b, tM + l1);
        const dl = l1 - l0, dy = y1 - y0, q = Math.hypot(dl, dy), nl = -dy / q, ny = dl / q;
        // patrząc z toru na bandę kierunek jazdy biegnie w lewo, stąd odwrócone u
        const uA = lerp(u1, u0, d / DZ), uB = lerp(u1, u0, (d + 1) / DZ), vA = lerp(v0, v1, y0 / 1.27), vB = lerp(v0, v1, y1 / 1.27);
        const ab = d === 0 ? 0.80 : 1, bb = d === DZ - 1 ? 0.80 : 1;      // ciemniejsze łączenia modułów
        rekl.czworokat([{ x: pa0.x, y: y0 + ha, z: pa0.z, u: uA, v: vA, ao: a0 * ab }, { x: pb0.x, y: y0 + hb, z: pb0.z, u: uB, v: vA, ao: a0 * bb },
          { x: pb1.x, y: y1 + hb, z: pb1.z, u: uB, v: vB, ao: a1 * bb }, { x: pa1.x, y: y1 + ha, z: pa1.z, u: uA, v: vB, ao: a1 * ab }],
          [-pa0.hz * nl, ny, pa0.hx * nl], BIEL);
      }
    }
  }
  wstegaWyp(gladkie, 0, L, tM + 0.42, 0, tM + 0.42, 1.27, OD_TORU, { barwa: linKolor('#2b3036') });      // tył bandy

  // --- siatka ochronna ---
  const siat = new Wypiek();
  wstegaWyp(siat, 0, L, tM + 0.45, 1.27, tM + 0.45, 3.5, DO_TORU, { barwa: [1, 1, 1], uM: 0.42, v1: 5.3 });
  const mS = siat.gotowe(matWypieku('siatka', { map: texSiatka(), transparent: true, opacity: 0.40, side: THREE.DoubleSide, depthWrite: false }));
  mS.renderOrder = 2;
  mS.userData.tylkoLepsza = true; mS.visible = !Jakosc.p.prosteMaterialy;
  root.add(mS);
  const slup = new THREE.MeshBasicMaterial({ color: 0x59616a });
  const ileS = Math.round(L / 6);
  for (let i = 0; i < ileS; i++) {
    const s = i / ileS * L, p = fromTrack(s, tM + 0.5), m = rura(0.045, 0.045, 3.55, slup, 5);
    m.position.set(p.x, 1.78 + yTrybun(s), p.z); gladkie.siatka(m);
  }
  wstegaWyp(gladkie, 0, L, tM + 0.45, 3.48, tM + 0.45, 3.54, DO_TORU, { barwa: STAL });

  // --- pas techniczny między bandą a trybuną i teren za stadionem ---
  wstegaWyp(beton, 0, L, tM + 0.42, 0.0, HW + T.start, 0.02, 1, { barwa: linKolor('#54565a'), uM: 6, ao0: 0.6, ao1: 0.55 });
  wstegaWyp(gladkie, 0, L, HW + T.start + T.rzedy * T.glebokosc + 0.4, 0, HW + 62, -0.4, 1, { barwa: linKolor('#23291f'), plasko: true, krokL: 5 });

  // --- trybuny ---
  const ileSekt = Math.round(L / T.sektor), kolSekt = kl ? [kolorKlubu(kl.b1), kolorKlubu(kl.b2)] : [linKolor('#1f4a86'), linKolor('#b7bcc2')];
  const miejsca = [], zas = zaslonaDachu;
  przygotujTV();
  const wieza = fromTrack(TRK.START_S + 8, HW + 9);
  wstegaWyp(beton, 0, L, HW + T.start, 0, HW + T.start, T.dol, DO_TORU, { barwa: linKolor('#a09d96'), uM: 5, ao0: 0.55, zaslona: zas });
  for (const h of [0.45, 0.95])                                       // barierka przed pierwszym rzędem
    wstegaWyp(gladkie, 0, L, HW + T.start + 0.05, T.dol + h, HW + T.start + 0.05, T.dol + h + 0.055, DO_TORU, { barwa: STAL, zaslona: zas });
  for (let k = 0; k < T.rzedy; k++) {
    const l0 = HW + T.start + k * T.glebokosc, l1 = l0 + T.glebokosc, y = T.dol + k * T.stopien;
    wstegaWyp(beton, 0, L, l0, y, l1, y, 1, { barwa: BET, uM: 4, v0: 1, v1: 0, ao0: 1, ao1: 0.42, zaslona: zas });
    if (k < T.rzedy - 1) wstegaWyp(beton, 0, L, l1, y, l1, y + T.stopien, DO_TORU, { barwa: BET, uM: 4, ao0: 0.36, ao1: 0.9, zaslona: zas });
    for (let q = 0; q < ileSekt; q++) {
      const s0 = q / ileSekt * L, s1 = (q + 1) / ileSekt * L, sr = (s0 + s1) / 2;
      const skala = trackPos(sr).k > 0 ? (TRK.R + l1) / TRK.R : 1, prz = T.schody / skala;
      const a = s0 + prz, bar = kolSekt[((q / 2) | 0) % 2].map(v => 0.05 + v * 0.85);
      const o = { barwa: bar, uM: T.krzeslo, uCale: true, krokP: 7, krokL: 2.6, zaslona: zas };
      const dl = wstegaWyp(krzesla, a, s1, l1 - 0.78, y + 0.43, l1 - 0.36, y + 0.41, 1, Object.assign({ v0: 0.02, v1: 0.47, ao0: 0.85, ao1: 0.5 }, o));
      wstegaWyp(krzesla, a, s1, l1 - 0.36, y + 0.41, l1 - 0.27, y + 0.84, DO_TORU, Object.assign({ v0: 0.51, v1: 0.985, ao0: 0.55, ao1: 1 }, o));
      // schody w przejściu: dodatkowy stopień w połowie wysokości
      if (k < T.rzedy - 1) {
        const sm = s0 + prz / 2, p = fromTrack(sm, l1 - 0.22);
        beton.pudlo(p.x, y + yTrybun(sm) + T.stopien / 4, p.z, T.schody * 0.94, T.stopien / 2, 0.44, Math.atan2(-p.hz, p.hx), linKolor('#b8ad86'), zas);
      }
      const n = Math.max(1, Math.round(dl / T.krzeslo));
      for (let i = 0; i < n; i++) {
        const s = a + (s1 - a) * (i + 0.5) / n, p = fromTrack(s, l1 - 0.52), py = y + yTrybun(s);
        if (Math.hypot(p.x - wieza.x, p.z - wieza.z) < 3.4) continue;
        // przed kamerami telewizyjnymi zostaje wolne miejsce
        if (KAM_TV.some(c => Math.hypot(p.x - c.x, p.z - c.z) < 5.5)) continue;
        miejsca.push({ x: p.x, y: py, z: p.z, nx: -p.hz, nz: p.hx });
      }
    }
  }
  // korona: mur za ostatnim rzędem z pasem w barwach i barierką
  const lK = HW + T.start + T.rzedy * T.glebokosc, yK = T.dol + (T.rzedy - 1) * T.stopien;
  wstegaWyp(beton, 0, L, lK, yK, lK, yK + 1.9, DO_TORU, { barwa: linKolor('#77767a'), uM: 5, ao0: 0.4, zaslona: zas });
  wstegaWyp(gladkie, 0, L, lK - 0.01, yK + 1.45, lK - 0.01, yK + 1.8, DO_TORU, { barwa: kolSekt[0], zaslona: zas });
  wstegaWyp(gladkie, 0, L, lK, yK + 1.9, lK + 0.4, yK + 1.9, 1, { barwa: BET, zaslona: zas });
  wstegaWyp(gladkie, 0, L, lK + 0.4, -0.2, lK + 0.4, yK + 1.9, OD_TORU, { barwa: linKolor('#3b3d41') });

  // --- zadaszenie obu prostych: blacha trapezowa, kratownice, oświetlona krawędź ---
  const swiecace = new Wypiek(true);
  for (const [a, b] of [[0, TRK.SEG1], [TRK.SEG2, TRK.SEG3]]) {
    const yP = T.dachY, yT = T.dachY - 1.1, lp = HW + T.dachOd, lt = HW + T.dachDo;
    const od = { plasko: true, krokP: 4 };
    wstegaWyp(gladkie, a, b, lp, yP + 0.25, lt, yT + 0.25, 1, Object.assign({ barwa: linKolor('#565c63') }, od));
    wstegaWyp(beton, a, b, lp, yP, lt, yT, -1, Object.assign({ barwa: linKolor('#e4e7ea'), uM: 2 }, od));
    wstegaWyp(gladkie, a, b, lp, yP - 0.35, lp, yP + 0.55, DO_TORU, Object.assign({ barwa: kolSekt[0].map(v => 0.03 + v * 0.8) }, od));
    wstegaWyp(gladkie, a, b, lp - 0.01, yP + 0.40, lp - 0.01, yP + 0.55, DO_TORU, Object.assign({ barwa: BIEL }, od));
    const n = Math.round((b - a) / 8);
    for (let i = 0; i <= n; i++) {
      const s = a + (b - a) * i / n, p0 = fromTrack(s, lp + 0.2), p1 = fromTrack(s, lt - 0.3), p2 = fromTrack(s, lK + 0.2), kat = Math.atan2(p0.hx, p0.hz);
      const mx = (p0.x + p1.x) / 2, mz = (p0.z + p1.z) / 2, stal = linKolor('#6d747c');
      gladkie.pudlo(mx, (yP + yT) / 2 - 0.42, mz, lt - lp - 0.5, 0.22, 0.16, kat, stal, zas);
      gladkie.pudlo(p2.x, yT / 2, p2.z, 0.34, yT, 0.34, kat, stal);
      if (i < n) for (let q = 0; q < 2; q++) {                    // oprawy pod okapem
        const sl = a + (b - a) * (i + 0.25 + q * 0.5) / n, pl = fromTrack(sl, lp + 0.5);
        swiecace.pudlo(pl.x, yP - 0.18, pl.z, 1.5, 0.10, 0.22, Math.atan2(-pl.hz, pl.hx), [3.0, 2.9, 2.6]);
      }
    }
    for (const s of [a, b]) {                                         // zamknięcia boków
      const p0 = fromTrack(s, lp), p1 = fromTrack(s, lt), kier = s === a ? -1 : 1, sg = p0.hx * kier;
      gladkie.czworokat([{ x: p0.x, y: yP - 0.35, z: p0.z }, { x: p1.x, y: yT - 0.35, z: p1.z }, { x: p1.x, y: yT + 0.3, z: p1.z }, { x: p0.x, y: yP + 0.55, z: p0.z }],
        [sg, 0, 0], linKolor('#7c838a'));
    }
  }

  Kibice.buduj(root, miejsca, kl);
  Flagi.buduj(root, kl);

  // --- maszty oświetleniowe ---
  const krat = new THREE.MeshBasicMaterial({ color: 0x6d757d });
  const glowice = [];
  lampyMasztow.length = 0;
  Swiatlo.maszty.forEach(ms => {
    const { x, z } = ms, kat = Math.atan2(-x, -z);
    for (let i = 0; i < 4; i++) {
      const m = rura(0.13, 0.22, 29, krat, 6);
      m.position.set(x + (i % 2 ? 1 : -1) * 0.8, 14.5, z + (i < 2 ? 1 : -1) * 0.8); gladkie.siatka(m);
    }
    for (let i = 0; i < 12; i++) {
      const y = 1.5 + i * 2.4;
      for (const [dx, dz, sx, sz] of [[0, 0.8, 1.6, 0.08], [0, -0.8, 1.6, 0.08], [0.8, 0, 0.08, 1.6], [-0.8, 0, 0.08, 1.6]])
        gladkie.pudlo(x + dx, y, z + dz, sx, 0.08, sz, 0, [0.16, 0.18, 0.20]);
    }
    gladkie.pudlo(x, 31, z, 8.2, 4.6, 0.7, kat, linKolor('#3d444b'));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 4.2), matWypieku('glowica', { map: texLamp(), color: new THREE.Color(5.2, 5.0, 4.6), vertexColors: false, fog: false }));
    p.position.set(x + Math.sin(kat) * 0.4, 31, z + Math.cos(kat) * 0.4); p.rotation.order = 'YXZ'; p.rotation.set(0.22, kat, 0);
    glowice.push(p); root.add(p);
    const A = Swiatlo.LAMPA, l = new THREE.PointLight(new THREE.Color(A.r, A.g, A.b), A.moc, A.zasieg, 1);
    l.position.set(ms.lx, ms.ly, ms.lz); root.add(l); lampyMasztow.push(l);
    Jupitery.dodaj(root, null, x, z);
  });
  scalSiatki(root, glowice, {});

  // --- wieża sędziowska: oszklona kabina z zapalonym światłem ---
  {
    const kat = 0, h = yTrybun(TRK.START_S + 8), przod = wieza.z > 0 ? -1.93 : 1.93;
    gladkie.pudlo(wieza.x, 5 + h, wieza.z, 3.0, 10, 3.0, kat, linKolor('#7d828a'), zas);
    gladkie.pudlo(wieza.x, 9.0 + h, wieza.z, 5.4, 0.3, 4.2, kat, linKolor('#c9cdd2'), zas);
    gladkie.pudlo(wieza.x, 11.6 + h, wieza.z, 5.6, 0.3, 4.4, kat, linKolor('#c9cdd2'), zas);
    swiecace.pudlo(wieza.x, 10.3 + h, wieza.z, 5.0, 2.3, 3.8, kat, [0.85, 0.66, 0.40]);
    for (let i = -2; i <= 2; i++) gladkie.pudlo(wieza.x + i * 1.24, 10.3 + h, wieza.z + przod, 0.09, 2.3, 0.09, 0, linKolor('#2a2e33'));
  }
  budujTelebim(root, gladkie);

  dodaj(beton.gotowe(matWypieku('beton', { map: texBeton() })), 6);
  dodaj(gladkie.gotowe(matWypieku('gladkie', {})), 3);
  dodaj(krzesla.gotowe(matWypieku('krzesla', { map: texKrzeslo(), alphaTest: 0.5, side: THREE.DoubleSide })), 5);
  dodaj(rekl.gotowe(matWypieku('reklamy', { map: texReklam() })), 1);
  dodaj(swiecace.gotowe(matWypieku('swiecace', {})), 3);
}

/* ---------- TELEBIM w drugim łuku ---------- */
const Telebim = { plotno: null, tex: null, stan: '' };
function budujTelebim(root, w) {
  const s = TRK.SEG2 - Math.PI * TRK.R * 0.5, p = fromTrack(s, TRK.HW + 21), kat = Math.atan2(-p.x, -p.z);
  for (const o of [-4, 4]) w.pudlo(p.x + Math.cos(kat) * o, 8, p.z - Math.sin(kat) * o, 0.5, 16, 0.5, kat, linKolor('#5a6168'));
  w.pudlo(p.x, 16.6, p.z, 12.6, 7.0, 0.7, kat, linKolor('#1b1e22'));
  if (!Telebim.tex) {
    Telebim.plotno = plotno(256, 128); Telebim.tex = texZPlotna(Telebim.plotno, false);
    Telebim.mat = new THREE.MeshBasicMaterial({ map: Telebim.tex, color: new THREE.Color(1.9, 1.9, 1.9) });
  }
  const e = new THREE.Mesh(new THREE.PlaneGeometry(12, 6.3), Telebim.mat);
  e.position.set(p.x + Math.sin(kat) * 0.4, 16.6, p.z + Math.cos(kat) * 0.4); e.rotation.y = kat;
  root.add(e);
  Telebim.stan = ''; rysujTelebim([]);
}
// wiersze: [{ kol, nazwa }] — kolejność na torze; malujemy tylko, gdy się zmieni
function rysujTelebim(wiersze) {
  const stan = wiersze.map(w => w.nazwa).join('|') || 'start';
  if (!Telebim.tex || stan === Telebim.stan) return;
  Telebim.stan = stan;
  const x = Telebim.plotno.getContext('2d'), font = q => `700 ${q}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`;
  x.fillStyle = '#071021'; x.fillRect(0, 0, 256, 128);
  if (!wiersze.length) {
    x.fillStyle = '#c5281f'; x.fillRect(0, 88, 256, 10);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic ' + font(52);
    x.fillText('ŻUŻEL 2K27', 128, 52);
  } else wiersze.slice(0, 4).forEach((w, i) => {
    x.fillStyle = i % 2 ? '#0c1930' : '#102344'; x.fillRect(0, i * 32, 256, 31);
    x.fillStyle = w.kol; x.fillRect(34, i * 32 + 6, 20, 20);
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = font(25);
    x.fillText(i + 1, 12, i * 32 + 17); x.fillText(w.nazwa, 66, i * 32 + 17);
  });
  x.fillStyle = 'rgba(0,0,0,.22)';                 // raster diod
  for (let i = 0; i < 128; i += 2) x.fillRect(0, i, 256, 0.8);
  Telebim.tex.needsUpdate = true;
}
