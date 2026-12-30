/* =====================================================================
   RYWALE — technika jazdy i taktyka

   Warstwa 1, TECHNIKA (50 razy na sekundę): prowadzi motocykl w ślizgu po
   wybranej ścieżce. Pilnuje trzech rzeczy naraz: toru jazdy, kąta ślizgu
   i prędkości, z jaką da się przejechać to, co jest przed kołem.

   Warstwa 2, TAKTYKA (10 razy na sekundę): wybiera ścieżkę. Porównuje kilka
   linii tak, jak robi to żużlowiec: gdzie została przyczepna ziemia, gdzie
   ktoś blokuje, gdzie leci struga spod koła rywala, kto siedzi na kole.

   Kształt ścieżki odczytano z nagrania prawdziwego biegu: wejście w łuk
   z szeroka, ścięcie do środka dopiero za połową i wyjście pod bandę.
   ===================================================================== */
const AI = {
  // prowadzenie
  patrz: 0.489, kKurs: 2.09, kBok: 0.8, slizg0: 0.311, kSlizg: 0.0718, kBeta: 2.24, kObrot: 0.318, kCalka: 0.852,
  // prędkość
  tempo: 0.82, hamuj: 3.4, kGaz: 0.0811, zrzut: 0.09, wewn: 0.02, nawyk: 0.18, tor: 2.2, oko: 0.20, upor: 0.10, gaz0: 0.353, gazLuk: 0.0835, reka: 22.4, stopa: 17,
  bledy: 0.05, wywrotki: 0.14                                         // szansa błędu na łuk i to, że nie zdąży skontrować
};

// SPOSOBY PRZEJECHANIA ŁUKU. Odległości od osi toru w ułamkach połowy szerokości:
// wejście, szczyt i wyjście, dalej miejsce szczytu w łuku (0-1) i styl, któremu
// dana ścieżka leży najbardziej (0 krawężnik, 1 banda). v wyrównuje czasy: na równym
// torze żadna nie jest lepsza, rozstrzyga dopiero to, gdzie leży ziemia i kto jedzie obok.
const PLANY = [
  { n: 'krawężnik',   wej: 0.16, szczyt: -0.66, wyj: -0.24, f: 0.55, styl: 0.05, v: 0.975 },
  { n: 'ścięcie',     wej: 0.52, szczyt: -0.46, wyj: 0.10,  f: 0.66, styl: 0.30, v: 1.005 },
  { n: 'środek',      wej: 0.36, szczyt: -0.24, wyj: 0.16,  f: 0.62, styl: 0.42, v: 0.995 },
  { n: 'wyjście',     wej: 0.20, szczyt: -0.14, wyj: 0.52,  f: 0.54, styl: 0.58, v: 1.000 },
  { n: 'druga linia', wej: 0.50, szczyt: 0.12,  wyj: 0.42,  f: 0.66, styl: 0.72, v: 0.980 },
  { n: 'pod bandą',   wej: 0.60, szczyt: 0.48,  wyj: 0.62,  f: 0.64, styl: 0.95, v: 0.970 }
];
// Ścieżka: w łuku wejście -> szczyt -> wyjście, na prostej łagodnie z wyjścia na
// następne wejście. Sklejona gładko, więc nie ma szarpnięć na stykach.
function liniaAI(s, l) {
  const p = trackPos(s), H = TRK.HW;
  if (p.k > 0) {
    const t = p.phase, f = l.f;
    return H * (t < f ? lerp(l.wej, l.szczyt, smooth(t / f)) : lerp(l.szczyt, l.wyj, smooth((t - f) / (1 - f))));
  }
  const d = mod(s, TRK.L), q = d < TRK.SEG1 ? d / TRK.SEG1 : (d - TRK.SEG2) / (TRK.SEG3 - TRK.SEG2);
  return H * lerp(l.wyj, l.wej, smooth(q));
}
// Ścieżka konkretnego zawodnika: wybrana linia, odsunięcie od rywala obok, a po
// starcie — własne pole. Spod taśmy jedzie się prosto, dopiero pierwszy łuk
// pozwala przejść na swoją linię.
function sciezkaAI(m, s) {
  let lat = liniaAI(s, m.lin) + m.odch + m.szuka;
  if (m.start) {
    const d = mod(s - TRK.START_S + 5, TRK.L) - 5, luk = mod(TRK.SEG1 - TRK.START_S, TRK.L);
    if (d < TRK.L * 0.5) lat = lerp(m.pole, lat, smooth(clamp((d - luk + 12) / 48, 0, 1)));
  }
  return clamp(lat, -TRK.HW + 0.75, TRK.HW - 1.15);
}
// Położenie, kierunek względem osi toru i krzywizna ścieżki w punkcie s.
const _lin = { lat: 0, kat: 0, k: 0 };
function geometriaLinii(m, s) {
  const h = 3, a = sciezkaAI(m, s - h), b = sciezkaAI(m, s), c = sciezkaAI(m, s + h), k = trackPos(s).k;
  const skala = 1 + b * k;
  _lin.lat = b;
  _lin.kat = -Math.atan2((c - a) / (2 * h), skala);                // + w lewo, do środka
  _lin.k = (k - (c - 2 * b + a) / (h * h) / skala) / skala;
  return _lin;
}
const odstepAI = (a, b) => mod(b.s - a.s + TRK.L / 2, TRK.L) - TRK.L / 2;     // + gdy b jest z przodu
// W meczu jedzie się parą: partnera się nie atakuje i nie zamyka.
const druzynaAI = (b) => (b.obs && (b.obs.zaw || b.obs.zaw2)) ? b.obs.gospodarz : undefined;

