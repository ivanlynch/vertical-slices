# Las capas

Cada parte tiene una responsabilidad y cosas que no hace. Los ejemplos siguen una sola acción, agregar un producto al carrito, de adentro hacia afuera.

## Las cuatro carpetas de una feature

Cada flecha se lee «usa».

<div class="capas angosta">
  <div class="caja"><b>ui/</b>Las pantallas.</div>
  <div class="flecha">↓ usa</div>
  <div class="caja"><b>aplicacion/</b>Los pasos de cada acción.</div>
  <div class="flecha">↓ usa</div>
  <div class="caja feature"><b>dominio/</b>Las reglas del negocio.</div>
  <div class="flecha">↑ usa</div>
  <div class="caja"><b>infraestructura/</b>La conexión con el servidor o el dispositivo.</div>
</div>

| Carpeta | Responsabilidad | Se prueba |
|---|---|---|
| `dominio/` | Decidir qué está permitido | Sin simular nada |
| `aplicacion/` | Ordenar los pasos de cada acción | Con una infraestructura falsa |
| `infraestructura/` | Hablar con el servidor o el dispositivo | Contra un servidor simulado |
| `ui/` | Mostrar y escuchar a la persona | Con casos de uso falsos |

Un **caso de uso** es la función que ordena los pasos de una acción, como «agregar al carrito». No usa `infraestructura/`: declara lo que necesita en una interfaz, el **puerto**, y la recibe como parámetro. Así, `infraestructura/` es la única que además usa `aplicacion/`, solo para saber qué tiene que cumplir.

## Dentro de una feature

### `dominio/`: las decisiones

Tipos y funciones puras: reciben datos y devuelven un resultado o explican por qué no se puede. No importan nada de afuera.

```ts
// features/carrito/dominio/agregar.ts
export type Item = { productoId: string; cantidad: number };

export function agregar(items: Item[], productoId: string, stock: number): Item[] {
  const actual = items.find((i) => i.productoId === productoId);
  const cantidad = (actual?.cantidad ?? 0) + 1;
  if (cantidad > stock) throw new Error('No quedan más unidades');
  return [...items.filter((i) => i !== actual), { productoId, cantidad }];
}
```

La misma capa en una aplicación de turnos médicos:

```ts
// features/reservas/dominio/cancelar.ts
export function puedeCancelar(horasHastaElTurno: number): void {
  if (horasHastaElTurno < 24) throw new Error('Se cancela con un día de anticipación');
}
```

No va acá: llamar al servidor, mostrar un mensaje ni saber qué pantalla está abierta.

### `aplicacion/`: los pasos de cada acción

Primero los puertos: lo que la feature necesita y no puede resolver sola, con sus propias palabras.

```ts
// features/carrito/aplicacion/puertos.ts
import type { Item } from '../dominio/agregar';

/** Lo cumple infraestructura/, de esta misma feature. */
export interface RepositorioCarrito {
  guardar(items: Item[]): Promise<void>;
}

/** Lo cumple la composición. */
export interface DependenciasCarrito {
  stockDe(productoId: string): Promise<number>;
}
```

Después el caso de uso: pide lo que falta, deja decidir al dominio y guarda. No decide nada por su cuenta.

```ts
// features/carrito/aplicacion/casos-de-uso/agregarProducto.ts
import type { Store } from '@/shared/estado';
import { agregar, type Item } from '../../dominio/agregar.ts';
import type { DependenciasCarrito, RepositorioCarrito } from '../puertos';

export function crearAgregarProducto(repositorio: RepositorioCarrito, items: Store<Item[]>) {
  return async (productoId: string, deps: DependenciasCarrito) => {
    const stock = await deps.stockDe(productoId);
    const nuevos = agregar(items.leer(), productoId, stock); // se lee después de esperar
    await repositorio.guardar(nuevos);
    items.escribir(nuevos);
  };
}
```

Como recibe el repositorio, se prueba sin red:

```ts
// features/carrito/aplicacion/casos-de-uso/agregarProducto.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearStore } from '../../../../shared/estado/index.ts';
import { crearAgregarProducto } from './agregarProducto.ts';

test('no guarda si no hay stock', async () => {
  let guardados = 0;
  const agregar = crearAgregarProducto({ guardar: async () => { guardados++; } }, crearStore([]));
  await assert.rejects(agregar('p1', { stockDe: async () => 0 }), /No quedan/);
  assert.equal(guardados, 0);
});
```

Es la versión corta: qué hacer si guardar falla o hay dos toques seguidos está en las [reglas](./reglas).

No va acá: el `fetch`, los nombres que usa el backend ni nada de la pantalla.

### `infraestructura/`: la conversación con afuera

Cumple los puertos de su feature. Habla con el servidor o el dispositivo y traduce nombres, formatos y errores.

```ts
// features/carrito/infraestructura/api/repositorioCarrito.ts
import { pedir } from '@/platform/red';
import type { RepositorioCarrito } from '../../aplicacion/puertos';

export const repositorioCarrito: RepositorioCarrito = {
  async guardar(items) {
    const cuerpo = items.map((i) => ({ product_id: i.productoId, qty: i.cantidad }));
    await pedir('POST', '/cart', cuerpo).catch(() => {
      throw new Error('No se pudo guardar el carrito');
    });
  },
};
```

No va acá: decidir qué está permitido.

No es lo mismo que `platform/`: `infraestructura/` es de una sola feature y sabe qué se guarda; `platform/` la usan todas y solo sabe cómo se envía.

### `ui/`: lo que se ve y se toca

Muestra lo que pasa y avisa lo que la persona hizo. Es la única capa que conoce el framework de interfaz; acá se usa el navegador sin ninguno.

```ts
// features/carrito/ui/componentes/BotonAgregar.ts
export function BotonAgregar(raiz: HTMLElement, alAgregar: () => Promise<void>) {
  const boton = document.createElement('button');
  const aviso = document.createElement('p');
  aviso.role = 'alert';
  boton.textContent = 'Agregar al carrito';
  boton.onclick = () => {
    boton.disabled = true; // evita guardar dos veces
    aviso.textContent = '';
    alAgregar()
      .catch((e: Error) => { aviso.textContent = e.message; })
      .finally(() => { boton.disabled = false; });
  };
  raiz.append(boton, aviso);
}
```

No va acá: la regla del stock, el pedido al servidor ni la navegación.

### `index.ts`: la API pública

La puerta de la feature y el único lugar que junta sus capas. Lo que no figura acá es privado: nadie de afuera ve el repositorio ni el estado.

```ts
// features/carrito/index.ts
import { crearStore } from '@/shared/estado';
import { crearAgregarProducto } from './aplicacion/casos-de-uso/agregarProducto';
import type { DependenciasCarrito } from './aplicacion/puertos';
import type { Item } from './dominio/agregar';
import { repositorioCarrito } from './infraestructura/api/repositorioCarrito';
import { BotonAgregar } from './ui/componentes/BotonAgregar';

const items = crearStore<Item[]>([]);
const agregarProducto = crearAgregarProducto(repositorioCarrito, items);

export const mostrarBotonAgregar = (raiz: HTMLElement, productoId: string, deps: DependenciasCarrito) =>
  BotonAgregar(raiz, () => agregarProducto(productoId, deps));
export const vaciarCarrito = () => items.escribir([]);
export type { DependenciasCarrito } from './aplicacion/puertos';
```

## Alrededor de las features

### `composicion/`: quién habla con quién

El único lugar que conoce a todas las features. Cumple cada contrato con lo que otra feature hace público o con `platform/`.

```ts
// composicion/dependencias/index.ts
import type { DependenciasCarrito } from '@/features/carrito';
import { consultarStock } from '@/features/catalogo';

export const dependenciasCarrito: DependenciasCarrito = { stockDe: consultarStock };
```

