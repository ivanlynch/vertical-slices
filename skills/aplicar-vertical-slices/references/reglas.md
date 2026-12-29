# Reglas de la arquitectura vertical slices

## Conceptos

**Feature.** Módulo dueño de algo que el usuario hace, con un motivo propio para cambiar. Reúne pantallas, reglas, estado y acceso a datos de ese tema. Si se borra, lo único que se rompe es lo que importaba su `index.ts`, y eso siempre está en la composición o en las rutas.

**Platform.** Capacidad técnica del dispositivo o del entorno: leer el GPS, escanear un código, abrir una app de mapas, hacer una petición. Sabe el *cómo*, nunca el *para qué*. Cambia cuando cambia una librería o un permiso del sistema operativo.

**Shared/ui.** Componentes visuales con el mismo significado en cualquier pantalla: botón, input, texto con tema. No hace fetch, no navega, no tiene textos de negocio.

**Shared/estado.** Store mínimo con `leer`, `escribir` y `suscribir`. Existe cuando alguna feature comparte estado entre pantallas; cada feature crea su propio store con él.

**Composición.** El único lugar que conoce a todas las features. Conecta lo que una feature necesita con lo que otra ofrece o con `platform/`, y resuelve la navegación entre features.

**Contrato (puerto).** Interfaz que una feature declara, en sus propios términos, para lo que necesita de afuera. Lo define el consumidor, no el proveedor.

**Flujo.** Coordinación entre dos o más features que no pertenece a ninguna. Vive en `composicion/flujos/` y se lee de arriba abajo.

## Dónde va cada cosa

| Qué | Dónde | Dónde no |
|---|---|---|
| Pantalla | `features/<dueña>/ui/`; la ruta solo la importa y le pasa dependencias | `app/` con lógica, `shared/` |
| Regla de negocio | `features/<dueña>/model/reglas.ts`, pura | Componentes de UI; copiada en otra feature |
| Validación de formulario | `ui/` de la feature | `model/`, salvo que también deba cumplirse fuera del formulario |
| Validación final | El caso de uso en `model/` la aplica siempre; la UI puede anticiparla | Solo en la UI |
| Componente reutilizable | En la feature si tiene negocio; en `shared/ui` si se describe sin palabras del negocio y lo usan dos features | `shared/ui` con props como `esCancelacion` o `estadoPedido` |
| Integración del dispositivo | `platform/<capacidad>/` | Llamadas al SO desde pantallas |
| Servicio propio de una feature | `features/<x>/data/` | Llamadas sueltas en pantallas |
| Tipo de un concepto de negocio | En la feature dueña; entre features viajan ids primitivos | `shared/` |

## Dependencias permitidas

| Desde | Puede importar | No puede importar |
|---|---|---|
| `app/` (rutas) | `composicion/`; `index.ts` de features, `platform/*` y `shared/*` | Internos de cualquier módulo |
| `composicion/` | `index.ts` de features, `platform/*` y `shared/*` | `app/`, internos de cualquier módulo |
| `features/x` | Sus propios archivos, solo en `index.ts`, `ui/`, `model/` y `data/`; `index.ts` de `platform/*` y `shared/*`; los paquetes de `PERMITIDOS` y, solo desde `ui/`, los de `FRAMEWORK_UI` | Cualquier cosa de otra feature, incluidos tipos; `app/`; `composicion/`; otros paquetes externos |
| `platform/x` | Sus propios archivos y los paquetes que envuelve | Features, `shared/`, `app/`, `composicion/` |
| `shared/x` | Otros módulos de `shared/`; los paquetes de `PERMITIDOS` y, solo desde `shared/ui`, los de `FRAMEWORK_UI` | Todo lo demás |
| `ui/` de una feature | `model/` | `data/`, `platform/*` |
| `model/` | `data/`, `shared/*`, sus contratos | `ui/`, `platform/*`, `shared/ui`, el framework de interfaz |
| `model/reglas.ts` | Archivos de su propio `model/` | Todo lo demás, incluidos los paquetes |
| `data/` | `platform/*`; de `model/`, solo tipos | `ui/`, `shared/ui`, el framework de interfaz |

