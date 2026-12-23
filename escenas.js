// Dos escenas 3D con datos y contenidos de los proyectos:
// 1. #capas: una aplicación separada en interfaz, API, base de datos y análisis.
// 2. #puntos: 3.010 casos que pasan de estar sueltos a mostrar los atrasos por mes.
// Sin WebGL la página funciona igual: se ven los textos y las capturas.

const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
const suave = t => t * t * (3 - 2 * t);
const pausas = [...document.querySelectorAll('.pausa')];
let pausado = quieto.matches;
const visibles = new Set();
const escenas = [];

let pedido = 0;
let antes = 0;
function pedir() { if (!pedido) pedido = requestAnimationFrame(cuadro); }
function cuadro(ahora) {
  pedido = 0;
  const dt = Math.min((ahora - antes) / 1000, 0.05);
  antes = ahora;
  let sigue = false;
  for (const e of escenas) if (visibles.has(e.lienzo)) sigue = e.pintar(dt, ahora / 1000) || sigue;
  if (sigue) pedir();
}

function profundidad() {
  const laminas = [...document.querySelectorAll('.lamina')];
  const mover = () => {
    if (quieto.matches) return;
    laminas.forEach((l, i) => {
      const c = l.parentElement.getBoundingClientRect();
      const d = limitar((c.top + c.height / 2 - innerHeight / 2) / innerHeight, -1, 1);
      l.style.setProperty('--gx', `${(d * 14).toFixed(2)}deg`);
      l.style.setProperty('--gy', `${(d * (i % 2 ? 12 : -12)).toFixed(2)}deg`);
    });
  };
  addEventListener('scroll', mover, { passive: true });
  mover();
  for (const l of laminas) {
    l.parentElement.addEventListener('pointermove', e => {
      if (quieto.matches || e.pointerType !== 'mouse') return;
      const c = l.parentElement.getBoundingClientRect();
      l.style.setProperty('--py', `${((e.clientX - c.left) / c.width - 0.5) * 9}deg`);
      l.style.setProperty('--px', `${((e.clientY - c.top) / c.height - 0.5) * -7}deg`);
    });
    l.parentElement.addEventListener('pointerleave', () => {
      l.style.setProperty('--px', '0deg');
      l.style.setProperty('--py', '0deg');
    });
  }
}

function preparar(T, lienzo) {
  const pintor = new T.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'low-power' });
  pintor.setPixelRatio(Math.min(devicePixelRatio, 2));
  return pintor;
}

/* ---------- 1. Las capas de una aplicación ---------- */

