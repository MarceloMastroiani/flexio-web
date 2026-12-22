---
version: 1
slug: "src-pages-login-tsx"
primary_target: "src/pages/Login.tsx"
related_targets: []
---

# Login

Mode: Operate
Audience: dueño o profesional de la peluquería, de pie en recepción, con luz de día, entre un cliente y el siguiente.
Job: entrar al panel con email y contraseña.
Proof: el producto reserva por profesional y horario en bloques; el servicio se asigna después. La pantalla no promete otra cosa.
Constraints: solo esta ruta cambia. Botones, inputs y el tema del resto de la app quedan iguales. Se conserva el copy factual: Flexio, "Gestión de tu peluquería", "Iniciar sesión", Email, Contraseña, Ingresar, y el mensaje de error de la API.
Scope: pantalla piloto. Si se aprueba, el mismo mundo pasa al panel.

## Direction contract

THESIS: El login abre la agenda como una columna de turnos medidos, no como una tarjeta de marca. Rechaza el login violeta con brillo y el cliché de barbería negra y dorada.

OWN-WORLD: El campo izquierdo es malaquita #123F3A y ocupa casi la mitad del viewport. La hoja del formulario es #F3F6F4 con tinta #12211E. El texto secundario sobre el campo es #C5DDD6, teñido del mismo verde. La marca es un peine de un solo trazo con un diente corto: el turno libre. Petrona nombra el local; Public Sans lleva el formulario. Bordes completos, radio 12px, sin brillo ni vidrio.

STORY: Quien entra reconoce Flexio, entiende que este es el panel del personal y completa email y contraseña. Ingresar envía el acceso. Si falla, el aviso dice qué pasó y queda junto a los campos.

FIRST VIEWPORT: Dos columnas, sin scroll en una laptop. Izquierda: el peine a unos 140px, "Flexio" en Petrona, la línea "Gestión de tu peluquería" y una columna de marcas iguales. Derecha, alineado a la izquierda: "Iniciar sesión", email, contraseña con mostrar/ocultar, y el botón "Ingresar" a todo el ancho, arriba del pliegue.

FORM: seed: none (pinned) "elegí una paleta, iconos sofisticados, y empezá por el login para ver el estilo antes de cambiar el resto"

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
