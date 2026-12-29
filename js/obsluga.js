/* =====================================================================
   OBSŁUGA ZAWODÓW

   Ludzie, bez których nie ma biegu:
     kierownik startu  ustawia zawodników pod taśmą, przy zielonym świetle
                       przechodzi za nich, a po starcie schodzi na murawę
                       obok maszyny startowej,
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

/* ---------- SIATKA I SZKIELET ---------- */
const Postac = (() => {
  const KOSCI = ['biodra', 'kreg', 'klatka', 'glowa', 'ramL', 'przL', 'ramP', 'przP', 'udoL', 'golL', 'stoL', 'udoP', 'golP', 'stoP', 'tablica', 'drzewce', 'plat'];
  const NR = {}; KOSCI.forEach((n, i) => NR[n] = i);
  const RODZIC = { kreg: 'biodra', klatka: 'kreg', glowa: 'klatka', ramL: 'klatka', przL: 'ramL', ramP: 'klatka', przP: 'ramP', udoL: 'biodra', golL: 'udoL', stoL: 'golL', udoP: 'biodra', golP: 'udoP', stoP: 'golP', plat: 'drzewce' };
  // wymiary: m — mężczyzna, k — kobieta (całość i tak jest potem skalowana do wzrostu)
  const MIARY = {
    m: { bark: 0.200, biodro: 0.092, gr: 1, noga: 1, tors: [[0.86, .166, .118, 0], [0.96, .165, .118, 0], [1.07, .158, .116, .004], [1.18, .166, .118, .004], [1.30, .182, .124, .002], [1.39, .184, .114, -.004], [1.44, .168, .098, -.008], [1.475, .128, .082, -.010], [1.505, .078, .068, -.008], [1.53, .062, .062, -.002]] },
    k: { bark: 0.172, biodro: 0.088, gr: 0.78, noga: 0.86, tors: [[0.86, .164, .118, -.004], [0.96, .156, .112, -.004], [1.07, .122, .092, .002], [1.18, .134, .100, .004], [1.29, .150, .120, .010], [1.38, .152, .102, 0], [1.435, .142, .086, -.008], [1.468, .104, .070, -.008], [1.497, .060, .054, -.008], [1.525, .050, .050, -.004]] }
  };
  const UDO = 0.42, GOLEN = 0.41, KOSTKA = 0.09, RAMIE = 0.29, PRZED = 0.255;
  const spoczynek = t => { const M = MIARY[t]; return {
    biodra: [0, .96, 0], kreg: [0, 1.05, 0], klatka: [0, 1.20, 0], glowa: [0, 1.505, 0],
    ramL: [M.bark, 1.43, -.005], przL: [M.bark, 1.14, -.005], ramP: [-M.bark, 1.43, -.005], przP: [-M.bark, 1.14, -.005],
    udoL: [M.biodro, .92, 0], golL: [M.biodro, .50, 0], stoL: [M.biodro, .09, 0], udoP: [-M.biodro, .92, 0], golP: [-M.biodro, .50, 0], stoP: [-M.biodro, .09, 0],
    tablica: [0, 0, 0], drzewce: [0, 0, 0], plat: [0, .52, 0] }; };

  class Siatka {
    constructor(g) { this.g = g; this.p = []; this.n = []; this.u = []; this.c = []; this.r = []; this.si = []; this.sw = []; this.i = []; }
    w(p, n, uv, m, ao, k) {
      this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[0], uv[1]);
      this.c.push(m.k[0] * ao, m.k[1] * ao, m.k[2] * ao); this.r.push(m.r, m.m || 0);
      // waga: 'kość' albo ['kość', 'druga', udział pierwszej]
      if (typeof k === 'string') { this.si.push(NR[k], 0, 0, 0); this.sw.push(1, 0, 0, 0); }
      else { this.si.push(NR[k[0]], NR[k[1]], 0, 0); this.sw.push(k[2], 1 - k[2], 0, 0); }
      return this.p.length / 3 - 1;
    }
    /* Powłoka z pierścieni. Pierścień: [wzdłuż, rx, rz, przesunięcie z, kość, o]; oś 'y' w górę albo
       'z' do przodu. o: x — przesunięcie w bok, e — jak kanciasty, ao — przyciemnienie. */
    powloka(P, seg, m, o) {
      o = o || {}; seg = Math.max(o.min || 5, Math.round(seg * this.g));
      const S = [], os = o.os || 'y', b = this.p.length / 3, dod = o.dod || [0, 0, 0];
      for (const q of P) {
        const e = 2 / ((q[5] && q[5].e) || o.e || 2.2), x0 = ((q[5] && q[5].x) || 0) + (o.x || 0), rz = [];
        for (let i = 0; i <= seg; i++) {
          const a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a), f = v => Math.sign(v) * Math.pow(Math.abs(v), e);
          const x = -f(c) * q[1] + x0, z = f(s) * q[2];
          rz.push(os === 'y' ? [x + dod[0], q[0] + dod[1], z + q[3] + dod[2]] : [x + dod[0], q[3] - z + dod[1], q[0] + dod[2]]);
        }
        S.push(rz);
      }
      const y0 = P[0][0], y1 = P[P.length - 1][0];
      for (let j = 0; j < S.length; j++) for (let i = 0; i <= seg; i++) {
        const l = S[j][i ? i - 1 : seg - 1], pr = S[j][i < seg ? i + 1 : 1], d = S[Math.max(0, j - 1)][i], g = S[Math.min(S.length - 1, j + 1)][i];
        const a = [pr[0] - l[0], pr[1] - l[1], pr[2] - l[2]], h = [g[0] - d[0], g[1] - d[1], g[2] - d[2]];
        let n = [a[1] * h[2] - a[2] * h[1], a[2] * h[0] - a[0] * h[2], a[0] * h[1] - a[1] * h[0]]; const q = Math.hypot(...n) || 1; n = n.map(v => v / q);
        const R = P[j], uv = o.uv ? [o.uv[0] + i / seg * o.uv[2], o.uv[1] + (R[0] - y0) / (y1 - y0) * o.uv[3]] : BIEL_UV, k = typeof R[4] === 'function' ? R[4](S[j][i]) : R[4];
        this.w(S[j][i], n, uv, m, ((R[5] && R[5].ao) || 1), k);
      }
      for (let j = 0; j < S.length - 1; j++) for (let i = 0; i < seg; i++) { const a = b + j * (seg + 1) + i, c = a + seg + 1; this.i.push(a, a + 1, c, a + 1, c + 1, c); }
      for (const [t, j] of [[0, 0], [1, S.length - 1]]) if (!o.otwarte || !o.otwarte[t]) {         // denka
        const R = P[j], sr = [0, 0, 0], ile = seg; for (let i = 0; i < seg; i++) for (let c = 0; c < 3; c++) sr[c] += S[j][i][c] / ile;
        const n = os === 'y' ? [0, t ? 1 : -1, 0] : [0, 0, t ? 1 : -1], uv = o.uv ? [o.uv[0] + .01, o.uv[1] + (t ? o.uv[3] : 0)] : BIEL_UV, ao = (R[5] && R[5].ao) || 1, k = typeof R[4] === 'function' ? R[4](sr) : R[4];
        const c = this.w(sr, n, uv, m, ao, k), q = c + 1; for (let i = 0; i <= seg; i++) this.w(S[j][i], n, uv, m, ao, typeof R[4] === 'function' ? R[4](S[j][i]) : R[4]);
        for (let i = 0; i < seg; i++) t ? this.i.push(c, q + i, q + i + 1) : this.i.push(c, q + i + 1, q + i);
      }
    }
    kula(s, rx, ry, rz, k, m, seg) {
      const P = [], n = Math.max(3, Math.round(6 * this.g)); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n, c = Math.max(.12, Math.cos(a)); P.push([s[1] + Math.sin(a) * ry, rx * c, rz * c, s[2], k]); }
      this.powloka(P, seg || 9, m, { x: s[0], e: 2, otwarte: [1, 1] });
    }
    pudlo(s, w, k, m) {
      const [a, b, c] = w.map(v => v / 2);
      for (const [n, u, v] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]])
        this.plat([0, 1, 2].map(i => s[i] + n[i] * [a, b, c][i]), u.map((q, i) => q * [a, b, c][i]), v.map((q, i) => q * [a, b, c][i]), n, null, k, m);
    }
    // prostokąt: środek, połówki boków, normalna, wycinek tekstury
    plat(s, u, v, n, uv, k, m) {
      const q = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) q.push(this.w([0, 1, 2].map(i => s[i] + u[i] * a + v[i] * b), n, uv ? [uv[0] + (a + 1) / 2 * uv[2], uv[1] + (b + 1) / 2 * uv[3]] : BIEL_UV, m, 1, k));
      this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
    pret(a, b, r, k, m, seg) {                       // prosty pręt między punktami
      const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), z = d.map(v => v / L), p = Math.abs(z[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      let x = [p[1] * z[2] - p[2] * z[1], p[2] * z[0] - p[0] * z[2], p[0] * z[1] - p[1] * z[0]]; const l = Math.hypot(...x); x = x.map(v => v / l);
      const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; seg = seg || 5; const q = this.p.length / 3;
      for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, n = x.map((v, j) => v * Math.cos(t) + y[j] * Math.sin(t)); for (const s of [a, b]) this.w(s.map((v, j) => v + n[j] * r), n, BIEL_UV, m, 1, k); }
      for (let i = 0; i < seg; i++) { const c = q + i * 2; this.i.push(c, c + 2, c + 1, c + 1, c + 2, c + 3); }
    }
    gotowa(skora) {
      const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
      F('position', this.p, 3); F('normal', this.n, 3); F('uv', this.u, 2); F('color', this.c, 3); F('_rm', this.r, 2);
      if (skora) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); F('skinWeight', this.sw, 4); }
      g.setIndex(this.i);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, skora ? 1.15 : .6, 0), 1.75);
      return g;
    }
  }

  /* ---------- wspólna tekstura: koszulki, twarze, tablice ---------- */
  const AT = 1024, W = (x, y, w, h) => [x / AT, 1 - (y + h) / AT, w / AT, h / AT];
  const UV = { kier: W(0, 0, 512, 256), wir: W(512, 0, 512, 256), glowaM: W(0, 256, 512, 256), glowaK: W(512, 256, 512, 256), pani: W(0, 704, 512, 256), pulpit: W(600, 704, 400, 200),
    tab: [0, 1, 2, 3].map(i => W(i * 256 + 2, 514, 252, 186)) };
  const BIEL_UV = [560 / AT, 1 - 736 / AT];
  let plotnoA = null, tex = null, xA = null, matSkora = null, matZwykly = null;
  const PISMO = '"Barlow Condensed", Arial, sans-serif';
  function atlas() {
    if (tex) return;
    const S = Jakosc.p.prosteMaterialy ? 0.5 : 1;
    plotnoA = plotno(AT * S, AT * S); xA = plotnoA.getContext('2d'); xA.scale(S, S);
    const x = xA, pas = (kol, a, b, c, d) => { x.fillStyle = kol; x.fillRect(a, b, c, d); };
    const t = (s, a, b, r, kol, w) => { x.fillStyle = kol; x.font = `${w || 700} ${r}px ${PISMO}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, a, b); };
    pas('#ffffff', 0, 0, AT, AT);
    // Obwód tułowia: od prawego boku przez pierś (1/4) do lewego (1/2), plecy na 3/4.
    // kierownik startu — czarna bluza w białe pionowe pasy
    pas('#15171b', 0, 0, 512, 256);
    for (const u of [.085, .155, .345, .415, .585, .655, .845, .915]) {
      pas('#e9e9e6', u * 512 - 8, 38, 16, 150);
      for (let i = 0; i < 9; i++) pas('#e9e9e6', u * 512 - 8 + i * .7, 190 + i * 5, 16 - i * 1.4, 2.6);   // pas rozpływa się ku dołowi
    }
    pas('#0b0c0f', 125, 20, 5, 236); t('KIEROWNIK', 384, 88, 27, '#f2f2ee', 800); t('STARTU', 384, 114, 27, '#f2f2ee', 800); t('ŻWIR', 160, 84, 17, '#e2433a', 800);
    // wirażowy — czarna bluza z napisem na plecach
    pas('#16181c', 512, 0, 512, 256); t('WIRAŻOWY', 896, 92, 34, '#f2f2ee', 800); pas('#0a0b0d', 512 + 125, 14, 5, 242);
    pas('#5a5e66', 512 + 128, 16, 1.5, 238); t('METANOL', 512 + 162, 84, 15, '#e9e9e6', 800);
    // panie — jasna koszulka barwiona kolorem kasku: tu tylko cienie, lamówki i napisy
    pas('#ffffff', 0, 704, 512, 256); pas('#d9d9d9', 0, 930, 512, 30); pas('rgba(0,0,0,.10)', 126, 730, 3, 60);
    t('SZPRYCHA', 384, 800, 30, '#1b1e24', 800); t('ŻWIR', 162, 800, 17, '#1b1e24', 800);
    // głowy: twarz wypada na 1/4 obwodu, reszta to skóra przechodząca w włosy
    for (const [ox, kob] of [[0, false], [512, true]]) {
      const sk = kob ? '#d9a98a' : '#c08d6c', ciem = kob ? '#b98264' : '#94664a', wl = kob ? '#5a3a22' : '#4a4640', cx = ox + 128, Y = q => 256 + (1 - q) * 256;   // q: 0 broda, 1 czubek
      pas(sk, ox, 256, 512, 256);
      pas(wl, ox, 256, 512, 62); pas(wl, ox + 262, 256, 246, kob ? 256 : 150);                  // włosy z tyłu
      const g = x.createLinearGradient(0, Y(.35), 0, Y(0)); g.addColorStop(0, 'rgba(90,50,30,0)'); g.addColorStop(1, 'rgba(90,50,30,.45)'); x.fillStyle = g; x.fillRect(ox, Y(.35), 512, 256 * .35);
      if (!kob) { x.fillStyle = 'rgba(60,48,42,.28)'; x.beginPath(); x.ellipse(cx, Y(.14), 62, 34, 0, 0, 7); x.fill(); }     // zarost
      for (const s of [-1, 1]) {
        const ex = cx + s * 25, ey = Y(.535);
        x.fillStyle = 'rgba(90,50,35,.35)'; x.beginPath(); x.ellipse(ex, ey - 2, 18, 12, 0, 0, 7); x.fill();
        x.fillStyle = '#f0ece6'; x.beginPath(); x.ellipse(ex, ey, 11, 5.2, 0, 0, 7); x.fill(); x.fillStyle = '#2b2119'; x.beginPath(); x.arc(ex, ey, 4.6, 0, 7); x.fill();
        x.strokeStyle = kob ? '#22150e' : '#3a2a20'; x.lineWidth = kob ? 3.4 : 2; x.beginPath(); x.ellipse(ex, ey + 1, 12, 7, 0, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
        x.strokeStyle = wl; x.lineWidth = kob ? 3.4 : 6; x.beginPath(); x.moveTo(ex - s * 11, ey - 13); x.quadraticCurveTo(ex, ey - 19, ex + s * 14, ey - 13); x.stroke();
      }
      x.strokeStyle = ciem; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx - 8, Y(.375)); x.quadraticCurveTo(cx, Y(.35), cx + 8, Y(.375)); x.stroke();
      x.fillStyle = kob ? '#b4474a' : '#9a5a4a'; x.beginPath(); x.ellipse(cx, Y(.235), kob ? 15 : 16, kob ? 5.6 : 3.8, 0, 0, 7); x.fill();
      x.strokeStyle = 'rgba(60,20,20,.7)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(cx - 14, Y(.238)); x.quadraticCurveTo(cx, Y(kob ? .222 : .23), cx + 14, Y(.238)); x.stroke();
    }
    // pulpit maszyny startowej
    pas('#23272d', 600, 704, 400, 200); pas('#e8e6df', 616, 720, 368, 74); t('START', 800, 759, 66, '#1b1e24', 800);
    for (let i = 0; i < 5; i++) { x.fillStyle = ['#c9281e', '#2f9a46', '#e8b21c', '#d8d8d4', '#d8d8d4'][i]; x.beginPath(); x.arc(652 + i * 74, 846, 17, 0, 7); x.fill(); x.strokeStyle = '#0c0d10'; x.lineWidth = 5; x.stroke(); }
    tex = new THREE.CanvasTexture(plotnoA); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = Jakosc.p.aniz;
    matSkora = materialModelu({ map: tex, kolory: true, skin: true, odbicia: .5 }); matZwykly = materialModelu({ map: tex, kolory: true, odbicia: .6 });
    matZwykly.customProgramCacheKey = matSkora.customProgramCacheKey = () => 'obsluga';
  }
  // tablice: numer na białym polu w ramce koloru kasku
  function tablice(lista) {
    atlas(); const x = xA;
    lista.forEach((q, i) => {
      if (!q) return; const X = i * 256, Y = 512;
      x.fillStyle = q.kol; x.fillRect(X, Y, 256, 190); x.fillStyle = '#f7f6f1'; x.fillRect(X + 16, Y + 16, 224, 158);
      x.fillStyle = '#14161a'; x.font = `800 158px ${PISMO}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(q.numer), X + 128, Y + 104);
    });
    tex.needsUpdate = true;
  }

  /* ---------- ubieranie ---------- */
  const M = (h, r, m) => ({ k: kolorLin(h), r: r === undefined ? .85 : r, m: m || 0 });
  const zgiecie = (g, d, y, sr) => [g, d, clamp(.5 + (y - sr) / .11, 0, 1)];      // płynne przejście wagi w stawie
  function glowa(S, kob, czapka) {
    const sz = kob ? .93 : 1, nos = kob ? .72 : 1, G = [[1.560, .026, .030, .050], [1.576, .046, .056, .034], [1.605, .058, .076, .020], [1.645, .067, .089, .009], [1.685, .073, .096, .003], [1.725, .075, .098, -.002], [1.760, .069, .089, -.005], [1.787, .048, .062, -.006], [1.800, .018, .024, -.006]];
    S.powloka(G.map(q => [q[0], q[1] * sz, q[2] * sz, q[3], 'glowa']), 16, M('#ffffff', .62), { uv: kob ? UV.glowaK : UV.glowaM, e: 2.1, min: 8 });
    const sk = M(kob ? '#d9a98a' : '#c08d6c', .62);
    S.powloka([[1.46, .056 * sz, .058 * sz, -.012, 'klatka'], [1.53, .050 * sz, .054 * sz, -.006, ['klatka', 'glowa', .5]], [1.60, .050 * sz, .056 * sz, .002, 'glowa', { ao: .7 }]], 10, sk, { otwarte: [1, 1] });
    S.powloka([[1.640, .013 * nos, .012 * nos, .092 * sz, 'glowa'], [1.652, .015 * nos, .021 * nos, .094 * sz, 'glowa'], [1.688, .008 * nos, .009 * nos, .093 * sz, 'glowa']], 6, sk, { min: 4 });     // nos
    const cz = M(czapka, .8), ck = Object.assign({}, cz, { k: cz.k.map(v => v * .72) });
    S.powloka([[1.712, .080, .104, -.003, 'glowa', { ao: .8 }], [1.745, .081, .105, -.004, 'glowa'], [1.783, .068, .088, -.008, 'glowa'], [1.812, .040, .052, -.010, 'glowa'], [1.822, .010, .012, -.010, 'glowa']], 14, cz, { otwarte: [1, 0], e: 2.1 });
    S.powloka([[.070, .074, .009, 1.722, 'glowa'], [.120, .070, .007, 1.717, 'glowa'], [.160, .052, .005, 1.708, 'glowa'], [.174, .024, .003, 1.703, 'glowa']], 10, ck, { os: 'z', e: 2.6 });  // daszek
    if (!kob) for (const s of [-1, 1]) S.kula([s * .076, 1.655, -.008], .012, .032, .020, 'glowa', sk, 6);
  }
  function reka(S, strona, kob, rekaw, dlugi) {
    const s = strona === 'L' ? 1 : -1, b = MIARY[kob ? 'k' : 'm'].bark, g = kob ? .80 : 1, ra = 'ram' + strona, pr = 'prz' + strona, x = q => ({ x: s * (b + q) }), sk = M(kob ? '#d9a98a' : '#c08d6c', .62);
    S.kula([s * (b - .012), 1.424, -.006], .058 * g, .058 * g, .064 * g, 'klatka', rekaw, 11);        // bark: wypełnia szczelinę, gdy ręka idzie w górę
    const R = [[1.478, .034 * g, .040 * g, -.010, ['klatka', ra, .8], x(-.055)], [1.468, .052 * g, .060 * g, -.008, ['klatka', ra, .5], x(-.030)], [1.435, .062 * g, .068 * g, -.006, [ra, 'klatka', .8], x(-.010)],
      [1.37, .058 * g, .064 * g, -.005, ra, x(0)], [1.28, .051 * g, .057 * g, -.005, ra, x(.002)], [1.20, .047 * g, .052 * g, -.005, zgiecie(ra, pr, 1.20, 1.14), x(.002)], [1.14, .045 * g, .050 * g, -.005, zgiecie(ra, pr, 1.14, 1.14), x(.002)],
      [1.08, .045 * g, .049 * g, -.004, zgiecie(ra, pr, 1.08, 1.14), x(.002)], [.99, .040 * g, .043 * g, -.002, pr, x(.002)], [.905, .032 * g, .036 * g, 0, pr, x(.002)]];
    if (dlugi) { S.powloka(R.slice().reverse(), 11, rekaw, { otwarte: [0, 1] }); }
    else { S.powloka(R.slice(0, 5).reverse().map(q => [q[0], q[1] * 1.10, q[2] * 1.10].concat(q.slice(3))), 11, rekaw, { otwarte: [0, 1] }); S.powloka(R.slice(4).reverse().map(q => [q[0], q[1] * .86, q[2] * .86].concat(q.slice(3))), 9, sk, { otwarte: [1, 1] }); }
    // dłoń z lekko zgiętymi palcami i kciuk
    S.powloka([[.735, .010, .020, .026, pr, x(-.006)], [.760, .014, .034, .018, pr, x(-.002)], [.815, .016, .042, .008, pr, x(0)], [.865, .019, .038, .003, pr, x(0)], [.910, .022 * g, .026 * g, 0, pr, x(.002)]].map(q => [q[0], q[1] * (kob ? .85 : 1), q[2] * (kob ? .85 : 1)].concat(q.slice(3))), 8, sk, { otwarte: [0, 1], e: 2.6 });
    S.powloka([[.790, .009, .010, .058, pr, x(-.008)], [.850, .012, .013, .036, pr, x(-.004)]], 6, sk, { min: 4 });
  }
  function noga(S, strona, kob, mat, but, dol) {
    const s = strona === 'L' ? 1 : -1, b = MIARY[kob ? 'k' : 'm'].biodro, g = kob ? .84 : 1, u = 'udo' + strona, k = 'gol' + strona, st = 'sto' + strona, x = q => ({ x: s * (b + (q || 0)) }), l = kob ? .80 : 1;
    S.powloka([[.055, .052 * (kob ? .74 : 1.05), .068 * (kob ? .66 : 1.05), -.004, st, x()], [.10, .049 * l, .060 * l, -.006, [k, st, .5], x()], [.20, .049 * l, .056 * l, -.006, k, x()], [.34, .056 * g, .066 * g, -.012, k, x()], [.44, .056 * g, .064 * g, -.004, zgiecie(u, k, .44, .50), x()],
      [.50, .058 * g, .066 * g, .002, zgiecie(u, k, .50, .50), x()], [.56, .061 * g, .069 * g, .002, zgiecie(u, k, .56, .50), x()], [.68, .074 * g, .084 * g, 0, u, x()], [.80, .086 * g, .100 * g, -.002, [u, 'biodra', .9], x(.002)], [.88, .088 * g, .108 * g, -.004, [u, 'biodra', .62], x(0)], [.95, .080 * g, .104 * g, -.004, [u, 'biodra', .25], x(-.004)]], 12, mat, { otwarte: [0, 1] });
    const w = kob ? .84 : 1;
    S.powloka([[-.082, .026 * w, .030, .046, st, x()], [-.066, .038 * w, .042, .046, st, x()], [-.01, .041 * w, .048, .050, st, x()], [.05, .043 * w, .037, .040, st, x()], [.12, .046 * w, .028, .031, st, x()], [.168 * w, .036 * w, .021, .025, st, x()], [.186 * w, .018 * w, .013, .019, st, x()]], 10, but, { os: 'z', e: 2.9 });
    S.powloka([[-.086, .030 * w, .008, .008, st, x()], [.04, .047 * w, .009, .009, st, x()], [.13, .050 * w, .009, .009, st, x()], [.192 * w, .022 * w, .007, .010, st, x()]], 10, dol, { os: 'z', e: 3.2 });      // podeszwa
  }
  const tulowWagi = y => y < 1.0 ? 'biodra' : y < 1.10 ? ['kreg', 'biodra', .6] : y < 1.22 ? ['klatka', 'kreg', .5] : 'klatka';

  function mezczyzna(S, o) {
    const T = MIARY.m.tors, czarny = M(o.spodnie, .9), biel = M('#ffffff', .85);
    S.powloka(T.map(q => [q[0], q[1], q[2], q[3], tulowWagi(q[0]), { ao: q[0] < .9 ? .82 : 1 }]), 20, biel, { uv: o.uv, e: 2.5, min: 10 });
    S.powloka([[.80, .108, .088, -.004, 'biodra'], [.85, .150, .108, -.002, 'biodra'], [.93, .156, .110, -.002, 'biodra']], 14, czarny, { otwarte: [0, 1], e: 2.4 });
    S.powloka([[1.47, .092, .080, -.012, 'klatka'], [1.505, .072, .072, -.006, 'klatka'], [1.545, .067, .067, -.002, 'klatka']], 12, M(o.kolnierz, .85), { otwarte: [1, 1] });
    for (const s of ['L', 'P']) { reka(S, s, false, M(o.rekaw, .85), true); noga(S, s, false, czarny, M('#17181b', .6), M(o.podeszwa || '#0c0c0e', .8)); }
    glowa(S, false, o.czapka);
    if (o.sluchawki) {
      const cz = M(o.sluchawki, .4), c = M('#15161a', .6);
      for (const s of [-1, 1]) { S.kula([s * .088, 1.662, -.008], .022, .046, .038, 'glowa', cz, 9); S.kula([s * .076, 1.662, -.008], .016, .042, .034, 'glowa', c, 8); }
      let p = null; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8, q = [Math.cos(a) * .096, 1.69 + Math.sin(a) * .145, -.012]; if (p) S.pret(p, q, .009, 'glowa', c, 4); p = q; }
      S.pret([.088, 1.645, .02], [.040, 1.600, .108], .004, 'glowa', c, 4);                       // mikrofon
    }
    if (o.choragiewka) {
      S.pret([0, -.16, 0], [0, .80, 0], .011, 'drzewce', M('#b58a55', .7), 6);
      const kr = M('#c3121a', .8), nx = Math.max(3, Math.round(6 * S.g)), ny = 3;
      for (const str of [1, -1]) {                                                          // płat widać z obu stron
        const b = S.p.length / 3;
        for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / ny, f = u * TAU * 1.4 + v * .8; S.w([u * .56, .26 + v * .52 - u * u * .05, Math.sin(f) * .045 * u], [-Math.cos(f) * .5 * u * str, 0, str * .87], BIEL_UV, kr, .86 + .14 * Math.sin(f + str), i ? 'plat' : 'drzewce'); }
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i, c = a + nx + 1; str > 0 ? S.i.push(a, a + 1, c, a + 1, c + 1, c) : S.i.push(a, c, a + 1, a + 1, c, c + 1); }
      }
    }
  }
  function kobieta(S, o) {
    const T = MIARY.k.tors, kol = M(o.kolor, .8), drugi = M(o.drugi, .8), getry = M('#17191e', .7);
    S.powloka(T.map(q => [q[0], q[1], q[2], q[3], tulowWagi(q[0])]), 18, kol, { uv: UV.pani, e: 2.2, min: 9 });
    S.powloka([[1.462, .084, .068, -.012, 'klatka'], [1.50, .060, .058, -.006, 'klatka'], [1.525, .058, .056, -.002, 'klatka']], 11, drugi, { otwarte: [1, 1] });
    // spódniczka do pół uda: dół idzie za udami, więc układa się także na krześle
    const zU = ile => p => { const s = p[0] > 0 ? 'udoL' : 'udoP'; return [s, 'biodra', ile * clamp(.66 + Math.abs(p[0]) / .16, 0, 1)]; };
    const sp = [[.660, .212, .178, 0, zU(.96), { ao: .9 }], [.690, .207, .172, 0, zU(.94)], [.780, .190, .155, 0, zU(.82)], [.870, .174, .134, -.002, zU(.45)], [.960, .160, .116, -.004, 'biodra'], [1.030, .134, .100, 0, 'biodra']];
    S.powloka(sp, 18, kol, { otwarte: [1, 1], e: 2.1, min: 10 }); S.powloka([[.655, .216, .182, 0, zU(.96)], [.688, .211, .176, 0, zU(.94)]], 18, drugi, { otwarte: [1, 1], e: 2.1, min: 10 });
    S.powloka([[1.008, .154, .118, 0, 'biodra'], [1.048, .142, .110, 0, 'biodra']], 14, drugi, { otwarte: [1, 1] });      // pasek
    for (const s of ['L', 'P']) { reka(S, s, true, kol, false); noga(S, s, true, getry, M('#e9e8e4', .6), M('#d4d3ce', .8)); }
    glowa(S, true, o.kolor);
    const wl = M(o.wlosy, .55);
    S.powloka([[1.575, .058, .034, -.062, 'glowa'], [1.63, .072, .056, -.044, 'glowa'], [1.70, .077, .072, -.032, 'glowa'], [1.745, .074, .074, -.028, 'glowa']], 12, wl, { otwarte: [0, 1] });
    S.powloka([[1.36, .012, .012, -.150, ['klatka', 'glowa', .6]], [1.44, .026, .024, -.152, ['glowa', 'klatka', .6]], [1.56, .034, .032, -.150, 'glowa'], [1.67, .032, .032, -.138, 'glowa'], [1.735, .020, .024, -.106, 'glowa']], 9, wl);     // koński ogon
    // tablica
    const t = UV.tab[o.nr], b = M('#ffffff', .7);
    S.plat([0, 0, .008], [.33, 0, 0], [0, .245, 0], [0, 0, 1], t, 'tablica', b); S.plat([0, 0, -.008], [-.33, 0, 0], [0, .245, 0], [0, 0, -1], t, 'tablica', b);
    const r = M(o.kolor, .6); for (const s of [-1, 1]) { S.pudlo([s * .333, 0, 0], [.014, .504, .022], 'tablica', r); S.pudlo([0, s * .248, 0], [.68, .014, .022], 'tablica', r); }
  }

  function stworz(typ, o) {
    atlas();
    const S = new Siatka(Jakosc.p.prosteMaterialy ? .55 : Jakosc.p.antialias ? 1.15 : .9);
    (typ === 'k' ? kobieta : mezczyzna)(S, o);
    // głowa i wszystko, co się jej trzyma, o 2,5 cm niżej: krótsza szyja
    for (let i = 0; i < S.si.length / 4; i++) for (let j = 0; j < 2; j++) if (S.si[i * 4 + j] === NR.glowa) S.p[i * 3 + 1] -= .025 * S.sw[i * 4 + j];
    const R = spoczynek(typ), kosci = KOSCI.map(n => { const b = new THREE.Bone(); b.name = n; return b; }), odw = KOSCI.map(n => new THREE.Matrix4().makeTranslation(-R[n][0], -R[n][1], -R[n][2]));
    const g = S.gotowa(true), m = new THREE.SkinnedMesh(g, matSkora), K = {};
    KOSCI.forEach((n, i) => { const r = RODZIC[n]; K[n] = kosci[i]; const q = r ? R[r] : [0, 0, 0]; kosci[i].position.set(R[n][0] - q[0], R[n][1] - q[1], R[n][2] - q[2]); if (r) kosci[NR[r]].add(kosci[i]); else m.add(kosci[i]); });
    m.bind(new THREE.Skeleton(kosci, odw), new THREE.Matrix4());
    m.scale.setScalar(o.wzrost / 1.82);
    return { siatka: m, K, R, typ, skala: o.wzrost / 1.82 };
  }

  /* ---------- POZA ----------
     Cała poza to lista liczb; przejścia między pozami to ich płynne mieszanie. */
  const POLA = ['hx', 'hy', 'hz', 'hp', 'hr', 'ho', 'kp', 'kr', 'ko', 'gp', 'go', 'Lx', 'Ly', 'Lz', 'Px', 'Py', 'Pz', 'lokL', 'lokP', 'tx', 'ty', 'tz', 'tp', 'to', 'tr', 'dx', 'dy', 'dz', 'fala'];
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _m = new THREE.Matrix4();
  const V = () => new THREE.Vector3(), _S = V(), _T = V(), _D = V(), _P = V(), _L = V(), _x = V(), _y = V(), _z = V(), _d2 = V();
  const qB = new THREE.Quaternion(), qK = new THREE.Quaternion(), qC = new THREE.Quaternion(), qU = new THREE.Quaternion(), qG = new THREE.Quaternion(), pB = V(), pK = V(), pC = V();
  // kość o osi -Y skierowana wzdłuż d, przodem możliwie w stronę f
  function ustawOs(q, d, f) { _y.copy(d).negate(); _z.copy(f).addScaledVector(_y, -f.dot(_y)); if (_z.lengthSq() < 1e-6) _z.set(0, .1, 1).addScaledVector(_y, -_y.z); _z.normalize(); _x.crossVectors(_y, _z); return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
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
    const K = o.K, R = o.R, r = (a, b) => [R[a][0] - R[b][0], R[a][1] - R[b][1], R[a][2] - R[b][2]];
    pB.set(p.hx, .96 + p.hy, p.hz); K.biodra.position.copy(pB); qB.setFromEuler(_e.set(p.hp, p.ho, p.hr)); K.biodra.quaternion.copy(qB);
    _q2.setFromEuler(_e.set(p.kp * .4, p.ko * .4, p.kr * .4)); K.kreg.quaternion.copy(_q2); qK.copy(qB).multiply(_q2); pK.set(...r('kreg', 'biodra')).applyQuaternion(qB).add(pB);
    _q2.setFromEuler(_e.set(p.kp * .6, p.ko * .6, p.kr * .6)); K.klatka.quaternion.copy(_q2); qC.copy(qK).multiply(_q2); pC.set(...r('klatka', 'kreg')).applyQuaternion(qK).add(pK);
    K.glowa.quaternion.setFromEuler(_e.set(p.gp, p.go, 0));
    for (const [s, zn, x, y, z, lok] of [['L', 1, p.Lx, p.Ly, p.Lz, p.lokL], ['P', -1, p.Px, p.Py, p.Pz, p.lokP]]) {
      _S.set(...r('ram' + s, 'klatka')).applyQuaternion(qC).add(pC);
      dwieKosci(_S, new THREE.Vector3(x, y, z), RAMIE, PRZED, new THREE.Vector3(zn * (.25 + lok), -.35, -1 + lok * .8), 1, qC, K['ram' + s], K['prz' + s]);
      const st = s === 'L' ? L : P;
      _S.set(...r('udo' + s, 'biodra')).applyQuaternion(qB).add(pB);
      dwieKosci(_S, new THREE.Vector3(st[0], st[1] + KOSTKA, st[2]), UDO, GOLEN, new THREE.Vector3(zn * .10, 0, 1), -1, qB, K['udo' + s], K['gol' + s]);
      K['sto' + s].quaternion.copy(_q.copy(qG).invert().multiply(_q2.setFromEuler(_e.set(st[3], st[4] || zn * .14, 0))));
    }
    K.tablica.position.set(p.tx, p.ty, p.tz); K.tablica.quaternion.setFromEuler(_e.set(p.tp, p.to, p.tr));
    if (o.flaga) {
      // drzewce trzymane w prawej dłoni, skierowane wzdłuż (dx, dy, dz); płat opada, gdy zwisa
      _D.set(p.dx, p.dy, p.dz).normalize(); K.drzewce.quaternion.copy(ustawOs(_q2, _P.copy(_D).negate(), _x.set(1, 0, .2)));
      K.drzewce.position.set(p.Px, p.Py, p.Pz).addScaledVector(_d2.set(0, 0, 0), 1);
      K.przP.updateWorldMatrix(true, false); _S.set(0, -.335, .03).applyMatrix4(K.przP.matrixWorld); o.siatka.worldToLocal(_S); K.drzewce.position.copy(_S);
      K.plat.scale.set(lerp(.26, 1, p.fala), 1, lerp(2.2, 1, p.fala));
    }
  }
  return { stworz, ustaw, tablice, POLA, Siatka, M, UV, zwykly: () => { atlas(); return matZwykly; } };
})();

