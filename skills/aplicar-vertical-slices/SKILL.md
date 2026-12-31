---
name: aplicar-vertical-slices
description: "Implementa y mantiene una arquitectura modular por features (vertical slices) en aplicaciones con interfaz, web, móviles o de escritorio, con cualquier framework: features con una única API pública, capas ui/aplicacion/dominio/infraestructura al estilo Clean Architecture, composición en un solo lugar, platform/ para capacidades del dispositivo, shared/ sin negocio y un chequeo automático de fronteras de imports. Usar cuando el usuario pida estructurar o escalar una aplicación con interfaz, crear una feature nueva, conectar dos features sin acoplarlas, agregar una capacidad del dispositivo, decidir dónde va un archivo o revisar imports que violan límites entre módulos."
---

# Aplicar vertical slices

Organiza una aplicación con interfaz por features verticales. Cada feature es dueña de algo que el usuario hace (pantallas, reglas, estado y datos), expone solo su `index.ts` y nunca importa otra feature: la colaboración pasa por un único punto de composición. Las reglas completas, con el porqué de cada una, están en `references/reglas.md`; las plantillas de código, en `references/ejemplos.md`.

## Estructura

```text
src/
  app/            # punto de entrada: rutas finas, navegador y arranque
  composicion/    # conecta contratos con implementaciones; flujos/ coordina features
  features/<x>/
    index.ts      # API pública: lo único importable desde afuera
    ui/             # pantallas/ y componentes/; validación de formulario
    aplicacion/     # casos-de-uso/, estado y puertos.ts
    dominio/        # tipos y reglas puras; no importa nada de afuera
    infraestructura/ # cumple los puertos: backend y platform/; traduce DTOs y errores
  platform/<x>/   # capacidades del dispositivo, sin negocio (ubicación, mapas, cámara)
  shared/ui/      # design system sin palabras del negocio
  shared/estado/  # store genérico, si alguna feature comparte estado entre pantallas
```

La composición no va en `src/app/`: algunos frameworks toman cada archivo de ahí como pantalla. Una carpeta se crea cuando hay un archivo para ella.

## Reglas que no se negocian

1. Una feature no importa nada de otra feature, ni siquiera `import type`, ni usa algo suyo sin importarlo, por ejemplo un componente registrado con un nombre global. Lo que necesita lo declara como contrato en `aplicacion/puertos.ts` (un componente, en `ui/`) y la composición lo cumple.
2. Desde afuera de un módulo solo se importa su `index.ts`. Dentro del módulo se usan rutas relativas y nunca el propio `index.ts`, porque eso cierra un ciclo.
3. Dentro de una feature las dependencias van hacia `dominio/`: `ui` usa `aplicacion` y `dominio`; `aplicacion` usa `dominio`; `infraestructura` usa `dominio` e importa de `aplicacion` solo tipos, con `import type` o, en JavaScript, en un comentario JSDoc. `aplicacion` no importa `infraestructura`: declara un puerto, lo recibe como parámetro, y el `index.ts` de la feature los junta. `aplicacion`, `dominio` e `infraestructura` no importan el framework de interfaz; el SDK del dispositivo se envuelve en `platform/`. `aplicacion` expone lecturas y observaciones; `ui/` las conecta a su framework.
4. Ninguna feature importa el paquete que navega: pide `abrirX(id)` por contrato y la composición decide la ruta.
5. `platform/` y `shared/` no conocen ninguna feature. Si el nombre de algo tiene una palabra del negocio, no va en `shared/`.
6. No existen `utils/`, `helpers/`, `common/` ni `lib/` sueltos. Duplicar un poco es preferible a una abstracción prematura.
7. Entre features viajan identificadores primitivos (`pedidoId: string`), no entidades.

## Flujo

Si el proyecto no está en JavaScript ni TypeScript, leé antes la sección "Otros lenguajes" de `references/reglas.md`.

### 1. Entender el proyecto

