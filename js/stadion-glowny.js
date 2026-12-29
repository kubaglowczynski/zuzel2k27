/* =====================================================================
   STADION GŁÓWNY

   Odwzorowany ze zdjęć prawdziwego obiektu żużlowego, bez jego nazwy,
   napisów i reklam. Niska, jednopoziomowa niecka błękitnych krzesełek
   otacza cały tor, a w łukach odsuwa się od bandy. Do tego:

     prosta startowa   budynek główny: przeszklone piętro z błękitnym pasem,
                       przezroczysty okap, sześć skrzyń na dachu
     łuk 1-2           biała platforma z krytą lożą i telebimem na koronie
     prosta przeciwna  brama parku maszyn wycięta w trybunie łukiem
     łuk 3-4           wygięte, białe zadaszenie nad strefą przy torze

   Wszystko trafia do tych samych pięciu wypieczonych siatek co w stadionie
   klubowym, więc karta graficzna rysuje je tyloma samymi wywołaniami.
   ===================================================================== */
const GLOWNY = {
  start: 5.0,                 // od bandy do pierwszego rzędu na prostej [m]
  odsun: 9.0,                 // o tyle dalej stoi trybuna w połowie łuku [m]
  rzedy: 12, glebokosc: 1.2, stopien: 0.58, dol: 1.0,
  sektor: 11.5, schody: 1.2, krzeslo: 0.63,
  budynek: 20,                // połowa długości budynku głównego [m]
  brama: 9.5,                 // połowa szerokości bramy parku maszyn [m]
  loza: [0.44, 0.66],         // łuk 1-2: zakres platformy (faza łuku 0..1)
  dach34: [0.34, 0.74],       // łuk 3-4: zakres białego zadaszenia
  niskie: 6                   // tyle dolnych rzędów ustępuje miejsca obu tym strefom
};

