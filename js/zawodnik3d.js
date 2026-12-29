/* =====================================================================
   ZAWODNIK Z MODELU glTF

   Zastępuje zawodnika składanego z brył. Model wczytujemy RAZ, a potem
   klonujemy go dla każdego motocykla — każdy klon dostaje własny szkielet
   i własną teksturę kevlaru w barwach klubu.

   Pozowanie korzysta z tych samych punktów, które gra liczyła dotąd dla
   zawodnika z walców: biodra na siodle, kierunek tułowia, manetki
   (obracające się razem z kierownicą) i podnóżki. Dzięki temu zachowanie
   w ślizgu, przechyle i przy upadku zostaje bez zmian.

   Wszystko liczone jest w przestrzeni ŚWIATA, bo kości mają w niej swoje
   macierze — cele podawane w układzie motocykla przeliczamy na świat.
   ===================================================================== */

const Zawodnik3D = {
  gotowy: false, blad: null, baza: null,

  wczytaj(sciezkaModelu, fakturaPNG, normalnaPNG) {
    return wczytajZawodnika(sciezkaModelu, fakturaPNG, normalnaPNG)
      .then(z => { this.baza = z; this.gotowy = true; return z; })
      .catch(e => { this.blad = e && e.message ? e.message : String(e); throw e; });
  },

  // Klon dla jednego motocykla. rodzic to grupa motocykla, więc zawodnik
  // jeździ razem z maszyną bez żadnego dodatkowego przeliczania.
  stworz(rodzic, opcje) {
    if (!this.gotowy || !THREE.SkeletonUtils) return null;
    const klon = THREE.SkeletonUtils.clone(this.baza.scena);
    klon.scale.setScalar(this.baza.skala);
    let siatka = null;
    klon.traverse(o => { if (o.isSkinnedMesh) siatka = o; });
    if (!siatka) return null;
    siatka.frustumCulled = false;      // szkielet psuje wyliczoną kulę otaczającą
    siatka.material = new THREE.MeshStandardMaterial({
      map: this.baza.tekstura(opcje),
      normalMap: this.baza.mapaNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.62, metalness: 0.0, skinning: true
    });
    rodzic.add(klon);
    const K = {};
    siatka.skeleton.bones.forEach(b => K[bezPrzedrostka(b.name)] = b);
    const z = { klon, siatka, K, spoczynek: null };
    // Palce zaciskamy RAZ, przy budowie. W biegu nie zmieniają układu, a
    // liczenie ich sześćdziesiąt razy na klatkę byłoby marnotrawstwem.
    rodzic.updateMatrixWorld(true);
    zacisnij(z, 'Left'); zacisnij(z, 'Right');
    z.spoczynek = siatka.skeleton.bones.map(b => b.quaternion.clone());
    return z;
  },

  usun(rodzic, z) {
    if (!z) return;
    rodzic.remove(z.klon);
    if (z.siatka.material.map) z.siatka.material.map.dispose();
    z.siatka.material.dispose();
  },

  pozuj(z, rodzic, d) { pozujModel(z, rodzic, d); }
};

/* ---------- narzędzia obrotu w przestrzeni świata ---------- */
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();

function obrocWSwiecie(kosc, os, kat) {
  if (!kosc || !kosc.parent) return;
  const qP = kosc.parent.getWorldQuaternion(_q1).invert();
  const qW = kosc.getWorldQuaternion(_q2);
  kosc.quaternion.copy(qP.multiply(_q3.setFromAxisAngle(os, kat)).multiply(qW));
  kosc.updateWorldMatrix(false, true);
}

// Kości Mixamo mają oś wzdłuż lokalnego +Y — kierujemy ją na zadany punkt.
function celujKosc(kosc, cel) {
  if (!kosc || !kosc.parent) return;
  kosc.updateWorldMatrix(true, false);
  const poz = _v1.setFromMatrixPosition(kosc.matrixWorld);
  const kier = _v2.copy(cel).sub(poz);
  if (kier.lengthSq() < 1e-10) return;
  kier.normalize();
  const qW = kosc.getWorldQuaternion(_q1).clone();
  const os = _v3.set(0, 1, 0).applyQuaternion(qW).normalize();
  const nowy = _q2.setFromUnitVectors(os, kier).multiply(qW);
  const qP = kosc.parent.getWorldQuaternion(_q3).invert();
  kosc.quaternion.copy(qP.multiply(nowy));
  kosc.updateWorldMatrix(false, true);
}