function crearCapas(T) {
  const caja = document.querySelector('.capas');
  const lienzo = document.getElementById('capas');
  const botones = [...caja.querySelectorAll('.mandos button')];
  caja.hidden = false;

  const pintor = preparar(T, lienzo);
  pintor.shadowMap.enabled = true;
  pintor.shadowMap.type = T.PCFSoftShadowMap;
  const mundo = new T.Scene();
  const camara = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camara.position.set(0, 21, 26);
  camara.lookAt(0, 0, 0);
  mundo.add(new T.HemisphereLight(0xffffff, 0xe2dbfa, 2.7));
  const sol = new T.DirectionalLight(0xffffff, 1.35);
  sol.position.set(-9, 20, 9);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, far: 50 });
  sol.shadow.bias = -0.0005;
  sol.shadow.normalBias = 0.04;
  sol.shadow.radius = 5;
  mundo.add(sol);

  const LARGO = 11;
  const FONDO = 7;
  const ALTO = 0.22;
  const grupo = new T.Group();
  mundo.add(grupo);

  const rect = (w, h, r) => {
    const f = new T.Shape();
    f.moveTo(-w / 2 + r, -h / 2);
    f.lineTo(w / 2 - r, -h / 2); f.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    f.lineTo(w / 2, h / 2 - r); f.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    f.lineTo(-w / 2 + r, h / 2); f.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    f.lineTo(-w / 2, -h / 2 + r); f.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return f;
  };
  const bloque = (w, h, alto, r, material) => {
    const g = new T.ExtrudeGeometry(rect(w, h, r), { depth: alto, bevelEnabled: false, curveSegments: 8 });
    g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const color = c => new T.MeshStandardMaterial({ color: c, roughness: 0.75 });

  // El dibujo de cada capa usa 100 píxeles por unidad, en doble resolución.
  const letra = getComputedStyle(document.body).fontFamily;
  const textura = dibujar => {
    const c = document.createElement('canvas');
    c.width = LARGO * 200;
    c.height = FONDO * 200;
    const x = c.getContext('2d');
    x.scale(2, 2);
    const texto = (t, px, py, tam, col = '#1d1233', peso = 600, al = 'left') => {
      x.font = `${peso} ${tam}px ${letra}`;
      x.fillStyle = col;
      x.textAlign = al;
      x.fillText(t, px, py);
    };
    const pieza = (px, py, w, h, r, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(px, py, w, h, r); x.fill(); };
    dibujar(texto, pieza);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = pintor.capabilities.getMaxAnisotropy();
    return t;
  };
  const placa = (tono, dibujar) => {
    const g = new T.Group();
    g.add(bloque(LARGO, FONDO, ALTO, 0.35, color(tono)));
    const cara = new T.Mesh(new T.PlaneGeometry(LARGO, FONDO),
      new T.MeshStandardMaterial({ map: textura(dibujar), transparent: true, roughness: 0.8 }));
    cara.rotation.x = -Math.PI / 2;
    cara.position.y = ALTO + 0.01;
    cara.receiveShadow = true;
    g.add(cara);
    grupo.add(g);
    return g;
  };
  // Coloca un bloque usando las mismas medidas del dibujo.
  const poner = (g, px, py, w, h, alto, tono, r = 0.1) => {
    const b = bloque(w / 100, h / 100, alto, r, color(tono));
    b.position.set((px + w / 2) / 100 - LARGO / 2, ALTO + 0.015, (py + h / 2) / 100 - FONDO / 2);
    g.add(b);
    return b;
  };

  const interfaz = placa('#ffffff', (texto, pieza) => {
    pieza(0, 0, 1100, 700, 35, '#ffffff');
    pieza(0, 0, 215, 700, 35, '#efeafd');
    texto('Cabida', 40, 78, 38, '#4a21c9', 800);
    ['Agenda', 'Pacientes', 'Médicos'].forEach((t, i) => texto(t, 40, 165 + i * 58, 27, i ? '#5b5170' : '#1d1233', i ? 500 : 800));
    texto('Agenda del día', 262, 78, 38, '#1d1233', 800);
    ['Dra. Vera', 'Dr. Ruiz', 'Dra. León'].forEach((t, i) => texto(t, 365 + i * 236, 145, 25, '#5b5170', 600));
    ['08:00', '09:00', '10:00', '11:00'].forEach((t, i) => {
      texto(t, 262, 205 + i * 122, 25, '#5b5170', 500);
      pieza(362, 172 + i * 122, 700, 2, 0, '#ddd6f0');
    });
  });
  [[362, 180, 218, 105], [362, 424, 218, 105], [598, 180, 218, 227], [834, 302, 218, 105], [834, 546, 218, 105], [598, 546, 218, 105]]
    .forEach(c => poner(interfaz, ...c, 0.2, '#6a45e0'));
  [[362, 302, 218, 105], [834, 180, 218, 105]].forEach(c => poner(interfaz, ...c, 0.36, '#ffd23c'));

  const rutas = [
    ['GET', '/api/medicos/3/disponibilidad', '200', '#1f7a5c'],
    ['POST', '/api/citas', '201', '#1f7a5c'],
    ['POST', '/api/citas', '409', '#c23218'],
    ['PUT', '/api/citas/12/reprogramar', '200', '#1f7a5c'],
    ['GET', '/api/pacientes/8/historial', '200', '#1f7a5c'],
  ];
  const api = placa('#33208a', (texto, pieza) => {
    pieza(0, 0, 1100, 700, 35, '#33208a');
    texto('API', 50, 88, 46, '#ffffff', 800);
    texto('Autenticación, reglas de negocio y validación', 160, 86, 29, '#d6cbff', 500);
    rutas.forEach(([m, r, c], i) => {
      pieza(50, 135 + i * 106, 1000, 86, 16, '#4730a8');
      texto(m, 82, 190 + i * 106, 30, '#ffd23c', 800);
      texto(r, 205, 190 + i * 106, 31, '#ffffff', 600);
    });
  });
  rutas.forEach(([, , c, tono], i) => {
    const b = poner(api, 905, 149 + i * 106, 125, 58, 0.22, tono, 0.14);
    const etiqueta = new T.Mesh(new T.PlaneGeometry(1.25, 0.58), new T.MeshBasicMaterial({ transparent: true, map: (() => {
      const l = document.createElement('canvas');
      l.width = 250; l.height = 116;
      const x = l.getContext('2d');
      x.font = `800 64px ${letra}`; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(c, 125, 80);
      const t = new T.CanvasTexture(l); t.colorSpace = T.SRGBColorSpace; return t;
    })() }));
    etiqueta.rotation.x = -Math.PI / 2;
    etiqueta.position.copy(b.position);
    etiqueta.position.y += 0.23;
    api.add(etiqueta);
  });

  const filas = [
    ['41', 'Dra. Vera', '08:00', 'Reservada'], ['42', 'Dr. Ruiz', '08:00', 'Reservada'],
    ['43', 'Dra. Vera', '09:00', 'Cancelada'], ['44', 'Dra. León', '09:00', 'Reservada'],
    ['45', 'Dra. Vera', '10:00', 'Reservada'],
  ];
  const base = placa('#e4dcfb', (texto, pieza) => {
    pieza(0, 0, 1100, 700, 35, '#f6f3ff');
    texto('Citas', 50, 88, 46, '#1d1233', 800);
    texto('Tabla relacional', 185, 86, 29, '#5b5170', 500);
    pieza(50, 122, 1000, 76, 14, '#4a21c9');
    ['Id', 'Medico', 'Inicio', 'Estado'].forEach((t, i) => texto(t, [80, 215, 525, 760][i], 171, 30, '#ffffff', 800));
    filas.forEach((f, j) => {
      if (j % 2 === 0) pieza(50, 206 + j * 90, 1000, 82, 10, '#e6defb');
      f.forEach((t, i) => texto(t, [80, 215, 525, 760][i], 258 + j * 90, 31, t === 'Cancelada' ? '#a82613' : '#1d1233', i ? 600 : 500));
    });
  });

  // Porcentaje de casos simulados cerrados a tiempo, por mes (los mismos de la segunda escena).
  const cumplimiento = [90.9, 85.8, 82.1, 74.3, 76.3, 73.2, 81.8, 79.3, 84.6, 79.4, 73.3, 72.0];
  const analisis = placa('#ffffff', (texto, pieza) => {
    pieza(0, 0, 1100, 700, 35, '#ffffff');
    texto('79,1 %', 50, 112, 76, '#4a21c9', 800);
    texto('de los casos simulados cerró a tiempo', 330, 104, 31, '#1d1233', 600);
    'EFMAMJJASOND'.split('').forEach((t, i) => texto(t, 82 + i * 85, 662, 29, '#5b5170', 600, 'center'));
  });
  const barras = cumplimiento.map((v, i) => {
    return poner(analisis, 54 + i * 85, 520, 56, 90, (v - 60) * 0.085, i === 11 ? '#ffd23c' : '#6a45e0', 0.06);
  });

  const placas = [interfaz, api, base, analisis];
  let activa = 0;
  let abierto = 0.02;
  let toco = false;
  let espera = 0;
  const giro = { x: 0, y: 0, mx: 0, my: 0 };

  // La capa elegida queda a la vista: las de encima se separan.
  const alturas = () => {
    const y = [0];
    for (let i = 1; i < 4; i++) y.push(y[i - 1] - (i === activa ? 5 : 0.95));
    const centro = (y[0] + y[3]) / 2;
    return y.map(v => v - centro);
  };
  alturas().forEach((v, i) => { placas[i].position.y = v; });

  const elegir = i => {
    activa = i;
    espera = 0;
    botones.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    pedir();
  };
  botones.forEach((b, i) => b.addEventListener('click', () => { toco = true; elegir(i); }));
  caja.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || quieto.matches) return;
    const c = lienzo.getBoundingClientRect();
    giro.mx = ((e.clientX - c.left) / c.width - 0.5) * 0.45;
    giro.my = ((e.clientY - c.top) / c.height - 0.5) * 0.16;
    pedir();
  });
  caja.addEventListener('pointerleave', () => { giro.mx = giro.my = 0; pedir(); });

  const medir = () => {
    const w = lienzo.clientWidth;
    const h = lienzo.clientHeight;
    if (!w || !h) return;
    pintor.setSize(w, h, false);
    const medio = Math.max(7.05, 6.2 * w / h);
    camara.left = -medio; camara.right = medio;
    camara.top = medio * h / w; camara.bottom = -camara.top;
    camara.updateProjectionMatrix();
    pedir();
  };
  new ResizeObserver(medir).observe(lienzo);

  escenas.push({
    lienzo,
    pintar(dt) {
      if (!pausado && !toco) {
        espera += dt;
        if (espera > 4.5) elegir((activa + 1) % 4);
      }
      const k = quieto.matches ? 1 : 1 - Math.exp(-dt * 4.5);
      let resto = 0;
      alturas().forEach((v, i) => {
        const p = placas[i].position;
        p.y += (v - p.y) * k;
        resto += Math.abs(v - p.y);
      });
      // Las barras crecen solo cuando su capa está abierta.
      const alto = activa === 3 ? 1 : 0.02;
      abierto += (alto - abierto) * k;
      barras.forEach(b => { b.scale.y = abierto; });
      resto += Math.abs(alto - abierto);
      giro.x += (giro.my - giro.x) * k;
      giro.y += (giro.mx - giro.y) * k;
      resto += Math.abs(giro.my - giro.x) + Math.abs(giro.mx - giro.y);
      grupo.rotation.set(giro.x, -0.42 + giro.y, 0);
      pintor.render(mundo, camara);
      return resto > 0.002 || (!pausado && !toco);
    },
  });
  return lienzo;
}

