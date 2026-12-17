package pe.escritoriox;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.*;
import android.widget.EditText;
import android.widget.FrameLayout;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.CountDownLatch;

public class MainActivity extends Activity {
    private static final String INICIO = "https://escritorio.local/index.html";
    private WebView escritorio;   // la interfaz: la única con acceso al disco
    private WebView navegador;    // internet y programas instalados: sin acceso al puente
    private Disco disco;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        disco = new Disco(getFilesDir());
        FrameLayout marco = new FrameLayout(this);
        marco.setFitsSystemWindows(true);
        marco.setBackgroundColor(Color.BLACK);
        escritorio = new WebView(this);
        navegador = new WebView(this);
        marco.addView(escritorio, new FrameLayout.LayoutParams(-1, -1));
        marco.addView(navegador, new FrameLayout.LayoutParams(1, 1));
        navegador.setVisibility(View.GONE);
        setContentView(marco);
        prepararEscritorio();
        prepararNavegador();
        escritorio.loadUrl(INICIO);
    }

    private void prepararEscritorio() {
        WebSettings s = escritorio.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        escritorio.addJavascriptInterface(new Puente(), "Android");
        escritorio.setWebChromeClient(new WebChromeClient());
        escritorio.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true; // el escritorio nunca navega a otra página
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!"escritorio.local".equals(r.getUrl().getHost())) return vacio();
                String p = r.getUrl().getPath();
                if (p.equals("/_input")) return entrada(r.getUrl().getQueryParameter("p"));
                try {
                    if (p.startsWith("/_c/")) {
                        // Del disco C: solo se sirven imágenes, audio y video
                        String tipo = tipo(p);
                        if (!tipo.matches("(image|audio|video)/.*")) return vacio();
                        return new WebResourceResponse(tipo, null, new FileInputStream(disco.ruta(p.substring(4))));
                    }
                    return new WebResourceResponse(tipo(p), "UTF-8", getAssets().open("www" + p));
                } catch (IOException e) {
                    return vacio();
                }
            }
        });
    }

    /** input() de Python: muestra un cuadro y espera la respuesta (corre fuera del hilo principal). */
    private WebResourceResponse entrada(String mensaje) {
        final CountDownLatch listo = new CountDownLatch(1);
        final String[] dato = {""};
        runOnUiThread(() -> {
            EditText campo = new EditText(this);
            new AlertDialog.Builder(this)
                    .setTitle(mensaje == null || mensaje.isEmpty() ? "Python pide un dato" : mensaje)
                    .setView(campo)
                    .setPositiveButton("Aceptar", (d, w) -> dato[0] = campo.getText().toString())
                    .setOnDismissListener(d -> listo.countDown())
                    .show();
        });
        try {
            listo.await();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return new WebResourceResponse("text/plain", "UTF-8",
                new ByteArrayInputStream(dato[0].getBytes(StandardCharsets.UTF_8)));
    }

    private void prepararNavegador() {
        WebSettings s = navegador.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        navegador.setWebChromeClient(new WebChromeClient());
        navegador.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String e = r.getUrl().getScheme();
                return !"http".equals(e) && !"https".equals(e); // no abrir apps de fuera
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                js("alNavegar(" + JSONObject.quote(url) + ")");
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String host = r.getUrl().getHost();
                if (host == null || !host.endsWith(".programa.local")) return null;
                // Cada programa instalado solo puede leer su propia carpeta
                String nombre = host.substring(0, host.length() - ".programa.local".length());
                String ref = r.getRequestHeaders().get("Referer");
                if (!r.isForMainFrame() && ref != null && !ref.startsWith("https://" + host + "/")) return vacio();
                try {
                    File programas = disco.ruta("Programas");
                    File base = null;
                    File[] lista = programas.listFiles();
                    if (lista != null) for (File f : lista) if (f.getName().equalsIgnoreCase(nombre)) base = f;
                    if (base == null) return vacio();
                    String p = r.getUrl().getPath();
                    if (p == null || p.equals("/")) p = "/index.html";
                    return new WebResourceResponse(tipo(p), null, new FileInputStream(Disco.dentro(base, p)));
                } catch (IOException e) {
                    return vacio();
                }
            }
        });
        navegador.setDownloadListener((url, agente, disposicion, mime, largo) -> descargar(url, agente, disposicion, mime));
    }

    /** Las descargas se guardan en C:\Descargas, no en el teléfono. */
    private void descargar(String url, String agente, String disposicion, String mime) {
        String nombre = URLUtil.guessFileName(url, disposicion, mime).replaceAll("[\\\\/:*?\"<>|]", "_");
        if (nombre.startsWith(".")) nombre = "archivo" + nombre;
        bajar(url, nombre, agente);
    }

    /** Baja una dirección a C:\Descargas (del navegador o pedida por la terminal y Chispa). */
    private void bajar(String url, String base, String agente) {
        final String cookie = CookieManager.getInstance().getCookie(url);
        js("aviso(" + JSONObject.quote("Descargando " + base + "…") + ")");
        new Thread(() -> {
            File destino = null;
            try {
                File carpeta = disco.ruta("Descargas");
                carpeta.mkdirs();
                destino = new File(carpeta, base);
                for (int i = 2; destino.exists(); i++) destino = new File(carpeta, i + "-" + base);
                if (url.startsWith("data:")) {
                    int coma = url.indexOf(',');
                    String datos = url.substring(coma + 1);
                    byte[] bytes = url.substring(0, coma).endsWith(";base64")
                            ? Base64.decode(datos, Base64.DEFAULT)
                            : URLDecoder.decode(datos, "UTF-8").getBytes("UTF-8");
                    try (OutputStream out = new FileOutputStream(destino)) {
                        out.write(bytes);
                    }
                } else {
                    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                    c.setRequestProperty("User-Agent", agente);
                    if (cookie != null) c.setRequestProperty("Cookie", cookie);
                    if (c.getResponseCode() >= 400) throw new IOException("Error " + c.getResponseCode());
                    try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(destino)) {
                        Disco.copiar(in, out);
                    }
                }
                js("alDescargar(" + JSONObject.quote(destino.getName()) + ")");
            } catch (Exception e) {
                if (destino != null) destino.delete();
                js("aviso(" + JSONObject.quote("No se pudo descargar " + base) + ")");
            }
        }).start();
    }

    private void js(String codigo) {
        runOnUiThread(() -> escritorio.evaluateJavascript("window." + codigo, null));
    }

    private static WebResourceResponse vacio() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "No encontrado", null,
                new ByteArrayInputStream(new byte[0]));
    }

    static String tipo(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1).toLowerCase();
        if (e.equals("js") || e.equals("mjs")) return "text/javascript";
        if (e.equals("wasm")) return "application/wasm";
        String t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(e);
        return t != null ? t : "application/octet-stream";
    }

    @Override
    public void onBackPressed() {
        if (navegador.getVisibility() == View.VISIBLE && navegador.canGoBack()) navegador.goBack();
        else js("atras()");
    }

    /** Funciones que la interfaz llama desde JavaScript. Devuelven "" si todo salió bien. */
    class Puente {
        private String hacer(Accion a) {
            try {
                a.run();
                return "";
            } catch (Exception e) {
                return e.getMessage() == null ? "Error" : e.getMessage();
            }
        }

        @JavascriptInterface
        public String listar(String r) {
            try {
                File[] lista = disco.ruta(r).listFiles();
                if (lista == null) return "null";
                JSONArray a = new JSONArray();
                for (File f : lista) {
                    a.put(new JSONObject().put("nombre", f.getName()).put("carpeta", f.isDirectory()).put("tam", f.length()));
                }
                return a.toString();
            } catch (Exception e) {
                return "null";
            }
        }

        @JavascriptInterface
        public String tipoDe(String r) {
            try {
                File f = disco.ruta(r);
                return f.isDirectory() ? "carpeta" : f.isFile() ? "archivo" : "";
            } catch (IOException e) {
                return "";
            }
        }

        @JavascriptInterface
        public String leer(String r) {
            try {
                return new JSONObject().put("texto", disco.leer(r)).toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public String escribir(String r, String texto) {
            return hacer(() -> disco.escribir(r, texto));
        }

        @JavascriptInterface
        public String crearCarpeta(String r) {
            return hacer(() -> {
                if (!disco.ruta(r).mkdir()) throw new IOException("No se pudo crear la carpeta");
            });
        }

        @JavascriptInterface
        public String borrar(String r) {
            return hacer(() -> {
                File f = disco.ruta(r);
                if (f.equals(disco.raiz.getCanonicalFile())) throw new IOException("No se puede borrar C:");
                if (!f.exists()) throw new IOException("No existe");
                Disco.borrar(f);
            });
        }

        @JavascriptInterface
        public String copiar(String de, String a, boolean mover) {
            return hacer(() -> {
                File o = disco.ruta(de), d = disco.ruta(a);
                if (!o.exists()) throw new IOException("No existe el origen");
                if (d.exists()) throw new IOException("Ya existe el destino");
                if (mover) {
                    if (!o.renameTo(d)) throw new IOException("No se pudo mover");
                } else {
                    Disco.copiarTodo(o, d);
                }
            });
        }

        @JavascriptInterface
        public String instalar(String r) {
            try {
                return new JSONObject().put("nombre", disco.instalar(r)).toString();
            } catch (Exception e) {
                return "{\"error\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}";
            }
        }

        /** Descarga una dirección a C:\Descargas (la piden la terminal y Chispa). */
        @JavascriptInterface
        public void descargarArchivo(String url, String nombre) {
            if (url == null || !url.matches("(?i)https?://.*")) {
                js("aviso('Solo puedo descargar direcciones http o https')");
                return;
            }
            String n = (nombre == null || nombre.trim().isEmpty())
                    ? URLUtil.guessFileName(url, null, null)
                    : nombre.trim().replaceAll("[\\\\/:*?\"<>|]", "_");
            if (n.startsWith(".")) n = "archivo" + n;
            bajar(url, n, "Mozilla/5.0 (Linux; Android) EscritorioX/1.3");
        }

        /** Pasa un .apk al instalador de Android (el teléfono pide permiso la primera vez). */
        @JavascriptInterface
        public String instalarApk(String r) {
            try {
                File f = disco.ruta(r);
                if (!f.isFile()) return "No existe el archivo";
                if (!f.getName().toLowerCase().endsWith(".apk")) return "No es un archivo .apk";
                Uri uri = Uri.parse("content://pe.escritoriox.archivos/" + f.getCanonicalPath());
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                runOnUiThread(() -> {
                    try {
                        startActivity(i);
                    } catch (Exception e) {
                        js("aviso(" + JSONObject.quote("Android no pudo abrir el instalador: " + e.getMessage()) + ")");
                    }
                });
                return "";
            } catch (Exception e) {
                return e.getMessage() == null ? "Error" : e.getMessage();
            }
        }

        @JavascriptInterface
        public String sistema() {
            try {
                BatteryManager bm = (BatteryManager) getSystemService(Context.BATTERY_SERVICE);
                return new JSONObject()
                        .put("modelo", Build.MANUFACTURER + " " + Build.MODEL)
                        .put("android", Build.VERSION.RELEASE)
                        .put("bateria", bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY))
                        .put("libre", disco.raiz.getFreeSpace())
                        .put("total", disco.raiz.getTotalSpace())
                        .toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        /** Coloca el navegador encima de su ventana (medidas en píxeles CSS). */
        @JavascriptInterface
        public void ventanaWeb(double x, double y, double ancho, double alto, boolean visible) {
            runOnUiThread(() -> {
                float d = getResources().getDisplayMetrics().density;
                FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) navegador.getLayoutParams();
                p.width = Math.max(1, (int) (ancho * d));
                p.height = Math.max(1, (int) (alto * d));
                p.leftMargin = (int) (x * d);
                p.topMargin = (int) (y * d);
                navegador.setLayoutParams(p);
                navegador.setVisibility(visible ? View.VISIBLE : View.GONE);
            });
        }

        @JavascriptInterface
        public void ir(String url) {
            runOnUiThread(() -> navegador.loadUrl(url));
        }

        @JavascriptInterface
        public void web(String accion) {
            runOnUiThread(() -> {
                if (accion.equals("atras")) navegador.goBack();
                else if (accion.equals("adelante")) navegador.goForward();
                else if (accion.equals("recargar")) navegador.reload();
                else if (accion.equals("cerrar")) {
                    navegador.loadUrl("about:blank");
                    navegador.clearHistory();
                }
            });
        }

        @JavascriptInterface
        public void apagar() {
            runOnUiThread(MainActivity.this::finish);
        }
    }

    interface Accion {
        void run() throws Exception;
    }
}
