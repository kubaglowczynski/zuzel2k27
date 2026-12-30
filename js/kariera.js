/* =====================================================================
   KARIERA — jeden zawodnik od juniora do mistrzostwa świata
   Stan kariery, rozwój, pieniądze, sprzęt, kontrakty i ekrany. Obliczenia
   ligi i turniejów są w js/liga.js, a jazda to ten sam tor co w meczu.

   Zapis (localStorage) po każdym biegu i każdej decyzji, więc odświeżenie
   strony w środku meczu niczego nie kasuje.
   ===================================================================== */

const Kariera = (() => {
  const KLUCZ = 'zuzel3d.kariera', suma = Liga.suma;
  let K = null, karta = 'tydzien', menu = null, nowy = null;

  /* ---------- zasady rozwoju: wszystkie liczby w jednym miejscu ---------- */
  const TYPY = {
    startowiec: { n: 'Startowiec', o: 'mocny spod taśmy', st: 50, sl: 33, ct: 32, ag: 58, sj: 35 },
    slizgacz: { n: 'Technik', o: 'pewny w ślizgu', st: 33, sl: 50, ct: 34, ag: 52, sj: 55 },
    taktyk: { n: 'Taktyk', o: 'widzi, gdzie trzyma tor', st: 34, sl: 34, ct: 50, ag: 48, sj: 72 },
    walczak: { n: 'Walczak', o: 'równy, nie odpuszcza', st: 40, sl: 40, ct: 38, ag: 86, sj: 60 }
  };
  const NAZWY = { s: 'Siła', st: 'Start', sl: 'Ślizg', ct: 'Czytanie toru' };
  const TYDZIEN = {
    s: { n: 'Szybkość w łuku', o: 'siła', st: 's', ile: 0.75, kond: -9 },
    st: { n: 'Trening startów', o: 'start', st: 'st', ile: 1.1, kond: -9 },
    sl: { n: 'Technika ślizgu', o: 'ślizg', st: 'sl', ile: 1.1, kond: -9 },
    ct: { n: 'Obchód toru', o: 'czytanie toru', st: 'ct', ile: 1.1, kond: -7 },
    odp: { n: 'Odpoczynek', o: 'kondycja +28', kond: 28 },
    war: { n: 'Praca w warsztacie', o: 'stan sprzętu +30', sprzet: 30, kond: -2 },
    kib: { n: 'Spotkanie z kibicami', o: 'popularność i drobny zarobek', pop: 2, kond: -3 }
  };
  const CENY = { silnik: [0, 12000, 50000, 180000, 600000], rama: [0, 8000, 35000, 130000, 450000] };
  const SPONSORZY = [[10, 400, 'Szatnia nr 4'], [25, 1500, 'Trans-Glina'], [45, 5000, 'Cegielnia Łuk'], [65, 15000, 'Olej Krzemień'], [85, 40000, 'Metanol 500']];
  const STAWKA = { ekstraliga: 3500, '1liga': 1400, '2liga': 500 }, RANGA = { ekstraliga: 1.4, '1liga': 1, '2liga': 0.7 };
  const KONTUZJE = ['stłuczony bark', 'skręcony nadgarstek', 'uraz kolana', 'potłuczone żebra', 'złamany obojczyk'];

  const trudniej = x => Math.max(0.05, 1 - (x / 100) ** 1.5);              // im lepszy zawodnik, tym wolniej rośnie
  const wiekRozw = () => K.wiek <= 21 ? 1.2 : K.wiek <= 25 ? 1 : K.wiek <= 30 ? 0.7 : K.wiek <= 34 ? 0.4 : 0.2;
  const tempo = () => K.krotki ? 1.8 : 1;                                   // krótki sezon daje podobny rozwój co pełny
  function rozwin(k, ile) {
    const d = ile * trudniej(K.st[k]) * wiekRozw() * tempo();
    K.st[k] = clamp(K.st[k] + d, 10, 99); return d;
  }
  // Co naprawdę jedzie na torze: umiejętności, sprzęt, zmęczenie i zużycie.
  function naTorze() {
    const { silnik, rama, stan } = K.sprz, minus = Math.max(0, 60 - K.kond) * 0.15 + Math.max(0, 60 - stan) * 0.15, r = x => Math.round(clamp(x, 10, 104));
    return { s: r(K.st.s + (silnik - 1) + (rama - 1) - minus), st: r(K.st.st + (silnik - 1) * 2.5 - minus), sl: r(K.st.sl + (rama - 1) * 2.5 - minus), ct: r(K.st.ct) };
  }
  // Ile punktów na bieg wypada oczekiwać przy tej różnicy siły.
  const oczekiwane = (s, rywale) => clamp(1.5 + (s - rywale) / 24, 0.4, 2.25);

  /* ---------- drobiazgi ---------- */
  const klubK = id => ({ ...klubPo(id), lg: K.kluby[id].lg, z: K.kluby[id].z });
  const mojKlub = () => klubK(K.klub), mojaLiga = () => K.kluby[K.klub].lg;
  const wLidze = lg => Object.keys(K.kluby).filter(id => K.kluby[id].lg === lg);
  const wszyscy = () => Object.keys(K.kluby).flatMap(id => K.kluby[id].z.map(z => ({ ...z, klub: id })));
  const zl = x => Math.round(x).toLocaleString('pl-PL') + ' zł';
  const bezp = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const d2 = x => x.toFixed(2).replace('.', ',');
  const lm = (n, a, b, c) => n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
  const srednia = () => K.stat.b ? (K.stat.p + K.stat.bon) / K.stat.b : 0;
  const wiesc = t => { K.wiesci.unshift(t); K.wiesci.length = Math.min(K.wiesci.length, 9); };
  const sponsorzy = () => SPONSORZY.filter(s => K.pop >= s[0]);
  const zSponsorow = () => sponsorzy().reduce((a, s) => a + s[1], 0);

  /* ---------- zapis ---------- */
  function zapisz() { try { localStorage.setItem(KLUCZ, JSON.stringify(K)); return true; } catch (e) { return false; } }
  function wczytaj() {
    try { const d = JSON.parse(localStorage.getItem(KLUCZ)); return d && d.wer === 1 && d.kluby && d.kluby[d.klub] ? d : null; } catch (e) { return null; }
  }
  // Mecz trzyma wskaźniki na kluby i nawierzchnię; do zapisu idą same identyfikatory.
  function zapiszZawody(m) {
    const id = z => z && z.id ? z.id : z;
    const o = { ...m, tor: null, torBiegu: null, program: m.program.map(b => ({ ...b, wynik: b.wynik && b.wynik.map(w => ({ ...w, zaw: id(w.zaw) })) })) };
    if (m.turniej) o.zaw = m.zaw.map(id);
    else { o.gosp = m.gosp.id; o.gosc = m.gosc.id; o.tasma = {}; for (const n in m.tasma) o.tasma[n] = m.tasma[n].map(t => ({ ...t, zaw: id(t.zaw) })); }
    K.zawody = o; zapisz();
  }
  function wznowZawody() {
    const m = K.zawody, po = {}; wszyscy().forEach(z => { po[z.id] = z; });
    if (m.turniej) m.zaw = m.zaw.map(i => po[i]);
    else {
      m.gosp = klubK(m.gosp); m.gosc = klubK(m.gosc);
      const z = i => [...m.gosp.z, ...m.gosc.z].find(q => q.id === i);
      m.program.forEach(b => b.wynik && b.wynik.forEach(w => { w.zaw = z(w.zaw); })); for (const n in m.tasma) m.tasma[n].forEach(t => { t.zaw = z(t.zaw); });
    }
    naZawody(m);
    const ile = biegiOdRownania(m.bieg);                                      // tor odtwarzamy z liczby biegów od równania
    if (ile && !m.skonczony) { const t = torMeczu(m, m.bieg); t.preWear(0.55 * ile); m.tor.stan = t; }
    pokazZawody();
  }

  /* ---------- sezon ---------- */
  function gracz(p, r) {
    return { id: 'ja', gracz: true, n: K.imie, p, r, kr: 'PL', ...naTorze(), ag: K.ag, sj: K.sj, w: K.wiek };
  }
  // Gracz przed zawodami dostaje do składu świeże liczby: po treningu, z nowym silnikiem, zmęczony.
  function odswiezGracza() { const z = K.kluby[K.klub].z, i = z.findIndex(q => q.gracz); if (i >= 0) z[i] = gracz(z[i].p, z[i].r); }
  function dolacz(id) {
    for (const k in K.kluby) if (K.kluby[k].z.some(z => z.gracz)) throw Error('gracz jest już w składzie');
    const z = K.kluby[id].z, jun = K.wiek <= 21, miejsca = z.filter(q => jun ? q.r === 'j' : q.p <= 5).sort((a, b) => a.s - b.s), za = miejsca[0], p = za.p;
    K.kluby[id].z = z.filter(q => q.p !== 8 && q !== za).concat({ ...za, p: 8, r: 'r' }, gracz(p, jun ? 'j' : 's')).sort((a, b) => a.p - b.p);
    K.klub = id;
  }
  function wyjmijGracza() {
    const k = K.kluby[K.klub], ja = k.z.find(z => z.gracz), rez = k.z.find(z => z.p === 8); if (!ja) return;
    k.z = k.z.filter(z => z !== ja && z !== rez).concat({ ...rez, p: ja.p, r: ja.r }, { ...Liga.mlody('2liga', 19), p: 8, r: 'r' }).sort((a, b) => a.p - b.p);
  }
  function cele() {
    const lg = mojaLiga(), ids = wLidze(lg), sr = id => suma(K.kluby[id].z.filter(z => z.p < 8).map(z => z.s));
    const miejsce = ids.slice().sort((a, b) => sr(b) - sr(a)).indexOf(K.klub) + 1, ja = naTorze().s, junior = K.wiek <= 21;
    const rywale = suma(ids.flatMap(id => K.kluby[id].z.filter(z => (junior ? true : z.p <= 5) && z.p < 8 && !z.gracz).map(z => z.s))) / ids.reduce((a, id) => a + K.kluby[id].z.filter(z => (junior ? true : z.p <= 5) && z.p < 8 && !z.gracz).length, 0);
    const prog = Math.max(0.5, Math.round((oczekiwane(ja, rywale - (junior ? 6 : 0)) + 0.1) * 20) / 20), biegi = (K.liga[lg].kol.length - (ids.length % 2 ? 2 : 0) / (K.krotki ? 2 : 1)) * (junior ? 3 : 4);
    const n = STAWKA[lg];
    return [
      { t: 'srednia', prog, op: `Średnia biegowa co najmniej ${d2(prog)}`, kasa: Math.round(n * 12) },
      { t: 'zwyc', prog: Math.max(2, Math.round(biegi * clamp((prog - 0.45) / 4.2, 0.05, 0.5))), kasa: Math.round(n * 8) },
      miejsce <= 2 ? { t: 'druz', prog: 2, op: 'Drużyna w finale ligi', kasa: Math.round(n * 20) }
        : miejsce <= 4 ? { t: 'druz', prog: 4, op: 'Drużyna w pierwszej czwórce', kasa: Math.round(n * 14) }
          : { t: 'druz', prog: ids.length - 1, op: 'Drużyna nie kończy na ostatnim miejscu', kasa: Math.round(n * 10) }
    ].map(c => c.t === 'zwyc' ? { ...c, op: `${c.prog} ${lm(c.prog, 'wygrany bieg', 'wygrane biegi', 'wygranych biegów')} w lidze` } : c);
  }
  function nowySezon() {
    K.stat = { m: 0, b: 0, p: 0, bon: 0, msc: [0, 0, 0, 0], u: 0 }; K.osoby = {}; K.po = {}; K.kolej = {}; K.wyniki = []; K.wiesci = []; K.trofeaSez = [];
    K.tyg = 0; K.akcja = false; K.zawody = null; K.etap = 'sezon'; K.kontuzja = 0; K.kond = 100; K.pod = null; K.oferty = null;
    K.liga = {}; for (const lg of LIGI_KOLEJNO) K.liga[lg] = { kol: Liga.terminarz(wLidze(lg), !K.krotki), mecze: [], r: 0 };
    // stała stawka mistrzostw świata: siedmiu najlepszych poprzedniego cyklu, czterech z eliminacji, reszta z nominacji
    const pula = wszyscy().sort((a, b) => b.s - a.s), jest = new Set(pula.map(z => z.id)), stali = [...new Set([...(K.gpAwans || [])])].filter(id => jest.has(id));
    for (const z of pula) { if (stali.length >= 15) break; if (!stali.includes(z.id) && !z.gracz) stali.push(z.id); }
    K.gp = { stali, pkt: {}, r: 0 }; K.gpAwans = null;
    const R = K.liga[mojaLiga()].kol.length, wst = [['gp', .15], ['mimp', .3], ['gp', .35], ['gpc', .45], ['gp', .58], ['imp', .68], ['gp', .85]].filter((x, i) => !(K.krotki && i === 2));
    K.kal = []; let g = 0;
    for (let k = 0; k < R; k++) { K.kal.push({ t: 'liga', k }); for (const [t, f] of wst) if (Math.min(R - 1, Math.floor(f * R)) === k) K.kal.push(t === 'gp' ? { t, r: ++g } : { t }); }
    K.gp.ile = g;
    for (const e of [1, 2, 3]) for (const n of [1, 2]) K.kal.push({ t: 'po', e, n });
    K.cele = cele();
    wiesc(`Sezon ${K.rok}. Jedziesz dla klubu ${mojKlub().n}, ${LIGI[mojaLiga()]}.`);
    if (K.gp.stali.includes('ja')) wiesc('Masz stałe miejsce w cyklu mistrzostw świata.');
    zapisz();
  }
  function zaloz(d) {
    const t = TYPY[d.typ];
    K = { wer: 1, imie: d.imie, typ: d.typ, poziom: d.poziom, krotki: d.krotki, rok: 2027, sezon: 1, wiek: 16, st: { s: 37, st: t.st, sl: t.sl, ct: t.ct }, ag: t.ag, sj: t.sj,
      kond: 100, zauf: 50, pop: 4, kasa: 4000, sprz: { silnik: 1, rama: 1, stan: 100 }, kontuzja: 0, kluby: Liga.kopiaKlubow(), klub: d.klub, hist: [], trofea: [] };
    dolacz(d.klub); K.umowa = warunki(mojaLiga(), 37); nowySezon();
  }
  function warunki(lg, s) {
    const punkt = Math.round(STAWKA[lg] * (0.5 + (s / 60) ** 2) * Liga.los(0.92, 1.12) / 10) * 10;
    return { punkt, podpis: Math.round(punkt * (K.wiek <= 21 ? 12 : 45) * Liga.los(0.85, 1.2) / 100) * 100 };
  }

  /* ---------- wydarzenie tygodnia ---------- */
  const OPISY = { mimp: 'Młodzieżowe mistrzostwa Polski', imp: 'Indywidualne mistrzostwa Polski', gpc: 'Eliminacje do mistrzostw świata', gp: 'Mistrzostwa świata' };
  const wyd = () => K.kal[K.tyg];
  function nazwaWyd(ev) {
    if (ev.t === 'liga') return `Kolejka ${ev.k + 1} z ${K.liga[mojaLiga()].kol.length}`;
    if (ev.t === 'po') { const p = mojaPara(ev); return p ? `${p.naz}, ${ev.n === 1 ? 'pierwszy mecz' : 'rewanż'}` : ['', 'Półfinały ligi', 'Finały ligi', 'Baraże'][ev.e] + (ev.n === 1 ? ', pierwsze mecze' : ', rewanże'); }
    return OPISY[ev.t] + (ev.t === 'gp' ? `, runda ${ev.r} z ${K.gp.ile}` : '');
  }
  const pary = ev => LIGI_KOLEJNO.flatMap(lg => ((K.po[lg] || {})[ev.e] || []));
  const mojaPara = ev => pary(ev).find(p => p.a === K.klub || p.b === K.klub);
  function mojMecz(ev) {
    if (ev.t === 'liga') return K.liga[mojaLiga()].kol[ev.k].find(p => p.includes(K.klub)) || null;
    if (ev.t === 'po') { const p = mojaPara(ev); return p ? Liga.meczPary(p, ev.n) : null; }
    return null;
  }
  function stawka(t) {
    odswiezGracza();
    const w = wszyscy().filter(z => !(z.gracz && K.kontuzja > 0)).sort((a, b) => b.s - a.s), pl = z => z.kr === 'PL';
    if (t === 'mimp') return w.filter(z => pl(z) && z.w <= 21).slice(0, 16);
    if (t === 'imp') return w.filter(pl).slice(0, 16);
    if (t === 'gpc') return w.filter(z => !K.gp.stali.includes(z.id)).slice(0, 16);
    const st = K.gp.stali.map(id => w.find(z => z.id === id)).filter(Boolean), reszta = w.filter(z => !K.gp.stali.includes(z.id));
    const dzika = reszta.find(pl); st.push(dzika); for (const z of reszta) { if (st.length >= 16) break; if (z !== dzika) st.push(z); }   // dzika karta i rezerwa toru
    return st;
  }
  const jadeW = ev => ['mimp', 'imp', 'gpc', 'gp'].includes(ev.t) && stawka(ev.t).some(z => z.gracz);
  const nowyTurniej = ev => {
    const tory = wLidze(ev.t === 'mimp' || ev.t === 'gpc' ? '1liga' : 'ekstraliga');
    return Turniej.nowy({ typ: ev.t, nazwa: nazwaWyd(ev), zaw: stawka(ev.t), zFinalem: ev.t === 'gp' || ev.t === 'imp', gosp: tory[(K.rok + (ev.r || 1) * 3) % tory.length] });
  };

  /* ---------- zawody ---------- */
  function naZawody(m) {
    m.kariera = true; m.zTorem = true;
    if (!menu) menu = { poziom: G.poziom, okrazen: G.okrazen };
    G.poziom = K.poziom; G.okrazen = 4; G.tryb = 'mecz'; G.mecz = m; G.wykluczoneNumery = []; G.widokKarta = false;
    G.klubGosp = m.turniej ? klubK(m.gosp) : m.gosp; G.torDoPrzebudowy = true;
    ustawTor(torGospodarza(G.klubGosp)); if (G.torDoPrzebudowy) zbudujSwiat(); malujTor();
  }
  function zacznij(sam) {
    const ev = wyd(), p = mojMecz(ev); odswiezGracza();
    let m;
    if (p) {
      m = nowyMecz(klubK(p[0]), klubK(p[1]), p[0] === K.klub);
      if (K.kontuzja > 0) m.bezGracza = true;
    } else if (jadeW(ev)) m = nowyTurniej(ev); else return;
    naZawody(m); m.przed = { ...K.st };
    if (sam) { while (!m.skonczony) szybki(m); koniecZawodow(); return; }
    pokazZawody();
  }
  const opc = m => ({ zaufanie: K.zauf, bezGracza: m.bezGracza });
  function przygotuj(m) {
    if (m.skonczony || m.gotowy === m.bieg) return;
    m.zmiany = Liga.przygotujBieg(m, m.bieg, opc(m)); m.gotowy = m.bieg;
    const ja = (obsadaBiegu(m, m.bieg) || []).find(o => o.zaw.gracz); m.mojNumer = ja ? ja.numer : null;
  }
  function szybki(m, poza) { przygotuj(m); const nr = m.bieg, kol = Liga.szybkiBieg(m, nr, poza); poBiegu(nr, kol, poza); return kol; }
  // Najbliższy bieg gracza według programu (null, gdy już żadnego nie ma w planie).
  function mojNastepny(m) {
    if (m.bezGracza) return null;
    for (let nr = m.bieg; nr <= m.program.length; nr++) if ((obsadaBiegu(m, nr) || []).some(o => o.zaw.gracz)) return nr;
    return null;
  }
  // Księgowanie każdego biegu zawodów, także oglądanego z boku.
  function poBiegu(nr, kol, poza) {
    const m = G.mecz, i = kol.findIndex(o => o.zaw.gracz), ja = kol[i];
    m.nowosc = '';
    if (m.turniej) Turniej.zapisz(m, nr, kol); else zapiszWynik(m, nr, kol);
    if (ja && !(poza || []).includes(ja.numer)) {
      const w = m.program[nr - 1].wynik.find(q => q.numer === ja.numer), lepsi = kol.slice(i + 1).filter(o => o.zaw.s > ja.zaw.s).length;
      const ile = 0.08 + 0.04 * w.pkt + (ja.upadek ? 0 : 0.05 * lepsi);
      rozwin('s', ile); rozwin('st', ile * 0.6); rozwin('sl', ile * 0.6); rozwin('ct', ile * 0.6);
      m.moje = (m.moje || 0) + 1; m.oczek = (m.oczek || 0) + oczekiwane(ja.zaw.s, suma(kol.filter(o => o !== ja).map(o => o.zaw.s)) / Math.max(1, kol.length - 1));
      if (!m.turniej) { K.stat.b++; K.stat.p += w.pkt; if (ja.upadek) K.stat.u++; else K.stat.msc[Math.min(i, 3)]++; }
      K.kond = clamp(K.kond - 2.5, 0, 100); K.sprz.stan = clamp(K.sprz.stan - 2.5, 0, 100);
      if (ja.upadek) {
        K.kond = clamp(K.kond - 7, 0, 100); K.sprz.stan = clamp(K.sprz.stan - 7, 0, 100); m.nowosc = 'Upadek kosztuje kondycję i sprzęt.';
        const ryzyko = (0.05 + (K.kond < 40 ? 0.08 : 0)) * [0.5, 1, 1.3][K.poziom];
        if (!m.rezygnacja && !m.turniej && Math.random() < ryzyko) {
          K.kontuzja = Liga.losC(1, 3) + 1; m.bezGracza = true;               // +1, bo bieżące wydarzenie też odejmie jeden
          m.nowosc = `Kontuzja: ${KONTUZJE[Liga.losC(0, KONTUZJE.length - 1)]}. Pauza: ${K.kontuzja - 1} ${lm(K.kontuzja - 1, 'tydzień', 'tygodnie', 'tygodni')}.`;
        }
      } else if (w.pkt === 3 && lepsi) m.nowosc = 'Wygrana z mocniejszymi rywalami. Takie biegi najbardziej rozwijają.';
      m.rezygnacja = false;
    }
    zapiszZawody(m);
  }
  function pokazZawody() {
    const m = G.mecz; przygotuj(m); zapiszZawody(m); G.faza = 'menu';
    el('akcjaBiegu').innerHTML = el('karTresc').innerHTML = '';      // te same przyciski są na obu ekranach, stare nie mogą zostać
    if (m.turniej) { rysujTurniej(m); pokazEkran('kariera'); } else { rysujProgram(); pokazEkran('ekranProgramu'); }
    const t = document.querySelector('.ekran:not([hidden]) .wBieg.teraz');         // bieżący bieg ma być widać bez przewijania
    if (t) t.parentNode.scrollTop = t.offsetTop - t.parentNode.firstChild.offsetTop - t.parentNode.clientHeight / 2;
  }
  function doMojegoBiegu() {
    const m = G.mecz;
    do { szybki(m); if (!m.skonczony) przygotuj(m); } while (!m.skonczony && !m.mojNumer);
    pokazZawody();
  }
  // Przyciski pod programem meczu i pod turniejem.
  function akcje(m) {
    const ost = m.program.length, plan = mojNastepny(m), nz = m.turniej && m.program[m.bieg - 1] && m.program[m.bieg - 1].nazwa || `Bieg ${m.bieg}`;
    const b = m.skonczony ? [['karDalej', m.turniej ? 'Dalej' : 'Karta wyników', 'gl']]
      : m.mojNumer ? [['karJedz', `${nz}: jedziesz`, 'gl'], ['karJeden', 'Przesymuluj swój bieg', '']]
        : [['karDoMnie', plan ? `Do Twojego biegu (${plan})` : m.bieg <= ost && !m.bezGracza && (m.turniej ? m.bieg <= 20 && m.zFinalem : m.bieg <= 13) ? 'Dalej' : 'Do końca zawodów', 'gl'], ['karJeden', `Pokaż ${nz.toLowerCase()}`, '']];
    return b.map(([id, t, k]) => `<button id="${id}" class="opcja ${k}">${t}</button>`).join('');
  }
  function podepnij(m) {
    const p = (id, f) => { const e = el(id); if (e) e.onclick = f; };
    p('karDalej', () => { if (m.turniej) koniecZawodow(); else { rysujKarte(); el('kmOpis').innerHTML += ' ' + bilans(m); el('kmMenu').textContent = 'Dalej'; pokazEkran('kartaMeczu'); } });
    p('karJedz', () => planszaPrzedBiegiem()); p('karDoMnie', doMojegoBiegu);
    p('karJeden', () => { const nr = m.bieg; pokazWynik(nr, szybki(m)); });
  }
  function akcjeProgramu(m) {
    el('programMenu').textContent = m.kariera ? 'Zapisz i wyjdź' : 'Przerwij mecz';
    if (!m.kariera) return;
    el('akcjaBiegu').innerHTML = akcje(m);
    const inf = (m.zmiany || []).slice(); if (m.bezGracza) inf.unshift('Masz uraz i oglądasz mecz z parku maszyn.');
    el('paskDecyzji').innerHTML = inf.length ? `<p class="karInfo">${inf.map(bezp).join('<br>')}</p>` : '';
    podepnij(m);
  }
  function pokazWynik(nr, kol) {
    const m = G.mecz;
    if (!m.turniej) pokazWynikBiegu(nr, kol, true);
    else {
      const b = m.program[nr - 1], kask = n => KASK_KOL['CNBZ'[b.sklad.indexOf(n)]];
      el('wbTytul').textContent = b.nazwa || `Bieg ${nr}`;
      el('wbLista').innerHTML = b.wynik.map((w, i) => { const z = m.zaw[w.numer - 1]; return `<tr class="${z.gracz ? 'ja' : ''}"><td class="m">${i + 1}</td><td class="c"><i style="background:${kask(w.numer)}"></i></td><td>${bezp(z.n)}</td><td class="k">${klubPo(z.klub).sk}</td><td class="p">${w.tasma ? '<span class="upadekU">T</span>' : w.wyk ? '<span class="upadekU">W</span>' : w.upadek ? '<span class="upadekU">U</span>' : w.pkt}</td></tr>`; }).join('');
      const k = Turniej.klasyfikacja(m), mi = k.findIndex(x => x.zaw.gracz);
      el('wbWynik').innerHTML = mi >= 0 ? `Masz <b>${k[mi].pkt}</b> pkt, miejsce <b>${mi + 1}</b>` : '';
      pokazEkran('wynikBiegu');
    }
    el('wbKariera').textContent = m.nowosc || '';
  }
  // Wołane przez grę po biegu przejechanym przez gracza.
  function koniecBiegu(kol) { const m = G.mecz, nr = m.bieg; poBiegu(nr, kol, G.wykluczoneNumery); G.wykluczoneNumery = []; el('hud').hidden = true; pokazWynik(nr, kol); }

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
      G.faza = 'menu'; pokazWynik(nr, kol);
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
    const m = G.mecz, ev = wyd(), lg = mojaLiga(), mnoz = RANGA[lg], zauf0 = K.zauf;
    if (m.turniej) { rozliczTurniej(ev, m); K.turniejZrobiony = true; }
    else {
      const w = [m.gosp.id, m.gosc.id, m.punkty.gosp, m.punkty.gosc]; K.wyniki = []; zapiszMecz(ev, w, m, lg);
      const nasz = m.jestemGospodarzem ? w[2] - w[3] : w[3] - w[2];
      if (m.moje) {
        const p = moiPkt(m), b = m.bonusy.ja || 0, sr = (p + b * 0.5) / m.moje, zw = m.indyw.ja.filter(x => x === 3).length;
        K.stat.m++; K.stat.bon += b; K.kasa += (p + b) * K.umowa.punkt; K.kond = clamp(K.kond - 4, 0, 100);
        K.zauf = clamp(K.zauf + (sr - m.oczek / m.moje) * 7 * Math.min(1.3, m.moje / 3) + (nasz > 0 ? 1 : nasz < 0 ? -0.5 : 0), 0, 100);
        K.pop = clamp(K.pop + (zw * 0.22 + (sr - 1.3) * 0.5) * mnoz, 0, 100);
        wiesc(`${m.gosp.sk} ${w[2]}:${w[3]} ${m.gosc.sk}. Twoje punkty: ${m.indyw.ja.join(',')}${b ? ` (+${b})` : ''}. Zaufanie trenera ${K.zauf >= zauf0 ? 'rośnie' : 'spada'}.`);
      } else wiesc(`${m.gosp.sk} ${w[2]}:${w[3]} ${m.gosc.sk}, bez Twojego udziału.`);
    }
    const przed = m.przed || K.st, zysk = Object.keys(NAZWY).map(k => [NAZWY[k], K.st[k] - przed[k]]).filter(x => x[1] >= 0.05);
    if (zysk.length) wiesc('Rozwój po zawodach: ' + zysk.map(x => `${x[0].toLowerCase()} +${x[1].toFixed(1).replace('.', ',')}`).join(', ') + '.');
    zwolnijTor(); minalTydzien(ev);
  }
  function rozliczTurniej(ev, m) {
    const r = Turniej.wyniki(m), ja = r.find(x => x.zaw.gracz), medal = ['złoto', 'srebro', 'brąz'], pod = r.slice(0, 3).map(x => x.zaw.n).join(', ');
    if (ev.t === 'gp') {
      r.forEach(x => { K.gp.pkt[x.zaw.id] = (K.gp.pkt[x.zaw.id] || 0) + x.cykl; }); K.gp.r++;
      wiesc(`Mistrzostwa świata, runda ${ev.r}: podium ${pod}.`);
      if (ja) { K.kasa += ja.cykl * 3000; K.pop = clamp(K.pop + (ja.miejsce <= 3 ? 6 : ja.miejsce <= 8 ? 2.5 : 1), 0, 100); wiesc(`Zajmujesz ${ja.miejsce}. miejsce: ${ja.cykl} pkt do klasyfikacji i ${zl(ja.cykl * 3000)}.`); }
      if (K.gp.r === K.gp.ile) koniecCyklu();
    } else if (ev.t === 'gpc') {
      K.gpAwans = r.slice(0, 4).map(x => x.zaw.id); wiesc(`Eliminacje mistrzostw świata: awans ${r.slice(0, 4).map(x => x.zaw.n).join(', ')}.`);
      if (ja) { K.pop = clamp(K.pop + (ja.miejsce <= 4 ? 8 : 1), 0, 100); wiesc(ja.miejsce <= 4 ? `Zajmujesz ${ja.miejsce}. miejsce i masz awans do cyklu ${K.rok + 1}!` : `Zajmujesz ${ja.miejsce}. miejsce. Awansowało czterech.`); }
    } else {
      wiesc(`${OPISY[ev.t]}: podium ${pod}.`);
      if (ja) {
        const n = ev.t === 'imp' ? [60000, 35000, 20000] : [12000, 7000, 4000], q = ev.t === 'imp' ? [15, 10, 7] : [8, 5, 3];
        if (ja.miejsce <= 3) { trofeum(`${OPISY[ev.t]}: ${medal[ja.miejsce - 1]}`); K.kasa += n[ja.miejsce - 1]; K.pop = clamp(K.pop + q[ja.miejsce - 1], 0, 100); }
        else K.pop = clamp(K.pop + 1, 0, 100);
        wiesc(`Zajmujesz ${ja.miejsce}. miejsce, ${ja.pkt} pkt.` + (ja.miejsce <= 3 ? ` To ${medal[ja.miejsce - 1]} i ${zl(n[ja.miejsce - 1])} premii.` : ''));
      }
    }
    if (ja) K.kond = clamp(K.kond - 4, 0, 100);
  }
  const tabGP = () => Object.entries(K.gp.pkt).map(([id, p]) => ({ id, p })).sort((a, b) => b.p - a.p);
  function koniecCyklu() {
    const t = tabGP(), i = t.findIndex(x => x.id === 'ja'), w = wszyscy(), n = id => (w.find(z => z.id === id) || { n: '?' }).n;
    K.gpAwans = [...t.slice(0, 7).map(x => x.id), ...(K.gpAwans || [])];
    wiesc(`Mistrzostwo świata ${K.rok}: ${n(t[0].id)}. Srebro ${n(t[1].id)}, brąz ${n(t[2].id)}.`);
    if (i >= 0 && i < 3) { trofeum(['MISTRZOSTWO ŚWIATA', 'Wicemistrzostwo świata', 'Brąz mistrzostw świata'][i]); K.kasa += [500000, 250000, 120000][i]; K.pop = clamp(K.pop + [30, 18, 12][i], 0, 100); }
  }
  function trofeum(t) { K.trofea.push({ rok: K.rok, t }); K.trofeaSez.push(t); }
  function zapiszMecz(ev, w, m, lg) {
    if (ev.t === 'liga') K.liga[lg].mecze.push(w);
    else { const p = pary(ev).find(q => (q.a === w[0] || q.b === w[0]) && (q.a === w[1] || q.b === w[1])); p.w.push([w[2], w[3]]); }
    if (lg === mojaLiga() || ev.t === 'po') K.wyniki.push(w);
    for (const id in m.indyw) { const o = K.osoby[id] = K.osoby[id] || [0, 0]; o[0] += m.indyw[id].length; o[1] += suma(m.indyw[id]) + (m.bonusy[id] || 0); }
  }
  function zwolnijTor() { K.zawody = null; G.mecz = null; G.tryb = 'bieg'; }

  // Reszta świata nadrabia ten sam tydzień, potem wypłaty, odpoczynek i następna kartka kalendarza.
  function minalTydzien(ev) {
    const graj = (g, h, lg) => { const m = Liga.rozegrajMecz(nowyMecz(klubK(g), klubK(h), true)); zapiszMecz(ev, [g, h, m.punkty.gosp, m.punkty.gosc], m, lg); };
    if (ev.t === 'liga') {
      const lg0 = mojaLiga(), R = K.liga[lg0].kol.length;
      for (const lg of LIGI_KOLEJNO) {
        const L = K.liga[lg], cel = lg === lg0 ? ev.k + 1 : Math.ceil((ev.k + 1) / R * L.kol.length);
        for (; L.r < cel; L.r++) for (const [g, h] of L.kol[L.r]) if (!(lg === lg0 && (g === K.klub || h === K.klub))) graj(g, h, lg);
      }
      if (ev.k + 1 === R) for (const lg of LIGI_KOLEJNO) { K.kolej[lg] = Liga.tabela(wLidze(lg), K.liga[lg].mecze).map(x => x.id); K.po[lg] = {}; }
    } else if (ev.t === 'po') {
      for (const p of pary(ev)) if (p.w.length < ev.n) graj(...Liga.meczPary(p, ev.n), K.kluby[p.a].lg);
    } else if (!K.turniejZrobiony) rozliczTurniej(ev, Turniej.rozegraj(nowyTurniej(ev)));
    K.turniejZrobiony = false;
    const nast = K.kal[K.tyg + 1];
    if (nast && nast.t === 'po' && nast.n === 1) for (const lg of LIGI_KOLEJNO) K.po[lg][nast.e] = Liga.paryEtapu(nast.e, lg, K.kolej[lg], K.po);
    K.kasa += zSponsorow(); K.pop = clamp(K.pop - 0.15, 0, 100);
    K.kond = clamp(K.kond + (ev.t === 'liga' || ev.t === 'po' ? 12 : 4), 0, 100);
    if (K.kontuzja > 0 && --K.kontuzja === 0) wiesc('Lekarz pozwala wrócić na tor.');
    K.tyg++; if (!nast || nast.t === 'liga' || nast.t === 'po') K.akcja = false;
    if (K.tyg >= K.kal.length) koniecSezonu();
    zapisz(); karta = 'tydzien'; pokaz();
  }
  function dalejBezJazdy() { const ev = wyd(); if (ev.t === 'liga' || ev.t === 'po') K.wyniki = []; minalTydzien(ev); }

  /* ---------- koniec sezonu i zima ---------- */
  function koniecSezonu() {
    const kon = {}; for (const lg of LIGI_KOLEJNO) kon[lg] = Liga.kolejnoscKoncowa(lg, K.kolej[lg], K.po);
    const lg = mojaLiga(), miejsce = kon[lg].indexOf(K.klub) + 1, b = Liga.wygranyPary(K.po.ekstraliga[3][0]), ruch = [];
    ruch.push([kon.ekstraliga[7], '1liga'], [kon['1liga'][0], 'ekstraliga'], [kon['1liga'][7], '2liga'], [kon['2liga'][0], '1liga']);
    if (K.kluby[b.w].lg !== 'ekstraliga') ruch.push([b.w, 'ekstraliga'], [b.l, '1liga']);
    if (miejsce <= 3 && K.stat.b) { trofeum(`${LIGI[lg]}: ${['złoto', 'srebro', 'brąz'][miejsce - 1]} drużynowo`); K.pop = clamp(K.pop + (4 - miejsce) * 2 * RANGA[lg], 0, 100); }
    const cel = K.cele.map(c => ({ ...c, ok: c.t === 'srednia' ? srednia() >= c.prog - 0.004 : c.t === 'zwyc' ? K.stat.msc[0] >= c.prog : miejsce <= c.prog }));
    cel.forEach(c => { if (c.ok) { K.kasa += c.kasa; K.zauf = clamp(K.zauf + 5, 0, 100); } });
    K.pod = { miejsce, cel, mistrz: kon.ekstraliga[0], ruch: ruch.map(([id, na]) => ({ id, na, w: LIGI_KOLEJNO.indexOf(na) < LIGI_KOLEJNO.indexOf(K.kluby[id].lg) })), srednia: srednia(), trofea: K.trofeaSez.slice() };
    K.hist.push({ rok: K.rok, wiek: K.wiek, klub: K.klub, lg, sr: srednia(), b: K.stat.b, miejsce, s: Math.round(K.st.s) });
    ruch.forEach(([id, na]) => { K.kluby[id].lg = na; }); K.etap = 'podsumowanie';
  }
  function zimowanie() {
    const dawny = K.klub; wyjmijGracza(); Liga.zima(K.kluby);
    K.rok++; K.sezon++; K.wiek++;
    if (K.wiek >= 33) for (const k of ['s', 'st']) K.st[k] = clamp(K.st[k] - (K.wiek - 32) * 0.8, 10, 99);
    // przez zimę sprzęt się starzeje: to, co było najlepsze, za rok jest już tylko dobre
    K.sprz = { silnik: Math.max(1, K.sprz.silnik - 1), rama: Math.max(1, K.sprz.rama - 1), stan: 100 };
    K.kond = 100; K.kontuzja = 0;
    // Oferty: klub pyta o zawodnika, gdy ten jest lepszy (albo zaraz będzie) od kogoś, kogo by zastąpił.
    const jun = K.wiek <= 21, s = naTorze().s, lista = [], bylo = K.hist[K.hist.length - 1], szczebel = LIGI_KOLEJNO.indexOf(bylo.lg);
    for (const id in K.kluby) {
      // o skok do wyższej ligi trzeba się upomnieć wynikami, a o dwie ligi naraz nikt nie zapyta
      const wyzej = szczebel - LIGI_KOLEJNO.indexOf(K.kluby[id].lg);
      if (id !== dawny && (wyzej > 1 || (wyzej === 1 && bylo.sr < 1.5))) continue;
      const slot = Math.min(...K.kluby[id].z.filter(z => jun ? z.r === 'j' : z.p <= 5).map(z => z.s)), chec = s + K.pop * 0.08 - slot + (id === dawny ? (K.zauf - 45) * 0.3 : Liga.los(-3, 3));
      if (chec > (jun ? -3 : -2)) lista.push({ id, lg: K.kluby[id].lg, chec, swoj: id === dawny });
    }
    const wyb = lista.filter(o => o.swoj); for (const lg of LIGI_KOLEJNO) wyb.push(...lista.filter(o => o.lg === lg && !o.swoj).sort(() => Math.random() - 0.5).slice(0, 2));
    if (!wyb.length) { const id = wLidze('2liga').sort((a, b) => suma(K.kluby[a].z.map(z => z.s)) - suma(K.kluby[b].z.map(z => z.s)))[0]; wyb.push({ id, lg: '2liga', chec: 0, swoj: id === dawny }); }
    K.oferty = wyb.slice(0, 6).map(o => ({ ...o, ...warunki(o.lg, s) })); K.etap = 'oferty'; zapisz(); pokaz();
  }
  function podpisz(i) {
    const o = K.oferty[i]; K.umowa = { punkt: o.punkt, podpis: o.podpis }; K.kasa += o.podpis; K.zauf = o.swoj ? clamp(K.zauf, 35, 75) : 50;
    dolacz(o.id); nowySezon(); karta = 'tydzien'; pokaz();
  }

  /* ---------- decyzje w tygodniu ---------- */
  function akcja(k) {
    const a = TYDZIEN[k]; if (K.akcja || !a || (a.st && (K.kond < 25 || K.kontuzja > 0))) return;
    K.akcja = k; let t = a.n + ': ';
    if (a.st) t += `${NAZWY[a.st].toLowerCase()} +${rozwin(a.st, a.ile).toFixed(1).replace('.', ',')}.`;
    else if (k === 'odp') t += 'kondycja wraca.'; else if (k === 'war') t += 'sprzęt w lepszym stanie.';
    else { const z = 300 + zSponsorow() * 0.3; K.kasa += z; t += `popularność rośnie, zarobek ${zl(z)}.`; }
    K.kond = clamp(K.kond + a.kond, 0, 100); if (a.sprzet) K.sprz.stan = clamp(K.sprz.stan + a.sprzet, 0, 100); if (a.pop) K.pop = clamp(K.pop + a.pop, 0, 100);
    wiesc(t); zapisz(); pokaz();
  }
  const cenaSerwisu = () => Math.round((100 - K.sprz.stan) * 25 * (K.sprz.silnik + K.sprz.rama) / 50) * 50;
  function kup(co) {
    const c = co === 'serwis' ? cenaSerwisu() : CENY[co][K.sprz[co]]; if (!c || K.kasa < c) return;
    K.kasa -= c; if (co === 'serwis') K.sprz.stan = 100; else K.sprz[co]++;
    zapisz(); pokaz();
  }

  /* ======================= EKRANY ======================= */
  const pasek = (n, v, opis, kl) => `<div class="karPas ${kl || ''}"><span>${n}</span><i><b style="width:${clamp(v, 0, 100)}%"></b></i><em>${opis ?? Math.round(v)}</em></div>`;
  const wstaw = h => { el('karTresc').innerHTML = h; el('karTresc').scrollTop = 0; };
  const kl = (sel, f) => el('karTresc').querySelectorAll(sel).forEach(e => { e.onclick = () => f(e.dataset.v, e); });

  function pokaz() {
    if (K.etap === 'podsumowanie') rysujPodsumowanie(); else if (K.etap === 'oferty') rysujOferty(); else if (K.etap === 'koniec') rysujKoniec(); else rysujTydzien();
    G.faza = 'menu'; pokazEkran('kariera');
  }
  function naglowek() {
    const k = mojKlub(), t = naTorze(), b = K.st;
    const st = Object.keys(NAZWY).map(q => { const r = t[q] - Math.round(b[q]); return pasek(NAZWY[q], b[q], `${Math.round(b[q])}${r ? `<small class="${r > 0 ? 'plus' : 'minus'}">${r > 0 ? '+' : ''}${r}</small>` : ''}`); }).join('');
    return `<div class="karGlowa"><div><h2>${bezp(K.imie)}</h2><p>${herb(k)}<b>${k.n}</b><br>${LIGI[mojaLiga()]} · sezon ${K.rok} · ${K.wiek} lat · ${TYPY[K.typ].n.toLowerCase()}</p>
      <p class="karKasa">${zl(K.kasa)}</p></div><div>${st}</div>
      <div>${pasek('Kondycja', K.kond, null, K.kond < 40 ? 'zle' : '')}${pasek('Stan sprzętu', K.sprz.stan, null, K.sprz.stan < 40 ? 'zle' : '')}${pasek('Zaufanie trenera', K.zauf, null, K.zauf < 30 ? 'zle' : '')}${pasek('Popularność', K.pop)}</div></div>`;
  }
  const KARTY = { tydzien: 'Tydzień', tabela: 'Tabela', garaz: 'Garaż', swiat: 'Mistrzostwa', historia: 'Kariera' };
  function rysujTydzien() {
    const srodek = { tydzien: kTydzien, tabela: kTabela, garaz: kGaraz, swiat: kSwiat, historia: kHistoria }[karta]();
    wstaw(naglowek() + `<div class="opcje karKarty">${Object.keys(KARTY).map(k => `<button class="opcja" data-v="${k}" aria-pressed="${k === karta}">${KARTY[k]}</button>`).join('')}</div>` + srodek +
      `<div class="przyciski"><button class="opcja" id="karMenu">Zapisz i wyjdź</button></div>`);
    kl('.karKarty .opcja', v => { karta = v; pokaz(); }); el('karMenu').onclick = wyjdz;
    kl('.karAkcja', akcja); kl('.karKup', kup);
    const p = (id, f) => { const e = el(id); if (e) e.onclick = f; };
    p('karNaZawody', () => zacznij(false)); p('karSam', () => zacznij(true)); p('karDalejT', dalejBezJazdy); p('karKoniecKariery', () => { K.potw ? zakoncz() : (K.potw = true, pokaz()); });
    kl('.karPoziom', v => { K.poziom = +v; zapisz(); pokaz(); });
  }
  function kTydzien() {
    const ev = wyd(), m = mojMecz(ev), jade = m || jadeW(ev), kon = K.kontuzja > 0, ligowy = ev.t === 'liga' || ev.t === 'po';
    let op;
    if (m) {
      const r = klubK(m[0] === K.klub ? m[1] : m[0]), p = ev.t === 'po' && ev.n === 2 ? mojaPara(ev).w[0] : null, ja = K.kluby[K.klub].z.find(z => z.gracz);
      op = `${m[0] === K.klub ? 'U siebie' : 'Na wyjeździe'} z drużyną ${herb(r)}<b>${r.n}</b>.` + (p ? ` Pierwszy mecz: ${klubPo(mojaPara(ev).b).sk} ${p[0]}:${p[1]} ${klubPo(mojaPara(ev).a).sk}.` : '') +
        `<br>${kon ? `Masz uraz. Pauza: ${K.kontuzja} ${lm(K.kontuzja, 'tydzień', 'tygodnie', 'tygodni')}.` : `Jedziesz z numerem ${ja.p + (m[0] === K.klub ? 8 : 0)}${ja.r === 'j' ? ' jako junior, trzy biegi w programie' : ''}. O biegach nominowanych decyduje trener.`}`;
    } else if (jade) op = `Masz miejsce w stawce 16 zawodników. ${{ mimp: 'Pięć biegów, liczą się punkty.', gpc: 'Pięć biegów. Czterech najlepszych jedzie w przyszłorocznych mistrzostwach świata.', imp: 'Pięć biegów, dwóch najlepszych od razu w finale, miejsca 3–10 jadą baraże.', gp: 'Pięć biegów, dwóch najlepszych od razu w finale, miejsca 3–10 jadą baraże.' }[ev.t]}`;
    else op = ev.t === 'liga' ? 'Twoja drużyna w tej kolejce pauzuje.' : ev.t === 'po' ? 'Twoja drużyna już nie jedzie w tej fazie. Możesz jeszcze trenować.'
      : `${kon ? 'Masz uraz i nie jedziesz.' : { mimp: K.wiek > 21 ? 'To zawody do 21 lat.' : 'Jedzie 16 najlepszych juniorów w kraju. Jeszcze Ci brakuje.', imp: 'Jedzie 16 najlepszych w kraju. Jeszcze Ci brakuje.', gpc: K.gp.stali.includes('ja') ? 'Masz już miejsce w cyklu, więc eliminacje Cię nie dotyczą.' : 'Jedzie 16 najlepszych spoza cyklu. Jeszcze Ci brakuje.', gp: 'Jedzie stała stawka i dzika karta. Miejsce daje awans z eliminacji.' }[ev.t]}`;
    const ak = ligowy ? `<h3>${K.akcja ? `W tym tygodniu: ${TYDZIEN[K.akcja].n.toLowerCase()}` : 'Zanim pojedziesz, wybierz jedno zajęcie na ten tydzień'}</h3><div class="dtOpcje karAkcje">${Object.keys(TYDZIEN).map(k => { const a = TYDZIEN[k], nie = K.akcja || (a.st && (K.kond < 25 || kon)); return `<button class="opcja dtOpcja karAkcja" data-v="${k}" ${nie ? 'disabled' : ''} aria-pressed="${K.akcja === k}">${a.n}<small>${a.o}${a.st ? `, kondycja ${a.kond}` : ''}</small></button>`; }).join('')}</div>` : '';
    return ak + `<div class="karWyd karZaw"><h3>${nazwaWyd(ev)}</h3><p>${op}</p><div class="opcje">${jade && !(kon && !m) ? `<button id="karNaZawody" class="opcja gl">${m ? kon ? 'Obejrzyj mecz' : 'Jedź na mecz' : 'Jedź na zawody'}</button><button id="karSam" class="opcja">Przesymuluj całość</button>` : '<button id="karDalejT" class="opcja gl">Następny tydzień</button>'}</div></div>` +
      `<div class="dwieKol karDwie"><div><h3>Cele klubu</h3>${celeHtml()}<h3>Wieści</h3><ul class="karWiesci">${K.wiesci.map(w => `<li>${bezp(w)}</li>`).join('')}</ul></div><div><h3>Ostatnie wyniki</h3>${wynikiHtml()}<h3>Sezon</h3><p class="karSez">${K.stat.m} ${lm(K.stat.m, 'mecz', 'mecze', 'meczów')}, ${K.stat.b} ${lm(K.stat.b, 'bieg', 'biegi', 'biegów')}, ${K.stat.p}+${K.stat.bon} pkt, średnia <b>${d2(srednia())}</b><br>Miejsca: ${K.stat.msc.map((x, i) => `${i + 1}. × ${x}`).join(', ')}, upadki ${K.stat.u}</p></div></div>`;
  }
  const celeHtml = () => `<ul class="karCele">${K.cele.map(c => { const st = c.t === 'srednia' ? d2(srednia()) : c.t === 'zwyc' ? K.stat.msc[0] : (() => { const i = Liga.tabela(wLidze(mojaLiga()), K.liga[mojaLiga()].mecze).findIndex(x => x.id === K.klub); return K.stat.m ? `${i + 1}. miejsce` : '—'; })(); return `<li>${c.op}<em>${st} · premia ${zl(c.kasa)}</em></li>`; }).join('')}</ul>`;
  const wynikiHtml = () => K.wyniki.length ? `<table class="kmTab">${K.wyniki.map(([g, h, a, b]) => `<tr class="${g === K.klub || h === K.klub ? 'ja' : ''}"><td>${klubPo(g).n}</td><td class="sm">${a}:${b}</td><td>${klubPo(h).n}</td></tr>`).join('')}</table>` : '<p class="karSez">Jeszcze nic nie pojechało.</p>';

  function tabelaLigi(lg) {
    const t = Liga.tabela(wLidze(lg), K.liga[lg].mecze);
    return `<table class="kmTab karTab"><caption>${LIGI[lg]}</caption><tr><th></th><th></th><th>M</th><th>Z</th><th>R</th><th>P</th><th>Bon</th><th>+/−</th><th>Pkt</th></tr>${t.map((x, i) => `<tr class="${x.id === K.klub ? 'ja' : ''}"><td class="nr">${i + 1}</td><td>${herb(klubPo(x.id))}${klubPo(x.id).n}</td><td>${x.m}</td><td>${x.z}</td><td>${x.r}</td><td>${x.p}</td><td>${x.bon}</td><td>${x.roz > 0 ? '+' : ''}${x.roz}</td><td class="sm">${x.pkt}</td></tr>`).join('')}</table>`;
  }
  const paryHtml = lg => { const P = [1, 2, 3].flatMap(e => (K.po[lg] || {})[e] || []); return P.length ? `<table class="kmTab">${P.map(p => { const w = Liga.wygranyPary(p), d = n => { const q = p.w[n]; return q ? (n ? q : [q[1], q[0]]).join(':') : '–'; }; return `<tr class="${p.a === K.klub || p.b === K.klub ? 'ja' : ''}"><td>${p.naz}</td><td>${klubPo(p.a).n} – ${klubPo(p.b).n}</td><td class="bg">${d(0)}, ${d(1)}</td><td class="sm">${w ? klubPo(w.w).sk : ''}</td></tr>`; }).join('')}</table>` : ''; };
  function kTabela() {
    const lg = mojaLiga(), ids = wLidze(lg), min = Math.max(3, K.liga[lg].r * 1.5), naz = {}; ids.forEach(id => K.kluby[id].z.forEach(z => { naz[z.id] = [z, id]; }));
    const r = Object.entries(K.osoby).filter(([id, o]) => naz[id] && (o[0] >= min || id === 'ja')).map(([id, o]) => ({ id, sr: o[1] / o[0], b: o[0] })).sort((a, b) => b.sr - a.sr), ja = r.findIndex(x => x.id === 'ja');
    const wid = r.slice(0, 12); if (ja >= 12) wid.push(r[ja]);
    return `<div class="dwieKol karDwie"><div>${tabelaLigi(lg)}${paryHtml(lg)}</div><div><table class="kmTab"><caption>Najlepsi zawodnicy ligi</caption>${wid.map(x => `<tr class="${x.id === 'ja' ? 'ja' : ''}"><td class="nr">${r.indexOf(x) + 1}</td><td>${bezp(naz[x.id][0].n)}</td><td class="bg">${klubPo(naz[x.id][1]).sk}</td><td class="sm">${d2(x.sr)}</td></tr>`).join('')}</table></div></div>${LIGI_KOLEJNO.filter(l => l !== lg).map(l => `<details><summary>${LIGI[l]}</summary>${tabelaLigi(l)}${paryHtml(l)}</details>`).join('')}`;
  }
  function kGaraz() {
    const cz = (k, n, o) => { const p = K.sprz[k], c = CENY[k][p]; return `<div class="karWyd"><h3>${n}: poziom ${p} z 5</h3><p>${o}</p><div class="opcje">${c ? `<button class="opcja karKup" data-v="${k}" ${K.kasa < c ? 'disabled' : ''}>Poziom ${p + 1} za ${zl(c)}</button>` : '<p>Nic lepszego nie ma.</p>'}</div></div>`; };
    const c = cenaSerwisu(), sp = sponsorzy();
    return `<div class="dwieKol karDwie"><div>${cz('silnik', 'Silnik', 'Każdy poziom: start +2,5 i siła +1.')}${cz('rama', 'Rama i zawieszenie', 'Każdy poziom: ślizg +2,5 i siła +1.')}</div><div><div class="karWyd"><h3>Serwis</h3><p>Każdy bieg zużywa sprzęt o 2,5, upadek o kolejne 7. Poniżej 60 motocykl zaczyna tracić.</p><div class="opcje">${c ? `<button class="opcja karKup" data-v="serwis" ${K.kasa < c ? 'disabled' : ''}>Pełny serwis za ${zl(c)}</button>` : '<p>Sprzęt jest jak nowy.</p>'}</div></div>
      <div class="karWyd"><h3>Umowa i sponsorzy</h3><p>Klub płaci <b>${zl(K.umowa.punkt)}</b> za punkt.<br>${sp.length ? sp.map(s => `${s[2]}: ${zl(s[1])} na tydzień`).join('<br>') : 'Nie masz jeszcze sponsora. Pierwszy zgłosi się przy popularności 10.'}${sp.length && SPONSORZY[sp.length] ? `<br>Następny sponsor przy popularności ${SPONSORZY[sp.length][0]}.` : ''}</p></div></div></div>`;
  }
  function kSwiat() {
    const w = wszyscy(), t = tabGP(), z = id => w.find(q => q.id === id);
    const lista = t.length ? t : K.gp.stali.map(id => ({ id, p: 0 }));
    return `<div class="dwieKol karDwie"><div><table class="kmTab"><caption>Mistrzostwa świata ${K.rok}, po rundzie ${K.gp.r} z ${K.gp.ile}</caption>${lista.filter(x => z(x.id)).slice(0, 18).map((x, i) => `<tr class="${x.id === 'ja' ? 'ja' : ''}"><td class="nr">${i + 1}</td><td>${bezp(z(x.id).n)}</td><td class="bg">${z(x.id).kr}</td><td class="sm">${x.p}</td></tr>`).join('')}</table></div><div><h3>Jak się tam dostać</h3><p class="karSez">1. Do 21 lat: młodzieżowe mistrzostwa Polski dla 16 najlepszych juniorów.<br>2. Indywidualne mistrzostwa Polski dla 16 najlepszych w kraju.<br>3. Eliminacje mistrzostw świata: czterech najlepszych wchodzi do cyklu na następny rok.<br>4. W cyklu zostaje siedmiu najlepszych.</p></div></div>`;
  }
  const histHtml = () => K.hist.length ? `<table class="kmTab karTab"><tr><th>Rok</th><th>Klub</th><th>Liga</th><th>Miejsce</th><th>Biegi</th><th>Średnia</th><th>Siła</th></tr>${K.hist.map(h => `<tr><td>${h.rok}</td><td>${klubPo(h.klub).n}</td><td>${LIGI[h.lg]}</td><td>${h.miejsce}.</td><td>${h.b}</td><td class="sm">${d2(h.sr)}</td><td>${h.s}</td></tr>`).join('')}</table>` : '<p class="karSez">Pierwszy sezon w toku.</p>';
  const trofHtml = () => K.trofea.length ? `<ul class="karCele">${K.trofea.map(t => `<li>${t.t}<em>${t.rok}</em></li>`).join('')}</ul>` : '<p class="karSez">Gablota jest jeszcze pusta.</p>';
  function kHistoria() {
    return `<div class="dwieKol karDwie"><div><h3>Przebieg kariery</h3>${histHtml()}</div><div><h3>Trofea</h3>${trofHtml()}<h3>Poziom trudności</h3><div class="opcje">${POZIOMY.map((p, i) => `<button class="opcja karPoziom" data-v="${i}" aria-pressed="${K.poziom === i}">${p.n}</button>`).join('')}</div><h3>Koniec</h3><div class="opcje"><button id="karKoniecKariery" class="opcja">${K.potw ? 'Na pewno? Tego nie da się cofnąć' : 'Zakończ karierę'}</button></div></div></div>`;
  }

  function rysujTurniej(m) {
    const k = Turniej.klasyfikacja(m), kon = m.skonczony ? Turniej.wyniki(m) : null, lista = kon || k;
    const w = m.program.map(b => { const g = m.zaw, t = b.nr === m.bieg; return `<div class="wBieg${t ? ' teraz' : ''}${b.wynik ? ' zrobiony' : ''}"><s>${b.nazwa ? b.nazwa.replace('Baraż ', 'B').replace('Finał', 'F') : b.nr}</s>${b.sklad ? b.sklad.map((n, q) => { const y = b.wynik && b.wynik.find(x => x.numer === n); return `<span class="wZaw${g[n - 1].gracz ? ' toJa' : ''}"><i style="background:${KASK_KOL['CNBZ'[q]]}"></i><u>${bezp(g[n - 1].n.split(' ').pop())}</u>${y ? `<b>${y.tasma ? 'T' : y.wyk ? 'W' : y.upadek ? 'U' : y.pkt}</b>` : ''}</span>`; }).join('') : '<em class="doUstal">obsada po biegach zasadniczych</em>'}</div>`; }).join('');
    wstaw(`<h2 class="tytulMeczu">${m.nazwa}</h2><p class="ekPod karSrodek">Tor: ${klubPo(m.gosp).m}, ${klubPo(m.gosp).dl} m</p><div class="dwieKol karTurniej"><div class="program">${w}</div><div class="program"><table class="kmTab">${lista.map((x, i) => `<tr class="${x.zaw.gracz ? 'ja' : ''}${m.zFinalem && !kon && (i === 1 || i === 9) ? ' karKreska' : ''}"><td class="nr">${i + 1}</td><td>${bezp(x.zaw.n)}</td><td class="bg">${x.biegi.join(',') || '—'}</td><td class="sm">${kon && x.cykl && m.typ === 'gp' ? x.cykl : x.pkt}</td></tr>`).join('')}</table></div></div><div class="przyciski">${akcje(m)}<button class="opcja" id="karMenu">Zapisz i wyjdź</button></div>`);
    podepnij(m); el('karMenu').onclick = wyjdz;
  }
  function rysujPodsumowanie() {
    const p = K.pod, k = klubPo(K.klub), awans = p.ruch.find(r => r.id === K.klub);
    wstaw(`<h2>Koniec sezonu ${K.rok}</h2><p class="ekPod">${herb(k)}<b>${k.n}</b> kończy na ${p.miejsce}. miejscu${awans ? awans.w ? ` i awansuje: ${LIGI[awans.na]}` : ` i spada: ${LIGI[awans.na]}` : ''}. Drużynowym mistrzem kraju zostaje ${klubPo(p.mistrz).n}.</p>
      <div class="dwieKol karDwie"><div><h3>Twój sezon</h3><p class="karSez">Średnia <b>${d2(p.srednia)}</b>, ${K.stat.b} ${lm(K.stat.b, 'bieg', 'biegi', 'biegów')}, ${K.stat.msc[0]} ${lm(K.stat.msc[0], 'wygrany', 'wygrane', 'wygranych')}<br>${p.trofea.length ? 'Trofea: ' + p.trofea.join(', ') : 'Bez trofeów w tym roku'}</p><h3>Cele klubu</h3><ul class="karCele">${p.cel.map(c => `<li class="${c.ok ? 'tak' : 'nie'}">${c.op}<em>${c.ok ? 'wykonany, premia ' + zl(c.kasa) : 'niewykonany'}</em></li>`).join('')}</ul></div>
      <div><h3>Awanse i spadki</h3><ul class="karCele">${p.ruch.map(r => `<li>${klubPo(r.id).n}<em>${r.w ? 'awans' : 'spadek'}: ${LIGI[r.na]}</em></li>`).join('')}</ul></div></div><div class="przyciski"><button id="karZima" class="opcja gl">Okno transferowe</button><button class="opcja" id="karMenu">Zapisz i wyjdź</button></div>`);
    el('karZima').onclick = zimowanie; el('karMenu').onclick = wyjdz;
  }
  function rysujOferty() {
    wstaw(`<h2>Okno transferowe ${K.rok}</h2><p class="ekPod">Masz ${K.wiek} lat i ${zl(K.kasa)}. ${K.wiek === 22 ? 'Kończysz wiek juniora, więc od teraz walczysz o miejsce wśród seniorów. ' : ''}Umowa obowiązuje jeden sezon.</p><div class="dtOpcje karOferty">${K.oferty.map((o, i) => { const k = klubPo(o.id); return `<button class="opcja dtOpcja karOferta" data-v="${i}">${herb(k)} ${k.n}<small>${LIGI[o.lg]}${o.swoj ? ' · Twój klub' : ''} · tor ${k.dl} m</small><small>Za podpis ${zl(o.podpis)}</small><small>Za punkt ${zl(o.punkt)}</small></button>`; }).join('')}</div><h3>Przebieg kariery</h3>${histHtml()}<div class="przyciski">${K.wiek >= 30 ? '<button id="karKoniecKariery" class="opcja">Zakończ karierę</button>' : ''}<button class="opcja" id="karMenu">Zapisz i wyjdź</button></div>`);
    kl('.karOferta', v => podpisz(+v)); el('karMenu').onclick = wyjdz; if (el('karKoniecKariery')) el('karKoniecKariery').onclick = zakoncz;
  }
  function zakoncz() { K.etap = 'koniec'; K.potw = false; zapisz(); pokaz(); }
  function rysujKoniec() {
    const b = K.hist.reduce((a, h) => a + h.b, 0), sr = b ? K.hist.reduce((a, h) => a + h.sr * h.b, 0) / b : 0;
    wstaw(`<h2>${bezp(K.imie)}: koniec kariery</h2><p class="ekPod">${K.hist.length} ${lm(K.hist.length, 'pełny sezon', 'pełne sezony', 'pełnych sezonów')}, ${b} ${lm(b, 'bieg', 'biegi', 'biegów')}, średnia ${d2(sr)}.</p><div class="dwieKol karDwie"><div>${histHtml()}</div><div><h3>Trofea</h3>${trofHtml()}</div></div><div class="przyciski"><button id="karNowa" class="opcja gl">Nowa kariera</button><button class="opcja" id="karMenu">Menu główne</button></div>`);
    el('karNowa').onclick = () => { nowy = null; K = null; rysujNowa(); }; el('karMenu').onclick = wyjdz;
  }
  function rysujNowa() {
    nowy = nowy || { imie: '', typ: 'startowiec', klub: 'kolejarz-opole', poziom: G.poziom, krotki: true };
    const op = (grupa, lista, war) => lista.map(([v, n, o]) => `<button class="opcja karWyb" data-v="${grupa}|${v}" aria-pressed="${String(war) === String(v)}">${n}<small>${o}</small></button>`).join('');
    const uw = { ekstraliga: 'bardzo trudny początek', '1liga': 'trudny początek', '2liga': 'dobry początek' };
    wstaw(`<h2>Nowa kariera</h2><p class="ekPod">Zaczynasz jako szesnastoletni junior. Celem jest Ekstraliga, a na końcu mistrzostwo świata.</p>
      <label class="karPole">Imię i nazwisko<input id="karImie" maxlength="24" autocomplete="off" spellcheck="false" placeholder="np. Jan Kowalski" value="${bezp(nowy.imie)}"></label>
      <h3>Styl zawodnika</h3><div class="opcje">${op('typ', Object.keys(TYPY).map(k => [k, TYPY[k].n, TYPY[k].o]), nowy.typ)}</div>
      <h3>Klub</h3><div class="kolKlubow karKluby">${LIGI_KOLEJNO.slice().reverse().map(lg => `<div class="ligaNag">${LIGI[lg]} · ${uw[lg]}</div>` + KLUBY.filter(k => k.lg === lg).map(k => `<button class="klub karWyb${nowy.klub === k.id ? ' wybrany' : ''}" data-v="klub|${k.id}" style="--b1:${k.b1};--b2:${k.b2}">${herb(k)}<u>${k.n}</u><em>${k.dl} m</em></button>`).join('')).join('')}</div>
      <div class="dwieKol karDwie"><div><h3>Długość sezonu</h3><div class="opcje">${op('krotki', [[true, 'Krótki', 'każdy z każdym raz, szybszy rozwój'], [false, 'Pełny', 'mecz i rewanż, 14 kolejek']], nowy.krotki)}</div></div><div><h3>Poziom</h3><div class="opcje">${op('poziom', POZIOMY.map((p, i) => [i, p.n, ['mocna asysta', 'lekka asysta', 'bez asysty'][i]]), nowy.poziom)}</div></div></div>
      <div class="przyciski"><button id="karStart" class="opcja gl">Podpisz pierwszy kontrakt</button><button class="opcja" id="karMenu">Wróć</button></div>`);
    const lista = el('karTresc').querySelector('.karKluby'), wy = lista.querySelector('.wybrany'); lista.scrollTop = nowy.skrol ?? Math.max(0, wy.offsetTop - lista.offsetTop - 60);
    el('karImie').oninput = e => { nowy.imie = e.target.value; };
    kl('.karWyb', v => { const [g, x] = v.split('|'); nowy[g] = g === 'poziom' ? +x : g === 'krotki' ? x === 'true' : x; nowy.skrol = lista.scrollTop; rysujNowa(); });
    el('karStart').onclick = () => { zaloz({ ...nowy, imie: nowy.imie.trim().replace(/\s+/g, ' ') || 'Jan Kowalski' }); nowy = null; karta = 'tydzien'; pokaz(); };
    el('karMenu').onclick = wyjdz; pokazEkran('kariera');
  }
  function wyjdz() {
    if (K) { K.potw = false; zapisz(); } if (menu) { G.poziom = menu.poziom; G.okrazen = menu.okrazen; menu = null; }
    doMenuZMeczu(); odswiezPrzycisk();
  }
  function otworz() {
    K = wczytaj();
    if (!K) rysujNowa(); else if (K.zawody) wznowZawody(); else { karta = 'tydzien'; pokaz(); }
  }
  function odswiezPrzycisk() { const d = wczytaj(); el('karieraBtn').textContent = d && d.etap !== 'koniec' ? 'Kontynuuj karierę' : 'Kariera'; }

  el('karieraBtn').addEventListener('click', otworz); el('rezygnujBtn').addEventListener('click', rezygnuj); odswiezPrzycisk();
  return {
    aktywna: () => !!(G.mecz && G.mecz.kariera), akcjeProgramu, koniecBiegu, wykluczony, esc, wyjdz,
    dalej: pokazZawody, poMeczu: koniecZawodow, get stan() { return K; }, set stan(k) { K = k; }, api: { zaloz, zacznij, dalejBezJazdy, akcja, zimowanie, podpisz, pokaz, wyd, mojMecz, jadeW, kup, naTorze, cenaSerwisu, CENY, doMojegoBiegu, koniecZawodow, wznowZawody }
  };
})();
