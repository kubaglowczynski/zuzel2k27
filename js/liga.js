/* =====================================================================
   LIGA — wszystko, co w karierze dzieje się poza torem gracza
   Terminarz, szybkie mecze, tabele, play-offy, turnieje i zima między sezonami.
   Same obliczenia, bez ekranów (te są w js/kariera.js).

   Układ sezonu odwzorowany na polskiej lidze: runda zasadnicza każdy z każdym
   u siebie i na wyjeździe, bonus za dwumecz, play-off o medale, w Ekstralidze
   play-down o utrzymanie i baraż z wicemistrzem niższej ligi.
   ===================================================================== */

const LIGI_KOLEJNO = ['ekstraliga', '1liga', '2liga'];

// Tabela turnieju: 16 zawodników, 20 biegów, każdy spotyka każdego dokładnie raz.
// Kolejność w biegu to pola A–D; każdy startuje ze wszystkich pól.
const TABELA16 = [[3, 4, 2, 1], [8, 7, 6, 5], [11, 9, 12, 10], [15, 16, 14, 13], [13, 5, 1, 9], [14, 2, 10, 6], [7, 15, 11, 3],
  [12, 8, 4, 16], [1, 6, 16, 11], [2, 12, 5, 15], [9, 3, 8, 14], [10, 13, 7, 4], [12, 14, 1, 7], [8, 11, 13, 2], [5, 10, 3, 16],
  [6, 15, 9, 4], [10, 1, 15, 8], [16, 7, 2, 9], [6, 3, 13, 12], [4, 11, 14, 5]];

