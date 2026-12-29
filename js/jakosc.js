/* =====================================================================
   JAKOŚĆ GRAFIKI

   Trzy poziomy szczegółów i tryb automatyczny. Wybór zapamiętujemy
   w przeglądarce, bo część ustawień (wygładzanie krawędzi, rozdzielczość
   tekstury toru) musi być znana, zanim powstanie kontekst WebGL.

   Tryb automatyczny:
   1. przy pierwszym uruchomieniu zgaduje poziom z karty graficznej,
      liczby rdzeni i pamięci,
   2. w trakcie jazdy mierzy czas klatki i gdy gra nie wyrabia, najpierw
      obniża rozdzielczość renderowania, a dopiero potem poziom szczegółów.
   ===================================================================== */

const Jakosc = (() => {
  const KLUCZ = 'zuzel3d.grafika';
  const POZIOMY = ['niska', 'srednia', 'wysoka'];

  // Wszystko, co zależy od poziomu, w jednym miejscu.
  const PARAM = {
    niska: {
      antialias: false, pikseleMax: 1, skalaMin: 0.55,
      cienie: false, cienMapa: 0, cienZasieg: 0, cienieMiekkie: false,
      kibice: 3400,
      grudy: 0.45,             // ułamek cząstek ziemi spod koła
      kurz: 0,                 // chmury kurzu za motocyklami
      poswiata: true, snopy: false, gwiazdy: 140,
      // motocykl i zawodnik: odmiana siatki, gęstość łuków, malowanie gracza i rywali w pikselach
      model3d: true, model: { odmiana: 'lekki', gestosc: 0.4, R: 1024, RR: 512 },
      torCo: 0.55, torW: 1024, torH: 128, aniz: 2,
      rozmycieKol: false, rozmycieHud: false,
      prosteMaterialy: true,   // oświetlenie liczone na wierzchołkach (Lambert) zamiast PBR na pikselach
      cienZawodnika: false
    },
    srednia: {
      antialias: false, pikseleMax: 1.5, skalaMin: 0.7,
      cienie: true, cienMapa: 1024, cienZasieg: 38, cienieMiekkie: false,
      kibice: 6500,
      grudy: 0.75, kurz: 140,
      poswiata: true, snopy: true, gwiazdy: 140,
      model3d: true, model: { odmiana: 'pelna', gestosc: 0.8, R: 2048, RR: 1024 },
      torCo: 0.36, torW: 2048, torH: 128, aniz: 4,
      rozmycieKol: true, rozmycieHud: false,
      prosteMaterialy: false, cienZawodnika: false
    },
    wysoka: {
      antialias: true, pikseleMax: 2, skalaMin: 0.75,
      cienie: true, cienMapa: 2048, cienZasieg: 46, cienieMiekkie: true,
      kibice: 8800,
      grudy: 1, kurz: 260,
      poswiata: true, snopy: true, gwiazdy: 140,
      model3d: true, model: { odmiana: 'pelna', gestosc: 1, R: 2048, RR: 1024 },
      torCo: 0.28, torW: 2048, torH: 256, aniz: 8,
      rozmycieKol: true, rozmycieHud: true,
      prosteMaterialy: false, cienZawodnika: true
    }
  };

  function czytaj() {
    try { return JSON.parse(localStorage.getItem(KLUCZ)) || {}; } catch (e) { return {}; }
  }
  function zapisz(o) {
    try { localStorage.setItem(KLUCZ, JSON.stringify(o)); } catch (e) { /* tryb prywatny */ }
  }

  // Zgadywanie sprzętu. Nazwa karty jest najlepszą wskazówką: renderowanie
  // programowe i stare zintegrowane układy dostają od razu niski poziom.
  function zgadnij() {
    let nazwa = '';
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!gl) return 'niska';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      nazwa = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    } catch (e) { return 'niska'; }
    const n = nazwa.toLowerCase();
    const rdzenie = navigator.hardwareConcurrency || 2;
    const pamiec = navigator.deviceMemory || 4;
    const dotyk = window.matchMedia && matchMedia('(pointer:coarse)').matches;
    if (/swiftshader|llvmpipe|softpipe|software|basic render|mesa offscreen/.test(n)) return 'niska';
    // Intel GMA/HD sprzed generacji Skylake, stare Radeony i GeForce'y z serii 8000–600
    if (/gma|hd graphics( [2-5]\d{3})?$|hd graphics [2-5]\d{3}|ironlake|sandybridge|ivybridge|haswell|mali-[4t]|adreno \(tm\) [2-4]|powervr|geforce [6-9]\d{3}|geforce gt [1-6]\d{2}\b|radeon hd [2-6]\d{3}/.test(n)) return 'niska';
    if (rdzenie <= 2 || pamiec <= 2) return 'niska';
    if (dotyk || rdzenie <= 4 || pamiec <= 4 || /intel|uhd|iris|mali|adreno|apple gpu/.test(n)) return 'srednia';
    return 'wysoka';
  }

  const zapis = czytaj();
  const J = {
    POZIOMY,
    auto: zapis.tryb ? zapis.tryb === 'auto' : true,
    poziom: POZIOMY.indexOf(zapis.poziom) >= 0 ? zapis.poziom : null,
    skala: 1,                  // dynamiczna rozdzielczość, mnożnik gęstości pikseli
    fps: 0, msKlatki: 16.7,
    // poziom, z jakim powstał kontekst WebGL — wygładzanie i tekstura toru
    // zmieniają się dopiero po przeładowaniu strony
    poczatkowy: null,
    get p() { return PARAM[this.poziom]; },
    get p0() { return PARAM[this.poczatkowy]; }
  };
  if (!J.poziom) J.poziom = zgadnij();
  J.poczatkowy = J.poziom;

  const sluchacze = [];
  J.naZmiane = f => sluchacze.push(f);
  J.ustaw = (tryb) => {
    // tryb: 'auto' | 'niska' | 'srednia' | 'wysoka'
    if (tryb === 'auto') { J.auto = true; J.poziom = zgadnij(); }
    else { J.auto = false; J.poziom = tryb; }
    J.skala = 1; probki.length = 0; spokoj = 0;
    zapisz({ tryb: J.auto ? 'auto' : 'reczny', poziom: J.poziom });
    sluchacze.forEach(f => f(J.poziom));
  };

  /* ---------- pomiar klatek i automatyczne dopasowanie ---------- */
  const probki = [];
  let spokoj = 0, odOstatniej = 0;
  // ms: czas ostatniej klatki; aktywnie: czy toczy się jazda (w menu nie mierzymy)
  J.pomiar = (ms, aktywnie) => {
    J.msKlatki += (ms - J.msKlatki) * 0.05;
    J.fps = 1000 / Math.max(J.msKlatki, 1);
    if (!aktywnie || ms > 250) return;          // przełączenie karty, pauza systemu
    probki.push(ms);
    odOstatniej += ms;
    if (probki.length < 90) return;
    const sr = probki.reduce((a, b) => a + b, 0) / probki.length;
    probki.length = 0;
    if (!J.auto || odOstatniej < 2500) return;
    const P = PARAM[J.poziom];
    if (sr > 24) {                               // poniżej ~42 kl/s
      spokoj = 0; odOstatniej = 0;
      if (J.skala > P.skalaMin + 0.01) {
        J.skala = Math.max(P.skalaMin, J.skala - (sr > 40 ? 0.2 : 0.1));
        sluchacze.forEach(f => f(J.poziom, 'skala'));
      } else {
        const i = POZIOMY.indexOf(J.poziom);
        if (i > 0) {
          J.poziom = POZIOMY[i - 1]; J.skala = 1;
          zapisz({ tryb: 'auto', poziom: J.poziom });
          sluchacze.forEach(f => f(J.poziom, 'poziom'));
        }
      }
    } else if (sr < 14 && J.skala < 1) {        // zapas mocy — oddajemy ostrość
      if (++spokoj >= 3) {
        spokoj = 0; odOstatniej = 0;
        J.skala = Math.min(1, J.skala + 0.1);
        sluchacze.forEach(f => f(J.poziom, 'skala'));
      }
    } else spokoj = 0;
  };

  // Rozmycie pod panelami HUD (backdrop-filter) zmusza przeglądarkę do
  // ponownego rozmywania obrazu 3D w każdej klatce — na słabym sprzęcie wyłączamy.
  J.stylStrony = () => {
    document.documentElement.classList.toggle('bezRozmycia', !J.p.rozmycieHud);
    document.documentElement.dataset.grafika = J.poziom;
  };
  return J;
})();
