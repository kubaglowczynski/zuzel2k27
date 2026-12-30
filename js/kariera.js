/* =====================================================================
   KARIERA — jeden zawodnik od szkółki do mistrzostwa świata
   Stan kariery i wszystko, co go zmienia: sezon, zawody, rozwój, pieniądze,
   sprzęt, kontrakty. Reszta jest obok:
     js/liga.js            mecze, tabele, turnieje, zima
     js/sezon.js           spis zawodów, kalendarz, obsada
     js/rozwoj.js          etapy, poziomy, drzewko, kamienie milowe
     js/poczta.js          skrzynka i decyzje
     js/kariera-ekrany.js  ekrany

   Zapis (localStorage) po każdym biegu i każdej decyzji, więc odświeżenie
   strony w środku meczu niczego nie kasuje.
   ===================================================================== */

const Kariera = (() => {
  const KLUCZ = 'zuzel3d.kariera', WERSJA = 2, suma = Liga.suma, { ZAWODY } = Sezon;
  let K = null, menu = null, ekrany = null;

  /* ---------- zasady rozwoju: wszystkie liczby w jednym miejscu ---------- */
  const TYPY = {
    startowiec: { n: 'Startowiec', o: 'mocny spod taśmy', st: 50, sl: 33, ct: 32, ag: 58, sj: 35 },
    slizgacz: { n: 'Technik', o: 'pewny w ślizgu', st: 33, sl: 50, ct: 34, ag: 52, sj: 55 },
    taktyk: { n: 'Taktyk', o: 'widzi, gdzie trzyma tor', st: 34, sl: 34, ct: 50, ag: 48, sj: 72 },
    walczak: { n: 'Walczak', o: 'równy, nie odpuszcza', st: 40, sl: 40, ct: 38, ag: 86, sj: 60 }
  };
  const NAZWY = { s: 'Siła', st: 'Start', sl: 'Ślizg', ct: 'Czytanie toru' };
  const TYDZIEN = {
    s: { n: 'Szybkość w łuku', o: 'siła', st: 's', ile: 0.34, kond: -8 },
    st: { n: 'Trening startów', o: 'start', st: 'st', ile: 0.52, kond: -8 },
    sl: { n: 'Technika ślizgu', o: 'ślizg', st: 'sl', ile: 0.52, kond: -8 },
    ct: { n: 'Obchód toru', o: 'czytanie toru', st: 'ct', ile: 0.52, kond: -5 },
    odp: { n: 'Odpoczynek', o: 'kondycja +28', kond: 28 },
    war: { n: 'Praca w warsztacie', o: 'stan sprzętu +30', sprzet: 30, kond: -2 },
    kib: { n: 'Spotkanie z kibicami', o: 'popularność, drobny zarobek', pop: 1.5, kond: -3 }
  };
  const PLANY = { rowno: ['Równy rozwój', 'po kolei każda umiejętność'], slabe: ['Słabe strony', 'zawsze to, co najsłabsze'], mocne: ['Siła', 'głównie szybkość w łuku'], recznie: ['Wybieram co tydzień', 'gra zatrzymuje się w każdym tygodniu'] };
  const CENY = { silnik: [0, 15000, 80000, 350000, 1400000], rama: [0, 10000, 60000, 250000, 1000000] };
  // Ludzie wokół zawodnika: koszt tygodniowy kolejnych poziomów.
  const TEAM = {
    mech: { n: 'Mechanik', o: 'Na poziom: zużycie sprzętu −15%, stan +3 co tydzień, na torze start +1.', c: [250, 1500, 7000] },
    fizjo: { n: 'Fizjoterapeuta', o: 'Na poziom: kondycja +3 co tydzień, ryzyko kontuzji −15%.', c: [250, 1500, 7000] },
    tren: { n: 'Trener indywidualny', o: 'Na poziom: zajęcia w tygodniu dają o 20% więcej.', c: [400, 2500, 11000] }
  };
  const SPONSORZY = [[10, 300, 'Szatnia nr 4'], [25, 1000, 'Trans-Glina'], [45, 3200, 'Cegielnia Łuk'], [65, 9000, 'Olej Krzemień'], [85, 24000, 'Metanol 500']];
  const STAWKA = { ekstraliga: 2600, '1liga': 1200, '2liga': 500 }, RANGA = { ekstraliga: 1.4, '1liga': 1, '2liga': 0.7 };
  const KONTUZJE = ['stłuczony bark', 'skręcony nadgarstek', 'uraz kolana', 'potłuczone żebra', 'złamany obojczyk'];
  const BIEG = { zmeczenie: 1.7, zuzycie: 1.6 }, ZAWODY_MECZA = 3, TYDZIEN_WRACA = 9, PROG = { kond: 70, stan: 60 };     // poniżej progu forma na torze spada
  // Średnia z poprzedniego sezonu, od której zaprasza się do zawodów seniorów.
  const NOMINACJA = { u24: { ekstraliga: 1.6, '1liga': 1.95, '2liga': 2.35 }, sen: { ekstraliga: 1.3, '1liga': 1.7, '2liga': 2.1 } }, GP_SREDNIA = 2;
  const DO_DEBIUTU = { ekstraliga: 30, '1liga': 24, '2liga': 18 }, DEBIUT_TYDZIEN = 9;
  const NAGRODA_RUNDY = { gp: 3000, sec: 900, imp: 500, sgp2: 300 };

  const trudniej = x => Math.max(0.05, 1 - (x / 100) ** 1.5);              // im lepszy zawodnik, tym wolniej rośnie
  const wiekRozw = () => K.wiek <= 21 ? 1.2 : K.wiek <= 24 ? 1 : K.wiek <= 30 ? 0.6 : K.wiek <= 34 ? 0.35 : 0.2;
  const tempo = () => K.krotki ? 1.35 : 1;                                  // krótki sezon daje podobny rozwój co pełny
  function rozwin(k, ile, wprost) {
    const d = wprost ? ile : ile * trudniej(K.st[k]) * wiekRozw() * tempo();
    K.st[k] = clamp(K.st[k] + d, 10, 99); return d;
  }
  // Co naprawdę jedzie na torze: umiejętności, drzewko, sprzęt, zmęczenie, zużycie i chwilowe efekty.
  function naTorze(ctx) {
    const { silnik, rama, stan } = K.sprz, minus = Math.max(0, PROG.kond - K.kond) * 0.15 + Math.max(0, PROG.stan - stan) * 0.15, r = (x, max = 103) => Math.round(clamp(x, 10, max));
    const p = Rozwoj.premie(K, ctx); for (const e of K.efekty) for (const k in e.st) p[k] += e.st[k];
    return { s: r(K.st.s + p.s + (silnik + rama - 2) * 0.5 - minus, 100), st: r(K.st.st + p.st + (silnik - 1) * 2 + K.team.mech - minus), sl: r(K.st.sl + p.sl + (rama - 1) * 2 - minus), ct: r(K.st.ct + p.ct) };
  }
  // Ile punktów na bieg wypada oczekiwać przy tej różnicy siły.
  const oczekiwane = (s, rywale) => clamp(1.5 + (s - rywale) / 24, 0.4, 2.25);

  /* ---------- drobiazgi ---------- */
  const klubK = id => ({ ...klubPo(id), lg: K.kluby[id].lg, z: K.kluby[id].z });
  const mojKlub = () => klubK(K.klub), mojaLiga = () => K.kluby[K.klub].lg;
  const wLidze = lg => Object.keys(K.kluby).filter(id => K.kluby[id].lg === lg);
  const zKlubow = () => Object.keys(K.kluby).flatMap(id => K.kluby[id].z.map(z => z.gracz ? z : { ...z, klub: id }));
  // Wszyscy zawodnicy świata bez gracza: kluby, szkółki i zagraniczni juniorzy.
  const inni = () => [...zKlubow().filter(z => !z.gracz), ...K.akad, ...K.swiat];
  const nazwisko = id => id === 'ja' ? K.imie : (inni().find(z => z.id === id) || { n: '?' }).n;
  const zl = x => Math.round(x).toLocaleString('pl-PL') + ' zł';
  const d1 = x => x.toFixed(1).replace('.', ','), d2 = x => x.toFixed(2).replace('.', ',');
  const lm = (n, a, b, c) => n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
  const srednia = () => K.stat.b ? (K.stat.p + K.stat.bon) / K.stat.b : 0;
  const wiesc = t => { K.wiesci.unshift({ d: K.dzis, t }); K.wiesci.length = Math.min(K.wiesci.length, 14); };
  const etap = () => Rozwoj.etap(K.wiek).id, poczta = (typ, dane, d = K.dzis, termin) => Poczta.wyslij(K, typ, dane, d, termin);
  const zSponsorow = () => K.spon.reduce((a, s) => a + s.tyg, 0), pensje = () => Object.keys(TEAM).reduce((a, k) => a + (K.team[k] ? TEAM[k].c[K.team[k] - 1] : 0), 0);
  function zm(z) {
    const g = (k, v) => { K[k] = clamp(K[k] + v, 0, 100); };
    if (z.zauf) g('zauf', z.zauf); if (z.kond) g('kond', z.kond); if (z.kasa) K.kasa += z.kasa; if (z.stan) K.sprz.stan = clamp(K.sprz.stan + z.stan, 0, 100);
    if (z.pop) g('pop', z.pop > 0 ? z.pop * (1.1 - K.pop / 100) * (Rozwoj.ma(K, 'team', 2) ? 1.33 : 1) : z.pop);
  }
  function xp(ile) { const n = Rozwoj.dodaj(K, ile * (K.krotki ? 1.4 : 1)); if (n) wiesc(`Poziom ${K.lvl}. Masz ${K.pr} ${lm(K.pr, 'punkt', 'punkty', 'punktów')} rozwoju do wydania.`); }
  function kamien(k) { if (K.kam[k]) return; K.kam[k] = K.rok; const d = Rozwoj.DROGA.find(x => x.k === k); wiesc(`Kamień milowy: ${d.n}.`); xp(120); }
  const efekt = (st, dni, n) => { K.efekty.push({ st, d: K.dzis + dni, n }); };

  /* ---------- zapis ---------- */
  function zapisz() { try { localStorage.setItem(KLUCZ, JSON.stringify(K)); return true; } catch (e) { return false; } }
  function wczytaj() {
    try { const d = JSON.parse(localStorage.getItem(KLUCZ)); return d && (d.wer === 1 || d.wer === WERSJA) && d.kluby && d.kluby[d.klub] ? d : null; } catch (e) { return null; }
  }
  // Mecz trzyma wskaźniki na kluby i nawierzchnię; do zapisu idą same identyfikatory. Stawka turnieju zapisuje się cała.
  function zapiszZawody(m) {
    if (m.szybko) return;
    const id = z => z && z.id ? z.id : z;
    const o = { ...m, tor: null, torBiegu: null, program: m.program.map(b => ({ ...b, wynik: b.wynik && b.wynik.map(w => ({ ...w, zaw: id(w.zaw) })) })) };
    if (!m.turniej) { o.gosp = m.gosp.id; o.gosc = m.gosc.id; o.tasma = {}; for (const n in m.tasma) o.tasma[n] = m.tasma[n].map(t => ({ ...t, zaw: id(t.zaw) })); }
    K.zawody = o; zapisz();
  }
  function wznowZawody() {
    const m = K.zawody;
    if (!m.turniej) {
      m.gosp = klubK(m.gosp); m.gosc = klubK(m.gosc);
      const z = i => [...m.gosp.z, ...m.gosc.z].find(q => q.id === i);
      m.program.forEach(b => b.wynik && b.wynik.forEach(w => { w.zaw = z(w.zaw); })); for (const n in m.tasma) m.tasma[n].forEach(t => { t.zaw = z(t.zaw); });
    }
    naZawody(m);
    const ile = biegiOdRownania(m.bieg);                                      // tor odtwarzamy z liczby biegów od równania
    if (ile && !m.skonczony) { const t = torMeczu(m, m.bieg); t.preWear(0.55 * ile); m.tor.stan = t; }
    pokazZawody();
  }

  /* ---------- skład ---------- */
  const jun = () => K.wiek <= 21;
  function gracz(p, r, ctx) {
    return { id: 'ja', gracz: true, n: K.imie, p, r, kr: 'PL', klub: K.klub, ...naTorze(ctx), ag: K.ag, sj: K.sj, w: K.wiek };
  }
  // Gracz przed zawodami dostaje do składu świeże liczby: po treningu, z nowym silnikiem, zmęczony.
  function odswiezGracza() { const z = K.kluby[K.klub].z, i = z.findIndex(q => q.gracz); if (i >= 0) z[i] = gracz(z[i].p, z[i].r); }
  // Kogo gracz zastępuje: junior najsłabszego juniora, U24 zawodnika do 24 lat, senior najsłabszego seniora.
  function miejsceW(id) {
    const z = K.kluby[id].z.filter(q => !q.gracz && (jun() ? q.r === 'j' : q.p <= 5)).sort((a, b) => a.s - b.s);
    if (etap() === 'u24') return z.find(q => q.w <= 24) || z[0];
    // senior nie może wypchnąć jedynego zawodnika do 24 lat, bo klub złamałby przepis o składzie
    return (etap() === 'sen' && z.filter(q => q.w <= 24).length === 1 && z.find(q => q.w > 24)) || z[0];
  }
  function dolacz(id) {
    for (const k in K.kluby) if (K.kluby[k].z.some(z => z.gracz)) throw Error('gracz jest już w składzie');
    const z = K.kluby[id].z, za = miejsceW(id), p = za.p;
    K.kluby[id].z = z.filter(q => q.p !== 8 && q !== za).concat({ ...za, p: 8, r: 'r' }, gracz(p, jun() ? 'j' : 's')).sort((a, b) => a.p - b.p);
    K.klub = id; if (K.kluby[id].lg === 'ekstraliga') kamien('ekstra'); if (!jun()) kamien('sklad');
  }
  function wyjmijGracza() {
    const k = K.kluby[K.klub], ja = k.z.find(z => z.gracz), rez = k.z.find(z => z.p === 8); if (!ja) return;
    k.z = k.z.filter(z => z !== ja && z !== rez).concat({ ...rez, p: ja.p, r: ja.r }, { ...Liga.mlody('2liga', 19), p: 8, r: 'r' }).sort((a, b) => a.p - b.p);
  }
  function cele() {
    const lg = mojaLiga(), ids = wLidze(lg), sr = id => suma(K.kluby[id].z.filter(z => z.p < 8).map(z => z.s)), L = K.liga[lg];
    const miejsce = ids.slice().sort((a, b) => sr(b) - sr(a)).indexOf(K.klub) + 1, ja = naTorze().s, junior = jun();
    const z = ids.flatMap(id => K.kluby[id].z.filter(z => (junior || z.p <= 5) && z.p < 8 && !z.gracz)), rywale = suma(z.map(q => q.s)) / z.length;
    const prog = Math.max(0.5, Math.round((oczekiwane(ja, rywale - (junior ? 6 : 0)) + 0.1) * 20) / 20), biegi = (L.kol.length - L.r - (ids.length % 2 ? 1 : 0)) * (junior ? 3 : 4) + K.stat.b, n = STAWKA[lg];
    const zw = K.stat.msc[0] + Math.max(2, Math.round((biegi - K.stat.b) * clamp((prog - 0.45) / 4.2, 0.05, 0.5)));
    return [
      { t: 'srednia', prog, op: `Średnia biegowa co najmniej ${d2(prog)}`, kasa: Math.round(n * 12) },
      { t: 'zwyc', prog: zw, op: `${zw} ${lm(zw, 'wygrany bieg', 'wygrane biegi', 'wygranych biegów')} w lidze`, kasa: Math.round(n * 8) },
      miejsce <= 2 ? { t: 'druz', prog: 2, op: 'Drużyna w finale ligi', kasa: Math.round(n * 20) }
        : miejsce <= 4 ? { t: 'druz', prog: 4, op: 'Drużyna w pierwszej czwórce', kasa: Math.round(n * 14) }
          : { t: 'druz', prog: ids.length - 1, op: 'Drużyna nie kończy na ostatnim miejscu', kasa: Math.round(n * 10) }
    ];
  }
  function warunki(lg, s) {
    const m = Rozwoj.ma(K, 'team', 3) ? 1.15 : 1, punkt = Math.round(STAWKA[lg] * (0.5 + (s / 60) ** 2) * Liga.los(0.92, 1.12) * m / 10) * 10;
    return { punkt, podpis: Math.round(punkt * (jun() ? 12 : 45) * Liga.los(0.85, 1.2) / 100) * 100 };
  }

  /* ---------- początek kariery i sezonu ---------- */
  function zaloz(d) {
    const t = TYPY[d.typ];
    K = { wer: WERSJA, imie: d.imie, typ: d.typ, poziom: d.poziom, krotki: d.krotki, rok: 2027, sezon: 1, wiek: 16, st: { s: 35, st: t.st, sl: t.sl, ct: t.ct }, ag: t.ag, sj: t.sj,
      kond: 100, zauf: 50, pop: 2, kasa: 3000, sprz: { silnik: 1, rama: 1, stan: 100 }, kontuzja: 0, kluby: Liga.kopiaKlubow(), klub: d.klub, hist: [], trofea: [], ...nowePola(), lic: false, debiut: false };
    K.akad = Liga.szkolki(K.kluby); K.umowa = { punkt: 0, podpis: 0 };
    nowySezon(); poczta('powitanie', { klub: mojKlub().n }); naprzod();
  }
  const nowePola = () => ({ xp: 0, lvl: 1, pr: 1, drz: {}, kam: {}, naj: {}, team: { mech: 0, fizjo: 0, tren: 0 }, poczta: [], licz: 0, plan: 'rowno', efekty: [], swiat: Liga.swiatowi(), lic: true, debiut: true, gpNast: null, secNast: null, wyp: null, przedl: null, dlug: null, dzis: Sezon.dzien(2027, 3, 1), wiesci: [] });
  // Zapis z pierwszej wersji kariery: umiejętności, klub, pieniądze i historia zostają, bieżący sezon rusza od nowa.
  function przenies1(d) {
    if (d.etap === 'podsumowanie') { d.rok++; d.sezon++; d.wiek++; }        // tamten sezon jest już w historii, więc zaczyna się następny
    K = Object.assign(d, nowePola(), { wer: WERSJA, zawody: null, etap: 'sezon' }); K.akad = Liga.szkolki(K.kluby); K.lvl = 1 + K.hist.length * 2; K.pr = 1 + K.hist.length * 2;
    K.kam = { lic: K.rok, debiut: K.rok }; K.gpNast = d.gp && d.gp.stali || null; K.dzis = Sezon.dzien(K.rok, 3, 1);
    if (d.oferty && !K.kluby[K.klub].z.some(z => z.gracz)) dolacz(K.klub); delete d.gp; nowySezon(); naprzod(); return K;
  }
  function nowySezon() {
    Object.assign(K, { stat: { m: 0, b: 0, p: 0, bon: 0, msc: [0, 0, 0, 0], u: 0 }, osoby: {}, po: {}, kolej: {}, wyniki: [], wiesci: [], trofeaSez: [], i: 0, akcja: false, zawody: null, etap: 'sezon', kontuzja: 0, kond: 100, pod: null, oferty: null,
      spon: [], pytali: {}, ost: {}, kw: { secStali: K.secNast || [] }, nom: {}, powolany: {}, druz: {}, forma: [], pokaz: 0, debiutOd: 0, rywal: null, kapitan: K.kapitan && K.zostaje, gosc: null, chce: false, odpuszczone: null, zrobione: null, stopTydz: null, zimowe: null });
    const lg = mojaLiga(), pierwszy = !K.lic; K.liga = {}; for (const l of LIGI_KOLEJNO) K.liga[l] = { kol: Liga.terminarz(wLidze(l), !K.krotki), mecze: [], r: 0 };
    K.kal = Sezon.kalendarz({ rok: K.rok, wiek: K.wiek, krotki: K.krotki, R: K.liga[lg].kol.length, lg, bezLicencji: pierwszy });
    K.cykle = {}; for (const t of ['gp', 'sgp2', 'sec', 'imp']) K.cykle[t] = { stali: [], pkt: {}, r: 0, ile: Sezon.ileRund(t, K.krotki) };
    K.dzis = Sezon.dzien(K.rok, 3, 1); K.kw.gpStali = K.gpNast || [];
    K.cykle.gp.stali = Sezon.stali('gp', zrodla()); K.gpNast = null; K.secNast = null;
    K.efekty = K.efekty.filter(e => e.d > K.dzis);
    if (jun()) grupa('dmpj', K.klub);
    const h = K.hist[K.hist.length - 1], ok = q => h && h.b >= 10 && h.sr >= NOMINACJA[q][h.lg];
    if (etap() === 'sen') { K.nom.imp = true; K.nom.zk = ok('sen'); }
    if (etap() === 'u24') {
      if (lg === 'ekstraliga') grupa('u24', K.klub);
      else { const kl = wLidze('ekstraliga')[Liga.losC(0, 7)]; poczta('u24gosc', { id: kl, klub: klubPo(kl).n, ile: Sezon.ileRund('u24', K.krotki) - 1 }, K.dzis, dataZaw('u24')); }
      if (ok('u24')) poczta('nomSen', { sr: h.sr }, K.dzis, dataZaw('zk'));
    }
    if (K.wiek === 22 && K.sezon > 1) poczta('etapU24', { eks: lg === 'ekstraliga' }); if (K.wiek === 25 && K.sezon > 1) poczta('etapSen');
    if (!pierwszy) { const c = STAWKA[lg]; poczta('oboz', { c1: c * 6, c2: c * 4 }, K.dzis, K.kal[0].d); }
    if (K.dzikaZa === K.rok - 1 && !K.cykle.gp.stali.includes('ja')) { const r = Math.min(2, K.cykle.gp.ile); poczta('gpDzika', { r }, K.dzis, K.kal.find(e => e.t === 'gp' && e.r === r).d); }
    rozstaw(); K.cele = K.debiut ? cele() : []; if (K.debiut) wybierzRywala();
    wiesc(`Sezon ${K.rok}. ${K.debiut ? `Jedziesz dla klubu ${mojKlub().n}, ${LIGI[lg]}.` : `Szkółka klubu ${mojKlub().n}.`}`);
    const mlodzi = K.akad.filter(z => z.klub === K.klub && z.nowy).map(z => `${z.n} (${z.w} lat)`); if (mlodzi.length) wiesc(`Do szkółki klubu ${mlodzi.length > 1 ? 'dochodzą' : 'dochodzi'}: ${mlodzi.join(', ')}.`);
    const awansuja = K.kluby[K.klub].z.filter(z => !z.gracz && (z.w === 22 || z.w === 25)).map(z => `${z.n} ${z.w === 22 ? 'kończy wiek juniora' : 'jedzie już jako senior'}`); if (awansuja.length) wiesc(awansuja.join(', ') + '.');
    if (K.cykle.gp.stali.includes('ja')) { wiesc('Masz stałe miejsce w Grand Prix.'); kamien('gp'); }
    zapisz();
  }
  const zrodla = () => ({ w: inni(), kw: K.kw, cykle: K.cykle, klub: K.klub });
  const dataZaw = t => (K.kal.find(e => e.t === t) || {}).d;
  // Dziesięciu najlepszych Polaków jedzie w finałach mistrzostw Polski bez eliminacji.
  function rozstaw() {
    if (K.kw.imp || !(K.nom.imp || K.nom.sen)) return; const s = naTorze().s;
    if (inni().filter(z => z.kr === 'PL' && z.s > s).length < 10) { K.kw.imp = ['ja']; K.rozstImp = true; } else K.rozstImp = false;
  }
  function wybierzRywala() {
    const s = K.st.s, w = zKlubow().filter(z => !z.gracz && z.klub !== K.klub && K.kluby[z.klub].lg === mojaLiga() && (!jun() || z.w <= 21) && z.p < 8).sort((a, b) => Math.abs(a.s - s - 3) - Math.abs(b.s - s - 3)), r = w[Liga.losC(0, Math.min(2, w.length - 1))];
    if (!r) return; K.rywal = { id: r.id, n: r.n, ja: 0, on: 0 }; poczta('rywal', { n: r.n, klub: klubPo(r.klub).n });
  }
  // Liga juniorów i liga U24: grupa czterech klubów i finał zwycięzców grup.
  function grupa(t, klub) {
    const ids = (t === 'u24' ? wLidze('ekstraliga') : Object.keys(K.kluby)).filter(id => id !== klub).sort(() => Math.random() - 0.5).slice(0, 3);
    K.druz[t] = { klub, gr: [klub, ...ids], tab: Object.fromEntries([klub, ...ids].map(id => [id, [0, 0, 0]])), final: null };
  }
  const tabGrupy = t => Object.entries(K.druz[t].tab).map(([id, [m, p, mp]]) => ({ id, m, p, mp })).sort((a, b) => b.p - a.p || b.mp - a.mp);
  function gosc(id) { K.gosc = id; grupa('u24', id); }

  /* ---------- prawo startu ---------- */
  const wyd = () => K.kal[K.i];
  const pary = ev => LIGI_KOLEJNO.flatMap(lg => ((K.po[lg] || {})[ev.e] || []));
  const mojaPara = ev => pary(ev).find(p => p.a === K.klub || p.b === K.klub);
  const ligowe = ev => ev.t === 'liga' || ev.t === 'po';
  function meczKlubu(ev) {
    if (ev.t === 'liga') return K.liga[mojaLiga()].kol[ev.k].find(p => p.includes(K.klub)) || null;
    if (ev.t === 'po') { const p = mojaPara(ev); return p ? Liga.meczPary(p, ev.n) : null; }
    return null;
  }
  const mojMecz = ev => K.debiut ? meczKlubu(ev) : null;
  // Czy gracz ma prawo jechać w tych zawodach, a jeśli nie, to dlaczego. To samo widać w kalendarzu.
  function prawo(ev) {
    const t = ev.t, w = K.wiek, kw = id => (K.kw[id] || []).includes('ja'), gp = K.cykle.gp.stali.includes('ja'), tak = p => ({ ok: true, powod: p }), nie = p => ({ ok: false, powod: p }), cz = (id, p, n) => kw(id) ? tak(p) : nie(n);
    if (t === 'lic') return tak('Bez licencji nie ma zawodów.');
    if (!K.lic) return nie('Najpierw licencja.');
    switch (t) {
      case 'bk': case 'sk': case 'mimpP': return tak('Zgłasza Cię klub.');
      case 'dmpj': return ev.r < ev.ile || (K.druz.dmpj.final || []).includes(K.druz.dmpj.klub) ? tak(ev.r < ev.ile ? `Jedziesz w drużynie juniorów klubu ${klubPo(K.druz.dmpj.klub).n}.` : 'Twoja drużyna wygrała grupę i jedzie w finale.') : nie('Do finału wchodzi zwycięzca grupy.');
      case 'mimp': return cz('mimp', 'Masz awans z półfinału.', 'Awans daje pierwsza ósemka półfinału.');
      case 'imeu19': return cz('imeu19', 'Masz awans z Brązowego Kasku.', 'Awans daje pierwsza czwórka Brązowego Kasku.');
      case 'sgp2q': return cz('sgp2q', 'Masz awans ze Srebrnego Kasku.', 'Awans daje pierwsza piątka Srebrnego Kasku.');
      case 'sgp2': return cz('sgp2', 'Masz miejsce w cyklu.', 'Awans daje pierwsza piątka eliminacji.');
      case 'u24': return !K.druz.u24 ? nie('W tym roku nie masz drużyny w Lidze U24.') : ev.r < ev.ile || (K.druz.u24.final || []).includes(K.druz.u24.klub) ? tak(K.gosc ? `Jedziesz gościnnie dla klubu ${klubPo(K.gosc).n}.` : 'Klub wystawia Cię w drużynie U24.') : nie('Do finału wchodzi zwycięzca grupy.');
      case 'dmej': case 'dmeu24': case 'dps': return K.powolany[t] ? tak('Masz powołanie do reprezentacji.') : nie('Powołania dostaje czterech najlepszych w kraju. Decyduje siła, wiadomość przychodzi trzy tygodnie wcześniej.');
      case 'zk': return K.nom.zk || K.nom.sen ? tak('Masz nominację za poprzedni sezon.') : nie(`Potrzebna średnia z poprzedniego sezonu: ${progi(etap() === 'sen' ? 'sen' : 'u24')}.`);
      case 'impP': return K.rozstImp ? nie('Jesteś w pierwszej dziesiątce kraju, więc jedziesz od razu w finałach.') : K.nom.imp || K.nom.sen ? tak('Zgłasza Cię klub.') : nie(`Od 25 lat dla każdego. Wcześniej za średnią z poprzedniego sezonu: ${progi('u24')}.`);
      case 'imp': return cz('imp', 'Masz miejsce w finałach.', 'Awans daje pierwsza szóstka eliminacji.');
      case 'secc': return (K.kw.secStali || []).includes('ja') ? nie('Masz już miejsce w cyklu za poprzedni sezon.') : cz('secc', 'Masz awans ze Złotego Kasku.', 'Awans daje pierwsza szóstka Złotego Kasku.');
      case 'sec': return kw('sec') || (K.kw.secStali || []).includes('ja') ? tak('Masz miejsce w cyklu.') : nie('Awans daje pierwsza szóstka eliminacji.');
      case 'gpq': return gp ? nie('Masz już miejsce w Grand Prix.') : cz('gpq', 'Masz awans ze Złotego Kasku.', 'Awans daje pierwsza piątka Złotego Kasku spoza cyklu.');
      case 'gpc': return gp ? nie('Masz już miejsce w Grand Prix. O kolejny rok walczysz w cyklu.') : cz('gpc', 'Masz awans z eliminacji.', 'Awans daje pierwsza piątka eliminacji.');
      case 'gp': return gp ? tak('Masz stałe miejsce w cyklu.') : K.gpDzika === ev.r ? tak('Jedziesz z dziką kartą.') : nie(`Zaproszenie na następny rok daje średnia ${d2(GP_SREDNIA)} w Ekstralidze. Drugą drogą są eliminacje.`);
    }
    return nie('');
  }
  const progi = q => LIGI_KOLEJNO.map(l => `${d2(NOMINACJA[q][l])} (${LIGI[l]})`).join(', ');
  const jade = ev => !ligowe(ev) && !K.kontuzja && K.odpuszczone !== ev.id && prawo(ev).ok;
  const mojeZawody = ev => !!(mojMecz(ev) || jade(ev));

  /* ---------- nazwy ---------- */
  function nazwaWyd(ev) {
    if (ev.t === 'liga') return `Kolejka ${ev.k + 1} z ${K.liga[mojaLiga()].kol.length}`;
    if (ev.t === 'po') { const p = mojaPara(ev); return p ? `${p.naz}, ${ev.n === 1 ? 'pierwszy mecz' : 'rewanż'}` : ['', 'Półfinały ligi', 'Finały ligi', 'Baraże'][ev.e] + (ev.n === 1 ? ', pierwsze mecze' : ', rewanże'); }
    const Z = ZAWODY[ev.t], fin = (ev.t === 'dmpj' || ev.t === 'u24') && ev.r === ev.ile;
    return Z.n + (fin ? ', finał' : ev.ile > 1 ? `, ${Z.cykl ? 'runda' : 'turniej'} ${ev.r} z ${fin || Z.cykl ? ev.ile : ev.ile - 1}` : '');
  }

  /* ---------- turniej ---------- */
  const TORY = { jun: ['1liga', '2liga'], kraj: ['ekstraliga', '1liga'], swiat: ['ekstraliga', '1liga'], kadra: ['ekstraliga'] };
  function turniej(ev) {
    const t = ev.t, Z = ZAWODY[t], tory = TORY[Z.kat].flatMap(wLidze), w = inni(), m = { typ: t, nazwa: nazwaWyd(ev), zFinalem: !!Z.fin, gosp: tory[(K.rok * 5 + (ev.r || 1) * 7 + t.length * 3) % tory.length] };
    const ja = jade(ev) ? gracz(0, 'j', { ind: !Z.druz, obcy: true }) : null;
    if (t === 'dmpj' || t === 'u24') {
      const D = K.druz[t], lat = t === 'u24' ? 24 : 21, z = ja ? { ...ja, klub: D && D.klub } : null; let ids;
      if (ev.r < ev.ile) { ids = D.gr; m.gosp = D.gr[(ev.r - 1) % 4]; } else ids = D.final;
      m.druzyny = ids.map(id => Sezon.druzynaKlubu(id, w, lat, z && id === D.klub ? z : null));
    } else if (Z.druz) m.druzyny = Sezon.reprezentacje(t, w, ja);
    else {
      if (Z.cykl && !K.cykle[t].stali.length) K.cykle[t].stali = Sezon.stali(t, zrodla());
      m.zaw = Sezon.stawka(t, { ...zrodla(), ja }); if (t === 'lic') m.gosp = K.klub;
    }
    return Turniej.nowy(m);
  }

  /* ---------- zawody na torze ---------- */
  function naZawody(m) {
    m.kariera = true; m.zTorem = true;
    if (!menu) menu = { poziom: G.poziom, okrazen: G.okrazen };
    G.poziom = K.poziom; G.okrazen = 4; G.tryb = 'mecz'; G.mecz = m; G.wykluczoneNumery = []; G.widokKarta = false;
    G.klubGosp = m.turniej ? klubK(m.gosp) : m.gosp; G.torDoPrzebudowy = true;
    ustawTor(torGospodarza(G.klubGosp)); if (G.torDoPrzebudowy) zbudujSwiat(); malujTor();
  }
  function noweZawody(ev) {
    const p = mojMecz(ev); odswiezGracza();
    if (p) { const m = nowyMecz(klubK(p[0]), klubK(p[1]), p[0] === K.klub); if (K.kontuzja > 0) m.bezGracza = true; m.przed = { ...K.st }; return m; }
    if (!jade(ev)) return null; const m = turniej(ev); m.przed = { ...K.st }; return m;
  }
  // sam: całe zawody liczą się od razu, bez wchodzenia na stadion
  function zacznij(sam) {
    if (pilna()) return pokaz(); const m = noweZawody(wyd()); if (!m) return dalejBezJazdy();
    if (sam) { policz(m); koniecZawodow(); return; }
    naZawody(m); pokazZawody();
  }
  function policz(m) { m.kariera = true; m.szybko = true; G.mecz = m; while (!m.skonczony) szybki(m); }
  const opc = m => ({ zaufanie: K.zauf, bezGracza: m.bezGracza });
  function przygotuj(m) {
    if (m.skonczony || m.gotowy === m.bieg) return;
    m.zmiany = Liga.przygotujBieg(m, m.bieg, opc(m)); m.gotowy = m.bieg;
    const ja = (obsadaBiegu(m, m.bieg) || []).find(o => o.zaw.gracz); m.mojNumer = ja ? ja.numer : null;
    // drzewko działa inaczej w ważnym biegu i na obcym torze
    if (ja) Object.assign(ja.zaw, naTorze({ waz: m.bieg > (m.turniej ? 20 : 13), obcy: (m.turniej ? m.gosp : m.gosp.id) !== K.klub, ind: m.turniej && !m.druz }));
  }
  function szybki(m, poza) { przygotuj(m); const nr = m.bieg, kol = Liga.szybkiBieg(m, nr, poza); poBiegu(nr, kol, poza, true); return kol; }
  // Najbliższy bieg gracza według programu (null, gdy już żadnego nie ma w planie).
  function mojNastepny(m) {
    if (m.bezGracza) return null;
    for (let nr = m.bieg; nr <= m.program.length; nr++) if ((obsadaBiegu(m, nr) || []).some(o => o.zaw.gracz)) return nr;
    return null;
  }
  // Czy w dalszych biegach skład dopiero się ustali i gracz może jeszcze wjechać.
  const mozeJeszcze = m => !m.bezGracza && (m.druz ? m.bieg <= 16 : m.turniej ? m.zFinalem && m.bieg <= 20 : m.bieg <= 13);
  // Księgowanie każdego biegu zawodów, także oglądanego z boku.
  function poBiegu(nr, kol, poza, sym) {
    const m = G.mecz, i = kol.findIndex(o => o.zaw.gracz), ja = kol[i];
    m.nowosc = '';
    if (m.turniej) Turniej.zapisz(m, nr, kol); else zapiszWynik(m, nr, kol);
    if (ja && !(poza || []).includes(ja.numer)) {
      const w = m.program[nr - 1].wynik.find(q => q.numer === ja.numer), lepsi = kol.slice(i + 1).filter(o => o.zaw.s > ja.zaw.s).length;
      const ile = 0.025 + 0.012 * w.pkt + (ja.upadek ? 0 : 0.017 * lepsi);
      rozwin('s', ile); rozwin('st', ile * 0.6); rozwin('sl', ile * 0.6); rozwin('ct', ile * 0.6); xp(6 + 5 * w.pkt + (ja.upadek ? 0 : 3 * lepsi));
      m.moje = (m.moje || 0) + 1; m.oczek = (m.oczek || 0) + oczekiwane(ja.zaw.s, suma(kol.filter(o => o !== ja).map(o => o.zaw.s)) / Math.max(1, kol.length - 1));
      if (!m.turniej) { K.stat.b++; K.stat.p += w.pkt; if (ja.upadek) K.stat.u++; else K.stat.msc[Math.min(i, 3)]++; if (w.pkt === 3) kamien('wygrana'); }
      const mech = (Rozwoj.ma(K, 'team', 1) ? 0.67 : 1) * (1 - 0.15 * K.team.mech), wyd2 = Rozwoj.ma(K, 'cialo', 1) ? 0.75 : 1;
      zm({ kond: -BIEG.zmeczenie * wyd2, stan: -BIEG.zuzycie * mech });
      if (K.rywal) { const r = kol.findIndex(o => o.zaw.id === K.rywal.id); if (r >= 0 && !(poza || []).includes(kol[r].numer)) K.rywal[i < r ? 'ja' : 'on']++; }
      if (ja.upadek) {
        zm({ kond: -7, stan: -7 }); m.nowosc = 'Upadek kosztuje kondycję i sprzęt.';
        // symulowany zawodnik upada kilka razy rzadziej niż człowiek przy klawiaturze, dlatego ryzyko na upadek jest wyższe
        const ryzyko = ((sym ? 0.3 : 0.07) + (K.kond < 40 ? 0.1 : 0)) * [0.5, 1, 1.3][K.poziom] * (Rozwoj.ma(K, 'cialo', 3) ? 0.5 : 1) * (1 - 0.15 * K.team.fizjo);
        if (!m.rezygnacja && !m.turniej && Math.random() < ryzyko) {
          K.kontuzja = Liga.losC(1, 3) + 1; m.bezGracza = true;               // +1, bo koniec tego tygodnia od razu odejmie jeden
          m.uraz = KONTUZJE[Liga.losC(0, KONTUZJE.length - 1)]; m.nowosc = `Kontuzja: ${m.uraz}. Pauza: ${K.kontuzja - 1} ${lm(K.kontuzja - 1, 'tydzień', 'tygodnie', 'tygodni')}.`;
        }
      } else if (w.pkt === 3 && lepsi) m.nowosc = 'Wygrana z mocniejszymi rywalami. Takie biegi najbardziej rozwijają.';
      m.rezygnacja = false;
    }
    zapiszZawody(m);
  }
  function pokazZawody() { const m = G.mecz; przygotuj(m); zapiszZawody(m); G.faza = 'menu'; ekrany.zawody(m); }
  function doMojegoBiegu() {
    const m = G.mecz;
    do { szybki(m); if (!m.skonczony) przygotuj(m); } while (!m.skonczony && !m.mojNumer);
    pokazZawody();
  }
  // Wołane przez grę po biegu przejechanym przez gracza.
  function koniecBiegu(kol) { const m = G.mecz, nr = m.bieg; poBiegu(nr, kol, G.wykluczoneNumery); G.wykluczoneNumery = []; el('hud').hidden = true; ekrany.wynik(nr, kol); }

  // Taśma albo wykluczenie: winny ma zero, a bieg jedzie bez niego.
  function wykluczony(b, tasma) {
    const m = G.mecz, nr = m.bieg, numer = b.numerMeczowy, obs = obsadaBiegu(m, nr), ja = obs.find(o => o.zaw.gracz), zaw = obs.find(o => o.numer === numer).zaw;
    let poza = [numer];
    if (tasma && m.turniej) (m.tasma[nr] = m.tasma[nr] || []).push(numer);
    else if (tasma) {
      (m.tasma[nr] = m.tasma[nr] || []).push({ numer, zaw });
      const str = numer >= 9 ? 'gosp' : 'gosc', zuz = m.tasmaZmiana[nr] = m.tasmaZmiana[nr] || {}, baza = numer >= 9 ? 8 : 0, bg = m.program[nr - 1];
      const r = [6, 7, 8].map(n => n + baza).filter(n => !bg[str].includes(n) && !Object.values(m.zamiany[nr] || {}).includes(n) && !zawodnikNr(m, n).gracz)[0];
      if (!zuz[str] && r) { zuz[str] = true; (m.zamiany[nr] = m.zamiany[nr] || {})[numer] = r; poza = []; }
    }
    G.wykluczoneNumery = (G.wykluczoneNumery || []).concat(poza);
    if (ja && ja.numer === numer) {
      const kol = Liga.szybkiBieg(m, nr, G.wykluczoneNumery); m.mojNumer = null;
      if (!tasma && !m.turniej) K.stat.b++;
      poBiegu(nr, kol, G.wykluczoneNumery); G.wykluczoneNumery = []; m.nowosc = tasma ? 'Taśma: wykluczenie i zero punktów. Bieg pojechał bez Ciebie.' : 'Wykluczenie z biegu, zero punktów.';
      G.faza = 'menu'; ekrany.wynik(nr, kol);
    } else restartBiegu();
  }
  function esc() {
    if (el('hud').hidden || G.faza === 'tasma') return;
    if (G.faza === 'prezentacja' || G.faza === 'podTasma') { Audio_.stop(); ukryjKomunikat(); pokazZawody(); return; }
    if (G.faza === 'jazda' || G.faza === 'meta' || G.pauza) { togglePauza(); }
  }
  function rezygnuj() { togglePauza(); if (!G.gracz.upadl) { G.mecz.rezygnacja = true; G.gracz.fall('rezygnacja'); } dokonczBieg(); }

  /* ---------- rozliczenie zawodów ---------- */
  const moiPkt = m => m.turniej ? Turniej.klasyfikacja(m).find(x => x.zaw.gracz).pkt : suma(m.indyw.ja);
  function bilans(m) {
    if (!m.moje) return 'W tym meczu nie jedziesz, więc nie ma punktów ani wypłaty.';
    const p = moiPkt(m), b = m.bonusy.ja || 0;
    return `Twój dorobek: <b>${p}${b ? '+' + b : ''}</b> w ${m.moje} ${lm(m.moje, 'biegu', 'biegach', 'biegach')}, wypłata <b>${zl((p + b) * K.umowa.punkt)}</b>.`;
  }
  function koniecZawodow() {
    const m = G.mecz, ev = wyd(); rozlicz(ev, m); K.zawody = null; G.mecz = null; G.tryb = 'bieg';
    K.zrobione = ev.id; minal(ev); naprzod(); pokaz('tydzien');
  }
  function rozlicz(ev, m) {
    const lg = mojaLiga(), mnoz = RANGA[lg], zauf0 = K.zauf;
    if (m.turniej) rozliczTurniej(ev, m);
    else {
      const w = [m.gosp.id, m.gosc.id, m.punkty.gosp, m.punkty.gosc]; K.wyniki = []; zapiszMecz(ev, w, m, lg);
      const nasz = m.jestemGospodarzem ? w[2] - w[3] : w[3] - w[2]; ev.w = { k: `${w[2]}:${w[3]}`, t: `${m.gosp.sk} ${w[2]}:${w[3]} ${m.gosc.sk}` };
      if (m.moje) {
        const p = moiPkt(m), b = m.bonusy.ja || 0, sr = (p + b * 0.5) / m.moje, zw = m.indyw.ja.filter(x => x === 3).length, ocz = m.oczek / m.moje;
        K.stat.m++; K.stat.bon += b; zm({ kasa: (p + b) * K.umowa.punkt + zw * K.spon.reduce((a, s) => a + s.wyg, 0), kond: -ZAWODY_MECZA, pop: (zw * 0.16 + (sr - 1.3) * 0.4) * mnoz });
        zm({ zauf: ((sr - ocz) * 7 * Math.min(1.3, m.moje / 3) + (nasz > 0 ? 1 : nasz < 0 ? -0.5 : 0)) * (K.kapitan ? 2 : 1) });
        K.forma.unshift({ sr, ocz, p: p + b, z: m.indyw.ja.join(',') }); K.forma.length = Math.min(3, K.forma.length);
        ev.w.k = `${p + b} pkt`; ev.w.t += `, Twoje punkty: ${m.indyw.ja.join(',')}${b ? ` (+${b})` : ''}`;
        wiesc(`${m.gosp.sk} ${w[2]}:${w[3]} ${m.gosc.sk}. Twoje punkty: ${m.indyw.ja.join(',')}${b ? ` (+${b})` : ''}. Zaufanie trenera ${K.zauf >= zauf0 ? 'rośnie' : 'spada'}.`);
      } else wiesc(`${m.gosp.sk} ${w[2]}:${w[3]} ${m.gosc.sk}, bez Twojego udziału.`);
      if (m.uraz) poczta('powrot', { co: m.uraz, tyg: K.kontuzja - 1 }, ev.d + 1, ev.d + 6);
    }
    const przed = m.przed || K.st, zysk = Object.keys(NAZWY).map(k => [NAZWY[k], K.st[k] - przed[k]]).filter(x => x[1] >= 0.05);
    if (zysk.length) wiesc('Rozwój po zawodach: ' + zysk.map(x => `${x[0].toLowerCase()} +${d1(x[1])}`).join(', ') + '.');
  }
  const MEDAL = ['złoto', 'srebro', 'brąz'];
  function trofeum(t, m) { const n = `${t}: ${MEDAL[m - 1]}`; K.trofea.push({ rok: K.rok, t: n, m }); K.trofeaSez.push(n); }
  function nagroda(Z, m) { zm({ kasa: Z.kasa[m - 1], pop: Z.pop[m - 1] }); xp(Z.xp[m - 1]); }
  function najlepszy(t, m) { if (!K.naj[t] || m < K.naj[t].m) K.naj[t] = { m, rok: K.rok }; }
  function rozliczTurniej(ev, m) {
    const t = ev.t, Z = ZAWODY[t], n = nazwaWyd(ev);
    if (t === 'lic') return rozliczLicencje(ev, m);
    if (m.druz) return rozliczDruzyny(ev, m, Z, n);
    const r = Turniej.wyniki(m), ja = r.find(x => x.zaw.gracz), ids = r.map(x => x.zaw.id), pod = r.slice(0, 3).map(x => x.zaw.n).join(', ');
    wiesc(`${n}: ${Z.aw && !Z.medal ? `wygrywa ${r[0].zaw.n}` : `podium ${pod}`}.`); ev.w = { k: ja ? `${ja.miejsce}.` : '', t: `1. ${r[0].zaw.n}, 2. ${r[1].zaw.n}, 3. ${r[2].zaw.n}` };
    if (ja) {
      zm({ kond: -ZAWODY_MECZA, pop: ja.miejsce <= 3 ? 1 : 0.4 }); ev.w.t += `. Twoje miejsce: ${ja.miejsce}, ${ja.pkt} pkt`; if (!K.debiut) K.pokaz += ja.pkt;
      if (!Z.cykl) { najlepszy(t, ja.miejsce); wiesc(`Zajmujesz ${ja.miejsce}. miejsce, ${ja.pkt} pkt.`); }
      if (Z.medal && ja.miejsce <= 3) { trofeum(Z.n, ja.miejsce); nagroda(Z, ja.miejsce); if (['bk', 'sk', 'mimp', 'zk'].includes(t)) kamien(t); }
    }
    if (t === 'mimpP') K.kw.byliMimp = ids;
    if (Z.aw) {
      const [ile, dok] = Z.aw, dalej = ids.slice(0, ile); K.kw[dok] = dok === 'gp' ? K.kw.gp : [...new Set([...(K.kw[dok] || []), ...dalej])];
      if (dok === 'gp') K.gpAwans = dalej;
      if (dalej.includes('ja')) { if (dok === 'gp') { kamien('gp'); poczta('gpAwans', { rok: K.rok + 1, skad: `Zajmujesz ${ja.miejsce}. miejsce w Grand Prix Challenge.` }, ev.d + 1); } else awans(ev, ja, dok, Z); }
    }
    if (t === 'zk') {                                                        // Złoty Kask prowadzi jeszcze w dwie strony
      K.kw.secc = ids.slice(0, 6); K.kw.gpq = ids.filter(id => !K.cykle.gp.stali.includes(id)).slice(0, 5);
      if (K.kw.secc.includes('ja') && !prawo({ t: 'secc' }).powod.includes('już')) awans(ev, ja, 'secc', Z); if (K.kw.gpq.includes('ja')) awans(ev, ja, 'gpq', Z);
    }
    if (Z.cykl) {
      const C = K.cykle[t]; r.forEach(x => { C.pkt[x.zaw.id] = (C.pkt[x.zaw.id] || 0) + x.cykl; }); C.r++;
      if (ja) { const z = ja.cykl * NAGRODA_RUNDY[t]; zm({ kasa: z, pop: t === 'gp' && ja.miejsce <= 8 ? 2 : 0 }); if (t === 'sgp2') kamien('sgp2'); wiesc(`Zajmujesz ${ja.miejsce}. miejsce: ${ja.cykl} pkt do klasyfikacji i ${zl(z)}.`); }
      if (C.r === C.ile) koniecCyklu(t);
    }
  }
  function awans(ev, ja, dok, Z) {
    const e = K.kal.find(x => x.t === dok && x.d > ev.d); xp(60);
    poczta('awans', { skad: Z.n, dokad: ZAWODY[dok].n, miejsce: ja.miejsce, kiedy: e ? Sezon.opis(e.d) : '' }, ev.d + 1);
  }
  function rozliczLicencje(ev, m) {
    const ja = m.program[0].wynik.find(w => m.zaw[w.numer - 1].gracz), ok = !ja.upadek && !ja.wyk && !ja.tasma; ev.w = { k: ok ? 'zdany' : 'poprawka', t: ok ? 'Egzamin zdany' : 'Egzamin do powtórki' };
    if (ok) { K.lic = true; kamien('lic'); poczta('licencja', {}, ev.d + 1); wiesc('Egzamin na licencję zdany.'); return; }
    // kolejny termin za kilka dni, zawsze przed następnymi zawodami
    const d = Math.min(ev.d + 7, (K.kal[K.i + 1] || { d: ev.d + 7 }).d); K.kal.splice(K.i + 1, 0, { t: 'lic', d, id: ev.id + 'p' });
    poczta('licencjaNie', { kiedy: Sezon.opis(d) }, ev.d + 1); wiesc('Egzamin na licencję do powtórki.');
  }
  function rozliczDruzyny(ev, m, Z, n) {
    const t = ev.t, dr = Turniej.druzyny(m), k = Turniej.klasyfikacja(m), ja = k.find(x => x.zaw.gracz), moja = ja ? dr.findIndex(d => d.i === Turniej.druzyna(ja.numer)) : -1, op = dr.map(d => `${d.n} ${d.pkt}`).join(', ');
    wiesc(`${n}: ${op}.`); ev.w = { k: ja ? `${ja.pkt} pkt` : '', t: op + (ja ? `. Twoje punkty: ${ja.biegi.join(',')}` : '') };
    if (ja) { zm({ kond: -ZAWODY_MECZA }); if (!K.debiut) K.pokaz += ja.pkt; wiesc(`Zdobywasz ${ja.pkt} pkt, drużyna kończy na ${moja + 1}. miejscu.`); if (moja < 3) nagroda(Z, moja + 1); }
    const D = K.druz[t], fin = Z.medal || ev.r === ev.ile;
    if (D && !fin) {
      dr.forEach((d, i) => { const x = D.tab[d.id]; x[0]++; x[1] += 3 - i; x[2] += d.pkt; });
      if (ev.r === ev.ile - 1) {
        const pula = (t === 'u24' ? wLidze('ekstraliga') : Object.keys(K.kluby)).filter(id => !D.gr.includes(id)).sort((a, b) => suma(K.kluby[b].z.filter(z => z.w <= 24).map(z => z.s)) - suma(K.kluby[a].z.filter(z => z.w <= 24).map(z => z.s)) + Liga.los(-60, 60));
        D.final = [tabGrupy(t)[0].id, ...pula.slice(0, 3)];
      }
    }
    if (ja && fin) { najlepszy(t, moja + 1); if (moja < 3) trofeum(Z.n, moja + 1); }
  }
  const tabCyklu = t => Object.entries(K.cykle[t].pkt).map(([id, p]) => ({ id, p })).sort((a, b) => b.p - a.p);
  function koniecCyklu(t) {
    const Z = ZAWODY[t], tab = tabCyklu(t), i = tab.findIndex(x => x.id === 'ja');
    wiesc(`${Z.n} ${K.rok}: złoto ${nazwisko(tab[0].id)}, srebro ${nazwisko(tab[1].id)}, brąz ${nazwisko(tab[2].id)}.`);
    if (i >= 0) { najlepszy(t, i + 1); if (i < 3) { trofeum(Z.n, i + 1); nagroda(Z, i + 1); if (t !== 'sgp2') kamien(t === 'gp' ? 'gpm' : t); if (t === 'gp' && !i) kamien('ms'); } }
    if (t === 'sgp2' && i === 0) K.dzikaZa = K.rok;
    if (t === 'gp') K.gpTop = tab.slice(0, 7).map(x => x.id);
    if (t === 'sec') { K.secNast = tab.slice(0, 5).map(x => x.id); K.secMistrz = tab[0].id; }
  }
  function zapiszMecz(ev, w, m, lg) {
    if (ev.t === 'liga') K.liga[lg].mecze.push(w);
    else { const p = pary(ev).find(q => (q.a === w[0] || q.b === w[0]) && (q.a === w[1] || q.b === w[1])); p.w.push([w[2], w[3]]); }
    if (lg === mojaLiga() || ev.t === 'po') K.wyniki.push(w);
    for (const id in m.indyw) { const o = K.osoby[id] = K.osoby[id] || [0, 0]; o[0] += m.indyw[id].length; o[1] += suma(m.indyw[id]) + (m.bonusy[id] || 0); }
  }

  /* ---------- upływ czasu ---------- */
  const pilna = () => K.etap === 'sezon' && Poczta.pilne(K, wyd().d).length > 0;
  // Reszta świata nadrabia ten sam dzień, potem mijają tygodnie do następnych zawodów.
  function minal(ev) {
    const zrobione = K.zrobione === ev.id, graj = (g, h, lg) => { const m = Liga.rozegrajMecz(nowyMecz(klubK(g), klubK(h), true)); zapiszMecz(ev.t === 'po' ? ev : { t: 'liga' }, [g, h, m.punkty.gosp, m.punkty.gosc], m, lg); return m; };
    K.zrobione = null;
    if (ligowe(ev)) { if (!zrobione) K.wyniki = []; } else if (!zrobione && !(ev.t === 'u24' && !K.druz.u24)) rozliczTurniej(ev, Turniej.rozegraj(turniej(ev)));
    if (ev.t === 'po') for (const p of pary(ev)) if (p.w.length < ev.n) graj(...Liga.meczPary(p, ev.n), K.kluby[p.a].lg);
    for (const lg of LIGI_KOLEJNO) {
      const L = K.liga[lg], R = L.kol.length;
      for (; L.r < R && Sezon.dzienLigi(K.rok, L.r, R) <= ev.d; L.r++) for (const [g, h] of L.kol[L.r]) if (!L.mecze.some(m => m[0] === g && m[1] === h)) graj(g, h, lg);
    }
    if (ligowe(ev) && !zrobione) { const w = K.wyniki.find(q => q[0] === K.klub || q[1] === K.klub); if (w) ev.w = { k: `${w[2]}:${w[3]}`, t: `${klubPo(w[0]).sk} ${w[2]}:${w[3]} ${klubPo(w[1]).sk}, bez Ciebie` }; }
    if (ev.t === 'liga' && !K.kolej.ekstraliga && LIGI_KOLEJNO.every(lg => K.liga[lg].r === K.liga[lg].kol.length))
      for (const lg of LIGI_KOLEJNO) { K.kolej[lg] = Liga.tabela(wLidze(lg), K.liga[lg].mecze).map(x => x.id); K.po[lg] = { 1: Liga.paryEtapu(1, lg, K.kolej[lg], K.po) }; }
    if (ev.t === 'po' && ev.n === 2 && ev.e < 3) for (const lg of LIGI_KOLEJNO) K.po[lg][ev.e + 1] = Liga.paryEtapu(ev.e + 1, lg, K.kolej[lg], K.po);
    if (ev.t === 'liga' && K.debiut && Sezon.okna(K.liga[mojaLiga()].kol.length, K.krotki).includes(ev.k + 1)) okno(ev);
    ev.byl = true; K.i++; K.odpuszczone = null;
    const nast = K.kal[K.i]; if (!nast) return koniecSezonu();
    for (let t = Sezon.tydzien(ev.d) + 1; t <= Sezon.tydzien(nast.d); t++) koniecTygodnia(7 * t - 3);
    K.dzis = nast.d;
  }
  // Zatrzymujemy się tam, gdzie gracz ma coś do zrobienia; resztę kalendarz mija sam.
  function stop(ev) {
    if (mojeZawody(ev) || Poczta.pilne(K, ev.d).length) return true;
    const t = Sezon.tydzien(ev.d); return K.plan === 'recznie' && !K.akcja && K.stopTydz !== t;
  }
  function naprzod() { while (K.etap === 'sezon' && !stop(wyd())) minal(wyd()); if (K.etap === 'sezon') K.stopTydz = Sezon.tydzien(wyd().d); zapisz(); }
  function dalejBezJazdy() { if (!pilna()) { minal(wyd()); naprzod(); } pokaz('tydzien'); }
  function odpusc() { const ev = wyd(); if (ligowe(ev) || ev.t === 'lic' || pilna()) return; K.odpuszczone = ev.id; zm({ kond: 8, pop: -0.5 }); wiesc(`${nazwaWyd(ev)}: rezygnujesz ze startu.`); minal(ev); naprzod(); pokaz('tydzien'); }
  // Symulacja do wybranego dnia. Zatrzymuje ją decyzja do podjęcia, kontuzja albo koniec sezonu.
  function symulujDo(d) {
    let powod = '', n = 0;
    while (K.etap === 'sezon' && wyd().d < d && n++ < 200) {
      if (pilna()) { powod = 'Najpierw odpowiedz na wiadomość w skrzynce.'; break; }
      const zdrowie = K.kontuzja, ev = wyd(), m = noweZawody(ev);
      if (m) { policz(m); rozlicz(ev, m); G.mecz = null; G.tryb = 'bieg'; K.zrobione = ev.id; }
      minal(ev); naprzod(); if (!zdrowie && K.kontuzja) { powod = 'Symulację przerywa kontuzja.'; break; }
    }
    zapisz(); return powod;
  }

  function koniecTygodnia(d) {
    K.dzis = d;
    if (!K.akcja && K.plan !== 'recznie') { const k = zPlanu(); if (k) wykonaj(k); }
    if (K.kasa < pensje()) { for (const k in K.team) K.team[k] = 0; wiesc('Brakuje pieniędzy na pensje, więc zespół odchodzi.'); }
    zm({ kasa: zSponsorow() - pensje(), pop: -0.12, kond: TYDZIEN_WRACA + (Rozwoj.ma(K, 'cialo', 2) ? 5 : 0) + 3 * K.team.fizjo, stan: 3 * K.team.mech });
    if (K.kontuzja > 0 && --K.kontuzja === 0) wiesc('Lekarz pozwala wrócić na tor.');
    if (K.dlug && K.dlug.d <= d) { zm({ kasa: K.dlug.kwota * 1.1 }); wiesc(`Klub oddaje zaległość z odsetkami: ${zl(K.dlug.kwota * 1.1)}.`); K.dlug = null; }
    K.efekty = K.efekty.filter(e => { if (e.d <= d) wiesc(`${e.n}: efekt minął.`); return e.d > d; });
    K.akcja = false; if (K.etap === 'sezon') listyTygodnia(d);
  }
  function zPlanu() {
    if (K.kontuzja > 0 || K.kond < 55) return 'odp'; if (K.sprz.stan < 45) return 'war';
    const kl = Object.keys(NAZWY); return K.plan === 'slabe' ? kl.sort((a, b) => K.st[a] - K.st[b])[0] : K.plan === 'mocne' && Math.random() < 0.7 ? 's' : kl[Sezon.tydzien(K.dzis) % 4];
  }

  /* ---------- wiadomości, które przynosi tydzień ---------- */
  function listyTygodnia(d) {
    const tyg = Sezon.tydzien(d) - Sezon.tydzien(Sezon.poczatek(K.rok)), lg = mojaLiga(), czeka = typ => Poczta.decyzje(K).some(w => w.typ === typ);
    // debiut w lidze: za punkty w zawodach juniorów, a najpóźniej w połowie sezonu
    if (K.lic && !K.debiut && !czeka('debiut') && d >= K.debiutOd && (K.pokaz >= DO_DEBIUTU[lg] || tyg >= DEBIUT_TYDZIEN)) { K.umowaDeb = warunki(lg, K.st.s + 6); poczta('debiut', { szybko: K.pokaz >= DO_DEBIUTU[lg], punkt: K.umowaDeb.punkt }, d, d + 6); return; }
    for (const e of K.kal.slice(K.i)) if (ZAWODY[e.t] && ZAWODY[e.t].kat === 'kadra' && e.d - d <= 21 && !K.pytali[e.t]) {
      K.pytali[e.t] = true; const lat = { dmej: 21, dmeu24: 24, dps: 99 }[e.t], s = naTorze().s;
      if (K.debiut && !K.kontuzja && inni().filter(z => z.kr === 'PL' && z.w <= lat && z.s > s).length < 4) poczta('powolanie', { t: e.t, n: ZAWODY[e.t].n, kiedy: Sezon.opis(e.d) }, d, e.d);
    }
    SPONSORZY.forEach(([p, tygodniowo, n], i) => { if (K.pop >= p && !K.pytali['s' + i]) { K.pytali['s' + i] = true; const m = Rozwoj.ma(K, 'team', 3) ? 1.15 : 1; poczta('sponsor', { i, n, tyg: Math.round(tygodniowo * m), wyg: Math.round(tygodniowo * m * (K.krotki ? 1.6 : 1) / 10) * 10 }, d, d + 13); } });
    if (Math.random() > 0.45) return;
    const f = K.forma[0], minelo = (typ, tygodni) => !K.ost[typ] || d - K.ost[typ] >= tygodni * 7, mies = Sezon.data(d).getUTCMonth() + 1, L = [];
    const m = (typ, w, dane, co = 99) => { if (minelo(typ, co)) L.push([typ, w, dane]); };
    if (K.wiek === 19 && mies === 5) m('matura', 9, {});
    if (f && K.forma.length > 1 && K.forma.slice(0, 2).every(x => x.sr < x.ocz - 0.25)) m('trenerSlabo', 5, { pkt: K.forma.map(x => x.z).join(' oraz ') }, 7);
    if (f && K.pop > 6 && f.sr >= 2.3) m('wywiad', 3, { dobry: true, pkt: f.p }, 6); if (f && K.pop > 6 && f.sr <= 0.4) m('wywiad', 3, { dobry: false, pkt: f.p }, 6);
    if (K.pop > 10) m('kibice', 1.5, {}, 12);
    const cena = Math.round(STAWKA[lg] * 7 / 500) * 500; if (K.debiut && K.kasa > cena * 1.5) m('tuner', 1.5, { cena }, 12);
    const kw = Math.round(K.umowa.punkt * 8 / 100) * 100; if (K.stat.m > 2 && lg !== 'ekstraliga' && K.kasa > kw && !K.dlug) m('zaleglosci', 1, { kwota: kw });
    if (K.zauf >= 85 && K.wiek >= 23 && !K.kapitan) m('kapitan', 4, {});
    if (K.zauf >= 68 && tyg >= 11 && K.stat.m > 3 && !K.przedl && !K.wyp) { const w = warunki(lg, naTorze().s); m('przedluzenie', 4, { punkt: Math.round(w.punkt * 1.04 / 10) * 10, podpis: Math.round(w.podpis * 1.1 / 100) * 100 }); }
    if (!L.length) return;
    let q = Math.random() * L.reduce((a, x) => a + x[1], 0); const x = L.find(y => (q -= y[1]) <= 0) || L[0]; K.ost[x[0]] = d; poczta(x[0], x[2], d, d + 13);
  }

  /* ---------- transfery w trakcie sezonu ---------- */
  // Jak bardzo klub chce gracza: o ile jest lepszy od tego, kogo by zastąpił.
  const chec = id => naTorze().s + K.pop * 0.08 - miejsceW(id).s + (id === K.gosc ? 5 : 0) + (etap() === 'u24' ? 3 : 0);
  function okno(ev) {
    const szcz = LIGI_KOLEJNO.indexOf(mojaLiga()), sr = srednia(), slabo = jun() && (K.zauf < 42 || sr < 0.75) && szcz < 2 && !K.wyp, chce = K.chce; K.chce = false;
    if (!chce && !slabo && !(sr >= 1.7 && Math.random() < 0.55)) return;
    const l = Object.keys(K.kluby).filter(id => id !== K.klub).map(id => ({ id, r: szcz - LIGI_KOLEJNO.indexOf(K.kluby[id].lg), c: chec(id) + Liga.los(-3, 3) }))
      .filter(o => slabo ? o.r === -1 && o.c > -4 : o.c > -1 && (o.r === 0 || (o.r === 1 && sr >= 1.6) || (chce && o.r === -1))).sort((a, b) => b.r - a.r || b.c - a.c);
    if (!l.length) { if (chce) poczta('transferNie', {}, ev.d + 1); return; }
    const o = l[Liga.losC(0, Math.min(1, l.length - 1))], k = klubPo(o.id), w = warunki(K.kluby[o.id].lg, naTorze().s);
    poczta('transfer', { id: o.id, klub: k.n, lg: LIGI[K.kluby[o.id].lg], dl: k.dl, punkt: w.punkt, podpis: Math.round(w.podpis / 200) * 100, wyp: slabo }, ev.d + 1, ev.d + 6);
  }
  function przenies(id, umowa, wyp) {
    const stary = K.klub, lg0 = mojaLiga(); wyjmijGracza(); dolacz(id); if (wyp) K.wyp = stary; else K.wyp = null;
    K.umowa = umowa; K.przedl = null; K.kapitan = false; K.zauf = 55; zm({ kasa: umowa.podpis });
    const lg = mojaLiga(), L = K.liga[lg];
    if (lg !== lg0) K.kal = K.kal.slice(0, K.i).concat(K.kal.slice(K.i).filter(e => e.t !== 'liga').concat(Sezon.zdarzeniaLigi(K.rok, L.kol.length, lg).slice(L.r)).sort((a, b) => a.d - b.d));
    K.cele = cele(); if (!K.rywal || !wLidze(lg).some(k => K.kluby[k].z.some(z => z.id === K.rywal.id))) wybierzRywala();
    wiesc(`${wyp ? 'Wypożyczenie' : 'Transfer'}: ${mojKlub().n}, ${LIGI[lg]}.`);
  }
  function debiut() {
    dolacz(K.klub); K.debiut = true; K.umowa = K.umowaDeb || warunki(mojaLiga(), K.st.s); kamien('debiut'); K.cele = cele(); wybierzRywala();
  }
  function odpowiedz(id, i) {
    if (!Poczta.odpowiedz(A, id, i)) return false; rozstaw();
    if (K.etap === 'sezon') { if (!K.zawody) naprzod(); } zapisz(); return true;
  }
  const przeczytaj = id => { const w = K.poczta.find(q => q.id === id); if (w && !w.czyt) { w.czyt = true; zapisz(); } };

  /* ---------- koniec sezonu i zima ---------- */
  function koniecSezonu() {
    const kon = {}; for (const lg of LIGI_KOLEJNO) kon[lg] = Liga.kolejnoscKoncowa(lg, K.kolej[lg], K.po);
    const lg = mojaLiga(), miejsce = kon[lg].indexOf(K.klub) + 1, b = Liga.wygranyPary(K.po.ekstraliga[3][0]), ruch = [], sr = srednia(), r = K.rywal;
    K.dzis = Sezon.dzien(K.rok, 10, 25);
    ruch.push([kon.ekstraliga[7], '1liga'], [kon['1liga'][0], 'ekstraliga'], [kon['1liga'][7], '2liga'], [kon['2liga'][0], '1liga']);
    if (K.kluby[b.w].lg !== 'ekstraliga') ruch.push([b.w, 'ekstraliga'], [b.l, '1liga']);
    if (miejsce <= 3 && K.stat.b) { trofeum(LIGI[lg] + ' drużynowo', miejsce); zm({ pop: (4 - miejsce) * 2 * RANGA[lg] }); xp(80); }
    const cel = K.cele.map(c => ({ ...c, ok: c.t === 'srednia' ? sr >= c.prog - 0.004 : c.t === 'zwyc' ? K.stat.msc[0] >= c.prog : miejsce <= c.prog }));
    cel.forEach(c => { if (c.ok) { zm({ kasa: c.kasa, zauf: 5 }); xp(100); } });
    if (lg === 'ekstraliga' && sr >= 2 && K.stat.b >= 15) kamien('sr2');
    if (r && r.ja + r.on >= 3) { poczta('rywalKoniec', { n: r.n, ja: r.ja, on: r.on }); if (r.ja > r.on) { xp(150); zm({ pop: 2 }); } }
    // Grand Prix na następny rok: siódemka cyklu, czwórka z GP Challenge, mistrz Europy, reszta zaproszeni
    K.gpNast = [...new Set([...(K.gpTop || []), ...(K.gpAwans || []), ...(K.secMistrz ? [K.secMistrz] : [])])]; const mam = K.gpNast.includes('ja');
    if (mam && !(K.gpAwans || []).includes('ja')) poczta('gpAwans', { rok: K.rok + 1, skad: (K.gpTop || []).includes('ja') ? 'Kończysz cykl w pierwszej siódemce.' : 'Mistrzostwo Europy otwiera drzwi do cyklu.' });
    if (!mam && K.wiek + 1 >= 22 && lg === 'ekstraliga' && sr >= GP_SREDNIA && K.stat.b >= 15) poczta('gpZapr', { rok: K.rok + 1, sr, ile: K.cykle.gp.ile }, K.dzis, Sezon.dzien(K.rok, 11, 15));
    K.gpTop = K.gpAwans = K.secMistrz = null; K.gpDzika = null;
    K.pod = { miejsce, cel, mistrz: kon.ekstraliga[0], ruch: ruch.map(([id, na]) => ({ id, na, w: LIGI_KOLEJNO.indexOf(na) < LIGI_KOLEJNO.indexOf(K.kluby[id].lg) })), srednia: sr, trofea: K.trofeaSez.slice() };
    K.hist.push({ rok: K.rok, wiek: K.wiek, klub: K.klub, lg, sr, b: K.stat.b, miejsce, s: Math.round(K.st.s), tr: K.trofeaSez.length });
    ruch.forEach(([id, na]) => { K.kluby[id].lg = na; }); K.etap = 'podsumowanie';
  }
  const zimoweDecyzje = () => Poczta.pilne(K, Sezon.dzien(K.rok, 11, 30)).length > 0;
  function zimowanie() {
    const dawny = K.wyp || K.klub, lgOst = K.hist[K.hist.length - 1].lg; if (K.debiut) wyjmijGracza(); K.klub = dawny; K.wyp = null;
    const gdzie = () => Object.fromEntries([...zKlubow().map(z => [z.id, z.klub]), ...K.akad.map(z => [z.id, z.klub])]), przed = gdzie(); Liga.zima(K.kluby, K.akad, K.swiat);
    // kto jest w klubie od tej zimy: do zakładki Skład
    const po = gdzie(); [...Object.values(K.kluby).flatMap(k => k.z), ...K.akad].forEach(z => { if (przed[z.id] === po[z.id]) delete z.nowy; else z.nowy = przed[z.id] ? 'transfer' : z.w <= 21 && !(z.p >= 8) ? 'junior' : 'transfer'; });
    K.dzis = Sezon.dzien(K.rok, 11, 16); K.rokOkna = K.rok; K.rok++; K.sezon++; K.wiek++;
    const spadek = Rozwoj.ma(K, 'cialo', 4) ? 36 : 33; if (K.wiek >= spadek) for (const k of ['s', 'st']) K.st[k] = clamp(K.st[k] - (K.wiek - spadek + 1) * 0.8, 10, 99);
    // przez zimę sprzęt się starzeje: to, co było najlepsze, za rok jest już tylko dobre
    const u = Rozwoj.ma(K, 'team', 4) ? 0 : 1; K.sprz = { silnik: Math.max(1, K.sprz.silnik - u), rama: Math.max(1, K.sprz.rama - u), stan: 100 };
    K.kond = 100; K.kontuzja = 0; K.etap = 'oferty'; K.debiut = true;
    if (K.przedl) K.oferty = [{ id: dawny, lg: K.kluby[dawny].lg, swoj: true, chec: 9, gotowa: true, ...K.przedl }];
    else {
      // Oferty: klub pyta o zawodnika, gdy ten jest lepszy (albo zaraz będzie) od kogoś, kogo by zastąpił.
      const s = naTorze().s, lista = [], bylo = K.hist[K.hist.length - 1], szczebel = LIGI_KOLEJNO.indexOf(lgOst);
      for (const id in K.kluby) {
        // o skok do wyższej ligi trzeba się upomnieć wynikami, a o dwie ligi naraz nikt nie zapyta
        const wyzej = szczebel - LIGI_KOLEJNO.indexOf(K.kluby[id].lg);
        if (id !== dawny && (wyzej > 1 || (wyzej === 1 && bylo.sr < 1.45))) continue;
        const c = chec(id) + (id === dawny ? (K.zauf - 45) * 0.3 : Liga.los(-3, 3));
        if (c > (jun() ? -3 : -2)) lista.push({ id, lg: K.kluby[id].lg, chec: c, swoj: id === dawny });
      }
      const wyb = lista.filter(o => o.swoj); for (const lg of LIGI_KOLEJNO) wyb.push(...lista.filter(o => o.lg === lg && !o.swoj).sort(() => Math.random() - 0.5).slice(0, 2));
      if (!wyb.length) { const id = wLidze('2liga').sort((a, b) => suma(K.kluby[a].z.map(z => z.s)) - suma(K.kluby[b].z.map(z => z.s)))[0]; wyb.push({ id, lg: '2liga', chec: 0, swoj: id === dawny }); }
      K.oferty = wyb.slice(0, 6).map(o => ({ ...o, ...warunki(o.lg, s) }));
    }
    K.dawny = dawny; poczta('zima', { rok: K.rokOkna, sr: K.hist[K.hist.length - 1].sr, ofert: K.przedl ? 0 : K.oferty.length }); K.przedl = null; zapisz(); pokaz('tydzien');
  }
  // Jedna próba negocjacji na klub: wyższa stawka za punkt albo za podpis.
  function negocjuj(i, co) {
    const o = K.oferty[i]; if (!o || o.neg || o.gotowa) return; o.neg = true;
    if (Math.random() < clamp(0.35 + o.chec * 0.035 + K.pop * 0.002, 0.12, 0.85)) { if (co === 'punkt') o.punkt = Math.round(o.punkt * 1.12 / 10) * 10; else o.podpis = Math.round(o.podpis * 1.45 / 100) * 100; o.odp = 'Klub się zgadza.'; }
    else if (!o.swoj && Math.random() < 0.35 && K.oferty.filter(q => !q.nie).length > 1) { o.nie = true; o.odp = 'Klub wycofuje ofertę.'; } else o.odp = 'Klub nie zmienia zdania.';
    zapisz(); pokaz();
  }
  function podpisz(i) {
    const o = K.oferty[i]; if (!o || o.nie || zimoweDecyzje()) return;
    K.umowa = { punkt: o.punkt, podpis: o.podpis }; zm({ kasa: o.podpis }); K.zauf = o.swoj ? clamp(K.zauf, 35, 75) : 50; K.zostaje = o.id === K.dawny;
    dolacz(o.id); nowySezon(); naprzod(); pokaz('tydzien');
  }
  function zakoncz() { K.etap = 'koniec'; zapisz(); pokaz(); }

  /* ---------- decyzje w tygodniu ---------- */
  function wykonaj(k) {
    const a = TYDZIEN[k]; let t = a.n + ': ';
    if (a.st) t += `${NAZWY[a.st].toLowerCase()} +${d1(rozwin(a.st, a.ile * (1 + 0.2 * K.team.tren)))}.`;
    else if (k === 'odp') t += 'kondycja wraca.'; else if (k === 'war') t += 'sprzęt w lepszym stanie.';
    else { const z = 200 + zSponsorow() * 0.25; zm({ kasa: z }); t += `popularność rośnie, zarobek ${zl(z)}.`; }
    zm({ kond: a.kond, stan: a.sprzet, pop: a.pop }); K.akcja = k; return t;
  }
  function akcja(k) {
    const a = TYDZIEN[k]; if (K.akcja || !a || K.etap !== 'sezon' || (a.st && (K.kond < 25 || K.kontuzja > 0))) return;
    wiesc(wykonaj(k)); zapisz(); pokaz();
  }
  const cenaSerwisu = () => Math.round((100 - K.sprz.stan) * 6 * (K.sprz.silnik + K.sprz.rama) ** 2 / 50) * 50;
  const cena = co => co === 'serwis' ? cenaSerwisu() : Math.round((CENY[co][K.sprz[co]] || 0) * (Rozwoj.ma(K, 'team', 4) ? 0.75 : 1));
  function kup(co) {
    const c = cena(co); if (!c || K.kasa < c) return;
    zm({ kasa: -c }); if (co === 'serwis') K.sprz.stan = 100; else K.sprz[co]++;
    zapisz(); pokaz();
  }
  function zatrudnij(k, p) { if (!TEAM[k] || p < 0 || p > 3) return; K.team[k] = p; zapisz(); pokaz(); }
  function kupStopien(id) { if (Rozwoj.kup(K, id)) { zapisz(); pokaz(); } }
  function ustaw(k, v) { K[k] = v; zapisz(); pokaz(); }

  /* ---------- wejście i wyjście ---------- */
  function pokaz(karta) { G.faza = 'menu'; ekrany.pokaz(karta); }
  function wyjdz() {
    if (K) zapisz(); if (menu) { G.poziom = menu.poziom; G.okrazen = menu.okrazen; menu = null; }
    doMenuZMeczu(); odswiezPrzycisk();
  }
  function otworz() {
    K = wczytaj();
    if (!K) ekrany.nowa(); else if (K.wer === 1) { przenies1(K); pokaz('tydzien'); } else if (K.zawody) wznowZawody(); else pokaz('tydzien');
  }
  function odswiezPrzycisk() { const d = wczytaj(); el('karieraBtn').textContent = d && d.etap !== 'koniec' ? 'Kontynuuj karierę' : 'Kariera'; }
  function skasuj() { K = null; }

  // Wspólny zestaw czynności dla ekranów, poczty i testów.
  const A = {
    get K() { return K; }, dzis: () => K.dzis, zm, xp, kamien, efekt, rozwin, debiut, przenies, gosc, zaloz, zacznij, dalejBezJazdy, odpusc, symulujDo, akcja, zimowanie, podpisz, negocjuj, zakoncz, kup, zatrudnij, kupStopien, ustaw, odpowiedz, przeczytaj, wyjdz, skasuj,
    pokazZawody, doMojegoBiegu, koniecZawodow, wznowZawody, szybki, mojNastepny, mozeJeszcze, bilans, wyd, mojMecz, meczKlubu, mojaPara, ligowe, jade, prawo, mojeZawody, nazwaWyd, pilna, zimoweDecyzje, naTorze, cena, cenaSerwisu, srednia, klubK, mojKlub, mojaLiga, wLidze, zKlubow, nazwisko, tabGrupy, tabCyklu, pensje, zSponsorow, etap, pokaz: k => pokaz(k), zl, d1, d2, lm,
    TYPY, NAZWY, TYDZIEN, PLANY, CENY, TEAM, SPONSORZY, NOMINACJA, GP_SREDNIA, DO_DEBIUTU, PROG
  };
  ekrany = KarieraEkrany(A);
  el('karieraBtn').addEventListener('click', otworz); el('rezygnujBtn').addEventListener('click', rezygnuj); odswiezPrzycisk();
  return {
    aktywna: () => !!(G.mecz && G.mecz.kariera), akcjeProgramu: m => ekrany.akcjeProgramu(m), koniecBiegu, wykluczony, esc, wyjdz,
    dalej: pokazZawody, poMeczu: koniecZawodow, get stan() { return K; }, set stan(k) { K = k; }, api: A
  };
})();