Leé `package.json` y la carpeta `src/`. El proyecto usa esta arquitectura si sus features exponen un `index.ts` y hay una carpeta de composición: una carpeta `features/` sola no alcanza.

Si no la usa y el usuario no la pidió, preguntale si quiere adoptarla antes de cambiar nada; si no quiere, hacé la tarea con la estructura que el proyecto ya tiene y no sigas este flujo.

Si una feature usa las capas anteriores, `model/` y `data/`, el chequeo las rechaza: contáselo al usuario y preguntale antes de moverlas.

Si la adopta en un proyecto con otra estructura, no la reescribas entera: el código nuevo nace con estas reglas y lo viejo se mueve a su feature cuando una tarea cambia sus reglas. Si la tarea solo necesita un dato o un componente viejo, usalo donde está (ver "Casos borde"). Usá el idioma de nombres que ya usa el equipo.

### 2. Elegir la operación

- **Crear una feature.** Antes de crearla, confirmá que tiene un motivo propio para cambiar. Si comparte estado y reglas con otra (por ejemplo, la ruta y sus pedidos), es la misma feature. Seguí las plantillas de `references/ejemplos.md` en su orden: `dominio/` con su test, puertos, casos de uso con su test, `infraestructura/`, `ui/`, `index.ts` y composición.
- **Conectar dos features.** Elegí el mecanismo según el caso: para avisar o pedir algo, un callback que la feature consumidora declara en su contrato; para leer un dato de otra feature, declaralo en ese contrato, como explica "Casos borde"; si un cambio en una feature tiene que ejecutar un comando de otra sin una pantalla de por medio, un flujo en `composicion/flujos/`; y si dos features necesitan los tipos de la otra, el límite está mal: uní las features o mové el concepto a una sola. No uses un bus de eventos. Si una pantalla muestra adentro un componente de otra feature, declara en `ui/`, y no en `aplicacion/puertos.ts` porque su tipo es del framework, el componente mismo, como `ChatDelPedido`, que recibe `pedidoId`; el `index.ts` exporta ese tipo. La composición lo define una sola vez, fuera del dibujo de la pantalla, con el componente público de la otra feature y sus dependencias ya puestas. La pantalla lo conserva mientras el id no cambie, y lo cierra cuando el id cambia o cuando ella se cierra. Si los componentes van uno debajo del otro y no dependen entre sí, alcanza con que la ruta los ponga juntos.
- **Agregar una capacidad del dispositivo.** Va en `platform/<capacidad>/index.ts`, con entradas y salidas genéricas (por ejemplo, una posición, no un pedido). La feature la usa desde `infraestructura/`, o la recibe por contrato desde la composición. Si la capacidad es un componente, en cambio, la pantalla lo declara en `ui/`, como el de otra feature en «Conectar dos features», y la composición lo cumple con el de `platform/`. Si la aplicación corre en dos procesos y uno no puede ejecutar los módulos del otro, cada mitad de la capacidad es un módulo propio, por ejemplo `platform/archivos`, con el que la ventana pide guardar, y `platform/disco`, con el que el proceso principal escribe: ningún `index.ts` junta código de los dos. Cada proceso tiene su archivo de arranque en `app/`, que importa, directamente o a través de otros, solo lo que ese proceso puede ejecutar.
- **Navegar entre features.** Ninguna feature conoce rutas. Recibe funciones como `abrirChat(pedidoId)` y la composición las cumple con `platform/navegacion`, que envuelve lo que use el proyecto para navegar. Si en la plataforma los destinos se muestran como enlaces, el contrato también pide la dirección, por ejemplo `enlaceChat(pedidoId): string`: la composición la arma y la feature la pone en el enlace.
- **Subir algo a `shared/`.** Solo si lo usan dos features con el mismo significado y se describe sin palabras del negocio. Si después empieza a tener ramas por tipo de pantalla, vuelve a la feature.
- **Decidir dónde va un archivo.** Usá la tabla "Dónde va cada cosa" de `references/reglas.md`.