function budujStadionGlowny(root) {
  const T = GLOWNY, HW = TRK.HW, L = TRK.L, kl = G.klubGosp, tM = HW + 0.15;
  const beton = new Wypiek(), gladkie = new Wypiek(), krzesla = new Wypiek(), rekl = new Wypiek(), swiecace = new Wypiek(true);
  const BET = linKolor('#a09c93'), PLAC = linKolor('#8d867a'), BIEL = linKolor('#e6e5e0'), STAL = linKolor('#8b939b');
  const BLEKIT = linKolor('#4a76ad'), GRANAT = linKolor('#1c4a94'), CIEMNY = linKolor('#24292f');
  const srodek = TRK.SEG1 / 2, sBrama = TRK.SEG2 + TRK.S, luk = Math.PI * TRK.R;
  const loza = T.loza.map(f => TRK.SEG1 + f * luk), dach34 = T.dach34.map(f => TRK.SEG3 + f * luk);
  const glebia = T.rzedy * T.glebokosc, lF = HW + T.start, lK = lF + glebia, yK = T.dol + (T.rzedy - 1) * T.stopien;
  // trybuna odsuwa się od toru w łukach: płynnie, bez załamań na końcach prostych
  const przes = s => { const p = trackPos(s); if (p.k <= 0) return 0; const q = Math.sin(Math.PI * p.phase); return T.odsun * q * q; };
  const pkt = (s, lat) => fromTrack(s, lat + przes(s));

  // okap budynku głównego zasłania maszty stojące za nim
  dachStadionu = { y: 12.8, od: 15.0, do: 34, nad: s => Math.abs(s - srodek) < T.budynek };
  const zas = zaslonaDachu;
  budujKrawedzieToru(gladkie, rekl);
  liniePilkarskie(gladkie);

  /* ----- plac między bandą a trybuną ----- */
  wstegaWyp(beton, 0, L, tM + 0.42, 0.0, tM + 0.44, 0.02, 1, { barwa: PLAC, uM: 6 });
  for (let i = 0; i < 3; i++) {                           // pas rozciąga się razem z odsunięciem trybuny
    const f = q => s => przes(s) * q;
    placPasem(beton, i / 3, (i + 1) / 3, tM + 0.42, lF, f, PLAC);
  }

  /* ----- które odcinki rzędu k istnieją ----- */
  // Każda przerwa: [od, do, pierwszy rząd, ostatni rząd].
  const przerwy = [
    [srodek - T.budynek, srodek + T.budynek, 10, 11],
    [sBrama - T.brama, sBrama + T.brama, 0, 11],
    [loza[0], loza[1], 0, T.niskie - 1], [dach34[0], dach34[1], 0, T.niskie - 1]
  ];
  const wyjscie = [srodek - 1.8, srodek + 1.8, 5, 9];     // przejście pod budynek
  const odejmij = (lista, a, b) => lista.reduce((w, [x, y]) => {
    if (b <= x || a >= y) w.push([x, y]); else { if (a > x) w.push([x, a]); if (b < y) w.push([b, y]); } return w; }, []);
  const istnieje = (k, s0, s1, tez) => {
    let w = [[s0, s1]];
    for (const p of (tez ? przerwy.concat([wyjscie]) : przerwy)) if (k >= p[2] && k <= p[3]) w = odejmij(w, p[0], p[1]);
    return w.filter(q => q[1] - q[0] > 0.3);
  };
  // boczna ściana trybuny tam, gdzie się urywa
  const bok = (s, k0, k1, kier) => {
    for (let k = k0; k <= k1; k++) {
      const a = pkt(s, lF + k * T.glebokosc), b = pkt(s, lF + (k + 1) * T.glebokosc), y = T.dol + k * T.stopien, h = yTrybun(s);
      beton.czworokat([{ x: a.x, y: h, z: a.z, ao: 0.5 }, { x: b.x, y: h, z: b.z, u: 0.3, ao: 0.5 }, { x: b.x, y: y + h, z: b.z, u: 0.3, v: 1 }, { x: a.x, y: y + h, z: a.z, v: 1 }],
        [a.hx * kier, 0, a.hz * kier], BET);
    }
  };
  for (const [a, b, k0, k1] of przerwy.slice(1)) { bok(a, k0, k1, 1); bok(b, k0, k1, -1); }

  /* ----- niecka trybun ----- */
  const miejsca = [], ileSekt = Math.round(L / T.sektor);
  przygotujTV();
  // spłowiałe krzesełka dookoła, świeże i głęboko niebieskie przy budynku głównym
  const odcien = ['#5d87c2', '#4d79ba', '#6b92c8', '#557fbd', '#8ba6c9', '#4a76b8'].map(linKolor), swieze = linKolor('#1e4db4');
  const barwaSektora = (q, s) => Math.abs(s - srodek) < T.budynek + 6 ? swieze : odcien[(q * 5 + (q >> 2)) % odcien.length];
  for (const [a, b] of istnieje(0, 0, L)) {
    wstegaWyp(beton, a, b, lF, 0, lF, T.dol - 0.12, DO_TORU, { barwa: linKolor('#b3aea3'), uM: 5, ao0: 0.55, zaslona: zas, przes });
    wstegaWyp(gladkie, a, b, lF - 0.02, T.dol - 0.12, lF - 0.02, T.dol + 0.02, DO_TORU, { barwa: linKolor('#c9a92e'), zaslona: zas, przes });
  }
  for (let k = 0; k < T.rzedy; k++) {
    const l0 = lF + k * T.glebokosc, l1 = l0 + T.glebokosc, y = T.dol + k * T.stopien;
    for (const [a, b] of istnieje(k, 0, L))
      wstegaWyp(beton, a, b, l0, y, l1, y, 1, { barwa: BET, uM: 4, v0: 1, v1: 0, ao0: 1, ao1: 0.45, zaslona: zas, przes });
    if (k < T.rzedy - 1) for (const [a, b] of istnieje(k + 1, 0, L))
      wstegaWyp(beton, a, b, l1, y, l1, y + T.stopien, DO_TORU, { barwa: BET, uM: 4, ao0: 0.4, ao1: 0.9, zaslona: zas, przes });
    for (let q = 0; q < ileSekt; q++) {
      const s0 = q / ileSekt * L, s1 = (q + 1) / ileSekt * L, sr = (s0 + s1) / 2, naLuku = trackPos(sr).k > 0;
      const skala = naLuku ? (TRK.R + l1 + przes(sr)) / TRK.R : 1, prz = T.schody / skala, bar = barwaSektora(q, sr);
      const o = { barwa: bar, uM: T.krzeslo, uCale: true, krokP: 7, krokL: 2.6, zaslona: zas, przes };
      for (const [a, b] of istnieje(k, s0 + prz, s1, true)) {
        const dl = wstegaWyp(krzesla, a, b, l1 - 0.72, y + 0.41, l1 - 0.32, y + 0.39, 1, Object.assign({ v0: 0.02, v1: 0.47, ao0: 0.85, ao1: 0.5 }, o));
        wstegaWyp(krzesla, a, b, l1 - 0.32, y + 0.39, l1 - 0.24, y + 0.74, DO_TORU, Object.assign({ v0: 0.51, v1: 0.985, ao0: 0.55, ao1: 1 }, o));
        const n = Math.max(1, Math.round(dl / T.krzeslo));
        for (let i = 0; i < n; i++) {
          const s = a + (b - a) * (i + 0.5) / n, p = pkt(s, l1 - 0.48);
          if (KAM_TV.some(c => Math.hypot(p.x - c.x, p.z - c.z) < 2.3)) continue;   // wolne miejsce przed kamerą
          miejsca.push({ x: p.x, y: y + yTrybun(s), z: p.z, nx: -p.hz, nz: p.hx });
        }
      }
      if (k < T.rzedy - 1 && istnieje(k, s0, s0 + prz).length && istnieje(k + 1, s0, s0 + prz).length) {
        const sm = s0 + prz / 2, p = pkt(sm, l1 - 0.18);
        beton.pudlo(p.x, y + yTrybun(sm) + T.stopien / 4, p.z, T.schody * 0.94, T.stopien / 2, 0.36, Math.atan2(-p.hz, p.hx), linKolor('#b9b3a4'), zas);
      }
    }
  }

  /* ----- korona: murek, pasaż, tablice, trawiasty nasyp ----- */
  const korona = odejmij(istnieje(11, 0, L), loza[0], loza[1]);
  for (const [a, b] of korona) {
    wstegaWyp(beton, a, b, lK, yK, lK, yK + 0.95, DO_TORU, { barwa: BET, uM: 5, ao0: 0.5, zaslona: zas, przes });
    wstegaWyp(gladkie, a, b, lK, yK + 0.95, lK + 0.3, yK + 0.95, 1, { barwa: BIEL, zaslona: zas, przes });
  }
  for (const [a, b] of istnieje(0, 0, L)) wstegaWyp(gladkie, a, b, lK + 0.3, yK + 0.95, lK + 3.2, yK - 0.2, 1, { barwa: PLAC, przes, krokL: 5 });
  for (const [a, b] of odejmij([[0, L]], sBrama - T.brama, sBrama + T.brama))
    wstegaWyp(gladkie, a, b, lK + 3.2, yK - 0.2, lK + 19, -0.3, 1, { barwa: linKolor('#2c4020'), plasko: true, przes, krokL: 5 });
  wstegaWyp(gladkie, 0, L, lK + 19, -0.32, lK + 95, -0.5, 1, { barwa: linKolor('#20261c'), plasko: true, przes, krokL: 5 });
  // tablice reklamowe ustawione na koronie, co drugi-trzeci sektor
  for (let q = 0; q < ileSekt; q++) {
    const s = (q + 0.55) / ileSekt * L, r = (q * 5 + 2) % REKLAMY.length;
    if (q % 5 === 3 || q % 5 === 1 || !istnieje(11, s - 3, s + 3).some(w => w[1] - w[0] > 5.9)) continue;
    if (s > loza[0] - 4 && s < loza[1] + 4) continue;
    const p = pkt(s, lK + 0.5), y0 = yK + 1.45 + yTrybun(s), u0 = (r % 2) / 2 + 0.002, v1 = 1 - (r >> 1) / 8 - 0.004;
    const P = (o, y, u, v) => ({ x: p.x + p.hx * o, y: y0 + y, z: p.z + p.hz * o, u, v });
    rekl.czworokat([P(-2.6, 0, u0 + 0.496, v1 - 0.117), P(2.6, 0, u0, v1 - 0.117), P(2.6, 1.25, u0, v1), P(-2.6, 1.25, u0 + 0.496, v1)], [p.hz, 0, -p.hx], BIEL_REKLAM);
    gladkie.pudlo(p.x - p.hz * 0.10, y0 + 0.62, p.z + p.hx * 0.10, 5.3, 1.32, 0.12, Math.atan2(-p.hz, p.hx), CIEMNY);
  }
  // gołe maszty flagowe przy końcach prostych
  const drzewce = new THREE.MeshBasicMaterial({ color: 0x9aa3ab });
  for (const f of [0.10, 0.13, 0.16]) for (const sL of [TRK.SEG3, TRK.SEG1]) {
    const s = sL === TRK.SEG3 ? sL + (1 - f) * luk : sL + f * luk, p = pkt(s, lK + 1.4), m = rura(0.05, 0.08, 9, drzewce, 5);
    m.position.set(p.x, yK + 4.4, p.z); gladkie.siatka(m);
  }

  const cz = { beton, gladkie, rekl, swiecace, miejsca, zas, przes, pkt, lF, lK, yK, BET, PLAC, BIEL, STAL, BLEKIT, GRANAT, CIEMNY };
  budynekGlowny(cz, srodek);
  bramaParkuMaszyn(cz, sBrama);
  zadaszenieLuku(cz, dach34);
  lozaZTelebimem(root, cz, loza);
  okolica(root, cz);

  Kibice.buduj(root, miejsca, kl);
  Flagi.buduj(root, kl, miejsca);
  budujMaszty(root, gladkie, true);
  dodajWypieki(root, { beton, gladkie, krzesla, rekl, swiecace });
}