function ikDwie(gorna, dolna, koniec, cel, biegun) {
  if (!gorna || !dolna || !koniec) return;
  gorna.updateWorldMatrix(true, false);
  dolna.updateWorldMatrix(true, false);
  koniec.updateWorldMatrix(true, false);
  const A = _v1.setFromMatrixPosition(gorna.matrixWorld).clone();
  const B = _v2.setFromMatrixPosition(dolna.matrixWorld);
  const C = _v3.setFromMatrixPosition(koniec.matrixWorld);
  const l1 = A.distanceTo(B), l2 = B.distanceTo(C);
  const kier = _v4.subVectors(cel, A);
  const d = Math.min(kier.length(), (l1 + l2) * 0.995);
  if (d < 1e-6) return;
  kier.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const bg = _v5.subVectors(biegun, A);
  bg.addScaledVector(kier, -bg.dot(kier));
  if (bg.lengthSq() < 1e-10) bg.set(0, 0, 1); else bg.normalize();
  const staw = A.clone().addScaledVector(kier, a).addScaledVector(bg, h);
  celujKosc(gorna, staw);
  celujKosc(dolna, cel);
}

// Obrót dłoni wokół własnej osi: przy chwycie linia kostek biegnie wzdłuż rury.
function obrocDlon(z, strona, osRury) {
  const dlon = z.K[strona + 'Hand'], wsk = z.K[strona + 'HandIndex1'], maly = z.K[strona + 'HandPinky1'];
  if (!dlon || !wsk || !maly) return;
  dlon.updateWorldMatrix(true, false); wsk.updateWorldMatrix(true, false); maly.updateWorldMatrix(true, false);
  const osD = _v1.set(0, 1, 0).applyQuaternion(dlon.getWorldQuaternion(_q1)).normalize().clone();
  const kostki = _v2.setFromMatrixPosition(wsk.matrixWorld).sub(_v3.setFromMatrixPosition(maly.matrixWorld));
  kostki.addScaledVector(osD, -kostki.dot(osD));
  if (kostki.lengthSq() < 1e-10) return;
  kostki.normalize();
  const cel = _v4.copy(osRury);
  cel.addScaledVector(osD, -cel.dot(osD));
  if (cel.lengthSq() < 1e-10) return;
  cel.normalize();
  const kat = Math.atan2(_v5.crossVectors(kostki, cel).dot(osD), kostki.dot(cel));
  obrocWSwiecie(dlon, osD, kat);
}

/* Zaciśnięcie palców wokół osi kostek (od małego palca do wskazującego).
   Lewa dłoń jest odbiciem prawej, więc zgina się w przeciwną stronę — sama
   odległość opuszki od nadgarstka tego nie rozstrzyga, bo maleje w obie strony. */
function zacisnij(z, strona) {
  const K = z.K;
  const dlon = K[strona + 'Hand'], wsk = K[strona + 'HandIndex1'], maly = K[strona + 'HandPinky1'];
  if (!dlon || !wsk || !maly) return;
  dlon.updateWorldMatrix(true, false); wsk.updateWorldMatrix(true, false); maly.updateWorldMatrix(true, false);
  const nadgarstek = new THREE.Vector3().setFromMatrixPosition(dlon.matrixWorld);
  const os = new THREE.Vector3().setFromMatrixPosition(wsk.matrixWorld)
    .sub(new THREE.Vector3().setFromMatrixPosition(maly.matrixWorld)).normalize();
  for (const p of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) {
    const czlony = [1, 2, 3].map(i => K[strona + 'Hand' + p + i]).filter(Boolean);
    const koniec = K[strona + 'Hand' + p + '4'] || czlony[czlony.length - 1];
    if (!czlony.length || !koniec) continue;
    const kat = (p === 'Thumb' ? 0.60 : 1.10) * (strona === 'Left' ? -1 : 1);
    koniec.updateWorldMatrix(true, false);
    const przed = new THREE.Vector3().setFromMatrixPosition(koniec.matrixWorld).distanceTo(nadgarstek);
    czlony.forEach(k => obrocWSwiecie(k, os, kat));
    koniec.updateWorldMatrix(true, false);
    const po = new THREE.Vector3().setFromMatrixPosition(koniec.matrixWorld).distanceTo(nadgarstek);
    if (p === 'Thumb' && po > przed) czlony.forEach(k => obrocWSwiecie(k, os, -2 * kat));
  }
}

