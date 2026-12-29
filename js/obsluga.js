/* =====================================================================
   OBSŁUGA ZAWODÓW

   Ludzie, bez których nie ma biegu:
     kierownik startu  ustawia zawodników pod taśmą, przy zielonym świetle
                       przechodzi za nich, a po starcie schodzi na murawę
                       i stoi tam do końca biegu,
     cztery panie      stoją przy zawodnikach z tablicami z ich numerami,
                       potem idą na murawę i siadają na krzesłach,
     wirażowi          stoją na murawie przy łukach z czerwoną chorągiewką;
                       podnoszą ją, gdy bieg zostaje przerwany.

   Przebieg odczytany z nagrania prawdziwego meczu. Każda postać to jedna
   siatka na szkielecie, a wszystkie razem mają jeden materiał i jedną
   teksturę. Ruch liczony jest z punktów: stopy stoją w miejscu, w którym
   stanęły, a kolana i łokcie wynikają z geometrii (odwrotna kinematyka).

   Układ postaci: X w lewo, Y w górę, Z do przodu, zero pod stopami.
   ===================================================================== */

/* ---------- SIATKA I SZKIELET ----------
   Ciała, ubrania i włosy powstały z otwartych danych MakeHuman (CC0) i są
   zapisane w modele/ludzie.bin (na słabym sprzęcie ludzie-lekki.bin). Tutaj
   dostają kolory, stroje malowane na płótnie i ruch. */