// Fragment placu między f0 a f1 drogi od bandy do trybuny (0 = banda).
function placPasem(w, f0, f1, latA, latB, f, barwa) {
  const st = podzialToru(0, TRK.L, 6, 2.6), l0 = lerp(latA, latB, f0), l1 = lerp(latA, latB, f1), p0 = f(f0), p1 = f(f1);
  for (let i = 1; i < st.length; i++) {
    const a = st[i - 1], b = st[i], q = [fromTrack(a, l0 + p0(a)), fromTrack(b, l0 + p0(b)), fromTrack(b, l1 + p1(b)), fromTrack(a, l1 + p1(a))];
    w.czworokat(q.map((p, n) => ({ x: p.x, y: 0.02 + yTrybun(n === 0 || n === 3 ? a : b), z: p.z, u: p.x / 6, v: p.z / 1.5, ao: 0.62 + 0.25 * (n < 2 ? f0 : f1) })), [0, 1, 0], barwa);
  }
}

/* ---------- boisko w środku toru ---------- */
function liniePilkarskie(w) {
  const X = Math.min(TRK.S + TRK.R - TRK.HW - 19, 46), Z = Math.min(TRK.R - TRK.HW - 4, 26), y = 0.012, g = 0.075, B = linKolor('#a9b39c');
  const lin = (x0, z0, x1, z1) => {
    const d = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / d * g, nz = (x1 - x0) / d * g;
    w.czworokat([{ x: x0 + nx, y, z: z0 + nz }, { x: x1 + nx, y, z: z1 + nz }, { x: x1 - nx, y, z: z1 - nz }, { x: x0 - nx, y, z: z0 - nz }], [0, 1, 0], B);
  };
  const luk = (cx, cz, r, a0, a1) => { const n = Math.ceil(Math.abs(a1 - a0) * 6); for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n); lin(cx + r * Math.cos(a), cz + r * Math.sin(a), cx + r * Math.cos(b), cz + r * Math.sin(b)); } };
  lin(-X, -Z, X, -Z); lin(-X, Z, X, Z); lin(0, -Z, 0, Z); luk(0, 0, 9.15, 0, TAU);
  for (const k of [-1, 1]) {
    lin(k * X, -Z, k * X, Z);
    lin(k * X, -19, k * (X - 16.5), -19); lin(k * X, 19, k * (X - 16.5), 19); lin(k * (X - 16.5), -19, k * (X - 16.5), 19);
    lin(k * X, -9.2, k * (X - 5.5), -9.2); lin(k * X, 9.2, k * (X - 5.5), 9.2); lin(k * (X - 5.5), -9.2, k * (X - 5.5), 9.2);
    luk(k * (X - 11), 0, 9.15, k > 0 ? Math.PI - 0.92 : -0.92, k > 0 ? Math.PI + 0.92 : 0.92);
    // bramka: biała rama, zielony stelaż siatki
    const bx = k * (X + 0.1), bi = linKolor('#f1f1ec'), zi = linKolor('#2f7a4a');
    for (const z of [-3.66, 3.66]) { w.pudlo(bx, 1.22, z, 0.12, 2.44, 0.12, 0, bi); w.pudlo(bx + k * 1.7, 0.75, z, 0.06, 1.5, 0.06, 0, zi); w.pudlo(bx + k * 0.85, 0.05, z, 1.7, 0.06, 0.06, 0, zi); }
    w.pudlo(bx, 2.44, 0, 0.12, 0.12, 7.44, 0, bi); w.pudlo(bx + k * 1.7, 1.5, 0, 0.06, 0.06, 7.3, 0, zi);
  }
}

