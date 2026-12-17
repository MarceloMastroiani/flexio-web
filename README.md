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
    ├── Login.tsx
    ├── Dashboard.tsx
    ├── Appointments.tsx # crear turno, asignar servicio, extender turno
    ├── Services.tsx     # catálogo (nombre + precio)
    ├── Customers.tsx
    ├── Employees.tsx    # duración del turno + disponibilidad semanal
    ├── Cash.tsx         # pagos (admin)
    ├── Users.tsx        # usuarios (admin)
    └── Reports.tsx
```

## Flujo de reserva pública

1. `GET /public/employees` → lista de profesionales.
2. El cliente elige profesional y fecha.
3. `GET /appointments/available?employeeId&date` → slots libres (según `slotMinutes` del empleado).
4. El cliente ingresa nombre + teléfono (y opcionalmente email y notas). El nombre admite hasta 100 caracteres y las notas hasta 500.
5. `POST /public/appointments` → crea/encuentra el cliente por teléfono y crea el turno (siempre de 1 slot; no se envía `durationMinutes`).
6. Si se ingresó un email, la API envía la confirmación del turno de forma no bloqueante.

La gestión pública (`/mi-turno`) consulta los próximos turnos por teléfono y permite cancelar respetando `CANCELLATION_CUTOFF_HOURS`.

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

## Notas

- **Contacto por WhatsApp:** en Turnos y Clientes hay un botón que abre `wa.me` con el número del cliente y un mensaje precargado (editable antes de enviar). Es un enlace click-to-chat: no usa la API de WhatsApp ni guarda historial. Si el cliente no tiene teléfono o el número no se puede normalizar, el botón queda deshabilitado. La normalización soporta formatos argentinos comunes (`+54 9 11...`, `011 15...`, `11...`) y números internacionales con `+`.
- La reserva pública **no requiere login** ni elegir servicio (el servicio se asigna después desde el panel).
- Los endpoints de administración requieren el rol `ADMIN` (Caja, Usuarios, Reportes, Empleados, Servicios, Clientes); Turnos está disponible para `ADMIN` y `STAFF` con scoping por empleado.
- El frontend muestra los mensajes de error de la API; los límites de tasa (`429`) se presentan con un mensaje amigable.
- Los selectores de fecha usan la fecha local del navegador; la API interpreta `from`/`to`/`date` como fechas locales del negocio (`BUSINESS_TIMEZONE`).
