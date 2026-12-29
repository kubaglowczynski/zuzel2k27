/* =====================================================================
   ANIMACJA ZAWODNIKA I MOTOCYKLA

   Fizyka mówi, gdzie jest motocykl i jak się ślizga. Ten plik odpowiada za
   to, jak żużlowiec na nim pracuje ciałem. Pozy odczytano z nagrania
   prawdziwego biegu; gra nie odtwarza jednak klipów, tylko MIESZA pozy na
   podstawie tego, co robi maszyna — dlatego ruch pasuje do każdej jazdy.

     spokoj   czeka przed startem, nogi na ziemi, rozgląda się
     tasma    zwinięty nad kierownicą, łokcie wysoko, głowa odwrócona do słupka
              taśmy po swojej stronie, prawa ręka grzeje manetkę
     start    puszcza sprzęgło, nogi wloką się po torze i szukają podnóżków
     prosta   siedzi z tyłu, ręce wyciągnięte
     wejscie  gaz zamknięty, lewa noga daleko w przód i do środka, głowa w łuk
     luk      głowa i lewy bark nad kierownicą, prawa noga wyciągnięta do tyłu
     wyjscie  unosi się z siodła i przenosi ciężar na tylne koło
     kolo     jedzie na tylnym kole: cofnięty, ręce wyprostowane, wzrok na torze
     meta     prostuje się; zwycięzca unosi rękę

   Każda wielkość dochodzi do celu przez tłumioną sprężynę, więc ciało ma
   bezwładność: spóźnia się za maszyną i lekko dobija.

   Układ motocykla: X w lewo, Y w górę, Z do przodu, zero na torze pod nim.
   ===================================================================== */