/* ---------- budynek główny na prostej startowej ---------- */
function budynekGlowny(c, srodek) {
  const { gladkie: w, beton, swiecace, zas, BIEL, STAL, BLEKIT, GRANAT, CIEMNY } = c, T = GLOWNY, B = T.budynek;
  const os = fromTrack(srodek, 0), zn = Math.sign(os.z), x0 = os.x, z0 = TRK.R;   // prosta biegnie wzdłuż osi x
  // o: wzdłuż prostej, l: od osi toru na zewnątrz
  const pud = (sk, o, y, l, so, sy, sl, barwa, z) => sk.pudlo(x0 + o, y, zn * (z0 + l), so, sy, sl, 0, barwa, z);
  const plyta = (sk, o0, o1, l0, y0, l1, y1, gora, barwa, ao) => sk.czworokat([
    { x: x0 + o0, y: y0, z: zn * (z0 + l0), ao }, { x: x0 + o1, y: y0, z: zn * (z0 + l0), ao }, { x: x0 + o1, y: y1, z: zn * (z0 + l1), ao }, { x: x0 + o0, y: y1, z: zn * (z0 + l1), ao }],
    [0, gora ? 1 : -1, 0], barwa, gora ? undefined : zas);
  const lT = c.lF + 10 * T.glebokosc, yT = T.dol + 10 * T.stopien, lS = lT + 4.2, lP = lT + 1.6, yP = yT + 3.0, yD = yP + 4.3, lZ = lT + 19;

  // taras na poziomie ostatnich rzędów i ściana parteru z szarymi roletami
  plyta(beton, -B, B, lT, yT, lS, yT, true, linKolor('#8c887f'), 0.8);
  pud(w, 0, yT / 2, lT + 0.05, 2 * B, yT, 0.1, c.BET, zas);
  pud(w, 0, yT + 1.6, lS + 0.1, 2 * B, 3.2, 0.2, linKolor('#c9cbca'), zas);
  for (let i = 0; i < 8; i++) pud(w, -B + 2.6 + i * (2 * B - 5.2) / 7, yT + 1.35, lS - 0.02, 3.4, 2.3, 0.08, linKolor(i % 3 === 1 ? '#8f969b' : '#a7adb0'), zas);
  for (let i = 0; i <= 8; i++) pud(w, -B + 0.4 + i * (2 * B - 0.8) / 8, yT + 1.5, lP + 0.3, 0.32, 3.0, 0.32, linKolor('#d5d7d6'), zas);
  // stoliki loży na tarasie
  for (let i = 0; i < 16; i++) if (Math.abs(i - 7.5) > 1) pud(w, -B + 1.8 + i * (2 * B - 3.6) / 15, yT + 0.42, lT + 0.9, 1.5, 0.84, 0.5, linKolor('#6d747b'), zas);

  // piętro: błękitny pas (celowo bez napisu), nad nim okna przedzielone białymi słupkami
  pud(w, 0, yP + 2.15, (lP + lZ) / 2, 2 * B + 1.2, 4.3, lZ - lP, linKolor('#b9c3cb'), zas);
  pud(w, 0, yP + 0.85, lP - 0.06, 2 * B + 1.2, 1.7, 0.14, BLEKIT, zas);
  pud(w, 0, yP + 0.06, lP - 0.10, 2 * B + 1.3, 0.14, 0.20, GRANAT, zas);
  const okna = 11, sz = (2 * B + 0.8) / okna;
  for (let i = 0; i < okna; i++) {
    const o = -B - 0.4 + (i + 0.5) * sz, j = [0.75, 0.42, 0.9, 0.55, 0.8][i % 5];
    pud(swiecace, o, yP + 2.95, lP - 0.05, sz - 0.24, 1.9, 0.1, [0.95 * j, 0.80 * j, 0.56 * j]);
    pud(w, o, yP + 2.95, lP - 0.12, 0.07, 1.9, 0.05, linKolor('#39424b'), zas);
    pud(w, o - sz / 2, yP + 2.15, lP - 0.14, 0.24, 4.3, 0.16, BIEL, zas);
  }
  pud(w, B + 0.4, yP + 2.15, lP - 0.14, 0.24, 4.3, 0.16, BIEL, zas);
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {       // boki: okna i błękitna okładzina
    pud(swiecace, k * (B + 0.62), yP + 2.95, lP + 2.2 + i * 3.6, 0.06, 1.5, 2.6, [0.40, 0.36, 0.28]);
    pud(w, k * (B + 0.62), yP + 0.85, lP + 2.2 + i * 3.6, 0.08, 1.5, 3.3, BLEKIT);
  }
  pud(w, 0, (yP - 0.5) / 2, (lS + lZ) / 2 + 0.2, 2 * B, yP + 0.5, lZ - lS, linKolor('#a9aeb0'));

  // dach: ciemna blacha w podłużne grzbiety, spadek od toru, sześć błękitnych skrzyń
  plyta(w, -B - 0.9, B + 0.9, lP - 0.3, yD + 0.35, lZ + 0.4, yD - 1.6, true, linKolor('#4a5058'));
  pud(w, 0, yD + 0.12, lP - 0.3, 2 * B + 1.8, 0.45, 0.12, BIEL, zas);
  for (let i = 0; i < 5; i++) pud(w, -B * 0.8 + i * B * 0.4, yD + 0.05, (lP + lZ) / 2 + 3, 2.2, 1.0, lZ - lP - 6, linKolor('#5a6169'));
  for (let i = 0; i < 6; i++) {
    const o = -B + 1.9 + i * (2 * B - 3.8) / 5;
    pud(w, o, yD + 1.05, lP + 2.4, 3.9, 1.35, 4.2, BLEKIT); pud(w, o, yD + 1.0, lP + 0.28, 3.1, 0.75, 0.06, CIEMNY);
  }
  // ukośna belka o wysokości h, widoczna z obu stron i od spodu
  const belka = (o, l0, y0, l1, y1, h) => {
    const Q = (d, l, y) => ({ x: x0 + o + d, y, z: zn * (z0 + l) });
    for (const d of [-0.06, 0.06]) w.czworokat([Q(d, l0, y0 - h), Q(d, l1, y1 - h), Q(d, l1, y1), Q(d, l0, y0)], [Math.sign(d), 0, 0], STAL, zas);
    w.czworokat([Q(-0.06, l0, y0 - h), Q(0.06, l0, y0 - h), Q(0.06, l1, y1 - h), Q(-0.06, l1, y1 - h)], [0, -1, 0], STAL, zas);
  };
  // okap z poliwęglanu na stalowych wspornikach, wysunięty nad trybunę
  const lO = lP - 6.8, yO = yD - 0.75;
  plyta(w, -B - 0.9, B + 0.9, lO, yO + 0.06, lP - 0.3, yD + 0.16, true, linKolor('#9aa39c'));
  plyta(w, -B - 0.9, B + 0.9, lO, yO, lP - 0.3, yD + 0.10, false, linKolor('#e9ecdf'));
  pud(w, 0, yO, lO, 2 * B + 1.8, 0.24, 0.16, linKolor('#c6ccd0'), zas);
  for (let i = 0; i <= 12; i++) {
    const o = -B - 0.7 + i * (2 * B + 1.4) / 12;
    belka(o, lO, yO - 0.05, lP - 0.3, yD + 0.05, 0.22);
    if (i % 2 === 0) belka(o, lO + 1.2, yO - 0.2, lP - 0.2, yP + 1.8, 0.16);
  }
  for (let i = 0; i < 10; i++) pud(swiecace, -B + 2 + i * (2 * B - 4) / 9, yO + 0.35, lP - 2.6, 1.6, 0.08, 0.2, [2.8, 2.7, 2.4]);

  // wejście pod budynek pośrodku trybuny
  const lW = c.lF + 5 * T.glebokosc, yW = T.dol + 5 * T.stopien;
  pud(w, 0, yW + 1.6, lT - 0.1, 3.4, 3.4, 0.16, CIEMNY, zas); pud(w, 0, yT + 0.35, lT - 0.12, 3.8, 0.4, 0.3, BIEL, zas);
  for (const k of [-1, 1]) pud(w, k * 1.75, yW + 1.1, (lW + lT) / 2, 0.10, 2.2, lT - lW, linKolor('#c4c2ba'), zas);
}