/* ---------- 2. De puntos sueltos a una respuesta ---------- */

function crearPuntos(T) {
  // Casos simulados del panel de plazos, de enero a diciembre: [a tiempo, tarde].
  const MESES = [[179, 18], [175, 29], [234, 51], [194, 67], [171, 53], [219, 80], [239, 53], [191, 50], [220, 40], [201, 52], [189, 69], [170, 66]];
  const NOMBRES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const TOTAL = MESES.flat().reduce((a, b) => a + b);

  const relato = document.querySelector('.relato');
  const lienzo = document.getElementById('puntos');
  const rotulos = document.querySelector('.rotulos');
  const pasos = [...relato.querySelectorAll('.paso')];
  document.body.classList.add('con-puntos');

  const pintor = preparar(T, lienzo);
  const mundo = new T.Scene();
  const camara = new T.PerspectiveCamera(28, 1, 1, 200);
  mundo.add(new T.HemisphereLight(0xffffff, 0xb9a8f2, 2.4));
  const sol = new T.DirectionalLight(0xffffff, 1.8);
  sol.position.set(-6, 12, 10);
  mundo.add(sol);
  const bolas = new T.InstancedMesh(new T.IcosahedronGeometry(0.15, 2), new T.MeshStandardMaterial({ roughness: 0.55 }), TOTAL);
  bolas.frustumCulled = false;
  const grupo = new T.Group();
  grupo.add(bolas);
  mundo.add(grupo);

  let semilla = 7;
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  const PASO = 0.34;
  const ANCHO = 1.75;
  const violeta = new T.Color('#5a31d6');
  const rojo = new T.Color('#e2452b');
  const casos = [];
  const lugar = (mes, n) => [
    (mes - 5.5) * ANCHO + ((n % 4) - 1.5) * PASO,
    Math.floor(n / 16) * PASO,
    (Math.floor(n / 4) % 4 - 1.5) * PASO,
  ];
  const topes = [];
  MESES.forEach(([bien, tarde], mes) => {
    const n = bien + tarde;
    const orden = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [orden[i], orden[j]] = [orden[j], orden[i]]; }
    const base = Math.ceil(bien / 16) * PASO + 0.55;
    topes.push(base + Math.ceil(tarde / 16) * PASO);
    for (let i = 0; i < n; i++) {
      const esTarde = i >= bien;
      const c = lugar(mes, esTarde ? i - bien : i);
      if (esTarde) c[1] += base;
      casos.push({
        a: [(azar() - 0.5) * 21, azar() * 11 - 1.5, (azar() - 0.5) * 9],
        b: lugar(mes, orden[i]), c, esTarde, r: azar(), f: azar() * 6.28,
      });
    }
  });

  const marcas = NOMBRES.map((t, i) => {
    const mes = document.createElement('span');
    mes.textContent = t;
    const valor = document.createElement('span');
    valor.className = 'valor';
    const [b, m] = MESES[i];
    valor.textContent = `${(b / (b + m) * 100).toFixed(1).replace('.', ',')} %`;
    rotulos.append(mes, valor);
    return { mes, valor };
  });

  let w = 0;
  let h = 0;
  const v = new T.Vector3();
  const rotular = () => {
    const vertical = w <= 820 || w <= h;
    const poner = (el, x, y, z, dy) => {
      v.set(x, y, z).applyMatrix4(grupo.matrixWorld).project(camara);
      el.style.transform = `translate(${(v.x + 1) / 2 * w}px, ${(1 - v.y) / 2 * h}px) translate(-50%, ${dy})`;
    };
    marcas.forEach(({ mes, valor }, i) => {
      const x = (i - 5.5) * ANCHO;
      poner(mes, x, -0.45, 0.5, '0');
      poner(valor, x, topes[i] + 0.15, 0, '-100%');
      // En pantallas angostas solo caben el mejor mes y el peor.
      valor.hidden = (vertical || w < 1150) && i !== 0 && i !== 11;
    });
  };
  const medir = () => {
    w = lienzo.clientWidth;
    h = lienzo.clientHeight;
    if (!w || !h) return;
    pintor.setSize(w, h, false);
    const vertical = w <= 820 || w <= h;
    const acostado = vertical && w > h;
    const lado = vertical && !acostado ? { x: 0.5, y: 0.66, ancho: 0.9, alto: 0.46 } : { x: 0.665, y: 0.54, ancho: 0.56, alto: 0.62 };
    camara.aspect = w / h;
    const tan = Math.tan(camara.fov * Math.PI / 360);
    const d = Math.max(21.5 / (2 * tan * camara.aspect * lado.ancho), 9.5 / (2 * tan * lado.alto));
    camara.position.set(0, 3.6 + d * 0.12, d + 1);
    camara.lookAt(0, 3.6, 0);
    camara.setViewOffset(w, h, (0.5 - lado.x) * w, (0.5 - lado.y) * h, w, h);
    camara.updateProjectionMatrix();
    camara.updateMatrixWorld();
    escenaPuntos.sucio = true;
    pedir();
  };

  const m = new T.Matrix4();
  const tono = new T.Color();
  let meta = 0;
  let fase = 0;
  let tiempo = 0;
  const leer = () => {
    const c = relato.getBoundingClientRect();
    const p = limitar(-c.top / (c.height - innerHeight), 0, 1);
    // Cada paso se detiene un momento antes de cambiar al siguiente.
    meta = suave(limitar((p - 0.16) / 0.24, 0, 1)) + suave(limitar((p - 0.56) / 0.24, 0, 1));
    pasos.forEach((e, i) => e.classList.toggle('actual', i === Math.round(meta)));
    if (quieto.matches) meta = Math.round(meta);
    pedir();
  };
  const colocar = () => {
    casos.forEach((c, i) => {
      const t1 = suave(limitar((fase - c.r * 0.45) / 0.55, 0, 1));
      const t2 = suave(limitar((fase - 1 - c.r * 0.45) / 0.55, 0, 1));
      const flota = (1 - t1) * 0.25;
      const q = [0, 1, 2].map(k => (c.a[k] + (c.b[k] - c.a[k]) * t1) * (1 - t2) + c.c[k] * t2);
      m.makeTranslation(q[0] + Math.sin(tiempo * 0.5 + c.f) * flota, q[1] + Math.cos(tiempo * 0.4 + c.f) * flota, q[2]);
      bolas.setMatrixAt(i, m);
      if (c.esTarde) bolas.setColorAt(i, tono.copy(violeta).lerp(rojo, t2));
    });
    bolas.instanceMatrix.needsUpdate = true;
    if (bolas.instanceColor) bolas.instanceColor.needsUpdate = true;
  };
  casos.forEach((_, i) => bolas.setColorAt(i, violeta));

  const escenaPuntos = {
    lienzo,
    sucio: true,
    pintar(dt) {
      const k = quieto.matches ? 1 : 1 - Math.exp(-dt * 7);
      const falta = meta - fase;
      fase = Math.abs(falta) < 0.001 ? meta : fase + falta * k;
      const flotando = !pausado && fase < 0.99;
      if (flotando) tiempo += dt;
      grupo.rotation.y = -0.5 * (1 - limitar(fase, 0, 1)) - 0.1;
      grupo.updateMatrixWorld();
      if (flotando || falta || this.sucio) { colocar(); rotular(); this.sucio = false; }
      rotulos.classList.toggle('ver', fase > 0.9);
      rotulos.classList.toggle('con-valor', fase > 1.9);
      pintor.render(mundo, camara);
      return flotando || fase !== meta;
    },
  };
  escenas.push(escenaPuntos);
  new ResizeObserver(() => { medir(); leer(); }).observe(lienzo);
  addEventListener('scroll', leer, { passive: true });
  leer();
  return lienzo;
}

/* ---------- Arranque ---------- */

profundidad();

const prueba = document.createElement('canvas');
if (prueba.getContext('webgl2')) {
  try {
    const [T] = await Promise.all([
      import('./vendor/three.module.min.js'),
      Promise.race([
        Promise.all([500, 600, 800].map(p => document.fonts.load(`${p} 20px "Hanken Grotesk"`))),
        new Promise(r => setTimeout(r, 2500)),
      ]).catch(() => {}),
    ]);
    const vigia = new IntersectionObserver(entradas => {
      for (const e of entradas) visibles[e.isIntersecting ? 'add' : 'delete'](e.target);
      pedir();
    });
    vigia.observe(crearCapas(T));
    vigia.observe(crearPuntos(T));
    const nombrar = () => pausas.forEach(b => {
      b.hidden = false;
      b.textContent = pausado ? 'Reanudar animación' : 'Pausar animación';
    });
    nombrar();
    pausas.forEach(b => b.addEventListener('click', () => { pausado = !pausado; nombrar(); pedir(); }));
  } catch (error) {
    console.warn('No se pudo iniciar la escena 3D:', error);
  }
}
