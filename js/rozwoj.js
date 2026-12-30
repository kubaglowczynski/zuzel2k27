/* =====================================================================
   ROZWÓJ — etapy kariery, poziomy i drzewko umiejętności
   Trzy etapy jak w prawdziwym żużlu: junior (16–21), U24 (22–24), senior (od 25).
   Każdy etap otwiera inne zawody i kolejne stopnie drzewka.

   Same dane i obliczenia. Stan kariery (K) przychodzi z js/kariera.js.
   ===================================================================== */

const Rozwoj = (() => {
  const ETAPY = [
    { id: 'jun', n: 'Junior', od: 16, do: 21, o: 'Kaski, mistrzostwa Polski i świata juniorów, liga juniorów i pierwsze mecze w lidze.' },
    { id: 'u24', n: 'U24', od: 22, do: 24, o: 'Walka o miejsce wśród seniorów. Każdy klub musi mieć w składzie kogoś do 24 lat.' },
    { id: 'sen', n: 'Senior', od: 25, do: 99, o: 'Złoty Kask, mistrzostwa Polski, Europy i świata.' }
  ];
  const nrEtapu = wiek => ETAPY.findIndex(e => wiek <= e.do), etap = wiek => ETAPY[nrEtapu(wiek)];

  /* ---------- poziomy ---------- */
  // Doświadczenie dają biegi, medale i cele. Każdy poziom to jeden punkt rozwoju.
  const naPoziom = p => 400 + 100 * p;
  function dodaj(K, xp) {
    K.xp += Math.round(xp); let ile = 0;
    while (K.xp >= naPoziom(K.lvl)) { K.xp -= naPoziom(K.lvl); K.lvl++; K.pr++; ile++; }
    return ile;
  }

  /* ---------- drzewko: pięć ścieżek po cztery stopnie ---------- */
  // Stopnie 1–2 są dla każdego, trzeci od etapu U24, czwarty dla seniora.
  // st: co dodaje na torze; kiedy: 'waz' ważne biegi, 'obcy' obcy tor, 'ind' zawody indywidualne
  const KOSZT = [1, 1, 2, 3], OD_ETAPU = [0, 0, 1, 2];
  const SCIEZKI = [
    { id: 'start', n: 'Start', w: [
      { n: 'Czucie sprzęgła', o: 'Start +3', st: { st: 3 } },
      { n: 'Pierwszy łuk', o: 'Start +3, siła +1', st: { st: 3, s: 1 } },
      { n: 'Nerwy pod taśmą', o: 'W biegach nominowanych, barażach i finałach start +5', st: { st: 5 }, kiedy: 'waz' },
      { n: 'Król startu', o: 'Start +5', st: { st: 5 } }] },
    { id: 'jazda', n: 'Jazda', w: [
      { n: 'Pewny ślizg', o: 'Ślizg +3', st: { sl: 3 } },
      { n: 'Szeroka ścieżka', o: 'Czytanie toru +3, ślizg +1', st: { ct: 3, sl: 1 } },
      { n: 'Jazda pod bandą', o: 'Ślizg +3, siła +1', st: { sl: 3, s: 1 } },
      { n: 'Mistrz łuków', o: 'Siła +3', st: { s: 3 } }] },
    { id: 'glowa', n: 'Głowa', w: [
      { n: 'Oko do toru', o: 'Czytanie toru +3', st: { ct: 3 } },
      { n: 'Obce tory', o: 'Na wyjeździe siła +2', st: { s: 2 }, kiedy: 'obcy' },
      { n: 'Zimna krew', o: 'W biegach nominowanych, barażach i finałach siła +3', st: { s: 3 }, kiedy: 'waz' },
      { n: 'Turniejowy charakter', o: 'W zawodach indywidualnych siła i start +2', st: { s: 2, st: 2 }, kiedy: 'ind' }] },
    { id: 'cialo', n: 'Ciało', w: [
      { n: 'Wydolność', o: 'Biegi męczą o jedną czwartą mniej' },
      { n: 'Szybka regeneracja', o: 'Co tydzień wraca o 5 punktów kondycji więcej' },
      { n: 'Twarde kości', o: 'Kontuzje o połowę rzadsze' },
      { n: 'Długie lata', o: 'Forma zaczyna spadać trzy lata później' }] },
    { id: 'team', n: 'Team', w: [
      { n: 'Porządek w boksie', o: 'Sprzęt zużywa się o jedną trzecią wolniej' },
      { n: 'Ulubieniec trybun', o: 'Popularność rośnie o jedną trzecią szybciej' },
      { n: 'Twardy negocjator', o: 'Umowy i sponsorzy płacą o 15% więcej' },
      { n: 'Fabryczne wsparcie', o: 'Części o jedną czwartą tańsze, sprzęt nie traci poziomu przez zimę' }] }
  ];
  const ile = (K, id) => K.drz[id] || 0, ma = (K, id, st) => ile(K, id) >= st;
  // Czy następny stopień da się kupić: null, gdy tak, inaczej powód.
  function blokada(K, id) {
    const n = ile(K, id); if (n >= 4) return 'komplet';
    if (OD_ETAPU[n] > nrEtapu(K.wiek)) return `od ${ETAPY[OD_ETAPU[n]].od} lat`;
    return K.pr < KOSZT[n] ? `brakuje punktów (${KOSZT[n]})` : null;
  }
  function kup(K, id) { if (blokada(K, id)) return false; K.pr -= KOSZT[ile(K, id)]; K.drz[id] = ile(K, id) + 1; return true; }
  // Suma premii z drzewka na dany bieg.
  function premie(K, ctx = {}) {
    const p = { s: 0, st: 0, sl: 0, ct: 0 };
    for (const g of SCIEZKI) g.w.slice(0, ile(K, g.id)).forEach(w => { if (w.st && (!w.kiedy || ctx[w.kiedy])) for (const k in w.st) p[k] += w.st[k]; });
    return p;
  }

  /* ---------- droga kariery: kamienie milowe ---------- */
  // n: nazwa, o: co trzeba zrobić, klucz do K.kam (rok zdobycia)
  const DROGA = [
    { e: 0, k: 'lic', n: 'Licencja', o: 'Dojedź do mety na egzaminie' },
    { e: 0, k: 'debiut', n: 'Debiut w lidze', o: 'Zbieraj punkty w zawodach juniorów' },
    { e: 0, k: 'wygrana', n: 'Pierwszy wygrany bieg w lidze', o: 'Trójka przy nazwisku' },
    { e: 0, k: 'bk', n: 'Brązowy Kask', o: 'Podium, do 19 lat' },
    { e: 0, k: 'sk', n: 'Srebrny Kask', o: 'Podium, do 21 lat' },
    { e: 0, k: 'mimp', n: 'Mistrzostwa Polski juniorów', o: 'Podium finału' },
    { e: 0, k: 'sgp2', n: 'Mistrzostwa świata juniorów', o: 'Awans do cyklu' },
    { e: 1, k: 'sklad', n: 'Miejsce wśród seniorów', o: 'Umowa po 21. roku życia' },
    { e: 1, k: 'ekstra', n: 'Ekstraliga', o: 'Umowa z klubem najwyższej ligi' },
    { e: 1, k: 'kadra', n: 'Reprezentacja', o: 'Powołanie do drużyny narodowej' },
    { e: 1, k: 'sr2', n: 'Średnia 2,00 w Ekstralidze', o: 'Od tego wyniku zaprasza Grand Prix' },
    { e: 2, k: 'zk', n: 'Złoty Kask', o: 'Podium' },
    { e: 2, k: 'imp', n: 'Mistrzostwa Polski', o: 'Medal' },
    { e: 2, k: 'sec', n: 'Mistrzostwa Europy', o: 'Medal' },
    { e: 2, k: 'gp', n: 'Grand Prix', o: 'Zaproszenie albo awans' },
    { e: 2, k: 'gpm', n: 'Medal mistrzostw świata', o: 'Pierwsza trójka cyklu' },
    { e: 2, k: 'ms', n: 'Mistrzostwo świata', o: 'Wygrana w cyklu Grand Prix' }
  ];

  return { ETAPY, etap, nrEtapu, naPoziom, dodaj, SCIEZKI, KOSZT, OD_ETAPU, ile, ma, blokada, kup, premie, DROGA };
})();