/* ---------- brama parku maszyn: łuk wycięty w trybunie ---------- */
function bramaParkuMaszyn(c, sB) {
  const { gladkie: w, beton, swiecace, BET, PLAC, BIEL, CIEMNY } = c, T = GLOWNY, W = T.brama, os = fromTrack(sB, 0), zn = Math.sign(os.z);
  const P = (o, l, y, u, v, ao) => ({ x: os.x + o, y, z: zn * (TRK.R + l), u, v, ao });
  const gl = T.rzedy * T.glebokosc, FIOLET = linKolor('#43345c'), N = 14;
  const yStoku = t => T.dol + 0.75 + t * (T.rzedy - 1) * T.stopien + 0.55 * t;
  // otwór zwęża się ku koronie: przy torze na pełną szerokość, na górze schodzi się w środku
  const pol = t => W * Math.sqrt(Math.max(0, 1 - t)) - 0.35 * (1 - t);
  for (const k of [-1, 1]) for (let i = 0; i < N; i++) {
    // gęściej ku szczytowi, gdzie łuk zawraca
    const a = 1 - (1 - i / N) ** 2, b = 1 - (1 - (i + 1) / N) ** 2, la = c.lF + a * gl, lb = c.lF + b * gl, ya = yStoku(a), yb = yStoku(b), pa = pol(a), pb = pol(b);
    w.czworokat([P(k * pa, la, ya), P(k * (W + 0.5), la, ya), P(k * (W + 0.5), lb, yb), P(k * pb, lb, yb)], [0, 0.9, -zn * 0.43], FIOLET);
    w.czworokat([P(k * pa, la, ya - 0.1, 0, 0, 0.5), P(k * (W + 0.4), la, ya - 0.1, 0, 0, 0.5), P(k * (W + 0.4), lb, yb - 0.1, 0, 0, 0.5), P(k * pb, lb, yb - 0.1, 0, 0, 0.5)], [0, -1, 0], CIEMNY);
    // biała wstęga na krawędzi łuku: ścianka i wierzch
    const dx = pb - pa, dz = (lb - la), d = Math.hypot(dx, dz), nx = -dz / d * k, nz = dx / d * zn;
    w.czworokat([P(k * pa, la, ya - 0.55), P(k * pb, lb, yb - 0.55), P(k * pb, lb, yb + 0.22), P(k * pa, la, ya + 0.22)], [nx, 0, nz], BIEL);
    w.czworokat([P(k * pa, la, ya + 0.22), P(k * pb, lb, yb + 0.22), P(k * (pb + 0.45), lb, yb + 0.22), P(k * (pa + 0.45), la, ya + 0.22)], [0, 1, 0], BIEL);
    w.czworokat([P(k * (W + 0.5), la, ya - 0.7), P(k * (W + 0.5), lb, yb - 0.7), P(k * (W + 0.5), lb, yb), P(k * (W + 0.5), la, ya)], [k, 0, 0], FIOLET);
  }
  // słupki, na których wisi wstęga przy torze
  for (const k of [-1, 1]) w.pudlo(os.x + k * (W - 0.2), yStoku(0) / 2, zn * (TRK.R + c.lF + 0.1), 0.6, yStoku(0), 0.3, 0, BIEL);
  // przejazd i plac za bramą
  beton.czworokat([P(-W, c.lF - 0.1, 0.03, 0, 0, 0.85), P(W, c.lF - 0.1, 0.03, 3, 0, 0.85), P(W, c.lK + 26, 0.0, 3, 28, 0.7), P(-W, c.lK + 26, 0.0, 0, 28, 0.7)], [0, 1, 0], PLAC);
  for (const k of [-1, 1]) w.pudlo(os.x + k * (W + 0.25), c.yK / 2, zn * (TRK.R + c.lK + 1.8), 0.5, c.yK + 0.6, 3.8, 0, BET);
  // ażurowe ogrodzenie w głębi, oświetlony park maszyn i dwa pojazdy torowe
  for (let i = 0; i < 24; i++) if (Math.abs(i - 11.5) > 3) w.pudlo(os.x - W + 0.4 + i * (2 * W - 0.8) / 23, 0.9, zn * (TRK.R + c.lK - 0.6), 0.42, 1.8, 0.06, 0, BIEL);
  for (let i = 0; i < 5; i++) {
    const o = -14 + i * 7;
    w.pudlo(os.x + o, 1.6, zn * (TRK.R + c.lK + 24), 6.4, 3.2, 5, 0, linKolor(i % 2 ? '#cfd3d4' : '#dfe1df'));
    swiecace.pudlo(os.x + o, 1.35, zn * (TRK.R + c.lK + 21.45), 4.6, 2.3, 0.06, 0, [0.80, 0.70, 0.50]);
  }
  const pojazd = (o, l, kol, zbiornik) => {
    const x = os.x + o, z = zn * (TRK.R + l), k = linKolor(kol), g = linKolor('#1a1b1d');
    w.pudlo(x, 1.15, z - zn * 1.0, 1.1, 0.8, 1.9, 0, k); w.pudlo(x, 1.75, z + zn * 0.5, 1.3, 1.7, 1.3, 0, linKolor('#39434c')); w.pudlo(x, 2.65, z + zn * 0.5, 1.5, 0.14, 1.5, 0, k);
    for (const a of [-0.72, 0.72]) { w.pudlo(x + a, 0.72, z + zn * 0.6, 0.36, 1.4, 1.35, 0, g); w.pudlo(x + a, 0.45, z - zn * 1.5, 0.28, 0.88, 0.85, 0, g); }
    if (zbiornik) { w.pudlo(x, 1.5, z + zn * 4.2, 1.9, 1.7, 4.2, 0, k); for (const a of [-0.8, 0.8]) w.pudlo(x + a, 0.5, z + zn * 4.8, 0.34, 1.0, 1.0, 0, g); }
  };
  pojazd(-3.6, c.lF + 5.0, '#d9a21c', true); pojazd(3.4, c.lF + 6.0, '#c8481c', false);
}

