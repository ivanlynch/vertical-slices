---
fuente: 447d842eefb1fa1e9efaab03c76b62791af558f0
---

# Rules of the vertical slices architecture

## Concepts

**Feature.** A module that owns something the user does, with its own reason to change. It gathers the screens, use cases, rules, and data access for that topic, in the `ui/`, `aplicacion/`, `dominio/`, and `infraestructura/` layers. If it is deleted, the only thing that breaks is whatever imported its `index.ts`, and that is always in the composition or in the routes.

**Domain.** The business types and the rules, as pure functions. It imports nothing from outside `dominio/`.

**Application.** The use cases, the state, and the ports. A use case coordinates: it asks for what is missing, lets the domain decide, and saves. It receives the infrastructure as a parameter, so it can be tested with a fake one.

**Infrastructure.** It fulfills the ports of its feature: it talks to the backend or to `platform/` and translates names, formats, and errors. Unlike `platform/`, it belongs to a single feature.

**Platform.** A technical capability of the device or environment: reading the GPS, scanning a code, opening a maps app, making a request. It knows the *how*, never the *what for*. It changes when a library or an operating system permission changes.

**Shared/ui.** Visual components with the same meaning on any screen: button, input, themed text. It doesn't fetch, doesn't navigate, and has no business copy.

**Shared/estado.** A minimal store with `leer`, `escribir`, and `suscribir`. It exists when some feature shares state between screens; each feature creates its own store with it.

**Composition.** The only place that knows all the features. It connects what one feature needs with what another offers or with `platform/`, and handles navigation between features.

**Contract (port).** An interface that a feature declares in `aplicacion/`, in its own terms, for what it needs from outside. The consumer defines it, not the provider. The one for its data is fulfilled by `infraestructura/`; the one that depends on another feature or on the device is fulfilled by the composition.

**Flow.** Coordination between two or more features that doesn't belong to any of them. It lives in `composicion/flujos/` and reads from top to bottom.

## Where each thing goes

| What | Where | Where not |
|---|---|---|
| Screen | `features/<dueña>/ui/`; the route only imports it and passes it dependencies | `app/` with logic, `shared/` |
| Business rule | `features/<dueña>/dominio/`, pure | UI components; copied into another feature |
| Form validation | The feature's `ui/` | `aplicacion/`, unless it must also hold outside the form |
| Final validation | The use case in `aplicacion/` always applies it; the UI can anticipate it | Only in the UI |
| Reusable component | In the feature if it has business logic; in `shared/ui` if it can be described without business vocabulary and two features use it | `shared/ui` with props like `esCancelacion` or `estadoPedido` |
| Device integration | `platform/<capacidad>/` | OS calls from screens |
| A feature's own service | `features/<x>/infraestructura/` | Loose calls in screens |
| Type for a business concept | In the owning feature; between features, primitive ids travel | `shared/` |

## Allowed dependencies

| From | Can import | Cannot import |
|---|---|---|
| `app/` (routes) | `composicion/`; the `index.ts` of features, `platform/*`, and `shared/*` | Internals of any module |
| `composicion/` | The `index.ts` of features, `platform/*`, and `shared/*` | `app/`, internals of any module |
| `features/x` | Its own files, only in `index.ts`, `ui/`, `aplicacion/`, `dominio/`, and `infraestructura/`; the `index.ts` of `platform/*` and `shared/*`; the packages in `PERMITIDOS` and, only from `ui/`, those in `FRAMEWORK_UI` | Anything from another feature, including types; `app/`; `composicion/`; other external packages |
| `platform/x` | Its own files and the packages it wraps | Features, `shared/`, `app/`, `composicion/` |
| `shared/x` | Other `shared/` modules; the packages in `PERMITIDOS` and, only from `shared/ui`, those in `FRAMEWORK_UI` | Everything else |
| `ui/` of a feature | `aplicacion/`, `dominio/`, `shared/*` | `infraestructura/`, `platform/*` |
| `aplicacion/` | `dominio/`, `shared/*`, its ports | `ui/`, `infraestructura/`, `platform/*`, `shared/ui`, the UI framework |
| `dominio/` | Files in its own `dominio/` | Everything else, including packages |
| `infraestructura/` | `dominio/`, `platform/*`; from `aplicacion/`, only types | `ui/`, `shared/ui`, the UI framework |
| A feature's `index.ts` | The four layers | Other features |

The package that navigates goes in `platform/`; features navigate through a contract. `composicion/` doesn't import `app/` either, because the routes import it.

