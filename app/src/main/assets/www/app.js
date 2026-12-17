'use strict';
const $ = s => document.querySelector(s);
// crea elementos usando textContent: los nombres de archivo nunca se interpretan como HTML
function el(tag, props = {}, ...hijos) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...hijos);
  return e;
}
const boton = (texto, onclick, props = {}) => el('button', {textContent: texto, onclick, type: 'button', ...props});

function aviso(t) {
  const d = el('div', {textContent: t});
  $('#avisos').append(d);
  setTimeout(() => d.remove(), 3500);
}
window.aviso = aviso;
const ok = error => { if (error) aviso(error); return !error; };

// ---------- rutas: por dentro "Carpeta/archivo", en pantalla "C:\Carpeta\archivo" ----------
const ver = r => 'C:\\' + r.split('/').join('\\');
const unir = (a, b) => a ? a + '/' + b : b;
const padre = r => r.split('/').slice(0, -1).join('/');
const base = r => r.split('/').pop();
const ext = r => (base(r).includes('.') ? base(r).split('.').pop().toLowerCase() : '');
const listar = r => {
  const l = JSON.parse(Android.listar(r));
  return l && l.sort((a, b) => (b.carpeta - a.carpeta) || a.nombre.localeCompare(b.nombre));
};
const nombreValido = n => n && !/[\\/:*?"<>|]/.test(n) && n !== '.' && n !== '..';

// ---------- ventanas ----------
let ventanas = [], z = 1, serie = 0, activa = null;

function ventana(titulo, {ancho = 460, alto = 340, alCerrar} = {}) {
  const area = $('#escritorio').getBoundingClientRect();
  const cuerpo = el('div', {className: 'cuerpo'});
  const texto = el('span', {textContent: titulo});
  const v = {id: ++serie, cuerpo, alCerrar, min: false, nombre: titulo};
  const marco = el('section', {className: 'ventana'});
  const barra = el('div', {className: 'titulo'}, texto,
    boton('—', () => minimizar(v)),
    boton('▢', () => { marco.classList.toggle('max'); enfocar(v); }),
    boton('✕', () => cerrar(v)));
  marco.append(barra, cuerpo);
  const n = ventanas.length % 5;
  Object.assign(marco.style, {width: Math.min(ancho, area.width) + 'px', height: Math.min(alto, area.height) + 'px',
    left: Math.max(0, Math.min(100 + n * 24, area.width - ancho)) + 'px', top: Math.max(0, Math.min(10 + n * 24, area.height - alto)) + 'px'});
  if (area.width < 600 || area.height < 300) marco.classList.add('max');
  Object.assign(v, {marco, titulo: t => { texto.textContent = v.nombre = t; dibujarTareas(); }});
  marco.addEventListener('pointerdown', () => activa !== v && enfocar(v));
  barra.addEventListener('pointerdown', ev => {
    if (ev.target.tagName === 'BUTTON' || marco.classList.contains('max')) return;
    const dx = ev.clientX - marco.offsetLeft, dy = ev.clientY - marco.offsetTop;
    barra.setPointerCapture(ev.pointerId);
    barra.onpointermove = m => {
      marco.style.left = Math.max(-marco.offsetWidth + 80, Math.min(area.width - 80, m.clientX - dx)) + 'px';
      marco.style.top = Math.max(0, Math.min(area.height - 40, m.clientY - dy)) + 'px';
      colocarWeb();
    };
    barra.onpointerup = barra.onpointercancel = () => { barra.onpointermove = null; };
  });
  $('#escritorio').append(marco);
  ventanas.push(v);
  enfocar(v);
  return v;
}
function enfocar(v) {
  activa = v; v.min = false; v.marco.hidden = false; v.marco.style.display = '';
  v.marco.style.zIndex = ++z;
  $('#menu').hidden = true;
  dibujarTareas();
}
function siguiente() {
  return ventanas.filter(v => !v.min).sort((a, b) => b.marco.style.zIndex - a.marco.style.zIndex)[0] || null;
}
function minimizar(v) {
  v.min = true; v.marco.style.display = 'none';
  activa = siguiente(); dibujarTareas();
}
function cerrar(v) {
  if (!ventanas.includes(v) || (v.alCerrar && v.alCerrar() === false)) return;
  v.marco.remove();
  ventanas = ventanas.filter(x => x !== v);
  activa = siguiente(); dibujarTareas();
}
function dibujarTareas() {
  $('#tareas').replaceChildren(...ventanas.map(v =>
    boton(v.nombre.slice(0, 18), () => (activa === v ? minimizar(v) : enfocar(v)), {className: activa === v ? 'activa' : ''})));
  colocarWeb();
}
window.atras = () => {
  if (bloqueado) return;
  if (!$('#menu').hidden) { $('#menu').hidden = true; colocarWeb(); } else if (activa) cerrar(activa);
};

// ---------- navegador ----------
let nav = null;
function colocarWeb() {
  if (!nav) return;
  const visible = !bloqueado && activa === nav.v && $('#menu').hidden;
  const r = nav.hueco.getBoundingClientRect();
  Android.ventanaWeb(r.left, r.top, r.width, r.height, visible);
}
function direccion(t) {
  t = t.trim();
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(t)) return 'https://' + t;
  return 'https://www.google.com/search?q=' + encodeURIComponent(t);
}
function navegador(url) {
  if (nav) { enfocar(nav.v); if (url) Android.ir(url); return; }
  const v = ventana('Navegador', {ancho: 700, alto: 500, alCerrar: () => {
    Android.web('cerrar'); Android.ventanaWeb(0, 0, 1, 1, false); nav = null;
  }});
  const campo = el('input', {className: 'crece', placeholder: 'Buscar o escribir dirección', inputMode: 'url'});
  const form = el('form', {className: 'herr'},
    boton('←', () => Android.web('atras')), boton('→', () => Android.web('adelante')),
    boton('⟳', () => Android.web('recargar')), campo, el('button', {textContent: 'Ir'}));
  form.onsubmit = e => { e.preventDefault(); if (campo.value.trim()) Android.ir(direccion(campo.value)); campo.blur(); };
  const hueco = el('div', {className: 'web', textContent: 'Navegador'});
  v.cuerpo.append(form, hueco);
  nav = {v, campo, hueco};
  new ResizeObserver(colocarWeb).observe(hueco);
  Android.ir(url || 'https://www.google.com');
  colocarWeb();
}
window.alNavegar = u => { if (nav && u !== 'about:blank') nav.campo.value = u; };
window.alDescargar = n => { aviso('Guardado en C:\\Descargas\\' + n); refrescar(); };

