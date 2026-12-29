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
  // linia: przesunięcie od osi toru w ułamkach połowy szerokości, dla stylu 0 i 1
  wej: [0.46, 0.66], szczyt: [-0.64, 0.40], wyj: [0.08, 0.72], prosta: [0.44, 0.70],
  faza: 0.678,
  // prowadzenie
  patrz: 0.489, kKurs: 2.09, kBok: 0.8, slizg0: 0.311, kSlizg: 0.0718, kBeta: 2.24, kObrot: 0.318, kCalka: 0.852,
  // prędkość
  tempo: 0.8, hamuj: 3.4, kGaz: 0.0811, zrzut: 0.09, wewn: 0.13, nawyk: 0.4, tor: 1.3, gaz0: 0.353, gazLuk: 0.0835, reka: 22.4, stopa: 17,
  bledy: 0.05, wywrotki: 0.12                                         // szansa błędu na łuk i to, że nie zdąży skontrować
};

// Ścieżka: w łuku wejście -> szczyt -> wyjście, na prostej łagodnie pod bandę
// i z powrotem na wejście. Sklejona gładko, więc nie ma szarpnięć na stykach.
function liniaAI(s, styl) {
  const p = trackPos(s), H = TRK.HW, W = k => lerp(k[0], k[1], styl) * H;
  if (p.k > 0) {
    const t = p.phase, f = AI.faza;
    return t < f ? lerp(W(AI.wej), W(AI.szczyt), smooth(t / f)) : lerp(W(AI.szczyt), W(AI.wyj), smooth((t - f) / (1 - f)));
  }
  const d = mod(s, TRK.L), q = d < TRK.SEG1 ? d / TRK.SEG1 : (d - TRK.SEG2) / (TRK.SEG3 - TRK.SEG2);
  return q < 0.45 ? lerp(W(AI.wyj), W(AI.prosta), smooth(q / 0.45)) : lerp(W(AI.prosta), W(AI.wej), smooth((q - 0.45) / 0.55));
}
// Ścieżka konkretnego zawodnika: wybrana linia, odsunięcie od rywala obok, a po
// starcie — własne pole. Spod taśmy jedzie się prosto, dopiero pierwszy łuk
// pozwala przejść na swoją linię.
function sciezkaAI(m, s) {
  let lat = liniaAI(s, m.styl) + m.odch;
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

/* ----- TAKTYKA: którędy przejechać najbliższe 70 metrów ----- */
const KANDYDACI = [0.04, 0.28, 0.52, 0.76, 0.97, -1];                // -1: własna ulubiona linia
function wybierzLinie(bk, m, all, surf, cfg) {
  const s0 = bk.s, v = Math.max(bk.speed, 8), moja = druzynaAI(bk);
  let naj = 1e9, wyb = m.cel, obecny = 1e9;
  for (let i = -1; i < KANDYDACI.length; i++) {
    const c = i < 0 ? m.cel : KANDYDACI[i] < 0 ? bk.style : KANDYDACI[i];
    // Czas przejazdu: krótsza droga po wewnętrznej przeciw przyczepności na zewnątrz.
    let koszt = 0;
    for (let d = 6; d <= 72; d += 11) {
      const lat = liniaAI(s0 + d, c), k = trackPos(s0 + d).k;
      const vL = k > 0 ? Math.min(30, Math.sqrt(P.mu * surf.grip(s0 + d, lat) * 9.81 * (1 / k + lat)) * AI.tempo * (1 + AI.wewn * (0.5 - c))) : 30;
      koszt += 11 * (1 + lat * k) / vL * AI.tor * (0.35 + 0.65 * bk.adapt);
    }
    koszt += AI.nawyk * (c - bk.style) * (c - bk.style);                 // przyzwyczajenie
    koszt += 0.10 * Math.abs(c - m.styl);                            // przejście też kosztuje
    for (const q of all) {
      if (q === bk) continue;
      const g = odstepAI(bk, q), lezy = q.down > 0;
      if (lezy ? (g < 0 || g > 34) : (g < -11 || g > 17)) continue;
      const partner = moja !== undefined && druzynaAI(q) === moja;
      // Rywal zapewne utrzyma swoją odległość od linii, którą teraz jedzie.
      const zbliz = v - q.speed, za = clamp(g / Math.max(zbliz, 2.5), 0.25, 1.6);
      const sp = s0 + Math.max(g, 0) + v * za * 0.6;
      const qLat = lezy ? q.lat : clamp(q.lat + liniaAI(sp, 0.5) - liniaAI(q.s, 0.5), -TRK.HW + 0.6, TRK.HW - 0.6);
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
    if (i < 0) obecny = koszt;
    if (koszt < naj) { naj = koszt; wyb = c; }
  }
  // Decyzji nie zmienia się co chwilę: nowa linia musi być wyraźnie lepsza.
  if (naj < obecny - (m.zobow > 0 ? 0.30 : 0.05)) { m.cel = wyb; m.zobow = 1.1; }
}

function aiControl(bk, all, surf, t, cfg) {
  const inp = { throttle: 0, steer: 0, clutch: false };
  if (bk.down > 0) return inp;
  const dt = cfg.dt || 1 / 60, v = Math.max(bk.speed, 0.6);
  const tr = toTrack(bk.x, bk.z), pT = trackPos(tr.s);
  bk.s = tr.s; bk.lat = tr.lat;
  if (!bk.ai2) bk.ai2 = {
    styl: bk.style, cel: bk.style, odch: 0, zobow: 0, start: bk.lap < 0, pole: tr.lat,
    calka: 0, t: 0.025 * bk.id, vMax: 40, gaz: 0, zapal: 1, blad: 0, ciezki: false, wLuku: true, skr: 0
  };
  const m = bk.ai2;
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
      const vc = Math.sqrt(P.mu * g * 9.81 / L.k) * AI.tempo * cfg.pace * bk.skill * m.zapal;
      vMax = Math.min(vMax, Math.sqrt(vc * vc + 2 * AI.hamuj * d));
    }
    m.vMax = vMax * (1 + AI.wewn * (0.5 - m.styl));              // przy krawężniku jedzie się bliżej granicy
  }
  // Przejście na nową linię jest płynne; drobne błądzenie, bo nikt nie jedzie po sznurku.
  const cel = clamp(m.cel + 0.035 * Math.sin(t * 0.43 + bk.id * 2.1) + 0.025 * Math.sin(t * 0.97 + bk.id * 4.7), 0, 1);
  m.styl += clamp(cel - m.styl, -0.42 * dt, 0.42 * dt);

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