El paquete que navega va en `platform/`; las features navegan por contrato. `composicion/` tampoco importa `app/`, porque las rutas la importan a ella.

`model/` importa `data/` directamente, sin una interfaz en el medio. Se eligió así porque lo que más conviene probar ya está aislado en `reglas.ts` y la inversión agrega cableado en cada feature. El costo es que un caso de uso no se prueba sin su `data/`.

El grafo es acíclico por construcción: ninguna flecha sube y ninguna va de lado, salvo entre módulos de `shared/`, donde los ciclos se cuidan en la revisión. Un cambio en una feature solo puede romper esa feature y la línea de la composición que la conecta.

## API pública

El `index.ts` de una feature exporta solo cuatro tipos de cosas: pantallas o componentes de entrada para las rutas; comandos o consultas de solo lectura que otro módulo necesita (por ejemplo, `observarContextoRuta`); los contratos que la composición debe cumplir; y los tipos de esas firmas.

Si una pantalla se descarga recién al abrir su ruta, el `index.ts` no la reexporta: exporta una función que la carga, y la ruta llama a esa función.

```ts
export const cargarDetallePedido = () => import('./ui/DetallePedido').then((m) => m.DetallePedido);
```

El motivo es que la composición importa el mismo `index.ts` y, con la pantalla reexportada, su código o sus estilos pueden entrar en la descarga inicial.

Siempre son privados los stores, los repositorios, los DTOs, los mappers, los componentes internos y los casos de uso que nadie de afuera necesita. Si otro módulo necesita algo privado, la discusión es si entra en la API, no cómo saltarse la puerta.

## Estado, errores y sesión

**Estado.** Cada dato tiene una sola feature dueña y solo ella lo escribe. En un caso de uso con `await`, el store se lee después de esperar: si se lee antes, al escribir se pisa cualquier cambio que haya ocurrido en el medio. Si el dato depende de un id, el store guarda un dato por id, por ejemplo `crearStore<Record<string, Mesa>>({})`, y cada carga mira y escribe solo la entrada de su id, porque la respuesta de un id anterior puede llegar última. Cada vez que la pantalla se muestra, la carga vuelve a pedir el dato aunque ya esté cargado, y mientras tanto se ve el anterior. Por cada dato hay una sola carga en camino. Si alguien pide cargarlo mientras se espera, no sale otro pedido: cuando el que está en camino vuelve o falla, se pide una sola vez más, porque pudo salir antes de un cambio, y todos esperan esa última respuesta. Si durante la espera el backend aceptó una acción sobre ese dato y la sesión es la misma, la respuesta se descarta y se vuelve a pedir. Un aviso del servidor es un cambio que este manda sin que nadie lo pida. Se aplica por id al dato ya cargado y, esté o no cargado, cada carga en camino lo guarda aparte; cuando llega la respuesta, la carga le aplica encima los avisos que llegaron desde que salió ese pedido y escribe el resultado, sin volver a pedir. Un aviso no suma al contador de acciones guardadas que se explica más abajo. `platform/` abre el canal, `data/` traduce el mensaje, `model/` lo aplica y la composición empieza a escucharlo cuando hay sesión, antes de cargar el dato, y deja de hacerlo cuando la sesión termina. `platform/` también avisa cada vez que el canal queda abierto, la primera vez y en cada reconexión, y con ese aviso la composición vuelve a cargar el dato con el comando público de la feature, porque los avisos enviados con el canal cerrado se pierden. Si el dato puede no existir, «sin cargar» y «cargado, pero no hay» son dos valores distintos en el store y en lo que se observa, por ejemplo `null` mientras no se cargó y `{ ruta: null }` cuando se cargó y no hay ninguna: la carga guarda también el segundo, y con él la pantalla muestra que no hay nada en vez del estado de carga. Si el caso de uso guarda en el backend, la regla se valida antes de guardar y el backend rechaza los duplicados, porque dos llamadas a la vez pasan la validación. Si guardar falla, el caso de uso vuelve a pedir el dato, porque el backend pudo guardar la acción aunque la respuesta se pierda: si el dato recargado ya está como se pidió, la acción termina sin error; si no lo está o la recarga también falla, lanza el error original. Si la acción crea un elemento, la pantalla genera su id, que viaja en el pedido, lo conserva al reintentar y usa otro recién cuando la acción termina bien o la persona cambia lo que va a guardar, porque con el mismo id ese cambio se perdería sin aviso. Si el backend ya tiene ese id, responde bien sin crear otro, y el caso de uso busca ese id en lo recargado, no un elemento con el mismo contenido. Si el backend no acepta un id de la aplicación, avisale a quien pidió la tarea que un reintento puede duplicar el elemento. Una vez que el backend aceptó, la acción ya no se rechaza: al store releído se le aplica un cambio que no lanza, sin volver a validar, y que conserva lo que cambió mientras se guardaba. Ese cambio da el mismo resultado si el store ya lo incluye, porque una recarga pudo traerlo antes: un elemento se agrega o se reemplaza por su id, y un total se escribe con el valor que devuelve el backend, sin sumarle ni restarle al del store. Si el dato todavía no se cargó, no se escribe un dato parcial. Esté o no cargado, la acción suma uno a un contador de acciones guardadas, uno por id si el dato depende de un id, y la carga lo compara al volver para saber si su respuesta es vieja. La excepción es un aviso sobre el mismo elemento que llegó mientras se guardaba: la acción no escribe su cambio, porque no se sabe cuál de los dos es más nuevo, pero suma igual al contador de acciones guardadas y vuelve a pedir el dato. Lo detecta con un contador de avisos por id, que lee antes de guardar y compara al volver. Si la sesión cambió mientras se guardaba, no se escribe nada ni se muestra un error.

