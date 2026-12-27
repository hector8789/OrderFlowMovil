# Cómo funciona la sincronización

## La idea central

Crear un pedido o registrar un movimiento de inventario sigue el mismo camino con o sin red: **primero se guarda en el teléfono y después se intenta enviar**. No hay un "modo offline" aparte que pueda fallar de otra manera.

```mermaid
sequenceDiagram
    actor V as Vendedor
    participant A as App
    participant Q as Cola (SQLite)
    participant S as Servidor
    participant P as PostgreSQL

    V->>A: Enviar pedido
    A->>Q: INSERT (id = UUID del teléfono)
    A-->>V: Guardado, "Por enviar"
    Note over A,S: Al haber conexión
    A->>S: createOrder(input con ese id)
    S->>P: BEGIN, bloquear id y productos
    alt Hay stock y el precio no cambió
        S->>P: Descontar stock, crear pedido, COMMIT
        S-->>A: OrderPlaced (stock actualizado)
        A->>Q: DELETE
    else Algo cambió
        S-->>A: OrderConflict (stock y precio vigentes)
        A->>Q: Marcar "conflict"
        A-->>V: Requiere revisión
    end
```

## Estados de una operación en el teléfono

| Estado | Significado | Cómo sale |
| --- | --- | --- |
| `pending` | Espera envío. Su efecto ya se ve en las existencias del catálogo local. | Se envía solo |
| `conflict` | Los datos cambiaron. En el servidor no se escribió nada. | El vendedor acepta los cambios o lo descarta |
| `failed` | El servidor lo rechazó, o falló 5 veces con error interno. | El vendedor reintenta o lo descarta |

## Qué pasa en cada falla

| Situación | Respuesta |
| --- | --- |
| Sin red | La cola se detiene y se reanuda con el evento de reconexión. |
| Hay red pero el servidor no contesta | Reintentos con espera exponencial: 2 s, 4 s, 8 s, hasta 5 min, con variación aleatoria. Cada petición vence a los 15 s. |
| Se perdió la respuesta, pero el pedido sí se creó | Se reenvía con el mismo id y el servidor devuelve el original. No se duplica ni se descuenta dos veces. |
| La app se cierra a mitad del envío | Igual que el caso anterior: el pedido sigue `pending` en SQLite. |
| La sesión expiró | La cola se conserva y la app pide entrar de nuevo. |
| Entra otro vendedor en el mismo teléfono | Cada pedido pertenece a quien lo capturó. Nunca se envía con el token de otra persona. |
| Una operación tiene conflicto | No detiene a las demás. |
| La descarga del catálogo se corta | Se conserva completo el catálogo anterior: el nuevo se escribe de una sola vez al final. |

## Cómo se evita la sobreventa

En el servidor, dentro de una transacción (`server/src/application/orders.ts`):

1. `pg_advisory_xact_lock` sobre el id del pedido, para que dos reintentos simultáneos no lo dupliquen.
2. Si el id ya existe, se devuelve el pedido original. Si el contenido es distinto, se responde `IDEMPOTENCY_MISMATCH`.
3. `SELECT … FOR UPDATE` sobre los productos, siempre en orden de id para no provocar interbloqueos.
4. Se comparan stock, precio e impuesto con lo que vio el vendedor. Si algo cambió, no se escribe nada.
5. Se descuenta el stock, se crea el pedido y se registra cada movimiento.

Como última barrera, la tabla tiene `CHECK (stock >= 0)`.

En el teléfono, el stock visible es el de la caché más el efecto de las operaciones pendientes, aplicadas en orden. Es un cálculo, no una modificación de la caché: al descartar una operación no hay nada que revertir.

## Inventario: sumar no es lo mismo que contar

| Movimiento | Qué envía el teléfono | Cuándo hay conflicto |
| --- | --- | --- |
| Entrada | Piezas que se suman | Nunca |
| Merma | Piezas que se restan | Si quedan menos piezas que la merma |
| Conteo | Total contado y existencia que veía el vendedor | Si la existencia ya no es la que veía |

Entradas y mermas dan el mismo resultado en cualquier orden, así que se aplican sin preguntar. Un conteo reemplaza el valor: si Ana contó 8 cuando el sistema decía 5, y mientras tanto Luis vendió 2, guardar 8 sin avisar podría borrar esa venta. El servidor compara la existencia esperada con la actual y, si no coinciden, Ana decide.

## Decisiones y sus costos

- **Cola propia en lugar de un `RetryLink` de Apollo.** `RetryLink` guarda las mutaciones en memoria y se pierden al cerrar la app.
- **Caché persistente propia.** `apollo3-cache-persist` solo admite Apollo Client 3 y este proyecto usa el 4. `PersistentCache` guarda la caché normalizada en SQLite.
- **El catálogo se descarga completo.** Permite buscar sin señal con los mismos resultados. Funciona bien con miles de productos; con decenas de miles convendría descargar solo lo que cambió.
- **El conflicto lo decide una persona.** Reducir un pedido en silencio cambiaría un acuerdo entre el vendedor y su cliente.
- **La fórmula de totales está en los dos lados.** El vendedor necesita el total sin red. Ambas copias tienen las mismas pruebas, y el servidor siempre recalcula.