Dependencies point toward `dominio/`. `aplicacion/` does not import `infraestructura/`: it declares a port and receives it as a parameter. The one that joins them is the feature's `index.ts`, so the infrastructure does not leave the feature and the composition does not know it. It costs one interface and one line of wiring per feature, and in exchange each layer is tested on its own: `dominio/` without faking anything, `aplicacion/` with a fake infrastructure, `infraestructura/` against a simulated server, and `ui/` with fake use cases.

So that those tests run without resolving the alias, `aplicacion/` and `dominio/` import values only through relative paths within their feature. From `shared/` they use types with `import type`, and whatever they need at run time, such as the store, is passed in by `index.ts`.

The graph is acyclic by construction: no arrow goes up and none goes sideways, except between `shared/` modules, where cycles are watched for in review. A change in a feature can only break that feature and the composition line that connects it.

## Public API

A feature's `index.ts` exports only four kinds of things: entry screens or components for the routes; commands or read-only queries that another module needs (for example, `observarContextoJornada`); the contracts that the composition must fulfill; and the types of those signatures.

If a screen is only downloaded when its route is opened, `index.ts` doesn't re-export it: it exports a function that loads it, and the route calls that function.

```ts
export const cargarListaTurnos = () => import('./ui/pantallas/ListaTurnos').then((m) => m.ListaTurnos);
```

The reason is that the composition imports the same `index.ts` and, with the screen re-exported, its code or styles can end up in the initial download.

Stores, repositories, DTOs, mappers, internal components, and use cases that nobody outside needs are always private. If another module needs something private, the discussion is whether it goes into the API, not how to get around the door.

## State, errors, and session

**State.** Each piece of data has a single owning feature and only that feature writes it. In a use case with `await`, the store is read after waiting: if it's read before, writing overwrites any change that happened in between. If the data depends on an id, the store keeps one entry per id, for example `crearStore<Record<string, Mesa>>({})`, and each load looks at and writes only the entry for its id, because the response for a previous id can arrive last. Every time the screen is shown, the load requests the data again even if it's already loaded, and meanwhile the previous data is shown. For each piece of data there is only one load in flight. If someone asks to load it while it's being waited for, no other request goes out: when the one in flight returns or fails, the data is requested just once more, because that request may have gone out before a change, and everyone waits for that last response. If during the wait the backend accepted an action on that data and the session is the same, the response is discarded and requested again. A server notice is a change the server sends without anyone asking for it. It's applied by id to the already loaded data and, whether the data is loaded or not, each load in flight stores it separately; when the response arrives, the load applies on top of it the notices that arrived since that request went out and writes the result, without requesting again. A notice doesn't add to the counter of saved actions explained below. `platform/` opens the channel, `infraestructura/` translates the message, `aplicacion/` applies it, and the composition starts listening to it when there's a session, before loading the data, and stops doing so when the session ends. `platform/` also gives notice every time the channel is left open, the first time and on each reconnection, and with that notice the composition loads the data again with the feature's public command, because notices sent while the channel was closed are lost. If the data may not exist, “not loaded” and “loaded, but there is none” are two different values in the store and in what is observed, for example `null` while it hasn't been loaded and `{ ruta: null }` when it was loaded and there is none: the load also saves the second one, and with it the screen shows that there is nothing instead of the loading state. If the use case saves to the backend, the rule is validated before saving and the backend rejects duplicates, because two simultaneous calls both pass validation. If saving fails, the use case requests the data again, because the backend may have saved the action even if the response is lost: if the reloaded data is already as requested, the action finishes without an error; if it isn't or the reload also fails, it throws the original error. If the action creates an item, the screen generates its id, which travels in the request, keeps it when retrying, and uses a new one only when the action finishes successfully or the user changes what they are going to save, because with the same id that change would be lost without any notice. If the backend already has that id, it responds with success without creating another one, and the use case looks for that id in the reloaded data, not for an item with the same content. If the backend doesn't accept an id from the application, warn whoever requested the task that a retry can duplicate the item. Once the backend has accepted, the action is no longer rejected: a change that doesn't throw is applied to the re-read store, without validating again, and it preserves whatever changed while saving. That change gives the same result if the store already includes it, because a reload may have brought it in earlier: an item is added or replaced by its id, and a total is written with the value the backend returns, without adding to or subtracting from the one in the store. If the data hasn't been loaded yet, partial data isn't written. Whether it's loaded or not, the action adds one to a counter of saved actions, one per id if the data depends on an id, and the load compares it when it returns to know whether its response is stale. The exception is a notice about the same item that arrived while saving: the action doesn't write its change, because it isn't known which of the two is newer, but it still adds to the counter of saved actions and requests the data again. It detects this with a counter of notices per id, which it reads before saving and compares when it returns. If the session changed while saving, nothing is written and no error is shown.