### 3. Instalar el chequeo de fronteras

Si el proyecto no lo tiene, copiá `assets/check-boundaries.mjs` a `scripts/` del proyecto y agregá en `package.json` el script `"check:boundaries": "node scripts/check-boundaries.mjs"`. Sin dependencias, comprueba en los imports todas las reglas de la tabla "Dependencias permitidas" de `references/reglas.md`. Solo ve imports: los usos sin import que prohíbe la regla 1 se revisan a mano. Si el proyecto ya tiene una copia, comparala con la del skill y actualizala si quedó vieja, conservando sus paquetes permitidos.

Completá en el script `FRAMEWORK_UI` (framework de interfaz, solo para `ui/` y `shared/ui`) y `PERMITIDOS` (demás paquetes para `features/` y `shared/`). Antes, leé el comentario que está arriba de las listas. Sirve para JavaScript y TypeScript, y revisa también componentes con otra extensión que tengan imports.

Corré el chequeo antes de escribir código. Si ya hay violaciones, anotalas y contáselas al usuario, sin corregirlas.

El script espera el alias `@/` apuntando a `src/` y los nombres de carpeta de la estructura de arriba. Comprobá en `tsconfig.json` o `jsconfig.json` a qué carpeta apunta el alias, no solo su prefijo. Si apunta a la raíz (`@/*` hacia `./*`), cambiá sus rutas a `["./src/*", "./*"]`, para que busque primero en `src/` y después en la raíz: lo nuevo se importa como `@/features/...` y los imports viejos siguen funcionando. Si la herramienta que compila o ejecuta la aplicación define el alias aparte, cambialo también ahí, para que resuelva igual. Si el proyecto usa otro alias o tradujo los nombres (por ejemplo, `composition/`), cambialos en el script. Para confirmar que controla de verdad, agregá un import prohibido, comprobá que falle y sacalo.

En un proyecto existente, el código que todavía está fuera de la estructura no hace fallar el chequeo. Si lo importa una feature, `platform/`, `shared/` o la composición, el script lo muestra como aviso: contáselo al usuario como lo que falta migrar. Las pantallas viejas de `app/` no generan avisos.

Si una feature necesita compartir estado entre pantallas, copiá `assets/estado.ts` a `src/shared/estado/index.ts` (en JavaScript, sin los tipos).

### 4. Verificar

Antes de dar la tarea por terminada, corré `npm run check:boundaries`, los tests de `dominio/` y de casos de uso y, si el proyecto usa TypeScript, un typecheck que revise `src/`. El typecheck es el que el proyecto define en `package.json`; si no define uno, `npx tsc --noEmit -p` con el tsconfig que incluye `src/`. Con un `tsconfig.json` que tiene `"files": []` y `references`, `tsc --noEmit` no revisa ningún archivo, tampoco dentro del script del proyecto. Si las pantallas están en archivos que `tsc` no lee, el typecheck es el verificador de tipos del framework que sí los lee, también cuando el script del proyecto usa solo `tsc`; para confirmarlo, poné un error de tipos en una pantalla, comprobá que el comando falle y sacalo. Si el proyecto no tiene instalado ese verificador, corré igual el typecheck anterior para el resto del código y avisale al usuario que los tipos de las pantallas quedaron sin revisar. Las reglas en `dominio/` no importan paquetes ni plataforma, y los casos de uso se prueban pasándoles una infraestructura falsa. Sus tests se escriben con el corredor que el proyecto ya define y se corren con su comando, por ejemplo el script `test` de `package.json`; si no tiene ningún corredor, usá `node --test`, sin dependencias. Si el chequeo de fronteras muestra violaciones nuevas, las que no estaban en la corrida del paso 3, corregí el diseño (contrato, flujo o feature mal cortada), no el script. Las que ya existían no impiden terminar la tarea. Si el proyecto define un comando para compilar la aplicación (por ejemplo, `npm run build`), correlo también, porque ni el chequeo ni el typecheck detectan un alias que solo falla al compilar.