```ts
// composicion/index.ts — lo que importa app/
export { dependenciasCarrito } from './dependencias';
```

Cuando un cambio en una feature tiene que provocar algo en otra sin una pantalla de por medio, se escribe un **flujo**:

```ts
// composicion/flujos/vaciarAlPagar.ts
import { vaciarCarrito } from '@/features/carrito';
import { observarPagoAprobado } from '@/features/pagos';

export const vaciarAlPagar = () => observarPagoAprobado(vaciarCarrito);
```

No va acá: reglas de negocio. Si aparece un `if` sobre el stock o el precio, pertenece a una feature.

### `app/`: la entrada

Arranca la aplicación, inicia los flujos y define qué se muestra en cada dirección.

```ts
// app/rutas/producto.ts
import { dependenciasCarrito } from '@/composicion';
import { mostrarBotonAgregar } from '@/features/carrito';

export const rutaProducto = (raiz: HTMLElement, id: string) => mostrarBotonAgregar(raiz, id, dependenciasCarrito);
```

### `platform/`: lo técnico

Envuelve la red, el almacenamiento, la cámara o la navegación. Sabe cómo se hace, nunca para qué.

```ts
// platform/almacenamiento/index.ts
export const guardarTexto = (clave: string, valor: string) => localStorage.setItem(clave, valor);
export const leerTexto = (clave: string) => localStorage.getItem(clave);
```

### `shared/`: lo genérico

Componentes visuales y utilidades con el mismo significado en toda la aplicación. Un `Boton` va acá; un `BotonAgregarAlCarrito` es de su feature.

## Todo junto

Lo que pasa cuando alguien toca «Agregar al carrito»:

1. **`ui/`** desactiva el botón y llama al caso de uso.
2. **`aplicacion/`** pide el stock por un puerto. **`composicion/`** lo había conectado con el catálogo, que responde «3».
3. **`dominio/`** decide: si todavía entra otra unidad, devuelve el carrito nuevo. Si no, explica por qué.
4. **`aplicacion/`** pide guardarlo por otro puerto, que cumple **`infraestructura/`**.
5. Con el guardado confirmado, **`aplicacion/`** actualiza lo que recuerda y **`ui/`** vuelve a activar el botón.

## Las mismas capas en otras aplicaciones

| Parte | Turnos médicos | Tareas en equipo |
|---|---|---|
| Feature | `reservas` | `tareas` |
| Regla | No se cancela con menos de un día de anticipación | No se cierra una tarea con subtareas abiertas |
| Caso de uso | Reservar un turno | Asignar una tarea |
| Puerto | `horarioLibre(medicoId, hora)`, lo cumple `agenda` | `esMiembro(usuarioId)`, lo cumple `equipo` |
| Estado | Los turnos del paciente | Las tareas del tablero |
| `infraestructura/` | Traduce el turno que devuelve el servidor | Guarda una copia para usar sin conexión |
| `platform/` | Notificaciones | Almacenamiento |
| Flujo | Al reservar, programar el recordatorio | Al asignar, avisar a la persona |

## Dónde pongo esto

| Si es | Va en |
|---|---|
| Una decisión del negocio | `features/<x>/dominio/` |
| El orden de los pasos de una acción | `features/<x>/aplicacion/casos-de-uso/` |
| Algo que necesito de afuera | `features/<x>/aplicacion/puertos.ts` |
| Un dato compartido entre pantallas | `features/<x>/aplicacion/` |
| Hablar con el servidor | `features/<x>/infraestructura/` |
| Una pantalla o un componente propio | `features/<x>/ui/` |
| Conectar dos features | `composicion/` |
| Usar una capacidad del dispositivo | `platform/` |
| Algo visual sin palabras del negocio, usado por dos features | `shared/ui/` |

Los límites exactos están en las [reglas](./reglas) y un caso completo, en los [ejemplos](./ejemplos).