/* ---------- łuk 3-4: białe, wygięte zadaszenie nad strefą przy torze ---------- */
function zadaszenieLuku(c, [a, b]) {
  const { gladkie: w, beton, swiecace, przes, pkt, zas, BIEL, CIEMNY } = c, T = GLOWNY, gl = T.niskie * T.glebokosc, yG = T.dol + T.niskie * T.stopien;
  const lP = c.lF - 0.8, lT = c.lF + gl, o = { przes, krokL: 2.2 };
  wstegaWyp(beton, a, b, lT, 0, lT, yG, DO_TORU, Object.assign({ barwa: linKolor('#8f959a'), uM: 5, ao0: 0.35, ao1: 0.5 }, o));
  wstegaWyp(w, a, b, lP, 3.35, lT + 0.3, 3.75, -1, Object.assign({ barwa: linKolor('#b9bcbc'), ao0: 0.8, ao1: 0.4 }, o));
  wstegaWyp(w, a, b, lP, 3.62, lT + 0.3, 4.05, 1, Object.assign({ barwa: BIEL }, o));
  wstegaWyp(w, a, b, lP, 3.12, lP, 3.62, DO_TORU, Object.assign({ barwa: BIEL }, o));
  for (const s of [a, b]) {
    const p = pkt(s, lP), q = pkt(s, lT + 0.3), h = yTrybun(s), kier = s === a ? -1 : 1;
    w.czworokat([{ x: p.x, y: 3.12 + h, z: p.z }, { x: q.x, y: 3.5 + h, z: q.z }, { x: q.x, y: 4.05 + h, z: q.z }, { x: p.x, y: 3.62 + h, z: p.z }], [p.hx * kier, 0, p.hz * kier], BIEL);
  }
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const s = lerp(a + 0.4, b - 0.4, i / n), p = pkt(s, lP + 0.7), q = pkt(s, lT - 0.07), kat = Math.atan2(-p.hz, p.hx), h = yTrybun(s);
    w.pudlo(p.x, 1.6 + h, p.z, 0.22, 3.3, 0.22, kat, BIEL);
    if (i < n) {
      const sm = lerp(a + 0.4, b - 0.4, (i + 0.5) / n), d = pkt(sm, lT - 0.08), l = pkt(sm, lT - 2.6), kd = Math.atan2(-d.hz, d.hx), hm = yTrybun(sm);
      w.pudlo(d.x, 1.25 + hm, d.z, 2.6, 2.3, 0.12, kd, i % 3 === 1 ? CIEMNY : linKolor('#c8ccce'));
      swiecace.pudlo(l.x, 3.30 + hm, l.z, 2.0, 0.08, 0.24, kd, [2.4, 2.3, 2.0]);
      for (let k = 0; k < 7; k++) {                           // obsługa i kibice pod dachem
        const st = sm + (Math.random() - 0.5) * (b - a) / n, m = pkt(st, lP + 1.2 + Math.random() * 3.6);
        c.miejsca.push({ x: m.x, y: 0.05 + yTrybun(st), z: m.z, nx: -m.hz, nz: m.hx });
      }
    }
  }
}