/* ----- TAKTYKA: którędy przejechać najbliższe 80 metrów ----- */
const sredniaAI = l => (l.wej + 2 * l.szczyt + l.wyj) / 4;           // jak szeroko biegnie ścieżka
const luzAI = () => Math.random() + Math.random() + Math.random() - 1.5;       // rozrzut ok. ±1, najczęściej blisko zera
// Zawodnik nie zna toru dokładnie: im słabiej go czyta, tym bardziej się myli.
// Ocena zmienia się co łuk, więc i ścieżka bywa inna niż okrążenie wcześniej.
function przemyslTor(bk, m) { for (let i = 0; i < PLANY.length; i++) m.oko[i] = AI.oko * (1.25 - bk.adapt) * luzAI(); }
function wybierzLinie(bk, m, all, surf, cfg) {
  const s0 = bk.s, v = Math.max(bk.speed, 8), moja = druzynaAI(bk), H = TRK.HW;
  let naj = 1e9, wyb = m.cel, obecny = 1e9;
  for (let i = 0; i < PLANY.length; i++) {
    const c = PLANY[i];
    // Ile czasu zabierze ta ścieżka: przyczepność, która naprawdę na niej leży.
    let g = 0, n = 0;
    for (let d = 8; d <= 80; d += 8) {
      const wLuku = trackPos(s0 + d).k > 0 ? 1 : 0.45, bieg = clamp(liniaAI(s0 + d, c) + m.szuka, -H + 0.75, H - 1.15);
      g += surf.grip(s0 + d, bieg) * wLuku; n += wLuku;
    }
    let koszt = (1.07 - g / n) * AI.tor * (0.4 + 0.6 * bk.adapt) + m.oko[i];
    koszt += AI.nawyk * (c.styl - bk.style) * (c.styl - bk.style);       // przyzwyczajenie
    koszt += 0.10 * Math.abs(sredniaAI(c) - sredniaAI(m.lin));           // przejście też kosztuje
    for (const q of all) {
      if (q === bk) continue;
      const g = odstepAI(bk, q), lezy = q.down > 0;
      if (lezy ? (g < 0 || g > 34) : (g < -11 || g > 17)) continue;
      const partner = moja !== undefined && druzynaAI(q) === moja;
      // Rywal zapewne utrzyma swoją odległość od linii, którą teraz jedzie.
      const zbliz = v - q.speed, za = clamp(g / Math.max(zbliz, 2.5), 0.25, 1.6);
      const sp = s0 + Math.max(g, 0) + v * za * 0.6, ql = q.ai2 ? q.ai2.lin : PLANY[2];
      const qLat = lezy ? q.lat : clamp(q.lat + liniaAI(sp, ql) - liniaAI(q.s, ql), -H + 0.6, H - 0.6);
      const dl = liniaAI(sp, c) - qLat, wchodzi = clamp(1.25 - Math.abs(dl) / 2.0, 0, 1);
      if (lezy) koszt += 3 * wchodzi;
      else if (g > 2.2) {
        // Z tyłu, po jego śladzie: struga spod koła i żadnej szansy na wyprzedzenie.
        const nacisk = clamp(0.55 + 0.12 * zbliz, 0.25, 1.1) * (partner ? 0.45 : 0.35 + 0.85 * bk.aggro);
        koszt += wchodzi * nacisk * (1 - g / 20) * 0.62;
      } else if (g > -2.2) {
        // Koło w koło: na zajęte miejsce się nie wjeżdża ani przez nie nie przejeżdża.
        const strona = Math.sign(bk.lat - q.lat) || 1;
        koszt += (wchodzi + (Math.sign(dl) !== strona ? 1 : 0)) * (partner ? 1.1 : 0.9);
      } else if (!partner && q.speed > bk.speed - 1.0) {
        // Rywal siedzi na kole: prowadzący przymyka ścieżkę, którą tamten atakuje.
        koszt -= wchodzi * (1 + g / 11) * 0.16 * bk.aggro;
      }
    }
    if (c === m.cel) obecny = koszt;
    if (koszt < naj) { naj = koszt; wyb = c; }
  }
  // Decyzji nie zmienia się co chwilę: nowa linia musi być wyraźnie lepsza.
  if (naj < obecny - (m.zobow > 0 ? 0.45 : AI.upor)) { m.cel = wyb; m.zobow = 1.6; }
  // Drobna korekta w obrębie ścieżki: koło idzie tam, gdzie obok leży ziemia.
  let naj2 = -1, k = 0;
  for (let o = -1.4; o <= 1.41; o += 0.7) {
    let g = 0;
    for (let d = 5; d <= 26; d += 7) g += surf.grip(s0 + d, clamp(liniaAI(s0 + d, m.lin) + o, -H + 0.75, H - 1.15));
    g = g / 4 - 0.012 * Math.abs(o) - 0.010 * Math.abs(o - m.szuka);
    if (g > naj2) { naj2 = g; k = o; }
  }
  m.punkt = k * clamp(bk.adapt * 1.15, 0, 1);
}