const Animacja = (() => {
  // bx,by,bz biodra · pochyl tułów w przód · bok tułów w lewo · skret barków
  // lokL,lokP łokcie (0 przy ciele, 1 wysoko na boki)
  // l*/p* stopy: x, z, y nad podnóżkiem lub h nad torem, gr = ile stopa stoi na torze
  // kolL rozchylenie lewego kolana · szybko = tempo sprężyn
  const POLA = ['bx', 'by', 'bz', 'pochyl', 'bok', 'skret', 'patrzY', 'lokL', 'lokP',
    'lx', 'lz', 'lh', 'lgr', 'px', 'pz', 'ph', 'pgr', 'kolL', 'kolP'];
  const P_X = 0.1225, P_Z = -0.154, P_Y = 0.301;                 // podnóżki z modelu
  const pozy = {
    //          bx    by    bz   pochyl  bok  skret patrzY lokL lokP   lx    lz    lh  lgr    px     pz    ph  pgr  kolL kolP
    spokoj:  [0.00, 0.87, -0.15, 0.46, 0.03, 0.00, 0.06, 0.25, 0.25, 0.25, -0.04, 0.10, 1, -0.24, -0.08, 0.10, 1, 0.30, 0.30],
    tasma:   [0.00, 0.86,  0.00, 1.22, 0.02, 0.00, 0.10, 1.00, 1.00, 0.23,  0.12, 0.10, 1, -0.22,  0.03, 0.11, 1, 0.25, 0.25],
    start:   [0.00, 0.89, -0.10, 0.96, 0.00, 0.00, 0.05, 0.85, 0.85, 0.30, -0.22, 0.15, 1, -0.24, -0.38, 0.18, 1, 0.30, 0.25],
    prosta:  [0.00, 0.885, -0.20, 0.58, 0.02, 0.00, 0.06, 0.35, 0.35, P_X, P_Z, 0.10, 0, -P_X, P_Z, 0.10, 0, 0.20, 0.16],
    wejscie: [0.06, 0.88, -0.12, 0.66, 0.20, 0.12, 0.08, 0.35, 0.45, 0.44, 0.42, 0.09, 1, -P_X, -0.18, 0.10, 0, 0.30, 0.10],
    luk:     [0.07, 0.92, -0.02, 0.98, 0.26, 0.00, 0.10, 0.75, 0.52, 0.38, 0.33, 0.09, 1, -P_X, -0.24, 0.10, 0, 0.34, 0.06],
    wyjscie: [0.02, 0.96, -0.19, 0.74, 0.06, 0.00, 0.04, 0.50, 0.45, 0.16, -0.06, 0.16, 0.25, -P_X, -0.20, 0.10, 0, 0.24, 0.10],
    kolo:    [0.00, 0.93, -0.27, 0.70, 0.00, 0.00, 0.10, 0.20, 0.20, P_X, P_Z, 0.10, 0, -P_X, P_Z, 0.10, 0, 0.34, 0.34],
    meta:    [0.00, 0.885, -0.19, 0.46, 0.02, 0.00, 0.02, 0.15, 0.15, P_X, P_Z, 0.10, 0, -P_X, P_Z, 0.10, 0, 0.22, 0.20],
    upadek:  [0.02, 0.77, -0.17, 0.86, 0.07, 0.00, 0.20, 0.30, 0.30, P_X, P_Z, 0.10, 0, -P_X, P_Z, 0.10, 0, 0.20, 0.16]
  };
  const NAZWY = Object.keys(pozy);
  /* Punkty, których trzyma się zawodnik. Domyślne pasują do zawodnika z brył;
     model podaje własne przez ustawKotwy (js/motocykl.js).
     but — o ile grubsza jest podeszwa, palce — o ile stopa ma stać bardziej płasko. */
  const KT = { podX: P_X, podY: P_Y, podZ: P_Z, chwX: 0.312, chwY: 1.078, chwZ: -0.0245, but: 0, palce: 0, os: 0.336 };   // os: wysokość osi kół, czyli promień koła
  const KT0 = Object.assign({}, KT), pozy0 = JSON.stringify(pozy);
  // bez argumentu wraca do punktów domyślnych (motocykl i zawodnik z brył)
  function ustawKotwy(k) {
    const p0 = JSON.parse(pozy0); for (const n of NAZWY) pozy[n] = p0[n];
    Object.assign(KT, KT0);
    if (!k) return;
    for (const n of NAZWY) for (const [ix, iz, zn] of [[9, 10, 1], [13, 14, -1]]) {
      const q = pozy[n]; if (q[ix] !== zn * KT.podX) continue;            // tylko stopy stojące na podnóżku
      q[ix] = zn * k.podX; q[iz] += k.podZ - KT.podZ;
    }
    for (const n in KT) if (k[n] !== undefined) KT[n] = k[n];
    for (const n in k.pozy || {}) for (const q in k.pozy[n]) pozy[n][POLA.indexOf(q)] = k.pozy[n][q];
  }
  // tempo [rad/s] i tłumienie: nogi reagują szybciej niż ciężki tułów
  const TEMPO = { bx: 8, by: 9, bz: 8, pochyl: 8.5, bok: 8, skret: 8, lx: 11, lz: 11, lgr: 12, px: 11, pz: 11, pgr: 12 };
  const TLUM = 0.74;
  const RAMIE = 0.50;                                            // zasięg wyprostowanej ręki

  function sprezyna(o, k, cel, tempo, tlum, dt) {
    const v = k + 'V';
    // podkroki: przy 20 kl./s jeden długi krok rozbujałby sprężynę
    const n = Math.max(1, Math.ceil(dt * tempo / 0.35)), h = dt / n;
    for (let i = 0; i < n; i++) {
      o[v] += (tempo * tempo * (cel - o[k]) - 2 * tlum * tempo * o[v]) * h;
      o[k] += o[v] * h;
    }
    return o[k];
  }

  function nowy(b) {
    const a = { swiezy: true, w: {}, t: b.id * 7.3, vPop: 0, ax: 0, gaz: 0, pamLuk: 0, faza: b.id * 1.7 };
    for (const k of POLA.concat('katW', 'skr', 'unies', 'zaw', 'pod', 'patrz', 'patrzR', 'wiwat')) { a[k] = 0; a[k + 'V'] = 0; }
    for (const n of NAZWY) a.w[n] = 0;
    return a;
  }

  // wagi poz z tego, co robi maszyna
  function wagi(b, a, dt, G) {
    const w = a.w, v = b.speed;
    for (const n of NAZWY) w[n] = 0;
    if (b.down > 0) { w.upadek = 1; return; }
    const lean = Math.max(0, -b.roll);
    const jedzie = smooth(clamp((v - 0.4) / 1.6, 0, 1));
    let reszta = 1;
    const wez = (n, ile) => { const x = reszta * clamp(ile, 0, 1); w[n] += x; reszta -= x; };
    if (jedzie < 1) {
      const gotow = G.faza === 'podTasma' || b.trzyma || (G.faza === 'jazda' && !b.finished) ? 1 : 0;
      wez(gotow ? 'tasma' : 'spokoj', 1 - jedzie);
    }
    if (b.kolo > 0) wez('kolo', smooth(clamp(b.kolo / 0.32, 0, 1)));
    const luk = smooth(clamp((lean - 0.30) / 0.38, 0, 1)) * clamp((v - 7) / 6, 0, 1);
    a.pamLuk = Math.max(luk, a.pamLuk - dt * 0.75);
    if (luk > 0) {
      // zamknięty gaz to rzucenie motocykla w łuk, otwarty — jazda na gazie w ślizgu
      const naGazie = smooth(clamp((a.gaz - 0.12) / 0.40, 0, 1));
      const x = reszta * luk; w.luk += x * naGazie; w.wejscie += x * (1 - naGazie); reszta -= x;
    }
    if (b.finished) wez('meta', 1);
    wez('start', 1 - smooth(clamp((v - 5) / 7, 0, 1)));
    wez('wyjscie', a.pamLuk * a.gaz * 1.1);
    w.prosta += reszta;
  }

  // wysokość toru pod punktem (x) w układzie przechylonego motocykla
  const naTorze = (x, h, sn, cs, spad) => (h - x * sn - spad * x) / cs;

  function krok(b, dt, G) {
    const a = b.anim || (b.anim = nowy(b));
    dt = Math.min(dt, 0.1);
    const v = b.speed, lezy = b.down > 0;
    a.t += dt;
    if (dt > 0) {
      const f = Math.min(1, dt * 6);
      a.ax += (clamp((v - a.vPop) / dt, -12, 12) - a.ax) * f; a.vPop = v;
      a.gaz += (clamp(b.thr, 0, 1) - a.gaz) * Math.min(1, dt * 7);
    }
    const t = a.t, szyb = clamp(v / 26, 0, 1);
    wagi(b, a, dt, G);
    const w = a.w, wLuku = w.luk + w.wejscie;

    /* ----- motocykl ----- */
    // W łuku maszyna stoi do kierunku jazdy bokiem, na filmie nawet o 40°.
    // Fizyka gry jedzie łagodniejszym ślizgiem, więc brakującą część dokłada obraz.
    const slizg = lezy ? 0 : b.slipAng * clamp((v - 3) / 5, 0, 1);
    const chce = -(0.50 * w.wejscie + 0.56 * w.luk + 0.16 * w.wyjscie);
    const doKat = lezy ? 0 : clamp(slizg - chce, 0, 0.34);
    // przednie koło patrzy tam, dokąd motocykl jedzie: stąd kontra w ślizgu
    const slizgW = slizg - a.katW;
    const kontra = clamp(Math.abs(slizgW) / 0.22, 0, 1) * clamp((v - 4) / 5, 0, 1);
    const drzy = lezy ? 0 : (Math.sin(t * 41 + a.faza) + 0.7 * Math.sin(t * 27.3)) * (0.006 * szyb + 0.012 * kontra);
    const stoi = w.spokoj + w.tasma;
    const doSkr = lezy ? b.steer : lerp(b.steer * (1 - 0.9 * stoi), clamp(slizgW * 0.92, -0.70, 0.70), kontra) + drzy
      + w.spokoj * 0.10 * Math.sin(t * 0.7 + a.faza);
    // Puszczone sprzęgło podrywa przód: koło idzie w górę i po chwili miękko opada.
    // Jak wysoko — zależy od siły napędu, jakości startu i ciężaru ciała (Shift).
    const odStartu = b.ruszylT === undefined ? 9 : G.t - b.ruszylT;
    const poderwij = odStartu > 1.1 ? 0 : (odStartu < 0.14 ? smooth(odStartu / 0.14) : 1 - smooth(clamp((odStartu - 0.26) / 0.50, 0, 1))) *
      clamp((b.fxPrev || 0) / 1300, 0, 1) * (0.125 * (b.zryw || 1) + (b.gracz && b.rideWeight < -0.5 ? 0.07 : 0));
    const doUnies = lezy ? 0 : clamp(Math.max(b.wheelie * 0.30 * (odStartu < 1.5 ? 0.4 : 1), poderwij) + 0.045 * w.wyjscie * a.gaz + 0.02 * w.start * a.gaz, 0, 0.30);
    // widelec: hamowanie silnikiem go ugina, gaz odciąża, nierówności wprawiają w ruch
    const muld = G.surf && v > 3 ? clamp(G.surf.bump(b.s, b.lat), 0, 1) : 0;
    const telep = (Math.sin(b.katKola * 1.9 + a.faza) + 0.6 * Math.sin(b.katKola * 3.1)) * (0.004 + 0.016 * muld) * szyb;
    const doZaw = lezy ? 0 : clamp(0.016 - a.ax * 0.0022 + telep, 0, 0.045);

    /* ----- zawodnik ----- */
    const cel = a.cel || (a.cel = {});
    for (let i = 0; i < POLA.length; i++) {
      let s = 0; for (const n of NAZWY) if (w[n]) s += w[n] * pozy[n][i];
      cel[POLA[i]] = s;
    }
    cel.patrzY += 0.85 * (b.kolo || 0);                  // głowa zostaje w poziomie, choć maszyna staje dęba
    // przeciążenie: gaz odrzuca tułów do tyłu, hamowanie silnikiem kładzie na kierownicę
    cel.pochyl -= clamp(a.ax / 9, -1, 1) * 0.10;
    cel.bz -= clamp(a.ax / 9, -1, 1) * 0.025;
    const ciezar = clamp(b.rideWeight || 0, -1, 1);
    if (b.gracz && ciezar < -0.5) { cel.bz -= 0.05; cel.pochyl -= 0.12; cel.by += 0.02; }      // Shift: ciężar do tyłu
    // w prawym przechyle (poprawki na prostej) ciało kontruje, zostając bliżej pionu
    if (!lezy && b.roll > 0) cel.bok += 0.35 * b.roll * (1 - stoi);
    // oddech i niecierpliwość pod taśmą
    cel.pochyl += (0.016 * Math.sin(t * 1.9 + a.faza)) * stoi + w.tasma * 0.030 * Math.sin(t * 3.1 + a.faza) * a.gaz;
    cel.bz += w.tasma * 0.012 * Math.sin(t * 2.3 + a.faza);
    // grzanie manetki: prawy łokieć schodzi z gazem, a tułów lekko się napina
    cel.lokP -= 0.45 * a.gaz * stoi; cel.pochyl += 0.035 * a.gaz * stoi;
    // widok z kasku: tułów nie może wejść przed obiektyw
    if (b.zKasku) { cel.pochyl = Math.min(cel.pochyl, 0.60); cel.bok *= 0.3; cel.bz = Math.min(cel.bz, -0.12); cel.by = Math.min(cel.by, 0.79); }

    // głowa: wzrok wyprzedza motocykl i biegnie wzdłuż toru
    let doPatrz = 0;
    if (stoi > 0.02) doPatrz += w.spokoj * 0.55 * Math.sin(t * 0.55 + a.faza) * clamp(1.6 * Math.abs(Math.sin(t * 0.31 + a.faza)) - 0.4, 0, 1)
      + w.tasma * 0.06 * Math.sin(t * 0.9 + a.faza);
    // Pod taśmą dwaj z lewej patrzą w lewo, dwaj z prawej w prawo: na słupek, przy
    // którym taśmę widać najwcześniej. Po puszczeniu sprzęgła wzrok wraca na tor.
    if (b.ruszylT === undefined) { const bok = b.lat < 0 ? 1 : -1; doPatrz += w.tasma * 1.0 * bok; cel.skret += w.tasma * 0.07 * bok; }
    if (v > 2 && !lezy) {
      const p = trackPos(b.s + clamp(v * 0.65, 5, 17));
      doPatrz += clamp(angWrap(Math.atan2(p.hx, p.hz) - b.psi - a.katW), -0.75, 0.75) * (1 - stoi);
    }
    const doPatrzR = lezy ? 0 : 0.62;                    // jaką część przechyłu odrabia szyja

    const zwyc = b.finished && !(b.kolo > 0.05) && !lezy && v > 4 && Math.abs(b.roll) < 0.42 &&
      G.bikes.every(q => q === b || !q.finished || q.finishT >= b.finishT) ? 1 : 0;

    // przełączenie na widok z kasku to cięcie, więc i tułów zmienia pozę bez przejścia
    if (a.kask !== !!b.zKasku) { a.kask = !!b.zKasku; for (const k of ['bx', 'by', 'bz', 'pochyl', 'bok']) { a[k] = cel[k]; a[k + 'V'] = 0; } }
    if (a.swiezy) {                                       // pierwszy kadr: bez dojazdu z zera
      a.swiezy = false;
      for (const k of POLA) a[k] = cel[k];
      a.katW = 0; a.skr = 0; a.patrz = doPatrz; a.patrzR = doPatrzR; a.vPop = v; a.ax = 0;
    } else if (dt > 0) {
      for (const k of POLA) sprezyna(a, k, cel[k], TEMPO[k] || 9, TLUM, dt);
      sprezyna(a, 'katW', doKat, 5.5, 0.9, dt);
      sprezyna(a, 'skr', clamp(doSkr, -0.72, 0.72), 17, 0.8, dt);
      if (a.kolo > 0.03 && !(b.kolo > 0.03)) a.zawV += 0.35;     // lądowanie po jeździe na kole
      a.kolo = b.kolo || 0;
      const wGorze = a.unies > 0.01;
      sprezyna(a, 'unies', doUnies, poderwij > 0 ? 15 : 10, 0.72, dt);
      if (wGorze && a.unies <= 0.01 && a.uniesV < -0.15) a.zawV -= a.uniesV * 0.5;       // koło siada: widelec dobija
      sprezyna(a, 'zaw', doZaw, 26, 0.45, dt);
      // tułów na siodle dobija na nierównościach z opóźnieniem
      sprezyna(a, 'pod', telep * 1.5 - (a.zaw - 0.016) * 0.35, 15, 0.35, dt);
      sprezyna(a, 'patrz', doPatrz, 7, 0.85, dt);
      sprezyna(a, 'patrzR', doPatrzR, 7, 0.9, dt);
      sprezyna(a, 'wiwat', zwyc, 6, 0.75, dt);
    }
    b.katW = a.katW;
  }

  /* Ustawienie motocykla na torze. Skręcone koło w przechylonej maszynie
     odrywałoby się od ziemi o kilka centymetrów, więc przód schodzi tak nisko,
     żeby opona dotykała toru; uniesienie koła dodaje się dopiero do tego. */
  const OSF_Z = 0.5425, WYS_Z = 0.2695, R_O = 0.035, TYL_Z = -0.672, ROZSTAW = 1.484;
  // o ile tor pod kołem leży wyżej niż pod środkiem motocykla: maszyna ustawiona
  // bokiem na pochylonym łuku ma koła na różnych wysokościach
  function roznica(b, wzdluz) {
    const p = trackPos(b.s), k = b.psi + b.katW;
    return surfaceY(b.s, b.lat + wzdluz * (Math.cos(k) * p.hx - Math.sin(k) * p.hz)) - surfaceY(b.s, b.lat);
  }
  function maszyna(b, u) {
    const OS_Y0 = KT.os, R_K = OS_Y0 - R_O, a = b.anim, fi = u.przechyl.rotation.z, cs = Math.max(0.5, Math.cos(fi)), sn = Math.sin(fi);
    u.przod.rotation.y = a.skr;
    u.przodK.position.set(0, u.przodKy + a.zaw * 0.857, u.przodKz - a.zaw * 0.514);   // wzdłuż goleni
    if (b.down > 0) { u.mot.position.set(0, -0.22, 0); u.mot.rotation.x = 0; return; }
    const ss = Math.sin(a.skr), oska = Math.cos(a.skr) * sn;
    const srodek = (WYS_Z * ss) * sn + (OS_Y0 + a.zaw * 0.857) * Math.cos(fi);
    const luz = srodek - R_K * Math.sqrt(Math.max(0, 1 - oska * oska)) - R_O;         // przerwa opona–tor
    const luzT = (OS_Y0 - R_K) * Math.cos(fi) - R_O;
    const hP = roznica(b, 0.79), hT = roznica(b, TYL_Z);
    const kat = clamp((luz - luzT - hP + hT) / cs / ROZSTAW, -0.14, 0.14) - Math.max(0, a.unies, b.kolo || 0);
    const wib = b.speed < 3 ? 0.0011 + 0.0016 * a.gaz : 0.0007;                         // jednocylindrowy silnik trzęsie ramą
    u.mot.rotation.x = kat;
    u.mot.position.set(wib * Math.sin(a.t * 113 + a.faza), TYL_Z * Math.sin(kat) + OS_Y0 * (1 - Math.cos(kat)) + (hT - luzT) / cs + wib * Math.sin(a.t * 97),
      TYL_Z * (1 - Math.cos(kat)) - OS_Y0 * Math.sin(kat));       // obrót wokół osi tylnego koła, które stoi w miejscu
  }

  // Końcowa poza dla kości i brył: jedna na klatkę, wspólna tablica.
  const D = {};
  function poza(b, fi) {
    const a = b.anim, lezy = b.down > 0;
    const cs = Math.max(0.55, Math.cos(fi)), sn = Math.sin(fi);
    const kat = b.model.userData.mot.rotation.x;
    D.bx = a.bx; D.by = a.by + a.pod; D.bz = a.bz;
    const c = Math.cos(a.skr), s = Math.sin(a.skr);
    D.glx = KT.chwX * c + KT.chwZ * s; D.glz = 0.5425 - KT.chwX * s + KT.chwZ * c;
    D.gpx = -KT.chwX * c + KT.chwZ * s; D.gpz = 0.5425 + KT.chwX * s + KT.chwZ * c;
    D.gly = D.gpy = KT.chwY;
    // Tułów pochyla się dodatkowo, gdy ręce nie sięgałyby manetek.
    let poch = a.pochyl;
    for (let i = 0; i < 4; i++) {
      let ux = Math.sin(a.bok), uy = Math.cos(poch), uz = Math.sin(poch);
      const n = Math.hypot(ux, uy, uz); ux /= n; uy /= n; uz /= n;
      D.ux = ux; D.uy = uy; D.uz = uz;
      const sx = D.bx + ux * 0.455, sy = D.by + uy * 0.455, sz = D.bz + uz * 0.455;
      const cT = Math.cos(a.skret) * 0.15, sT = Math.sin(a.skret) * 0.15;
      D.brx = sx; D.bry = sy; D.brz = sz;
      const dl = Math.hypot(D.glx - sx - cT, D.gly - sy, D.glz - sz + sT) * (a.wiwat > 0.3 ? 0 : 1);
      const dp = Math.hypot(D.gpx - sx + cT, D.gpy - sy, D.gpz - sz - sT);
      const brak = Math.max(dl, dp) - RAMIE;
      if (brak <= 0.002 || poch > 1.35) break;
      poch += brak * 1.9;
    }
    D.pochyl = poch; D.bok = a.bok; D.skret = a.skret; D.steer = a.skr;
    // Łokcie i kolana: kierunek, w którym zgina się staw.
    D.elx = 0.40 + 0.45 * a.lokL; D.ely = -0.45 + 0.95 * a.lokL; D.elz = -0.55 + 0.15 * a.lokL;
    D.epx = -0.40 - 0.45 * a.lokP; D.epy = -0.45 + 0.95 * a.lokP; D.epz = -0.55 + 0.15 * a.lokP;
    D.kolL = a.kolL; D.kolP = -a.kolP;
    // Stopy: na podnóżku albo na torze — wtedy wysokość wynika z przechyłu,
    // pochylenia toru i uniesienia przodu, więc but naprawdę sunie po ziemi.
    const spad = lezy ? 0 : (surfaceY(b.s, b.lat) - surfaceY(b.s, b.lat - 0.5)) / 0.5;
    const stopa = (x, z, h, gr) => lerp(KT.podY, clamp(naTorze(x, h + KT.but, sn, cs, spad) + z * Math.sin(kat) - b.model.userData.mot.position.y, 0.02, 0.72), clamp(gr, 0, 1));
    D.slx = a.lx; D.slz = a.lz; D.sly = stopa(a.lx, a.lz, a.lh, a.lgr);
    D.spx = a.px; D.spz = a.pz; D.spy = stopa(a.px, a.pz, a.ph, a.pgr);
    const tg = -sn / cs, gl = clamp(a.lgr, 0, 1), gp = clamp(a.pgr, 0, 1);
    D.tlx = 0.10 + 0.10 * gl; D.tly = lerp(-0.22, D.tlx * tg - 0.10, gl); D.tlz = 1;
    D.tpx = -0.08; D.tpy = lerp(-0.22, D.tpx * tg - 0.10, gp); D.tpz = 1;
    D.tly -= KT.palce; D.tpy -= KT.palce;
    // Głowa w układzie motocykla: patrzY w dół, patrz w bok, obr odrabia przechył.
    D.gp = a.patrzY; D.patrz = a.patrz; D.obr = -fi * a.patrzR;
    // Zwycięzca: lewa ręka puszcza kierownicę i idzie w górę.
    D.wiwat = clamp(a.wiwat, 0, 1);
    if (D.wiwat > 0.001) {
      const k = smooth(D.wiwat), m = 0.05 * Math.sin(a.t * 9);
      D.glx = lerp(D.glx, D.brx + 0.30, k); D.gly = lerp(D.gly, D.bry + 0.44 + m, k); D.glz = lerp(D.glz, D.brz + 0.06, k);
    }
    return D;
  }

  return { krok, maszyna, poza, pozy, ustawKotwy };
})();