/* ---------- łuk 1-2: biała platforma, kryta loża i telebim ---------- */
function lozaZTelebimem(root, c, [a, b]) {
  const { gladkie: w, beton, przes, pkt, BIEL, CIEMNY, STAL } = c, T = GLOWNY, gl = T.niskie * T.glebokosc, yG = T.dol + T.niskie * T.stopien;
  const lP = c.lF - 3.2, lT = c.lF + gl, o = { przes, krokL: 2.2 }, y = 2.5, szary = linKolor('#cfd0cc');
  wstegaWyp(beton, a, b, lP, 0, lP, y, DO_TORU, Object.assign({ barwa: BIEL, uM: 5, ao0: 0.6 }, o));
  wstegaWyp(w, a, b, lP, y, lT, y, 1, Object.assign({ barwa: szary }, o));
  wstegaWyp(w, a, b, lT, y, lT, yG + 0.5, DO_TORU, Object.assign({ barwa: BIEL, ao0: 0.6 }, o));
  // boki platformy i kryta loża za ostatnim rzędem: biały dach, ciemne okna
  const y0 = c.yK, lA = c.lK + 0.2, lB = c.lK + 7.5;
  wstegaWyp(w, a, b, lA, y0, lA, y0 + 2.6, DO_TORU, Object.assign({ barwa: BIEL }, o));
  wstegaWyp(w, a, b, lA - 0.03, y0 + 0.85, lA - 0.03, y0 + 2.05, DO_TORU, Object.assign({ barwa: CIEMNY }, o));
  wstegaWyp(w, a, b, lA - 1.6, y0 + 2.6, lB, y0 + 2.9, 1, Object.assign({ barwa: BIEL }, o));
  wstegaWyp(w, a, b, lA - 1.6, y0 + 2.35, lA - 1.6, y0 + 2.6, DO_TORU, Object.assign({ barwa: BIEL }, o));
  wstegaWyp(w, a, b, lA - 1.6, y0 + 2.35, lA, y0 + 2.35, -1, Object.assign({ barwa: szary, ao0: 0.7, ao1: 0.4 }, o));
  for (const s of [a, b]) {
    const kier = s === a ? -1 : 1, h = yTrybun(s), sc = (l0, l1, d, g) => { const p = pkt(s, l0), q = pkt(s, l1);
      w.czworokat([{ x: p.x, y: d + h, z: p.z, ao: 0.7 }, { x: q.x, y: d + h, z: q.z, ao: 0.7 }, { x: q.x, y: g + h, z: q.z }, { x: p.x, y: g + h, z: p.z }], [p.hx * kier, 0, p.hz * kier], BIEL); };
    sc(lP, c.lF, 0, y); sc(lA, lB, 0, y0 + 2.7);
  }
  for (let i = 1; i < 9; i++) { const s = lerp(a, b, i / 9), p = pkt(s, lA - 0.07), k = Math.atan2(-p.hz, p.hx); w.pudlo(p.x, y0 + 1.45 + yTrybun(s), p.z, 0.16, 1.2, 0.08, k, BIEL); }
  for (let i = 0; i < 46; i++) {                              // goście na platformie
    const s = lerp(a + 0.8, b - 0.8, Math.random()), p = pkt(s, lP + 0.8 + Math.random() * 7);
    c.miejsca.push({ x: p.x, y: y + yTrybun(s), z: p.z, nx: -p.hz, nz: p.hx });
  }
  const sT = lerp(a, b, 0.62);
  budujTelebim(root, w, sT, c.lK + 5.5 + przes(sT), y0 + 2.0);
}