## Casos borde

- **La feature necesita un dato que vive en código viejo**: declara el contrato igual que con otra feature y la composición lo cumple importando el código viejo, así la feature no cambia cuando ese código se migre. Si el dato vive en un mecanismo del framework que la composición no puede leer, pasalo a un store de `shared/estado` y conservá la forma en que las pantallas viejas lo leen, para no tocarlas.
- **La feature necesita leer estado de otra**: si el dato decide cómo se dibuja la pantalla (por ejemplo, el chat habilita el campo de texto solo con el pedido abierto), declara como contrato `observarPedidoAbierto(pedidoId, alCambiar)`, que avisa el valor actual y cada cambio y devuelve la función para dejar de observar, porque una consulta puntual no redibuja la pantalla cuando el dato cambia. Mientras el dato no se cargó avisa `null`, y con `null` la pantalla muestra el estado de carga, no el valor negativo. Junto a la observación declara también el comando que carga el dato, `cargarPedidoAbierto(): Promise<void>`, y la pantalla lo llama al mostrarse, porque puede abrirse directo, sin que otra pantalla haya cargado el dato. Si el id que recibe la pantalla cambia mientras está abierta, la pantalla se comporta como si se cerrara y se abriera de nuevo con el id nuevo: deja de observar el id anterior y observa el nuevo; si la carga depende del id, también carga el dato del nuevo; y el texto escrito, el error y la acción en curso empiezan de cero. Una acción pedida con el id anterior termina igual, pero su resultado no cambia lo que se ve. Si solo se valida al ejecutar una acción (por ejemplo, al enviar el mensaje), declara la consulta puntual `pedidoAbierto(pedidoId): Promise<boolean>`, que espera la carga del dato antes de responder. En los dos casos la composición lo cumple con la API pública de la otra feature.
- **Algo debe seguir vivo fuera de una pantalla** (por ejemplo, el seguimiento de ubicación mientras la ruta está activa): creá un flujo en `composicion/flujos/` e inicialo, igual que la sesión, una sola vez al arrancar, en `app/`, no desde una pantalla. El dato que observa el flujo lo carga la composición, no una pantalla: si es del usuario, cada vez que hay sesión, como `composicion/sesion.ts` en `references/ejemplos.md`.
- **La aplicación corre en más de una ventana o proceso con memoria separada**: cada proceso ejecuta su arranque de `app/`, conecta su sesión y tiene su copia de los stores, así que un flujo que debe existir una sola vez se inicia solo en el proceso que vive mientras viva la aplicación. Si ninguna ventana vive siempre, como en una web abierta en dos pestañas, todas intentan iniciarlo al arrancar y la composición lo hace con una capacidad genérica de `platform/ventanas`, `enUnaSolaVentana(nombre, iniciar)`, que lo corre en una sola y, cuando esa se cierra, en otra que siga abierta; en el navegador se apoya en `navigator.locks`. Si un dato se usa en más de un proceso, la feature declara en su contrato un aviso, el caso de uso lo llama cuando la acción que cambia el dato termina bien y la composición lo cumple con una capacidad genérica, por ejemplo `platform/ventanas`; no se avisa al observar el store, porque la recarga volvería a avisar. La composición de cada proceso, también la del que tiene el flujo, escucha ese aviso y, si hay sesión, vuelve a cargar el dato con el comando público de la feature.
- **Un componente de `shared/ui` necesita un botón en el encabezado o una prop que depende de una feature**: la decisión va en la ruta o en `app/`, no en `shared/ui`.
- **Datos sin backend definido**: la implementación simulada va en `infraestructura/` con un comentario `shortcut:` que diga qué reemplazar. `dominio/`, `aplicacion/` y `ui/` no cambian cuando llegue el backend real.