const Liga = (() => {
  const los = (a, b) => a + (b - a) * Math.random(), losC = (a, b) => Math.floor(los(a, b + 1)), wyb = t => t[Math.floor(Math.random() * t.length)];
  const suma = t => (t || []).reduce((a, c) => a + (Number(c) || 0), 0);

  /* ---------- terminarz ---------- */
  // Metoda kołowa. Przy nieparzystej liczbie drużyn jedna pauzuje.
  function terminarz(ids, rewanze) {
    const t = ids.slice(); for (let i = t.length - 1; i > 0; i--) { const j = losC(0, i); [t[i], t[j]] = [t[j], t[i]]; }
    if (t.length % 2) t.push(null);
    const n = t.length, kolejki = [];
    for (let r = 0; r < n - 1; r++) {
      const k = [];
      for (let i = 0; i < n / 2; i++) {
        const a = t[i], b = t[n - 1 - i];
        if (a && b) k.push((i ? i : r) % 2 ? [b, a] : [a, b]);
      }
      kolejki.push(k); t.splice(1, 0, t.pop());
    }
    return rewanze ? kolejki.concat(kolejki.map(k => k.map(([a, b]) => [b, a]))) : kolejki;
  }

  /* ---------- szybki bieg ---------- */
  // Meczów w kolejce jest kilkanaście, a pełna fizyka jednego biegu to ułamek sekundy
  // na mocnym komputerze i kilka na starym. Reszta ligi jedzie więc na liczbach
  // dobranych tak, żeby słabszy wygrywał równie często jak na prawdziwym torze.
  const SZUM = 14, SWOJ_TOR = 2, UPADEK = 0.015;
  function szybkiBieg(m, nr, poza) {
    const obs = obsadaBiegu(m, nr).map(o => {
      o.upadek = Math.random() < UPADEK;
      const p = o.zaw.s + formaBiegu(m, nr, o.zaw) + luzAI() * 2 * SZUM + (o.zaw.st - o.zaw.s) * 0.15 + (!m.turniej && o.gospodarz ? SWOJ_TOR : 0);
      const nieJedzie = (poza || []).includes(o.numer);
      o.wyk = nieJedzie; if (nieJedzie) o.upadek = false;
      return [nieJedzie ? -999 : o.upadek ? -500 + p / 10 : p, o];
    });
    if (m.zTorem) { const t = torMeczu(m, nr); t.preWear(0.55); m.torBiegu = t; }        // cztery motocykle po cztery okrążenia
    return obs.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  /* ---------- trener ---------- */
  // Przed biegiem trener może zdjąć zawodnika bez formy i dać rezerwę taktyczną.
  // To samo robią obie drużyny. Zwraca opis zmian do pokazania graczowi.
  const forma = (m, z, zaufanie) => {
    const p = m.indyw[z.id] || [];
    return (p.length ? suma(p) / p.length : 1.2) + z.s / 60 + (z.gracz ? ((zaufanie ?? 50) - 50) / 110 : 0);
  };
  function trener(m, nr, opc = {}) {
    const b = m.program[nr - 1], op = [];
    if (!b || !b.gosp || b.wynik) return op;
    for (const str of ['gosp', 'gosc']) {
      const baza = str === 'gosp' ? 8 : 0, pop = m.punkty.gosp - m.punkty.gosc, strata = str === 'gosp' ? -pop : pop;
      const zam = m.zamiany[nr] = m.zamiany[nr] || {}, kto = n => zawodnikNr(m, n, nr);
      const wolni = () => [1, 2, 3, 4, 5, 6, 7, 8].map(n => n + baza).filter(n => !b[str].includes(n) && !Object.values(zam).includes(n));
      // zawodnik z urazem: jedzie za niego rezerwowy
      if (opc.bezGracza) for (const n of b[str]) if (kto(n).gracz) {
        const r = wolni().filter(q => !zawodnikNr(m, q).gracz).sort((x, y) => (y === baza + 8) - (x === baza + 8) || zawodnikNr(m, y).s - zawodnikNr(m, x).s)[0];
        zam[n] = r; op.push(`${zawodnikNr(m, r).n} jedzie za Ciebie w biegu ${nr}.`);
      }
      if (nr > 13) continue;
      const mozna = strata >= 6 && m.rezerwaLicznik[str] < 3;
      const slaby = b[str].slice().sort((x, y) => forma(m, kto(x), opc.zaufanie) - forma(m, kto(y), opc.zaufanie))[0], zs = kto(slaby);
      const karny = zs.gracz && (opc.zaufanie ?? 50) < 30 && (m.indyw[zs.id] || []).length >= 2 && suma(m.indyw[zs.id]) <= 1;
      if ((!mozna && !karny) || zam[slaby]) continue;
      const naj = wolni().filter(n => !m.uzyciZastepcy[str].includes(n) && !(opc.bezGracza && zawodnikNr(m, n).gracz))
        .sort((x, y) => forma(m, zawodnikNr(m, y), opc.zaufanie) - forma(m, zawodnikNr(m, x), opc.zaufanie))[0];
      if (!naj || (!karny && forma(m, zawodnikNr(m, naj), opc.zaufanie) - forma(m, zs, opc.zaufanie) < 0.9)) continue;
      zam[slaby] = naj; m.uzyciZastepcy[str].push(naj); m.rezerwaLicznik[str]++;
      const zn = zawodnikNr(m, naj);
      op.push(zn.gracz ? `Trener stawia na Ciebie: jedziesz w biegu ${nr} za zawodnika ${zs.n}.`
        : zs.gracz ? `Trener zdejmuje Cię z biegu ${nr}. Za Ciebie jedzie ${zn.n}.` : `Bieg ${nr}: ${zn.n} za zawodnika ${zs.n} (${m[str].sk}).`);
    }
    return op;
  }
  // Bieg 15 dla dwóch najlepszych meczu, bieg 14 dla dwóch następnych.
  function nominuj(m, nr, opc = {}) {
    const para = str => {
      const nry = [1, 2, 3, 4, 5, 6, 7].map(n => n + (str === 'gosp' ? 8 : 0))
        .filter(n => !(opc.bezGracza && zawodnikNr(m, n).gracz))
        .sort((x, y) => { const f = n => { const z = zawodnikNr(m, n); return suma(m.indyw[z.id]) + (m.bonusy[z.id] || 0) * 0.5 + z.s / 40 + (z.gracz ? ((opc.zaufanie ?? 50) - 50) / 40 : 0); }; return f(y) - f(x); });
      return nr === 15 ? nry.slice(0, 2) : nry.slice(2, 4);
    };
    ustawNominowany(m, nr, para('gosp'), para('gosc'));
  }
  function przygotujBieg(m, nr, opc) {
    if (m.turniej) { Turniej.przygotuj(m, nr); return []; }
    if (nr > 13 && !m.program[nr - 1].gosp) nominuj(m, nr, opc);
    return trener(m, nr, opc);
  }
  function rozegrajMecz(m, opc) {
    while (m.bieg <= 15) { const nr = m.bieg; przygotujBieg(m, nr, opc); zapiszWynik(m, nr, szybkiBieg(m, nr)); }
    return m;
  }

  /* ---------- tabela ---------- */
  function tabela(ids, mecze) {
    const t = {}; ids.forEach(id => { t[id] = { id, m: 0, z: 0, r: 0, p: 0, bon: 0, pkt: 0, roz: 0 }; });
    const pary = {};
    for (const [g, h, a, b] of mecze) {
      const G1 = t[g], H = t[h]; if (!G1 || !H) continue;
      G1.m++; H.m++; G1.roz += a - b; H.roz += b - a;
      if (a > b) { G1.z++; H.p++; G1.pkt += 2; } else if (a < b) { H.z++; G1.p++; H.pkt += 2; } else { G1.r++; H.r++; G1.pkt++; H.pkt++; }
      const k = [g, h].sort().join('|'), q = pary[k] = pary[k] || { ile: 0, d: 0 }; q.ile++; q.d += g < h ? a - b : b - a;
    }
    for (const k in pary) if (pary[k].ile === 2) { const [x, y] = k.split('|'), d = pary[k].d; if (d) { const w = t[d > 0 ? x : y]; w.bon++; w.pkt++; } }
    return Object.values(t).sort((a, b) => b.pkt - a.pkt || b.roz - a.roz || (a.id < b.id ? -1 : 1));
  }
  // Dwumecz: wyżej rozstawiony (a) jest gospodarzem rewanżu i przy remisie przechodzi dalej.
  const para = (naz, a, b) => ({ naz, a, b, w: [] });
  const meczPary = (p, nr) => nr === 1 ? [p.b, p.a] : [p.a, p.b];
  function wygranyPary(p) {
    if (p.w.length < 2) return null;
    const a = p.w[0][1] + p.w[1][0], b = p.w[0][0] + p.w[1][1];
    return { w: a >= b ? p.a : p.b, l: a >= b ? p.b : p.a, a, b };
  }
  // Pary kolejnych etapów po rundzie zasadniczej (etap 1: półfinały, 2: finały, 3: baraż).
  function paryEtapu(etap, lg, kolejnosc, po, tabele) {
    const w = i => wygranyPary(po[lg][1][i]);
    if (etap === 1) {
      const p = [para('Półfinał play-off', kolejnosc[0], kolejnosc[3]), para('Półfinał play-off', kolejnosc[1], kolejnosc[2])];
      if (lg === 'ekstraliga') p.push(para('Półfinał play-down', kolejnosc[4], kolejnosc[7]), para('Półfinał play-down', kolejnosc[5], kolejnosc[6]));
      return p;
    }
    if (etap === 2) {
      const lepszy = (a, b) => kolejnosc.indexOf(a) < kolejnosc.indexOf(b) ? [a, b] : [b, a];
      const p = [para('Finał', ...lepszy(w(0).w, w(1).w)), para('Mecz o 3. miejsce', ...lepszy(w(0).l, w(1).l))];
      if (lg === 'ekstraliga') p.push(para('Mecz o 7. miejsce', ...lepszy(w(2).l, w(3).l)));
      return p;
    }
    if (lg !== 'ekstraliga') return [];
    return [para('Baraż o Ekstraligę', wygranyPary(po.ekstraliga[2][2]).w, wygranyPary(po['1liga'][2][0]).l)];
  }
  // Kolejność końcowa ligi: medale z finałów, dół tabeli z play-downu albo z rundy zasadniczej.
  function kolejnoscKoncowa(lg, kolejnosc, po) {
    const f = wygranyPary(po[lg][2][0]), b = wygranyPary(po[lg][2][1]), gora = [f.w, f.l, b.w, b.l];
    const o7 = po[lg][2][2] ? wygranyPary(po[lg][2][2]) : null;
    const reszta = kolejnosc.filter(id => !gora.includes(id) && !(o7 && (id === o7.w || id === o7.l)));
    return [...gora, ...reszta, ...(o7 ? [o7.w, o7.l] : [])];
  }

  /* ---------- zima: wiek, forma, transfery ---------- */
  const IMIONA = ['Kacper', 'Jakub', 'Oskar', 'Filip', 'Mikołaj', 'Antoni', 'Szymon', 'Igor', 'Tymon', 'Wiktor', 'Bruno', 'Gracjan', 'Olaf', 'Kajetan', 'Leon', 'Marcel', 'Nikodem', 'Borys', 'Alan', 'Kornel', 'Dawid', 'Hubert'];
  const NAZWISKA = ['Wolny', 'Sikora', 'Bednarz', 'Gajda', 'Mroczek', 'Pilch', 'Zaręba', 'Kurek', 'Lis', 'Drozd', 'Wrona', 'Szczygieł', 'Kaczor', 'Rogala', 'Sroka', 'Gawron', 'Zięba', 'Wilga', 'Kos', 'Jastrząb', 'Czapla', 'Dudek', 'Pająk', 'Żuk', 'Karaś', 'Leszcz', 'Głuszec', 'Brzoza', 'Klon', 'Jawor', 'Topola', 'Wierzba', 'Olcha', 'Grab'];
  let kolejnyId = 0;
  function mlody(lg, wiek) {
    const s = { ekstraliga: los(34, 62), '1liga': los(30, 54), '2liga': los(26, 46) }[lg], c = () => Math.round(clamp(s + los(-9, 9), 18, 95));
    return { id: 'n' + Date.now().toString(36) + (kolejnyId++), n: wyb(IMIONA) + ' ' + wyb(NAZWISKA), r: 'j', kr: 'PL', s: Math.round(s), st: c(), sl: c(), ct: c(), ag: losC(45, 85), sj: losC(8, 92), w: wiek || losC(16, 18) };
  }
  const zmien = (z, d) => { for (const k of ['s', 'st', 'sl', 'ct']) z[k] = Math.round(clamp(z[k] + d * (k === 's' ? 1 : los(0.5, 1.2)), 22, 97)); };
  // Gracza w składach już nie ma (zdejmuje go kariera). Zostaje osiem miejsc: 1–5 seniorzy, 6–7 juniorzy, 8 rezerwa.
  function zima(kluby) {
    const ids = Object.keys(kluby), seniorzy = () => ids.flatMap(id => kluby[id].z.filter(z => z.p <= 5));
    const sr = t => t.reduce((a, z) => a + z.s, 0) / t.length, przed = sr(seniorzy());
    for (const id of ids) for (const z of kluby[id].z) {
      z.w++;
      zmien(z, z.w <= 21 ? los(1, 9) : z.w <= 27 ? los(-2, 5) : z.w <= 33 ? los(-4, 3) : z.w <= 37 ? los(-6, 1.5) : los(-9, 0));
    }
    const pula = [];
    for (const id of ids) {
      const k = kluby[id]; k.z = k.z.filter(z => !(z.w > 36 && Math.random() < (z.w - 35) * 0.13));
      const sen = k.z.filter(z => z.w > 21), jun = k.z.filter(z => z.w <= 21).sort((a, b) => b.s - a.s);
      sen.sort((a, b) => b.s - a.s);
      const zostaje = sen.slice(0, 5).filter((z, i) => Math.random() > (i < 2 ? 0.16 : 0.34));
      pula.push(...sen.filter(z => !zostaje.includes(z)), ...jun.slice(2)); k.z = zostaje; k.j = jun.slice(0, 2);
    }
    // Kluby wybierają po kolei od najwyższej ligi; pieniądze i ambicja nie zawsze trafiają w najlepszego.
    const kolej = LIGI_KOLEJNO.flatMap(lg => ids.filter(id => kluby[id].lg === lg).sort(() => Math.random() - 0.5));
    const doboru = { ekstraliga: 1, '1liga': 5, '2liga': 9 };
    for (let runda = 0; runda < 5; runda++) for (const id of kolej) {
      const k = kluby[id]; if (k.z.length >= 5) continue;
      const kand = pula.filter(z => z.w > 21).sort((a, b) => b.s - a.s);
      const z = kand[Math.min(losC(0, doboru[k.lg]), kand.length - 1)] || mlody(k.lg, 22);
      const i = pula.indexOf(z); if (i >= 0) pula.splice(i, 1); k.z.push(z);
    }
    // Poziom całej stawki ma być co sezon podobny, inaczej liga z roku na rok by słabła albo puchła.
    const kor = clamp(przed - sr(ids.flatMap(id => kluby[id].z)), -4, 4);
    for (const id of ids) {
      const k = kluby[id]; k.z.forEach(z => zmien(z, kor)); k.z.sort((a, b) => b.s - a.s);
      while (k.j.length < 2) k.j.push(mlody(k.lg));
      const rez = pula.filter(z => z.s < 60).sort((a, b) => b.s - a.s)[losC(0, 6)] || mlody(k.lg, 19); pula.splice(pula.indexOf(rez) >>> 0, 1);
      // numery w programie nie idą po sile, jak w prawdziwych awizowanych składach
      const nr = [1, 3, 5, 2, 4]; k.z.forEach((z, i) => { z.p = nr[i]; z.r = 's'; });
      k.j.sort((a, b) => b.s - a.s).forEach((z, i) => { z.p = 6 + i; z.r = 'j'; });
      rez.p = 8; rez.r = 'r'; k.z = [...k.z, ...k.j, rez].sort((a, b) => a.p - b.p); delete k.j;
    }
  }
  // Składy startowe: dane gry nie mają wieku, więc losuje się go w granicach roli.
  function kopiaKlubow() {
    const o = {};
    for (const k of KLUBY) o[k.id] = { lg: k.lg, z: k.z.map(z => ({ ...z, w: z.r === 'j' ? losC(17, 20) : z.r === 's' ? losC(23, 36) : losC(18, 24) })) };
    return o;
  }

  return { terminarz, szybkiBieg, trener, nominuj, przygotujBieg, rozegrajMecz, tabela, meczPary, wygranyPary, paryEtapu, kolejnoscKoncowa, zima, kopiaKlubow, mlody, suma, los, losC };
})();

/* ======================= TURNIEJ INDYWIDUALNY ======================= */
// 16 zawodników, 20 biegów. W cyklu mistrzostw świata i w mistrzostwach Polski
// dwóch najlepszych wchodzi prosto do finału, a miejsca 3–10 jadą dwa baraże;
// ich zwycięzcy uzupełniają finał. W młodzieżówce i eliminacjach liczą się same punkty.
const Turniej = (() => {
  const PKT_FINAL = [20, 18, 16, 14], PKT_BARAZ = [null, [12, 11], [10, 9], [8, 7]];
  function nowy({ typ, nazwa, zaw, zFinalem, gosp }) {
    // rozstawienie losowe, żeby najsilniejsi nie trafiali co roku na te same biegi
    const z = zaw.slice(0, 16); for (let i = 15; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [z[i], z[j]] = [z[j], z[i]]; }
    const program = TABELA16.map((s, i) => ({ nr: i + 1, sklad: s.slice(), wynik: null }));
    if (zFinalem) program.push({ nr: 21, nazwa: 'Baraż 1', wynik: null }, { nr: 22, nazwa: 'Baraż 2', wynik: null }, { nr: 23, nazwa: 'Finał', wynik: null });
    return { turniej: true, typ, nazwa, zFinalem: !!zFinalem, zaw: z, gosp, program, bieg: 1, indyw: {}, dzien: {}, forma: {}, tasma: {}, tor: null, torBiegu: null, mojNumer: null };
  }
  const ileBiegow = m => m.program.length;
  // Kolejność po biegach zasadniczych: punkty, potem liczba zwycięstw, drugich miejsc i trzecich.
  function klasyfikacja(m) {
    return m.zaw.map((z, i) => {
      const w = []; for (const b of m.program.slice(0, 20)) if (b.wynik) { const q = b.wynik.find(x => x.numer === i + 1); if (q) w.push(q); }
      const ile = p => w.filter(q => q.pkt === p).length;
      return { numer: i + 1, zaw: z, biegi: w.map(q => q.tasma ? 'T' : q.wyk ? 'W' : q.upadek ? 'U' : q.pkt), pkt: w.reduce((a, q) => a + q.pkt, 0), k: [ile(3), ile(2), ile(1)] };
    }).sort((a, b) => b.pkt - a.pkt || b.k[0] - a.k[0] || b.k[1] - a.k[1] || b.k[2] - a.k[2] || b.zaw.s - a.zaw.s);
  }
  function przygotuj(m, nr) {
    const b = m.program[nr - 1]; if (!b || b.sklad) return;
    const k = klasyfikacja(m).map(x => x.numer), zw = q => m.program[q].wynik[0].numer;
    b.sklad = nr === 21 ? [k[2], k[5], k[6], k[9]] : nr === 22 ? [k[3], k[4], k[7], k[8]] : [k[0], zw(20), zw(21), k[1]];
  }
  function obsada(m, nr) {
    const b = m.program[nr - 1]; if (!b || !b.sklad) return null;
    return b.sklad.map((n, q) => {
      const z = m.zaw[n - 1], k = z.klub ? klubPo(z.klub) : null;
      return { numer: n, zaw: z, gospodarz: n, kask: 'CNBZ'[q], pole: q, klub: k ? k.n : z.kr, kevlar: k ? k.b1 : '#1c3f8f', pas: k ? k.b2 : '#ffffff' };
    });
  }
  function zapisz(m, nr, kol) {
    let miejsce = 0; const T = m.tasma[nr] || [];
    m.program[nr - 1].wynik = kol.map(o => {
      const t = T.includes(o.numer);
      return { numer: o.numer, pkt: o.upadek || o.wyk || t ? 0 : [3, 2, 1, 0][miejsce++], upadek: !!o.upadek, wyk: !!o.wyk && !t, tasma: t };
    });
    if (m.tor && m.torBiegu) { m.tor.stan = m.torBiegu; m.torBiegu = null; }
    m.bieg = nr + 1; if (m.bieg > ileBiegow(m)) m.skonczony = true;
  }
  function rozegraj(m) { while (!m.skonczony) { const nr = m.bieg; przygotuj(m, nr); zapisz(m, nr, Liga.szybkiBieg(m, nr)); } return m; }
  // Klasyfikacja końcowa razem z punktami do cyklu.
  function wyniki(m) {
    const k = klasyfikacja(m);
    if (!m.zFinalem) return k.map((x, i) => ({ ...x, miejsce: i + 1 }));
    const po = n => k.find(x => x.numer === n), f = m.program[22].wynik.map(w => w.numer), b1 = m.program[20].wynik.map(w => w.numer), b2 = m.program[21].wynik.map(w => w.numer), out = [];
    f.forEach((n, i) => out.push({ ...po(n), cykl: PKT_FINAL[i] }));
    for (let i = 1; i < 4; i++) [b1[i], b2[i]].sort((a, b) => k.findIndex(x => x.numer === a) - k.findIndex(x => x.numer === b)).forEach((n, q) => out.push({ ...po(n), cykl: PKT_BARAZ[i][q] }));
    k.slice(10).forEach((x, i) => out.push({ ...x, cykl: 6 - i }));
    return out.map((x, i) => ({ ...x, miejsce: i + 1 }));
  }
  return { nowy, klasyfikacja, przygotuj, obsada, zapisz, rozegraj, wyniki, ileBiegow };
})();
