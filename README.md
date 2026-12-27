# B2B OrderFlow

App móvil para vendedores que levantan pedidos y actualizan inventario en bodegas, sótanos y carreteras sin señal. Cada cambio se guarda en el teléfono, se envía solo al volver la conexión y nunca vende piezas que ya no existen.

**React Native (Expo) · TypeScript estricto · Apollo Client 4 · SQLite · Node.js · Apollo Server 6 · Prisma · PostgreSQL**

En Android, sin conexión, leyendo un código y con un conflicto:

| Catálogo en modo avión | Escáner | Conflicto de existencias |
| --- | --- | --- |
| ![Catálogo en modo avión](docs/img/android-sin-conexion.png) | ![Escáner en Android](docs/img/android-escaner.png) | ![Conflicto en Android](docs/img/android-conflicto.png) |

En el navegador:

| Pedido sin conexión | Stock apartado en el teléfono | Conflicto al sincronizar |
| --- | --- | --- |
| ![Pedido por enviar](docs/img/offline.png) | ![Catálogo sin conexión](docs/img/reserva.png) | ![Conflicto de stock](docs/img/conflicto.png) |

| Escáner | Conteo que chocó con una venta |
| --- | --- |
| ![Escáner](docs/img/escaner.png) | ![Conflicto de conteo](docs/img/conteo.png) |

| Revisión de pedidos | Reportes |
| --- | --- |
| ![Revisión](docs/img/revision.png) | ![Reportes](docs/img/reportes.png) |

## El problema

Dos vendedores sin señal prometen las últimas piezas del mismo producto. Una app común pierde uno de los pedidos, lo duplica al reintentar o deja el inventario en negativo.

## La solución

- **Cola durable.** Cada pedido se escribe en SQLite antes de tocar la red. Sobrevive a cerrar la app.
- **Envío idempotente.** El teléfono genera el id del pedido. Reintentar devuelve el original.
- **Transacción con bloqueo de filas.** Con 20 pedidos simultáneos sobre 10 piezas se aceptan exactamente 10.
- **Inventario con la misma garantía.** Entradas, mermas y conteos usan la misma cola. Un conteo viejo no borra las ventas hechas entretanto.
- **Conflictos explícitos.** Si cambió el stock o el precio, el vendedor ve qué cambió y decide.

## Estado

| Funcionalidad | Estado |
| --- | --- |
| Catálogo con categorías y búsqueda, con y sin conexión | Listo |
| Carrito, impuestos y creación de pedidos | Listo |
| Cola offline, sincronización y resolución de conflictos | Listo |
| Caché de Apollo persistente y detección de red | Listo |
| JWT y roles (vendedor, administrador) | Listo |
| Actualizar inventario sin conexión: entradas, mermas y conteos | Listo |
| Escáner de código de barras y QR, también sin conexión | Listo |
| Avisos push al revisar un pedido o quedar poco inventario | Listo; requiere tus credenciales de Expo |
| Aprobar y rechazar pedidos (administrador) | Listo |
| Reportes de ventas y poco inventario (administrador) | Listo |
| Fotos de producto, en carpeta local o S3, visibles sin conexión | Listo |

## Arquitectura

```mermaid
flowchart LR
    subgraph Teléfono
        UI[Pantallas] --> Cache[Caché de Apollo]
        UI --> Cola[(Cola en SQLite)]
        Coord[SyncCoordinator] --> Cola
        Coord --> Cache
        Cache <--> Disco[(SQLite)]
    end
    subgraph Servidor
        GQL[GraphQL] --> App[Casos de uso] --> Repo[Repositorios]
        App --> Dom[Reglas de negocio]
    end
    Coord <-->|Apollo, JWT| GQL
    Repo --> PG[(PostgreSQL)]
```

```
server/src/
  domain/        Reglas puras: totales, conflictos, errores
  application/   Casos de uso y transacciones
  persistence/   Prisma y SQL
  infrastructure/ Envío a Expo, almacén de fotos y tareas periódicas
  http/          Express: subida de fotos y montaje de GraphQL
  graphql/       Esquema, resolvers y contexto
mobile/src/
  domain/        Totales, disponibilidad, ajuste de pedidos
  storage/       SQLite: cola y clave-valor
  sync/          Motor de envío y coordinador
  apollo/        Cliente, caché persistente y llamadas
  media/         Subida y descarga de fotos
  notifications/ Permiso, registro del teléfono y apertura de avisos
  state/         Sesión, carrito y acciones
  app/, ui/      Pantallas y componentes
```

