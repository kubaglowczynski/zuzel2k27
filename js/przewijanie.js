/* =====================================================================
   PASEK PRZEWIJANIA NA TELEFONIE
   Telefony chowają systemowy pasek, więc nie widać, że pod spodem jest
   coś jeszcze. Tu każdy przewijany ekran i lista dostaje własny, zawsze
   widoczny pasek, który można też chwycić palcem.
   ===================================================================== */
const Przewijanie = (() => {
  const CO = '#menu, .ekWrap, .karta, .kolKlubow, .karListy, .karTrof';
  if (!matchMedia('(pointer:coarse)').matches) return { odswiez() {} };
  document.documentElement.classList.add('dotykowe');
  const paski = new Map();
  let czeka = false;

  function nowy(e) {
    const p = document.createElement('div'), u = document.createElement('i');
    p.className = 'suwak'; p.setAttribute('aria-hidden', 'true'); p.append(u); document.body.append(p);
    let y0 = null, s0 = 0;
    p.addEventListener('pointerdown', z => {
      z.preventDefault(); p.setPointerCapture(z.pointerId);
      const r = u.getBoundingClientRect();
      // dotknięcie obok uchwytu przenosi go pod palec
      if (z.clientY < r.top || z.clientY > r.bottom) e.scrollTop = (z.clientY - p.getBoundingClientRect().top - r.height / 2) / droga(e, p, u);
      y0 = z.clientY; s0 = e.scrollTop; p.classList.add('trzyma');
    });
    p.addEventListener('pointermove', z => { if (y0 !== null) e.scrollTop = s0 + (z.clientY - y0) / droga(e, p, u); });
    const pusc = () => { y0 = null; p.classList.remove('trzyma'); };
    p.addEventListener('pointerup', pusc); p.addEventListener('pointercancel', pusc);
    return { p, u };
  }
  // ile pikseli uchwytu przypada na piksel treści
  const droga = (e, p, u) => Math.max(1, p.clientHeight - u.offsetHeight) / Math.max(1, e.scrollHeight - e.clientHeight);

  function rysuj() {
    czeka = false;
    const prawy = innerWidth - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bp')) || 0);
    for (const [e, x] of paski) if (!e.isConnected) { x.p.remove(); paski.delete(e); }
    const okno = document.querySelector('.zaslona:not([hidden])');               // pod otwartym oknem nie ma czego przewijać
    document.querySelectorAll(CO).forEach(e => {
      const jest = (!okno || okno.contains(e)) && e.clientHeight > 40 && e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY);
      let x = paski.get(e);
      if (!jest) { if (x) x.p.hidden = true; return; }
      if (!x) paski.set(e, x = nowy(e));
      const r = e.getBoundingClientRect(), gora = Math.max(r.top, 0) + 4, ek = e.parentElement.closest('.ekWrap'), st = ek && ek.querySelector(':scope > .przyciski');
      // przyklejone przyciski zasłaniają dół ekranu
      const dol = st && getComputedStyle(st).position === 'sticky' ? st.getBoundingClientRect().top : innerHeight, wys = Math.min(r.bottom, dol) - gora - 4;
      // lista wewnątrz przewijanego ekranu może wyjechać poza widok
      if (wys < 40) { x.p.hidden = true; return; }
      x.p.hidden = false;
      x.p.style.cssText = `top:${gora}px;height:${wys}px;left:${Math.min(r.right, prawy) - 18}px`;
      const uch = Math.max(30, wys * e.clientHeight / e.scrollHeight);
      x.u.style.height = uch + 'px';
      x.u.style.transform = `translateY(${(wys - uch) * e.scrollTop / (e.scrollHeight - e.clientHeight)}px)`;
    });
  }
  const odswiez = () => { if (!czeka) { czeka = true; requestAnimationFrame(rysuj); } };

  addEventListener('scroll', odswiez, true); addEventListener('resize', odswiez);
  addEventListener('toggle', odswiez, true);                                     // rozwijane sekcje <details>
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(odswiez);
  // Tylko ekrany menu. Panele w czasie jazdy zmieniają się co klatkę i nie mają czego przewijać.
  const ob = new MutationObserver(odswiez);
  document.querySelectorAll('#menu, .ekran, #wyniki, #jakPelny').forEach(e => ob.observe(e, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'aria-pressed'] }));
  odswiez();
  return { odswiez };
})();
