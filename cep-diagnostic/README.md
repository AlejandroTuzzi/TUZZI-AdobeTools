# TUZZI Premiere Tools (CEP)

Un solo bundle CEP con dos paneles separados.

## Speed Curves

Panel para Premiere Pro que genera cuatro patrones de velocidad escalonada:

- `100-50`
- `50-100`
- `50-100-50`
- `100-50-100`

## Uso

1. Seleccionar un único clip de video fresco al 100%.
2. Elegir el patrón.
3. Configurar los fotogramas estacionados y de rampa.
4. Pulsar **Aplicar curva y anidar**.

La herramienta analiza el clip, crea los cortes, aplica velocidades de derecha
a izquierda con expansión ripple y reemplaza los tramos por una subsecuencia
de video. El audio no se modifica.

Los clips posteriores de la misma pista de video se desplazan para hacer lugar
a la duración adicional. Si una operación interna no queda verificada, el
panel se detiene y muestra el error.

## Espaciador de clips

El panel integrado en [`clip-spacer`](./clip-spacer) distribuye los clips o
bloques seleccionados con separación fija o aleatoria. El primer bloque queda
anclado y la opción de seguridad evita colisiones con clips no seleccionados.

## Paneles

- `Window > Extensions (Legacy) > TUZZI Speed Curves`
- `Window > Extensions (Legacy) > TUZZIAI - Espaciador de clips`