**Errors.** Rules and use cases throw `Error` with a message for the user, and `ui/` displays it. `infraestructura/` translates technical errors before they reach `aplicacion/`. If the application has more than one language, `aplicacion/` and `infraestructura/` throw the `Error` with a key, such as `sinLugares`, instead of the text. `ui/` stores the key and translates it when rendering, with the project's internationalization mechanism, so that the message changes if the user changes language. `mostrarError`, in `app/`, does the same with the errors from flows and from the session.

**Session.** The composition passes the token to `platform/red`. `platform/red` gives notice when the server rejects a request that carried the current token, and the composition connects that notice to the session feature's command that closes it. A request without a token, such as a sign-in with the wrong password, doesn't count, and neither does one with an earlier token. No other feature imports the session one in order to request data. Each feature with user data exports a command that empties its store and forgets the load in flight, so that the next session makes its own, and the composition calls all those commands when the session ends. A load requested in a previous session is discarded: neither is its response saved nor its error shown. The stores and the `platform/red` token belong to a single user; that's why, if the application is also rendered on a server, the session isn't connected there and no user data is loaded. The server renders the loading state and the data is requested on the device, when the screen is shown. `app/` observes whether there is a session while the application is open, not only at startup. When the session ends, it closes the screens with user data and shows the sign-in one; when it starts, it shows the user's ones. A token change with the session open doesn't change the screen.

## `shared/` without an owner

`shared/` doesn't pile up ownerless code if these conditions are met: there are no generic folders; something moves up only when two features use it with the same meaning and it can be described without business vocabulary; and it goes back to its feature when it starts to grow branches by screen type or entity type.

## When to split a feature

A feature is split when its `aplicacion/` has subdomains that change separately and have different owners. The sign is that two people or teams touch the same module for reasons that never coincide. Before that, split `aplicacion/` by subdomain (`model/pedidos/`, `model/entrega/`) instead of by layer.

## Other languages

In a project that isn't in JavaScript or TypeScript, the same rules apply. Each module's public API is what it declares public using the language's mechanism, instead of an `index.ts`. If importing a file from a module first runs the file that represents its folder, that file is left empty and the public API goes in another one, for example `api`, which is the only thing imported from outside; otherwise, the rules test also loads the screen and its framework.

If the language makes entire folders public and the API can't re-export a type from another folder, the contracts and the types of the public signatures go in `aplicacion/contrato/`, or in `ui/contrato/` if they use the UI framework. The module makes only those folders and the API folder public, so that the use cases and the rules stay private.

How boundaries are enforced depends on the language. If it lets you use code from another folder without importing it and has compilation modules, `composicion/` and each feature, `platform/<x>`, and `shared/<x>` are their own compilation modules, and each declares only the dependencies allowed by the "Allowed dependencies" table. In all other cases, boundaries are enforced by a custom check with that same table. If the language lets you use code without importing it, the custom check looks, in addition to the imports, for the names that the other modules and the other layers define. Compilation modules only enforce what is declared as a dependency. They don't separate `ui/`, `aplicacion/`, and `infraestructura/` within a feature, nor, if the language lets you import them without declaring them, do they control system libraries, such as the location or UI ones: both are reviewed by hand or with a custom check, using that same table.

If creating a value requires its type's constructor, `infraestructura/` can import the data types from `aplicacion/` and construct them, but it can't use its rules or its use cases. From `aplicacion/`, the custom check accepts in `infraestructura/` only the import of those types.

If the language imports whole folders and does not allow cycles between them, each layer is a folder: `dominio/` imports nothing from the feature, `aplicacion/` imports `dominio/`, and `infraestructura/` imports both.

`check-boundaries.mjs` is not installed. To confirm that the enforcement works, add a forbidden use, without importing it if the language allows that, verify that it fails, and remove it. If system libraries are imported without declaring them, repeat the test with one, for example the location one in a feature's `ui/`: if it doesn't fail, review them by hand. Where the steps say `package.json` and `npm run`, the project's dependency file and its build and test commands apply. The `shared/estado` store, if needed, is written in the project's language. A listener must be able to stop observing during a notification: the others still receive that notification, and the one that left doesn't receive any more.

If the language uses more than one thread, use cases and everything that reads or writes a store run on the UI thread. Only the blocking wait (network, disk) goes on another thread, in `infraestructura/` or `platform/`, and its result returns to the UI thread. If the language doesn't return it on its own, a function in `platform/` does, for example `correrEnSegundoPlano(tarea)`, which can use the UI framework's: `infraestructura/` passes it the wait and receives the result already on that thread. If a store is written from another thread, two simultaneous writes can lose a change, and the store, which notifies on the thread that writes, causes the screen to be drawn off its own thread.