El detalle del flujo, con cada falla prevista, está en [docs/sincronizacion.md](docs/sincronizacion.md).

## Cómo correrlo

Necesitas Node.js 22.18 o superior y Docker (o un PostgreSQL 16 propio).

```bash
docker compose up -d

cd server
cp .env.example .env        # define JWT_SECRET: openssl rand -hex 32
npm install
npm run db:deploy
npm run db:seed
npm run dev                 # http://localhost:4000
```

En otra terminal:

```bash
cd mobile
npm install
npm start                   # a: Android, i: iOS, w: navegador
```

En un teléfono real, conéctalo a la misma red Wi-Fi que tu computadora y escanea el QR con Expo Go. Si tu versión de Expo Go no admite SDK 58, crea una compilación de desarrollo con `npx expo run:android` o `npx expo run:ios`. En una compilación de publicación, Android exige que `EXPO_PUBLIC_API_URL` use HTTPS. La versión del navegador sirve para revisar rápido; el producto es la app móvil.

Cuentas de demostración (contraseña `demo1234`): `ana@orderflow.demo`, `luis@orderflow.demo` y `admin@orderflow.demo`.

### Variables de entorno

| Variable | Dónde | Para qué |
| --- | --- | --- |
| `DATABASE_URL` | server | Conexión a PostgreSQL |
| `TEST_DATABASE_URL` | server | Base de las pruebas. Se vacía en cada ejecución y debe terminar en `_test` |
| `JWT_SECRET` | server | Firma de sesiones, mínimo 32 caracteres |
| `JWT_EXPIRES_IN` | server | Vigencia de la sesión (`7d`) |
| `PORT` | server | Puerto (`4000`) |
| `EXPO_ACCESS_TOKEN` | server | Opcional. Solo con la seguridad reforzada de push de Expo |
| `IMAGE_STORAGE` | server | `local` (por omisión, guarda en `server/uploads`) o `s3` |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | server | Solo con `s3`. Sirve AWS S3, MinIO o cualquier servicio compatible; en AWS deja vacío `S3_ENDPOINT` |
| `S3_PUBLIC_URL` | server | Solo con `s3`. Dirección pública desde la que se leen las fotos |
| `EXPO_PUBLIC_API_URL` | mobile | Opcional. En desarrollo se detecta la IP de tu computadora |

## Probar el modo sin conexión

1. Entra como Ana en un teléfono y como Luis en otro. Espera a ver el catálogo.
2. Activa el modo avión en los dos.
3. En ambos, busca "cafe soluble" (quedan 5), agrega 4 y guarda el pedido.
4. En el teléfono de Ana vuelve al catálogo: ahora dice "1 disponible".
5. Cierra la app de Luis por completo y ábrela. Su pedido sigue ahí.
6. Quita el modo avión a Ana. Su pedido recibe folio.
7. Quita el modo avión a Luis. Su pedido pide revisión: queda 1 de las 4 piezas.
8. Acepta los cambios. El inventario queda en 0, no en −3.

Con un solo teléfono, usa el navegador (`w`) como segundo vendedor. Para repetir la demo, `npm run db:seed` restaura las existencias.

> El simulador de iOS no tiene modo avión. Detén el servidor con `Ctrl+C`, o usa el emulador de Android.

### Escáner e inventario

Abre [docs/img/codigos.png](docs/img/codigos.png) en tu computadora y escanéalo desde el teléfono: son productos del catálogo de demostración. También funciona un QR que contenga el SKU o el código. Desde el escáner, o tocando un producto del catálogo, se registran entradas, mermas y conteos.

Para ver un conflicto de conteo:

1. Pon a Ana en modo avión y registra un conteo de 8 cafés solubles. El sistema decía 5.
2. Con Luis conectado, vende 2.
3. Reconecta a Ana. La app le avisa que la existencia ahora es 3 y le pide confirmar su conteo.

### Notificaciones push

