# Empezar

Hay dos maneras de aplicar la arquitectura: pedírsela a un asistente de programación o seguirla a mano. En los dos casos las reglas y el chequeo son los mismos.

## Con un asistente

La skill `aplicar-vertical-slices` funciona en los asistentes que leen el formato [Agent Skills](https://agentskills.io):

```bash
npx skills add ivanlynch/vertical-slices
```

Después alcanza con pedir la tarea, por ejemplo «creá la feature de favoritos con vertical slices». Si el proyecto todavía no usa la arquitectura, el asistente pregunta antes de adoptarla.

## A mano

1. Creá la primera feature con las plantillas de [Ejemplos](./ejemplos), en el orden en que aparecen.
2. Conectala en `composicion/` y mostrala desde `app/`.
3. Instalá el chequeo de fronteras.

Una carpeta se crea recién cuando hay un archivo para ella.

## El chequeo de fronteras

Es un script sin dependencias para proyectos en JavaScript o TypeScript, que revisa también los archivos de componentes con otra extensión. Copiá [`check-boundaries.mjs`](https://github.com/ivanlynch/vertical-slices/blob/main/skills/aplicar-vertical-slices/assets/check-boundaries.mjs) a la carpeta `scripts/` de tu proyecto y agregalo a `package.json`:

```json
{
  "scripts": {
    "check:boundaries": "node scripts/check-boundaries.mjs"
  }
}
```

Al principio del script hay dos listas para completar. `FRAMEWORK_UI` lleva lo que las pantallas importan de tu framework de interfaz, que solo se puede importar desde `ui/` y `shared/ui`. `PERMITIDOS` lleva los demás paquetes que aceptás en las features y en `shared/`. Cualquier otro paquete se envuelve en `platform/`.

El script espera que el alias `@/` apunte a `src/`. Para confirmar que controla de verdad, agregá un import prohibido, comprobá que falle y sacalo.

## En un proyecto que ya existe

No hace falta reescribirlo. Lo nuevo nace con estas reglas y lo viejo se mueve a su feature cuando una tarea cambia sus reglas. Mientras tanto, el chequeo no falla por el código que sigue fuera de la estructura: si una feature lo usa, lo muestra como aviso, y esa lista es lo que falta migrar.
