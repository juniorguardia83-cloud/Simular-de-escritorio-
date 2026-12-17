'use strict';
let py = null;
const decir = t => postMessage({texto: String(t)});

// input() necesita esperar la respuesta: la app muestra un cuadro y contesta esta petición
function preguntar(mensaje) {
  const x = new XMLHttpRequest();
  x.open('GET', '/_input?p=' + encodeURIComponent(mensaje || ''), false);
  x.send();
  return x.status === 200 ? x.responseText : '';
}

async function python(codigo) {
  if (!py) {
    decir('Iniciando Python (la primera vez tarda unos segundos)…');
    importScripts('py/pyodide.js');
    py = await loadPyodide({indexURL: 'py/'});
    py.setStdout({batched: decir});
    py.setStderr({batched: decir});
    py.globals.set('_preguntar', preguntar);
    py.runPython('import builtins\nbuiltins.input = lambda p="": str(_preguntar(str(p)))');
  }
  const r = await py.runPythonAsync(codigo);
  if (r !== undefined) decir(r);
}

function javascript(codigo) {
  console.log = (...a) => decir(a.join(' '));
  const r = (0, eval)(codigo); // código que el propio usuario escribe, aislado en este worker
  if (r !== undefined) decir(r);
}

onmessage = async e => {
  try {
    if (e.data.lenguaje === 'python') await python(e.data.codigo);
    else javascript(e.data.codigo);
  } catch (err) {
    decir(err.message || err);
  }
  postMessage({fin: true});
};