// ---------- abrir e instalar ----------
const exploradores = new Set();
const refrescar = () => { exploradores.forEach(f => f()); dibujarIconos(); };
const programas = () => (listar('Programas') || []).filter(f => f.carpeta && !f.nombre.startsWith('.'));
const ejecutar = nombre => navegador('https://' + nombre.toLowerCase() + '.programa.local/index.html');
const urlC = r => 'https://escritorio.local/_c/' + r.split('/').map(encodeURIComponent).join('/');

function instalar(r) {
  const res = JSON.parse(Android.instalar(r));
  if (res.error) return res.error;
  refrescar();
  return 'Instalado: ' + res.nombre;
}
const SIN_APK = 'Los .exe y .msi de Windows no se pueden instalar dentro del escritorio. Se quedan guardados en C:.';

function abrir(r) {
  if (Android.tipoDe(r) === 'carpeta') return explorador(r);
  const e = ext(r);
  if (e === 'apk') {
    if (confirm('¿Instalar ' + base(r) + ' con el instalador de Android?\n(Android pedirá permiso para instalar apps desconocidas)'))
      ok(Android.instalarApk(r)) && aviso('Abriendo el instalador de Android…');
    return;
  }
  if (['exe', 'msi'].includes(e)) return aviso(SIN_APK);
  if (['zip', 'html', 'htm'].includes(e)) {
    if (confirm('¿Instalar ' + base(r) + ' como programa?')) aviso(instalar(r));
    return;
  }
  if (['bat', 'cmd'].includes(e)) return terminal(r);
  if (e === 'chispa') {
    // Aceptar ejecuta; Cancelar abre el código para leerlo o cambiarlo
    return confirm('¿Ejecutar ' + base(r) + '?\n(Cancelar para ver el código)') ? lanzarChispa(r) : notas(r);
  }
  const tag = {png: 'img', jpg: 'img', jpeg: 'img', gif: 'img', webp: 'img', bmp: 'img', svg: 'img',
    mp4: 'video', webm: 'video', mp3: 'audio', wav: 'audio', ogg: 'audio', m4a: 'audio'}[e];
  if (e === 'py' || (e === 'js')) {
    return confirm('¿Ejecutar ' + base(r) + '?\n(Cancelar para ver el código)') ? terminal(null, false, (e === 'py' ? 'python "' : 'js "') + ver(r) + '"') : notas(r);
  }
  if (!tag) return notas(r);
  ventana(base(r)).cuerpo.append(el(tag, {className: 'medio', src: urlC(r), controls: true}));
}

