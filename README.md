# Escritorio X

Un escritorio tipo PC para Android: ventanas, barra de tareas, menú de inicio y disco `C:` propio.

## Descargar
Entra en **Releases** (a la derecha de la página del repo) y baja `EscritorioX.apk`.

## Incluye
Lenguaje propio **Chispa** (ver `CHISPA.md`), contraseña y fondos.

Archivos, navegador (motor Chromium de Android, con Google), terminal, bloc de notas,
calculadora, pintura y configuración.

## Programación
Terminal y PowerShell con `python` (Pyodide 0.27.7, solo librería estándar), `js` y `chispa`.
Python y JavaScript corren aislados: no leen ni escriben el disco C:. Java no está incluido.

## Descargas e instalación
- Todo lo que bajes con el navegador queda en `C:\Descargas`, dentro de la app.
- Se instalan programas web: `.html`, o `.zip` con un `index.html`.
- Los `.bat` y `.cmd` se ejecutan con los comandos de la terminal del escritorio.
- Imágenes, audio, video y texto se abren dentro.

## Límites
- Los `.apk` y `.exe` se guardan, pero **no se ejecutan**.
- No es Windows ni usa sus apps.
- Algunas webs (por ejemplo, el inicio de sesión de Google) no funcionan en navegadores integrados.
- Para actualizar puede que Android pida desinstalar la versión anterior. **Eso borra el disco C:**.