**Errores.** Las reglas y los casos de uso lanzan `Error` con un mensaje para el usuario y `ui/` lo muestra. `data/` traduce los errores técnicos antes de que lleguen a `model/`. Si la aplicación tiene más de un idioma, `model/` y `data/` lanzan el `Error` con una clave, como `sinLugares`, en vez del texto. `ui/` guarda la clave y la traduce al dibujar, con el mecanismo de idiomas del proyecto, para que el aviso cambie si el usuario cambia de idioma. `mostrarError`, en `app/`, hace lo mismo con los errores de los flujos y de la sesión.

**Sesión.** La composición le pasa el token a `platform/red`. `platform/red` avisa cuando el servidor rechaza una petición que llevaba el token actual, y la composición conecta ese aviso con el comando de la feature de sesión que la cierra. No cuenta una petición sin token, como un ingreso con la clave equivocada, ni una con un token anterior. Ninguna otra feature importa la de sesión para poder pedir datos. Cada feature con datos del usuario exporta un comando que vacía su store y olvida la carga en camino, para que la sesión siguiente haga la suya, y la composición llama a todos esos comandos cuando la sesión termina. Una carga pedida en una sesión anterior se descarta: ni se guarda su respuesta ni se muestra su error. Los stores y el token de `platform/red` son de un solo usuario; por eso, si la aplicación se dibuja en un servidor y después sigue en el dispositivo, en el servidor no se conecta la sesión ni se cargan datos del usuario. El servidor dibuja el estado de carga y los datos se piden en el dispositivo, cuando la pantalla se muestra. `app/` observa si hay sesión mientras la aplicación está abierta, no solo al arrancar. Cuando la sesión termina, cierra las pantallas con datos del usuario y muestra la de ingreso; cuando empieza, muestra las del usuario. Un cambio de token con la sesión abierta no cambia de pantalla.

Si la aplicación se dibuja solo en el servidor, sin código que siga en el dispositivo, un mismo proceso atiende a varias personas y cambia lo anterior: ni los datos del usuario ni su token quedan en variables de módulo, así que para ellos no hay store ni `conectarSesion`. La ruta toma el token de cada pedido y lo pasa como parámetro hasta `platform/red`, y los datos del usuario se piden en ese mismo pedido. La función de un contrato que necesita datos del usuario también recibe el token, como `pedidoAbierto(token, pedidoId)`.

## `shared/` sin dueño

`shared/` no acumula código sin dueño si se cumplen estas condiciones: no hay carpetas genéricas; algo sube solo cuando lo usan dos features con el mismo significado y se describe sin palabras del negocio; y vuelve a su feature cuando empieza a tener ramas por tipo de pantalla o de entidad.

