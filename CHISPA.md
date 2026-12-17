# Chispa

El lenguaje de Escritorio X. Los archivos terminan en `.chispa`.

```
app "Saludo"
icono "👋"

nombre = preguntar "¿Cómo te llamas?"
mostrar "Hola " + nombre

boton "Calculadora"
    abrir "calculadora"
fin
```

| Orden | Ejemplo |
|---|---|
| Variables | `puntos = puntos + 1` |
| Mostrar / avisar | `mostrar "Hola"` · `avisar "Listo"` |
| Preguntar | `n = numero(preguntar "Número")` |
| Condición | `si n > 5` … `sino` … `fin` |
| Bucles | `repetir 3 veces` … `fin` · `mientras n < 10` … `fin` |
| Funciones | `funcion doble(x)` … `devolver x * 2` … `fin` |
| Ventana | `titulo "Mi app"` · `boton "Ok"` … `fin` |
| Listas | `l = ["a", "b"]` · `agregar(l, "c")` · `elemento(l, 1)` · `para cada x en l` … `fin` |
| Diseño | `subtitulo "Hola"` · `separador` · `color "#4aa8ff"` · `imagen "foto.png"` · `limpiar` |
| Sistema | `abrir "paint"` · `fondo "Noche"` |
| Archivos (en Documentos) | `guardar "hola" en "a.txt"` · `leer("a.txt")` |
| Otras | `azar(1,10)` · `largo("abc")` · `hora()` · `fecha()` |

En la terminal: `chispa mostrar 2+2`, `chispa juego.chispa`, `instalar juego.chispa`.
Desde el Bloc de notas: **▶ Ejecutar** e **Instalar como app**.