/* ---------- LUDZIE NA STADIONIE ---------- */
const Obsluga = (() => {
  const PELNA = 9.8, KROTKA = 2.6;                          // długość prezentacji [s]
  const KASKI_PAN = ['#d81f1f', '#1f5fd6', '#f0f0ee', '#f2c500'], DRUGI = ['#f3f2ee', '#f3f2ee', '#22262d', '#22262d'], WLOSY = ['#3a2417', '#a97a42', '#1f1814', '#6b3a1e'];
  const ZWISA = [.27, .80, .06];                             // dłoń opuszczona luźno
  const STOI = { hx: 0, hy: -.012, hz: 0, hp: 0, hr: 0, ho: 0, kp: 0, kr: 0, ko: 0, gp: .02, go: 0, Lx: .245, Ly: .895, Lz: .04, Px: -.245, Py: .895, Pz: .04, lokL: .1, lokP: .1, tx: 0, ty: -3, tz: 0, tp: 0, to: 0, tr: 0, dx: -.12, dy: -1, dz: .22, fala: 0 };
  const poza = o => Object.assign({}, STOI, o);
  const POZY = {
    stoi: STOI,
    tablica: poza({ Lx: .27, Ly: 1.86, Lz: .07, Px: -.27, Py: 1.86, Pz: .07, lokL: .9, lokP: .9, ty: 2.17, tz: .10, kp: -.04, gp: .02 }),
    niesie: poza({ Px: -.27, Py: .90, Pz: .05, lokP: .2, tx: -.335, ty: .80, tz: .06, to: Math.PI / 2, tp: 0 }),
    siedzi: poza({ hy: -.435, hz: -.42, hp: -.06, kp: .06, Lx: .30, Ly: .86, Lz: .03, Px: -.30, Py: .86, Pz: .03, lokL: .5, lokP: .5, ty: .865, tz: .045, tp: -.42 }),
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
      const pol = this.v * okres * .6 / 2 / s, B = this.R.udoL[0];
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
      const wolnaL = c !== POZY.tablica && c !== POZY.siedzi, wolnaP = wolnaL && c !== POZY.niesie && !this.flaga, zam = .19 * clamp(this.v / 1.4, 0, 1.2);
      if (wolnaL) { q.Lz -= Math.cos(a) * zam; q.Ly += .05 * idzie * (1 - .6 * Math.cos(a)) * .7; } if (wolnaP) { q.Pz += Math.cos(a) * zam; q.Py += .05 * idzie * (1 + .6 * Math.cos(a)) * .7; }
      if (c === POZY.niesie) { q.ty += Math.cos(2 * a) * .012 * idzie; q.tz += Math.cos(a) * .03 * idzie; q.Pz += Math.cos(a) * .03 * idzie; }
      if (c === POZY.tablica) { const b = Math.sin(this.t * 1.25 + this.los * 4) * .05; q.tx += b; q.Lx += b; q.Px += b; q.tr = -b * .5; q.kr -= b * .8; }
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

  let grupa = null, kier = null, panie = [], wir = [], osoby = [], rekw = null, lampa = null, jakosc = '', toczenie = [], pelna = false, etap = '', cienie = null, licz = 0;

  /* ---------- rzeczy na murawie: maszyna startowa, krzesła, skrzynki wirażowych ---------- */
  const KRZESLO = i => ({ ds: 3.0 + i * .95, lat: -TRK.HW - 3.4 });
  const lukWir = () => [[TRK.SEG1, .16], [TRK.SEG1, .80], [TRK.SEG3, .20], [TRK.SEG3, .84]].map(([s, f]) => s + f * Math.PI * TRK.R);
  function budujRekwizyty() {
    const S = new Postac.Siatka(1), M = Postac.M, wys = [];
    const wstaw = (m, kierunek, rob) => { const b = S.p.length; rob(); const c = Math.cos(kierunek), s = Math.sin(kierunek); for (let i = b; i < S.p.length; i += 3) { for (const [A, q] of [[S.p, 1], [S.n, 0]]) { const x = A[i], z = A[i + 2]; A[i] = x * c + z * s + q * m.x; A[i + 2] = -x * s + z * c + q * m.z; } S.p[i + 1] -= .02; } };
    const ciemny = M('#2b3037', .6), jasny = M('#d9d8d2', .7), stal = M('#8d949b', .4, .6), czarny = M('#101216', .7);
    const pocz = naStarcie(-.15, -TRK.HW - 1.55);
    wstaw(pocz, pocz.zewn, () => {                                               // przodem do toru
      S.pudlo([0, .03, 0], [1.5, .06, 1.1], 'biodra', M('#b9b6ac', .9)); S.pudlo([0, .55, 0], [1.05, .98, .55], 'biodra', ciemny); S.pudlo([0, 1.06, -.02], [1.12, .05, .64], 'biodra', czarny);
      S.plat([0, .60, .281], [.46, 0, 0], [0, .23, 0], [0, 0, 1], Postac.UV.pulpit, 'biodra', M('#ffffff', .6)); S.plat([0, .60, -.281], [-.46, 0, 0], [0, .23, 0], [0, 0, -1], Postac.UV.pulpit, 'biodra', M('#ffffff', .6));
      S.pret([.38, 1.08, 0], [.38, 1.50, 0], .022, 'biodra', stal, 7); S.pudlo([.38, 1.52, 0], [.15, .05, .15], 'biodra', czarny);
    });
    for (let i = 0; i < 4; i++) { const k = KRZESLO(i), m = naStarcie(k.ds, k.lat);
      wstaw(m, m.zewn, () => { const b = M('#e4e3dd', .55); S.pudlo([0, .43, 0], [.44, .035, .42], 'biodra', b); S.pudlo([0, .70, -.215], [.42, .34, .03], 'biodra', b);
        for (const x of [-.19, .19]) { S.pret([x, 0, .18], [x, .43, .15], .013, 'biodra', stal, 5); S.pret([x, 0, -.24], [x, .86, -.21], .013, 'biodra', stal, 5); } }); }
    for (const s of lukWir()) { const m = fromTrack(s + 1.3, -TRK.HW - 2.5); wstaw(m, Math.atan2(m.hx, m.hz), () => { S.pudlo([0, .19, 0], [.36, .38, .5], 'biodra', czarny); S.pudlo([0, .39, 0], [.38, .03, .52], 'biodra', ciemny); }); }
    const g = S.gotowa(false); g.boundingSphere = null; g.computeBoundingSphere();
    const m = new THREE.Mesh(g, Postac.zwykly()); m.receiveShadow = true;
    lampa = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .12, 10), new THREE.MeshBasicMaterial({ color: 0x7a3c06 }));
    lampa.position.set(pocz.x + Math.cos(pocz.zewn) * .38, 1.585, pocz.z - Math.sin(pocz.zewn) * .38);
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
      const dx = x0 - L.lx, dz = z0 - L.lz, d = Math.hypot(dx, dz) || 1, ox = dx / d, oz = dz / d, dl = Math.min(3.1, d / L.ly) * wys, prawdziwy = m === 0 && o.siatka.castShadow && Jakosc.p.cienie && Math.max(Math.abs(o.x - cel.x), Math.abs(o.z - cel.z)) < Jakosc.p.cienZasieg * .66;
      for (let k = 0; k < 4; k++) { const sg = (k & 1 ? .26 : -.26), h = k >> 1, v = (a * 4 + k) * 3, x = x0 - oz * sg + ox * dl * h - ox * .05, z = z0 + ox * sg + oz * dl * h - oz * .05; P[v] = x; P[v + 1] = naSkroty(x, z) + .022; P[v + 2] = z; S[a * 4 + k] = prawdziwy ? 0 : .42 * Math.max(.35, 1 - d / 260); } }
  }
  const cel = { x: 0, z: 0 };

  /* ---------- budowa razem ze stadionem ---------- */
  function buduj(root) {
    if (typeof Postac === 'undefined') return;
    if (jakosc !== Jakosc.poziom) {
      osoby.forEach(o => { o.siatka.geometry.dispose(); if (o.siatka.skeleton.boneTexture) o.siatka.skeleton.boneTexture.dispose(); });
      jakosc = Jakosc.poziom;
      kier = new Osoba('m', { uv: Postac.UV.kier, spodnie: '#16181c', kolnierz: '#15171b', rekaw: '#15171b', czapka: '#a81d25', sluchawki: '#8c1a22', wzrost: 1.84, los: .3, podeszwa: '#d8d7d2' });
      wir = [0, 1, 2, 3].map(i => new Osoba('m', { uv: Postac.UV.wir, spodnie: '#14161a', kolnierz: '#16181c', rekaw: '#16181c', czapka: '#1a1c21', choragiewka: true, wzrost: [1.80, 1.75, 1.86, 1.78][i], los: .17 + i * .23 }));
      panie = KASKI_PAN.map((k, i) => new Osoba('k', { kolor: k, drugi: DRUGI[i], wlosy: WLOSY[i], nr: i, wzrost: [1.72, 1.70, 1.74, 1.71][i], los: .11 + i * .27 }));
      osoby = [kier].concat(panie, wir); kier.dolozGest = gestZaproszenia;
      if (cienie) cienie.geometry.dispose(); cienie = budujCienie(osoby.length);
    }
    grupa = new THREE.Group(); rekw = budujRekwizyty(); grupa.add(rekw, lampa, cienie); osoby.forEach(o => grupa.add(o.siatka)); root.add(grupa);
    lukWir().forEach((s, i) => { const p = fromTrack(s, -TRK.HW - 2.1); wir[i].stan(p, Math.atan2(-p.hz, p.hx), POZY.pilnuje); });
    naMiejsca(); osoby.forEach(o => o.krok(1 / 60)); licz = 0;
  }
  const miejsceKier = () => naStarcie(-1.35, -TRK.HW - 1.75);
  function usiadz(o, i) { const k = KRZESLO(i), m = naStarcie(k.ds, k.lat + .40); o.stan(m, m.zewn, POZY.siedzi); }
  // wszyscy na swoich miejscach poza torem
  function naMiejsca() { panie.forEach((o, i) => usiadz(o, i)); const m = miejsceKier(); kier.stan(m, m.zewn, POZY.stoi); etap = 'poza'; }

  /* ---------- przebieg prezentacji i startu ---------- */
  const ODJAZD = 2.7, PO_KOLEI = .85, TOCZY = 1.75, ZACZYNA = 3.6;
  function nowyBieg(czyPelna) {
    toczenie = []; pelna = false; if (!grupa) return;
    naMiejsca();
    if (G.tryb === 'trening') return;
    const m = naStarcie(-.62, 0); kier.stan(m, m.przod + Math.PI, POZY.stoi); etap = 'pod';
    if (!czyPelna) return;
    pelna = true;
    const wg = G.bikes.slice().sort((a, b) => a.obs.pole - b.obs.pole);
    toczenie = wg.map((b, i) => ({ b, x: b.x, z: b.z, hx: Math.sin(b.psi), hz: Math.cos(b.psi), t0: ZACZYNA + i * PO_KOLEI, od: ODJAZD + .25 * (i % 2) }));
    Postac.tablice(KASKI_PAN.map(k => { const b = G.bikes.find(q => q.kask.toLowerCase() === k); return b && { numer: b.numerMeczowy, kol: k }; }));
    // Pani stoi przed taśmą, obok toru jazdy swojego zawodnika. Najdalsza schodzi pierwsza
    // i siada najbliżej, dzięki czemu nie wpadają na siebie.
    panie.forEach((o, i) => { const b = G.bikes.find(q => q.kask.toLowerCase() === KASKI_PAN[i]); if (!b) return;
      const g = gate(b.obs.pole), p = naStarcie(1.35, g - .95); o.stan(p, p.przod, POZY.tablica); o.pole = b.obs.pole; o.wyszla = false; });
    ustawToczenie(0);
  }
  function ustawToczenie(t) {
    for (const q of toczenie) {
      const u = clamp((t - q.t0) / TOCZY, 0, 1), s = u * u * u * (u * (u * 6 - 15) + 10), ds = 30 * u * u * (u - 1) * (u - 1) / TOCZY, r = q.od * (1 - s);
      q.b.x = q.x - q.hx * r; q.b.z = q.z - q.hz * r; q.b.u = q.od * ds;
      const tt = toTrack(q.b.x, q.b.z); q.b.s = tt.s; q.b.lat = tt.lat;
    }
  }
  // gest kierownika: wskazuje zawodnika, przywołuje go i pokazuje miejsce pod taśmą
  function gestZaproszenia(q) {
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
    panie.forEach((o, i) => usiadz(o, o.krzeslo === undefined ? i : o.krzeslo)); const m = naStarcie(-.62, 0); kier.stan(m, m.przod + Math.PI, POZY.stoi);
  }
  const czas = () => pelna ? PELNA : KROTKA;

  function krok(dt) {
    if (!grupa) return;
    const t = G.tFazy, f = G.faza;
    if (f === 'prezentacja' && pelna) {
      ustawToczenie(t);
      const naTorze = panie.filter(o => o.cel === POZY.tablica || o.wyszla).sort((a, b) => b.pole - a.pole);
      naTorze.forEach((o, i) => { if (o.wyszla || t < 2.9 + i * .42) return;
        o.wyszla = true; o.krzeslo = i; o.cel = POZY.niesie; const k = KRZESLO(i), a = naStarcie(1.55, -TRK.HW - 1.1), b = naStarcie(k.ds, k.lat + .40);
        o.idz([a, b], 1.95 - i * .16, q => { q.kierCel = b.zewn; q.siadaj = .55; }); });
    } else if (toczenie.length && f !== 'prezentacja') { ustawToczenie(99); toczenie = []; }
    for (const o of panie) if (o.siadaj > 0) { o.siadaj -= dt; if (o.siadaj <= 0) { o.cel = POZY.siedzi; o.siad = true; o.szybko = 4.5; } }

    if (f === 'podTasma' && etap === 'pod' && t > .35) { etap = 'za'; const m = naStarcie(-4.0, 0); kier.idz([m], 1.65, q => { q.kierCel = m.przod; }); }
    if ((f === 'jazda' || f === 'meta') && etap !== 'poza' && t > .9) { etap = 'poza'; const m = miejsceKier(); kier.idz([naStarcie(-3.6, -TRK.HW + 1.2), naStarcie(-2.2, -TRK.HW - 1.3), m], 1.65, q => { q.kierCel = m.zewn; }); }
    // na kogo patrzą
    const lid = f === 'jazda' || f === 'meta' ? kolejnosc()[0] : null;
    if (f === 'prezentacja' || !lid) kier.patrz = f === 'podTasma' ? Math.sin(t * 1.7) * .5 : 0; else kier.patrz = kier.rusza() ? 0 : kier.ku(lid.x, lid.z);
    for (const o of panie) o.patrz = lid && o.siad ? o.ku(lid.x, lid.z) * .8 : 0;
    const alarm = f === 'tasma';
    for (const o of wir) { o.cel = alarm ? POZY.macha : POZY.pilnuje; o.szybko = 5; o.patrz = lid ? o.ku(lid.x, lid.z) : Math.sin(o.t * .3 + o.los * 9) * .5; }

    // kto stoi daleko, rusza się co kilka klatek; kto poza kadrem — wcale
    licz++; let ruch = false; const kc = kam.position;
    osoby.forEach((o, i) => {
      o.dtS = (o.dtS || 0) + dt; const d = Math.hypot(o.x - kc.x, o.z - kc.z), co = o.rusza() || d < 14 ? 1 : d < 45 ? 2 : 5;
      o.siatka.visible = d < (Jakosc.p.prosteMaterialy ? 60 : 160);
      if ((licz + i) % co) return;
      o.krok(Math.min(o.dtS, .12)); o.dtS = 0; o.siatka.castShadow = Jakosc.p.cienZawodnika; cien(o, i); ruch = true;
    });
    if (ruch) { cienie.geometry.attributes.position.needsUpdate = true; cienie.geometry.attributes.aSila.needsUpdate = true; }
    const swieci = f === 'podTasma' || f === 'prezentacja'; lampa.material.color.setHex(swieci && G.t * 2.2 % 1 < .5 ? 0xffb03a : 0x7a3c06);
  }

  /* ---------- kamera prezentacji: trzy ujęcia jak w transmisji ---------- */
  function kamera(k) {
    if (!pelna) return false;
    const t = G.tFazy; let a, c, f;
    if (t < 3.7) { const u = smooth(clamp(t / 3.7, 0, 1)); a = [lerp(11.5, 9.0, u), lerp(-3.4, 3.0, u), 1.9]; c = [0, lerp(-1.9, 1.7, u), 1.4]; f = 62; }        // panie z tablicami
    else if (t < 7.0) { const u = (t - 3.7) / 3.3; a = [lerp(3.6, 2.6, u), TRK.HW - .9, 1.65]; c = [-1.6, -1.2, .95]; f = 70; }                              // zaproszenie pod taśmę
    else { const u = smooth(clamp((t - 7.0) / 2.8, 0, 1)); a = [lerp(-9.5, -8.2, u), lerp(-2.2, -.6, u), lerp(2.5, 2.1, u)]; c = [1.5, 0, 1.0]; f = 74; }      // zza pleców zawodników
    const p = naStarcie(a[0], a[1]), q = naStarcie(c[0], c[1]); k.up.set(0, 1, 0); k.near = .28; k.position.set(p.x, a[2], p.z); k.lookAt(q.x, c[2], q.z); k.fov = fovZPoziomego(f); k.updateProjectionMatrix();
    return true;
  }
  return { buduj, nowyBieg, krok, kamera, pomin, czas, srodek: cel, get pelna() { return pelna && G.faza === 'prezentacja'; }, get osoby() { return osoby; }, get kierownik() { return kier; }, get panie() { return panie; }, get wirazowi() { return wir; } };
})();
