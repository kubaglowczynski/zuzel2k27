/* =====================================================================
   ŻUŻLOWIEC

   Ciało: modele/zuzlowiec.glb — lekka siatka ze szkieletem, z fałdami
   kombinezonu i butami żużlowymi (stalowa płyta pod lewym). Kask z daszkiem
   i goglami powstaje tutaj, z funkcji. Kombinezon malujemy na zwykłej kanwie:
   siatka ma układ UV rozpięty w centymetrach ciała, więc napis narysowany
   prosto wychodzi prosto także na zawodniku.
   ===================================================================== */
const Malowanie = {
  CZCIONKA: '"Barlow Condensed", "Arial Narrow", Arial, sans-serif',
  hx(h) { const s = String(h).replace('#', ''); return [0, 2, 4].map(i => parseInt(s.substr(i, 2), 16)); },
  mieszaj(h, z, k) { const a = this.hx(h); return 'rgb(' + a.map((v, i) => Math.round(v + (z[i] - v) * k)).join() + ')'; },
  ciemniej(h, k) { return this.mieszaj(h, [6, 8, 14], 1 - k); },
  jasniej(h, k) { return this.mieszaj(h, [255, 255, 255], k); },
  jasnosc(h) { const a = this.hx(h); return (0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]) / 255; },
  kontrast(h) { return this.jasnosc(h) > 0.52 ? '#12151b' : '#f7f7f4'; },
  tekst(x, t, cx, cy, wys, kol, waga, st) {
    x.save(); x.translate(cx, cy); if (st && st.kat) x.rotate(st.kat); if (st && st.skos) x.transform(1, 0, -st.skos, 1, 0, 0);
    x.font = `${waga || 700} ${wys}px ${this.CZCIONKA}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (st && st.obrys) { x.strokeStyle = st.obrys; x.lineWidth = wys * 0.14; x.lineJoin = 'round'; x.strokeText(t, 0, wys * 0.04); }
    x.fillStyle = kol; x.fillText(t, 0, wys * 0.04); x.restore();
  },
  prost(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); },
  // napis sponsora o zadanej szerokości; obr: tabliczka pod spodem, znak: kolor godła
  nalepka(x, t, cx, cy, szer, st) {
    st = st || {};
    x.save(); x.translate(cx, cy); if (st.kat) x.rotate(st.kat);
    x.font = `800 100px ${this.CZCIONKA}`; const w0 = x.measureText(t).width, ma = st.znak ? 0.95 : 0;
    const wys = szer / (w0 / 100 + ma + (st.obr ? 0.5 : 0));
    if (st.obr) { x.fillStyle = st.obr; this.prost(x, -szer / 2, -wys * .62, szer, wys * 1.24, wys * .22); x.fill(); }
    if (st.znak) { const r = wys * .40, gx = -szer / 2 + r + (st.obr ? wys * .2 : 0); x.fillStyle = st.znak; x.beginPath(); x.arc(gx, 0, r, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(gx - r * .1, -r * .7); x.lineTo(gx + r * .5, -r * .1); x.lineTo(gx + r * .05, 0); x.lineTo(gx + r * .3, r * .7); x.lineTo(gx - r * .5, r * .05); x.lineTo(gx - r * .05, -r * .05); x.fill(); }
    this.tekst(x, t, st.znak ? wys * ma / 2 : 0, 0, wys, st.kol || '#fff', 800, { skos: st.skos === undefined ? .12 : st.skos });
    x.restore();
  },
  plytka(x, cx, cy, w, h, o) { x.fillStyle = '#f3f3ef'; this.prost(x, cx - w / 2, cy - h / 2, w, h, h * .16); x.fill(); x.strokeStyle = o.lamowka; x.lineWidth = h * .05; this.prost(x, cx - w / 2 + h * .06, cy - h / 2 + h * .06, w - h * .12, h - h * .12, h * .12); x.stroke(); },
  kolowy(x, cx, cy, r) { x.save(); x.strokeStyle = x.fillStyle; x.lineWidth = r * .24; x.beginPath(); x.arc(cx, cy, r * .86, 0, 7); x.stroke(); x.lineWidth = r * .13; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + r * .8 * Math.cos(a), cy + r * .8 * Math.sin(a)); x.stroke(); } x.beginPath(); x.arc(cx, cy, r * .26, 0, 7); x.fill(); x.restore(); },
  los(z) { let s = (z * 7919 + 13) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; },
  // zachlapania z toru, gęstsze u dołu; k — siła
  brud(x, w, h, ile, k, ziarno, od) {
    const L = this.los(ziarno || 1); od = od || 0;
    for (let i = 0; i < ile; i++) { const v = od + (1 - od) * Math.pow(L(), .6), r = (.35 + L() * L() * L() * 3.2) * Math.min(520, w, h) / 420 * 1.5; x.fillStyle = `rgba(${96 + L() * 40 | 0},${72 + L() * 28 | 0},${50 + L() * 18 | 0},${(.25 + .5 * L()) * k})`; x.beginPath(); x.ellipse(L() * w, v * h, r * (1 + L()), r, L() * 3, 0, 7); x.fill(); }
    const g = x.createLinearGradient(0, od * h, 0, h); g.addColorStop(0, 'rgba(112,84,58,0)'); g.addColorStop(1, `rgba(112,84,58,${.42 * k})`); x.fillStyle = g; x.fillRect(0, od * h, w, h);
    x.lineWidth = 1; for (let i = 0; i < ile / 9; i++) { x.strokeStyle = `rgba(255,255,255,${.10 * k * L()})`; const a = L() * w, b = L() * h; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (L() - .5) * w * .12, b + (L() - .5) * h * .05); x.stroke(); }
  },
  // barwy zawodnika uzupełnione o wartości pochodne
  barwy(o) { const q = Object.assign({ baza: '#15171c', akcent: '#1450c8', lamowka: '#d3202b', kask: '#1450c8', numer: 7, nazwisko: 'RYDZ', ziarno: 1 }, o); if (this.jasnosc(q.lamowka) < .12) q.lamowka = '#8a9099';
    // lamówka zlewająca się z barwą główną: biała albo czerwona
    if (this.blisko(q.lamowka, q.akcent)) q.lamowka = this.jasnosc(q.akcent) > .5 ? '#d3202b' : '#f2f2ee';
    return q; },
  blisko(a, b) { const f = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), p = f(a), q = f(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 90; }
};

const Zuzlowiec = (() => {
  const UKL = { przod: [0, 0, .36, .456], tyl: [.36, 0, .36, .456], rL: [.73, 0, .255, .255], rP: [.73, .257, .255, .255], nL: [0, .52, .31, .44], nP: [.315, .52, .31, .44],
    gL: [.64, .53, .17, .15], gP: [.82, .53, .17, .15], bL: [.64, .70, .17, .29], bP: [.82, .70, .17, .29], szyja: [0, .47, .3, .04] };

  function malujKombinezon(o, R) {
    const F = Malowanie, c = document.createElement('canvas'); c.width = c.height = R; const x = c.getContext('2d');
    x.fillStyle = o.baza; x.fillRect(0, 0, R, R);
    const pole = (k, w, h, f) => { const q = UKL[k], z = .004 * R; x.save(); x.beginPath(); x.rect(q[0] * R - z, q[1] * R - z, q[2] * R + 2 * z, q[3] * R + 2 * z); x.clip(); x.translate(q[0] * R, q[1] * R); x.scale(q[2] * R / w, q[3] * R / h); f(w, h); x.restore(); };
    const wiel = (kol, q) => { x.fillStyle = kol; x.beginPath(); q.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); };
    const linia = (kol, g, q) => { x.strokeStyle = kol; x.lineWidth = g; x.lineJoin = x.lineCap = 'round'; x.beginPath(); q.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); };
    const T = (x0, y) => [300 + x0 * 10, (158 - y) * 10];
    const A = o.akcent, L = o.lamowka, B = '#f2f2ee', Az = F.ciemniej(A, .6), kA = F.kontrast(A), szary = F.jasniej(o.baza, .10);

    pole('przod', 600, 760, () => {
      for (const s of [-1, 1]) {
        wiel(szary, [T(s * 8, 150), T(s * 20, 146), T(s * 20, 139), T(s * 13, 141)]);
        wiel(A, [T(s * 14.5, 128), T(s * 24, 132), T(s * 24, 84), T(s * 12, 84), T(s * 13, 104), T(s * 15.5, 116)]);
        wiel(Az, [T(s * 16.5, 118), T(s * 24, 122), T(s * 24, 100), T(s * 14.5, 100)]);
        linia(L, 6, [T(s * 6.5, 149), T(s * 12.5, 141), T(s * 14, 134), T(s * 14.5, 128), T(s * 15.5, 116), T(s * 13, 104), T(s * 12, 84)]);
        linia(L, 5, [T(s * 12.5, 141), T(s * 24, 138.5)]);
        F.nalepka(x, s > 0 ? 'MROZY' : 'KUFLOWE', ...T(s * 14.5, 144), 70, { kol: '#fff', kat: s * .16 });
      }
      wiel(A, [T(-12, 158), T(12, 158), T(8, 150.3), T(0, 147.5), T(-8, 150.3)]); linia(L, 5, [T(-9, 150.6), T(0, 147.3), T(9, 150.6)]);
      F.tekst(x, 'KRZEMIEŃ', ...T(4.6, 151.6), 17, kA, 700); F.tekst(x, 'ZĄBEK', ...T(-4.6, 151.6), 17, kA, 700);
      linia('#000', 7, [T(0, 148), T(0, 86)]); linia('#4a4e55', 2, [T(0, 148), T(0, 86)]);
      // białe pole na piersi
      x.fillStyle = A; F.prost(x, ...T(-12.2, 140.6), 244, 156, 12); x.fill(); x.fillStyle = B; F.prost(x, ...T(-11.4, 139.8), 228, 140, 7); x.fill();
      x.fillStyle = '#15181e'; F.kolowy(x, ...T(-7.2, 133), 31);
      F.tekst(x, 'METANOL', ...T(3.4, 134.6), 47, F.jasnosc(A) > .6 ? '#17306b' : A, 800, { skos: .14 }); F.tekst(x, '500', ...T(3.4, 129.6), 45, L, 800, { skos: .14 }); linia(L, 5, [T(-3, 131.9), T(10, 131.9)]);
      F.nalepka(x, 'SZPRYCHA', ...T(0, 119.6), 238, { kol: '#fff', znak: L, skos: 0 });
      F.tekst(x, 'HURTOWNIA CZĘŚCI', ...T(3, 114.6), 21, '#cfd4da', 700);
      F.nalepka(x, 'OLEJ KRZEMIEŃ', ...T(0, 109.4), 190, { kol: '#fff', obr: L });
      wiel('#0b0c0f', [T(-24, 105), T(24, 105), T(24, 101), T(-24, 101)]); F.plytka(x, ...T(0, 103), 64, 34, o);
      F.brud(x, 600, 760, 150, .55, o.ziarno + 31, .1);
    });
    pole('tyl', 600, 760, () => {
      const t = (a, y) => [300 - a * 10, (158 - y) * 10];
      for (const s of [-1, 1]) {
        wiel(A, [t(s * 15, 132), t(s * 24, 136), t(s * 24, 84), t(s * 11, 84), t(s * 13, 104)]); wiel(B, [t(s * 15.6, 139), t(s * 24, 143), t(s * 24, 130), t(s * 16, 127)]);
        linia(L, 6, [t(s * 7, 151), t(s * 14.6, 142), t(s * 15, 128), t(s * 13, 104), t(s * 10.5, 84)]);
      }
      wiel(A, [t(-12, 158), t(12, 158), t(8, 150), t(-8, 150)]); linia(L, 5, [t(-9, 150), t(9, 150)]);
      F.tekst(x, String(o.nazwisko).toUpperCase(), ...t(0, 144.6), Math.min(54, 330 / Math.max(3, String(o.nazwisko).length) * 1.55), '#fff', 800);
      // numer na barwnym polu
      x.fillStyle = L; F.prost(x, ...t(13.2, 141), 264, 272, 14); x.fill(); x.fillStyle = B; F.prost(x, ...t(12.8, 140.6), 256, 264, 12); x.fill(); x.fillStyle = A; F.prost(x, ...t(12.1, 139.9), 242, 250, 8); x.fill();
      F.tekst(x, String(o.numer), ...t(0, 127.4), String(o.numer).length > 2 ? 150 : 215, kA, 800, { skos: .08 });
      F.nalepka(x, 'KUFLOWE', ...t(0, 109.6), 170, { kol: '#fff', znak: L });
      wiel('#0b0c0f', [t(-24, 105.5), t(24, 105.5), t(24, 101), t(-24, 101)]); x.fillStyle = A; F.kolowy(x, ...t(0, 103), 26);
      F.nalepka(x, 'MROZY I SYN', ...t(0, 95.5), 176, { kol: '#fff', obr: L });
      F.brud(x, 600, 760, 220, .7, o.ziarno + 32, .1);
    });
    for (const k of ['rL', 'rP']) pole(k, 500, 510, () => {
      const w = 500, m = k === 'rL' ? 1 : -1, X = a => 250 + m * a;                 // a>0: ku tyłowi
      wiel(szary, [[0, 0], [w, 0], [w, 34], [0, 34]]);
      wiel(A, [[X(-70), 30], [X(120), 30], [X(105), 190], [X(60), 250], [X(-40), 250], [X(-75), 170]]);
      wiel(B, [[X(60), 30], [X(120), 30], [X(105), 190], [X(60), 250], [X(40), 150]]);
      linia(L, 6, [[X(-70), 30], [X(-75), 170], [X(-40), 250], [X(60), 250], [X(105), 190], [X(120), 30]]); linia(L, 5, [[0, 34], [w, 34]]);
      F.nalepka(x, 'MROZY', X(-8), 78, 84, { kol: kA }); F.nalepka(x, 'KUFLOWE', X(-14), 128, 88, { kol: '#fff', obr: '#12151b' }); F.nalepka(x, 'ZĄBEK', X(-12), 178, 78, { kol: kA, znak: L });
      x.fillStyle = '#0c0d10'; F.prost(x, 165, 262, 170, 78, 26); x.fill(); x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = 3; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(180, 278 + i * 15); x.lineTo(320, 278 + i * 15); x.stroke(); }
      wiel(B, [[70, 352], [430, 352], [430, 446], [70, 446]]); linia(L, 7, [[0, 352], [w, 352]]); linia(L, 7, [[0, 446], [w, 446]]);
      F.nalepka(x, 'KRZEMIEŃ', X(-20), 400, 170, { kol: L }); x.fillStyle = '#15181e'; F.kolowy(x, X(110), 400, 30);
      wiel(Az, [[0, 450], [w, 450], [w, 510], [0, 510]]);
      F.brud(x, 500, 510, 130, .55, o.ziarno + 40);
    });
    for (const k of ['nL', 'nP']) pole(k, 620, 880, () => {
      const m = k === 'nL' ? -1 : 1, X = a => 310 + m * a;                          // a>0: ku przodowi
      wiel(A, [[X(-60), 0], [X(48), 0], [X(52), 330], [X(66), 640], [X(-80), 640], [X(-66), 330]]);
      wiel(B, [[X(-60), 0], [X(-8), 0], [X(-14), 200], [X(-64), 300]]);
      wiel(L, [[X(-70), 420], [X(56), 400], [X(62), 520], [X(-76), 540]]); wiel(Az, [[X(-76), 540], [X(62), 520], [X(66), 640], [X(-80), 640]]);
      for (const q of [[[X(48), 0], [X(52), 330], [X(66), 640]], [[X(-60), 0], [X(-66), 330], [X(-80), 640]]]) linia(L, 7, q);
      F.nalepka(x, 'METANOL', X(18), 190, 190, { kol: kA, kat: m * -Math.PI / 2 }); F.nalepka(x, 'KUFLOWE', X(-4), 365, 112, { kol: kA }); x.fillStyle = '#fff'; F.kolowy(x, X(-6), 462, 36); F.nalepka(x, 'MROZY', X(-6), 580, 100, { kol: '#fff' });
      // napisy na udzie i białe pole kolana z przodu
      F.nalepka(x, 'SZPRYCHA', X(112), 130, 104, { kol: '#fff', znak: L }); F.nalepka(x, 'ZĄBEK', X(116), 188, 84, { kol: '#ff8a2a' }); F.nalepka(x, 'KRZEMIEŃ', X(118), 240, 92, { kol: '#fff' });
      const kx = X(155); x.fillStyle = L; x.fillRect(kx - 92, 348, 184, 196); x.fillStyle = B; x.fillRect(kx - 92, 362, 184, 168); x.fillStyle = '#15181e'; F.kolowy(x, kx, 418, 42); F.nalepka(x, 'KUFLOWE', kx, 494, 140, { kol: '#15181e' });
      x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; for (const y of [386, 446, 510]) { x.beginPath(); x.moveTo(kx - 90, y); x.quadraticCurveTo(kx, y + 9, kx + 90, y); x.stroke(); }
      wiel(A, [[X(66), 640], [X(-80), 640], [X(-70), 720], [X(50), 720]]); wiel(o.baza, [[0, 726], [620, 726], [620, 880], [0, 880]]); for (const q of [[[X(66), 640], [X(50), 722]], [[X(-80), 640], [X(-70), 722]], [[X(50), 722], [X(-70), 722]]]) linia(L, 6, q);
      F.nalepka(x, 'SZPRYCHA', kx - m * 6, 668, 218, { kol: '#dfe6ee', kat: m * -Math.PI / 2 }); F.nalepka(x, 'ZĄBEK', kx - m * 58, 650, 150, { kol: L, kat: m * -Math.PI / 2 });
      F.nalepka(x, 'KRZEMIEŃ', X(-8), 778, 120, { kol: '#fff' }); wiel('#0a0b0d', [[0, 828], [620, 828], [620, 880], [0, 880]]);
      wiel('#0c0d10', [[X(-250), 0], [X(-130), 0], [X(-150), 300], [X(-270), 300]]);        // wzmocnienie na siedzeniu
      F.brud(x, 620, 880, 330, .85, o.ziarno + (m > 0 ? 51 : 57), .15);
    });
    for (const k of ['gL', 'gP']) pole(k, 170, 150, () => {
      x.fillStyle = A; x.fillRect(0, 0, 85, 150); x.fillStyle = F.ciemniej(A, .34); x.fillRect(85, 0, 85, 150);
      x.fillStyle = Az; x.fillRect(0, 0, 14, 150); x.fillStyle = kA; F.kolowy(x, 30, 72, 9); F.tekst(x, 'KUFLOWE', 40, 95, 11, kA, 800);
      x.fillStyle = F.ciemniej(A, .75); for (let i = 0; i < 4; i++) { F.prost(x, 44, 26 + i * 25, 15, 17, 5); x.fill(); } F.brud(x, 170, 150, 40, .45, o.ziarno + 60);
    });
    for (const k of ['bL', 'bP']) pole(k, 170, 290, () => {
      const m = k === 'bL' ? -1 : 1, X = a => 85 + m * a;
      const Y = y => (17.5 - y) * 14.5;                                                 // centymetry nad torem -> kanwa
      x.fillStyle = '#141518'; x.fillRect(0, 0, 170, 290);
      wiel(B, [[X(-20), 0], [X(22), 0], [X(28), Y(7)], [X(6), Y(4.5)], [X(-12), Y(6)]]); F.nalepka(x, 'KUFLOWE', X(4), Y(11.5), 40, { kol: '#15181e' });
      for (const y of [13.6, 10.6, 7.6]) { x.fillStyle = '#0a0b0c'; x.fillRect(X(26) - 34, Y(y) - 11, 68, 20); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(X(26) - 34, Y(y) - 12, 68, 2.4); x.fillStyle = '#b9bec4'; x.fillRect(X(20) - 5, Y(y) - 7, 10, 12); }
      wiel('#3d4148', [[X(40), Y(5.6)], [X(14), Y(4.4)], [X(10), Y(1.4)], [X(85), Y(1.4)], [X(85), Y(5.6)]]); linia('rgba(0,0,0,.8)', 3, [[X(40), Y(5.6)], [X(14), Y(4.4)], [X(10), Y(1.4)]]);
      wiel('#2b2e33', [[X(-85), Y(8)], [X(-34), Y(7)], [X(-22), Y(1.4)], [X(-85), Y(1.4)]]); linia('rgba(0,0,0,.8)', 3, [[X(-34), Y(7)], [X(-22), Y(1.4)]]);
      x.strokeStyle = 'rgba(255,255,255,.18)'; x.setLineDash([4, 3]); x.lineWidth = 1.4; x.beginPath(); x.moveTo(X(-19), Y(1.8)); x.lineTo(X(-31), Y(6.6)); x.stroke(); x.beginPath(); x.moveTo(X(13), Y(1.8)); x.lineTo(X(17), Y(4)); x.lineTo(X(41), Y(5.1)); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#4c4034'; x.fillRect(0, Y(1.4), 170, 290); x.fillStyle = '#2a221b'; for (let i = 0; i < 22; i++) x.fillRect(i * 8, Y(.4), 3, 60);
      // zaschnięty żużel od podeszwy w górę, nierówną granicą
      for (let q = 0; q < 3; q++) { x.fillStyle = `rgba(${150 - q * 12},${124 - q * 12},${94 - q * 10},.34)`; x.beginPath(); x.moveTo(0, 290); for (let i = 0; i <= 17; i++) x.lineTo(i * 10, Y(2.6 + q * .9 + 1.6 * Math.sin(i * 1.9 + q * 2) * Math.sin(i * .7 + q))); x.lineTo(170, 290); x.fill(); }
      F.brud(x, 170, 290, 900, .8, o.ziarno + 70, .15);
    });
    pole('szyja', 300, 40, () => { x.fillStyle = '#101216'; x.fillRect(0, 0, 300, 40); });
    x.fillStyle = '#c3c8cd'; x.fillRect(.6145 * R, .972 * R, .024 * R, .028 * R);
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  }

  /* ---------- kask ---------- */
  function malujKask(o, R) {
    const F = Malowanie, c = document.createElement('canvas'); c.width = c.height = R; const x = c.getContext('2d'), K = o.kask;
    const u = a => (a / 6.2832 + .5) * R, h = v => v * .70 * R;               // a: kąt wokół głowy (0 = twarz), v: od czubka w dół
    const g = x.createLinearGradient(0, 0, 0, h(1)); g.addColorStop(0, F.jasniej(K, .10)); g.addColorStop(.6, K); g.addColorStop(1, F.ciemniej(K, .7)); x.fillStyle = g; x.fillRect(0, 0, R, h(1));
    const wiel = (kol, q) => { for (const s of [-1, 1]) { x.fillStyle = kol; x.beginPath(); q.forEach((p, i) => i ? x.lineTo(u(p[0] * s), h(p[1])) : x.moveTo(u(p[0] * s), h(p[1]))); x.closePath(); x.fill(); } };
    const jasny = F.jasnosc(K) > .5, pas = jasny ? '#1a1d23' : '#f4f4f2', cien = F.ciemniej(K, .55);
    wiel(cien, [[.35, .12], [1.5, .34], [2.7, .30], [3.15, .20], [3.15, .30], [2.6, .42], [1.5, .46], [.6, .30]]);
    wiel(pas, [[.42, .13], [1.5, .325], [2.6, .285], [2.6, .30], [1.5, .35], [.5, .17]]);
    wiel(pas, [[1.25, .78], [2.3, .62], [2.9, .66], [2.9, .69], [2.3, .67], [1.3, .84]]);
    // dolna część i szczęka czarne
    wiel('#15171b', [[0, .72], [.75, .74], [1.25, .72], [1.75, .84], [2.2, 1], [0, 1]]);
    wiel('#2a2e35', [[.30, .80], [.95, .80], [1.15, .86], [.6, .93], [.34, .93]]);
    for (const s of [-1, 1]) { F.nalepka(x, 'KUFLOWE', u(s * 1.78), h(.755), .125 * R, { kol: '#fff', obr: o.lamowka }); F.nalepka(x, 'METANOL', u(s * 2.35), h(.36), .13 * R, { kol: jasny ? '#1a1d23' : '#fff' }); F.tekst(x, 'KRZEMIEŃ', u(s * .72), h(.865), .021 * R, '#cfd4da', 800); }
    for (const b of [0, R]) { x.save(); F.tekst(x, String(o.numer), b, h(.52), .115 * R, F.kontrast(K), 800); x.restore(); }
    F.brud(x, R, h(1), 120, .35, o.ziarno + 80, .3);
    // daszek
    x.save(); x.translate(0, .70 * R); x.beginPath(); x.rect(0, 0, .5 * R, .3 * R); x.clip(); x.fillStyle = K; x.fillRect(0, 0, .5 * R, .3 * R);
    x.fillStyle = cien; for (const s of [.09, .41]) { x.beginPath(); x.moveTo(s * R - .03 * R, 0); x.lineTo(s * R + .03 * R, 0); x.lineTo((s < .2 ? s + .05 : s - .05) * R, .3 * R); x.fill(); }
    x.fillStyle = pas; x.fillRect(0, .275 * R, .5 * R, .010 * R); F.nalepka(x, 'SZPRYCHA', .25 * R, .20 * R, .19 * R, { kol: '#fff', obr: '#15171b' }); F.brud(x, .5 * R, .3 * R, 50, .4, o.ziarno + 81); x.restore();
    // pasek gogli
    x.fillStyle = '#111317'; x.fillRect(.5 * R, .70 * R, .5 * R, .12 * R); for (let i = 0; i < 4; i++) F.tekst(x, i % 2 ? 'KUFLOWE' : 'MROZY', (.565 + i * .125) * R, .76 * R, (i % 2 ? .032 : .042) * R, i % 2 ? o.akcent : '#f4f4f2', 800);
    x.fillStyle = '#fff'; x.fillRect(.985 * R, .985 * R, R, R);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  }

  const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // powierzchnia skorupy: a — kąt wokół głowy (0 = przód), f — kąt od czubka
  function skorupa(a, f, d) {
    const ca = Math.cos(a), sa = Math.sin(a), y0 = Math.cos(f), rf = f < 1.571 ? Math.pow(Math.sin(f), .90) : 1 - .30 * Math.pow((f - 1.571) / .9, 2);
    const przod = Math.max(0, ca), szcz = sm(1.42, 2.02, f) * Math.pow(przod, 2.2);
    const w = .1235 * (1 - .10 * szcz), pr = ca > 0 ? .138 + .074 * szcz : .150;
    let x = w * rf * sa, z = pr * rf * ca, y = y0 > 0 ? .138 * y0 : .158 * y0;
    const gr = (1 - sm(1.0, 1.45, f)) * sm(.12, .5, f);                            // dwa przetłoczenia na czaszy
    const q = d + gr * (.0045 * Math.exp(-Math.pow((Math.abs(x) - .046) / .012, 2)) - .003 * Math.exp(-Math.pow(x / .018, 2)));
    const n = Math.hypot(x / w / w, y / .02, z / pr / pr) || 1; x += q * x / w / w / n; y += q * y / .02 / n; z += q * z / pr / pr / n;
    return [x, y, z];
  }
  const fZy = y => Math.acos(Math.max(-1, Math.min(1, y > 0 ? y / .138 : y / .158)));
  const dolF = a => { const c = Math.cos(a); return c > 0 ? 2.12 + .33 * Math.pow(c, 1.5) : 2.12 - .16 * c * c; };   // dolna krawędź: broda nisko, kark wyżej
  // zarys otworu na twarz, t: 0..2π, k — skala
  const otwor = (t, k) => { const c = Math.cos(t), s = Math.sin(t), e = .74; const a = 1.06 * k * Math.sign(c) * Math.pow(Math.abs(c), e); let y = .051 * k * Math.sign(s) * Math.pow(Math.abs(s), e) + .004; if (s < 0) y += .020 * Math.exp(-a * a / .045) * Math.abs(s); return [a, y]; };

  function budujKask(o, R) {
    const B = new Bryla(o.gestosc), k = kolorLin;
    const lak = { k: [1, 1, 1], r: .16, m: 0 }, mat = { k: k('#14161a'), r: .55, m: 0 }, guma = { k: k('#0d0e10'), r: .75, m: 0 }, ram = { k: k('#ecebe6'), r: .34, m: 0 }, wne = { k: k('#050506'), r: .95, m: 0 }, stal = { k: k('#c9cdd2'), r: .3, m: 1 }, pasek = { k: [1, 1, 1], r: .8, m: 0 };
    const NU = 56, NV = 30, b = B.i.length;
    B.pow(NU, NV, (u, v) => { const a = (u - .5) * 6.2832; return skorupa(a, Math.max(.0001, v * dolF(a)), 0); }, (u, v, p) => lak, { odwroc: true, uv: (u, v) => [u, 1 - v * .70] });
    // wycięcie otworu: usuwamy trójkąty leżące w całości w środku
    const wOtw = i => { const x = B.p[i * 3], y = B.p[i * 3 + 1], z = B.p[i * 3 + 2]; if (z < 0) return false; const a = Math.abs(Math.atan2(x / .1235, z / .15)) / 1.0, q = (y - .004) / (y > .004 ? .046 : .045); return Math.pow(a, 2.7) + Math.pow(Math.abs(q), 2.7) < 1; };
    const I = B.i.splice(b); for (let i = 0; i < I.length; i += 3) if (!(wOtw(I[i]) && wOtw(I[i + 1]) && wOtw(I[i + 2]))) B.i.push(I[i], I[i + 1], I[i + 2]);
    B.pow(20, 12, (u, v) => { const a = (u - .5) * 6.2832; return skorupa(a, Math.max(.0001, v * dolF(a) * .985), -.014); }, wne, { odwroc: true });
    B.pow(28, 1, (u, v) => { const a = (u - .5) * 6.2832; return skorupa(a, dolF(a), v * -.016); }, guma, { odwroc: true });
    const obw = (k2, d, n) => Array.from({ length: n }, (_, i) => { const [a, y] = otwor(i / n * 6.2832, k2); return skorupa(a, fZy(y), d); });
    B.rurka(obw(1.02, .0005, 40), .0052, guma, { seg: 6, dl: 72, petla: true, napiecie: .5 });
    B.rurka(obw(.90, .0015, 40), .0072, guma, { seg: 6, dl: 72, petla: true, napiecie: .5 });
    B.rurka(obw(.835, .0050, 40), .0062, ram, { seg: 7, dl: 72, petla: true, napiecie: .5 });
    // szyba: lustrzana, bursztynowa
    B.pow(22, 10, (u, v) => { const t = u * Math.PI, g = otwor(t, .81), d = otwor(-t, .81), a = g[0], y = g[1] + (d[1] - g[1]) * v; return skorupa(a, fZy(y), .0035 + .004 * Math.sin(v * Math.PI)); },
      (u, v) => { const q = v; return { k: [.62 - .34 * q, .34 - .19 * q, .10 - .02 * q], r: .07, m: .92 }; }, {});
    // pasek gogli dookoła skorupy
    for (const s of [-1, 1]) B.pow(16, 2, (u, v) => { const a = s * (.98 + u * 2.17), sz = .015 + .004 * Math.min(1, u * 5); return skorupa(a, fZy(.006 + sz * (1 - 2 * v)), .0035 + .0015 * (1 - Math.abs(2 * v - 1))); }, pasek, { odwroc: s < 0 ? false : true, uv: (u, v) => [.5 + .5 * (s > 0 ? u : 1 - u), 1 - (.705 + .11 * v)] });
    for (const s of [-1, 1]) { const p = skorupa(s * 1.0, fZy(.006), .006); B.kostka(p, [s * .003, 0, -.004], [0, .015, 0], [.006 * s, 0, .003], guma, .001); }
    // wlot powietrza na szczęce
    B.pow(12, 4, (u, v) => { const a = (u - .5) * .62, f = 1.96 + v * .30; return skorupa(a, f, .0045 * Math.sin(v * Math.PI) + .003); }, (u, v) => mat, { odwroc: true });
    for (let i = 0; i < 3; i++) B.rurka([skorupa(-.24 + i * .02, 2.02 + i * .085, .008), skorupa(0, 2.02 + i * .085, .011), skorupa(.24 - i * .02, 2.02 + i * .085, .008)], .0032, i === 1 ? { k: k(o.akcent), r: .3, m: 0 } : ram, { seg: 5, dl: 10 });
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) B.rurka([skorupa(s * (.50 + i * .05), 2.0 + i * .12, .002), skorupa(s * (.86 + i * .02), 1.93 + i * .12, .002)], .0034, guma, { seg: 5 });
    // daszek: wygięta płyta z uniesionym środkiem
    const das = d => (u, v) => { const q = u * 2 - 1, a = q * .98, w = skorupa(a, fZy(.098 - .030 * q * q), .006); const L = .120 * (1 - .40 * q * q); const st = .0045 * (Math.exp(-Math.pow((Math.abs(q) - .42) / .10, 2)) - .5 * Math.exp(-q * q / .05)) * Math.sin(Math.min(1, v * 1.3) * Math.PI * .5);
      return [w[0] * (1 + .10 * v), w[1] + st + d + .012 * v - .020 * v * v - .012 * q * q * v, w[2] + L * v - .016 * (1 - v)]; };
    B.pow(24, 8, das(0), lak, { uv: (u, v) => [u * .5, 1 - (.70 + .29 * v)], odwroc: true }); B.pow(16, 4, das(-.0045), mat, {});
    B.pow(24, 1, (u, v) => { const a = das(0)(u, 1), c = das(-.0045)(u, 1); return a.map((t, i) => t + (c[i] - t) * v); }, mat, { odwroc: true });
    for (const s of [-1, 0, 1]) { const p = s ? skorupa(s * 1.02, fZy(.070), .007) : das(.001)(.5, .10); B.toczone(p, s ? [s, .15, .3] : [0, 1, .2], [[0, .003], [.007, .003], [.009, 0]], stal, 8); }
    B.zapyl(0, 9);
    const m = materialModelu({ map: malujKask(o, R), kolory: true, odbicia: 1.15 });
    const s = B.siatka(m); s.name = 'kask'; s.userData.troj = B.i.length / 3; return s;
  }

  const bazy = {};                                       // pełna i lekka siatka zawodnika
  function wczytaj(glb, faldyURL, odmiana) {
    return Promise.all([
      new Promise((ok, zle) => typeof glb === 'string' ? new THREE.GLTFLoader().load(glb, ok, undefined, zle) : new THREE.GLTFLoader().parse(glb, '', ok, zle)),
      new Promise((ok, zle) => new THREE.TextureLoader().load(faldyURL, ok, undefined, zle))
    ]).then(([g, f]) => {
      f.flipY = false; f.anisotropy = 4; let s = null; g.scene.traverse(q => { if (q.isSkinnedMesh) s = q; });
      const a = s.geometry; a.setAttribute('uvF', a.attributes.uv2); a.deleteAttribute('uv2');
      return bazy[odmiana || 'pelna'] = { scena: g.scene, faldy: f, troj: a.index.count / 3 };
    });
  }
  // zawodnik na motocyklu `rodzic`; wynik pasuje do Zawodnik3D.pozuj
  function stworz(rodzic, o) {
    const baza = bazy[o.odmiana || 'pelna'], R = o.R || 2048, klon = THREE.SkeletonUtils.clone(baza.scena); klon.scale.setScalar(0.01);
    let siatka = null; klon.traverse(q => { if (q.isSkinnedMesh) siatka = q; });
    siatka.frustumCulled = false; siatka.name = 'zawodnik';
    siatka.material = materialModelu({ map: malujKombinezon(o, R), skin: true, faldy: baza.faldy, odbicia: .8 });
    rodzic.add(klon);
    const K = {}; siatka.skeleton.bones.forEach(b => K[bezPrzedrostka(b.name)] = b);
    const z = { klon, siatka, K, spoczynek: null };
    rodzic.updateMatrixWorld(true);
    // kask: ustawiony w pozie spoczynkowej, dalej prowadzi go kość głowy
    const kask = budujKask(o, R / 2); z.kask = kask;
    const cel = new THREE.Matrix4().makeRotationX(.10).setPosition(0, 1.672, .022), M = new THREE.Matrix4().multiplyMatrices(rodzic.matrixWorld, cel);
    kask.applyMatrix4(new THREE.Matrix4().copy(K.Head.matrixWorld).invert().multiply(M)); K.Head.add(kask);
    zacisnij(z, 'Left'); zacisnij(z, 'Right');
    z.spoczynek = siatka.skeleton.bones.map(b => b.quaternion.clone());
    z.troj = baza.troj + kask.userData.troj; return z;
  }
  return { wczytaj, stworz, gotowy: odmiana => !!bazy[odmiana || 'pelna'] };
})();