## Cuándo dividir una feature

Una feature se divide cuando su `model/` tiene subdominios que cambian por separado y con dueños distintos. La señal es que dos personas o equipos tocan el mismo módulo por motivos que nunca coinciden. Antes de eso, partí `model/` por subdominio (`model/pedidos/`, `model/entrega/`) en lugar de por capa.

## Otros lenguajes

En un proyecto que no está en JavaScript ni TypeScript valen las mismas reglas. La API pública de cada módulo es lo que declara público con el mecanismo del lenguaje, en vez de un `index.ts`. Si importar un archivo de un módulo ejecuta antes el archivo que representa a su carpeta, ese archivo queda vacío y la API pública va en otro, por ejemplo `api`, que es lo único que se importa desde afuera; si no, el test de las reglas carga también la pantalla y su framework.

Si el lenguaje publica carpetas enteras y la API no puede reexportar un tipo de otra carpeta, los contratos y los tipos de las firmas públicas van en `model/contrato/`, o en `ui/contrato/` si usan el framework de interfaz. El módulo publica solo esas carpetas y la de la API, para que los casos de uso y las reglas sigan siendo privados.

Cómo se controlan las fronteras depende del lenguaje. Si deja usar código de otra carpeta sin importarlo y tiene módulos de compilación, `composicion/` y cada feature, `platform/<x>` y `shared/<x>` son módulos de compilación propios, y cada uno declara solo las dependencias que permite la tabla de "Dependencias permitidas". En los demás casos, las fronteras las controla un chequeo propio con esa misma tabla. Si el lenguaje deja usar código sin importarlo, el chequeo propio busca, además de los imports, los nombres que definen los otros módulos y las otras capas. Los módulos de compilación controlan solo lo que se declara como dependencia. No separan `ui/`, `model/` y `data/` dentro de una feature ni, si el lenguaje deja importarlas sin declararlas, controlan las bibliotecas del sistema, como la de ubicación o la de interfaz: las dos cosas se revisan a mano o con un chequeo propio, con esa misma tabla.

Si crear un valor exige el constructor de su tipo, `data/` puede importar los tipos de datos de `model/` y construirlos, pero no puede usar sus reglas ni sus casos de uso. De `model/`, el chequeo propio acepta en `data/` solo el import de esos tipos.

Si el lenguaje importa carpetas enteras y no admite ciclos entre ellas, las reglas y los tipos de datos van en `model/reglas/`, que no importa nada de la feature. De `model/`, `data/` importa solo `model/reglas/`. Los casos de uso siguen en `model/` e importan `data/` y `model/reglas/`.

`check-boundaries.mjs` no se instala. Para confirmar que el control funciona, agregá un uso prohibido, sin importarlo si el lenguaje lo permite, comprobá que falla y sacalo. Si las bibliotecas del sistema se importan sin declararlas, repetí la prueba con una, por ejemplo la de ubicación en la `ui/` de una feature: si no falla, revisalas a mano. Donde los pasos dicen `package.json` y `npm run`, valen el archivo de dependencias y los comandos de compilar y testear del proyecto. El store de `shared/estado`, si hace falta, se escribe en el lenguaje del proyecto. Un oyente tiene que poder dejar de observar durante un aviso: los demás reciben ese aviso igual y el que se fue no recibe ninguno más.

Si el lenguaje usa más de un hilo, los casos de uso y todo lo que lee o escribe un store corren en el hilo de la interfaz. En otro hilo va solo la espera que bloquea (red, disco), en `data/` o `platform/`, y su resultado vuelve al hilo de la interfaz. Si el lenguaje no lo devuelve por su cuenta, lo hace una función de `platform/`, por ejemplo `correrEnSegundoPlano(tarea)`, que puede usar la del framework de interfaz: `data/` le pasa la espera y recibe el resultado ya en ese hilo. Si un store se escribe desde otro hilo, dos escrituras a la vez pueden perder un cambio, y el store, que avisa en el hilo que escribe, hace que la pantalla se dibuje fuera del suyo.
