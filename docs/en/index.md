---
fuente: 9667d756288963db49d4d20b852fd6d54ccc6401
layout: home
hero:
  name: Vertical slices
  text: An architecture organized around what the user does
  tagline: Each feature has everything it needs and doesn't know about the others. It works for web, mobile, or desktop applications, with any framework.
  actions:
    - theme: brand
      text: Learn the architecture
      link: /en/introduccion
    - theme: alt
      text: Use it in a project
      link: /en/empezar
features:
  - title: One change, one place
    details: The screens, rules, state, and data for a topic live together. Changing it doesn't force you to go through the whole project.
  - title: Features that don't know each other
    details: What one feature needs from another it asks for through a port, and a single place, the composition, connects it.
  - title: Rules that are checked
    details: A script with no dependencies fails when an import crosses a boundary, on your machine and in continuous integration.
---

## The problem

In many projects the code is organized by file type: the screens in one folder, the services in another, and the state in another. Adding a discount coupon forces you to touch all three, and before changing something it is hard to know what else might break.

Here it is organized by what the user does. In a store, everything about the cart is in `features/carrito`, everything about the catalog in `features/catalogo`, and neither imports the other.

## What the skill does

`aplicar-vertical-slices` teaches this architecture to your coding assistant, so it applies it when you ask for a task in your project. With it, the assistant:

- **Creates a complete feature**: the rules with their tests, the ports, the infrastructure, the use cases, the screens, and its connection with the rest.
- **Connects two features without coupling them**: one declares what it needs and the composition fulfills it with what the other offers.
- **Decides where each file goes**, including device capabilities and what is shared.
- **Installs the boundary check**, runs it before and after the task, and tells you what is left to migrate.

If your project uses another structure, it asks before adopting this one, and it does not rewrite it: new code is born with these rules and old code moves when a task changes its rules.

## How to ask for it

```bash
npx skills add ivanlynch/vertical-slices
```

After that it is enough to ask for the task, for example “create the favorites feature with vertical slices”. The [Get started](./empezar) page also explains how to apply it by hand.
