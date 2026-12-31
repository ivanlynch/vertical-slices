# Las capas

Cada parte tiene una responsabilidad y cosas que no hace. Los ejemplos siguen una sola acción, agregar un producto al carrito, de adentro hacia afuera.

## El recorrido de una acción

```mermaid
sequenceDiagram
  participant U as ui
  participant M as model
  participant C as composicion
  participant D as data
  U->>M: agregarProducto(id)
  M->>C: stockDe(id), por el contrato
  C-->>M: 3 unidades
  M->>M: la regla decide
  M->>D: guardarCarrito(items)
  D-->>M: guardado
  M-->>U: el carrito cambió
```

## Dentro de una feature

```mermaid
flowchart LR
  ui --> model --> data --> platform
```

### `model/reglas/`: las decisiones

Funciones que reciben datos y devuelven un resultado o explican por qué no se puede. No esperan a la red ni leen el reloj, así que se prueban sin simular nada.

```ts
// features/carrito/model/reglas/agregar.ts
export type Item = { productoId: string; cantidad: number };

export function agregar(items: Item[], productoId: string, stock: number): Item[] {
  const actual = items.find((i) => i.productoId === productoId);
  const cantidad = (actual?.cantidad ?? 0) + 1;
  if (cantidad > stock) throw new Error('No quedan más unidades');
  return [...items.filter((i) => i !== actual), { productoId, cantidad }];
}
```

No va acá: llamar al servidor, mostrar un mensaje ni saber qué pantalla está abierta.

La misma capa en una aplicación de turnos médicos:

```ts
// features/reservas/model/reglas/cancelar.ts
export function puedeCancelar(horasHastaElTurno: number): void {
  if (horasHastaElTurno < 24) throw new Error('Se cancela con un día de anticipación');
}
```

### `model/contratos/`: lo que la feature necesita

Lo que no puede resolver sola, escrito con sus propias palabras.

```ts
// features/carrito/model/contratos/dependencias.ts
export interface DependenciasCarrito {
  stockDe(productoId: string): Promise<number>;
}
```

No va acá: nombres ni tipos de la feature que después lo cumple.

### `model/estado/`: lo que la aplicación recuerda

El dato que comparten varias pantallas. Es privado: afuera solo salen funciones para leerlo u observarlo.

```ts
// features/carrito/model/estado/items.ts
import { crearStore } from '@/shared/estado';
import type { Item } from '../reglas/agregar';

export const items = crearStore<Item[]>([]);
```

No va acá: lo que muere con la pantalla, como un texto a medio escribir.

### `model/casos-de-uso/`: los pasos de una acción

Pide lo que falta, deja decidir a la regla, guarda y avisa. No decide nada por su cuenta.

```ts
// features/carrito/model/casos-de-uso/agregarProducto.ts
import { guardarCarrito } from '../../data/api/carrito';
import type { DependenciasCarrito } from '../contratos/dependencias';
import { items } from '../estado/items';
import { agregar } from '../reglas/agregar';

export async function agregarProducto(productoId: string, deps: DependenciasCarrito) {
  const stock = await deps.stockDe(productoId);
  const nuevos = agregar(items.leer(), productoId, stock); // se lee después de esperar
  await guardarCarrito(nuevos);
  items.escribir(nuevos);
}
```

Es la versión corta: qué hacer si guardar falla o hay dos toques seguidos está en las [reglas](./reglas).

### `data/`: la conversación con afuera

Habla con el servidor o con el dispositivo y traduce: nombres, formatos y errores. El resto de la feature no sabe cómo responde el backend.

```ts
// features/carrito/data/api/carrito.ts
import { pedir } from '@/platform/red';
import type { Item } from '../../model/reglas/agregar';

export async function guardarCarrito(items: Item[]): Promise<void> {
  const cuerpo = items.map((i) => ({ product_id: i.productoId, qty: i.cantidad }));
  await pedir('POST', '/cart', cuerpo).catch(() => {
    throw new Error('No se pudo guardar el carrito');
  });
}
```

No va acá: decidir qué está permitido.

### `ui/`: lo que se ve y se toca

Muestra lo que `model/` le cuenta y le avisa lo que la persona hizo. Es la única capa que conoce el framework de interfaz; acá se usa el navegador sin ninguno.

```ts
// features/carrito/ui/componentes/BotonAgregar.ts
import { agregarProducto } from '../../model/casos-de-uso/agregarProducto';
import type { DependenciasCarrito } from '../../model/contratos/dependencias';

export function BotonAgregar(raiz: HTMLElement, productoId: string, deps: DependenciasCarrito) {
  const boton = document.createElement('button');
  const aviso = document.createElement('p');
  aviso.role = 'alert';
  boton.textContent = 'Agregar al carrito';
  boton.onclick = () => {
    boton.disabled = true; // evita guardar dos veces
    aviso.textContent = '';
    agregarProducto(productoId, deps)
      .catch((e: Error) => { aviso.textContent = e.message; })
      .finally(() => { boton.disabled = false; });
  };
  raiz.append(boton, aviso);
}
```

No va acá: la regla del stock, el pedido al servidor ni la navegación.

### `index.ts`: la API pública

La puerta de la feature. Lo que no figura acá es privado.

```ts
// features/carrito/index.ts
export { BotonAgregar } from './ui/componentes/BotonAgregar';
export type { DependenciasCarrito } from './model/contratos/dependencias';
```

## Alrededor de las features

### `composicion/`: quién habla con quién

El único lugar que conoce a todas las features. Cumple cada contrato con lo que otra feature hace público o con `platform/`.

```ts
// composicion/dependencias/carrito.ts
import type { DependenciasCarrito } from '@/features/carrito';
import { consultarStock } from '@/features/catalogo';

export const dependenciasCarrito: DependenciasCarrito = { stockDe: consultarStock };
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
import { BotonAgregar } from '@/features/carrito';

export const rutaProducto = (raiz: HTMLElement, id: string) => BotonAgregar(raiz, id, dependenciasCarrito);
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

## Las mismas capas en otras aplicaciones

| Parte | Turnos médicos | Tareas en equipo |
|---|---|---|
| Feature | `reservas` | `tareas` |
| Regla | No se cancela con menos de un día de anticipación | No se cierra una tarea con subtareas abiertas |
| Caso de uso | Reservar un turno | Asignar una tarea |
| Contrato | `horarioLibre(medicoId, hora)`, lo cumple `agenda` | `esMiembro(usuarioId)`, lo cumple `equipo` |
| Estado | Los turnos del paciente | Las tareas del tablero |
| `data/` | Traduce el turno que devuelve el servidor | Guarda una copia para usar sin conexión |
| `platform/` | Notificaciones | Almacenamiento |
| Flujo | Al reservar, programar el recordatorio | Al asignar, avisar a la persona |

## Dónde pongo esto

| Si es | Va en |
|---|---|
| Una decisión del negocio | `features/<x>/model/reglas/` |
| El orden de los pasos de una acción | `features/<x>/model/casos-de-uso/` |
| Algo que necesito de afuera | `features/<x>/model/contratos/` |
| Un dato compartido entre pantallas | `features/<x>/model/estado/` |
| Hablar con el servidor | `features/<x>/data/api/` |
| Una pantalla o un componente propio | `features/<x>/ui/` |
| Conectar dos features | `composicion/` |
| Usar una capacidad del dispositivo | `platform/` |
| Algo visual sin palabras del negocio, usado por dos features | `shared/ui/` |

Los límites exactos están en las [reglas](./reglas) y un caso completo, en los [ejemplos](./ejemplos).
