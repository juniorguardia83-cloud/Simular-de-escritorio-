'use strict';
// Python (Pyodide) y JavaScript corren en un "worker": no pueden tocar el disco ni la app.
function motor(salida, alTerminar) {
  let w = null, ocupado = false;
  const crear = () => {
    w = new Worker('trabajador.js');
    w.onmessage = e => {
      if (e.data.fin) { ocupado = false; alTerminar(); } else salida(e.data.texto);
    };
    w.onerror = e => { salida('Error: ' + e.message); parar(); };
  };
  const parar = () => {
    if (w) w.terminate();
    w = null; ocupado = false;
    alTerminar();
  };
  return {
    get ocupado() { return ocupado; },
    correr(lenguaje, codigo) {
      if (!w) crear();
      ocupado = true;
      w.postMessage({lenguaje, codigo});
    },
    parar
  };
}