// ---------- apps ----------
function explorador(inicio = '') {
  let ruta = inicio, sel = null, copiado = null;
  const v = ventana('Archivos', {alCerrar: () => exploradores.delete(pintar)});
  const camino = el('b', {className: 'crece'});
  const lista = el('div', {className: 'lista'});
  const pedir = (msg, previo = '') => {
    const n = (prompt(msg, previo) || '').trim();
    if (n && !nombreValido(n)) { aviso('Nombre no válido'); return ''; }
    return n;
  };
  const conSel = f => () => (sel ? f(unir(ruta, sel)) : aviso('Toca un archivo para seleccionarlo'));
  const herr = el('div', {className: 'herr'},
    boton('↑', () => { ruta = padre(ruta); sel = null; pintar(); }), camino,
    boton('Abrir', conSel(abrir)),
    boton('+ Carpeta', () => { const n = pedir('Nombre de la carpeta'); if (n) ok(Android.crearCarpeta(unir(ruta, n))); refrescar(); }),
    boton('Copiar', conSel(r => { copiado = r; aviso('Copiado. Entra a una carpeta y pulsa Pegar'); })),
    boton('Pegar', () => {
      if (!copiado) return aviso('No hay nada copiado');
      let n = base(copiado);
      while (Android.tipoDe(unir(ruta, n))) n = 'copia-' + n;
      ok(Android.copiar(copiado, unir(ruta, n), false)); refrescar();
    }),
    boton('Renombrar', conSel(r => { const n = pedir('Nuevo nombre', base(r)); if (n) ok(Android.copiar(r, unir(padre(r), n), true)); sel = null; refrescar(); })),
    boton('Borrar', conSel(r => { if (confirm('¿Borrar ' + base(r) + '?')) ok(Android.borrar(r)); sel = null; refrescar(); })));
  function pintar() {
    if (ruta && Android.tipoDe(ruta) !== 'carpeta') ruta = '';
    camino.textContent = ver(ruta);
    const items = listar(ruta) || [];
    lista.replaceChildren(...items.map(f => el('div', {
      className: 'fila' + (sel === f.nombre ? ' sel' : ''),
      // primer toque selecciona, segundo toque abre
      onclick: () => {
        if (sel !== f.nombre) { sel = f.nombre; return pintar(); }
        if (f.carpeta) { ruta = unir(ruta, f.nombre); sel = null; pintar(); } else abrir(unir(ruta, f.nombre));
      }
    }, dibujo(f.carpeta ? 'carpeta' : 'archivo'), el('span', {textContent: f.nombre}),
      el('small', {textContent: f.carpeta ? '' : Math.ceil(f.tam / 1024) + ' KB'}))));
    if (!items.length) lista.append(el('div', {className: 'fila', textContent: 'Carpeta vacía'}));
  }
  v.cuerpo.append(herr, lista);
  exploradores.add(pintar);
  pintar();
}

function notas(r) {
  let original = '';
  if (r) {
    const d = JSON.parse(Android.leer(r));
    if (d.texto === undefined) return aviso('No se puede abrir como texto');
    original = d.texto;
  }
  const area = el('textarea', {value: original, spellcheck: false});
  const v = ventana(r ? base(r) : 'Bloc de notas', {alCerrar: () => area.value === original || confirm('¿Cerrar sin guardar?')});
  const guardar = () => {
    if (!r) {
      const n = (prompt('Guardar en Documentos como', 'nota.txt') || '').trim();
      if (!n) return;
      if (!nombreValido(n)) return aviso('Nombre no válido');
      if (Android.tipoDe('Documentos/' + n) && !confirm('Ya existe. ¿Reemplazar?')) return;
      r = 'Documentos/' + n;
    }
    if (ok(Android.escribir(r, area.value))) { original = area.value; v.titulo(base(r)); aviso('Guardado'); refrescar(); }
  };
  const probar = () => { guardar(); if (r && ext(r) === 'chispa') lanzarChispa(r); else aviso('Guárdalo con un nombre que termine en .chispa'); };
  const instalarApp = () => { guardar(); if (r && ext(r) === 'chispa') aviso(instalarChispa(r)); else aviso('Guárdalo con un nombre que termine en .chispa'); };
  v.cuerpo.append(el('div', {className: 'herr'}, boton('Guardar', guardar), boton('▶ Ejecutar', probar), boton('Instalar como app', instalarApp)), area);
}