El vendedor recibe un aviso cuando se aprueba o rechaza su pedido. Todo el equipo recibe uno cuando un producto baja a 10 piezas o menos (`lowStockThreshold`).

Los avisos necesitan una cuenta de Expo y una compilación propia; Expo Go para Android no los recibe. Una sola vez:

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest init              # escribe el projectId en app.json
```

- **Android:** crea un proyecto en Firebase, registra la app `com.orderflow.mobile`, guarda `google-services.json` en `mobile/` (se detecta solo y no se sube al repositorio) y sube la clave de FCM V1 con `npx eas-cli@latest credentials`.
- **iOS:** necesitas una cuenta de pago de Apple Developer. `npx eas-cli@latest credentials` genera la clave de APNs.

Después instala la app con `npx expo run:android` o `npx expo run:ios`, entra como Ana, abre **Pedidos** y toca **Activar avisos**.

Comprueba primero que las credenciales funcionan. Este comando envía un aviso de prueba y muestra el error de Expo, Google o Apple si algo falta:

```bash
cd server
npm run push:test -- ana@orderflow.demo
```

Para provocar un aviso real, entra como administrador en otro dispositivo o en el navegador y aprueba un pedido de Ana.

### Administración

Entra como `admin@orderflow.demo`. Aparecen dos pestañas más:

- **Revisión:** pedidos por aprobar de todos los vendedores, del más antiguo al más reciente. Rechazar devuelve las piezas al inventario.
- **Reportes:** ventas aprobadas, productos más vendidos, ventas por vendedor y poco inventario.

Ambas exigen conexión a propósito: aprobar compromete inventario compartido y no debe decidirse con datos viejos. El servidor valida el rol en cada operación; ocultar las pestañas es solo comodidad.

### Fotos de producto

Como administrador, escanea un producto, abre **Actualizar inventario** y usa **Tomar foto** o **Elegir foto**. Los datos de ejemplo traen una ilustración por producto; `npm run db:seed` las restaura.

La app envía el archivo a `POST /products/:id/image`, solo para administradores y hasta 8 MB. El servidor lo abre como imagen, lo reduce a 800 px, lo convierte a WebP y descarta los metadatos, como la ubicación. Cada foto nueva tiene su propia URL, así que ninguna caché muestra la anterior. Después de sincronizar, la app guarda las fotos en el teléfono para mostrarlas sin conexión.

## Pruebas

```bash
cd server && npm test    # 56, contra PostgreSQL real
cd mobile && npm test    # 40, contra SQLite real
```

Cubren la concurrencia, la idempotencia, la respuesta perdida, el reinicio de la app, los conflictos y la separación entre vendedores.

## Qué demuestra este proyecto

- Diseño de sincronización offline con garantías, no solo caché.
- Control de concurrencia en PostgreSQL: bloqueos, orden de adquisición y restricciones.
- Uso de Apollo más allá de `useQuery`: caché normalizada persistente, uniones para resultados de negocio y clasificación de errores.
- Separación de capas que permite probar la sincronización sin un teléfono.

## Checklist para el video demo (3 minutos)

- [ ] **0:00–0:20** El problema, con dos teléfonos en pantalla.
- [ ] **0:20–0:45** Con conexión: escanear dos productos y enviar un pedido. Mostrar el folio.
- [ ] **0:45–1:25** Modo avión en ambos. Ana y Luis piden 4 cafés solubles; solo hay 5. Mostrar "Por enviar" y el stock apartado.
- [ ] **1:25–1:45** Cerrar la app por completo y reabrirla sin red. El pedido sigue ahí.
- [ ] **1:45–2:05** Ana recupera la conexión. Su pedido se envía solo.
- [ ] **2:05–2:35** Luis recupera la conexión. Aparece el conflicto y acepta los cambios.
- [ ] **2:35–2:45** Entrar como administrador, aprobar un pedido, mostrar el reporte y cambiar la foto de un producto.
- [ ] **2:45–2:55** `npm test` en el servidor: 20 pedidos simultáneos, 10 piezas, 10 aceptados.
- [ ] **2:55–3:00** El diagrama de arquitectura y el enlace al repositorio.

Antes de grabar: ejecuta `npm run db:seed`, abre `docs/img/codigos.png` en otra pantalla, desactiva las notificaciones y sube el brillo.
