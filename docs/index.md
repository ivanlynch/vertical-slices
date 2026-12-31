---
layout: home
hero:
  name: Vertical slices
  text: Una arquitectura organizada por lo que el usuario hace
  tagline: Cada feature tiene todo lo suyo y no conoce a las demás. Sirve para aplicaciones web, móviles o de escritorio, con cualquier framework.
  actions:
    - theme: brand
      text: Conocer la arquitectura
      link: /introduccion
    - theme: alt
      text: Usarla en un proyecto
      link: /empezar
features:
  - title: Un cambio, un lugar
    details: Las pantallas, las reglas, el estado y los datos de un tema viven juntos. Cambiarlo no obliga a recorrer el proyecto.
  - title: Features que no se conocen
    details: Lo que una feature necesita de otra lo pide por un puerto, y un único lugar, la composición, lo conecta.
  - title: Reglas que se comprueban
    details: Un script sin dependencias falla cuando un import cruza una frontera, en tu máquina y en la integración continua.
---

## El problema

En muchos proyectos el código se ordena por tipo de archivo: las pantallas en una carpeta, los servicios en otra y el estado en otra. Agregar un cupón de descuento obliga a tocar las tres, y antes de cambiar algo cuesta saber qué más se puede romper.

Acá se ordena por lo que el usuario hace. En una tienda, todo lo del carrito está en `features/carrito`, todo lo del catálogo en `features/catalogo`, y ninguna importa a la otra.

## Qué hace la skill

`aplicar-vertical-slices` le enseña esta arquitectura a tu asistente de programación, para que la aplique cuando le pedís una tarea en tu proyecto. Con ella, el asistente:

- **Crea una feature completa**: las reglas con sus tests, los puertos, la infraestructura, los casos de uso, las pantallas y su conexión con el resto.
- **Conecta dos features sin acoplarlas**: una declara lo que necesita y la composición lo cumple con lo que la otra ofrece.
- **Decide dónde va cada archivo**, incluidas las capacidades del dispositivo y lo que se comparte.
- **Instala el chequeo de fronteras**, lo corre antes y después de la tarea y te avisa qué quedó por migrar.

Si tu proyecto usa otra estructura, pregunta antes de adoptar esta, y no lo reescribe: lo nuevo nace con las reglas y lo viejo se mueve cuando una tarea cambia sus reglas.

## Cómo se pide

```bash
npx skills add ivanlynch/vertical-slices
```

Después alcanza con pedir la tarea, por ejemplo «creá la feature de favoritos con vertical slices». La página [Empezar](./empezar) explica también cómo aplicarla a mano.
