/* =====================================================================
   SEZON — jakie są zawody, kiedy się odbywają i kto w nich jedzie
   Układ roku jak w prawdziwym żużlu: liga w niedziele, młodzież we wtorki,
   kaski w czwartki, cykle międzynarodowe w piątki i soboty. Od marca do
   października, a w listopadzie okno transferowe.

   Daty to numery dni od 1 stycznia 1970, żeby dało się je porównywać i zapisać.
   ===================================================================== */

const Sezon = (() => {
  const DOBA = 86400000, los = Liga.los;
  const dzien = (r, m, d) => Math.round(Date.UTC(r, m - 1, d) / DOBA), data = d => new Date(d * DOBA);
  const dzTyg = d => (d + 3) % 7, tydzien = d => Math.floor((d + 3) / 7);              // 0 to poniedziałek
  const MIES = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
  const MIESIACE = ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'];
  const DNI = ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'niedz.'];
  const opis = (d, zDniem) => `${zDniem ? DNI[dzTyg(d)] + ' ' : ''}${data(d).getUTCDate()} ${MIES[data(d).getUTCMonth()]}`;

  /* ---------- spis zawodów ---------- */
  // kat: liga, jun (młodzież), kraj, swiat, kadra. fin: baraże i finał. druz: czwórmecz.
  // kasa, pop, xp: nagrody za 1., 2. i 3. miejsce. aw: ilu awansuje i dokąd.
  const ZAWODY = {
    lic: { n: 'Egzamin na licencję', sk: 'LIC', kat: 'jun', o: 'Jeden bieg z innymi kandydatami. Miejsce nie gra roli, trzeba dojechać do mety bez upadku i wykluczenia.' },
    dmpj: { n: 'Liga juniorów', sk: 'LJ', kat: 'jun', druz: true, kasa: [1500, 1000, 600], pop: [1, 0.6, 0.3], xp: [60, 40, 20], o: 'Czwórmecz: cztery kluby po czterech juniorów, każdy jedzie pięć biegów. Zwycięzca grupy wchodzi do finału.' },
    sk: { n: 'Srebrny Kask', sk: 'SK', kat: 'jun', medal: true, kasa: [6000, 4000, 2500], pop: [5, 3, 2], xp: [220, 140, 90], aw: [5, 'sgp2q'], o: 'Turniej do 21 lat. Pierwsza piątka jedzie w eliminacjach mistrzostw świata juniorów.' },
    bk: { n: 'Brązowy Kask', sk: 'BK', kat: 'jun', medal: true, kasa: [4000, 2500, 1500], pop: [4, 2.5, 1.5], xp: [180, 110, 70], aw: [4, 'imeu19'], o: 'Turniej do 19 lat, zawodników zgłaszają kluby. Pierwsza czwórka jedzie w mistrzostwach Europy do 19 lat.' },
    imeu19: { n: 'Mistrzostwa Europy do 19 lat', sk: 'ME19', kat: 'swiat', medal: true, kasa: [12000, 7000, 4000], pop: [7, 4, 2.5], xp: [260, 170, 110], o: 'Czterech najlepszych z Brązowego Kasku i juniorzy z całej Europy.' },
    mimpP: { n: 'Półfinał mistrzostw Polski juniorów', sk: 'MPJ½', kat: 'jun', aw: [8, 'mimp'], o: 'Do finału wchodzi pierwsza ósemka.' },
    mimp: { n: 'Mistrzostwa Polski juniorów', sk: 'MPJ', kat: 'jun', medal: true, kasa: [12000, 7000, 4000], pop: [7, 4, 2.5], xp: [260, 170, 110], o: 'Finał do 21 lat. Liczą się punkty z pięciu biegów.' },
    sgp2q: { n: 'Eliminacje mistrzostw świata juniorów', sk: 'SGP2e', kat: 'swiat', aw: [5, 'sgp2'], o: 'Pierwsza piątka jedzie w cyklu SGP2.' },
    sgp2: { n: 'Mistrzostwa świata juniorów', sk: 'SGP2', kat: 'swiat', cykl: 'sgp2', fin: true, kasa: [50000, 28000, 16000], pop: [14, 9, 6], xp: [500, 320, 220], o: 'Cykl SGP2 do 21 lat.' },
    dmej: { n: 'Drużynowe mistrzostwa Europy juniorów', sk: 'DMEJ', kat: 'kadra', druz: true, medal: true, kasa: [10000, 6000, 3500], pop: [6, 4, 2.5], xp: [220, 140, 90], o: 'Cztery reprezentacje do 21 lat. Jedzie się z orłem na kevlarze, po powołaniu.' },
    u24: { n: 'Liga U24', sk: 'U24', kat: 'jun', druz: true, kasa: [4000, 2500, 1500], pop: [1.2, 0.8, 0.4], xp: [70, 45, 25], o: 'Czwórmecz drużyn do 24 lat klubów Ekstraligi. Dodatkowe biegi przeciw rówieśnikom.' },
    dmeu24: { n: 'Drużynowe mistrzostwa Europy U24', sk: 'DME24', kat: 'kadra', druz: true, medal: true, kasa: [15000, 9000, 5000], pop: [7, 4.5, 3], xp: [260, 170, 110], o: 'Cztery reprezentacje do 24 lat. Jedzie się po powołaniu.' },
    zk: { n: 'Złoty Kask', sk: 'ZK', kat: 'kraj', medal: true, kasa: [40000, 25000, 15000], pop: [9, 6, 4], xp: [300, 190, 120], o: 'Najlepsi seniorzy w kraju. Pierwsza szóstka ma eliminacje mistrzostw Europy, pierwsza piątka spoza cyklu eliminacje Grand Prix.' },
    impP: { n: 'Eliminacje mistrzostw Polski', sk: 'IMPe', kat: 'kraj', aw: [6, 'imp'], o: 'Sześciu najlepszych jedzie w finałach mistrzostw Polski.' },
    imp: { n: 'Mistrzostwa Polski', sk: 'IMP', kat: 'kraj', cykl: 'imp', fin: true, kasa: [80000, 45000, 25000], pop: [14, 9, 6], xp: [450, 280, 190], o: 'Punkty ze wszystkich turniejów finałowych się sumują.' },
    secc: { n: 'Eliminacje mistrzostw Europy', sk: 'SECe', kat: 'swiat', aw: [6, 'sec'], o: 'Pierwsza szóstka jedzie w cyklu SEC.' },
    sec: { n: 'Mistrzostwa Europy', sk: 'SEC', kat: 'swiat', cykl: 'sec', fin: true, kasa: [150000, 80000, 45000], pop: [16, 10, 7], xp: [500, 320, 220], o: 'Cykl SEC. Kto wygra, dostaje miejsce w Grand Prix na następny rok.' },
    gpq: { n: 'Eliminacje Grand Prix', sk: 'GPe', kat: 'swiat', aw: [5, 'gpc'], o: 'Pierwsza piątka jedzie w GP Challenge.' },
    gpc: { n: 'Grand Prix Challenge', sk: 'GPC', kat: 'swiat', aw: [4, 'gp'], o: 'Ostatni krok: czterech najlepszych ma miejsce w cyklu Grand Prix na następny rok.' },
    gp: { n: 'Grand Prix', sk: 'GP', kat: 'swiat', cykl: 'gp', fin: true, kasa: [600000, 300000, 150000], pop: [30, 18, 12], xp: [900, 550, 380], o: 'Cykl o mistrzostwo świata: piętnastu stałych uczestników i dzika karta.' },
    dps: { n: 'Drużynowy Puchar Świata', sk: 'DPŚ', kat: 'kadra', druz: true, medal: true, kasa: [40000, 25000, 14000], pop: [10, 6, 4], xp: [350, 220, 150], o: 'Finał czterech reprezentacji. Jedzie się po powołaniu.' }
  };
  const KATEGORIE = { liga: 'Liga', jun: 'Młodzież', kraj: 'Krajowe', swiat: 'Międzynarodowe', kadra: 'Reprezentacja' };

  /* ---------- kalendarz ---------- */
  // [dzień tygodnia, tygodnie w pełnym sezonie, tygodnie w krótkim]. Tydzień 0 to pierwsza kolejka ligi.
  const JUN = 1, U = 2, SEN = 4, WSZ = 7;
  const TERMINY = [
    ['sk', 3, [1], [1], JUN], ['dmpj', 1, [2, 6, 10, 14, 18], [2, 8, 13, 18], JUN], ['bk', 3, [4], [4], JUN], ['imeu19', 2, [7], [7], JUN],
    ['mimpP', 3, [8], [7], JUN], ['sgp2q', 4, [9], [9], JUN], ['mimp', 3, [12], [11], JUN], ['sgp2', 4, [13, 16, 20], [14, 20], JUN], ['dmej', 2, [15], [16], JUN],
    ['u24', 1, [3, 7, 11, 15, 19], [3, 8, 14, 19], U], ['dmeu24', 2, [13], [13], U],
    ['zk', 0, [1], [1], U | SEN], ['impP', 2, [2], [2], U | SEN], ['imp', 5, [4, 12, 18], [4, 14], U | SEN],
    ['secc', 5, [6], [6], U | SEN], ['gpq', 5, [8], [8], U | SEN], ['gpc', 5, [16], [16], U | SEN], ['sec', 5, [10, 14, 19, 22], [11, 19], U | SEN],
    ['gp', 5, [3, 5, 7, 9, 11, 13, 15, 17, 20, 23], [5, 9, 13, 20], WSZ], ['dps', 5, [21], [21], U | SEN]
  ];
  const T_LIGI = 19, T_PO = { 1: [21, 22], 2: [24, 25], 3: [26, 27] };
  // poniedziałek tygodnia, w którym rusza liga
  function poczatek(rok) { const d = dzien(rok, 4, 8); return d + (6 - dzTyg(d)) - 6; }
  const dzienLigi = (rok, k, R) => poczatek(rok) + 7 * Math.round(k * T_LIGI / Math.max(1, R - 1)) + 6;
  // Okna w trakcie sezonu otwierają się po 3., 6. i 10. kolejce (w krótkim po 2. i 4.).
  const okna = (R, krotki) => (krotki ? [2, 4] : [3, 6, 10]).filter(k => k < R);
  function zdarzeniaLigi(rok, R, lg) { return Array.from({ length: R }, (_, k) => ({ t: 'liga', k, d: dzienLigi(rok, k, R), id: lg + k })); }
  function kalendarz({ rok, wiek, krotki, R, lg, bezLicencji }) {
    const p = poczatek(rok), maska = [JUN, U, SEN][Rozwoj.nrEtapu(wiek)], kal = zdarzeniaLigi(rok, R, lg);
    if (bezLicencji) kal.push({ t: 'lic', d: p - 10, id: 'lic1' });
    for (const [t, dt, pelny, krotkie, m] of TERMINY) if (m & maska) (krotki ? krotkie : pelny).forEach((w, i, a) => { if (t !== 'bk' && t !== 'imeu19' || wiek <= 19) kal.push({ t, r: i + 1, ile: a.length, d: p + 7 * w + dt, id: t + (i + 1) }); });
    for (const e in T_PO) T_PO[e].forEach((w, i) => kal.push({ t: 'po', e: +e, n: i + 1, d: p + 7 * w + 6, id: `po${e}${i + 1}` }));
    return kal.sort((a, b) => a.d - b.d);
  }
  const ileRund = (t, krotki) => { const x = TERMINY.find(q => q[0] === t); return x[krotki ? 3 : 2].length; };

  /* ---------- obsada zawodów ---------- */
  // Reguły, kto jedzie, są jawne i te same dla wszystkich. Gracz (ja) dochodzi, gdy ma prawo startu.
  const PL = z => z.kr === 'PL', tas = t => t.slice().sort(() => Math.random() - 0.5), moc = szum => { const m = new Map(), w = z => { if (!m.has(z)) m.set(z, z.s + los(-szum, szum)); return m.get(z); }; return (a, b) => w(b) - w(a); };
  function dobierz(lista, pula, ile) { for (const z of pula) { if (lista.length >= ile) break; if (!lista.includes(z)) lista.push(z); } return lista; }
  // Zwraca 16 zawodników. s: { w: wszyscy bez gracza, ja: gracz albo null, kw: awanse, cykl }
  function stawka(t, s) {
    const { ja, kw } = s, w = s.w, zId = ids => (ids || []).map(id => id === 'ja' ? ja : w.find(z => z.id === id)).filter(Boolean), start = ja ? [ja] : [], naj = (f, szum = 0) => w.filter(f).sort(moc(szum));
    const gp = z => (s.cykle.gp.stali || []).includes(z.id);
    switch (t) {
      case 'lic': {                                                             // trójka kandydatów, każdy z innym nazwiskiem
        const t = [ja], nazw = z => z.n.split(' ').pop();
        while (t.length < 4) { const z = { ...Liga.mlody('2liga', 16), klub: s.klub }; if (!t.some(q => nazw(q) === nazw(z))) t.push(z); }
        return t;
      }
      case 'bk': return dobierz(start, naj(z => PL(z) && z.w <= 19, 14), 16);
      case 'sk': return dobierz(start, naj(z => PL(z) && z.w <= 21, 8), 16);
      case 'imeu19': return dobierz(zId(kw.imeu19), [...naj(z => !PL(z) && z.w <= 19), ...naj(z => z.w <= 19)], 16);
      case 'mimpP': return dobierz(start, tas(naj(z => PL(z) && z.w <= 21).slice(0, 31)), 16);
      case 'mimp': return dobierz(zId(kw.mimp), naj(z => PL(z) && z.w <= 21 && !(kw.byliMimp || []).includes(z.id)), 16);
      case 'sgp2q': return dobierz(zId(kw.sgp2q), naj(z => !PL(z) && z.w <= 21).slice(7), 16);
      case 'zk': return dobierz(start, naj(PL, 5), 16);
      case 'impP': return dobierz(start, tas(naj(PL).slice(10, 40)), 16);
      case 'secc': return dobierz(zId(kw.secc), naj(z => !(kw.secStali || []).includes(z.id), 6), 16);
      case 'gpq': return dobierz(zId(kw.gpq), naj(z => !gp(z), 6), 16);
      case 'gpc': return dobierz(zId(kw.gpc), naj(z => !gp(z), 5), 16);
    }
    // cykle: stała stawka ustalona przed pierwszą rundą, wolne miejsca zajmują najlepsi z reszty
    const st = zId(s.cykle[t].stali), lat = t === 'sgp2' ? z => z.w <= 21 : t === 'imp' ? PL : () => true;
    if (ja && !st.includes(ja)) { if (st.length > 15) st.pop(); st.unshift(ja); }      // dzika karta albo rozstawienie
    return dobierz(st, naj(z => lat(z), t === 'gp' ? 6 : 0), 16);
  }
  // Stała stawka cyklu.
  function stali(t, s) {
    const { w, kw } = s, naj = f => w.filter(f).sort((a, b) => b.s - a.s).map(z => z.id), l = [];
    // kto zimą skończył karierę, ten zwalnia miejsce
    const sa = new Set(w.map(z => z.id)).add('ja'), dod = (ids, ile) => { for (const id of ids || []) { if (l.length >= ile) break; if (sa.has(id) && !l.includes(id)) l.push(id); } };
    if (t === 'sgp2') { dod(kw.sgp2, 5); dod(naj(z => !PL(z) && z.w <= 21), 13); dod(naj(z => PL(z) && z.w <= 21), 16); }
    if (t === 'imp') { dod(kw.imp, 16); dod(naj(PL), 16); }
    if (t === 'sec') { dod(kw.secStali, 5); dod(kw.sec, 11); dod(naj(z => !(s.cykle.gp.stali || []).includes(z.id)), 16); }
    if (t === 'gp') { dod(kw.gpStali, 15); dod(naj(() => true), 15); }
    return l;
  }
  /* ---------- drużyny czwórmeczów ---------- */
  const nar = (kr, w, lat, ja) => {
    const z = w.filter(x => x.kr === kr && x.w <= lat).sort((a, b) => b.s - a.s).slice(0, ja ? 3 : 4); if (ja) z.push(ja);
    while (z.length < 4) z.push(Liga.mlodyZag(kr, Liga.losC(18, Math.min(21, lat)))); return z;
  };
  function reprezentacje(t, w, ja) {
    const lat = { dmej: 21, dmeu24: 24, dps: 99 }[t], K = Liga.KRAJE, kr = Object.keys(K).filter(k => k !== 'PL');
    const sila = kr.map(k => [k, nar(k, w, lat)]).sort((a, b) => b[1].reduce((x, z) => x + z.s, 0) - a[1].reduce((x, z) => x + z.s, 0)).slice(0, 5).sort(() => Math.random() - 0.5).slice(0, 3);
    return [['PL', nar('PL', w, lat, ja)], ...sila].map(([k, zaw]) => ({ id: k, n: K[k].n, sk: k, b1: K[k].b1, b2: K[k].b2, zaw }));
  }
  function druzynaKlubu(id, w, lat, ja) {
    const k = klubPo(id), z = w.filter(x => x.klub === id && x.w <= lat).sort((a, b) => b.s - a.s).slice(0, ja ? 3 : 4); if (ja) z.push(ja);
    while (z.length < 4) z.push({ ...Liga.mlody(lat > 21 ? '1liga' : '2liga', Liga.losC(17, 20)), klub: id });
    return { id, n: k.n, sk: k.sk, b1: k.b1, b2: k.b2, zaw: z };
  }

  return { dzien, data, dzTyg, tydzien, opis, DNI, MIESIACE, ZAWODY, KATEGORIE, kalendarz, zdarzeniaLigi, dzienLigi, okna, poczatek, ileRund, stawka, stali, reprezentacje, druzynaKlubu };
})();
