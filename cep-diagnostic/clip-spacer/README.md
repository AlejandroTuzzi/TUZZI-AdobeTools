# TUZZIAI - Espaciador de clips

Este panel forma parte del bundle `TUZZI Premiere Tools` junto con
`TUZZI Speed Curves`. Ambos se instalan juntos y se abren por separado.

Panel CEP para Adobe Premiere Pro que distribuye clips seleccionados con una
separación fija o aleatoria medida en fotogramas. No recorta ni cambia la duración.

## Uso

1. Abre una secuencia en Premiere Pro.
2. Selecciona los clips. Para conservar vídeo y audio juntos, selecciona ambos con
   **Selección vinculada** activa.
3. Abre **Ventana > Extensiones (Legacy) > TUZZIAI - Espaciador de clips**.
4. Elige separación fija o aleatoria y pulsa **Distribuir clips seleccionados**.

El primer bloque queda anclado. Los elementos seleccionados que comienzan en el
mismo fotograma forman un bloque y se desplazan juntos.

Desde la versión 1.0.1, la distribución usa una zona temporal vacía al final de la
secuencia. Esto evita que Premiere rechace un movimiento porque el siguiente clip
todavía ocupa su posición original.

La versión 1.0.2 valida cada movimiento leyendo la posición final del clip, sin
depender del valor de retorno inconsistente de `TrackItem.move()`.

## Compatibilidad

- Adobe Premiere Pro 15.4 o posterior.
- CEP 9 o posterior.
- API pública `TrackItem.move()`.

## Habilitar el panel durante el desarrollo

Premiere debe admitir extensiones CEP sin firmar. En Windows, `PlayerDebugMode`
debe valer `1` bajo la clave `HKCU\Software\Adobe\CSXS.x` correspondiente a la
versión CEP instalada. Después hay que reiniciar Premiere Pro.

## Colisiones

Con **Evitar colisiones** activado, el panel valida el resultado antes de mover. Si
algún elemento terminaría superpuesto con un clip no seleccionado en la misma
pista, cancela la operación completa.