/* ---------- pozowanie na podstawie punktów z js/animacja.js ---------- */
const _cel1 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
const _oX = new THREE.Vector3(), _oY = new THREE.Vector3(), _oZ = new THREE.Vector3(), _os = new THREE.Vector3(), _uW = new THREE.Vector3();
const _qM = new THREE.Quaternion();

function pozujModel(z, rodzic, d) {
  const K = z.K, bones = z.siatka.skeleton.bones;
  for (let i = 0; i < bones.length; i++) bones[i].quaternion.copy(z.spoczynek[i]);

  // biodra na siodle — przesuwamy cały klon, bo obrót kręgosłupa ich nie rusza
  z.klon.position.set(0, 0, 0);
  rodzic.updateMatrixWorld(true);
  rodzic.worldToLocal(_cel1.setFromMatrixPosition(K.Hips.matrixWorld));
  z.klon.position.set(d.bx - _cel1.x, d.by - _cel1.y, d.bz - _cel1.z);
  rodzic.updateMatrixWorld(true);

  rodzic.getWorldQuaternion(_qM);
  const doSwiata = (v, x, y, z2) => rodzic.localToWorld(v.set(x, y, z2));
  _oX.set(1, 0, 0).applyQuaternion(_qM); _oY.set(0, 1, 0).applyQuaternion(_qM); _oZ.set(0, 0, 1).applyQuaternion(_qM);

  // tułów: miednica bierze część pochylenia, resztę rozkładają trzy kręgi
  _uW.set(d.ux, d.uy, d.uz).applyQuaternion(_qM).normalize();
  _os.crossVectors(_oY, _uW);
  if (_os.lengthSq() > 1e-10) {
    _os.normalize();
    const kat = Math.acos(Math.max(-1, Math.min(1, _oY.dot(_uW))));
    obrocWSwiecie(K.Hips, _os, kat * 0.42);
    obrocWSwiecie(K.Spine, _os, kat * 0.24);
    obrocWSwiecie(K.Spine1, _os, kat * 0.20);
    obrocWSwiecie(K.Spine2, _os, kat * 0.14);
  }
  if (Math.abs(d.skret) > 0.01) { obrocWSwiecie(K.Spine1, _uW, d.skret * 0.5); obrocWSwiecie(K.Spine2, _uW, d.skret * 0.5); }

  // barki lekko do przodu — dokładają zasięgu obu ramionom
  obrocWSwiecie(K.LeftShoulder, _oY, -0.20);
  obrocWSwiecie(K.RightShoulder, _oY, 0.20);

  // Dłoń leży na manetce od góry, palcami do przodu i w dół, więc nadgarstek
  // wypada kawałek za nią. Kierunek obraca się razem z kierownicą.
  const kx = 0.80 * Math.sin(d.steer), ky = -0.60, kz = 0.80 * Math.cos(d.steer), DL = 0.075, trzyma = 1 - d.wiwat;
  const nlx = d.glx - kx * DL * trzyma, nly = d.gly - ky * DL * trzyma, nlz = d.glz - kz * DL * trzyma;
  const npx = d.gpx - kx * DL, npy = d.gpy - ky * DL, npz = d.gpz - kz * DL;

  // Kręgosłup wygina się w łuk, więc barki wypadają inaczej niż w rachunku
  // z prostym tułowiem. Jeśli ręce nie sięgają manetek, tułów dochyla się resztą.
  let dochyl = 0;
  for (let i = 0; i < 2; i++) {
    const dl = d.wiwat > 0.05 ? 0 : K.LeftArm.getWorldPosition(_p1).distanceTo(doSwiata(_p2, nlx, nly, nlz));
    const dp = K.RightArm.getWorldPosition(_p1).distanceTo(doSwiata(_p2, npx, npy, npz));
    const brak = Math.max(dl, dp) - 0.515;
    if (brak <= 0) break;
    const kat = Math.min(0.35, brak * 2.6);
    obrocWSwiecie(K.Hips, _oX, kat); dochyl += kat;
  }

  // Głowa wraca do poziomu: szyja odrabia pochylenie i przechył tułowia,
  // a wzrok idzie w stronę łuku. Szyja ma granicę, dalej już nie odegnie.
  const wGore = Math.max(-1.15, d.gp - d.pochyl - dochyl);
  obrocWSwiecie(K.Neck, _oX, wGore * 0.45);
  obrocWSwiecie(K.Head, _oX, wGore * 0.55);
  const obr = d.obr + d.bok;
  if (Math.abs(obr) > 0.01) { obrocWSwiecie(K.Neck, _oZ, obr * 0.4); obrocWSwiecie(K.Head, _oZ, obr * 0.6); }
  if (Math.abs(d.patrz) > 0.01) { obrocWSwiecie(K.Neck, _oY, d.patrz * 0.35); obrocWSwiecie(K.Head, _oY, d.patrz * 0.65); }

  ikDwie(K.LeftArm, K.LeftForeArm, K.LeftHand, doSwiata(_p1, nlx, nly, nlz), doSwiata(_p2, d.brx + 0.17 + d.elx, d.bry + d.ely, d.brz + d.elz));
  ikDwie(K.RightArm, K.RightForeArm, K.RightHand, doSwiata(_p1, npx, npy, npz), doSwiata(_p2, d.brx - 0.17 + d.epx, d.bry + d.epy, d.brz + d.epz));
  ikDwie(K.LeftUpLeg, K.LeftLeg, K.LeftFoot, doSwiata(_p1, d.slx, d.sly, d.slz), doSwiata(_p2, d.bx + 0.10 + d.kolL, d.by + 0.25, d.bz + 1.1));
  ikDwie(K.RightUpLeg, K.RightLeg, K.RightFoot, doSwiata(_p1, d.spx, d.spy, d.spz), doSwiata(_p2, d.bx - 0.10 + d.kolP, d.by + 0.25, d.bz + 1.1));

  // stopy: palce do przodu, na torze równolegle do nawierzchni; model ma palce
  // niżej od kostki, stąd dodatkowe opuszczenie
  celujWzdluz(K.LeftFoot, d.tlx, d.tly - 0.36, d.tlz);
  celujWzdluz(K.RightFoot, d.tpx, d.tpy - 0.36, d.tpz);

  // rura kierownicy obraca się razem ze skrętem, więc i dłonie za nią idą
  const osRury = _uW.set(Math.cos(d.steer), 0, -Math.sin(d.steer)).applyQuaternion(_qM).normalize();
  if (d.wiwat < 0.3) celujWzdluz(K.LeftHand, kx, ky, kz);
  celujWzdluz(K.RightHand, kx, ky, kz);
  if (d.wiwat < 0.3) { obrocDlon(z, 'Left', osRury.negate()); osRury.negate(); }   // palec wskazujący zawsze od środka
  obrocDlon(z, 'Right', osRury);
}
function celujWzdluz(kosc, x, y, z2) {
  if (!kosc) return;
  _p1.set(x, y, z2).applyQuaternion(_qM);
  kosc.updateWorldMatrix(true, false);
  celujKosc(kosc, _p2.setFromMatrixPosition(kosc.matrixWorld).add(_p1));
}