function calculadora() {
  const v = ventana('Calculadora', {ancho: 260, alto: 360});
  const pantalla = el('output', {textContent: '0'});
  let a = null, op = null, nuevo = true;
  const num = () => parseFloat(pantalla.textContent);
  const operar = () => {
    if (op === null || a === null) return;
    const b = num();
    const r = {'+': a + b, '−': a - b, '×': a * b, '÷': a / b}[op];
    pantalla.textContent = Number.isFinite(r) ? String(+r.toPrecision(12)) : 'Error';
  };
  const tecla = k => {
    if (pantalla.textContent === 'Error') { pantalla.textContent = '0'; a = op = null; nuevo = true; }
    if (/[0-9.]/.test(k)) {
      if (nuevo) { pantalla.textContent = k === '.' ? '0.' : k; nuevo = false; }
      else if (k !== '.' || !pantalla.textContent.includes('.')) pantalla.textContent = pantalla.textContent === '0' && k !== '.' ? k : pantalla.textContent + k;
    } else if (k === 'C') { pantalla.textContent = '0'; a = op = null; nuevo = true; }
    else if (k === '±') pantalla.textContent = String(-num());
    else if (k === '%') { pantalla.textContent = String(num() / 100); nuevo = true; }
    else if (k === '⌫') pantalla.textContent = pantalla.textContent.slice(0, -1) || '0';
    else if (k === '=') { operar(); a = op = null; nuevo = true; }
    else { if (!nuevo) operar(); a = num(); op = k; nuevo = true; }
  };
  v.cuerpo.append(el('div', {className: 'calc'}, pantalla,
    ...['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '⌫', '0', '.', '='].map(k => boton(k, () => tecla(k)))));
}

function pintura() {
  const v = ventana('Pintura', {ancho: 480, alto: 420});
  const lienzo = el('canvas', {width: 600, height: 400});
  const g = lienzo.getContext('2d');
  const color = el('input', {type: 'color', value: '#1d4ed8'});
  const grosor = el('select', {}, ...[2, 5, 12, 24].map(n => el('option', {value: n, textContent: n + ' px'})));
  const limpiar = () => { g.fillStyle = '#fff'; g.fillRect(0, 0, 600, 400); };
  limpiar();
  const punto = e => { const r = lienzo.getBoundingClientRect(); return [(e.clientX - r.left) * 600 / r.width, (e.clientY - r.top) * 400 / r.height]; };
  lienzo.onpointerdown = e => {
    lienzo.setPointerCapture(e.pointerId);
    g.strokeStyle = color.value; g.lineWidth = +grosor.value; g.lineCap = g.lineJoin = 'round';
    let [x, y] = punto(e);
    lienzo.onpointermove = m => { g.beginPath(); g.moveTo(x, y); [x, y] = punto(m); g.lineTo(x, y); g.stroke(); };
    lienzo.onpointerup = lienzo.onpointercancel = () => { lienzo.onpointermove = null; };
  };
  // guarda el dibujo como .svg para que se pueda volver a abrir
  const guardar = () => {
    const n = 'dibujo-' + Date.now() + '.svg';
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><image width="600" height="400" href="' + lienzo.toDataURL('image/png') + '"/></svg>';
    if (ok(Android.escribir('Imagenes/' + n, svg))) { aviso('Guardado en C:\\Imagenes'); refrescar(); }
  };
  v.cuerpo.append(el('div', {className: 'herr'}, color, grosor, boton('Limpiar', limpiar), boton('Guardar', guardar)), lienzo);
}

const FONDOS = {
  'Nebulosa': 'radial-gradient(ellipse 60% 45% at 78% 45%,#1d6fff66,transparent 70%),linear-gradient(115deg,transparent 46%,#2f8cff55 50%,transparent 54%),linear-gradient(65deg,transparent 60%,#7c3aed44 66%,transparent 72%),#02040a',
  'Azul': 'linear-gradient(135deg,#0f2c4d,#2f80ed)', 'Noche': 'linear-gradient(160deg,#05060a,#27204a)',
  'Bosque': 'linear-gradient(135deg,#0b3d2e,#3aa76d)', 'Atardecer': 'linear-gradient(135deg,#4a1c40,#e8743b)'
};
function preferencia(clave, valor) {
  try {
    if (valor !== undefined) localStorage.setItem(clave, valor);
    return localStorage.getItem(clave);
  } catch { return null; }
}
function configuracion() {
  const v = ventana('Configuración', {ancho: 380, alto: 380});
  const s = JSON.parse(Android.sistema());
  const gb = n => (n / 1073741824).toFixed(1) + ' GB';
  v.cuerpo.append(el('div', {className: 'hoja'},
    el('b', {textContent: 'Fondo de pantalla'}), selectorFondo('fondo'),
    el('b', {textContent: 'Fondo de inicio (bloqueo)'}), selectorFondo('bloqueo'),
    el('b', {textContent: 'Contraseña'}), ...ajustesClave(),
    el('b', {textContent: 'Sistema'}),
    el('div', {textContent: 'Equipo: ' + s.modelo}), el('div', {textContent: 'Android: ' + s.android}),
    el('div', {textContent: 'Batería: ' + s.bateria + '%'}), el('div', {textContent: 'Espacio libre: ' + gb(s.libre) + ' de ' + gb(s.total)}),
    el('b', {textContent: 'Programas instalados'}),
    ...instalados().map(p => el('div', {}, p.nombre + ' ', boton('Desinstalar', () => {
      if (confirm('¿Desinstalar ' + p.nombre + '?')) { ok(Android.borrar(p.ruta)); refrescar(); cerrar(v); configuracion(); }
    }))), instalados().length ? '' : el('div', {textContent: 'Ninguno todavía'})));
}

// ---------- terminal ----------
// Paquetes del escritorio: programas listos para instalar con "pkg instalar"
const PAQUETES = {
  'trivia': {desc: 'Juego de preguntas en Chispa', archivos: {'Documentos/trivia.chispa': `app "Trivia"
icono "🧠"

puntos = 0
mostrar "Responde escribiendo el número de la opción"

boton "Pregunta 1"
    r = preguntar "¿Cuánto es 12 x 12? 1) 124  2) 144  3) 134"
    si r == "2"
        puntos = puntos + 1
        mostrar "¡Correcto!"
    sino
        mostrar "Era la 2: 144"
    fin
fin

boton "Pregunta 2"
    r = preguntar "¿En qué carpeta caen las descargas? 1) C:\\Descargas  2) C:\\Imagenes  3) C:\\Programas"
    si r == "1"
        puntos = puntos + 1
        mostrar "¡Correcto!"
    sino
        mostrar "Era la 1: C:\\Descargas"
    fin
fin

boton "Pregunta 3"
    r = preguntar "¿Qué orden guarda texto? 1) leer  2) guardar  3) abrir"
    si r == "2"
        puntos = puntos + 1
        mostrar "¡Correcto!"
    sino
        mostrar "Era la 2: guardar"
    fin
fin

boton "Ver mi puntaje"
    si puntos == 3
        mostrar "¡Perfecto! 3 de 3 ⭐"
    sino
        mostrar "Tu puntaje: " + puntos + " de 3"
    fin
fin
`}},
  'ahorcado': {desc: 'Juego del ahorcado en Chispa', archivos: {'Documentos/ahorcado.chispa': `app "Ahorcado"
icono "🔤"

palabras = ["gato", "casa", "perro", "tren", "chispa", "ventana"]
oculta = elemento(palabras, azar(1, largo(palabras)))
fallas = 0
halladas = ""
titulo "Ahorcado - una letra por vez"

boton "Probar letra"
    letra = preguntar "¿Qué letra?"
    si largo(letra) != 1
        mostrar "Escribe una sola letra"
    sino
        si oculta == letra
            halladas = halladas + letra
            mostrar "¡Está! Llevas: " + halladas
        sino
            fallas = fallas + 1
            mostrar "No está. Fallas: " + fallas + " de 6"
        fin
    fin
    si fallas >= 6
        mostrar "Perdiste. La palabra era: " + oculta
    fin
fin

boton "Arriesgar palabra"
    dicha = preguntar "¿Cuál es la palabra?"
    si dicha == oculta
        mostrar "¡Ganaste! 🎉"
    sino
        mostrar "No era. Sigue jugando"
    fin
fin
`}},
  'convertidor': {desc: 'Convierte unidades en Chispa', archivos: {'Documentos/convertidor.chispa': `app "Convertidor"
icono "📏"

boton "Kilómetros a millas"
    km = numero(preguntar "¿Cuántos km?")
    mostrar km + " km = " + redondear(km * 0.6214, 2) + " millas"
fin

boton "Celsius a Fahrenheit"
    c = numero(preguntar "¿Grados C?")
    mostrar c + " °C = " + redondear(c * 9 / 5 + 32, 1) + " °F"
fin

boton "Soles a dólares"
    s = numero(preguntar "¿Cuántos soles?")
    mostrar "S/ " + s + " ≈ $ " + redondear(s / 3.75, 2)
fin
`}},
  'hola-python': {desc: 'Primer script de Python', archivos: {'Documentos/hola.py': `# Ejecútalo en la Terminal: python hola.py\nnombre = input("¿Cómo te llamas? ")\nprint("Hola,", nombre)\nfor i in range(1, 6):\n    print(i, "x 7 =", i * 7)\n`}},
  'hola-js': {desc: 'Primer script de JavaScript', archivos: {'Documentos/hola.js': `// Ejecútalo en la Terminal: js hola.js\nfor (let i = 1; i <= 5; i++) console.log(i, 'x 7 =', i * 7);\nconsole.log('Listo, bienvenido a Escritorio X');\n`}}
};

const AYUDA = `dir [ruta]        ver archivos
cd <ruta>         cambiar de carpeta
md / rd [/s]      crear o borrar carpeta
type <archivo>    leer un archivo
echo texto > a    escribir (>> añade)
copy / move / ren origen destino
del <archivo>     borrar
tree              árbol de carpetas
start <algo>      abrir archivo, programa o web
instalar <algo>   instalar .zip, .html o .chispa
apk <archivo>     instalar un .apk con Android
wget <url>        descargar una dirección a C:\\Descargas
pkg listar        ver los paquetes del escritorio
pkg instalar <n>  instalar un paquete
pkg quitar <n>    desinstalar un paquete
chispa            modo interactivo de Chispa
chispa <archivo>  ejecutar un programa Chispa
python [archivo.py | código]
js [archivo.js | código]
powershell        abrir PowerShell
chispa mostrar 2+2   probar una línea
tasklist / taskkill <n>
whoami, hostname, df, systeminfo, ver, date, time, cls, exit
Los archivos .bat se ejecutan escribiendo su nombre.
Usa comillas si el nombre tiene espacios.`;

function terminal(guion, azul = false, inicial = '') {
  let cwd = '', interactivo = null;
  const v = ventana(azul ? 'PowerShell' : 'Símbolo del sistema', {ancho: 520, alto: 340, alCerrar: () => { lenguajes.parar(); }});
  const salida = el('pre');
  const pre = el('span');
  const campo = el('input', {autocapitalize: 'off', autocomplete: 'off', spellcheck: false});
  const form = el('form', {}, pre, campo);
  const p = t => { salida.append(t + '\n'); salida.scrollTop = salida.scrollHeight; };
  const indicador = () => (lenguajes && lenguajes.ocupado ? '' : interactivo === 'python' ? '>>>' : interactivo === 'javascript' ? 'js>' : interactivo === 'chispa' ? 'chispa>' : (azul ? 'PS ' : '') + ver(cwd) + '>');
  const prompt_ = () => { pre.textContent = indicador(); };
  const botonParar = boton('■ Detener', () => { lenguajes.parar(); p('^C'); });
  let lenguajes = null;
  lenguajes = motor(p, () => { botonParar.hidden = true; prompt_(); });
  botonParar.hidden = true;
  const lanzar = (lenguaje, codigo) => { botonParar.hidden = false; lenguajes.correr(lenguaje, codigo); };
  // "python", "python archivo.py" o "python print(1)"
  function programar(lenguaje, resto) {
    const t = resto.trim().replace(/^"|"$/g, '');
    if (!t) { interactivo = lenguaje; return p('Escribe código. Para volver: exit()'); }
    if (['py', 'js'].includes(ext(t))) {
      const d = JSON.parse(Android.leer(resolver(t)));
      return d.texto === undefined ? p('No se puede leer ' + t) : lanzar(lenguaje, d.texto);
    }
    lanzar(lenguaje, resto);
  }

  function resolver(a = '') {
    let t = a.replace(/\\/g, '/');
    const absoluta = /^c:/i.test(t) || t.startsWith('/');
    const partes = absoluta ? [] : cwd.split('/').filter(Boolean);
    for (const x of t.replace(/^c:/i, '').split('/')) {
      if (x === '..') partes.pop();
      else if (x && x !== '.') partes.push(x);
    }
    return partes.join('/');
  }
  const error = e => { if (e) p(e); };
  const chispaLinea = Chispa.crear(anfitrion(p, 'Chispa'));
  function arbol(r, sangria, nivel) {
    for (const f of listar(r) || []) {
      p(sangria + '└ ' + f.nombre);
      if (f.carpeta && nivel < 4) arbol(unir(r, f.nombre), sangria + '  ', nivel + 1);
    }
  }
  function correr(linea, nivel = 0) {
    const red = linea.match(/^\s*@?echo\s(.*?)\s*(>>?)\s*(.+?)\s*$/i);
    if (red) {
      const r = resolver(red[3].replace(/^"|"$/g, ''));
      const previo = red[2] === '>>' ? JSON.parse(Android.leer(r)).texto || '' : '';
      error(Android.escribir(r, previo + red[1] + '\n'));
      return refrescar();
    }
    const cod = linea.match(/^\s*(python|py|js|node)(?:\s+(.*))?$/i);
    if (cod) {
      programar(/^p/i.test(cod[1]) ? 'python' : 'javascript', cod[2] || '');
      return prompt_();
    }
    const directa = linea.match(/^\s*chispa\s+(.+)$/i);
    if (directa) {
      const t = directa[1].trim().replace(/^"|"$/g, '');
      if (ext(t) === 'chispa') lanzarChispa(resolver(t), p); else chispaLinea(directa[1]);
      return prompt_();
    }
    if (/^\s*chispa\s*$/i.test(linea)) {
      interactivo = 'chispa';
      p('Modo Chispa. Escribe órdenes; las variables se conservan. Para volver: exit()');
      return prompt_();
    }
    const [cmd = '', ...a] = (linea.match(/"[^"]*"|\S+/g) || []).map(s => s.replace(/^"|"$/g, ''));
    const falta = n => { if (a.length >= n) return false; p('Faltan datos. Escribe: ayuda'); return true; };
    // nombres al estilo PowerShell
    const PS = {'get-childitem': 'dir', 'set-location': 'cd', 'get-content': 'type', 'copy-item': 'copy', 'move-item': 'move',
      'remove-item': 'del', 'rename-item': 'ren', 'clear-host': 'cls', 'get-process': 'tasklist', 'start-process': 'start', pwd: 'cd', cat: 'type', clear: 'cls'};
    const orden = cmd.toLowerCase().replace(/^@/, '');
    switch (PS[orden] || orden) {
      case 'powershell': terminal(null, true); break;
      case 'java': case 'javac': p('Java no está disponible en esta versión.'); break;
      case 'pip': p('pip no está disponible: Python trae solo su librería estándar.'); break;
      case '': case 'rem': case 'pause': break;
      case 'ayuda': case 'help': p(AYUDA); break;
      case 'cls': salida.textContent = ''; break;
      case 'ver': p('Escritorio X 1.3'); break;
      case 'echo': if (a.join(' ').toLowerCase() !== 'off') p(a.join(' ')); break;
      case 'dir': case 'ls': {
        const r = resolver(a[0]), l = listar(r);
        if (!l) { p('No se encuentra la ruta'); break; }
        p(' Directorio de ' + ver(r) + '\n');
        l.forEach(f => p((f.carpeta ? '<DIR>'.padEnd(12) : String(f.tam).padStart(10) + '  ') + f.nombre));
        p(l.length + ' elementos');
        break;
      }
      case 'cd': {
        if (!a.length) { p(ver(cwd)); break; }
        const r = resolver(a.join(' '));
        if (r && Android.tipoDe(r) !== 'carpeta') p('No se encuentra la ruta'); else cwd = r;
        break;
      }
      case 'md': case 'mkdir': if (!falta(1)) error(Android.crearCarpeta(resolver(a[0]))); refrescar(); break;
      case 'rd': case 'rmdir': {
        const todo = a[0] && a[0].toLowerCase() === '/s';
        if (todo) a.shift();
        if (falta(1)) break;
        const r = resolver(a[0]);
        if (Android.tipoDe(r) !== 'carpeta') p('No es una carpeta');
        else if (!todo && listar(r).length) p('La carpeta no está vacía (usa rd /s)');
        else error(Android.borrar(r));
        refrescar(); break;
      }
      case 'del': case 'rm': {
        if (falta(1)) break;
        const r = resolver(a[0]);
        if (Android.tipoDe(r) !== 'archivo') p('No se encuentra el archivo'); else error(Android.borrar(r));
        refrescar(); break;
      }
      case 'copy': case 'move': if (!falta(2)) error(Android.copiar(resolver(a[0]), resolver(a[1]), cmd.toLowerCase() === 'move')); refrescar(); break;
      case 'ren': {
        if (falta(2)) break;
        const r = resolver(a[0]);
        if (!nombreValido(a[1])) p('Nombre no válido'); else error(Android.copiar(r, unir(padre(r), a[1]), true));
        refrescar(); break;
      }
      case 'type': {
        if (falta(1)) break;
        const d = JSON.parse(Android.leer(resolver(a[0])));
        p(d.texto !== undefined ? d.texto : 'No se puede leer el archivo');
        break;
      }
      case 'tree': p(ver(cwd)); arbol(cwd, '', 0); break;
      case 'start': {
        if (falta(1)) break;
        const t = a.join(' ');
        const prog = instalados().find(x => x.nombre.toLowerCase() === t.toLowerCase());
        if (prog) prog.abrir();
        else if (Android.tipoDe(resolver(t))) abrir(resolver(t));
        else if (APPS.some(x => x.alias === t.toLowerCase())) APPS.find(x => x.alias === t.toLowerCase()).abrir();
        else if (/^https?:|\.[a-z]{2,}(\/|$)/i.test(t)) navegador(direccion(t));
        else p('No se encuentra: ' + t);
        break;
      }
      case 'instalar': case 'install': {
        if (falta(1)) break;
        const r = resolver(a.join(' '));
        if (ext(r) === 'apk') { ok(Android.instalarApk(r)) && p('Abriendo el instalador de Android…'); break; }
        p(ext(r) === 'chispa' ? instalarChispa(r) : instalar(r));
        break;
      }
      case 'apk': {
        if (falta(1)) break;
        const r = resolver(a.join(' '));
        if (Android.tipoDe(r) !== 'archivo') p('No se encuentra el archivo');
        else if (ext(r) !== 'apk') p('No es un archivo .apk');
        else if (ok(Android.instalarApk(r))) p('Abriendo el instalador de Android…');
        break;
      }
      case 'wget': case 'curl': {
        const u = a.find(x => /^https?:\/\//i.test(x));
        if (!u) { p('Se escribe: wget https://ejemplo.com/archivo.apk [nombre]'); break; }
        const dado = a[a.length - 1];
        const nombre = dado !== u && !dado.startsWith('-') ? dado : '';
        Android.descargarArchivo(u, nombre);
        p('Descargando ' + u + ' en C:\\Descargas… (en segundo plano)');
        break;
      }
      case 'pkg': case 'apt': {
        const sub = (a[0] || '').toLowerCase(), nom = (a[1] || '').toLowerCase();
        const nombres = Object.keys(PAQUETES);
        if (sub === 'listar' || sub === 'list' || sub === '') {
          p('Paquetes del escritorio:\n');
          nombres.forEach(n => p('  ' + n.padEnd(14) + (Android.tipoDe(Object.keys(PAQUETES[n].archivos)[0]) === 'archivo' ? '[instalado] ' : '[          ] ') + PAQUETES[n].desc));
          p('\nUsa: pkg instalar <nombre>   ·   pkg quitar <nombre>');
        } else if (['instalar', 'install', 'i'].includes(sub)) {
          if (!PAQUETES[nom]) { p('No existe ese paquete. Usa: pkg listar'); break; }
          const errs = [];
          Object.entries(PAQUETES[nom].archivos).forEach(([r, c]) => {
            const e = Android.escribir(r, c);
            if (e) errs.push(r + ': ' + e);
          });
          refrescar();
          p(errs.length ? errs.join('\n') : 'Instalado: ' + nom + '\nMíralo en el menú de inicio o en C:\\Documentos');
        } else if (['quitar', 'remove', 'uninstall'].includes(sub)) {
          if (!PAQUETES[nom]) { p('No existe ese paquete. Usa: pkg listar'); break; }
          Object.keys(PAQUETES[nom].archivos).forEach(r => { if (Android.tipoDe(r) === 'archivo') error(Android.borrar(r)); });
          refrescar();
          p('Quitado: ' + nom);
        } else p('Usa: pkg listar | pkg instalar <nombre> | pkg quitar <nombre>');
        break;
      }
      case 'tasklist': ventanas.forEach(x => p(String(x.id).padEnd(5) + x.nombre)); break;
      case 'taskkill': {
        const x = ventanas.find(w => String(w.id) === a[a.length - 1]);
        if (x) cerrar(x); else p('No existe ese número (mira tasklist)');
        break;
      }
      case 'whoami': p('usuario\\escritorio-x'); break;
      case 'hostname': p('escritorio-x'); break;
      case 'df': {
        const s = JSON.parse(Android.sistema());
        const gb = n => (n / 1073741824).toFixed(1) + ' GB';
        p('C:  ' + gb(s.total - s.libre) + ' usados  ·  ' + gb(s.libre) + ' libres  ·  ' + gb(s.total) + ' total');
        break;
      }
      case 'systeminfo': {
        const s = JSON.parse(Android.sistema());
        p(`Equipo: ${s.modelo}\nAndroid: ${s.android}\nBatería: ${s.bateria}%\nEspacio libre: ${(s.libre / 1073741824).toFixed(1)} GB`);
        break;
      }
      case 'date': p(new Date().toLocaleDateString('es')); break;
      case 'time': p(new Date().toLocaleTimeString('es')); break;
      case 'exit': cerrar(v); break;
      default: {
        const r = resolver(cmd);
        if (['bat', 'cmd'].includes(ext(r)) && Android.tipoDe(r) === 'archivo') lote(r, nivel + 1);
        else if (ext(r) === 'chispa' && Android.tipoDe(r) === 'archivo') lanzarChispa(r, p);
        else p('"' + cmd + '" no se reconoce como un comando. Escribe: ayuda');
      }
    }
    prompt_();
  }
  function lote(r, nivel) {
    if (nivel > 5) return p('Demasiados .bat encadenados');
    const d = JSON.parse(Android.leer(r));
    (d.texto || '').split(/\r?\n/).slice(0, 500).forEach(l => correr(l, nivel));
  }
  form.onsubmit = e => {
    e.preventDefault();
    const l = campo.value; campo.value = '';
    if (lenguajes.ocupado) return p('Hay un programa en marcha. Pulsa Detener.');
    p(indicador() + l);
    if (interactivo) {
      if (/^\s*(exit|quit)(\(\))?\s*$/.test(l)) interactivo = null;
      else if (l.trim() && interactivo === 'chispa') chispaLinea(l);
      else if (l.trim()) lanzar(interactivo, l);
      return prompt_();
    }
    correr(l);
  };
  v.cuerpo.append(el('div', {className: 'consola' + (azul ? ' azul' : '')}, botonParar, salida, form));
  p('Escritorio X [Versión 1.3]\nEscribe "ayuda" para ver los comandos.\n');
  prompt_();
  if (guion) lote(guion, 1);
  if (inicial) { p(indicador() + inicial); correr(inicial); }
}

// ---------- escritorio y menú ----------
const APPS = [
  {icono: 'equipo', nombre: 'Este equipo', alias: 'explorer', abrir: () => explorador('')},
  {icono: 'descargas', nombre: 'Descargas', alias: 'descargas', abrir: () => explorador('Descargas')},
  {icono: 'navegador', nombre: 'Navegador', alias: 'navegador', abrir: () => navegador()},
  {icono: 'terminal', nombre: 'Terminal', alias: 'cmd', abrir: () => terminal()},
  {icono: 'terminal', nombre: 'PowerShell', alias: 'powershell', abrir: () => terminal(null, true)},
  {icono: 'notas', nombre: 'Bloc de notas', alias: 'notepad', abrir: () => notas()},
  {icono: 'calculadora', nombre: 'Calculadora', alias: 'calc', abrir: calculadora},
  {icono: 'pintura', nombre: 'Pintura', alias: 'paint', abrir: pintura},
  {icono: 'ajustes', nombre: 'Configuración', alias: 'control', abrir: configuracion}
];
const instalados = () => programas().map(p => ({icono: 'programa', nombre: p.nombre, ruta: 'Programas/' + p.nombre, abrir: () => ejecutar(p.nombre)}))
  .concat(appsChispa());
const todas = () => APPS.concat(instalados());
const acceso = (a, alTocar = a.abrir) => el('button', {className: 'icono', type: 'button', onclick: alTocar}, dibujo(a.icono, a.emoji), a.nombre);
function dibujarIconos() {
  $('#iconos').replaceChildren(...todas().map(a => acceso(a)));
}
const cerrarMenu = () => { $('#menu').hidden = true; colocarWeb(); };
$('#inicio').append(dibujo('logo'));
$('#inicio').onclick = () => {
  const m = $('#menu');
  if (!m.hidden) return cerrarMenu();
  const rejilla = el('div', {className: 'rejilla'});
  const buscar = el('input', {placeholder: 'Buscar apps'});
  const pintar = () => rejilla.replaceChildren(...todas()
    .filter(a => a.nombre.toLowerCase().includes(buscar.value.toLowerCase()))
    .map(a => acceso(a, () => { m.hidden = true; a.abrir(); colocarWeb(); })));
  buscar.oninput = pintar;
  pintar();
  m.replaceChildren(buscar, rejilla, el('div', {className: 'pie'},
    boton('🔒 Bloquear', bloquear), boton('⏻ Apagar', () => Android.apagar())));
  m.hidden = false;
  colocarWeb();
};
$('#escritorio').addEventListener('pointerdown', e => {
  if (e.target.id === 'iconos') cerrarMenu();
});
const reloj = () => {
  const d = new Date();
  $('#reloj').replaceChildren(d.toLocaleTimeString('es', {hour: '2-digit', minute: '2-digit'}), el('br'), d.toLocaleDateString('es'));
};
addEventListener('resize', colocarWeb);
reloj(); setInterval(reloj, 10000);
