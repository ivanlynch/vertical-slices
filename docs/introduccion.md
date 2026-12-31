# Introducción

Esta página explica la arquitectura desde cero, en cuatro pasos: el problema, la idea, cómo se ordena el proyecto y cómo se conectan las partes. No hace falta conocer ningún framework.

## 1. El problema

Muchos proyectos se ordenan por tipo de archivo: las pantallas en una carpeta, los servicios en otra y el estado en otra. Para agregar un cupón de descuento a una tienda hay que tocar las tres, y nada indica qué otra cosa usa esos mismos archivos.

```mermaid
flowchart TB
  subgraph pantallas
    P1[carrito]
    P2[catálogo]
  end
  subgraph servicios
    S1[carrito]
    S2[catálogo]
  end
  subgraph estado
    E1[carrito]
    E2[catálogo]
  end
  P1 --> E1 --> S1
  P2 --> E2 --> S2
  P1 -.-> S2
  E2 -.-> E1
```

Las líneas punteadas son atajos que nadie prohíbe. Con el tiempo hay tantos que un cambio en el catálogo rompe el carrito.

## 2. La idea

Ordenar primero por **lo que el usuario hace** y recién después por tipo de archivo. Cada tema es una **feature**: una carpeta con sus pantallas, sus reglas, su estado y sus datos.

| Aplicación | Features posibles |
|---|---|
| Tienda | `catalogo`, `carrito`, `pagos` |
| Turnos médicos | `agenda`, `reservas`, `historia-clinica` |
| Tareas en equipo | `tareas`, `comentarios`, `notificaciones` |

Para saber si algo es una feature aparte, preguntá si cambia por sus propios motivos. Las reglas de cobro cambian sin que cambie el catálogo: son dos features.

## 3. Cómo se ordena el proyecto

```text
src/
  app/                      # arranca la aplicación y define las rutas
    rutas/
  composicion/              # conecta las features entre sí
    dependencias/
    flujos/
  features/
    carrito/
      index.ts              # la API pública: lo único que se importa desde afuera
      ui/                   # pantallas y componentes
        pantallas/
        componentes/
      aplicacion/           # los pasos de cada acción y sus puertos
        casos-de-uso/
        puertos.ts
      dominio/              # las reglas del negocio
      infraestructura/      # habla con el servidor o el dispositivo
        api/
    catalogo/
  platform/                 # capacidades técnicas: red, almacenamiento, cámara
  shared/                   # lo visual y lo genérico, sin palabras del negocio
```

No se crean carpetas vacías: cada una aparece cuando tiene su primer archivo.

Dentro de cada feature se aplica Clean Architecture: las dependencias van hacia `dominio/`, y por eso cada carpeta se puede probar sola. `infraestructura/` es de una sola feature; `platform/` la usan todas.

| Parte | Responde a la pregunta | Ejemplo |
|---|---|---|
| `app/` | ¿Qué se abre y en qué dirección? | La dirección `/carrito` muestra el carrito |
| `composicion/` | ¿Quién le da a cada feature lo que pide? | El carrito pide el stock y se lo da el catálogo |
| `features/` | ¿Qué puede hacer el usuario? | Agregar un producto al carrito |
| `platform/` | ¿Cómo se usa el dispositivo o la red? | Guardar un texto en el dispositivo |
| `shared/` | ¿Qué sirve igual en cualquier pantalla? | Un botón |

```mermaid
flowchart TB
  app[app] --> comp[composicion]
  app --> feats
  comp --> feats
  subgraph feats[features]
    carrito
    catalogo
  end
  comp --> base
  feats --> base[platform y shared]
```

Las flechas muestran quién importa a quién, y siempre van hacia abajo. Entre dos features no hay ninguna.

## 4. Cómo colaboran dos features

El carrito no puede vender más unidades de las que hay, y ese dato es del catálogo. El carrito no lo importa: declara lo que necesita en un **puerto**, una interfaz, y la composición se lo da.

```mermaid
flowchart LR
  carrito -- "declara: stockDe(id)" --> contrato([puerto])
  comp[composicion] -- cumple --> contrato
  comp -- "usa la API pública" --> catalogo
```

Si el catálogo cambia por dentro, el carrito no se entera. Solo se revisa la composición.

## Cuándo conviene

Cuando la aplicación tiene varios temas que cambian por separado, o trabaja en ella más de una persona o más de un agente. En una aplicación de una o dos pantallas que no va a crecer, los puertos y la composición cuestan más de lo que dan.

Seguí con [las capas](./capas), que explica cada parte con su código. La skill para asistentes y el chequeo de fronteras están en [Empezar](./empezar).
