'use strict';
// Apps en Chispa, fondos de pantalla y contraseña.

// ---------- Chispa ----------
function anfitrion(salida, titulo) {
  let v = null, cuerpo = null;
  const panel = () => {
    if (!v || !ventanas.includes(v)) {
      v = ventana(titulo, {ancho: 360, alto: 320});
      cuerpo = el('div', {className: 'hoja'});
      v.cuerpo.append(cuerpo);
    }
    return cuerpo;
  };
  const mostrar = t => (salida ? salida(t) : panel().append(el('div', {className: 'linea', textContent: t})));
  // los programas solo pueden leer y escribir dentro de C:\Documentos
  const documento = n => {
    if (!nombreValido(n)) throw new Error('Nombre de archivo no válido');
    return 'Documentos/' + n;
  };
  // busca un archivo por nombre en las carpetas del usuario
  const buscarArchivo = n => {
    if (!nombreValido(n)) throw new Error('Nombre de archivo no válido');
    for (const c of ['Descargas', 'Documentos', 'Imagenes', 'Programas']) {
      const r = c + '/' + n;
      if (Android.tipoDe(r) === 'archivo') return r;
    }
    throw new Error('No encuentro "' + n + '" en C:\\Descargas ni C:\\Documentos');
  };
  return {
    panel,
    mostrar,
    error: t => mostrar('⚠ ' + t),
    avisar: aviso,
    preguntar: t => prompt(t) || '',
    boton: (t, f) => panel().append(boton(t, f)),
    titulo: t => { panel(); v.titulo(t); },
    abrir: t => {
      const app = APPS.find(a => a.alias === t.toLowerCase() || a.nombre.toLowerCase() === t.toLowerCase());
      if (app) app.abrir();
      else if (/^https?:\/\//i.test(t)) navegador(t);
      else throw new Error('No puedo abrir "' + t + '"');
    },
    fondo: t => { if (!cambiarFondo('fondo', t)) throw new Error('No existe el fondo "' + t + '"'); },
    subtitulo: t => panel().append(el('h2', {textContent: t})),
    separador: () => panel().append(el('hr')),
    limpiar: () => panel().replaceChildren(),
    color: t => { panel().style.color = t; },
    imagen: t => {
      const r = 'Imagenes/' + t;
      if (!nombreValido(t) || Android.tipoDe(r) !== 'archivo') throw new Error('No está en Imagenes: ' + t);
      panel().append(el('img', {src: urlC(r)}));
    },
    guardar: (n, t) => { if (ok(Android.escribir(documento(n), t))) refrescar(); },
    leer: n => JSON.parse(Android.leer(documento(n))).texto || '',
    existe: n => nombreValido(n) && ['Descargas', 'Documentos', 'Imagenes'].some(c => Android.tipoDe(c + '/' + n) !== ''),
    descargar: (u, n) => {
      if (!/^https?:\/\//i.test(String(u))) throw new Error('La dirección debe empezar por http:// o https://');
      if (!nombreValido(n)) throw new Error('Nombre de archivo no válido');
      Android.descargarArchivo(String(u), n);
      mostrar('Descargando ' + n + ' en C:\\Descargas…');
    },
    instalar: n => {
      const r = buscarArchivo(n);
      const e = ext(n);
      if (e === 'apk') {
        if (ok(Android.instalarApk(r))) mostrar('Abriendo el instalador de Android para "' + n + '"…');
      } else if (e === 'chispa') mostrar(instalarChispa(r));
      else if (['zip', 'html', 'htm'].includes(e)) mostrar(instalar(r));
      else throw new Error('No sé instalar .' + e + ' (sí: .apk, .zip, .html y .chispa)');
    }
  };
}

function lanzarChispa(r, salida) {
  const d = JSON.parse(Android.leer(r));
  if (d.texto === undefined) return aviso('No se puede leer ' + base(r));
  const info = Chispa.datos(d.texto);
  const host = anfitrion(salida, info.nombre || base(r));
  if (!salida) host.panel();
  Chispa.crear(host)(d.texto);
}

function instalarChispa(r) {
  const d = JSON.parse(Android.leer(r));
  if (d.texto === undefined) return 'No se puede leer el archivo';
  const destino = 'Programas/' + base(r);
  if (Android.tipoDe(destino) && !confirm('Ya está instalado. ¿Actualizar?')) return 'Sin cambios';
  const error = Android.escribir(destino, d.texto);
  refrescar();
  return error || 'Instalado: ' + (Chispa.datos(d.texto).nombre || base(r));
}

const appsChispa = () => (listar('Programas') || []).filter(f => !f.carpeta && ext(f.nombre) === 'chispa').map(f => {
  const r = 'Programas/' + f.nombre;
  const info = Chispa.datos(JSON.parse(Android.leer(r)).texto || '');
  return {icono: 'programa', emoji: info.icono || '⚡', nombre: info.nombre || f.nombre.replace(/\.chispa$/i, ''), ruta: r, abrir: () => lanzarChispa(r)};
});

const EJEMPLO = `app "Adivina"
icono "🎲"

secreto = azar(1, 10)
intentos = 0
mostrar "Pensé un número del 1 al 10"

boton "Adivinar"
    n = numero(preguntar "¿Qué número es?")
    intentos = intentos + 1
    si n == secreto
        mostrar "¡Ganaste en " + intentos + " intentos!"
        secreto = azar(1, 10)
        intentos = 0
    sino
        si n < secreto
            mostrar "Es más grande"
        sino
            mostrar "Es más pequeño"
        fin
    fin
fin
`;

// ---------- fondos ----------
const variable = clave => (clave === 'fondo' ? '--fondo' : '--fondo-bloqueo');
function cssFondo(valor) {
  if (FONDOS[valor]) return FONDOS[valor];
  if (valor && valor.startsWith('C:') && Android.tipoDe(valor.slice(2)) === 'archivo') {
    return 'url("' + urlC(valor.slice(2)) + '") center/cover no-repeat';
  }
  return null;
}
function cambiarFondo(clave, valor) {
  const css = cssFondo(valor);
  if (!css) return false;
  preferencia(clave, valor);
  document.documentElement.style.setProperty(variable(clave), css);
  return true;
}
function ponerFondos() {
  for (const c of ['fondo', 'bloqueo']) {
    document.documentElement.style.setProperty(variable(c), cssFondo(preferencia(c)) || FONDOS[c === 'fondo' ? 'Nebulosa' : 'Noche']);
  }
}
function selectorFondo(clave) {
  const fotos = (r, n) => (listar(r) || []).flatMap(f => (f.carpeta ? (n < 2 ? fotos(unir(r, f.nombre), n + 1) : [])
    : /^(png|jpe?g|webp|gif|svg)$/.test(ext(f.nombre)) ? [unir(r, f.nombre)] : []));
  const s = el('select', {onchange: () => cambiarFondo(clave, s.value)},
    ...Object.keys(FONDOS).map(n => el('option', {value: n, textContent: n})),
    ...['Imagenes', 'Descargas'].flatMap(r => fotos(r, 0)).map(r => el('option', {value: 'C:' + r, textContent: ver(r)})));
  s.value = preferencia(clave) || (clave === 'fondo' ? 'Nebulosa' : 'Noche');
  return s;
}

// ---------- contraseña ----------
let bloqueado = false;
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
async function huella(clave, sal) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', iterations: 100000, salt: new TextEncoder().encode(sal)}, k, 256));
}
async function claveCorrecta(clave) {
  const [sal, h] = (preferencia('clave') || '').split(':');
  return !h || (await huella(clave, sal)) === h;
}
function bloquear() {
  if (!preferencia('clave')) return aviso('Primero crea una contraseña en Configuración');
  bloqueado = true;
  $('#menu').hidden = true;
  for (const s of ['#escritorio', '#barra']) $(s).inert = true;
  const campo = el('input', {type: 'password', placeholder: 'Contraseña', autocomplete: 'off'});
  const msg = el('div');
  const form = el('form', {}, dibujo('logo'), el('b', {textContent: 'Escritorio X'}), campo, el('button', {textContent: 'Entrar'}), msg);
  const capa = el('div', {id: 'bloqueo'}, form);
  form.onsubmit = async e => {
    e.preventDefault();
    if (await claveCorrecta(campo.value)) {
      capa.remove();
      bloqueado = false;
      for (const s of ['#escritorio', '#barra']) $(s).inert = false;
      colocarWeb();
    } else {
      campo.value = '';
      msg.textContent = 'Contraseña incorrecta';
    }
  };
  document.body.append(capa);
  colocarWeb();
}
function ajustesClave() {
  const actual = el('input', {type: 'password', placeholder: 'Contraseña actual'});
  const nueva = el('input', {type: 'password', placeholder: 'Nueva (vacía para quitarla)'});
  const guardar = async () => {
    if (!(await claveCorrecta(actual.value))) return aviso('La contraseña actual no es correcta');
    if (nueva.value && nueva.value.length < 4) return aviso('Usa al menos 4 caracteres');
    const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
    preferencia('clave', nueva.value ? sal + ':' + (await huella(nueva.value, sal)) : '');
    aviso(nueva.value ? 'Contraseña guardada' : 'Contraseña quitada');
    actual.value = nueva.value = '';
  };
  return [...(preferencia('clave') ? [actual] : []), nueva, boton('Guardar contraseña', guardar)];
}

// ---------- arranque ----------
if (Android.tipoDe('Documentos/adivina.chispa') === '' && !preferencia('ejemplo')) {
  Android.escribir('Documentos/adivina.chispa', EJEMPLO);
  preferencia('ejemplo', '1');
}
ponerFondos();
dibujarIconos();
if (preferencia('clave')) bloquear();
