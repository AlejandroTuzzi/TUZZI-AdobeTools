# TUZZI Premiere Tools

Paquete CEP para Adobe Premiere Pro con dos herramientas independientes.

## 1. Speed Curves

Herramienta para Adobe Premiere Pro que aplica cuatro patrones de velocidad de
video y entrega el resultado como un único clip anidado:

- 100% → 50%
- 50% → 100%
- 50% → 100% → 50%
- 100% → 50% → 100%

## Uso

1. Seleccionar un único clip de video al 100%.
2. Elegir el patrón.
3. Configurar **Estacionado** y **Rampa** en fotogramas.
4. Pulsar **Aplicar curva y anidar**.

El panel corta el video, aplica velocidades escalonadas con expansión ripple y
reemplaza automáticamente los tramos por una subsecuencia de video. El audio no
se modifica. Los clips posteriores de la misma pista se desplazan para alojar
la duración adicional.

## 2. Espaciador de clips

Distribuye dos o más clips o bloques seleccionados siguiendo el patrón elegido:

- Separación fija en fotogramas.
- Separación aleatoria entre un mínimo y un máximo.

El primer bloque permanece anclado. Puede mover video y audio vinculados y
cancelar la operación si el resultado colisionaría con material no seleccionado.

## Paneles del paquete

La implementación está en [`cep-diagnostic`](./cep-diagnostic) y se abre desde:

- `Window > Extensions (Legacy) > TUZZI Speed Curves`
- `Window > Extensions (Legacy) > TUZZIAI - Espaciador de clips`

## Verificación local

```powershell
npm test
npm run check
```
