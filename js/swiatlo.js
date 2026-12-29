/* =====================================================================
   ŚWIATŁO STADIONU

   Mityng przy sztucznym świetle: cztery maszty, wilgotna nawierzchnia,
   chrom i lakier, w których odbija się stadion. Całość bez dodatkowych
   przebiegów renderowania (post-processingu) — każdy taki przebieg to
   ponowne malowanie całego ekranu, czyli dokładnie to, na co stare karty
   nie mają mocy. Zamiast tego:

   1. MASZTY — wbudowany w three.js model liczy dla każdej lampy pełne
      odbicie GGX. Podmieniamy go na krótszą postać z tymi samymi cechami
      (połysk zależny od szorstkości, Fresnel przy małych kątach).
   2. ODBICIA — mała mapa sześcienna stadionu liczona raz w JavaScripcie;
      w shaderze to jeden odczyt tekstury.
   3. WYPIEKANIE — trybuny, bandy i maszty stoją w miejscu, więc ich
      oświetlenie liczymy raz i zapisujemy w wierzchołkach.
   4. CIENIE — jeden maszt rzuca prawdziwy cień (mapa cieni), pozostałe
      rzuty sylwetki na tor, wszystkie jednym wywołaniem rysowania.
   5. TONACJA — krzywa filmowa z lekką korektą barw jest częścią shadera
      materiału, nie osobnym przebiegiem.
   ===================================================================== */

