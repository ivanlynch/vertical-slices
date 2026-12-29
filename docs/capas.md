# Las capas

La arquitectura tiene dos cortes. El primero separa los **módulos**: la entrada, la composición, las features, la plataforma y lo compartido. El segundo separa, dentro de cada feature, la **pantalla**, las **reglas** y los **datos**. En los dos vale lo mismo: una capa conoce a la que tiene debajo y nunca a la que tiene arriba.

Lo que se gana es poder responder, antes de tocar nada, qué se puede romper. Esta página explica qué hace cada capa, qué no hace y cómo se nota cuando algo quedó en la equivocada. Los límites exactos están en las [reglas](./reglas) y el código entero, en los [ejemplos](./ejemplos).

## Una acción, de punta a punta

Quien reparte toca «Iniciar ruta». Esto es lo que pasa:

1. **`ui/`** desactiva el botón y llama a `iniciarRuta(deps)`. No pregunta si se puede: eso no le toca.
2. **`model/`** necesita saber si la ubicación está activa. No sabe leer el GPS, así que llama a `deps.ubicacionDisponible()`, una función de su contrato.
3. **`composicion/`** ya había conectado esa función con **`platform/ubicacion`**, que pide el permiso y responde sí o no.
4. **`model/`** lee la ruta del store y se la pasa a la regla `iniciarRuta`. Si la ruta no tiene pedidos o la ubicación está apagada, la regla lanza el motivo y nada más se ejecuta.
5. **`data/`** le avisa al backend con `guardarInicio(rutaId)`. Si el servidor responde que ya estaba iniciada, traduce ese código a un mensaje que se entiende.
6. **`model/`** escribe en el store que la ruta está activa y cuál es el pedido en curso.
7. **`ui/`** estaba observando la ruta, así que se redibuja: el botón pasa a decir «Ruta iniciada».
8. **`composicion/flujos/`** también la observaba y arranca el seguimiento de la ubicación. Ni `reparto` sabe que existe el seguimiento, ni el seguimiento sabe quién lo arrancó.

Si algo falla en los pasos 2 a 5, el error sube hasta `ui/`, que muestra su mensaje y vuelve a activar el botón. Si lo que falla es guardar, antes `model/` vuelve a pedir la ruta, porque el backend pudo haberla iniciado igual. El error se descarta solo si la sesión cambió o si la ruta recargada ya está iniciada.

## Dentro de una feature

### `ui/`: lo que se ve y se toca

Dibuja lo que `model/` le cuenta y le avisa lo que el usuario hizo. Es la única capa que conoce el framework de interfaz.

Guarda el estado que muere con la pantalla: el texto a medio escribir, la pestaña elegida, si el botón está esperando una respuesta. Si otra pantalla necesita ese dato, ya no es de la pantalla y pasa a `model/`.

Esta versión funciona el primer día y mezcla tres capas:

```ts
// ✗ features/reparto/ui/ListaPedidos.ts
iniciar.onclick = async () => {
  if (ruta.pedidos.length === 0) return;                    // una regla, escondida en un botón
  await fetch(`/routes/${ruta.id}/start`, { method: 'POST' }); // el backend, en la pantalla
  location.href = `/pedido/${ruta.pedidos[0].id}`;          // la dirección de otra pantalla
};
```

El día que haya otro lugar desde donde iniciar la ruta, la regla se copia o se olvida. Con cada cosa en su capa, la pantalla solo pide y muestra:

```ts
// ✓ features/reparto/ui/ListaPedidos.ts
iniciar.onclick = () => {
  guardando = true; // evita que un segundo toque lo guarde dos veces
  errorAlIniciar = '';
  dibujar();
  iniciarRuta(deps)
    .catch((e: Error) => { errorAlIniciar = e.message; })
    .finally(() => {
      guardando = false;
      dibujar();
    });
};
```

### `model/`: lo que la aplicación decide

Es la parte que seguiría siendo cierta si mañana cambiaran la pantalla y el servidor. Adentro hay cuatro cosas distintas:

| Archivo | Qué tiene | Ejemplo |
|---|---|---|
| `reglas.ts` | Decisiones, como funciones puras: reciben datos y devuelven un resultado o lanzan el motivo | No se inicia una ruta sin pedidos |
| `reparto.ts` | Casos de uso: el orden en que se pregunta, se valida, se guarda y se avisa | `iniciarRuta`, `cargarRuta` |
| `reparto.ts` | El store, que es privado, y las funciones para observarlo | `observarRuta` |
| `dependencias.ts` | El contrato: lo que la feature necesita y no puede hacer sola | `ubicacionDisponible()` |

La diferencia entre una regla y un caso de uso es que la regla no espera nada. No hay red, ni GPS, ni reloj: si necesita un dato de afuera, lo recibe ya resuelto. Por eso se prueba con dos líneas y sin simular nada:

```ts
test('no inicia la ruta sin ubicación', () => {
  assert.throws(() => iniciarRuta(ruta, false), /ubicación/);
});
```

El caso de uso no decide, coordina. Su valor está en el orden: primero espera lo que necesita, después lee el store, valida, guarda y recién entonces escribe. Leer el store antes de esperar parece lo mismo, pero usa una ruta que pudo haber cambiado en el medio.

### `data/`: el idioma de los demás

Traduce entre el mundo de afuera y el de la feature. El backend manda `route_id`, `STARTED` y `stops`; la feature habla de `id`, `activa` y `pedidos`. La traducción ocurre acá, una sola vez:

