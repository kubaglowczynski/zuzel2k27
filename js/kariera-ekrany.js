/* =====================================================================
   EKRANY KARIERY — centrum, skrzynka, kalendarz, rozwój, tabele, garaż
   Tylko rysowanie i podpinanie przycisków. Stan i wszystkie zmiany są
   w js/kariera.js (A to jej zestaw czynności).
   ===================================================================== */

function KarieraEkrany(A) {
  const { zl, d1, d2, lm, TYPY, NAZWY, TYDZIEN, PLANY, CENY, TEAM } = A, { ZAWODY, KATEGORIE, opis, data } = Sezon;
  const KARTY = { tydzien: 'Centrum', skrzynka: 'Skrzynka', kalendarz: 'Kalendarz', rozwoj: 'Rozwój', tabela: 'Tabele', garaz: 'Garaż', historia: 'Kariera' };
  let karta = 'tydzien', list = null, mies = null, wyb = null, pod = 'liga', potw = '', uwaga = '', nowy = null;

  const bezp = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pasek = (n, v, op, kl) => `<div class="karPas ${kl || ''}"><span>${n}</span><i><b style="width:${clamp(v, 0, 100)}%"></b></i><em>${op ?? Math.round(v)}</em></div>`;
  const wstaw = h => { const w = el('karTresc'), y = w.scrollTop; w.innerHTML = h; w.classList.toggle('zRama', !!w.querySelector('.karKarty')); w.scrollTop = wstaw.gora ? 0 : y; wstaw.gora = false; };
  const kl = (sel, f) => el('karTresc').querySelectorAll(sel).forEach(e => { e.onclick = () => f(e.dataset.v, e); });
  const klik = (id, f) => { const e = el(id); if (e) e.onclick = f; };
  const przyc = (id, t, k = '', dis = false) => `<button id="${id}" class="opcja ${k}" ${dis ? 'disabled' : ''}>${t}</button>`;
  const kat = ev => A.ligowe(ev) ? 'liga' : ZAWODY[ev.t].kat, skrot = ev => ev.t === 'liga' ? 'LIGA' : ev.t === 'po' ? 'PO' : ZAWODY[ev.t].sk;
  const wiek = K => `${K.wiek} ${lm(K.wiek, 'rok', 'lata', 'lat')}`;

  /* ======================= RAMA ======================= */
  function pokaz(k) {
    const K = A.K; if (k) { if (k !== karta) wstaw.gora = true; karta = k; uwaga = ''; }
    if (K.etap === 'koniec') { koniec(); pokazEkran('kariera'); return; }
    const srodek = { tydzien: centrum, skrzynka, kalendarz, rozwoj, tabela, garaz, historia }[karta](), n = Poczta.nieczytane(K);
    wstaw(glowa() + `<div class="opcje karKarty">${Object.keys(KARTY).map(q => `<button class="opcja" data-v="${q}" aria-pressed="${q === karta}">${KARTY[q]}${q === 'skrzynka' && n ? ` <span class="karIle">${n}</span>` : ''}${q === 'rozwoj' && K.pr ? ` <span class="karIle">${K.pr}</span>` : ''}</button>`).join('')}</div>` + srodek + `<div class="przyciski">${przyc('karMenu', 'Zapisz i wyjdź')}</div>`);
    kl('.karKarty .opcja', v => { list = null; mies = wyb = null; potw = ''; pokaz(v); }); klik('karMenu', A.wyjdz); podepnij[karta] && podepnij[karta]();
    pokazEkran('kariera');
  }
  function glowa() {
    const K = A.K, k = A.mojKlub(), e = Rozwoj.etap(K.wiek);
    return `<div class="karGlowa"><div><h2>${bezp(K.imie)}</h2><p>${herb(k)}<b>${k.n}</b>${K.debiut ? '' : ', szkółka'} · ${LIGI[A.mojaLiga()]} · ${TYPY[K.typ].n.toLowerCase()}</p></div>
      <dl><div><dt>${opis(K.dzis, true)}</dt><dd>${data(K.dzis).getUTCFullYear()}</dd></div><div><dt>${wiek(K)}</dt><dd>${e.n}</dd></div><div><dt>Poziom</dt><dd>${K.lvl}</dd></div><div><dt>Konto</dt><dd class="kasa">${zl(K.kasa)}</dd></div></dl></div>`;
  }
  function liczby() {
    const K = A.K, t = A.naTorze(), b = K.st;
    return Object.keys(NAZWY).map(q => { const r = t[q] - Math.round(b[q]); return pasek(NAZWY[q], b[q], `${Math.round(b[q])}${r ? `<small class="${r > 0 ? 'plus' : 'minus'}">${r > 0 ? '+' : ''}${r}</small>` : ''}`); }).join('') +
      '<div class="karPrzerwa"></div>' + pasek('Kondycja', K.kond, null, K.kond < A.PROG.kond ? 'zle' : '') + pasek('Stan sprzętu', K.sprz.stan, null, K.sprz.stan < A.PROG.stan ? 'zle' : '') + (K.debiut ? pasek('Zaufanie trenera', K.zauf, null, K.zauf < 30 ? 'zle' : '') : '') + pasek('Popularność', K.pop) +
      (K.efekty.length ? `<p class="karSez">${K.efekty.map(e => `${e.n}: ${Object.keys(e.st).map(k => `${NAZWY[k].toLowerCase()} ${e.st[k] > 0 ? '+' : ''}${e.st[k]}`).join(', ')}, do ${opis(e.d)}`).join('<br>')}</p>` : '');
  }

  /* ======================= CENTRUM ======================= */
  function centrum() { const e = A.K.etap; return e === 'podsumowanie' ? podsumowanie() : e === 'oferty' ? oferty() : tydzien(); }
  // Opis zawodów i miejsca gracza w nich; używa go centrum i kalendarz.
  function opisZawodow(ev) {
    const K = A.K, kon = K.kontuzja > 0;
    if (A.ligowe(ev)) {
      const m = A.meczKlubu(ev), p2 = ev.t === 'po' && ev.n === 2 && A.mojaPara(ev), w1 = p2 && p2.w[0];
      if (!m) return ev.t === 'liga' ? 'Twoja drużyna w tej kolejce pauzuje.' : A.K.kolej.ekstraliga && (A.mojaPara(ev) || K.po[A.mojaLiga()][ev.e]) ? 'Twoja drużyna nie jedzie w tej fazie.' : ev.e === 3 ? 'Baraż między siódmą drużyną Ekstraligi a wicemistrzem 1. Ligi.' : 'Pary znane po poprzedniej fazie. Do półfinałów wchodzi pierwsza czwórka.';
      const r = A.klubK(m[0] === K.klub ? m[1] : m[0]), ja = K.kluby[K.klub].z.find(z => z.gracz);
      return `${m[0] === K.klub ? 'U siebie' : 'Na wyjeździe'} z drużyną ${herb(r)}<b>${r.n}</b>.` + (w1 ? ` Pierwszy mecz: ${klubPo(p2.b).sk} ${w1[0]}:${w1[1]} ${klubPo(p2.a).sk}.` : '') +
        (ev.byl ? '' : '<br>' + (!K.debiut ? 'Jesteś jeszcze w szkółce, więc ten mecz drużyna jedzie bez Ciebie.' : kon ? `Masz uraz. Pauza: ${K.kontuzja} ${lm(K.kontuzja, 'tydzień', 'tygodnie', 'tygodni')}.` : `Jedziesz z numerem ${ja.p + (m[0] === K.klub ? 8 : 0)}${ja.r === 'j' ? ' jako junior, trzy biegi w programie' : A.etap() === 'u24' ? ' jako zawodnik U24' : ''}. O biegach nominowanych decyduje trener.`));
    }
    const p = A.prawo(ev), Z = ZAWODY[ev.t];
    return Z.o + (ev.byl ? '' : `<br><span class="${p.ok ? 'plus' : 'karNie'}">${p.ok && kon ? 'Masz uraz i nie jedziesz.' : p.powod}</span>`);
  }
  const znak = (ev, moje) => `<span class="karZnak k-${kat(ev)}${moje ? '' : ' obce'}">${skrot(ev)}</span>`;
  function tydzien() {
    const K = A.K, ev = A.wyd(), moje = A.mojeZawody(ev), m = A.mojMecz(ev), kon = K.kontuzja > 0, pil = A.pilna(), dec = Poczta.decyzje(K).length;
    const guz = pil ? przyc('karDoPoczty', 'Najpierw odpowiedz na wiadomość', 'gl')
      : moje ? przyc('karNaZawody', m && kon ? 'Obejrzyj mecz' : m ? 'Jedź na mecz' : 'Jedź na zawody', 'gl') + przyc('karSam', 'Przesymuluj') + (m || ev.t === 'lic' ? '' : przyc('karOdpusc', 'Odpuść'))
        : przyc('karDalejT', 'Dalej', 'gl');
    const dalej = K.kal.slice(K.i + 1).filter(e => e.t === 'liga' ? A.mojMecz(e) : e.t !== 'po' && A.prawo(e).ok).slice(0, 5);
    const ak = `<h3>${K.akcja ? `W tym tygodniu: ${TYDZIEN[K.akcja].n.toLowerCase()}` : 'Zajęcie na ten tydzień'}</h3><div class="dtOpcje karAkcje">${Object.keys(TYDZIEN).map(k => { const a = TYDZIEN[k], nie = K.akcja || (a.st && (K.kond < 25 || kon)); return `<button class="opcja dtOpcja karAkcja" data-v="${k}" ${nie ? 'disabled' : ''} aria-pressed="${K.akcja === k}">${a.n}<small>${a.o}${a.st ? `, kondycja ${a.kond}` : ''}</small></button>`; }).join('')}</div>
      <p class="karSez karPlan">${K.akcja ? '' : K.plan === 'recznie' ? 'Plan: wybierasz co tydzień.' : `Gdy nic nie wybierzesz, zdecyduje plan „${PLANY[K.plan][0]}”.`} <button class="karLink" data-v="rozwoj">Zmień plan</button></p>`;
    return (dec && !pil ? `<button class="karPasekPoczty karLink" data-v="skrzynka">${dec} ${lm(dec, 'wiadomość czeka', 'wiadomości czekają', 'wiadomości czeka')} na decyzję</button>` : '') + `<div class="karUklad"><div>
      <div class="karWyd k-${kat(ev)}"><p class="karData">${opis(ev.d, true)} · ${KATEGORIE[kat(ev)]}</p><h3>${A.nazwaWyd(ev)}</h3><p>${opisZawodow(ev)}</p><div class="opcje">${guz}</div></div>
      ${ak}${dalej.length ? `<h3>Co dalej</h3><ul class="karDalejL">${dalej.map(e => `<li>${znak(e, true)}<span>${A.nazwaWyd(e)}</span><em>${opis(e.d, true)}</em></li>`).join('')}</ul>` : ''}
      <h3>Wieści</h3><ul class="karWiesci">${K.wiesci.slice(0, 8).map(w => `<li>${bezp(w.t)}</li>`).join('')}</ul></div>
      <div><h3>Forma</h3>${liczby()}<h3>Cele klubu</h3>${celeHtml()}${K.rywal ? `<h3>Rywal sezonu</h3><p class="karRywal"><span>Ty</span><b>${K.rywal.ja} : ${K.rywal.on}</b><span>${bezp(K.rywal.n)}</span></p>` : ''}
      <h3>Ostatnia kolejka</h3>${wynikiHtml()}${K.debiut ? `<h3>Twój sezon w lidze</h3><p class="karSez">${K.stat.m} ${lm(K.stat.m, 'mecz', 'mecze', 'meczów')}, ${K.stat.b} ${lm(K.stat.b, 'bieg', 'biegi', 'biegów')}, ${K.stat.p}+${K.stat.bon} pkt, średnia <b>${d2(A.srednia())}</b><br>Miejsca: ${K.stat.msc.map((x, i) => `${i + 1}. × ${x}`).join(', ')}, upadki ${K.stat.u}</p>` : ''}</div></div>`;
  }
  function celeHtml() {
    const K = A.K; if (!K.debiut) { const c = A.DO_DEBIUTU[A.mojaLiga()]; return `${pasek('Do debiutu', 100 * K.pokaz / c, `${Math.min(K.pokaz, c)}/${c}`)}<p class="karSez">Punkty z zawodów juniorów przybliżają debiut w lidze.</p>`; }
    return `<ul class="karCele">${K.cele.map(c => { const st = c.t === 'srednia' ? d2(A.srednia()) : c.t === 'zwyc' ? K.stat.msc[0] : (() => { const lg = A.mojaLiga(), i = Liga.tabela(A.wLidze(lg), K.liga[lg].mecze).findIndex(x => x.id === K.klub); return K.liga[lg].r ? `${i + 1}. miejsce` : '—'; })(); return `<li>${c.op}<em>teraz ${st} · premia ${zl(c.kasa)}</em></li>`; }).join('')}</ul>`;
  }
  const wynikiHtml = () => A.K.wyniki.length ? `<table class="kmTab">${A.K.wyniki.map(([g, h, a, b]) => `<tr class="${g === A.K.klub || h === A.K.klub ? 'ja' : ''}"><td>${klubPo(g).n}</td><td class="sm">${a}:${b}</td><td>${klubPo(h).n}</td></tr>`).join('')}</table>` : '<p class="karSez">Liga jeszcze nie ruszyła.</p>';
  const podepnij = {};
  podepnij.tydzien = () => {
    kl('.karAkcja', A.akcja); kl('.karLink', v => pokaz(v)); klik('karNaZawody', () => A.zacznij(false)); klik('karSam', () => A.zacznij(true)); klik('karDalejT', A.dalejBezJazdy); klik('karOdpusc', A.odpusc);
    klik('karDoPoczty', () => { list = pierwszaPilna(); pokaz('skrzynka'); }); klik('karZima', A.zimowanie);
    kl('.karPodpisz', v => A.podpisz(+v)); kl('.karNeg', v => { const [i, co] = v.split('|'); A.negocjuj(+i, co); }); klik('karKoniecKariery', () => { if (potw === 'koniec') A.zakoncz(); else { potw = 'koniec'; pokaz(); } });
  };
  const pierwszaPilna = () => { const w = Poczta.decyzje(A.K).sort((a, b) => (a.termin || 1e9) - (b.termin || 1e9))[0]; return w ? w.id : null; };

  /* ---------- podsumowanie i okno transferowe ---------- */
  function podsumowanie() {
    const K = A.K, p = K.pod, k = klubPo(K.klub), awans = p.ruch.find(r => r.id === K.klub), dec = Poczta.decyzje(K).length;
    return `<div class="karWyd k-liga"><p class="karData">Koniec sezonu ${K.rok}</p><h3>${k.n}: ${p.miejsce}. miejsce</h3><p>${LIGI[K.hist[K.hist.length - 1].lg]}${awans ? awans.w ? `, awans do ligi: ${LIGI[awans.na]}` : `, spadek do ligi: ${LIGI[awans.na]}` : ''}. Drużynowym mistrzem kraju zostaje ${klubPo(p.mistrz).n}.</p><div class="opcje">${dec ? przyc('karDoPoczty', `Skrzynka: ${dec} ${lm(dec, 'decyzja', 'decyzje', 'decyzji')}`) : ''}${przyc('karZima', 'Przejdź do okna transferowego', 'gl')}</div></div>
      <div class="dwieKol karDwie"><div><h3>Twój sezon</h3><p class="karSez">Średnia <b>${d2(p.srednia)}</b>, ${K.stat.b} ${lm(K.stat.b, 'bieg', 'biegi', 'biegów')} w lidze, ${K.stat.msc[0]} ${lm(K.stat.msc[0], 'wygrany', 'wygrane', 'wygranych')}<br>${p.trofea.length ? 'Trofea: ' + p.trofea.join(', ') : 'Bez trofeów w tym roku'}</p>${p.cel.length ? `<h3>Cele klubu</h3><ul class="karCele">${p.cel.map(c => `<li class="${c.ok ? 'tak' : 'nie'}">${c.op}<em>${c.ok ? 'wykonany, premia ' + zl(c.kasa) : 'niewykonany'}</em></li>`).join('')}</ul>` : ''}</div>
      <div><h3>Awanse i spadki</h3><ul class="karCele">${p.ruch.map(r => `<li>${klubPo(r.id).n}<em>${r.w ? 'awans' : 'spadek'}: ${LIGI[r.na]}</em></li>`).join('')}</ul></div></div>`;
  }
  const chec = c => c >= 8 ? 'bardzo chce' : c >= 2 ? 'zainteresowany' : 'waha się';
  function oferty() {
    const K = A.K, dec = A.zimoweDecyzje(), rola = K.wiek <= 21 ? 'junior' : K.wiek <= 24 ? 'zawodnik U24' : 'senior';
    return `<div class="karWyd k-liga"><p class="karData">Okno transferowe, 16–20 listopada ${K.rokOkna}</p><h3>${K.oferty[0].gotowa ? 'Umowa jest już podpisana' : 'Wybierz klub na następny sezon'}</h3><p>W ${K.rok} masz ${wiek(K)} i jedziesz jako ${rola}. Umowa obowiązuje jeden sezon. Z każdym klubem można raz ponegocjować.</p>${dec ? `<div class="opcje">${przyc('karDoPoczty', 'Najpierw odpowiedz na zaproszenie w skrzynce', 'gl')}</div>` : ''}</div>
      <div class="karOferty">${K.oferty.map((o, i) => { const k = klubPo(o.id); return `<div class="karOferta${o.nie ? ' wycof' : ''}"><h4>${herb(k)} ${k.n}</h4><p>${LIGI[o.lg]}${o.swoj ? ' · Twój klub' : ''} · tor ${k.dl} m<br>Klub: ${chec(o.chec)}</p><p>Za podpis <b>${zl(o.podpis)}</b><br>Za punkt <b>${zl(o.punkt)}</b></p>${o.odp ? `<p class="karOdp">${o.odp}</p>` : ''}<div class="opcje">${o.nie ? '' : `<button class="opcja gl karPodpisz" data-v="${i}" ${dec ? 'disabled' : ''}>${o.gotowa ? 'Zacznij sezon' : 'Podpisz'}</button>`}${o.neg || o.gotowa || o.nie ? '' : `<button class="opcja karNeg" data-v="${i}|punkt">Więcej za punkt</button><button class="opcja karNeg" data-v="${i}|podpis">Więcej za podpis</button>`}</div></div>`; }).join('')}</div>
      ${K.wiek >= 30 ? `<div class="opcje">${przyc('karKoniecKariery', potw === 'koniec' ? 'Na pewno? Tego nie da się cofnąć' : 'Zakończ karierę')}</div>` : ''}`;
  }

  /* ======================= SKRZYNKA ======================= */
  function skrzynka() {
    const K = A.K, P = K.poczta; if (!P.length) return '<p class="karSez">Skrzynka jest pusta.</p>';
    if (!P.some(w => w.id === list)) list = pierwszaPilna() || P[0].id;
    const w = P.find(q => q.id === list), t = Poczta.tresc(w, K), otw = Poczta.otwarta(w); A.przeczytaj(w.id);
    return `<div class="karPoczta"><ul class="karListy">${P.map(q => { const x = Poczta.tresc(q, K), o = Poczta.otwarta(q); return `<li><button class="karList${q.id === list ? ' wyb' : ''}${q.czyt ? '' : ' nowy'}" data-v="${q.id}"><b>${bezp(x.temat)}</b><span>${bezp(x.od)} · ${opis(q.d)}</span>${o ? '<em>do decyzji</em>' : ''}</button></li>`; }).join('')}</ul>
      <article class="karTekst"><p class="karData">${bezp(t.od)} · ${opis(w.d)}</p><h3>${bezp(t.temat)}</h3>${t.tresc.split('\n\n').map(a => `<p>${bezp(a)}</p>`).join('')}
      ${otw ? `<div class="karOdpowiedzi">${t.opcje.map((o, i) => `<button class="opcja karOdpBtn" data-v="${i}" ${o.moze ? '' : 'disabled'}>${bezp(o.t)}<small>${bezp(o.moze ? o.o : o.brak)}</small></button>`).join('')}</div>${w.termin ? `<p class="karSez">${w.termin > K.dzis ? `Odpowiedz do ${opis(w.termin)}.` : 'Odpowiedz przed następnymi zawodami.'}</p>` : ''}`
        : w.odp !== null ? `<p class="karWynik"><span>Twoja odpowiedź: ${bezp(t.opcje[w.odp].t)}.</span> ${bezp(w.wynik || '')}</p>` : ''}</article></div>`;
  }
  podepnij.skrzynka = () => {
    kl('.karList', v => { list = +v; pokaz(); const t = el('karTresc').querySelector('.karTekst'), l = el('karTresc').querySelector('.karListy'); if (t.offsetTop > l.offsetTop + 20 || t.getBoundingClientRect().top < 0) t.scrollIntoView({ block: 'start' }); });
    kl('.karOdpBtn', v => { A.odpowiedz(list, +v); pokaz(); });
  };

  /* ======================= KALENDARZ ======================= */
  function kalendarz() {
    const K = A.K, rok = data(K.kal[0].d).getUTCFullYear(), m0 = data(K.kal[0].d).getUTCMonth(), sez = K.etap === 'sezon', ost = 10;
    if (mies === null) mies = sez ? data(A.wyd().d).getUTCMonth() : 9;
    if (wyb === null || !K.kal[wyb]) wyb = sez ? K.i : K.kal.length - 1;
    const pierw = Sezon.dzien(rok, mies + 1, 1), ile = data(Sezon.dzien(rok, mies + 2, 1) - 1).getUTCDate(), pusto = Sezon.dzTyg(pierw), kom = [];
    for (let i = 0; i < pusto; i++) kom.push('<div class="pusty"></div>');
    for (let q = 0; q < ile; q++) {
      const d = pierw + q, ev = K.kal.map((e, i) => [e, i]).filter(([e]) => e.d === d);
      const okno = rok === K.rok && mies === 10 && q >= 15 && q < 20;
      kom.push(`<div class="${sez && d === A.wyd().d ? 'dzis' : ''}${ev.length ? '' : ' wolny'}"><s>${q + 1}</s>${ev.map(([e, i]) => {
        const moje = e.byl ? e.w && e.w.k && (!A.ligowe(e) || /pkt/.test(e.w.k)) : A.ligowe(e) ? !!A.mojMecz(e) : A.prawo(e).ok, m = e.t === 'liga' && A.meczKlubu(e), r = m && klubPo(m[0] === K.klub ? m[1] : m[0]).sk;
        return `<button class="karWpis k-${kat(e)}${moje ? '' : ' obce'}${e.byl ? ' byl' : ''}${i === wyb ? ' wyb' : ''}" data-v="${i}" aria-label="${bezp(A.nazwaWyd(e))}">${r || skrot(e)}${e.byl && e.w && e.w.k ? `<b>${e.w.k}</b>` : ''}</button>`;
      }).join('')}${okno ? '<span class="karOkno">okno</span>' : ''}</div>`);
    }
    const ev = K.kal[wyb], przed = sez && !ev.byl && wyb > K.i;
    return `<div class="karUklad karKalUkl"><div><div class="karMies"><button class="opcja" id="karMP" ${mies <= Math.min(2, m0) ? 'disabled' : ''} aria-label="Poprzedni miesiąc">‹</button><h3>${Sezon.MIESIACE[mies]} ${rok}</h3><button class="opcja" id="karMN" ${mies >= ost ? 'disabled' : ''} aria-label="Następny miesiąc">›</button></div>
      <div class="karSiatka">${['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'].map(x => `<i>${x}</i>`).join('')}${kom.join('')}</div>
      <p class="karLegenda">${Object.keys(KATEGORIE).map(k => `<span class="k-${k}"><i></i>${KATEGORIE[k]}</span>`).join('')}<span class="obce"><i></i>jadą inni</span></p></div>
      <div><div class="karWyd k-${kat(ev)}"><p class="karData">${opis(ev.d, true)} · ${KATEGORIE[kat(ev)]}</p><h3>${A.nazwaWyd(ev)}</h3><p>${opisZawodow(ev)}</p>${ev.w && ev.w.t ? `<p><b>${bezp(ev.w.t)}</b></p>` : ''}${przed ? `<div class="opcje">${przyc('karDoDnia', 'Symuluj do tego dnia', 'gl')}</div>` : ''}</div>
      ${uwaga ? `<p class="karInfo">${uwaga}</p>` : ''}<h3>Reszta sezonu</h3><p class="karSez">Symulacja rozgrywa Twoje zawody za Ciebie i prowadzi treningi według planu. Zatrzymuje się, gdy trzeba podjąć decyzję.</p>${sez ? `<div class="opcje">${przyc('karDoKonca', potw === 'kal' ? 'Na pewno? Cały sezon pojedzie bez Ciebie' : 'Symuluj do końca sezonu')}</div>` : ''}</div></div>`;
  }
  podepnij.kalendarz = () => {
    kl('.karWpis', v => { wyb = +v; potw = ''; pokaz(); }); klik('karMP', () => { mies--; pokaz(); }); klik('karMN', () => { mies++; pokaz(); });
    const sym = d => { const p = A.symulujDo(d); mies = wyb = null; potw = ''; if (A.K.etap !== 'sezon') { pokaz('tydzien'); return; } pokaz(); if (p) { uwaga = p; pokaz(); } };
    klik('karDoDnia', () => sym(A.K.kal[wyb].d)); klik('karDoKonca', () => { if (potw === 'kal') sym(1e9); else { potw = 'kal'; pokaz(); } });
  };

  /* ======================= ROZWÓJ ======================= */
  function rozwoj() {
    const K = A.K, e = Rozwoj.nrEtapu(K.wiek), prog = Rozwoj.naPoziom(K.lvl);
    const droga = Rozwoj.ETAPY.map((x, i) => `<section class="${i === e ? 'teraz' : i < e ? 'byl' : ''}"><h4>${x.n}<span>${x.do === 99 ? `od ${x.od} lat` : `${x.od}–${x.do} lat`}</span></h4><p>${x.o}</p><ul>${Rozwoj.DROGA.filter(d => d.e === i).map(d => `<li class="${K.kam[d.k] ? 'tak' : ''}"><b>${d.n}</b><span>${K.kam[d.k] || d.o}</span></li>`).join('')}</ul></section>`).join('');
    const drz = Rozwoj.SCIEZKI.map(g => { const n = Rozwoj.ile(K, g.id), b = Rozwoj.blokada(K, g.id); return `<section><h4>${g.n}<span>${n}/4</span></h4>${g.w.map((w, i) => i < n ? `<div class="karStop ma"><b>${w.n}</b><span>${w.o}</span></div>` : i === n ? `<button class="karStop nast" data-v="${g.id}" ${b ? 'disabled' : ''}><b>${w.n}</b><span>${w.o}</span><em>${b || `Wykup za ${Rozwoj.KOSZT[i]} ${lm(Rozwoj.KOSZT[i], 'punkt', 'punkty', 'punktów')}`}</em></button>` : `<div class="karStop"><b>${w.n}</b><span>${w.o}</span></div>`).join('')}</section>`; }).join('');
    return `<h3>Droga kariery</h3><div class="karDroga">${droga}</div>
      <h3>Drzewko rozwoju</h3><div class="karPR"><p>Punkty rozwoju: <b>${K.pr}</b></p>${pasek(`Poziom ${K.lvl}`, 100 * K.xp / prog, `${K.xp}/${prog}`)}<p class="karSez">Doświadczenie dają biegi, medale, cele klubu i kamienie milowe. Trzeci stopień otwiera się od 22 lat, czwarty od 25.</p></div><div class="karDrzewko">${drz}</div>
      <div class="dwieKol karDwie"><div><h3>Umiejętności</h3>${liczby()}</div><div><h3>Plan treningów</h3><p class="karSez">Działa w tygodniach, w których nic nie wybierzesz, i podczas symulacji. Przy zmęczeniu sam wstawia odpoczynek.</p><div class="dtOpcje karPlany">${Object.keys(PLANY).map(k => `<button class="opcja dtOpcja" data-v="${k}" aria-pressed="${K.plan === k}">${PLANY[k][0]}<small>${PLANY[k][1]}</small></button>`).join('')}</div></div></div>`;
  }
  podepnij.rozwoj = () => { kl('button.karStop', A.kupStopien); kl('.karPlany .opcja', v => A.ustaw('plan', v)); };

  /* ======================= TABELE ======================= */
  function tabelaLigi(lg) {
    const t = Liga.tabela(A.wLidze(lg), A.K.liga[lg].mecze);
    return `<table class="kmTab karTab"><caption>${LIGI[lg]}</caption><tr><th></th><th></th><th>M</th><th>Z</th><th>R</th><th>P</th><th>Bon</th><th>+/−</th><th>Pkt</th></tr>${t.map((x, i) => `<tr class="${x.id === A.K.klub ? 'ja' : ''}"><td class="nr">${i + 1}</td><td>${herb(klubPo(x.id))}${klubPo(x.id).n}</td><td>${x.m}</td><td>${x.z}</td><td>${x.r}</td><td>${x.p}</td><td>${x.bon}</td><td>${x.roz > 0 ? '+' : ''}${x.roz}</td><td class="sm">${x.pkt}</td></tr>`).join('')}</table>`;
  }
  const paryHtml = lg => { const K = A.K, P = [1, 2, 3].flatMap(e => (K.po[lg] || {})[e] || []); return P.length ? `<table class="kmTab">${P.map(p => { const w = Liga.wygranyPary(p), d = n => { const q = p.w[n]; return q ? (n ? q : [q[1], q[0]]).join(':') : '–'; }; return `<tr class="${p.a === K.klub || p.b === K.klub ? 'ja' : ''}"><td>${p.naz}</td><td>${klubPo(p.a).n} – ${klubPo(p.b).n}</td><td class="bg">${d(0)}, ${d(1)}</td><td class="sm">${w ? klubPo(w.w).sk : ''}</td></tr>`; }).join('')}</table>` : ''; };
  function najlepsi(lg) {
    const K = A.K, min = Math.max(3, K.liga[lg].r * 1.5), naz = {}; A.wLidze(lg).forEach(id => K.kluby[id].z.forEach(z => { naz[z.id] = [z, id]; }));
    const r = Object.entries(K.osoby).filter(([id, o]) => naz[id] && (o[0] >= min || id === 'ja')).map(([id, o]) => ({ id, sr: o[1] / o[0] })).sort((a, b) => b.sr - a.sr), ja = r.findIndex(x => x.id === 'ja'), wid = r.slice(0, 12); if (ja >= 12) wid.push(r[ja]);
    return r.length ? `<table class="kmTab"><caption>Średnie biegowe</caption>${wid.map(x => `<tr class="${x.id === 'ja' ? 'ja' : ''}"><td class="nr">${r.indexOf(x) + 1}</td><td>${bezp(naz[x.id][0].n)}</td><td class="bg">${klubPo(naz[x.id][1]).sk}</td><td class="sm">${d2(x.sr)}</td></tr>`).join('')}</table>` : '<h3>Średnie biegowe</h3><p class="karSez">Pojawią się po pierwszej kolejce.</p>';
  }
  // Skład klubu gracza: wiek, kategoria i kto doszedł zimą. Wiek liczy się rocznikowo, jak w przepisach.
  function skladHtml() {
    const K = A.K, min = 1, kat = w => w <= 21 ? 'Junior' : w <= 24 ? 'U24' : 'Senior', sr = id => { const o = K.osoby[id]; return o && o[0] >= min ? d2(o[1] / o[0]) : '–'; };
    const uw = (z, w) => z.gracz ? '' : z.nowy === 'junior' ? 'nowy w szkółce' : z.nowy ? 'od tego sezonu' : w === 22 ? 'pierwszy rok U24' : w === 25 ? 'pierwszy rok seniora' : w === 21 ? 'ostatni rok juniora' : w === 24 ? 'ostatni rok U24' : '';
    const wiersz = z => { const w = z.gracz ? K.wiek : z.w; return `<tr class="${z.gracz ? 'ja' : ''}"><td class="nr">${z.p || ''}</td><td>${bezp(z.n)}<small class="karUw">${uw(z, w)}</small></td><td>${w}</td><td>${kat(w)}</td><td>${z.gracz ? A.naTorze().s : z.s}</td><td class="sm">${sr(z.id)}</td></tr>`; };
    const tab = (n, l) => `<table class="kmTab karTab"><caption>${n}</caption><tr><th>Nr</th><th></th><th>Wiek</th><th>Kategoria</th><th>Siła</th><th>Średnia</th></tr>${l.map(wiersz).join('')}</table>`, k = K.kluby[K.klub];
    return `<div class="dwieKol karDwie karTabele"><div>${tab(klubPo(K.klub).n, k.z)}<p class="karSez">Numery 1–5 to podstawowy skład i ktoś w nim musi mieć najwyżej 24 lata. 6 i 7 to juniorzy, 8 rezerwa.</p></div><div>${tab('Szkółka', K.akad.filter(z => z.klub === K.klub).sort((a, b) => b.s - a.s))}<p class="karSez">Każdej zimy dochodzi ktoś nowy w wieku 16 lat. Najlepsi juniorzy przejmują numery 6 i 7.</p></div></div>`;
  }
  function grupaHtml(t) {
    const D = A.K.druz[t]; if (!D) return '';
    return `<table class="kmTab karTab"><caption>${ZAWODY[t].n}, Twoja grupa</caption><tr><th></th><th></th><th>T</th><th>Małe</th><th>Pkt</th></tr>${A.tabGrupy(t).map((x, i) => `<tr class="${x.id === D.klub ? 'ja' : ''}"><td class="nr">${i + 1}</td><td>${herb(klubPo(x.id))}${klubPo(x.id).n}</td><td>${x.m}</td><td>${x.mp}</td><td class="sm">${x.p}</td></tr>`).join('')}</table>${D.final ? `<p class="karSez">W finale: ${D.final.map(id => klubPo(id).n).join(', ')}.</p>` : '<p class="karSez">Za wygrany turniej 3 punkty, potem 2, 1 i 0. Zwycięzca grupy jedzie w finale.</p>'}`;
  }
  function cyklHtml(t) {
    const K = A.K, C = K.cykle[t], tab = A.tabCyklu(t), l = tab.length ? tab : C.stali.map(id => ({ id, p: 0 })), prog = { gp: 7, sec: 5 }[t];
    return `<table class="kmTab"><caption>${ZAWODY[t].n} ${K.rok}, po rundzie ${C.r} z ${C.ile}</caption>${l.length ? l.slice(0, 20).map((x, i) => `<tr class="${x.id === 'ja' ? 'ja' : ''}${prog === i + 1 ? ' karKreska' : ''}"><td class="nr">${i + 1}</td><td>${bezp(A.nazwisko(x.id))}</td><td class="sm">${x.p}</td></tr>`).join('') : '<tr><td>Stawka będzie znana po eliminacjach.</td></tr>'}</table>${prog ? `<p class="karSez">Kreska: kto zostaje w cyklu na następny rok.</p>` : ''}`;
  }
  function tabela() {
    const K = A.K, lg = A.mojaLiga(), sek = { liga: 'Liga', sklad: 'Skład' }, jun = K.wiek <= 21; if (K.druz.dmpj || K.druz.u24) sek.mlodz = jun ? 'Liga juniorów' : 'Liga U24'; if (jun) sek.sgp2 = 'Świat juniorów'; else { sek.imp = 'Mistrzostwa Polski'; sek.sec = 'Mistrzostwa Europy'; } sek.gp = 'Grand Prix';
    if (!sek[pod]) pod = 'liga';
    const tr = pod === 'liga' ? `<div class="dwieKol karDwie karTabele"><div>${tabelaLigi(lg)}${paryHtml(lg)}</div><div>${najlepsi(lg)}</div></div>${LIGI_KOLEJNO.filter(l => l !== lg).map(l => `<details><summary>${LIGI[l]}</summary>${tabelaLigi(l)}${paryHtml(l)}</details>`).join('')}`
      : pod === 'sklad' ? skladHtml() : pod === 'mlodz' ? `<div class="karWaskie">${grupaHtml('dmpj')}${grupaHtml('u24')}</div>` : `<div class="karWaskie">${cyklHtml(pod)}</div>`;
    return `<div class="opcje karPod">${Object.keys(sek).map(k => `<button class="opcja" data-v="${k}" aria-pressed="${k === pod}">${sek[k]}</button>`).join('')}</div>${tr}`;
  }
  podepnij.tabela = () => {
    kl('.karPod .opcja', v => { pod = v; pokaz(); });
    const p = el('karTresc').querySelector('.karPod'), w = p && p.querySelector('[aria-pressed="true"]');       // na telefonie pasek przewija się w bok
    if (w && p.scrollWidth > p.clientWidth) p.scrollLeft = w.offsetLeft - p.offsetLeft - (p.clientWidth - w.offsetWidth) / 2;
  };

  /* ======================= GARAŻ ======================= */
  function garaz() {
    const K = A.K, cz = (k, n, o) => { const p = K.sprz[k], c = A.cena(k); return `<div class="karWyd"><h3>${n}: poziom ${p} z 5</h3><p>${o}</p><div class="opcje">${c ? `<button class="opcja karKup" data-v="${k}" ${K.kasa < c ? 'disabled' : ''}>Poziom ${p + 1} za ${zl(c)}</button>` : '<p>Nic lepszego nie ma.</p>'}</div></div>`; };
    const c = A.cenaSerwisu(), bil = A.zSponsorow() - A.pensje();
    const lud = Object.keys(TEAM).map(k => { const t = TEAM[k], p = K.team[k]; return `<div class="karOsoba"><p><b>${t.n}</b>${p ? `, poziom ${p}, ${zl(t.c[p - 1])} na tydzień` : ', wolne miejsce'}<br><span>${t.o}</span></p><div class="opcje">${p < 3 ? `<button class="opcja karTeam" data-v="${k}|${p + 1}">${p ? 'Lepszy' : 'Zatrudnij'}: ${zl(t.c[p])}</button>` : ''}${p ? `<button class="opcja karTeam" data-v="${k}|${p - 1}">${p > 1 ? 'Tańszy' : 'Zwolnij'}</button>` : ''}</div></div>`; }).join('');
    return `<div class="dwieKol karDwie"><div>${cz('silnik', 'Silnik', 'Każdy poziom: start +2 i siła +0,5.')}${cz('rama', 'Rama i zawieszenie', 'Każdy poziom: ślizg +2 i siła +0,5.')}<div class="karWyd"><h3>Serwis: stan ${Math.round(K.sprz.stan)}</h3><p>Biegi i upadki zużywają sprzęt. Poniżej 60 motocykl traci siłę, start i ślizg.</p><div class="opcje">${c ? `<button class="opcja karKup" data-v="serwis" ${K.kasa < c ? 'disabled' : ''}>Pełny serwis za ${zl(c)}</button>` : '<p>Sprzęt jest jak nowy.</p>'}</div></div></div>
      <div><div class="karWyd"><h3>Ludzie</h3>${lud}</div><div class="karWyd"><h3>Pieniądze</h3><p>${K.umowa.punkt ? `Klub płaci <b>${zl(K.umowa.punkt)}</b> za punkt.` : 'Umowa ze szkółką: jeszcze bez wypłat za punkty.'}<br>${K.spon.length ? K.spon.map(s => `${s.n}: ${zl(s.tyg)} na tydzień${s.wyg ? ` i ${zl(s.wyg)} za wygrany bieg` : ''}`).join('<br>') : 'Nie masz sponsora. Pierwsza propozycja przychodzi przy popularności 10.'}<br>Co tydzień: <b>${bil >= 0 ? '+' : '−'}${zl(Math.abs(bil))}</b></p></div></div></div>`;
  }
  podepnij.garaz = () => { kl('.karKup', A.kup); kl('.karTeam', v => { const [k, p] = v.split('|'); A.zatrudnij(k, +p); }); };

  /* ======================= KARIERA ======================= */
  const histHtml = () => A.K.hist.length ? `<table class="kmTab karTab"><tr><th>Rok</th><th>Klub</th><th>Liga</th><th>Miejsce</th><th>Biegi</th><th>Średnia</th><th>Siła</th></tr>${A.K.hist.map(h => `<tr><td>${h.rok}</td><td>${klubPo(h.klub).n}</td><td>${LIGI[h.lg]}</td><td>${h.miejsce}.</td><td>${h.b}</td><td class="sm">${d2(h.sr)}</td><td>${h.s}</td></tr>`).join('')}</table>` : '<p class="karSez">Pierwszy sezon w toku.</p>';
  const trofHtml = () => A.K.trofea.length ? `<ul class="karCele karTrof">${A.K.trofea.slice().reverse().map(t => `<li>${t.t}<em>${t.rok}</em></li>`).join('')}</ul>` : '<p class="karSez">Gablota jest jeszcze pusta.</p>';
  const najHtml = () => { const n = Object.keys(ZAWODY).filter(t => A.K.naj[t]); return n.length ? `<table class="kmTab">${n.map(t => `<tr><td>${ZAWODY[t].n}</td><td class="bg">${A.K.naj[t].rok}</td><td class="sm">${A.K.naj[t].m}.</td></tr>`).join('')}</table>` : '<p class="karSez">Jeszcze żadnych startów.</p>'; };
  function historia() {
    const K = A.K, okna = K.etap === 'sezon' && K.debiut ? Sezon.okna(K.liga[A.mojaLiga()].kol.length, K.krotki).filter(k => k > K.liga[A.mojaLiga()].r) : [];
    return `<div class="dwieKol karDwie"><div><h3>Przebieg kariery</h3>${histHtml()}<h3>Najlepsze miejsca</h3>${najHtml()}</div><div><h3>Trofea</h3>${trofHtml()}
      <h3>Transfer</h3><p class="karSez">${okna.length ? `W tym sezonie okno otwiera się jeszcze po ${okna.map(k => k + '.').join(' i ')} kolejce.` : 'Następne okno w listopadzie.'}</p>${okna.length ? `<div class="opcje"><button class="opcja" id="karChce" aria-pressed="${K.chce}">${K.chce ? 'Menedżer szuka klubu' : 'Poproś menedżera o nowy klub'}</button></div>` : ''}
      <h3>Poziom trudności</h3><div class="opcje">${POZIOMY.map((p, i) => `<button class="opcja karPoziom" data-v="${i}" aria-pressed="${K.poziom === i}">${p.n}</button>`).join('')}</div><h3>Koniec</h3><div class="opcje">${przyc('karKoniecKariery', potw === 'koniec' ? 'Na pewno? Tego nie da się cofnąć' : 'Zakończ karierę')}</div></div></div>`;
  }
  podepnij.historia = () => { kl('.karPoziom', v => A.ustaw('poziom', +v)); klik('karChce', () => A.ustaw('chce', !A.K.chce)); klik('karKoniecKariery', () => { if (potw === 'koniec') A.zakoncz(); else { potw = 'koniec'; pokaz(); } }); };
  function koniec() {
    const K = A.K, b = K.hist.reduce((a, h) => a + h.b, 0), sr = b ? K.hist.reduce((a, h) => a + h.sr * h.b, 0) / b : 0; wstaw.gora = true;
    wstaw(`<h2>${bezp(K.imie)}: koniec kariery</h2><p class="ekPod">${K.hist.length} ${lm(K.hist.length, 'pełny sezon', 'pełne sezony', 'pełnych sezonów')}, ${b} ${lm(b, 'bieg', 'biegi', 'biegów')} w lidze, średnia ${d2(sr)}.</p><div class="dwieKol karDwie"><div>${histHtml()}<h3>Najlepsze miejsca</h3>${najHtml()}</div><div><h3>Trofea</h3>${trofHtml()}</div></div><div class="przyciski">${przyc('karNowa', 'Nowa kariera', 'gl')}${przyc('karMenu', 'Menu główne')}</div>`);
    klik('karNowa', () => { nowy = null; A.skasuj(); nowa(); }); klik('karMenu', A.wyjdz);
  }

  /* ======================= NOWA KARIERA ======================= */
  function nowa() {
    nowy = nowy || { imie: '', typ: 'startowiec', klub: 'kolejarz-opole', poziom: G.poziom, krotki: true };
    const op = (grupa, lista, war) => lista.map(([v, n, o]) => `<button class="opcja karWyb" data-v="${grupa}|${v}" aria-pressed="${String(war) === String(v)}">${n}<small>${o}</small></button>`).join('');
    const uw = { ekstraliga: 'długo w szkółce, mocni koledzy', '1liga': 'trudniejszy początek', '2liga': 'najszybszy debiut' };
    wstaw(`<h2>Nowa kariera</h2><p class="ekPod">Masz 16 lat i miejsce w szkółce. Najpierw licencja i zawody juniorów, potem liga, transfery, U24 i dorosły żużel aż po Grand Prix.</p>
      <label class="karPole">Imię i nazwisko<input id="karImie" maxlength="24" autocomplete="off" spellcheck="false" placeholder="np. Jan Kowalski" value="${bezp(nowy.imie)}"></label>
      <h3>Styl zawodnika</h3><div class="opcje">${op('typ', Object.keys(TYPY).map(k => [k, TYPY[k].n, TYPY[k].o]), nowy.typ)}</div>
      <h3>Szkółka</h3><div class="kolKlubow karKluby">${LIGI_KOLEJNO.slice().reverse().map(lg => `<div class="ligaNag">${LIGI[lg]} · ${uw[lg]}</div>` + KLUBY.filter(k => k.lg === lg).map(k => `<button class="klub karWyb${nowy.klub === k.id ? ' wybrany' : ''}" data-v="klub|${k.id}" style="--b1:${k.b1};--b2:${k.b2}">${herb(k)}<u>${k.n}</u><em>${k.dl} m</em></button>`).join('')).join('')}</div>
      <div class="dwieKol karDwie"><div><h3>Długość sezonu</h3><div class="opcje">${op('krotki', [[true, 'Krótki', '7 kolejek, 4 rundy Grand Prix'], [false, 'Pełny', '14 kolejek, 10 rund Grand Prix']], nowy.krotki)}</div></div><div><h3>Poziom</h3><div class="opcje">${op('poziom', POZIOMY.map((p, i) => [i, p.n, ['mocna asysta', 'lekka asysta', 'bez asysty'][i]]), nowy.poziom)}</div></div></div>
      <div class="przyciski">${przyc('karStart', 'Zapisz się do szkółki', 'gl')}${przyc('karMenu', 'Wróć')}</div>`);
    const lista = el('karTresc').querySelector('.karKluby'), wy = lista.querySelector('.wybrany'); lista.scrollTop = nowy.skrol ?? Math.max(0, wy.offsetTop - lista.offsetTop - 60);
    el('karImie').oninput = e => { nowy.imie = e.target.value; };
    kl('.karWyb', v => { const [g, x] = v.split('|'); nowy[g] = g === 'poziom' ? +x : g === 'krotki' ? x === 'true' : x; nowy.skrol = lista.scrollTop; nowa(); });
    klik('karStart', () => { const d = nowy; nowy = null; list = null; A.zaloz({ ...d, imie: d.imie.trim().replace(/\s+/g, ' ') || 'Jan Kowalski' }); pokaz('tydzien'); });
    klik('karMenu', A.wyjdz); pokazEkran('kariera');
  }

  /* ======================= ZAWODY ======================= */
  function zawody(m) {
    el('akcjaBiegu').innerHTML = el('karTresc').innerHTML = '';      // te same przyciski są na obu ekranach, stare nie mogą zostać
    if (m.turniej) { turniej(m); pokazEkran('kariera'); } else { rysujProgram(); pokazEkran('ekranProgramu'); }
    const t = document.querySelector('.ekran:not([hidden]) .wBieg.teraz');         // bieżący bieg ma być widać bez przewijania
    if (t) t.parentNode.scrollTop = t.offsetTop - t.parentNode.firstChild.offsetTop - t.parentNode.clientHeight / 2;
  }
  // Przyciski pod programem meczu i pod turniejem.
  function akcje(m) {
    const plan = A.mojNastepny(m), nz = m.turniej && m.program[m.bieg - 1] && m.program[m.bieg - 1].nazwa || `Bieg ${m.bieg}`;
    const b = m.skonczony ? [['karDalej', m.turniej ? 'Dalej' : 'Karta wyników', 'gl']]
      : m.mojNumer ? [['karJedz', `${nz}: jedziesz`, 'gl'], ['karJeden', 'Przesymuluj swój bieg', ''], ['karReszta', 'Przesymuluj wszystko', '']]
        : [['karDoMnie', plan ? `Do Twojego biegu (${plan})` : A.mozeJeszcze(m) ? 'Dalej' : 'Do końca zawodów', 'gl'], ['karJeden', `Pokaż ${nz.toLowerCase()}`, '']];
    return b.map(([id, t, k]) => przyc(id, t, k)).join('');
  }
  function podepnijZawody(m) {
    klik('karDalej', () => { if (m.turniej) A.koniecZawodow(); else { rysujKarte(); el('kmOpis').innerHTML += ' ' + A.bilans(m); el('kmMenu').textContent = 'Dalej'; pokazEkran('kartaMeczu'); } });
    klik('karJedz', () => planszaPrzedBiegiem()); klik('karDoMnie', A.doMojegoBiegu);
    klik('karJeden', () => { const nr = m.bieg; wynik(nr, A.szybki(m)); });
    klik('karReszta', () => { while (!m.skonczony) A.szybki(m); A.pokazZawody(); });
  }
  function akcjeProgramu(m) {
    el('programMenu').textContent = m.kariera ? 'Zapisz i wyjdź' : 'Przerwij mecz';
    if (!m.kariera) return;
    el('akcjaBiegu').innerHTML = akcje(m);
    const inf = (m.zmiany || []).slice(); if (m.bezGracza) inf.unshift('Masz uraz i oglądasz mecz z parku maszyn.');
    el('paskDecyzji').innerHTML = inf.length ? `<p class="karInfo">${inf.map(bezp).join('<br>')}</p>` : '';
    podepnijZawody(m);
  }
  const litera = w => w.tasma ? 'T' : w.wyk ? 'W' : w.upadek ? 'U' : w.pkt, skZaw = (m, n) => { const z = m.zaw[n - 1]; return m.druz ? m.druz[Turniej.druzyna(n)].sk : z.klub ? klubPo(z.klub).sk : z.kr; };
  function wynik(nr, kol) {
    const m = G.mecz;
    if (!m.turniej) pokazWynikBiegu(nr, kol, true);
    else {
      const b = m.program[nr - 1];
      el('wbTytul').textContent = b.nazwa || `Bieg ${nr}`;
      el('wbLista').innerHTML = b.wynik.map((w, i) => { const z = m.zaw[w.numer - 1], l = litera(w); return `<tr class="${z.gracz ? 'ja' : ''}"><td class="m">${i + 1}</td><td class="c"><i style="background:${KASK_KOL[Turniej.kask(m, b, w.numer)]}"></i></td><td>${bezp(z.n)}</td><td class="k">${skZaw(m, w.numer)}</td><td class="p">${typeof l === 'string' ? `<span class="upadekU">${l}</span>` : l}</td></tr>`; }).join('');
      const k = Turniej.klasyfikacja(m), mi = k.findIndex(x => x.zaw.gracz);
      el('wbWynik').innerHTML = m.typ === 'lic' ? '' : m.druz ? Turniej.druzyny(m).map(d => `${d.sk} <b>${d.pkt}</b>`).join(' · ') : mi >= 0 ? `Masz <b>${k[mi].pkt}</b> pkt, miejsce <b>${mi + 1}</b>` : '';
      pokazEkran('wynikBiegu');
    }
    el('wbKariera').textContent = m.nowosc || '';
  }
  function turniej(m) {
    const k = Turniej.klasyfikacja(m), kon = m.skonczony ? Turniej.wyniki(m) : null, lista = kon || k, dr = m.druz && Turniej.druzyny(m), Z = ZAWODY[m.typ], prog = m.zFinalem ? null : Z.aw && Z.aw[0];
    const w = m.program.map(b => { const g = m.zaw, t = b.nr === m.bieg; return `<div class="wBieg${t ? ' teraz' : ''}${b.wynik ? ' zrobiony' : ''}"><s>${b.nazwa ? b.nazwa.replace('Baraż ', 'B').replace('Finał', 'F').replace('Bieg egzaminacyjny', 'E') : b.nr}</s>${b.sklad ? b.sklad.map(n => { const y = b.wynik && b.wynik.find(x => x.numer === n); return `<span class="wZaw${g[n - 1].gracz ? ' toJa' : ''}"><i style="background:${KASK_KOL[Turniej.kask(m, b, n)]}"></i><u>${bezp(g[n - 1].n.split(' ').pop())}</u>${y ? `<b>${litera(y)}</b>` : ''}</span>`; }).join('') : `<em class="doUstal">${m.druz ? `${['czwarci', 'trzeci', 'drudzy', 'najlepsi'][b.nr - 17]} w drużynach` : 'obsada po biegach zasadniczych'}</em>`}</div>`; }).join('');
    const druz = dr ? `<table class="kmTab karDruz">${dr.map((d, i) => `<tr><td class="nr">${i + 1}</td><td><i style="background:${KASK_KOL['CNBZ'[d.i]]}"></i>${herb(d)}${d.n}</td><td class="sm">${d.pkt}</td></tr>`).join('')}</table>` : '';
    const osoby = `<table class="kmTab">${lista.map((x, i) => `<tr class="${x.zaw.gracz ? 'ja' : ''}${(m.zFinalem && !kon && (i === 1 || i === 9)) || prog === i + 1 ? ' karKreska' : ''}"><td class="nr">${i + 1}</td><td>${bezp(x.zaw.n)}</td><td class="bg">${m.typ === 'lic' ? '' : skZaw(m, x.numer)}</td><td class="bg">${x.biegi.join(',') || '—'}</td><td class="sm">${kon && x.cykl ? x.cykl : x.pkt}</td></tr>`).join('')}</table>`;
    wstaw.gora = true;
    wstaw(`<h2 class="tytulMeczu">${m.nazwa}</h2><p class="ekPod karSrodek">Tor: ${klubPo(m.gosp).m}, ${klubPo(m.gosp).dl} m${prog ? `. Awans: ${prog} najlepszych` : ''}</p>${m.typ === 'lic' ? `<p class="karInfo">${m.skonczony ? '' : Z.o}</p>` : ''}<div class="dwieKol karTurniej"><div class="program">${w}</div><div class="program">${druz}${osoby}</div></div><div class="przyciski">${akcje(m)}${przyc('karMenu', 'Zapisz i wyjdź')}</div>`);
    podepnijZawody(m); klik('karMenu', A.wyjdz);
  }

  return { pokaz, zawody, wynik, akcjeProgramu, nowa };
}