const Swiatlo = (() => {
  if (typeof THREE === 'undefined') return null;
  const C = THREE.ShaderChunk;

  // Wspólne liczby dla shaderów i wypiekania w JavaScripcie — muszą być te
  // same, inaczej tor i banda miałyby inną jasność w tym samym miejscu.
  const LAMPA = { r: 1.00, g: 0.965, b: 0.90, moc: 1.12, zasieg: 235 };
  const NIEBO = [0.135, 0.165, 0.225];      // światło rozproszone z góry: chłodny zmierzch
  const ZIEMIA = [0.122, 0.102, 0.083];     // odbite od szarobrązowej nawierzchni

  /* ---------- podmiana fragmentów shaderów three.js r128 ---------- */
  // Zanik światła bez pow(): reflektory są wycelowane tak, żeby tor był
  // oświetlony równo, więc jasność spada łagodnie, a nie z kwadratem odległości.
  C.bsdfs = C.bsdfs.replace(/return pow\( saturate\( ?-\s*lightDistance \/ cutoffDistance \+ 1\.0 \), decayExponent \);/,
    'float zanik = lightDistance / cutoffDistance; return saturate( 1.0 - zanik * zanik );');

  // Przeliczanie sRGB bez pow(): three.js robi to przy każdym odczycie barwnej
  // tekstury i przy każdym pikselu wyjściowym. Wielomian i pierwiastki dają na
  // oko ten sam obraz za ułamek kosztu: największa różnica to 5 stopni na 255,
  // i to tylko w najgłębszej czerni.
  C.encodings_pars_fragment = C.encodings_pars_fragment
    .replace(/vec4 sRGBToLinear\([^)]*\) \{[\s\S]*?\n\}/, `vec4 sRGBToLinear( in vec4 value ) {
      vec3 c = value.rgb;
      return vec4( c * ( c * ( c * 0.305306011 + 0.682171111 ) + 0.012522878 ), value.a );
    }`)
    .replace(/vec4 LinearTosRGB\([^)]*\) \{[\s\S]*?\n\}/, `vec4 LinearTosRGB( in vec4 value ) {
      vec3 c = max( value.rgb, 0.0 ), a = sqrt( c ), b = sqrt( a ), d = sqrt( b );
      return vec4( 0.662002687 * a + 0.684122060 * b - 0.323583601 * d - 0.0225411470 * c, value.a );
    }`);

  // Cień: cztery próbki z wygładzaniem dwuliniowym zamiast siedemnastu, a na
  // wysokim poziomie dziewięć. Poza zasięgiem mapy wychodzimy od razu.
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(
    /float getShadow\([\s\S]*?return shadow;\s*\}/, `
    float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
      vec3 p = shadowCoord.xyz / shadowCoord.w;
      p.z += shadowBias;
      vec2 brzeg = abs( p.xy - 0.5 );
      if ( max( brzeg.x, brzeg.y ) > 0.49 || p.z > 1.0 ) return 1.0;
      vec2 tx = 1.0 / shadowMapSize;
      vec2 f = fract( p.xy * shadowMapSize + 0.5 );
      vec2 b = p.xy - f * tx;
      float wynik;
      #ifdef SHADOWMAP_TYPE_PCF_SOFT
        vec3 g0 = vec3( texture2DCompare( shadowMap, b + tx * vec2( -1.0, -1.0 ), p.z ), texture2DCompare( shadowMap, b + tx * vec2( 0.0, -1.0 ), p.z ), texture2DCompare( shadowMap, b + tx * vec2( 1.0, -1.0 ), p.z ) );
        vec3 g1 = vec3( texture2DCompare( shadowMap, b + tx * vec2( -1.0, 0.0 ), p.z ), texture2DCompare( shadowMap, b, p.z ), texture2DCompare( shadowMap, b + tx * vec2( 1.0, 0.0 ), p.z ) );
        vec3 g2 = vec3( texture2DCompare( shadowMap, b + tx * vec2( -1.0, 1.0 ), p.z ), texture2DCompare( shadowMap, b + tx * vec2( 0.0, 1.0 ), p.z ), texture2DCompare( shadowMap, b + tx, p.z ) );
        vec3 w = vec3( 1.0 - f.x, 1.0, f.x ) * 0.5;
        wynik = ( dot( g0, w ) * ( 1.0 - f.y ) + dot( g1, w ) + dot( g2, w ) * f.y ) * 0.5;
      #else
        vec4 g = vec4( texture2DCompare( shadowMap, b, p.z ), texture2DCompare( shadowMap, b + vec2( tx.x, 0.0 ), p.z ),
          texture2DCompare( shadowMap, b + vec2( 0.0, tx.y ), p.z ), texture2DCompare( shadowMap, b + tx, p.z ) );
        vec2 h = mix( g.xz, g.yw, f.x );
        wynik = mix( h.x, h.y, f.y );
      #endif
      return mix( wynik, 1.0, smoothstep( 0.42, 0.49, max( brzeg.x, brzeg.y ) ) );
    }`);

  // Właściwe oświetlenie. Światło kierunkowe sceny nie świeci — służy tylko
  // jako nośnik mapy cieni pierwszego masztu.
  C.lights_fragment_begin = `
    GeometricContext geometry;
    geometry.position = - vViewPosition;
    geometry.normal = normal;
    geometry.viewDir = normalize( vViewPosition );

    float swCien = 1.0;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      if ( receiveShadow ) swCien = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize,
        directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] );
    #endif

    float swA = material.specularRoughness * material.specularRoughness;
    float swA2 = swA * swA;
    float swN = 1.0 / ( swA * 4.0 + 2.0 );
    vec3 swDyf = vec3( 0.0 ), swPol = vec3( 0.0 ), swL, swH;
    float swD, swE, swNH, swLH, swF;

    #if NUM_POINT_LIGHTS > 0
      #pragma unroll_loop_start
      for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
        swL = pointLights[ i ].position - geometry.position;
        swD = dot( swL, swL );
        swL *= inversesqrt( swD );
        swE = saturate( dot( geometry.normal, swL ) ) * saturate( 1.0 - swD / ( pointLights[ i ].distance * pointLights[ i ].distance ) );
        #if UNROLLED_LOOP_INDEX == 0
          swE *= swCien;
        #endif
        swH = normalize( swL + geometry.viewDir );
        swNH = saturate( dot( geometry.normal, swH ) );
        swLH = saturate( dot( swL, swH ) );
        swD = swNH * swNH * ( swA2 - 1.0 ) + 1.00001;
        swF = 1.0 - swLH; swF *= swF; swF *= swF;
        swDyf += swE * pointLights[ i ].color;
        swPol += pointLights[ i ].color * ( swE * min( swA2 * swN / ( swD * swD * max( 0.1, swLH * swLH ) ), 24.0 ) )
          * ( material.specularColor + ( 1.0 - material.specularColor ) * swF );
      }
      #pragma unroll_loop_end
    #endif

    #if NUM_HEMI_LIGHTS > 0
      swDyf += mix( hemisphereLights[ 0 ].groundColor, hemisphereLights[ 0 ].skyColor,
        0.5 + 0.5 * dot( geometry.normal, hemisphereLights[ 0 ].direction ) );
    #endif
    reflectedLight.directDiffuse += swDyf * material.diffuseColor;
    #ifdef BEZ_ODBIC
      swPol *= 0.6;                         // luźna ziemia rozprasza więcej niż lakier
    #endif
    reflectedLight.directSpecular += swPol;

    #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE ) && ! defined( BEZ_ODBIC )
      vec3 swR = inverseTransformDirection( reflect( - geometry.viewDir, geometry.normal ), viewMatrix );
      // chropowata powierzchnia odbija rozmyty obraz — wyższy poziom mipmapy
      float swM = material.specularRoughness * 6.0;
      #ifdef TEXTURE_LOD_EXT
        vec3 swO = textureCubeLodEXT( envMap, swR, swM ).rgb;
      #else
        vec3 swO = textureCube( envMap, swR, swM ).rgb;
      #endif
      vec2 swB = integrateSpecularBRDF( saturate( dot( geometry.normal, geometry.viewDir ) ), material.specularRoughness );
      reflectedLight.indirectSpecular += swO * swO * ( 4.0 * envMapIntensity ) * ( material.specularColor * swB.x + swB.y );
    #endif
  `;
  C.lights_fragment_maps = '';
  C.lights_fragment_end = '';

  // Krzywa filmowa: miękkie światła, czerń bez utraty szczegółów, a do tego
  // delikatny rozjazd barw — chłodne cienie, ciepłe światła — jak w transmisji.
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(
    /vec3 CustomToneMapping\( vec3 color \) \{ return color; \}/, `
    vec3 CustomToneMapping( vec3 color ) {
      color *= toneMappingExposure;
      color = saturate( ( color * ( 2.51 * color + 0.03 ) ) / ( color * ( 2.43 * color + 0.59 ) + 0.14 ) );
      return color * ( vec3( 0.955, 1.0, 1.05 ) + vec3( 0.06, 0.0, -0.07 ) * color.g );
    }`);

  /* ---------- maszty ---------- */
  // Położenia wynikają z geometrii toru, a ta zmienia się z gospodarzem meczu.
  const maszty = [];
  function ustawMaszty(S, R) {
    maszty.length = 0;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
      const x = sx * (S + R + 20), z = sz * (R + 20);
      maszty.push({ x, z, lx: x * 0.94, ly: 31, lz: z * 0.94 });
    });
  }

  /* ---------- wypiekanie: to samo światło co w shaderze, liczone raz ---------- */
  // zaslona(x,y,z,maszt) -> 0..1: ile światła przepuszcza dach trybuny
  const _e = [0, 0, 0];
  function natezenie(x, y, z, nx, ny, nz, zaslona) {
    const h = 0.5 + 0.5 * ny;
    let r = ZIEMIA[0] + (NIEBO[0] - ZIEMIA[0]) * h, g = ZIEMIA[1] + (NIEBO[1] - ZIEMIA[1]) * h,
      b = ZIEMIA[2] + (NIEBO[2] - ZIEMIA[2]) * h;
    for (const m of maszty) {
      const dx = m.lx - x, dy = m.ly - y, dz = m.lz - z, d2 = dx * dx + dy * dy + dz * dz;
      let e = (nx * dx + ny * dy + nz * dz) / Math.sqrt(d2);
      if (e <= 0) continue;
      e *= Math.max(0, 1 - d2 / (LAMPA.zasieg * LAMPA.zasieg)) * LAMPA.moc;
      if (zaslona) e *= zaslona(x, y, z, m);
      r += e * LAMPA.r; g += e * LAMPA.g; b += e * LAMPA.b;
    }
    _e[0] = r; _e[1] = g; _e[2] = b;
    return _e;
  }

  // Światło masztów i nieba w punkcie (x,z) jako 9 współczynników harmonik.
  const _k = new THREE.Vector3(), _b = new THREE.Vector3(), _w = new Array(9);
  function ustawSonde(sonda, wl, x, z) {
    const sh = sonda.sh; sh.zero();
    sonda.visible = !!wl;
    if (!wl) return;
    const dodaj = (kx, ky, kz, r, g, b) => {
      THREE.SphericalHarmonics3.getBasisAt(_k.set(kx, ky, kz), _w);
      for (let i = 0; i < 9; i++) sh.coefficients[i].addScaledVector(_b.set(r, g, b), _w[i]);
    };
    for (const m of maszty) {
      const dx = m.lx - x, dy = m.ly, dz = m.lz - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2);
      const e = LAMPA.moc * Math.max(0, 1 - d2 / (LAMPA.zasieg * LAMPA.zasieg)) * Math.PI;
      dodaj(dx / d, dy / d, dz / d, e * LAMPA.r, e * LAMPA.g, e * LAMPA.b);
    }
    // półkula: część stała i część rosnąca ku górze (przeliczniki splotu z cosinusem)
    for (let i = 0; i < 3; i++) {
      const s0 = (NIEBO[i] + ZIEMIA[i]) / 2, r = (NIEBO[i] - ZIEMIA[i]) / 2, o = 'xyz'[i];
      sh.coefficients[0][o] += s0 * Math.PI / 0.886227;
      sh.coefficients[1][o] += r * Math.PI / (2 * 0.511664);
    }
  }

  /* ---------- mapa odbić ---------- */
  // Otoczenie widziane ze środka toru: szarobrązowa nawierzchnia, pas trybun z tłumem,
  // krawędź dachu, granatowe niebo i cztery grona lamp. Zapis pierwiastkowy
  // (w shaderze podnosimy do kwadratu) mieści jasne lampy w ośmiu bitach.
  const texOtoczenia = new THREE.CubeTexture([], THREE.CubeReflectionMapping);
  texOtoczenia.generateMipmaps = true;
  texOtoczenia.minFilter = THREE.LinearMipmapLinearFilter;
  function otoczenie() {
    const N = 64;
    const szum = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    const lampy = maszty.map(m => { const l = Math.hypot(m.lx, m.ly, m.lz); return [m.lx / l, m.ly / l, m.lz / l]; });
    const barwa = (x, y, z) => {
      let r, g, b;
      const az = Math.atan2(z, x);
      if (y < -0.02) {                                    // tor i murawa
        const k = Math.min(1, -y * 2.2);
        r = 0.25 + 0.07 * k; g = 0.215 + 0.06 * k; b = 0.18 + 0.05 * k;
      } else if (y < 0.035) { r = g = b = 0.34; if (szum(Math.floor(az * 14), 3) > 0.5) { r = 0.40; g = 0.12; b = 0.08; } }
      else if (y < 0.24) {                                // trybuny
        const t = szum(Math.floor(az * 46), Math.floor(y * 90));
        r = 0.05 + 0.17 * t; g = 0.055 + 0.15 * t; b = 0.075 + 0.15 * t;
      } else if (y < 0.262) { r = g = b = 0.025; }
      else {
        const h = Math.min(1, (y - 0.26) / 0.5);
        r = 0.085 - 0.070 * h; g = 0.11 - 0.085 * h; b = 0.18 - 0.12 * h;
      }
      for (const l of lampy) {
        const d = Math.max(0, x * l[0] + y * l[1] + z * l[2]);
        const p = Math.pow(d, 260) * 9 + Math.pow(d, 24) * 0.16;
        r += p; g += p * 0.96; b += p * 0.88;
      }
      return [r, g, b];
    };
    // kierunki ścian w kolejności WebGL: +x -x +y -y +z -z
    const kier = [
      (u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v],
      (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
    texOtoczenia.image = kier.map(k => {
      const c = document.createElement('canvas'); c.width = c.height = N;
      const x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const q = k((i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1), l = Math.hypot(q[0], q[1], q[2]);
        const w = barwa(q[0] / l, q[1] / l, q[2] / l), o = (j * N + i) * 4;
        for (let n = 0; n < 3; n++) d[o + n] = Math.min(255, Math.sqrt(w[n] / 4) * 255);
        d[o + 3] = 255;
      }
      x.putImageData(im, 0, 0);
      return c;
    });
    texOtoczenia.needsUpdate = true;
  }

  /* ---------- cienie sylwetki od masztów ----------
     Pod jupiterami motocykl ma cztery cienie rozchodzące się w gwiazdę — to
     najbardziej charakterystyczna cecha żużla przy sztucznym świetle. Każdy to
     czworokąt: podstawa wzdłuż osi maszyny, góra odsunięta w stronę przeciwną
     do lampy o wysokość / tangens kąta padania światła. */
  const Cienie = (() => {
    const BIKE = 4, WYS = 1.75, POL = 1.34;
    const N = BIKE * 4, pos = new Float32Array(N * 6 * 3), uv = new Float32Array(N * 6 * 2), kol = new Float32Array(N * 6 * 4);
    const idx = [];
    for (let i = 0; i < N; i++) {
      for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) {
        const v = i * 6 + r * 2 + k;
        uv[v * 2] = k; uv[v * 2 + 1] = r / 2;
      }
      for (let r = 0; r < 2; r++) { const a = i * 6 + r * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aKrycie', new THREE.BufferAttribute(kol, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(idx);
    // sylwetka z boku: koła, rama, pochylony zawodnik; rozmyta przez pomniejszenie
    const maly = document.createElement('canvas'); maly.width = maly.height = 26;
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const d = document.createElement('canvas'); d.width = d.height = 128;
    const x = c.getContext('2d');
    const X = m => (m / POL * 0.5 + 0.5) * 128, Y = h => 128 - h / (WYS * 1.06) * 124 - 3;
    x.strokeStyle = x.fillStyle = '#000'; x.lineCap = x.lineJoin = 'round';
    const lin = (gr, ...p) => { x.lineWidth = gr; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b))); x.stroke(); };
    for (const o of [-0.67, 0.81]) { x.lineWidth = 6; x.beginPath(); x.ellipse(X(o), Y(0.33), 14, 19, 0, 0, 7); x.stroke(); }
    lin(13, [-0.6, 0.62], [0, 0.5], [0.45, 0.8]); lin(9, [0.5, 1.0], [0.81, 0.33]);
    lin(16, [-0.2, 0.55], [0.15, 0.4]);
    lin(15, [-0.25, 0.85], [0.02, 1.35]); lin(8, [0.0, 1.3], [0.28, 1.1], [0.52, 1.08]);
    lin(10, [-0.2, 0.85], [0.2, 0.75], [0.1, 0.35]);
    x.beginPath(); x.arc(X(0.14), Y(1.58), 10, 0, 7); x.fill();
    maly.getContext('2d').drawImage(c, 0, 0, 26, 26);
    const y = d.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(maly, 0, 0, 128, 128);
    const mat = new THREE.ShaderMaterial({
      uniforms: { mapa: { value: new THREE.CanvasTexture(d) } },
      vertexShader: `
        attribute vec4 aKrycie; varying vec2 vUv; varying float vK;
        void main() { vUv = uv; vK = aKrycie.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D mapa; varying vec2 vUv; varying float vK;
        void main() { gl_FragColor = vec4(0.012, 0.008, 0.006, texture2D(mapa, vUv).a * vK * (1.0 - 0.45 * vUv.y)
          * smoothstep(0.0, 0.10, min(vUv.x, 1.0 - vUv.x)) * smoothstep(0.0, 0.07, vUv.y) * smoothstep(1.0, 0.88, vUv.y)); }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 1;
    // motory: lista z polami x,z,psi,przechyl,lezy; teren(x,z) -> wysokość;
    // mapa: {x,z,r} — obszar, w którym pierwszy maszt ma już prawdziwy cień
    return {
      mesh,
      krok(motory, teren, mapa) {
        let i = 0;
        for (const b of motory) {
          if (i >= N) break;
          const fx = Math.sin(b.psi), fz = Math.cos(b.psi), wys = b.lezy ? 0.7 : WYS;
          const bok = Math.sin(b.przechyl) * -1;
          for (let m = 0; m < 4; m++, i++) {
            const L = maszty[m]; if (!L) continue;
            let kr = 0;
            const dx = b.x - L.lx, dz = b.z - L.lz, d = Math.hypot(dx, dz) || 1;
            if (!(m === 0 && mapa && Math.max(Math.abs(b.x - mapa.x), Math.abs(b.z - mapa.z)) < mapa.r)) kr = 0.44 * Math.max(0.35, 1 - d / 260);
            const ox = dx / d, oz = dz / d, px = -oz, pz = ox;       // od lampy i w poprzek
            const dl = Math.min(3.1, d / L.ly);                        // długość cienia na metr wysokości
            // światło wzdłuż osi maszyny: cień i tak ma szerokość kierownicy
            const s = fx * px + fz * pz, dop = Math.max(0, 0.42 - Math.abs(s)) * (s < 0 ? -1 : 1);
            const ax = (fx + px * dop) * POL, az = (fz + pz * dop) * POL;
            for (let r = 0; r < 3; r++) {
              const h = r / 2 * wys, lx = fz * bok * h, lz = -fx * bok * h;
              for (let k = 0; k < 2; k++) {
                const v = (i * 6 + r * 2 + k) * 3, sg = k ? 1 : -1;
                const wx = b.x + ax * sg + ox * dl * h + lx, wz = b.z + az * sg + oz * dl * h + lz;
                pos[v] = wx; pos[v + 1] = teren(wx, wz) + 0.025; pos[v + 2] = wz;
                kol[(i * 6 + r * 2 + k) * 4] = kr;
              }
            }
          }
        }
        for (; i < N; i++) for (let k = 0; k < 6; k++) { kol[(i * 6 + k) * 4] = 0; pos[(i * 6 + k) * 3 + 1] = -50; }
        geo.attributes.position.needsUpdate = true; geo.attributes.aKrycie.needsUpdate = true;
      }
    };
  })();

  return { LAMPA, NIEBO, ZIEMIA, maszty, ustawMaszty, natezenie, ustawSonde, texOtoczenia, otoczenie, Cienie };
})();
