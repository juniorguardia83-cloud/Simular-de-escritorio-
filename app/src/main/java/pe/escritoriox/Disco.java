package pe.escritoriox;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Enumeration;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** El disco C: vive dentro de la carpeta privada de la app. Nada puede salir de ella. */
final class Disco {
    private static final long MAX_ZIP = 300L * 1024 * 1024;
    final File raiz;

    Disco(File base) {
        raiz = new File(base, "C");
        for (String d : new String[]{"Documentos", "Descargas", "Imagenes", "Programas"}) {
            new File(raiz, d).mkdirs();
        }
    }

    /** Convierte una ruta relativa en un archivo y rechaza las que escapan de la carpeta base. */
    static File dentro(File base, String ruta) throws IOException {
        File f = new File(base, ruta).getCanonicalFile();
        String b = base.getCanonicalPath();
        if (!f.getPath().equals(b) && !f.getPath().startsWith(b + File.separator)) {
            throw new IOException("Ruta no permitida");
        }
        return f;
    }

    File ruta(String r) throws IOException {
        return dentro(raiz, r);
    }

    static void copiar(InputStream in, OutputStream out) throws IOException {
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
    }

    static void copiarTodo(File de, File a) throws IOException {
        if (de.isDirectory()) {
            if ((a.getCanonicalPath() + File.separator).startsWith(de.getCanonicalPath() + File.separator)) {
                throw new IOException("No se puede copiar una carpeta dentro de sí misma");
            }
            a.mkdirs();
            File[] hijos = de.listFiles();
            if (hijos != null) for (File h : hijos) copiarTodo(h, new File(a, h.getName()));
        } else {
            try (InputStream in = new FileInputStream(de); OutputStream out = new FileOutputStream(a)) {
                copiar(in, out);
            }
        }
    }

    static void borrar(File f) {
        File[] hijos = f.listFiles();
        if (hijos != null) for (File h : hijos) borrar(h);
        f.delete();
    }

    String leer(String r) throws IOException {
        File f = ruta(r);
        if (f.length() > 1024 * 1024) throw new IOException("Archivo demasiado grande para abrirlo como texto");
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            copiar(in, o);
            return new String(o.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    void escribir(String r, String texto) throws IOException {
        try (OutputStream out = new FileOutputStream(ruta(r))) {
            out.write(texto.getBytes(StandardCharsets.UTF_8));
        }
    }

    /** Instala un .zip o .html como programa web dentro de C:\Programas. */
    String instalar(String r) throws IOException {
        File origen = ruta(r);
        String nombre = origen.getName();
        String min = nombre.toLowerCase();
        if (!min.endsWith(".zip") && !min.endsWith(".html") && !min.endsWith(".htm")) {
            throw new IOException("Solo se instalan programas web (.zip o .html)");
        }
        nombre = nombre.substring(0, nombre.lastIndexOf('.')).replaceAll("[^A-Za-z0-9_-]", "-");
        if (nombre.isEmpty()) nombre = "programa";
        File destino = new File(raiz, "Programas/" + nombre);
        if (destino.exists()) throw new IOException("Ya está instalado: " + nombre);
        destino.mkdirs();
        try {
            if (min.endsWith(".zip")) descomprimir(origen, destino);
            else copiarTodo(origen, new File(destino, "index.html"));
            if (!new File(destino, "index.html").isFile()) {
                File[] h = destino.listFiles();
                // Muchos .zip traen todo dentro de una sola carpeta
                if (h != null && h.length == 1 && new File(h[0], "index.html").isFile()) {
                    File temp = new File(raiz, "Programas/.temp-" + System.nanoTime());
                    if (!h[0].renameTo(temp)) throw new IOException("No se pudo instalar");
                    destino.delete();
                    if (!temp.renameTo(destino)) throw new IOException("No se pudo instalar");
                } else {
                    throw new IOException("El .zip no tiene index.html");
                }
            }
        } catch (IOException e) {
            borrar(destino);
            throw e;
        }
        return nombre;
    }

    private void descomprimir(File zip, File destino) throws IOException {
        long total = 0;
        try (ZipFile z = new ZipFile(zip)) {
            Enumeration<? extends ZipEntry> todas = z.entries();
            while (todas.hasMoreElements()) {
                ZipEntry e = todas.nextElement();
                File f = dentro(destino, e.getName());
                if (e.isDirectory()) {
                    f.mkdirs();
                    continue;
                }
                f.getParentFile().mkdirs();
                try (InputStream in = z.getInputStream(e); OutputStream out = new FileOutputStream(f)) {
                    byte[] b = new byte[16384];
                    for (int n; (n = in.read(b)) > 0; ) {
                        total += n;
                        if (total > MAX_ZIP) throw new IOException("El .zip es demasiado grande");
                        out.write(b, 0, n);
                    }
                }
            }
        }
    }
}
