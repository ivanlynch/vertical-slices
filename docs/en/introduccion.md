---
fuente: aadf3982105cd08daf58cc16310dbcd59a1cb69b
---

# Introduction

This page explains the architecture from scratch, in four steps: the problem, the idea, how the project is organized, and how the parts connect. You don't need to know any framework.

## 1. The problem

Many projects are organized by file type: the screens in one folder, the services in another, and the state in another. To add a discount coupon to a store you have to touch all three, and nothing tells you what else uses those same files.

```mermaid
flowchart TB
  subgraph screens
    P1[carrito]
    P2[catalog]
  end
  subgraph services
    S1[carrito]
    S2[catalog]
  end
  subgraph state
    E1[carrito]
    E2[catalog]
  end
  P1 --> E1 --> S1
  P2 --> E2 --> S2
  P1 -.-> S2
  E2 -.-> E1
```

The dotted lines are shortcuts nobody forbids. Over time there are so many that a change in the catalog breaks the cart.

## 2. The idea

Organize first by **what the user does** and only then by file type. Each topic is a **feature**: a folder with its screens, its rules, its state, and its data.

| Application | Possible features |
|---|---|
| Store | `catalogo`, `carrito`, `pagos` |
| Medical appointments | `agenda`, `reservas`, `historia-clinica` |
| Team tasks | `tareas`, `comentarios`, `notificaciones` |

To know whether something is a separate feature, ask whether it changes for its own reasons. Billing rules change without the catalog changing: they are two features.

## 3. How the project is organized

```text
src/
  app/                      # starts the application and defines the routes
    rutas/
  composicion/              # connects the features to each other
    dependencias/
    flujos/
  features/
    carrito/
      index.ts              # the public API: the only thing imported from outside
      ui/                   # screens and components
        pantallas/
        componentes/
      aplicacion/           # the steps of each action and its ports
        casos-de-uso/
        puertos.ts
      dominio/              # the business rules
      infraestructura/      # talks to the server or the device
        api/
    catalogo/
  platform/                 # technical capabilities: network, storage, camera
  shared/                   # the visual and the generic, with no business vocabulary
```

No empty folders are created: each appears when it has its first file.

Inside each feature Clean Architecture applies: dependencies point toward `dominio/`, and that is why each folder can be tested on its own. `infraestructura/` belongs to a single feature; `platform/` is used by all of them.

| Part | Answers the question | Example |
|---|---|---|
| `app/` | What opens and at which address? | The `/carrito` address shows the cart |
| `composicion/` | Who gives each feature what it asks for? | The cart asks for the stock and the catalog provides it |
| `features/` | What can the user do? | Add a product to the cart |
| `platform/` | How is the device or the network used? | Save a text on the device |
| `shared/` | What works the same on any screen? | A button |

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

The arrows show who imports whom, and they always go downward. Between two features there are none.

## 4. How two features collaborate

The cart cannot sell more units than there are, and that data belongs to the catalog. The cart does not import it: it declares what it needs in a **port**, an interface, and the composition provides it.

```mermaid
flowchart LR
  carrito -- "declares: stockDe(id)" --> contrato([port])
  comp[composicion] -- fulfills --> contrato
  comp -- "uses the public API" --> catalogo
```

If the catalog changes inside, the cart doesn't notice. Only the composition needs a review.

## When it pays off

When the application has several topics that change separately, or more than one person or agent works on it. In an application of one or two screens that will not grow, the ports and the composition cost more than they give.

Continue with [the layers](./capas), which explains each part with its code. The skill for assistants and the boundary check are in [Get started](./empezar).