```ts
// features/reparto/data/rutas.ts
return {
  id: dto.route_id,
  activa: dto.status === 'STARTED',
  pedidos: dto.stops.map((parada) => ({ id: parada.order_id, direccion: parada.address })),
  pedidoEnCursoId: dto.current_order_id,
};
```

Si el backend cambia `stops` por `deliveries`, se corrige esa línea. Sin esta capa, el cambio aparece en cada pantalla que usaba `stops`.

También traduce los errores. Un 409 no le dice nada a quien reparte; «La ruta ya está iniciada», sí. Y no toma decisiones: si un dato viene raro, lo convierte o falla, pero no resuelve qué hacer con él.

## Entre módulos

### `app/`: el enchufe

Es lo que arranca. Tiene una ruta por pantalla, y cada ruta hace una sola cosa: junta la pantalla con sus dependencias.

```ts
// app/pedido.ts
export const abrirRutaPedido = (raiz: HTMLElement, datos: { id: string }) =>
  DetallePedido(raiz, { pedidoId: datos.id, deps: dependenciasReparto });
```

También inicia, una sola vez, lo que vive más que una pantalla: la sesión y los flujos. Si una ruta tiene un `if` del negocio o pide datos, ese código es de una feature.

### `composicion/`: el único que conoce a todos

Tiene tres trabajos. **Cumple contratos**: el chat pide `pedidoAbierto(pedidoId)` y la composición le da la función de `reparto`. **Coordina flujos**: cuando la ruta se activa, arranca el seguimiento. **Reparte la sesión**: le pasa el token a la red, carga al entrar lo que observan los flujos y le pide a cada feature que se vacíe cuando la sesión termina.

Acá se decide quién habla con quién, nunca qué está permitido:

```ts
// ✗ la composición decide una regla de reparto
pedidoAbierto: async (id) => {
  const ruta = await obtenerRuta();
  return ruta.activa && ruta.pedidoEnCursoId === id && !ruta.pausada;
},

// ✓ la regla queda en reparto y la composición solo conecta
pedidoAbierto: async (id) => {
  await cargarRuta();
  return pedidoAbierto(id);
},
```

Es normal que este módulo cambie seguido y que sea aburrido de leer. Si se vuelve interesante, tiene algo que no es suyo.

### `platform/`: cómo se hace

Envuelve lo que da el dispositivo o el entorno: el GPS, la red, la cámara, la navegación. Sabe *cómo* se hace, nunca *para qué*. Se nota en los nombres:

```ts
// ✗ sabe para qué se usa la posición
export function enviarUbicacionDelPedido(pedidoId: string): Promise<void>;

// ✓ sirve para cualquier aplicación
export function observarPosicion(alCambiar: (posicion: Posicion) => void): () => void;
```

La prueba es imaginar el archivo en una aplicación de otro rubro. Si habría que cambiarle algo, tiene negocio adentro.

Suele confundirse con `data/`, porque las dos miran hacia afuera. `platform/red` sabe hacer una petición y agregarle el token; `data/rutas.ts` sabe que la ruta de hoy se pide en `/routes/today` y qué significa cada campo. Cambiar de librería de red toca la primera. Cambiar de backend toca la segunda.

### `shared/`: lo que no es de nadie

Tiene dos cosas: componentes visuales sin negocio y un store genérico. Un `Boton` con `variante="peligro"` va acá. Un `Boton` con `esCancelacion` no: cancelar un pedido es de una feature, aunque el botón sea rojo.

Es la capa más fácil de arruinar, porque siempre parece un buen lugar para algo que se usa dos veces. Antes de subir un componente conviene preguntar si los dos usos van a cambiar por el mismo motivo. Si no, son dos componentes que hoy se parecen.

## Dónde vive cada estado

| El dato | Dónde vive | Por qué |
|---|---|---|
| El texto de un mensaje sin enviar | `ui/` | Muere con la pantalla |
| La ruta del día | Store en `model/` de `reparto` | La usan varias pantallas y tiene una sola dueña |
| Si el chat puede enviar | En ningún lado del chat | Es de `reparto`: el chat lo pide por contrato, no guarda una copia |
| El token | `platform/red`, puesto por la composición | Lo necesitan todas las peticiones y ninguna feature |

Si la aplicación se dibuja solo en el servidor, los datos del usuario y el token no viven en esos lugares, como explican las [reglas](./reglas#estado-errores-y-sesion).

## Señales de que algo está en la capa equivocada

| Lo que notás | Qué pasó | Dónde va |
|---|---|---|
| Para probar una regla hay que simular la red o montar la pantalla | La regla está dentro de `ui/` o mezclada en un caso de uso | `model/reglas.ts` |
| El backend renombra un campo y se rompe una pantalla | El dato llegó hasta la pantalla sin traducir | `data/` |
| La misma condición aparece en dos pantallas | Es una regla sin lugar propio | `model/reglas.ts` |
| Una función de `platform/` recibe un `pedidoId` | La capacidad aprendió negocio | `data/` de la feature |
| Un componente de `shared/ui` suma una opción por cada pantalla que lo usa | No era compartido | De vuelta a cada feature |
| La composición calcula algo | Hay una regla fuera de su feature | `model/` de la feature dueña |
| Dos features se piden cosas en los dos sentidos | Puede que sean una sola | Unirlas o mover el concepto a una |

## Cuántas capas hacen falta

Las que tengan algo adentro. Una feature que solo muestra texto es `index.ts` y `ui/`. Una que no comparte estado entre pantallas no tiene store. Crear las tres carpetas por las dudas suma archivos que solo pasan datos de una mano a la otra.

El orden importa más que la cantidad: conviene empezar por la regla y su test, porque obliga a decir qué decide la feature antes de pensar cómo se ve.
