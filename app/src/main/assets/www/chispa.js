'use strict';
// Chispa: el lenguaje de Escritorio X. Es un intérprete propio: no usa eval.
const Chispa = (() => {
  const MAX_PASOS = 100000, MAX_TEXTO = 100000;
  const fallo = (msg, linea) => Object.assign(new Error(msg), {linea});

  function fichas(t, n) {
    const re = /\s*(?:(#.*)|("(?:\\.|[^"\\])*")|(\d+(?:\.\d+)?)|([A-Za-zÁÉÍÓÚÜÑáéíóúüñ_][\wÁÉÍÓÚÜÑáéíóúüñ]*)|(==|!=|<=|>=|[-+*\/%<>=(),:\[\]]))/y;
    const out = [];
    let i = 0;
    t = t.trimEnd();
    while (i < t.length) {
      re.lastIndex = i;
      const m = re.exec(t);
      if (!m) throw fallo('No entiendo: ' + t.slice(i).trim(), n);
      i = re.lastIndex;
      if (m[1]) break;
      if (m[2]) out.push({t: 'texto', v: m[2].slice(1, -1).replace(/\\(.)/g, (_, c) => (c === 'n' ? '\n' : c))});
      else if (m[3]) out.push({t: 'num', v: Number(m[3])});
      else if (m[4]) out.push({t: 'id', v: m[4]});
      else out.push({t: 'op', v: m[5]});
    }
    const u = out[out.length - 1];
    if (u && u.v === ':' && u.t === 'op') out.pop(); // los dos puntos finales son opcionales
    return out;
  }

  const es = (f, v) => f && f.t !== 'texto' && f.v === v;

  // ---------- expresiones ----------
  function expresion(f, n) {
    let i = 0;
    const toma = v => es(f[i], v) && !!++i;
    const exige = v => { if (!toma(v)) throw fallo('Falta "' + v + '"', n); };
    const nivel = (ops, sig) => () => {
      let a = sig();
      while (f[i] && f[i].t !== 'texto' && ops.includes(f[i].v)) a = {op: f[i++].v, a, b: sig()};
      return a;
    };
    const primario = () => {
      const x = f[i++];
      if (!x) throw fallo('Falta un valor', n);
      if (x.t === 'num' || x.t === 'texto') return {val: x.v};
      if (x.v === '(') { const e = logica(); exige(')'); return e; }
      if (x.v === '[') {
        const items = [];
        if (!toma(']')) { do items.push(logica()); while (toma(',')); exige(']'); }
        return {lista: items};
      }
      if (x.v === '-') return {neg: primario()};
      if (x.v === 'no') return {no: comparacion()};
      if (x.v === 'verdadero' || x.v === 'falso') return {val: x.v === 'verdadero'};
      if (x.v === 'preguntar') return {llamar: 'preguntar', args: [logica()]};
      if (x.t !== 'id') throw fallo('No esperaba "' + x.v + '"', n);
      if (!toma('(')) return {nombre: x.v};
      const args = [];
      if (!toma(')')) { do args.push(logica()); while (toma(',')); exige(')'); }
      return {llamar: x.v, args};
    };
    const producto = nivel(['*', '/', '%'], primario);
    const suma = nivel(['+', '-'], producto);
    const comparacion = nivel(['==', '!=', '<', '>', '<=', '>='], suma);
    const conj = nivel(['y'], comparacion);
    const logica = nivel(['o'], conj);
    const e = logica();
    return {e, resto: f.slice(i)};
  }

  function completa(f, n) {
    const r = expresion(f, n);
    if (r.resto.length) throw fallo('Sobra: ' + r.resto.map(x => x.v).join(' '), n);
    return r.e;
  }

  // ---------- programa ----------
  function compilar(codigo) {
    const lineas = String(codigo).split(/\r?\n/).map((t, i) => ({f: fichas(t, i + 1), n: i + 1})).filter(l => l.f.length);
    let i = 0;
    function bloque(abre) {
      const out = [];
      while (i < lineas.length) {
        const {f, n} = lineas[i];
        if (es(f[0], 'fin') || es(f[0], 'sino')) {
          if (!abre) throw fallo('Sobra "' + f[0].v + '"', n);
          return out;
        }
        i++;
        out.push(instruccion(f, n));
      }
      if (abre) throw fallo('Falta "fin"', abre);
      return out;
    }
    function cerrar(n) {
      if (i >= lineas.length || !es(lineas[i].f[0], 'fin')) throw fallo('Falta "fin"', n);
      i++;
    }
    const cuerpo = n => { const b = bloque(n); cerrar(n); return b; };
    function instruccion(f, n) {
      const [c, ...r] = f;
      if (es(f[1], '=')) return {k: 'asignar', n, nombre: c.v, e: completa(f.slice(2), n)};
      switch (c.t === 'id' ? c.v : '') {
        case 'si': {
          const s = {k: 'si', n, cond: completa(r, n), si: bloque(n), sino: []};
          if (i < lineas.length && es(lineas[i].f[0], 'sino')) { i++; s.sino = bloque(n); }
          cerrar(n);
          return s;
        }
        case 'repetir': {
          const veces = es(r[r.length - 1], 'veces') ? r.slice(0, -1) : r;
          return {k: 'repetir', n, veces: completa(veces, n), cuerpo: cuerpo(n)};
        }
        case 'para': { // para cada x en lista
          if (!es(r[0], 'cada') || !r[1] || r[1].t !== 'id' || !es(r[2], 'en')) throw fallo('Se escribe: para cada x en lista', n);
          return {k: 'para', n, nombre: r[1].v, e: completa(r.slice(3), n), cuerpo: cuerpo(n)};
        }
        case 'separador': case 'limpiar': return {k: c.v, n, e: {val: ''}};
        case 'mientras': return {k: 'mientras', n, cond: completa(r, n), cuerpo: cuerpo(n)};
        case 'boton': return {k: 'boton', n, e: completa(r, n), cuerpo: cuerpo(n)};
        case 'funcion': {
          if (!r[0] || r[0].t !== 'id') throw fallo('La función necesita un nombre', n);
          const params = r.slice(1).filter(x => x.t === 'id').map(x => x.v);
          return {k: 'funcion', n, nombre: r[0].v, params, cuerpo: cuerpo(n)};
        }
        case 'guardar': { // guardar "texto" en "archivo.txt"
          const a = expresion(r, n);
          if (!es(a.resto[0], 'en')) throw fallo('Se escribe: guardar texto en "archivo.txt"', n);
          return {k: 'guardar', n, e: a.e, archivo: completa(a.resto.slice(1), n)};
        }
        case 'descargar': { // descargar "dirección" en "archivo.apk"
          const a = expresion(r, n);
          if (!es(a.resto[0], 'en')) throw fallo('Se escribe: descargar "dirección" en "archivo"', n);
          return {k: 'descargar', n, e: a.e, archivo: completa(a.resto.slice(1), n)};
        }
        case 'devolver': return {k: 'devolver', n, e: completa(r, n)};
        case 'mostrar': case 'avisar': case 'titulo': case 'abrir': case 'fondo': case 'app': case 'icono': case 'subtitulo': case 'color': case 'imagen': case 'instalar':
          return {k: c.v, n, e: completa(r, n)};
        default: return {k: 'expr', n, e: completa(f, n)};
      }
    }
    return bloque(0);
  }

  // ---------- ejecución ----------
  function crear(host) {
    const global = new Map(), funciones = new Map();
    let pasos = 0, hondo = 0;
    const texto = v => (Array.isArray(v) ? v.map(texto).join(', ') : v === true ? 'verdadero' : v === false ? 'falso' : String(v));
    const limite = v => {
      if (typeof v === 'string' && v.length > MAX_TEXTO) throw fallo('El texto es demasiado largo');
      return v;
    };
    const numero = v => {
      const x = Number(v);
      if (v === '' || !Number.isFinite(x)) throw fallo('"' + texto(v) + '" no es un número');
      return x;
    };
    const paso = () => { if (++pasos > MAX_PASOS) throw fallo('El programa se detuvo: demasiadas vueltas'); };
    const nativas = {
      preguntar: a => host.preguntar(texto(a)),
      azar: (a, b) => { const x = numero(a), y = numero(b); return Math.floor(Math.random() * (y - x + 1)) + x; },
      numero, largo: a => (Array.isArray(a) ? a.length : texto(a).length),
      agregar: (l, x) => {
        if (!Array.isArray(l) || l.length >= 10000) throw fallo('No se puede agregar a esa lista');
        l.push(x);
        return l.length;
      },
      elemento: (l, i) => {
        const k = numero(i);
        if (!Array.isArray(l) || !Number.isInteger(k) || k < 1 || k > l.length) throw fallo('No existe el elemento ' + texto(i));
        return l[k - 1];
      },
      mayusculas: a => texto(a).toUpperCase(),
      minusculas: a => texto(a).toLowerCase(),
      redondear: (a, d) => {
        const x = numero(a), k = d === undefined ? 0 : Math.min(10, Math.max(0, Math.floor(numero(d))));
        return Math.round(x * 10 ** k) / 10 ** k;
      },
      leer: a => host.leer(texto(a)),
      existe: a => host.existe(texto(a)),
      hora: () => new Date().toLocaleTimeString('es'),
      fecha: () => new Date().toLocaleDateString('es')
    };

    function valor(e, amb) {
      paso();
      if ('val' in e) return e.val;
      if ('nombre' in e) {
        if (amb.has(e.nombre)) return amb.get(e.nombre);
        if (global.has(e.nombre)) return global.get(e.nombre);
        throw fallo('No conozco la variable "' + e.nombre + '"');
      }
      if (e.lista) return e.lista.map(x => valor(x, amb));
      if (e.neg) return -numero(valor(e.neg, amb));
      if (e.no) return !valor(e.no, amb);
      if (e.llamar) return llamar(e.llamar, e.args.map(a => valor(a, amb)));
      const a = valor(e.a, amb);
      if (e.op === 'y') return !!(a && valor(e.b, amb));
      if (e.op === 'o') return !!(a || valor(e.b, amb));
      const b = valor(e.b, amb);
      if (e.op === '==') return texto(a) === texto(b);
      if (e.op === '!=') return texto(a) !== texto(b);
      if (e.op === '+' && (typeof a === 'string' || typeof b === 'string')) return limite(texto(a) + texto(b));
      const x = numero(a), y = numero(b);
      if ((e.op === '/' || e.op === '%') && y === 0) throw fallo('No se puede dividir entre cero');
      return {'+': () => x + y, '-': () => x - y, '*': () => x * y, '/': () => x / y, '%': () => x % y,
        '<': () => x < y, '>': () => x > y, '<=': () => x <= y, '>=': () => x >= y}[e.op]();
    }

    function llamar(nombre, args) {
      const f = funciones.get(nombre);
      if (!f) {
        if (Object.prototype.hasOwnProperty.call(nativas, nombre)) return nativas[nombre](...args);
        throw fallo('No existe "' + nombre + '"');
      }
      if (++hondo > 100) throw fallo('Demasiadas funciones una dentro de otra');
      const r = correr(f.cuerpo, new Map(f.params.map((p, i) => [p, i < args.length ? args[i] : ''])));
      hondo--;
      return r ? r.valor : '';
    }

    function correr(lista, amb) {
      for (const s of lista) {
        try {
          paso();
          const v = () => valor(s.e, amb);
          let r;
          switch (s.k) {
            case 'asignar': amb.set(s.nombre, v()); break;
            case 'si': r = correr(valor(s.cond, amb) ? s.si : s.sino, amb); break;
            case 'repetir':
              for (let k = numero(valor(s.veces, amb)); k >= 1 && !r; k--) { paso(); r = correr(s.cuerpo, amb); }
              break;
            case 'mientras': while (!r && valor(s.cond, amb)) { paso(); r = correr(s.cuerpo, amb); } break;
            case 'para': {
              const l = v();
              if (!Array.isArray(l)) throw fallo('"para cada" necesita una lista');
              for (let k = 0; k < l.length && !r; k++) { paso(); amb.set(s.nombre, l[k]); r = correr(s.cuerpo, amb); }
              break;
            }
            case 'funcion': funciones.set(s.nombre, s); break;
            case 'boton': host.boton(texto(v()), () => entrada(() => correr(s.cuerpo, amb))); break;
            case 'guardar': host.guardar(texto(valor(s.archivo, amb)), texto(v())); break;
            case 'descargar': host.descargar(texto(v()), texto(valor(s.archivo, amb))); break;
            case 'devolver': return {valor: v()};
            case 'expr': v(); break;
            case 'app': case 'icono': break;
            default: host[s.k](texto(v()));
          }
          if (r) return r;
        } catch (e) {
          if (!e.linea) e.linea = s.n;
          throw e;
        }
      }
    }

    function entrada(f) {
      pasos = 0; hondo = 0;
      try { f(); } catch (e) { host.error((e.linea ? 'Línea ' + e.linea + ': ' : '') + e.message); }
    }
    return codigo => entrada(() => correr(compilar(codigo), global));
  }

  // nombre e icono que declara una app, sin ejecutarla
  function datos(codigo) {
    const d = k => (String(codigo).match(new RegExp('^\\s*' + k + '\\s+"([^"]*)"', 'm')) || [])[1];
    return {nombre: d('app'), icono: d('icono')};
  }
  return {crear, datos};
})();