function aiControl(bk, all, surf, t, cfg) {
  const inp = { throttle: 0, steer: 0, clutch: false };
  if (bk.down > 0) return inp;
  const dt = cfg.dt || 1 / 60, v = Math.max(bk.speed, 0.6);
  const tr = toTrack(bk.x, bk.z), pT = trackPos(tr.s);
  bk.s = tr.s; bk.lat = tr.lat;
  if (!bk.ai2) bk.ai2 = {
    cel: PLANY[2], lin: { ...PLANY[2] }, oko: PLANY.map(() => 0), szuka: 0, punkt: 0, odch: 0, zobow: 0, start: bk.lap < 0, pole: tr.lat,
    calka: 0, t: 0.025 * bk.id, vMax: 40, gaz: 0, zapal: 1, blad: 0, ciezki: false, wLuku: true, skr: 0
  };
  const m = bk.ai2;
  if (!m.gotowy) {                                                       // na start: ścieżka najbliższa stylowi
    m.gotowy = true; przemyslTor(bk, m);
    for (const p of PLANY) if (Math.abs(p.styl - bk.style) < Math.abs(m.cel.styl - bk.style)) m.cel = p;
    Object.assign(m.lin, m.cel);
  }
  if (m.start && bk.lap >= 0 && mod(tr.s - TRK.START_S, TRK.L) > TRK.L * 0.4) m.start = false;

  m.t -= dt; m.zobow -= dt;
  if (m.t <= 0) {
    m.t = 0.1;
    wybierzLinie(bk, m, all, surf, cfg);
    // Goniący jedzie na granicy, a prowadzący z bezpieczną przewagą pilnuje biegu.
    let przed = 99, zaMna = 99;
    for (const q of all) if (q !== bk && q.down <= 0) { const g = odstepAI(bk, q); if (g > 0) przed = Math.min(przed, g); else zaMna = Math.min(zaMna, -g); }
    const chce = przed < 60 ? 1 + 0.022 * bk.aggro + 0.012 * clamp(przed / 30, 0, 1) : 1 - 0.022 * clamp((zaMna - 7) / 16, 0, 1);
    m.zapal += (chce - m.zapal) * 0.06;
    // prędkość dopuszczalna: najwolniejsze miejsce w zasięgu wzroku
    let vMax = 40;
    for (let d = 0; d <= 72; d += 6) {
      const L = geometriaLinii(m, tr.s + d);
      if (L.k < 0.004) continue;
      const g = surf.grip(tr.s + d, L.lat);
      const vc = Math.sqrt(P.mu * g * 9.81 / L.k) * AI.tempo * cfg.pace * bk.skill * m.zapal * m.lin.v;
      vMax = Math.min(vMax, Math.sqrt(vc * vc + 2 * AI.hamuj * d));
    }
    m.vMax = vMax * (1 - AI.wewn * sredniaAI(m.lin));            // przy krawężniku jedzie się bliżej granicy
  }
  // Przejście na nową linię jest płynne; drobne błądzenie, bo nikt nie jedzie po sznurku.
  const fala = 0.035 * Math.sin(t * 0.43 + bk.id * 2.1) + 0.025 * Math.sin(t * 0.97 + bk.id * 4.7), ruch = 0.42 * dt;
  for (const k of ['wej', 'szczyt', 'wyj']) m.lin[k] += clamp(m.cel[k] + fala - m.lin[k], -ruch, ruch);
  m.lin.f += clamp(m.cel.f - m.lin.f, -0.2 * dt, 0.2 * dt);
  m.lin.v += clamp(m.cel.v - m.lin.v, -0.05 * dt, 0.05 * dt);
  m.szuka += clamp(m.punkt - m.szuka, -0.9 * dt, 0.9 * dt);

  // Odstęp od zawodnika jadącego obok i gaz, gdy ktoś jest tuż przed kołem.
  let odsun = 0, hamuje = 1;
  for (const q of all) {
    if (q === bk || q.down > 0) continue;
    const g = odstepAI(bk, q), dl = tr.lat - q.lat;
    if (Math.abs(g) < 3.4 && Math.abs(dl) < 2.3) odsun += (Math.sign(dl) || 1) * (2.3 - Math.abs(dl)) * (1 - Math.abs(g) / 4.2) * (g > 0.4 ? 1.0 : 0.65);
    if (g > 0.9 && g < 5.5 && Math.abs(dl) < 1.05 && v > q.speed) hamuje = Math.min(hamuje, clamp(1.05 - (v - q.speed) * 0.22 - (5.5 - g) * 0.05, 0.15, 1));
  }
  m.odch += clamp(clamp(odsun, -2.2, 2.2) - m.odch, -3.2 * dt, 3.2 * dt);

  /* ----- prowadzenie ----- */
  const L = geometriaLinii(m, tr.s), latT = L.lat, katT = L.kat;
  const kurs = v > 1.5 ? bk.psi + bk.slipAng : bk.psi;
  const eKurs = angWrap(Math.atan2(pT.hx, pT.hz) + katT - kurs);        // + trzeba skręcić w lewo
  const eBok = clamp(tr.lat - latT, -3.5, 3.5);                         // + jedzie za szeroko
  const kL = geometriaLinii(m, tr.s + v * AI.patrz).k;
  const poprawka = clamp(AI.kKurs * eKurs + AI.kBok * eBok * 3 / Math.max(v, 8), -1.1, 1.1);
  const wKurs = v * kL + poprawka;                                      // żądana prędkość skręcania toru jazdy

  // Ślizg rośnie z tym, jak mocno trzeba skręcać; na prostej zero.
  const obc = clamp(v * v * Math.max(kL, 0) / (P.mu * 9.81), 0, 1);
  const beta = v > 2 ? bk.slipAng : 0;
  // Błąd: co któryś łuk ktoś otworzy gaz za wcześnie i tył ucieka. Zwykle kończy się
  // to wyniesieniem na zewnątrz i straconą pozycją, z rzadka upadkiem.
  const luk = pT.k > 0;
  if (luk && !m.wLuku && !m.start && Math.random() < AI.bledy * (0.6 + bk.aggro) * (1.9 - bk.tol)) {
    m.blad = 0.45 + Math.random() * 0.45; m.ciezki = Math.random() < AI.wywrotki;
  }
  if (!luk && m.wLuku) przemyslTor(bk, m);                              // po każdym łuku ocenia tor od nowa
  m.wLuku = luk;
  if (m.blad > 0 && pT.phase > 0.12) m.blad -= dt;
  const blad = m.blad > 0 && pT.phase > 0.12;
  // Na wejściu nadmiar prędkości wytraca się bokiem: motocykl rzucony szeroko w ślizg.
  const zrzut = kL > 0.008 ? AI.zrzut * clamp(v - m.vMax, 0, 6) : 0;
  const betaT = -clamp(AI.slizg0 * obc + AI.kSlizg * poprawka + zrzut + (blad ? 0.55 : 0), -0.10, blad ? 1.2 : 0.66);
  const rT = clamp(wKurs + AI.kBeta * (beta - betaT), -2.2, 2.6);
  const e = rT - bk.r;
  m.calka = clamp(m.calka * (1 - dt * 0.8) + e * dt * AI.kCalka, -0.16, 0.16);
  const alfa = clamp(AI.kObrot * e + m.calka, -0.32, 0.32);             // znoszenie przedniej opony
  const skret = clamp(beta + P.a * bk.r / Math.max(v, 5) + alfa, -P.dMax, P.dMax);
  m.skr += (skret - m.skr) * Math.min(1, dt * AI.reka);
  // Asysta w fizyce wyprowadza rywala z każdego obrotu, więc niezłapany uślizg
  // trzeba rozstrzygnąć tutaj. Częstość jest w paśmie dobranym przez autora (2-4%).
  if (blad && m.ciezki) {
    m.skr = 0;
    if (!bk.gracz && !bk.finished && !bk.meta && v > 12 && Math.abs(beta) > 0.5) { bk.fall('obrót'); return inp; }
  }
  inp.steer = clamp(m.skr, -P.dMax, P.dMax) / P.dMax;

  /* ----- gaz ----- */
  const zapas = m.vMax - v;                                              // za szybko: gaz schodzi trzy razy ostrzej
  let gaz = clamp(AI.gaz0 + zapas * AI.kGaz * (zapas < 0 ? 3 : 1) + obc * AI.gazLuk, 0, 1);
  // Wyniesiony pod bandę odpuszcza, póki nie wróci na swoją ścieżkę.
  if (eBok > 1.2 && kL > 0.01 && tr.lat > TRK.HW - 2.6) gaz *= 0.55;
  const zaDuzo = Math.abs(beta) - Math.abs(betaT) - 0.14;               // uciekający tył prosi o mniej gazu
  if (zaDuzo > 0) gaz *= clamp(1 - zaDuzo * 2.6, 0.12, 1);
  gaz *= hamuje;
  if (blad) gaz = 1;
  m.gaz += (gaz - m.gaz) * Math.min(1, dt * AI.stopa);
  inp.throttle = clamp(m.gaz, 0, 1);
  bk.rideWeight = clamp(pT.k > 0 ? -0.15 + 0.5 * pT.phase : 0.85 - bk.spin * 1.2, -1, 1);
  return inp;
}
