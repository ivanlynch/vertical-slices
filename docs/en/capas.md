---
fuente: 964b4d290852d255de9daa142f768ec3690ac8de
---

# The layers

The architecture makes two cuts. The first separates the **modules**: the entry point, the composition, the features, the platform, and the shared code. The second separates, within each feature, the **screen**, the **rules**, and the **data**. The same applies to both: a layer knows the one below it and never the one above it.

What you gain is being able to answer, before touching anything, what might break. This page explains what each layer does, what it doesn't do, and how you can tell when something ended up in the wrong one. The exact limits are in the [rules](./reglas) and the complete code is in the [examples](./ejemplos).

## One action, end to end

The courier taps “Start route”. This is what happens:

1. **`ui/`** disables the button and calls `iniciarRuta(deps)`. It doesn't ask whether it's allowed: that's not its job.
2. **`model/`** needs to know whether location is on. It doesn't know how to read the GPS, so it calls `deps.ubicacionDisponible()`, a function from its contract.
3. **`composicion/`** had already connected that function to **`platform/ubicacion`**, which requests permission and answers yes or no.
4. **`model/`** reads the route from the store and passes it to the `iniciarRuta` rule. If the route has no orders or location is off, the rule throws the reason and nothing else runs.
5. **`data/`** notifies the backend with `guardarInicio(rutaId)`. If the server answers that it had already started, it translates that code into a message people can understand.
6. **`model/`** writes to the store that the route is active and which order is in progress.
7. **`ui/`** was observing the route, so it redraws: the button now says “Route started”.
8. **`composicion/flujos/`** was also observing it and starts location tracking. `reparto` doesn't know that tracking exists, and tracking doesn't know who started it.

If something fails in steps 2 to 5, the error travels up to `ui/`, which shows its message and enables the button again. If what fails is saving, `model/` first requests the route again, because the backend may have started it anyway. The error is discarded only if the session changed or if the reloaded route is already started.

## Inside a feature

### `ui/`: what you see and touch

It draws what `model/` tells it and lets it know what the user did. It's the only layer that knows the UI framework.

It holds the state that dies with the screen: half-written text, the selected tab, whether the button is waiting for a response. If another screen needs that piece of data, it no longer belongs to the screen and moves to `model/`.

This version works on day one and mixes three layers:

```ts
// ✗ features/reparto/ui/ListaPedidos.ts
iniciar.onclick = async () => {
  if (ruta.pedidos.length === 0) return;                    // a rule, hidden in a button
  await fetch(`/routes/${ruta.id}/start`, { method: 'POST' }); // the backend, in the screen
  location.href = `/pedido/${ruta.pedidos[0].id}`;          // another screen's address
};
```

The day there's another place to start the route from, the rule gets copied or forgotten. With each thing in its layer, the screen only asks and displays:

```ts
// ✓ features/reparto/ui/ListaPedidos.ts
iniciar.onclick = () => {
  guardando = true; // prevents a second tap from saving it twice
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

### `model/`: what the application decides

It's the part that would still be true if the screen and the server changed tomorrow. There are four different things inside:

| File | What it holds | Example |
|---|---|---|
| `reglas.ts` | Decisions, as pure functions: they receive data and return a result or throw the reason | A route with no orders can't be started |
| `reparto.ts` | Use cases: the order in which things are asked, validated, saved, and announced | `iniciarRuta`, `cargarRuta` |
| `reparto.ts` | The store, which is private, and the functions to observe it | `observarRuta` |
| `dependencias.ts` | The contract: what the feature needs and can't do on its own | `ubicacionDisponible()` |

The difference between a rule and a use case is that a rule doesn't wait for anything. There's no network, GPS, or clock: if it needs a piece of data from outside, it receives it already resolved. That's why it can be tested in two lines without mocking anything:

```ts
test('does not start the route without location', () => {
  assert.throws(() => iniciarRuta(ruta, false), /location/);
});
```

A use case doesn't decide, it coordinates. Its value is in the order: first it waits for what it needs, then it reads the store, validates, saves, and only then writes. Reading the store before waiting looks the same, but it uses a route that may have changed in the meantime.

### `data/`: the language of others

It translates between the outside world and the feature's world. The backend sends `route_id`, `STARTED`, and `stops`; the feature talks about `id`, `activa`, and `pedidos`. The translation happens here, only once:

```ts
// features/reparto/data/rutas.ts
return {
  id: dto.route_id,
  activa: dto.status === 'STARTED',
  pedidos: dto.stops.map((parada) => ({ id: parada.order_id, direccion: parada.address })),
  pedidoEnCursoId: dto.current_order_id,
};
```

If the backend changes `stops` to `deliveries`, you fix that line. Without this layer, the change shows up in every screen that used `stops`.

It also translates errors. A 409 means nothing to the courier; “The route has already started” does. And it makes no decisions: if a piece of data arrives looking odd, it converts it or fails, but it doesn't settle what to do with it.

## Between modules

### `app/`: the plug

It's what starts up. It has one route per screen, and each route does a single thing: it puts the screen together with its dependencies.

```ts
// app/pedido.ts
export const abrirRutaPedido = (raiz: HTMLElement, datos: { id: string }) =>
  DetallePedido(raiz, { pedidoId: datos.id, deps: dependenciasReparto });
