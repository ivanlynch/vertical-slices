---
layout: page
sidebar: false
title: Inicio
---

<div class="portada">

<div class="hero">
<div class="hero-texto">
<p class="marca">Vertical slices</p>
<h1>Todo lo del carrito, en una sola carpeta</h1>
<p class="bajada">Una forma de ordenar tu aplicación por lo que el usuario hace, y no por tipo de archivo.</p>
<p class="acciones">
<a class="boton principal" href="/introduccion">Ver cómo funciona</a>
<a class="boton" href="/empezar">Usarla en un proyecto</a>
</p>
</div>

<div class="comparacion" role="group" aria-label="Los mismos archivos ordenados de dos maneras">
<div class="lado">
<p class="rotulo">Por tipo de archivo</p>
<ul>
<li class="carpeta">app/</li>
<li class="mio">PantallaCarrito</li>
<li>PantallaCatálogo</li>
<li class="carpeta">components/</li>
<li class="mio">FilaCarrito</li>
<li>TarjetaProducto</li>
<li class="carpeta">hooks/</li>
<li class="mio">useCarrito</li>
<li>useCatálogo</li>
</ul>
<p class="saldo">El carrito está en <b>3 carpetas</b></p>
</div>
<div class="lado nuevo">
<p class="rotulo">Por feature</p>
<ul>
<li class="carpeta">features/carrito/</li>
<li class="mio">PantallaCarrito</li>
<li class="mio">FilaCarrito</li>
<li class="mio">useCarrito</li>
<li class="carpeta">features/catalogo/</li>
<li>PantallaCatálogo</li>
<li>TarjetaProducto</li>
<li>useCatálogo</li>
</ul>
<p class="saldo">El carrito está en <b>1 carpeta</b></p>
</div>
</div>
</div>

<h2>Qué hay dentro de una feature</h2>

<dl class="partes">
<div><dt>components/</dt><dd>Lo que se ve: pantallas y piezas.</dd></div>
<div><dt>hooks/</dt><dd>Conectan la pantalla con la lógica.</dd></div>
<div><dt>logica/</dt><dd>Las reglas: «el cupón no vale para compras chicas».</dd></div>
<div><dt>api/</dt><dd>Los pedidos al servidor.</dd></div>
<div class="puerta"><dt>index.ts</dt><dd>La puerta: lo único que se usa desde afuera.</dd></div>
</dl>

<h2>Pedísela a tu asistente</h2>

<p>La skill le enseña esta arquitectura a tu asistente de programación.</p>

<div class="vp-doc">

```bash
npx skills add ivanlynch/vertical-slices
```

</div>

<p>Después pedí la tarea: «creá la feature de favoritos con vertical slices».</p>

<p class="pie">¿Querés comparar primero? Mirá las <a href="/arquitecturas/">arquitecturas comunes</a>.</p>

</div>
