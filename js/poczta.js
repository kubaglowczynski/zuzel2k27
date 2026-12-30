/* =====================================================================
   POCZTA — skrzynka odbiorcza kariery: wiadomości, zaproszenia i decyzje
   Każdy rodzaj wiadomości to jeden wpis w SZABLONY: od kogo, temat, treść i
   ewentualne odpowiedzi. Odpowiedź wykonuje zmianę w karierze i zwraca zdanie,
   które zostaje pod wiadomością.

   W zapisie leżą tylko: rodzaj, dane i wybrana odpowiedź, a treść składa się
   na nowo. Nową wiadomość dodaje się, dopisując wpis tutaj.
   ===================================================================== */

const Poczta = (() => {
  const ILE = 60, zl = x => Math.round(x).toLocaleString('pl-PL') + ' zł', d2 = x => x.toFixed(2).replace('.', ',');
  // A to zestaw czynności kariery (js/kariera.js): zm() zmienia zaufanie, popularność, kasę itd.
  const SZABLONY = {
    /* ---- początek i etapy ---- */
    powitanie: { od: 'Szkółka', temat: d => `Witamy w klubie ${d.klub}`, tresc: () => 'Zaczynasz w szkółce. Najpierw egzamin na licencję, potem zawody juniorów: liga juniorów, Srebrny i Brązowy Kask, mistrzostwa Polski.\n\nTrener ligowej drużyny patrzy na punkty, które tam zbierasz. Gdy uzna, że pora, dostaniesz wiadomość o debiucie. Do końca sezonu to się stanie na pewno, a dobrymi wynikami możesz ten dzień przyspieszyć.' },
    licencja: { od: 'Polski Związek Motorowy', temat: () => 'Licencja przyznana', tresc: () => 'Egzamin zdany. Od dziś możesz startować w zawodach juniorów.' },
    licencjaNie: { od: 'Polski Związek Motorowy', temat: () => 'Egzamin do powtórki', tresc: d => `Tym razem bez mety. Kolejny termin: ${d.kiedy}. Na egzaminie nie trzeba wygrać, wystarczy spokojnie przejechać cztery okrążenia.` },
    debiut: { od: 'Trener', temat: () => 'Czas na debiut w lidze', tresc: d => `${d.szybko ? 'Punkty w zawodach juniorów mówią same za siebie.' : 'Pora sprawdzić Cię wśród seniorów.'} Chcę wstawić Cię do składu ligowego jako juniora. Trzy biegi w programie, a jeśli dobrze pojedziesz, także nominowane.\n\nZ debiutem przychodzi umowa zawodowa: ${zl(d.punkt)} za punkt.`,
      opcje: [{ t: 'Wchodzę do składu', o: 'debiut w najbliższej kolejce', f: A => { A.debiut(); return 'Trener wpisuje Cię do składu na najbliższy mecz.'; } },
        { t: 'Potrzebuję jeszcze trzech tygodni', o: 'dodatkowe treningi, debiut później', moze: K => !K.debiutOd, brak: 'drugi raz trener nie poczeka', f: A => { A.K.debiutOd = A.dzis() + 21; ['s', 'st', 'sl', 'ct'].forEach(k => A.rozwin(k, 0.7)); return 'Trener kiwa głową. Dostajesz trzy tygodnie indywidualnych treningów.'; } }] },
    etapU24: { od: 'Menedżer', temat: () => 'Koniec wieku juniora', tresc: d => `Masz 22 lata, więc zawody juniorów już za Tobą. Przez trzy sezony liczysz się jako zawodnik U24.\n\nDobra wiadomość: każdy klub musi mieć w podstawowym składzie kogoś do 24 lat, więc łatwiej o miejsce. ${d.eks ? 'Klub wystawia Cię też w Lidze U24.' : 'Liga U24 to rozgrywki klubów Ekstraligi, ale przyjmują też gości.'}\n\nW zawodach seniorów wystartujesz za wyniki: decyduje średnia biegowa w lidze z poprzedniego roku.` },
    etapSen: { od: 'Menedżer', temat: () => 'Od teraz senior', tresc: () => 'Kończysz 25 lat i wiek U24. Przepisy już Cię nie chronią: miejsce w składzie trzeba wywalczyć.\n\nZa to otwierają się wszystkie zawody seniorów. Eliminacje mistrzostw Polski są dla każdego, do Złotego Kasku zgłasza klub na podstawie średniej. Ze Złotego Kasku prowadzi droga do mistrzostw Europy i do Grand Prix.' },

    /* ---- zaproszenia ---- */
    nomSen: { od: 'Główna Komisja Sportu Żużlowego', temat: () => 'Nominacja do zawodów seniorów', tresc: d => `Twoja średnia ${d2(d.sr)} z poprzedniego sezonu wystarcza, żeby mimo młodego wieku jechać z seniorami: w Złotym Kasku i w eliminacjach mistrzostw Polski.\n\nTo dodatkowe zawody, więc i dodatkowe zmęczenie.`,
      opcje: [{ t: 'Przyjmuję nominację', o: 'Złoty Kask i eliminacje mistrzostw Polski', f: A => { A.K.nom.sen = true; return 'Jesteś na liście startowej.'; } }, { t: 'W tym roku skupiam się na lidze', o: 'zaufanie trenera +4', f: A => { A.zm({ zauf: 4 }); return 'Trener docenia, że klub jest na pierwszym miejscu.'; } }] },
    gpZapr: { od: 'Grand Prix', temat: d => `Zaproszenie do Grand Prix ${d.rok}`, tresc: d => `Średnia ${d2(d.sr)} w Ekstralidze to wynik, obok którego nie da się przejść obojętnie. Organizatorzy cyklu proponują Ci stałą dziką kartę na sezon ${d.rok}: ${d.ile} rund z najlepszymi na świecie.\n\nW cyklu zostaje siedmiu najlepszych, resztę czekają eliminacje.`,
      opcje: [{ t: 'Przyjmuję zaproszenie', o: `stałe miejsce w cyklu`, f: A => { A.K.gpNast = [...new Set([...(A.K.gpNast || []), 'ja'])]; A.zm({ pop: 6 }); A.kamien('gp'); return 'Witamy w Grand Prix.'; } }, { t: 'Jeszcze nie teraz', o: 'mniej jazdy, zaufanie trenera +5', f: A => { A.zm({ zauf: 5 }); return 'Miejsce dostaje ktoś inny. Kolejne zaproszenie trzeba będzie znów wyjeździć.'; } }] },
    gpDzika: { od: 'Grand Prix', temat: () => 'Dzika karta na jedną rundę', tresc: d => `Za tytuł w mistrzostwach świata juniorów dostajesz dziką kartę na rundę ${d.r}. Jeden wieczór, pięć biegów z najlepszymi na świecie. Nikt nie oczekuje wyniku, ale wszyscy będą patrzeć.`,
      opcje: [{ t: 'Jadę', o: 'start w jednej rundzie Grand Prix', f: (A, d) => { A.K.gpDzika = d.r; A.zm({ pop: 3 }); return 'Do zobaczenia pod taśmą.'; } }, { t: 'Za wcześnie', o: 'bez zmian', f: () => 'Dzika karta trafia do kogoś innego.' }] },
    awans: { od: 'Główna Komisja Sportu Żużlowego', temat: d => `Awans: ${d.dokad}`, tresc: d => `Zajmujesz ${d.miejsce}. miejsce w zawodach „${d.skad}” i masz miejsce dalej: ${d.dokad}${d.kiedy ? `, ${d.kiedy}` : ''}.` },
    gpAwans: { od: 'Grand Prix', temat: d => `Miejsce w Grand Prix ${d.rok}`, tresc: d => `${d.skad} Masz stałe miejsce w cyklu Grand Prix ${d.rok}.` },
    powolanie: { od: 'Trener reprezentacji', temat: d => `Powołanie: ${d.n}`, tresc: d => `Widzę Cię w czwórce na zawody „${d.n}” (${d.kiedy}). Rywale: ${d.rywale || 'trzy najlepsze reprezentacje'}. Jedziesz pięć biegów w barwach Polski.`,
      opcje: [{ t: 'To zaszczyt, przyjeżdżam', o: 'start w reprezentacji, popularność +2', f: (A, d) => { A.K.powolany[d.t] = true; A.zm({ pop: 2 }); A.kamien('kadra'); return 'Kevlar z orłem już czeka.'; } }, { t: 'Muszę odpocząć', o: 'kondycja +12, popularność −4', f: A => { A.zm({ kond: 12, pop: -4 }); return 'Trener reprezentacji przyjmuje to chłodno, kibice jeszcze chłodniej.'; } }] },
    u24gosc: { od: d => d.klub, temat: d => `Gościnnie w Lidze U24: ${d.klub}`, tresc: d => `Twój klub nie jedzie w Lidze U24, a nam brakuje zawodnika. Zapraszamy na ${d.ile} wtorkowych turniejów jako gościa. Dla Ciebie to dodatkowe biegi, dla nas okazja, żeby poznać Cię przed zimą.`,
      opcje: [{ t: 'Wchodzę w to', o: 'więcej jazdy, większa szansa na ofertę tego klubu', f: (A, d) => { A.gosc(d.id); return `Od teraz jeździsz w Lidze U24 dla klubu ${d.klub}.`; } }, { t: 'Zostaję przy swoim klubie', o: 'zaufanie trenera +3', f: A => { A.zm({ zauf: 3 }); return 'Rozumiemy. Powodzenia w sezonie.'; } }] },

    /* ---- klub ---- */
    trenerSlabo: { od: 'Trener', temat: () => 'Musimy porozmawiać', tresc: d => `Ostatnie mecze: ${d.pkt}. Stać Cię na więcej. Powiedz mi, w czym jest problem.`,
      opcje: [{ t: 'Biorę to na siebie', o: 'zaufanie +5, kondycja −8, dodatkowy trening', f: A => { A.zm({ zauf: 5, kond: -8 }); A.rozwin('s', 0.5); return 'Zostajesz po treningu godzinę dłużej. Trener to widzi.'; } },
        { t: 'Silnik nie ciągnie, muszę go przejrzeć', o: 'stan sprzętu +25, zaufanie −2', f: A => { A.zm({ stan: 25, zauf: -2 }); return 'Klubowy mechanik rozbiera silnik. Trener wolałby usłyszeć coś innego.'; } },
        { t: 'Potrzebuję przerwy', o: 'kondycja +25, zaufanie −5', f: A => { A.zm({ kond: 25, zauf: -5 }); return 'Dostajesz kilka wolnych dni.'; } }] },
    kapitan: { od: 'Trener', temat: () => 'Opaska kapitana', tresc: () => 'Drużyna potrzebuje kogoś, kto pociągnie ją w trudnym momencie. Chcę, żeby to była Twoja rola.\n\nKapitanowi wierzy się bardziej, ale też więcej się od niego wymaga: dobre i słabe mecze liczą się podwójnie.',
      opcje: [{ t: 'Przyjmuję', o: 'popularność +4, zaufanie zmienia się dwa razy szybciej', f: A => { A.K.kapitan = true; A.zm({ pop: 4 }); return 'Od następnego meczu prowadzisz drużynę.'; } }, { t: 'Wolę skupić się na jeździe', o: 'bez zmian', f: () => 'Trener szuka dalej.' }] },
    przedluzenie: { od: 'Prezes klubu', temat: () => 'Nowa umowa już teraz', tresc: d => `Nie chcemy czekać do listopada. Proponujemy umowę na kolejny sezon: ${zl(d.podpis)} za podpis i ${zl(d.punkt)} za punkt. Podpis oznacza, że zimą nie szukasz innego klubu.`,
      opcje: [{ t: 'Podpisuję', o: 'spokojna zima, zaufanie +8', f: (A, d) => { A.K.przedl = { punkt: d.punkt, podpis: d.podpis }; A.zm({ zauf: 8 }); return 'Umowa podpisana. Zostajesz na następny sezon.'; } }, { t: 'Poczekam na okno transferowe', o: 'wszystkie oferty w listopadzie', f: A => { A.zm({ zauf: -1 }); return 'Prezes przyjmuje to do wiadomości.'; } }] },
    transfer: { od: d => d.klub, temat: d => d.wyp ? `Wypożyczenie: ${d.klub}` : `Oferta w trakcie sezonu: ${d.klub}`, tresc: d => `Otwiera się okno transferowe i ${d.wyp ? 'chcemy wypożyczyć Cię do końca sezonu. U nas masz pewne miejsce i więcej biegów, a zimą wracasz do swojego klubu' : 'chcemy zobaczyć Cię w naszych barwach jeszcze w tym sezonie'}.\n\n${d.lg}, tor ${d.dl} m. Za podpis ${zl(d.podpis)}, za punkt ${zl(d.punkt)}.`,
      opcje: [{ t: 'Zmieniam klub', o: 'od najbliższej kolejki', f: (A, d) => { A.przenies(d.id, { punkt: d.punkt, podpis: d.podpis }, d.wyp); return 'Witamy na pokładzie. Reszta sezonu już w nowych barwach.'; } }, { t: 'Zostaję', o: 'zaufanie trenera +3', f: A => { A.zm({ zauf: 3 }); return 'Trener dowiaduje się o wszystkim i docenia lojalność.'; } }] },
    transferNie: { od: 'Menedżer', temat: () => 'Okno minęło bez ofert', tresc: () => 'Kilka klubów pytało o szczegóły, ale teraz nikt nie ma dla Ciebie miejsca. Wrócimy do tego w następnym oknie.' },
    zaleglosci: { od: 'Prezes klubu', temat: () => 'Opóźniona wypłata', tresc: d => `Sponsor nie zapłacił na czas i brakuje nam ${zl(d.kwota)} na Twoją wypłatę. Możemy oddać całość za kilka tygodni albo zapłacić część od razu.`,
      opcje: [{ t: 'Poczekam na całość', o: 'pieniądze później, zaufanie +4', f: (A, d) => { A.K.dlug = { kwota: d.kwota, d: A.dzis() + 35 }; A.zm({ zauf: 4, kasa: -d.kwota }); return 'Klub dziękuje za cierpliwość.'; } }, { t: 'Biorę połowę od ręki', o: 'druga połowa przepada', f: (A, d) => { A.zm({ kasa: -d.kwota / 2 }); return 'Pół kwoty jest na koncie, sprawa zamknięta.'; } }, { t: 'Żądam wszystkiego teraz', o: 'całość od razu, zaufanie −7', f: A => { A.zm({ zauf: -7 }); return 'Pieniądze się znalazły. Atmosfera w klubie jest gorsza.'; } }] },

    /* ---- pieniądze i sprzęt ---- */
    sponsor: { od: d => d.n, temat: () => 'Propozycja sponsorska', tresc: d => `Obserwujemy Twoje starty i chcemy mieć logo na Twoim kevlarze. Mamy dwa warianty umowy do końca sezonu.`,
      opcje: [{ t: d => `Stała kwota: ${zl(d.tyg)} co tydzień`, o: 'pewne pieniądze', f: (A, d) => { A.K.spon.push({ n: d.n, i: d.i, tyg: d.tyg, wyg: 0 }); return 'Umowa podpisana, pierwszy przelew w poniedziałek.'; } },
        { t: d => `${zl(d.tyg * 0.35)} co tydzień i ${zl(d.wyg)} za wygrany bieg w lidze`, o: 'opłaca się, gdy wygrywasz', f: (A, d) => { A.K.spon.push({ n: d.n, i: d.i, tyg: Math.round(d.tyg * 0.35), wyg: d.wyg }); return 'Umowa podpisana. Teraz trzeba wygrywać.'; } },
        { t: 'Dziękuję, nie', o: 'bez zmian', f: () => 'Rozumiemy. Może kiedyś wrócimy do rozmowy.' }] },
    tuner: { od: 'Tuner', temat: () => 'Nowy silnik do sprawdzenia', tresc: d => `Mam na stole silnik po zmianach. Na hamowni ciągnie jak wściekły, ale w zawodach nikt go jeszcze nie próbował. Za ${zl(d.cena)} pojedziesz na nim cztery tygodnie.`,
      opcje: [{ t: 'Biorę', o: 'zwykle siła i start +3, ale może też nie wypalić', f: (A, d) => { A.zm({ kasa: -d.cena }); if (Math.random() < 0.68) { A.efekt({ s: 3, st: 3 }, 28, 'Silnik od tunera'); return 'Pierwszy trening i wszystko jasne: ten silnik jedzie sam.'; } A.zm({ stan: -30 }); return 'Po dwóch okrążeniach dym i cisza. Trzeba składać stary silnik.'; } },
        { t: 'Weź kogoś innego na próby', o: 'bez zmian', f: () => 'Twoja sprawa. Kolejka jest długa.' }] },

    /* ---- media i kibice ---- */
    wywiad: { od: 'Redakcja', temat: d => d.dobry ? 'Wywiad po świetnym meczu' : 'Pytania po słabszym meczu', tresc: d => d.dobry ? `${d.pkt} punktów i brawa z trybun. Kibice pytają, na co Cię w tym sezonie stać.` : `Tylko ${d.pkt} pkt. Kibice pytają, co się dzieje.`,
      opcje: [{ t: 'Najważniejsza jest drużyna', o: 'zaufanie +4', f: A => { A.zm({ zauf: 4 }); return 'Trener wiesza wycinek w parku maszyn.'; } }, { t: 'Dopiero się rozkręcam', o: 'popularność +4, zaufanie −2', f: A => { A.zm({ pop: 4, zauf: -2 }); return 'Tytuł idzie na okładkę. W szatni jest trochę śmiechu.'; } },
        { t: 'Bez komentarza', o: 'kondycja +5', f: A => { A.zm({ kond: 5 }); return 'Masz wolny wieczór.'; } }] },
    kibice: { od: 'Klub kibica', temat: () => 'Turniej dla szpitala', tresc: () => 'Organizujemy w środę charytatywny wieczór z pokazową jazdą. Twoja obecność przyciągnie ludzi.',
      opcje: [{ t: 'Przyjadę', o: 'popularność +4, kondycja −10', f: A => { A.zm({ pop: 4, kond: -10 }); return 'Pełne trybuny i dobra zbiórka.'; } }, { t: 'Wyślę kevlar na licytację', o: 'popularność +1', f: A => { A.zm({ pop: 1 }); return 'Kevlar poszedł za ładną kwotę.'; } }] },
    rywal: { od: 'Redakcja', temat: d => `Rywal sezonu: ${d.n}`, tresc: d => `Podobny wiek, podobny poziom. W tym roku będziemy porównywać Was przy każdej okazji: Ty i ${d.n} (${d.klub}). Każdy wspólny bieg się liczy, a kto będzie wyżej częściej, wygrywa ten pojedynek.` },
    rywalKoniec: { od: 'Redakcja', temat: d => `Pojedynek sezonu: ${d.ja}:${d.on}`, tresc: d => `${d.n} i Ty: wspólne biegi kończą się wynikiem ${d.ja}:${d.on} ${d.ja > d.on ? 'dla Ciebie. Dostajesz 150 punktów doświadczenia i trochę rozgłosu.' : d.ja < d.on ? 'dla rywala. Za rok okazja do rewanżu.' : '. Remis.'}` },

    /* ---- zdrowie i życie ---- */
    powrot: { od: 'Lekarz', temat: d => `Uraz: ${d.co}`, tresc: d => `Zalecam ${d.tyg} ${d.tyg === 1 ? 'tydzień' : d.tyg < 5 ? 'tygodnie' : 'tygodni'} przerwy. Da się wrócić wcześniej, ale to ryzyko.`,
      opcje: [{ t: 'Leczę się do końca', o: 'pełny powrót, kondycja +15', f: A => { A.zm({ kond: 15 }); return 'Rozsądna decyzja. Rehabilitacja od jutra.'; } }, { t: 'Skracam przerwę o połowę', o: 'przez trzy tygodnie siła −4', f: A => { A.K.kontuzja = Math.max(1, Math.ceil(A.K.kontuzja / 2)); A.efekt({ s: -4, st: -2 }, 28, 'Niedoleczony uraz'); return 'Wracasz szybciej, z blokadą i zaciśniętymi zębami.'; } }] },
    matura: { od: 'Szkoła', temat: () => 'Zbliża się matura', tresc: () => 'Egzaminy wypadają w środku sezonu. Nauka zabierze trochę treningów, ale spokojna głowa też jest coś warta.',
      opcje: [{ t: 'Uczę się', o: 'czytanie toru +1,5, kondycja +10, zaufanie −2', f: A => { A.rozwin('ct', 1.5, true); A.zm({ kond: 10, zauf: -2 }); return 'Zdane. Jeden stres mniej.'; } }, { t: 'Trenuję, maturę zdam przy okazji', o: 'siła +1, kondycja −10', f: A => { A.rozwin('s', 1, true); A.zm({ kond: -10 }); return 'Jakoś poszło. Było nerwowo.'; } }] },
    oboz: { od: 'Menedżer', temat: () => 'Przygotowania do sezonu', tresc: d => 'Zostało kilka tygodni do startu. Gdzie się przygotowujesz?',
      opcje: [{ t: d => `Tor na południu Europy (${zl(d.c1)})`, o: 'start i ślizg +2', f: (A, d) => { A.zm({ kasa: -d.c1 }); A.rozwin('st', 2, true); A.rozwin('sl', 2, true); return 'Dwa tygodnie jazdy, gdy inni patrzyli na śnieg.'; }, moze: (K, d) => K.kasa >= d.c1 },
        { t: d => `Góry i siłownia (${zl(d.c2)})`, o: 'siła +2', f: (A, d) => { A.zm({ kasa: -d.c2 }); A.rozwin('s', 2, true); return 'Nogi bolą, ale motocykl lżejszy.'; }, moze: (K, d) => K.kasa >= d.c2 },
        { t: 'Trening w domu', o: 'za darmo, czytanie toru +0,5', f: A => { A.rozwin('ct', 0.5, true); return 'Spokojna zima z nagraniami biegów.'; } }] },
    zima: { od: 'Menedżer', temat: d => `Listopad ${d.rok}: okno transferowe`, tresc: d => `Sezon za nami: średnia ${d2(d.sr)}. ${d.ofert ? `Na stole leży ${d.ofert} ${d.ofert === 1 ? 'oferta' : d.ofert < 5 ? 'oferty' : 'ofert'}. Znajdziesz je w zakładce Centrum, tam też możesz raz ponegocjować z każdym klubem.` : 'Umowa na kolejny sezon jest już podpisana.'}` }
  };

  const wart = (x, d) => typeof x === 'function' ? x(d) : x;
  function wyslij(K, typ, dane = {}, d, termin) {
    K.poczta.unshift({ id: ++K.licz, typ, dane, d, termin: termin || null, czyt: false, odp: null });
    // najstarsze załatwione wiadomości wypadają, decyzje czekają zawsze
    while (K.poczta.length > ILE) { const i = K.poczta.map((w, q) => q).reverse().find(q => !otwarta(K.poczta[q])); K.poczta.splice(i, 1); }
  }
  const otwarta = w => !!SZABLONY[w.typ].opcje && w.odp === null;
  function tresc(w, K) {
    const s = SZABLONY[w.typ];
    return { od: wart(s.od, w.dane), temat: s.temat(w.dane), tresc: s.tresc(w.dane), opcje: (s.opcje || []).map(o => ({ t: wart(o.t, w.dane), o: o.o, moze: !o.moze || o.moze(K, w.dane), brak: o.brak || 'za mało pieniędzy' })) };
  }
  function odpowiedz(A, id, i) {
    const w = A.K.poczta.find(q => q.id === id); if (!w || !otwarta(w)) return false;
    const o = SZABLONY[w.typ].opcje[i]; if (!o || (o.moze && !o.moze(A.K, w.dane))) return false;
    w.odp = i; w.czyt = true; w.wynik = o.f(A, w.dane); return true;
  }
  const nieczytane = K => K.poczta.filter(w => !w.czyt || otwarta(w)).length, decyzje = K => K.poczta.filter(otwarta);
  // Decyzje, na które trzeba odpowiedzieć, zanim kalendarz przejdzie do dnia d.
  const pilne = (K, d) => K.poczta.filter(w => otwarta(w) && w.termin !== null && w.termin <= d);

  return { SZABLONY, wyslij, tresc, odpowiedz, otwarta, nieczytane, decyzje, pilne };
})();
