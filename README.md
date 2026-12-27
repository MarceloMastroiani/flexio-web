# Flexio Web

Frontend de la peluquería Flexio. SPA en **React + Vite + TypeScript + Tailwind CSS**.

Consume la API [`flexio-api-core`](../flexio-api-core) (NestJS, puerto `8080`, prefijo `/api`).

## Requisitos

- Node.js ≥ 20
- pnpm

## Puesta en marcha

```bash
pnpm install
pnpm dev
```

La app corre en `http://localhost:5173`. En desarrollo, Vite proxea `/api` hacia `http://localhost:8080` (configurado en `vite.config.ts`).

```bash
pnpm build     # build de producción
pnpm lint      # oxlint
```

## Estructura

```
src/
├── lib/            # api (cliente fetch + JWT), auth (contexto), format, useData
├── components/
│   ├── ui/         # Button, Input, Modal, Badge, Feedback (spinner, empty, confirm), Toast
│   └── layout/     # Sidebar, topbar, rutas protegidas
└── pages/
    ├── Booking.tsx      # reserva pública (sin login, sin elegir servicio)
    ├── ConfirmBooking.tsx # confirmación de reserva desde el email (/confirmar-turno?token=...)
    ├── Login.tsx
    ├── Dashboard.tsx
    ├── Appointments.tsx # crear turno, asignar servicio, extender turno
    ├── Services.tsx     # catálogo (nombre + precio)
    ├── Customers.tsx
    ├── Employees.tsx    # duración del turno + disponibilidad semanal
    ├── Cash.tsx         # pagos (admin)
    ├── Users.tsx        # usuarios (admin)
    ├── Reports.tsx      # reportes (admin)
    └── Assistant.tsx    # chat con IA (admin, feature `ai_chat`)
```

## Flujo de reserva pública

1. `GET /public/employees` → lista de profesionales.
2. El cliente elige profesional y fecha.
3. `GET /appointments/available?employeeId&date` → slots libres (según `slotMinutes` del empleado).
4. El cliente ingresa nombre, teléfono y **email obligatorio** (más notas opcionales). El nombre admite hasta 100 caracteres y las notas hasta 500.
5. `POST /public/appointments` → responde `202 { message, expiresAt }` y envía un email con un enlace de verificación. **Todavía no crea el cliente ni el turno** (siempre será de 1 slot; no se envía `durationMinutes`). La respuesta es uniforme exista o no el contacto.
6. La pantalla muestra “Revisá tu email” con el destinatario y el vencimiento del enlace.
7. El email apunta a `/confirmar-turno?token=...`. Esa página pide **Confirmar turno** y recién ahí llama a `POST /public/appointments/verify` con `{ token }`.
8. Si el token es válido, la API crea/encuentra el cliente y el turno, y la UI muestra la fecha, hora y profesional. Errores:
   - `400 "Enlace inválido o vencido"`: token mal formado, vencido o ya usado → pedir una nueva reserva.
   - `400`: email descartable o captcha rechazado.
   - `409`: el horario ya no está disponible; el token quedó consumido → pedir una nueva reserva.
   - `429`: límite de reservas activas/cooldown → reintentar más tarde.
   - `503`: no se pudo enviar el email; no quedó ninguna reserva pendiente.

La gestión pública (`/mi-turno`) consulta los próximos turnos ya confirmados por teléfono y permite cancelar respetando `CANCELLATION_CUTOFF_HOURS`.

### Turnstile (opcional)

Si la API tiene `TURNSTILE_SECRET_KEY` configurado, el frontend debe definir `VITE_TURNSTILE_SITE_KEY` en su `.env` para mostrar el widget de Cloudflare y enviar `captchaToken`. Si no se define, el widget no se renderiza y la API debe correr sin Turnstile.

## Panel de administración

### Turnos
- **Alta:** la duración se elige en bloques de `slotMinutes` del empleado, de 1 a 5 slots (`durationMinutes = slots × slotMinutes`).
- **Estados:** solo se ofrecen transiciones válidas:
  - `PENDING → CONFIRMED | COMPLETED | CANCELLED`
  - `CONFIRMED → COMPLETED | CANCELLED`
  - `COMPLETED` y `CANCELLED` son finales (no se ofrece selector).
- **Servicio:** se asigna después del turno; no se permite en turnos `CANCELLED`. Los servicios inactivos no aparecen para asignar.
- **Extender:** usa `GET /appointments/:id/extendable` y `PATCH /appointments/:id/extend` con `{ slots }`; solo para turnos `PENDING`/`CONFIRMED`. La UI muestra las opciones acumulativas hasta el máximo de 4 slots extra.

### Servicios
- La administración consume `GET /services/all` (incluye inactivos).
- Se puede activar/desactivar un servicio; los inactivos no se muestran en la reserva pública ni para asignar a turnos.
- Si un servicio está usado en turnos, la API devuelve `409` al intentar eliminarlo: debe desactivarse.

### Clientes
- Se puede crear/editar un cliente con teléfono o email (al menos uno).

### Caja (ADMIN)
- `POST /cash/:appointmentId` acepta `amount` opcional: si se omite se usa `priceAtTime` del turno. La UI autocompleta el precio del turno cuando existe y exige monto si el turno no tiene servicio/precio.
- El día y el cierre usan `BUSINESS_TIMEZONE` de la API.
- El cierre (`GET /cash/payments/cash-close?date=YYYY-MM-DD`) devuelve el resumen `{ date, total, paymentsCount, byMethod, topService, paymentsWithoutService, payments }`; la UI muestra total, cobros, métodos, servicio más cobrado y pagos sin servicio.

### Asistente IA (ADMIN, feature `ai_chat`)
- La entrada **Asistente IA** aparece en el menú solo si `GET /api/features` lista `ai_chat` (requiere licencia `FEATURES_LICENSED` y `AI_CHAT_ENABLED=true` en la API).
- El chat consume `POST /api/ai-chat/messages` por SSE con `fetch` y `Authorization: Bearer`. Muestra en streaming el texto, el estado de las tools ejecutadas y bloques de resultados (tarjetas de métricas, tablas, series y mapa de calor).
- Soporta detener una respuesta en curso, reintentar escribiendo de nuevo, conversaciones guardadas (`GET/DELETE /api/ai-chat/conversations`), historial en mobile y modo sin persistencia (si la API responde `404 PERSISTENCE_DISABLED`).
- Las respuestas de la IA son orientativas y pueden contener errores; el asistente es de solo lectura y no modifica turnos, clientes ni cobros.

## Notas

- **Contacto por WhatsApp:** en Turnos y Clientes hay un botón que abre `wa.me` con el número del cliente y un mensaje precargado (editable antes de enviar). Es un enlace click-to-chat: no usa la API de WhatsApp ni guarda historial. Si el cliente no tiene teléfono o el número no se puede normalizar, el botón queda deshabilitado. La normalización soporta formatos argentinos comunes (`+54 9 11...`, `011 15...`, `11...`) y números internacionales con `+`.
- La reserva pública **no requiere login** ni elegir servicio (el servicio se asigna después desde el panel).
- Los endpoints de administración requieren el rol `ADMIN` (Caja, Usuarios, Reportes, Empleados, Servicios, Clientes); Turnos está disponible para `ADMIN` y `STAFF` con scoping por empleado.
- El frontend muestra los mensajes de error de la API; los límites de tasa (`429`) se presentan con un mensaje amigable.
- Los selectores de fecha usan la fecha local del navegador; la API interpreta `from`/`to`/`date` como fechas locales del negocio (`BUSINESS_TIMEZONE`).