const Postac = (() => {
  let NR = {}, KOSCI = [];
  const RODZIC = { kreg: 'biodra', klatka: 'kreg', szyja: 'klatka', glowa: 'szyja', plat: 'drzewce', udoL: 'biodra', golL: 'udoL', stoL: 'golL', udoP: 'biodra', golP: 'udoP', stoP: 'golP' };
  for (const s of ['L', 'P']) Object.assign(RODZIC, { ['oboj' + s]: 'klatka', ['bar' + s]: 'oboj' + s, ['ram' + s]: 'oboj' + s, ['prz' + s]: 'ram' + s, ['dlon' + s]: 'prz' + s, ['pal' + s]: 'dlon' + s });
  const PISMO = '"Barlow Condensed", Arial, sans-serif';

  /* ---------- drobne bryły: tablice, chorągiewki, krzesła ---------- */
  class Siatka {
    constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.r = []; this.si = []; this.i = []; }
    w(p, n, uv, m, ao, k) {
      this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[0], uv[1]);
      this.c.push(m.k[0] * ao, m.k[1] * ao, m.k[2] * ao); this.r.push(m.r, m.m || 0); this.si.push(NR[k] || 0);
      return this.p.length / 3 - 1;
    }
    pudlo(s, w, k, m) {
      const [a, b, c] = w.map(v => v / 2);
      for (const [n, u, v] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]])
        this.plat([0, 1, 2].map(i => s[i] + n[i] * [a, b, c][i]), u.map((q, i) => q * [a, b, c][i]), v.map((q, i) => q * [a, b, c][i]), n, null, k, m);
    }
    // prostokąt: środek, połówki boków, normalna, wycinek tekstury
    plat(s, u, v, n, uv, k, m) {
      const q = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.push(this.w([0, 1, 2].map(i => s[i] + u[i] * a + v[i] * b), n, uv ? [uv[0] + (a + 1) / 2 * uv[2], uv[1] + (b + 1) / 2 * uv[3]] : this.biel, m, 1, k));
      this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
    pret(a, b, r, k, m, seg) {                       // prosty pręt między punktami
      const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), z = d.map(v => v / L), p = Math.abs(z[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      let x = [p[1] * z[2] - p[2] * z[1], p[2] * z[0] - p[0] * z[2], p[0] * z[1] - p[1] * z[0]]; const l = Math.hypot(...x); x = x.map(v => v / l);
      const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; seg = seg || 5; const q = this.p.length / 3;
      for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, n = x.map((v, j) => v * Math.cos(t) + y[j] * Math.sin(t)); for (const s of [a, b]) this.w(s.map((v, j) => v + n[j] * r), n, this.biel, m, 1, k); }
      for (let i = 0; i < seg; i++) { const c = q + i * 2; this.i.push(c, c + 2, c + 1, c + 1, c + 2, c + 3); }
    }
    gotowa() {
      const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
      F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.u, 2); F('color', this.c, 3); F('_rm', this.r, 2); g.setIndex(this.i); return g;
    }
  }
  Siatka.prototype.biel = [.5, .5];

  /* ---------- wczytywanie ---------- */
  const dane = {}, obrazy = {}, wToku = {};
  const wariant = () => Jakosc.p.prosteMaterialy ? 'lekki' : 'pelny';
  const obraz = n => obrazy[n] || (obrazy[n] = new Promise((ok, zle) => { const o = new Image(); o.onload = () => ok(o); o.onerror = () => zle(new Error(n)); o.src = 'modele/tekstury/' + n + '.jpg'; }));
  const plik = n => new Promise((ok, zle) => { const l = new THREE.FileLoader(); l.setResponseType('arraybuffer'); l.load('modele/' + n + '.bin', ok, undefined, zle); });
  function rozpakuj(b) {
    const d = new DataView(b); if (d.getUint32(0) !== 0x4c55445a) throw new Error('zły plik ludzi');
    const n = d.getUint32(4, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), o = 8 + n;
    for (const k in g.modele) { const m = g.modele[k], v = m.ile; m.p = new Int16Array(b, o + m.p, v * 4); m.n = new Int8Array(b, o + m.n, v * 4); m.u = new Uint16Array(b, o + m.u, v * 2); m.a = new Uint8Array(b, o + m.a, v * 4); m.k = new Uint8Array(b, o + m.k, v * 4); m.w = new Uint8Array(b, o + m.w, v * 4); m.f = new Uint16Array(b, o + m.f, m.ind); m.d = new Uint16Array(b, o + m.d, m.ind2); }
    return g;
  }
  function wczytaj() {
    const w = wariant(); if (dane[w]) return Promise.resolve();
    return wToku[w] || (wToku[w] = Promise.all([plik(w === 'lekki' ? 'ludzie-lekki' : 'ludzie'), obraz('ludzie-k'), obraz('ludzie-m'), obraz('ludzie-maska')]).then(([b, k, m, a]) => {
      dane[w] = rozpakuj(b); KOSCI = dane[w].kosci; KOSCI.forEach((n, i) => NR[n] = i); atlas(dane[w].atlasy, k, m, a);
    }).catch(e => { wToku[w] = null; for (const k in obrazy) delete obrazy[k]; throw e; }));
  }

  /* ---------- tekstury: skóra i włosy z pliku, stroje i tablice malowane tutaj ---------- */
  let mat = null, xK = null, texK = null, OP = null;
  const STROJE = [                                          // podstawa, boki, napis — w kolejności kasków
    { tlo: '#15161a', bok: '#b3181c', lam: '#e8e6e2', pis: '#f2f1ed' }, { tlo: '#2466b8', bok: '#10141c', lam: '#9cc4ee', pis: '#f2f1ed' },
    { tlo: '#15161a', bok: '#e6e5e1', lam: '#8d9299', pis: '#f2f1ed' }, { tlo: '#15161a', bok: '#e3b505', lam: '#f4e08a', pis: '#f4d23c' }];
  const przesK = i => [i * 2 * OP.k.opis.kombinezon[2], 0], przesR = i => [(i & 1) * 48, (i >> 1) * 200];
  function maska(x, obr, S, W, zr, cel) {                   // przezroczystość z osobnego pliku JPEG
    const w = Math.round(zr[2] * S), h = Math.round(zr[3] * S), c = plotno(w, h), q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(obr, zr[0], zr[1], zr[2], zr[3], 0, 0, w, h);
    const a = q.getImageData(0, 0, w, h).data, X = Math.round(cel[0] * S), Y = Math.round(cel[1] * S), d = x.getImageData(X, Y, w, h);
    for (let i = 0; i < a.length; i += 4) d.data[i + 3] = a[i]; x.putImageData(d, X, Y);
  }
  function atlas(A, obrK, obrM, obrA) {
    if (mat) return; OP = A; const S = Jakosc.p.prosteMaterialy ? .5 : 1, rob = (q, obr) => { const c = plotno(q.w * S, q.h * S), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(obr, 0, 0, q.w * S, q.h * S); return [c, x]; };
    const [cK, k] = rob(A.k, obrK), [cM, m] = rob(A.m, obrM);
    for (const n of ['wlosyFala', 'wlosyProste', 'brwi', 'rzesy']) maska(k, obrA, S, A.k.w, A.k.opis[n], A.k.opis[n]);
    const b = A.m.opis.brwi; maska(m, obrA, S, A.k.w, [1300, 720, b[2], b[3]], b);
    k.scale(S, S); m.scale(S, S); xK = k; STROJE.forEach((s, i) => kombinezon(k, i, s)); bluzy(m, A.m.opis);
    const t = c => { const q = new THREE.CanvasTexture(c); q.encoding = THREE.sRGBEncoding; q.anisotropy = Jakosc.p.aniz; q.flipY = false; return q; };
    texK = t(cK); const z = map => { const q = materialModelu({ map, kolory: true, skin: true, odbicia: .55, side: THREE.DoubleSide }); q.alphaTest = .42; return q; };
    mat = { k: z(texK), m: z(t(cM)) };
  }
  // płótno w metrach: x od osi ciała, y w górę
  function wMetrach(x, X, Y, szer, od, dok, w, h, rob) {
    x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.translate(X + w / 2, Y + h); x.scale(w / szer, -h / (dok - od)); x.translate(0, -od); rob(); x.restore();
  }
  const pisz = (x, s, a, b, r, kol, lustro, kat) => { x.save(); x.translate(a, b); x.rotate(kat || 0); x.scale(lustro ? -.01 : .01, -.01); x.fillStyle = kol; x.font = `800 ${r * 100}px ${PISMO}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 0, 0); x.restore(); };
  function kombinezon(x, i, s) {
    const [X, Y, w, h] = OP.k.opis.kombinezon, [szer, wys] = OP.k.opis.miaryKomb, p = przesK(i);
    for (const tyl of [0, 1]) wMetrach(x, X + p[0] + tyl * w, Y, szer, 0, wys, w, h, () => {
      x.fillStyle = s.tlo; x.fillRect(-1, -1, 3, 4);
      for (const z of [-1, 1]) {
        // boczny panel: od pachy przez talię i biodro, zwęża się ku łydce
        const kr = o => { x.beginPath(); x.moveTo(z * .5, 1.345); x.lineTo(z * (.150 + o), 1.345); x.bezierCurveTo(z * (.126 + o), 1.340, z * (.112 + o), 1.32, z * (.106 + o), 1.28); x.bezierCurveTo(z * (.100 + o), 1.24, z * (.072 + o), 1.18, z * (.080 + o), 1.10); x.bezierCurveTo(z * (.090 + o), .98, z * (.150 + o), .90, z * (.158 + o), .74); x.bezierCurveTo(z * (.168 + o), .58, z * (.205 + o), .44, z * (.232 + o), .22); x.lineTo(z * .5, .22);  x.closePath(); x.fill(); };
        x.fillStyle = s.lam; kr(-.006); x.fillStyle = s.bok; kr(0);
      }
      if (!tyl) {
        x.fillStyle = '#0c0d10'; x.fillRect(-.0035, .96, .007, .6); x.fillStyle = '#c9ccd0'; x.fillRect(-.0014, .96, .0028, .6); // zamek
        pisz(x, 'KUFLOWE', .058, 1.335, .023, s.pis); pisz(x, 'METANOL', .105, .985, .026, s.pis, false, -.18);
      } else { pisz(x, 'SZPRYCHA', 0, 1.36, .040, s.pis, true); }
      x.fillStyle = '#0f1013'; x.fillRect(-1, -1, 3, 1.213);                                                                 // botki
      x.fillStyle = '#2a2c31'; x.fillRect(-1, .200, 3, .006); x.fillStyle = '#08090b'; x.fillRect(-1, -.1, 3, .112);
      if (!tyl) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(-.075, 1.64); x.lineTo(-.056, 1.535); x.quadraticCurveTo(-.032, 1.485, 0, 1.445); x.quadraticCurveTo(.032, 1.485, .056, 1.535); x.lineTo(.075, 1.64); x.closePath(); x.fill(); x.globalCompositeOperation = 'source-over'; }
    });
    const [a, b, c, d] = OP.k.opis.rekaw, q = przesR(i); x.fillStyle = s.tlo; x.fillRect(a + q[0], b + q[1], c, d);          // rękaw z pasem po zewnętrznej
    const pasR = (k, u) => { x.fillStyle = k; x.beginPath(); x.moveTo(a + q[0] + c, b + q[1] + d * .26); x.lineTo(a + q[0] + c * u, b + q[1] + d * .46); x.lineTo(a + q[0] + c * u, b + q[1] + d); x.lineTo(a + q[0] + c, b + q[1] + d); x.fill(); };
    pasR(s.lam, .66); pasR(s.bok, .72);
  }
  function bluzy(x, O) {
    const [szer, od, dok] = O.miaryBluzy, na = (n, rob) => { const [X, Y, w, h] = O[n]; wMetrach(x, X, Y, szer, od, dok, w, h, rob); }, pas = (k, a, b, c, d) => { x.fillStyle = k; x.fillRect(a, b, c, d); };
    // kierownik startu: czarna bluza w szerokie białe pasy, które rozpływają się ku dołowi
    for (const tyl of [0, 1]) na(tyl ? 'kierT' : 'kierP', () => {
      pas('#131418', -1, 0, 2, 2);
      for (const [a, b] of [[.040, .032], [.112, .034], [.186, .20]]) for (const z of [-1, 1]) {
        const x0 = z > 0 ? a : -a - b; pas('#ecebe7', x0, .985, b, a > .15 ? .44 : 1);
        for (let i = 0; i < 11; i++) pas('#ecebe7', x0, .975 - i * .0125, b, .0088 - i * .00072);
      }
      pas('#131418', -1, 1.565, 2, .2);
      if (tyl) { pas('#131418', -.165, 1.305, .33, .13); pisz(x, 'KIEROWNIK', 0, 1.400, .060, '#f3f2ee', true); pisz(x, 'STARTU', 0, 1.340, .060, '#f3f2ee', true); }
      else { pas('#08090b', -.006, .7, .012, .9); pas('#b9bcc0', -.0018, .7, .0036, .9); pas('#131418', .062, 1.40, .132, .040); pisz(x, 'KUFLOWE', .128, 1.42, .024, '#e2433a'); }
    });
    // wirażowy: ciemna kurtka z odblaskiem i napisem na plecach
    for (const tyl of [0, 1]) na(tyl ? 'wirT' : 'wirP', () => {
      pas('#1c2026', -1, 0, 2, 2); pas('#c8641a', -1, 1.365, 2, .3); pas('#d9dbd6', -1, 1.345, 2, .020); pas('#d9dbd6', -1, .965, 2, .030);
      if (tyl) pisz(x, 'WIRAŻOWY', 0, 1.25, .062, '#f3f2ee', true); else pisz(x, 'METANOL', .115, 1.29, .030, '#f3f2ee');
    });
    for (const [n, k] of [['rekawKier', '#131418'], ['rekawWir', '#1c2026']]) { x.fillStyle = k; x.fillRect(...O[n]); }
  }
  // tablice: numer na polu w kolorze kasku
  function tablice(lista) {
    if (!xK) return; const x = xK;
    lista.forEach((q, i) => {
      if (!q) return; const [X, Y, w, h] = OP.k.opis['tab' + i], jasne = /f0f0ee|f2c500/i.test(q.kol), pis = jasne ? '#14161a' : '#ffffff';
      x.fillStyle = q.kol; x.fillRect(X - 1, Y - 1, w + 2, h + 2); x.fillStyle = pis; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `800 ${String(q.numer).length > 1 ? 168 : 200}px ${PISMO}`; x.fillText(String(q.numer), X + w / 2, Y + h * .50); x.font = `800 22px ${PISMO}`; x.fillText('SZPRYCHA', X + w / 2, Y + 20);
    });
    texK.needsUpdate = true;
  }

  /* ---------- składanie postaci ---------- */
  const M = (h, r, m) => ({ k: kolorLin(h), r: r === undefined ? .85 : r, m: m || 0 });
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4();
  const V = () => new THREE.Vector3(), _S = V(), _T = V(), _D = V(), _P = V(), _L = V(), _x = V(), _y = V(), _z = V(), _d2 = V(), JEDEN = new THREE.Vector3(1, 1, 1);
  // kość o osi -Y skierowana wzdłuż d, przodem możliwie w stronę f
  function ustawOs(q, d, f) { _y.copy(d).negate(); _z.copy(f).addScaledVector(_y, -f.dot(_y)); if (_z.lengthSq() < 1e-6) _z.set(0, .1, 1).addScaledVector(_y, -_y.z); _z.normalize(); _x.crossVectors(_y, _z); return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }

  // położenia stawów i osie kości takie, w jakich siatka powstała
  const szkielety = {};
  function szkielet(typ, m) {
    if (szkielety[typ]) return szkielety[typ];
    const J = {}; for (const k in m.kosci) J[k] = new THREE.Vector3(...m.kosci[k]); for (const k of ['tablica', 'drzewce', 'plat']) J[k] = V(); J.plat.y = .52;
    const B = {}; KOSCI.forEach(k => B[k] = new THREE.Quaternion());
    const o = { J, B, dl: {}, palOs: {}, chwyt: null };
    for (const s of ['L', 'P']) {
      const S = J['ram' + s], E = J['prz' + s], N = J['dlon' + s], d1 = E.clone().sub(S), d2 = N.clone().sub(E), sw = N.clone().sub(S).normalize();
      const prz = d1.clone().addScaledVector(sw, -d1.dot(sw)).negate();                                        // przód ręki: przeciwnie do łokcia
      ustawOs(B['ram' + s], d1.clone().normalize(), prz); B['bar' + s].copy(B['ram' + s]); ustawOs(B['prz' + s], d2.clone().normalize(), prz); B['dlon' + s].copy(B['prz' + s]); B['pal' + s].copy(B['prz' + s]);
      const h1 = J['gol' + s].clone().sub(J['udo' + s]), h2 = J['sto' + s].clone().sub(J['gol' + s]), F = new THREE.Vector3(0, 0, 1);
      ustawOs(B['udo' + s], h1.clone().normalize(), F); ustawOs(B['gol' + s], h2.clone().normalize(), F);
      o.dl[s] = { ram: d1.length(), prz: d2.length(), udo: h1.length(), gol: h2.length() };
      // oś zginania palców: w poprzek dłoni, ku jej wnętrzu
      const p = n => new THREE.Vector3(...m.palce[n + s]), dl = p('p3').sub(N), os = dl.clone().cross(p('p33').sub(p('p3'))).normalize(); o.palOs[s] = os.applyQuaternion(B['dlon' + s].clone().invert());
      o['kier' + s] = d1.clone().normalize();
    }
    if (m.chwyt) {
      // Panie: dłoń ma kształt chwytu i siedzi na krawędzi tablicy, a dolna część przedramienia skręca się razem z nią.
      o.chwyt = {}; for (const [s, k] of [['L', 'drzewce'], ['P', 'plat']]) {
        J[k].copy(J['prz' + s]); B[k].copy(B['prz' + s]); const a = m.chwyt[s].os;
        _m.makeBasis(new THREE.Vector3(a[0], a[1], a[2]), new THREE.Vector3(a[3], a[4], a[5]), new THREE.Vector3(a[6], a[7], a[8]));
        o.chwyt[s] = { q: new THREE.Quaternion().setFromRotationMatrix(_m).invert().multiply(B['dlon' + s]), n: new THREE.Vector3(...m.chwyt[s].n) };
      }
    }
    o.odw = KOSCI.map(k => new THREE.Matrix4().compose(J[k], B[k], JEDEN).invert());
    return szkielety[typ] = o;
  }
  const WYGLAD = {                                          // odcień i chropowatość części
    k: o => ({ skora: M(o.skora || '#f6dccb', .60), ubior: M('#ffffff', .60), wlosy: M(o.wlosy, .80), oko: M('#ffffff', .12), rzesy: M('#1a1310', .9), brwi: M(o.brwi || o.wlosy, .8), buty: M('#101114', .32) }),
    m: o => ({ skora: M(o.skora || '#ffffff', .62), ubior: M('#ffffff', .80), oko: M('#ffffff', .15), brwi: M(o.wlosy, .8), spodnie: M(o.spodnie, .86), buty: M('#141518', .45), czapka: M(o.czapka, .8), daszek: M(o.daszek || o.czapka, .9), pasek: M('#5b1216', .8) })
  };
  function stworz(typ, o) {
    const G = dane[wariant()], kob = typ === 'k', czesci = (kob ? ['pani', 'pani' + o.nr] : [o.model]).map(n => G.modele[n]), Sk = szkielet(kob ? 'pani' : o.model, czesci[0]), W = WYGLAD[typ](o), reg = G.regiony.map(n => W[n] || M('#ff00ff'));
    const A = OP[typ === 'k' ? 'k' : 'm'], S = new Siatka(); S.biel = [(A.opis.biel[0] + 15) / A.w, (A.opis.biel[1] + 15) / A.h];
    if (kob) {
      // tablica: pionowa, trzymana za dolny brzeg
      const t = A.opis['tab' + o.nr], u = [t[0] / A.w, (t[1] + t[3]) / A.h, t[2] / A.w, -t[3] / A.h], b = M('#ffffff', .95), r = M(o.kolor, .95);
      S.plat([0, 0, .007], [.235, 0, 0], [0, .31, 0], [0, 0, 1], u, 'tablica', b); S.plat([0, 0, -.007], [-.235, 0, 0], [0, .31, 0], [0, 0, -1], u, 'tablica', b);
      for (const s of [-1, 1]) { S.pudlo([s * .237, 0, 0], [.008, .632, .018], 'tablica', r); S.pudlo([0, s * .312, 0], [.482, .008, .018], 'tablica', r); }
    }
    if (o.choragiewka) {
      S.pret([0, -.16, 0], [0, .80, 0], .011, 'drzewce', M('#b58a55', .7), 6);
      const kr = M('#c3121a', .8), nx = 6, ny = 3;
      const b = 0 + S.p.length / 3;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = i / nx, v = j / ny, f = a * TAU * 1.4 + v * .8; S.w([a * .56, .26 + v * .52 - a * a * .05, Math.sin(f) * .045 * a], [-Math.cos(f) * .5 * a, 0, .87], S.biel, kr, .86 + .14 * Math.sin(f), i ? 'plat' : 'drzewce'); }
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i, c = a + nx + 1; S.i.push(a, a + 1, c, a + 1, c + 1, c); }
    }
    const nS = S.p.length / 3, n = czesci.reduce((a, c) => a + c.ile, 0) + nS, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3), R = new Float32Array(n * 2), K = new Uint8Array(n * 4), Wg = new Uint8Array(n * 4), I = new Uint16Array(czesci.reduce((a, c) => a + c.ind, 0) + S.i.length);
    const I2 = new Uint16Array(czesci.reduce((a, c) => a + c.ind2, 0) + S.i.length); let f2 = 0;
    let v = 0, f = 0; const ub = G.regiony.indexOf('ubior'), rek = OP.k.opis.rekaw, dK = kob ? przesK(o.nr) : null, dR = kob ? przesR(o.nr) : null;
    for (const c of czesci) {
      for (let i = 0; i < c.ind; i++) I[f + i] = c.f[i] + v; f += c.ind; for (let i = 0; i < c.ind2; i++) I2[f2 + i] = c.d[i] + v; f2 += c.ind2;
      for (let i = 0; i < c.ile; i++, v++) {
        const r = reg[c.a[i * 4 + 1]], ao = c.a[i * 4] / 255; let a = c.u[i * 2] / 65535, b = c.u[i * 2 + 1] / 65535;
        if (kob && c.a[i * 4 + 1] === ub) { const q = b * A.h > rek[1] - 6 ? dR : dK; a += q[0] / A.w; b += q[1] / A.h; }
        for (let j = 0; j < 3; j++) { P[v * 3 + j] = c.p[i * 4 + j] / 32767 * 2.2; N[v * 3 + j] = c.n[i * 4 + j] / 127; C[v * 3 + j] = r.k[j] * ao; }
        U[v * 2] = a; U[v * 2 + 1] = b; R[v * 2] = r.r; R[v * 2 + 1] = r.m; for (let j = 0; j < 4; j++) { K[v * 4 + j] = c.k[i * 4 + j]; Wg[v * 4 + j] = c.w[i * 4 + j]; }
      }
    }
    for (let i = 0; i < S.i.length; i++) I[f + i] = I2[f2 + i] = S.i[i] + v;
    P.set(S.p, v * 3); N.set(S.n, v * 3); U.set(S.u, v * 2); C.set(S.c, v * 3); R.set(S.r, v * 2); for (let i = 0; i < nS; i++) { K[(v + i) * 4] = S.si[i]; Wg[(v + i) * 4] = 255; }
    const g = new THREE.BufferGeometry(), F = (q, a, k, z) => g.setAttribute(q, new THREE.BufferAttribute(a, k, z));
    F('position', P, 3); F('normal', N, 3); F('uv', U, 2); F('color', C, 3); F('_rm', R, 2); F('skinIndex', K, 4); F('skinWeight', Wg, 4, true); g.setIndex(new THREE.BufferAttribute(I, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.15, 0), 1.75);
    const g2 = new THREE.BufferGeometry(); for (const q in g.attributes) g2.setAttribute(q, g.attributes[q]); g2.setIndex(new THREE.BufferAttribute(I2, 1)); g2.boundingSphere = g.boundingSphere;   // dla widzianych z daleka
    const kosci = KOSCI.map(q => { const b = new THREE.Bone(); b.name = q; return b; }), s = new THREE.SkinnedMesh(g, materialDlaJakosci(mat[kob ? 'k' : 'm'])), H = {}, J = Sk.J;
    KOSCI.forEach((q, i) => { const r = Sk.chwyt && SKRET[q] || RODZIC[q], b = kosci[i]; H[q] = b; b.position.copy(J[q]); if (r) { b.position.sub(J[r]).applyQuaternion(_q.copy(Sk.B[r]).invert()); kosci[NR[r]].add(b); } else s.add(b); });
    if (!Sk.chwyt) H.plat.position.set(0, .52, 0);
    s.bind(new THREE.Skeleton(kosci, Sk.odw), new THREE.Matrix4()); s.scale.setScalar(o.wzrost / 1.82); s.receiveShadow = false;
    return { siatka: s, bliska: g, daleka: g2, K: H, Sk, typ, skala: o.wzrost / 1.82, troj: I.length / 3 };
  }

  /* ---------- POZA ----------
     Cała poza to lista liczb; przejścia między pozami to ich płynne mieszanie.
     Punkty dłoni (Lx..Pz) podane są dla postaci wzorcowej o barku na wysokości 1,43 m. */
  const POL_TAB = .241, SKRET = { drzewce: 'przL', plat: 'przP' };       // połowa szerokości tablicy; kości skrętu przedramion u pań
  const POLA = ['hx', 'hy', 'hz', 'hp', 'hr', 'ho', 'kp', 'kr', 'ko', 'gp', 'go', 'Lx', 'Ly', 'Lz', 'Px', 'Py', 'Pz', 'lokL', 'lokP', 'pal', 'nad', 'uch', 'tx', 'ty', 'tz', 'tp', 'to', 'tr', 'dx', 'dy', 'dz', 'fala'];
  const qB = new THREE.Quaternion(), qK = new THREE.Quaternion(), qC = new THREE.Quaternion(), qO = new THREE.Quaternion(), qU = new THREE.Quaternion(), qG = new THREE.Quaternion(), pB = V(), pK = V(), pC = V(), _w = V(), _bieg = V(), _cel = V();
  // dwie kości a, b od S do T; biegun mówi, w którą stronę zgina się staw; zn: +1 łokieć, -1 kolano
  function dwieKosci(S, T, a, b, biegun, zn, qR, gora, dol) {
    _D.subVectors(T, S); let d = _D.length(); _D.divideScalar(d || 1); d = clamp(d, Math.abs(a - b) + .02, a + b - .002);
    _P.copy(biegun).addScaledVector(_D, -biegun.dot(_D)).normalize();
    const c = (a * a + d * d - b * b) / (2 * a * d), s = Math.sqrt(Math.max(0, 1 - c * c));
    _L.copy(_D).multiplyScalar(c * a).addScaledVector(_P, s * a);                       // staw względem S
    _d2.copy(_D).multiplyScalar(d).sub(_L).divideScalar(b); _L.divideScalar(a);
    _T.copy(_P).multiplyScalar(-zn);                                                   // przód kości leży w płaszczyźnie zgięcia
    ustawOs(qU, _L, _T); ustawOs(qG, _d2, _T);
    gora.quaternion.copy(_q.copy(qR).invert().multiply(qU)); dol.quaternion.copy(_q.copy(qU).invert().multiply(qG));
  }
  // p: liczby pozy, L i P: stopy [x, y, z, obrót palców w dół]
  function ustaw(o, p, L, P) {
    const K = o.K, J = o.Sk.J, dl = o.Sk.dl, r = (v, a, b) => v.subVectors(J[a], J[b]);
    pB.set(p.hx, J.biodra.y + p.hy, J.biodra.z + p.hz); K.biodra.position.copy(pB); qB.setFromEuler(_e.set(p.hp, p.ho, p.hr)); K.biodra.quaternion.copy(qB);
    _q2.setFromEuler(_e.set(p.kp * .4, p.ko * .4, p.kr * .4)); K.kreg.quaternion.copy(_q2); qK.copy(qB).multiply(_q2); r(pK, 'kreg', 'biodra').applyQuaternion(qB).add(pB);
    _q2.setFromEuler(_e.set(p.kp * .6, p.ko * .6, p.kr * .6)); K.klatka.quaternion.copy(_q2); qC.copy(qK).multiply(_q2); r(pC, 'klatka', 'kreg').applyQuaternion(qK).add(pK);
    K.szyja.quaternion.setFromEuler(_e.set(p.gp * .4, p.go * .4, 0)); K.glowa.quaternion.setFromEuler(_e.set(p.gp * .6, p.go * .6, 0));
    K.tablica.position.set(p.tx, p.ty, p.tz); K.tablica.quaternion.setFromEuler(_e.set(p.tp, p.to, p.tr));
    for (let i = 0; i < 2; i++) {
      const s = i ? 'P' : 'L', zn = i ? -1 : 1, chw = o.Sk.chwyt && o.Sk.chwyt[s], lok = i ? p.lokP : p.lokL, bark = J['ram' + s], D = dl[s], sk = (D.ram + D.prz) / .545;
      _cel.set((i ? p.Px : p.Lx) + bark.x - zn * .19, bark.y + ((i ? p.Py : p.Ly) - 1.43) * sk, i ? p.Pz : p.Lz);
      if (chw) _cel.set(zn * (POL_TAB - chw.n.x), p.uch + chw.n.y, chw.n.z).applyQuaternion(K.tablica.quaternion).add(K.tablica.position);   // nadgarstek tam, gdzie każe tablica
      // obojczyk unosi bark, gdy ręka idzie ponad głowę
      _w.copy(bark).sub(J.klatka).applyQuaternion(qC).add(pC).sub(_cel).negate().applyQuaternion(_q.copy(qC).invert()); const wzn = Math.acos(clamp(-_w.y / (_w.length() || 1), -1, 1)), un = smooth(clamp((wzn - .9) / 1.9, 0, 1)) * .50;
      K['oboj' + s].quaternion.setFromAxisAngle(_w.set(0, 0, 1), zn * un); qO.copy(qC).multiply(K['oboj' + s].quaternion);
      r(_S, 'ram' + s, 'oboj' + s).applyQuaternion(K['oboj' + s].quaternion).add(r(_w, 'oboj' + s, 'klatka')).applyQuaternion(qC).add(pC);
      dwieKosci(_S, _cel, D.ram, D.prz, _bieg.set(zn * (.25 + lok), -.35, -1 + lok * .8), 1, qO, K['ram' + s], K['prz' + s]);
      // górna połowa ramienia: sam wychył bez skręcenia, żeby bark się nie wykręcał
      _w.copy(_L).applyQuaternion(_q.copy(qO).invert()); K['bar' + s].quaternion.setFromUnitVectors(o.Sk['kier' + s], _w).multiply(o.Sk.B['bar' + s]).slerp(K['ram' + s].quaternion, .35);
      if (chw) {
        _q.copy(qG).invert().multiply(_q2.copy(K.tablica.quaternion).multiply(chw.q));                                 // dłoń względem przedramienia
        const k = angWrap(2 * Math.atan2(_q.y, _q.w)), kP = k * .35; o['skret' + s] = k; o['brak' + s] = Math.max(0, _S.distanceTo(_cel) - D.ram - D.prz + .002);
        // skręt rozłożony: część już w łokciu, reszta narasta ku nadgarstkowi
        _w.set(0, 1, 0); K['dlon' + s].quaternion.setFromAxisAngle(_w, -kP).multiply(_q); K[i ? 'plat' : 'drzewce'].quaternion.setFromAxisAngle(_w, k - kP); K['prz' + s].quaternion.multiply(_q.setFromAxisAngle(_w, kP));
      } else { K['dlon' + s].quaternion.setFromAxisAngle(o.Sk.palOs[s], p.nad); K['pal' + s].quaternion.setFromAxisAngle(o.Sk.palOs[s], p.pal); }
      const st = i ? P : L, N = dl[s];
      r(_S, 'udo' + s, 'biodra').applyQuaternion(qB).add(pB);
      dwieKosci(_S, _cel.set(st[0], st[1] + J['sto' + s].y, st[2] + J['sto' + s].z), N.udo, N.gol, _bieg.set(zn * .10, 0, 1), -1, qB, K['udo' + s], K['gol' + s]);
      K['sto' + s].quaternion.copy(_q.copy(qG).invert().multiply(_q2.setFromEuler(_e.set(st[3], st[4] || zn * .14, 0))));
    }
    if (o.flaga) {
      // drzewce trzymane w prawej dłoni, skierowane wzdłuż (dx, dy, dz); płat opada, gdy zwisa
      _D.set(p.dx, p.dy, p.dz).normalize(); K.drzewce.quaternion.copy(ustawOs(_q2, _P.copy(_D).negate(), _x.set(1, 0, .2)));
      K.palP.updateWorldMatrix(true, false); _S.set(0, -.02, .02).applyMatrix4(K.palP.matrixWorld); o.siatka.worldToLocal(_S); K.drzewce.position.copy(_S);
      K.plat.scale.set(lerp(.26, 1, p.fala), 1, lerp(2.2, 1, p.fala));
    }
  }
  return { wczytaj, gotowe: () => !!dane[wariant()], stworz, ustaw, tablice, POLA, Siatka, M };
})();

/* ---------- LUDZIE NA STADIONIE ---------- */
const Obsluga = (() => {
  const PELNA = 12.8, KROTKA = 2.6;                          // długość prezentacji [s]
  const KASKI_PAN = ['#d81f1f', '#1f5fd6', '#f0f0ee', '#f2c500'], WLOSY = ['#5e4230', '#2e2420', '#eebd80', '#74452c'], BRWI = ['#7a5640', '#54443a', '#a88a62', '#8a5a40'];
  const ZWISA = [.27, .80, .06];                             // dłoń opuszczona luźno
  const STOI = { hx: 0, hy: -.012, hz: 0, hp: 0, hr: 0, ho: 0, kp: 0, kr: 0, ko: 0, gp: .02, go: 0, Lx: .245, Ly: .895, Lz: .04, Px: -.245, Py: .895, Pz: .04, lokL: .1, lokP: .1, pal: .6, nad: 0, uch: 0, tx: 0, ty: -3, tz: 0, tp: 0, to: 0, tr: 0, dx: -.12, dy: -1, dz: .22, fala: 0 };
  const poza = o => Object.assign({}, STOI, o);
  const POZY = {
    stoi: STOI,
    tablica: poza({ uch: -.235, lokL: 2.0, lokP: 2.0, ty: 2.31, tz: .10, kp: -.05, gp: .02, hx: .022, hr: .045, kr: -.05 }),
    niesie: poza({ uch: -.02, lokL: .15, lokP: .15, tx: 0, ty: 1.17, tz: .30, tp: -.10 }),
    siedzi: poza({ hy: -.435, hz: -.42, hp: -.06, kp: .06, uch: -.03, lokL: .35, lokP: .35, ty: .970, tz: -.135, tp: -.18 }),
    // wirażowy trzyma chorągiewkę opuszczoną, drzewcem ku ziemi
    pilnuje: poza({ Px: -.25, Py: .90, Pz: .06, Lx: .245 }),
    macha: poza({ Px: -.34, Py: 1.80, Pz: .22, lokP: .7, dx: -.2, dy: 1, dz: .25, fala: 1, kp: -.03, gp: -.05 })
  };
  const naSkroty = (x, z) => { const t = toTrack(x, z), l = t.lat + TRK.HW; return l > 0 ? surfaceY(t.s, t.lat) : l > -.08 ? lerp(.13, 0, (l + .08) / .08) : l > -.42 ? .13 : l > -.52 ? lerp(-.02, .13, (l + .52) / .1) : -.02; };
  // punkt na starcie: ds w kierunku jazdy od taśmy, lat od osi toru na zewnątrz
  const naStarcie = (ds, lat) => { const p = fromTrack(TRK.START_S + ds, lat); return { x: p.x, z: p.z, przod: Math.atan2(p.hx, p.hz), zewn: Math.atan2(-p.hz, p.hx) }; };

  class Osoba {
    constructor(typ, o) {
      Object.assign(this, Postac.stworz(typ, o)); this.flaga = !!o.choragiewka; this.los = o.los || 0;
      this.p = Object.assign({}, STOI); this.cel = STOI; this.L = [0, 0, 0, 0, 0]; this.P = [0, 0, 0, 0, 0]; this.x = this.z = this.kier = this.v = this.krokF = this.obrF = 0; this.t = this.los * 5; this.trasa = []; this.szybko = 6; this.siad = false;
      this.patrz = 0; this.wymus = true;
    }
    stan(m, kier, cel) { this.x = m.x; this.z = m.z; this.kier = this.kierCel = kier; this.v = 0; this.trasa = []; this.cel = cel; Object.assign(this.p, cel); this.siad = cel === POZY.siedzi; this.naKoncu = null; this.wymus = true; this.patrz = 0; }
    idz(trasa, v, naKoncu) { this.trasa = trasa.slice(); this.vMax = v; this.naKoncu = naKoncu; }
    krok(dt) {
      this.t += dt; const s = this.skala;
      // marsz po punktach trasy
      let chce = 0;
      if (this.trasa.length) {
        const c = this.trasa[0], dx = c.x - this.x, dz = c.z - this.z, d = Math.hypot(dx, dz), ost = this.trasa.length === 1;
        this.kierCel = Math.atan2(dx, dz); const zgodnie = Math.cos(angWrap(this.kierCel - this.kier));
        chce = zgodnie > .3 ? this.vMax * clamp(zgodnie, .3, 1) * (ost ? clamp(d / .5, .25, 1) : 1) : 0;
        if (d < (ost ? .06 : .35)) { this.trasa.shift(); if (!this.trasa.length) { chce = 0; const f = this.naKoncu; this.naKoncu = null; if (f) f(this); } }
      }
      this.v += clamp(chce - this.v, -3.2 * dt, 2.4 * dt);
      const dk = angWrap((this.kierCel === undefined ? this.kier : this.kierCel) - this.kier), w = clamp(dk * 5, -3.4, 3.4); this.kier += w * dt;
      this.x += Math.sin(this.kier) * this.v * dt; this.z += Math.cos(this.kier) * this.v * dt;

      // Stopy: przez 60% kroku stopa stoi na ziemi i cofa się względem ciała dokładnie
      // z prędkością marszu, potem przenosi się łukiem do przodu.
      const okres = lerp(1.15, .98, clamp((this.v - .8) / 1, 0, 1)), idzie = clamp(this.v / .5, 0, 1), obr = this.v < .3 && !this.siad ? clamp(Math.abs(w) / 1.2, 0, 1) : 0;
      this.krokF = (this.krokF + dt / okres * Math.max(idzie > 0 ? 1 : 0, obr)) % 1;
      const pol = this.v * okres * .6 / 2 / s, B = this.typ === 'k' ? .075 : this.Sk.J.stoL.x * .62;
      for (const [st, zn, f0] of [[this.L, 1, 0], [this.P, -1, .5]]) {
        const f = (this.krokF + f0) % 1; let z, y = 0, k = 0;
        if (f < .6) { const q = f / .6; z = lerp(pol, -pol, q); k = q < .15 ? -.30 * (1 - q / .15) : q > .7 ? .55 * (q - .7) / .3 : 0; if (k > 0) y = Math.sin(k) * .12; }
        else { const q = (f - .6) / .4; z = lerp(-pol, pol, smooth(q)); y = Math.sin(Math.PI * q) * .075 + (1 - q) * .06; k = lerp(.55, -.30, smooth(q)); }
        const rozs = lerp(B + .035, B - .03, idzie);
        st[0] = zn * rozs; st[1] = Math.max(0, y) * Math.max(idzie, obr * .6); st[2] = z + (this.siad ? .02 : 0); st[3] = k * idzie; st[4] = zn * lerp(.16, .06, idzie);
      }
      // poza dochodzi do celu, marsz dokłada kołysanie i pracę rąk
      const c = this.cel, p = this.p, k = this.wymus ? 1 : 1 - Math.exp(-this.szybko * dt); this.wymus = false;
      for (const n of Postac.POLA) p[n] += (c[n] - p[n]) * k;
      const q = this._q || (this._q = {}); Object.assign(q, p);
      const a = this.krokF * TAU, od = Math.sin(this.t * 1.5 + this.los * 9), bujak = Math.sin(this.t * .55 + this.los * 5) * (1 - idzie) * (this.siad ? 0 : 1);
      q.hy += -.022 * idzie + Math.cos(2 * a) * .014 * idzie; q.hx += Math.sin(a + .6) * -.012 * idzie + bujak * .018; q.hr += bujak * .02 + Math.sin(a + .6) * .03 * idzie; q.kr -= bujak * .03; q.ho += Math.cos(a) * .10 * idzie; q.ko -= Math.cos(a) * .20 * idzie; q.kp += .035 * idzie + od * .008;
      const wolnaL = this.typ === 'm', wolnaP = wolnaL && !this.flaga, zam = .19 * clamp(this.v / 1.4, 0, 1.2);
      if (wolnaL) { q.Lz -= Math.cos(a) * zam; q.Ly += .05 * idzie * (1 - .6 * Math.cos(a)) * .7; } if (wolnaP) { q.Pz += Math.cos(a) * zam; q.Py += .05 * idzie * (1 + .6 * Math.cos(a)) * .7; }
      if (c === POZY.niesie) { q.ty += Math.cos(2 * a) * .010 * idzie; q.tx += Math.sin(a + .6) * -.012 * idzie; q.to += Math.cos(a) * -.05 * idzie; }
      if (c === POZY.tablica) { const b = Math.sin(this.t * 1.25 + this.los * 4) * .05; q.tx += b; q.tr = -b * .5; q.kr -= b * .8; }
      if (c === POZY.macha) { const b = Math.sin(this.t * 5.2 + this.los); q.dx = -.1 + b * .85; q.dz = .25; q.Px += b * .14; q.kr -= b * .06; q.ty = -3; }
      this.patrzA = (this.patrzA || 0) + (clamp(this.patrz, -1.25, 1.25) - (this.patrzA || 0)) * Math.min(1, dt * 5);
      q.go += this.patrzA * .75; q.ko += this.patrzA * .25;
      if (this.dolozGest) this.dolozGest(q);
      const m = this.siatka; m.position.set(this.x, naSkroty(this.x, this.z), this.z); m.rotation.y = this.kier; m.updateMatrixWorld();
      Postac.ustaw(this, q, this.L, this.P);
    }
    ku(x, z) { return angWrap(Math.atan2(x - this.x, z - this.z) - this.kier); }
    rusza() { return this.trasa.length > 0 || this.v > .02; }
  }

  let grupa = null, kier = null, panie = [], wir = [], osoby = [], rekw = null, matKrzesel = null, jakosc = '', nrBudowy = 0, bieg = null, toczenie = [], pelna = false, etap = '', cienie = null, licz = 0, znak = 0;     // znak: ile sekund trwa gest „ustawieni”

  /* ---------- krzesła dla pań na murawie ---------- */
  const KRZESLO = i => ({ ds: 3.0 + i * .95, lat: -TRK.HW - 3.4 });
  const lukWir = () => [[TRK.SEG1, .16], [TRK.SEG1, .80], [TRK.SEG3, .20], [TRK.SEG3, .84]].map(([s, f]) => s + f * Math.PI * TRK.R);
  function budujRekwizyty() {
    const S = new Postac.Siatka(), M = Postac.M;
    const wstaw = (m, kierunek, rob) => { const b = S.p.length; rob(); const c = Math.cos(kierunek), s = Math.sin(kierunek); for (let i = b; i < S.p.length; i += 3) { for (const [A, q] of [[S.p, 1], [S.n, 0]]) { const x = A[i], z = A[i + 2]; A[i] = x * c + z * s + q * m.x; A[i + 2] = -x * s + z * c + q * m.z; } S.p[i + 1] -= .02; } };
    const stal = M('#8d949b', .4, .6);
    for (let i = 0; i < 4; i++) { const k = KRZESLO(i), m = naStarcie(k.ds, k.lat);
      wstaw(m, m.zewn, () => { const b = M('#e4e3dd', .55); S.pudlo([0, .43, 0], [.44, .035, .42], 'biodra', b); S.pudlo([0, .70, -.215], [.42, .34, .03], 'biodra', b);
        for (const x of [-.19, .19]) { S.pret([x, 0, .18], [x, .43, .15], .013, 'biodra', stal, 5); S.pret([x, 0, -.24], [x, .86, -.21], .013, 'biodra', stal, 5); } }); }
    const g = S.gotowa(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, matKrzesel || (matKrzesel = materialModelu({ kolory: true, odbicia: .6 }))); m.receiveShadow = true;
    return m;
  }

  /* ---------- cienie stojących ludzi: po jednym na maszt, jak pod motocyklami ---------- */
  function budujCienie(ile) {
    const N = ile * 4, g = new THREE.BufferGeometry(), idx = [], uv = [];
    for (let i = 0; i < N; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); uv.push(0, 0, 1, 0, 0, 1, 1, 1); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aSila', new THREE.BufferAttribute(new Float32Array(N * 4), 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: 'attribute float aSila; varying vec2 vUv; varying float vS; void main() { vUv = uv; vS = aSila; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // sylwetka: nogi, tułów i głowa jako zmienna szerokość plamy
      fragmentShader: `varying vec2 vUv; varying float vS; void main() {
        float y = vUv.y, x = abs(vUv.x - 0.5) * 2.0, w = mix(0.42, 0.62, smoothstep(0.05, 0.5, y));
        w = mix(w, 0.92, smoothstep(0.5, 0.62, y) * (1.0 - smoothstep(0.76, 0.84, y))); w = mix(w, 0.34, smoothstep(0.80, 0.86, y));
        gl_FragColor = vec4(0.012, 0.008, 0.006, vS * smoothstep(w, w - 0.34, x) * smoothstep(1.0, 0.93, y) * smoothstep(-0.02, 0.03, y) * (1.0 - 0.45 * y)); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.frustumCulled = false; m.renderOrder = 3; return m;
  }
  function cien(o, nr) {
    const A = cienie.geometry.attributes, P = A.position.array, S = A.aSila.array, siedzi = clamp(-o.p.hy / .43, 0, 1), wys = 1.8 * o.skala * lerp(1, .72, siedzi), x0 = o.x - Math.sin(o.kier) * .3 * siedzi, z0 = o.z - Math.cos(o.kier) * .3 * siedzi;
    for (let m = 0; m < 4; m++) { const L = Swiatlo.maszty[m], a = nr * 4 + m; if (!L) continue;
      const dx = x0 - L.lx, dz = z0 - L.lz, d = Math.hypot(dx, dz) || 1, ox = dx / d, oz = dz / d, dl = Math.min(3.1, d / L.ly) * wys, prawdziwy = m === 0 && o.siatka.castShadow && Jakosc.p.cienie;
      for (let k = 0; k < 4; k++) { const sg = (k & 1 ? .26 : -.26), h = k >> 1, v = (a * 4 + k) * 3, x = x0 - oz * sg + ox * dl * h - ox * .05, z = z0 + ox * sg + oz * dl * h - oz * .05; P[v] = x; P[v + 1] = naSkroty(x, z) + .022; P[v + 2] = z; S[a * 4 + k] = prawdziwy ? 0 : .42 * Math.max(.35, 1 - d / 260); } }
  }
  const cel = { x: 0, z: 0 };

  /* ---------- budowa razem ze stadionem ---------- */
  function buduj(root) {
    if (typeof Postac === 'undefined') return;
    grupa = new THREE.Group(); rekw = budujRekwizyty(); grupa.add(rekw); root.add(grupa); bieg = null;
    // Ludzie wczytują się w tle. Bez nich gra działa tak samo, tylko murawa jest pusta.
    const nr = ++nrBudowy, moja = grupa;
    if (Postac.gotowe()) zaludnij(); else { osoby = []; panie = []; wir = []; kier = null; jakosc = ''; Postac.wczytaj().then(() => { if (nr === nrBudowy && grupa === moja) { zaludnij(); if (bieg !== null) rozstaw(bieg); } }).catch(e => console.warn('obsługa zawodów niedostępna:', e && e.message)); }
  }
  function zaludnij() {
    if (jakosc !== Jakosc.poziom) {
      osoby.forEach(o => { o.bliska.dispose(); o.daleka.dispose(); if (o.siatka.skeleton.boneTexture) o.siatka.skeleton.boneTexture.dispose(); });
      jakosc = Jakosc.poziom;
      kier = new Osoba('m', { model: 'kier', spodnie: '#15161a', czapka: '#17181c', daszek: '#a81d25', wlosy: '#3b2a1e', wzrost: 1.74, los: .3 });
      wir = [0, 1, 2, 3].map(i => new Osoba('m', { model: 'wir', spodnie: '#14161a', czapka: '#1a1c21', wlosy: '#4a3826', choragiewka: true, wzrost: [1.80, 1.75, 1.86, 1.78][i], los: .17 + i * .23 }));
      panie = KASKI_PAN.map((k, i) => new Osoba('k', { kolor: k, wlosy: WLOSY[i], brwi: BRWI[i], nr: i, wzrost: [1.72, 1.70, 1.74, 1.71][i], los: .11 + i * .27 }));
      osoby = [kier].concat(panie, wir); kier.dolozGest = gestZaproszenia;
      if (cienie) cienie.geometry.dispose(); cienie = budujCienie(osoby.length);
    }
    grupa.add(cienie); osoby.forEach(o => grupa.add(o.siatka));
    lukWir().forEach((s, i) => { const p = fromTrack(s, -TRK.HW - 2.1); wir[i].stan(p, Math.atan2(-p.hz, p.hx), POZY.pilnuje); });
    naMiejsca(); osoby.forEach(o => o.krok(1 / 60)); licz = 0;
  }
  const miejsceKier = () => naStarcie(-1.35, -TRK.HW - 1.75);
  function usiadz(o, i) { const k = KRZESLO(i), m = naStarcie(k.ds, k.lat + .40); o.stan(m, m.zewn, POZY.siedzi); }
  // wszyscy na swoich miejscach poza torem
  function naMiejsca() { if (!kier) return; panie.forEach((o, i) => usiadz(o, i)); const m = miejsceKier(); kier.stan(m, m.zewn, POZY.stoi); etap = 'poza'; }

  /* ---------- przebieg prezentacji i startu ---------- */
  const ODJAZD = 2.7, PO_KOLEI = .5, TOCZY = 1.75, ZACZYNA = 3.0, PODEJSCIE = 2.8;     // [m] i [s]; PODEJSCIE: ostatnie metry pań do ich pól
  // chwila, gdy pod taśmą stoi już ostatni zawodnik — dopiero wtedy panie schodzą
  const wszyscyStoja = () => toczenie.length ? toczenie[toczenie.length - 1].t0 + TOCZY : 0;
  function nowyBieg(czyPelna) {
    toczenie = []; pelna = false; bieg = null; if (!grupa) return;
    if (G.tryb === 'trening') { naMiejsca(); return; }
    pelna = bieg = !!czyPelna;
    if (pelna) {
      const wg = G.bikes.slice().sort((a, b) => a.obs.pole - b.obs.pole);
      toczenie = wg.map((b, i) => ({ b, x: b.x, z: b.z, hx: Math.sin(b.psi), hz: Math.cos(b.psi), t0: ZACZYNA + i * PO_KOLEI, od: ODJAZD + .25 * (i % 2) }));
    }
    rozstaw(pelna); if (pelna) ustawToczenie(0);
  }
  // ludzie na miejscach z początku prezentacji
  function rozstaw(czyPelna) {
    if (!kier) return; naMiejsca();
    const m = naStarcie(-.62, 0); kier.stan(m, m.przod + Math.PI, POZY.stoi); etap = 'pod'; znak = 0;
    if (!czyPelna) return;
    Postac.tablice(KASKI_PAN.map(k => { const b = G.bikes.find(q => q.kask.toLowerCase() === k); return b && { numer: b.numerMeczowy, kol: k }; }));
    // Pole bierze się z koloru kasku, a nie na stałe: w meczu kolory zmieniają pola z biegu na bieg.
    // Pani podchodzi na wprost pola swojego zawodnika, staje przodem do niego i podnosi tablicę.
    // Krzesła idą od najdalszego pola, żeby panie nie wpadały na siebie; bez zawodnika — ostatnie.
    const los = panie.map((o, i) => { const b = G.bikes.find(q => q.kask.toLowerCase() === KASKI_PAN[i]); o.pole = b ? b.obs.pole : -1; o.naTorze = !!b; o.wyszla = false; return o; }).sort((a, b) => b.pole - a.pole);
    los.forEach((o, i) => { o.krzeslo = i; if (!o.naTorze) { usiadz(o, i); return; }
      const lat = gate(o.pole) - .12, m = naStarcie(1.35, lat), stan = q => { q.kierCel = m.przod + Math.PI; q.cel = POZY.tablica; q.szybko = 4; };
      if (G.tFazy > .5) { o.stan(m, m.przod + Math.PI, POZY.tablica); return; }          // ludzie wczytali się dopiero w trakcie prezentacji
      const a = naStarcie(1.35, lat - PODEJSCIE); o.stan(a, a.zewn, POZY.niesie); o.v = 1.7; o.idz([m], 1.75, stan); });
  }
  function ustawToczenie(t) {
    for (const q of toczenie) {
      const u = clamp((t - q.t0) / TOCZY, 0, 1), s = u * u * u * (u * (u * 6 - 15) + 10), ds = 30 * u * u * (u - 1) * (u - 1) / TOCZY, r = q.od * (1 - s);
      q.b.x = q.x - q.hx * r; q.b.z = q.z - q.hz * r; q.b.u = q.od * ds;
      const tt = toTrack(q.b.x, q.b.z); q.b.s = tt.s; q.b.lat = tt.lat;
    }
  }
  // Znak „zawodnicy ustawieni”: ręce w bok na wysokość barków, chwila bezruchu, potem opadają.
  // Dopiero gdy opadną, kierownik rusza za zawodników.
  const ZNAK = 1.55;
  function znakUstawieni(q, t) {
    if (!(t > 0 && t < ZNAK)) return;
    const u = smooth(clamp(t / .42, 0, 1)) * (1 - smooth(clamp((t - .92) / (ZNAK - .92), 0, 1))), a = lerp(.10, 1.50, u), R = .535, wn = smooth(clamp(u * 3, 0, 1));
    for (const [n, zn] of [['L', 1], ['P', -1]]) {
      q[n + 'x'] = lerp(q[n + 'x'], zn * (.19 + Math.sin(a) * R), wn); q[n + 'y'] = lerp(q[n + 'y'], 1.43 - Math.cos(a) * R, wn); q[n + 'z'] = lerp(q[n + 'z'], .05, wn); q['lok' + n] = lerp(q['lok' + n], .1, wn);
    }
    q.pal = lerp(q.pal, .12, wn); q.kp -= .03 * u; q.gp += .03 * u;
  }
  // gest kierownika: wskazuje zawodnika, przywołuje go i pokazuje miejsce pod taśmą
  function gestZaproszenia(q) {
    znakUstawieni(q, znak);
    if (!pelna || G.faza !== 'prezentacja') return;
    const t = G.tFazy;
    for (const z of toczenie) {
      const u = (t - z.t0 + .45) / 1.55; if (u <= 0 || u >= 1) continue;
      const kat = clamp(this.ku(z.b.x, z.b.z), -1.3, 1.3), lewa = kat > 0, sila = smooth(clamp(Math.min(u, 1 - u) / .16, 0, 1)), zn = lewa ? 1 : -1;
      const pr = Math.max(0, Math.sin((u - .22) / .40 * TAU * 1.0)) * (u > .22 && u < .62 ? 1 : 0), dol = smooth(clamp((u - .62) / .18, 0, 1));
      // wyciągnięta ręka, dwa przywołania zgięciem łokcia, na koniec dłoń w dół ku taśmie
      const R = lerp(.53, .26, pr) * (1 - .12 * dol), wys = lerp(1.42 + .18 * pr, 1.02, dol), k2 = kat * (1 - .35 * dol);
      const X = zn * .19 + Math.sin(k2) * R, Z = Math.cos(k2) * R, n = lewa ? 'L' : 'P';
      q[n + 'x'] = lerp(q[n + 'x'], X, sila); q[n + 'y'] = lerp(q[n + 'y'], wys, sila); q[n + 'z'] = lerp(q[n + 'z'], Z, sila); q['lok' + n] = lerp(q['lok' + n], .6, sila);
      q.ko += kat * .35 * sila; q.go += kat * .35 * sila; q.kp += .10 * dol * sila; q.gp += .12 * dol * sila;
    }
  }
  function pomin() {
    if (!pelna || G.faza !== 'prezentacja') return;
    G.tFazy = Math.max(G.tFazy, PELNA); ustawToczenie(99);
    if (!kier) return;
    panie.forEach((o, i) => usiadz(o, o.krzeslo === undefined ? i : o.krzeslo)); const m = naStarcie(-.62, 0); kier.stan(m, m.przod + Math.PI, POZY.stoi);
  }
  const czas = () => pelna ? PELNA : KROTKA;

  function krok(dt) {
    if (!grupa) return;
    const t = G.tFazy, f = G.faza;
    if (f === 'prezentacja' && pelna) {
      ustawToczenie(t);
      if (t > wszyscyStoja() + .15) for (const o of panie) { if (!o.naTorze || o.wyszla) continue;
        const i = o.krzeslo, k = KRZESLO(i), a = naStarcie(1.55, -TRK.HW - 1.1), b = naStarcie(k.ds, k.lat + .40);
        o.wyszla = true; o.cel = POZY.niesie; o.szybko = 5; o.idz([a, b], 2.05 - i * .13, q => { q.kierCel = b.zewn; q.siadaj = .55; }); }
    } else if (toczenie.length && f !== 'prezentacja') { ustawToczenie(99); toczenie = []; }
    if (!kier) return;
    for (const o of panie) if (o.siadaj > 0) { o.siadaj -= dt; if (o.siadaj <= 0) { o.cel = POZY.siedzi; o.siad = true; o.szybko = 4.5; } }

    if (etap === 'pod' && (f === 'podTasma' || (f === 'prezentacja' && t > czas() - (ZNAK - .35)))) znak += dt;
    if (f === 'podTasma' && etap === 'pod' && znak >= ZNAK) { etap = 'za'; const m = naStarcie(-4.0, 0); kier.idz([m], 1.65, q => { q.kierCel = m.przod; }); }
    if ((f === 'jazda' || f === 'meta') && etap !== 'poza' && t > .9) { etap = 'poza'; const m = miejsceKier(); kier.idz([naStarcie(-3.6, -TRK.HW + 1.2), naStarcie(-2.2, -TRK.HW - 1.3), m], 1.65, q => { q.kierCel = m.zewn; }); }
    // na kogo patrzą
    const lid = f === 'jazda' || f === 'meta' ? kolejnosc()[0] : null;
    if (f === 'prezentacja' || !lid) kier.patrz = etap === 'pod' && znak > 0 ? Math.sin((znak - .15) * 4.2) * .55 : f === 'podTasma' ? Math.sin(t * 1.7) * .5 : 0; else kier.patrz = kier.rusza() ? 0 : kier.ku(lid.x, lid.z);
    for (const o of panie) o.patrz = lid && o.siad ? o.ku(lid.x, lid.z) * .8 : 0;
    const alarm = f === 'tasma';
    for (const o of wir) { o.cel = alarm ? POZY.macha : POZY.pilnuje; o.szybko = 5; o.patrz = lid ? o.ku(lid.x, lid.z) : Math.sin(o.t * .3 + o.los * 9) * .5; }

    // kto stoi daleko, rusza się co kilka klatek; kto poza kadrem — wcale
    licz++; let ruch = false; const kc = kam.position;
    osoby.forEach((o, i) => {
      o.dtS = (o.dtS || 0) + dt; const d = Math.hypot(o.x - kc.x, o.z - kc.z), co = o.rusza() || d < 14 ? 1 : d < 45 ? 2 : 5;
      o.siatka.visible = d < (Jakosc.p.prosteMaterialy ? 60 : 160);
      const zb = d < 24 * 40 / Math.max(20, kam.fov); if (zb !== (o.siatka.geometry === o.bliska)) o.siatka.geometry = zb ? o.bliska : o.daleka;
      if ((licz + i) % co) return;
      o.krok(Math.min(o.dtS, .12)); o.dtS = 0; o.siatka.castShadow = Jakosc.p.cienZawodnika && Math.max(Math.abs(o.x - cel.x), Math.abs(o.z - cel.z)) < Jakosc.p.cienZasieg * .66; cien(o, i); ruch = true;
    });
    if (ruch) { cienie.geometry.attributes.position.needsUpdate = true; cienie.geometry.attributes.aSila.needsUpdate = true; }
  }

  /* ---------- kamera prezentacji: cztery ujęcia jak w transmisji ---------- */
  function kamera(k) {
    if (!pelna) return false;
    const t = G.tFazy; let a, c, f;
    if (t < 3.3) { const u = smooth(clamp(t / 3.3, 0, 1)); a = [lerp(-10.8, -9.7, u), lerp(-1.6, .2, u), 2.6]; c = [1.35, lerp(-.5, -.1, u), 1.25]; f = 67; }      // panie podchodzą, widok zza zawodników
    else if (t < 6.5) { const u = (t - 3.3) / 3.2; a = [lerp(-5.2, -4.0, u), TRK.HW + 1.0, 2.9]; c = [.4, -1.3, .9]; f = 68; }                                // wzdłuż taśmy: zawodnicy podjeżdżają do pań
    else if (t < 10) { const u = smooth(clamp((t - 6.5) / 3.5, 0, 1)); a = [lerp(7.4, 6.6, u), lerp(1.6, -2.2, u), 1.75]; c = [0, lerp(.4, -3.0, u), 1.1]; f = 66; }  // panie schodzą
    else { const u = smooth(clamp((t - 10) / 2.6, 0, 1)); a = [lerp(-9.5, -8.2, u), lerp(-2.2, -.6, u), lerp(2.5, 2.1, u)]; c = [1.5, 0, 1.0]; f = 74; }       // zza pleców zawodników, znak kierownika
    const p = naStarcie(a[0], a[1]), q = naStarcie(c[0], c[1]); k.up.set(0, 1, 0); k.near = .28; k.position.set(p.x, a[2], p.z); k.lookAt(q.x, c[2], q.z); k.fov = fovZPoziomego(f); k.updateProjectionMatrix();
    return true;
  }
  return { buduj, nowyBieg, krok, kamera, pomin, czas, srodek: cel, get pelna() { return pelna && G.faza === 'prezentacja'; }, get osoby() { return osoby; }, get kierownik() { return kier; }, get panie() { return panie; }, get wirazowi() { return wir; } };
})();