/* ---------- to, co wystaje ponad koronę: sosny i bloki w oddali ---------- */
const texDrzewa = () => texStad('drzewa', () => {
  const c = plotno(256, 256), x = c.getContext('2d');
  for (let i = 0; i < 2; i++) {
    const X = 64 + i * 128;
    x.fillStyle = '#6a5440'; x.fillRect(X - 4, i ? 110 : 150, 8, 146);
    const klab = i ? 260 : 420;                                  // sosna z wysoką koroną i pełne drzewo liściaste
    for (let k = 0; k < klab; k++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()), px = X + Math.cos(a) * r * (i ? 44 : 50), py = (i ? 62 : 96) + Math.sin(a) * r * (i ? 48 : 84), j = 0.35 + 0.55 * Math.random() + 0.3 * (1 - py / 200);
      x.fillStyle = `rgb(${(118 * j) | 0},${(134 * j) | 0},${(92 * j) | 0})`; x.beginPath(); x.ellipse(px, py, 2.5 + Math.random() * 5, 2 + Math.random() * 3.5, a, 0, TAU); x.fill();
    }
  }
  return texZPlotna(c, false);
});
function okolica(root, c) {
  const drz = new Wypiek(), { swiecace, gladkie: w, przes, lK } = c, los = i => { const v = Math.sin(i * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < 150; i++) {
    // gęsty las przy łuku 1-2, wokół reszty stadionu pojedyncze drzewa
    const las = i < 80, s = las ? TRK.SEG1 + (0.15 + 0.95 * los(i)) * Math.PI * TRK.R : los(i) * TRK.L;
    if (Math.abs(s - TRK.SEG2 - TRK.S) < 14 || Math.abs(s - TRK.SEG1 / 2) < 26) continue;
    const p = fromTrack(s, lK + przes(s) + 21 + los(i + 200) * (las ? 34 : 26)), wys = 12 + los(i + 400) * 8, sosna = las || i % 3 === 0 ? 1 : 0, sz = wys * 0.5;
    const l = Math.hypot(p.x, p.z), nx = -p.x / l, nz = -p.z / l, tx = -nz, tz = nx, u0 = sosna * 0.5;
    const P = (o, y, u, v) => ({ x: p.x + tx * o, y, z: p.z + tz * o, u, v });
    drz.czworokat([P(-sz / 2, -0.4, u0, 0), P(sz / 2, -0.4, u0 + 0.5, 0), P(sz / 2, wys, u0 + 0.5, 1), P(-sz / 2, wys, u0, 1)], [nx, 0, nz], linKolor(['#46503c', '#4d5640', '#3e4a3a'][i % 3]));
  }
  const m = drz.gotowe(matWypieku('drzewa', { map: texDrzewa(), alphaTest: 0.5 }));
  m.renderOrder = 7; root.add(m);
  // bloki mieszkalne za prostą przeciwną, część okien zapalona
  const zn = Math.sign(fromTrack(TRK.SEG2 + TRK.S, 0).z);
  [[-92, 128, 44, 17], [-28, 150, 36, 20], [62, 138, 52, 17], [128, 118, 30, 23]].forEach(([x, d, sz, wys], n) => {
    const z = zn * d;
    w.pudlo(x, wys / 2, z, sz, wys, 11, 0, linKolor(['#6f7276', '#7a756c', '#6a7178', '#74706c'][n]));
    for (let i = 0; i < sz / 3.2 - 1; i++) for (let k = 0; k < wys / 2.9 - 1; k++) if (los(n * 97 + i * 13 + k * 7) > 0.62)
      swiecace.pudlo(x - sz / 2 + 2.4 + i * 3.2, 2.2 + k * 2.9, z - zn * 5.55, 1.3, 1.2, 0.06, 0, los(i + k * 3) > 0.7 ? [0.5, 0.6, 0.75] : [0.95, 0.68, 0.34]);
  });
}