```

It also starts, only once, whatever lives longer than a screen: the session and the flows. If a route has a business `if` or requests data, that code belongs to a feature.

### `composicion/`: the only one that knows everyone

It has three jobs. **It fulfills contracts**: the chat asks for `pedidoAbierto(pedidoId)` and the composition gives it `reparto`'s function. **It coordinates flows**: when the route becomes active, it starts tracking. **It distributes the session**: it passes the token to the network, loads on sign-in what the flows observe, and asks each feature to clear itself when the session ends.

This is where it's decided who talks to whom, never what is allowed:

```ts
// ✗ the composition decides a reparto rule
pedidoAbierto: async (id) => {
  const ruta = await obtenerRuta();
  return ruta.activa && ruta.pedidoEnCursoId === id && !ruta.pausada;
},

// ✓ the rule stays in reparto and the composition only connects
pedidoAbierto: async (id) => {
  await cargarRuta();
  return pedidoAbierto(id);
},
```

It's normal for this module to change often and to be boring to read. If it gets interesting, it has something that isn't its own.

### `platform/`: how it's done

It wraps what the device or the environment provides: GPS, network, camera, navigation. It knows *how* something is done, never *what for*. You can tell by the names:

```ts
// ✗ knows what the position is used for
export function enviarUbicacionDelPedido(pedidoId: string): Promise<void>;

// ✓ works for any application
export function observarPosicion(alCambiar: (posicion: Posicion) => void): () => void;
```

The test is to imagine the file in an application from another industry. If something in it would have to change, it has business logic inside.

It's often confused with `data/`, because both face outward. `platform/red` knows how to make a request and add the token to it; `data/rutas.ts` knows that today's route is requested at `/routes/today` and what each field means. Switching network libraries touches the first. Switching backends touches the second.

### `shared/`: what belongs to no one

It has two things: visual components with no business logic and a generic store. A `Boton` with `variante="peligro"` goes here. A `Boton` with `esCancelacion` doesn't: canceling an order belongs to a feature, even if the button is red.

It's the easiest layer to ruin, because it always looks like a good place for something that's used twice. Before moving a component up, it's worth asking whether the two uses will change for the same reason. If not, they're two components that happen to look alike today.

## Where each piece of state lives

| The data | Where it lives | Why |
|---|---|---|
| The text of an unsent message | `ui/` | It dies with the screen |
| The day's route | Store in `reparto`'s `model/` | Several screens use it and it has a single owner |
| Whether the chat can send | Nowhere in the chat | It belongs to `reparto`: the chat asks for it through a contract, it doesn't keep a copy |
| The token | `platform/red`, set by the composition | Every request needs it and no feature does |

If the application is rendered only on the server, the user data and the token don't live in those places, as the [rules](./reglas#state-errors-and-session) explain.

## Signs that something is in the wrong layer

| What you notice | What happened | Where it goes |
|---|---|---|
| To test a rule you have to mock the network or mount the screen | The rule is inside `ui/` or mixed into a use case | `model/reglas.ts` |
| The backend renames a field and a screen breaks | The data reached the screen untranslated | `data/` |
| The same condition appears in two screens | It's a rule without a place of its own | `model/reglas.ts` |
| A function in `platform/` receives a `pedidoId` | The capability learned business logic | The feature's `data/` |
| A component in `shared/ui` gains an option for every screen that uses it | It wasn't shared | Back into each feature |
| The composition computes something | There's a rule outside its feature | `model/` of the feature that owns it |
| Two features ask each other for things in both directions | They may be a single one | Merge them or move the concept into one |

## How many layers you need

The ones that have something inside. A feature that only shows text is `index.ts` and `ui/`. One that doesn't share state between screens has no store. Creating the three folders just in case adds files that only pass data from one hand to another.

The order matters more than the number: it's best to start with the rule and its test, because it forces you to say what the feature decides before thinking about how it looks.
