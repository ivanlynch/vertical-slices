---
fuente: f7d691883eecfeb01dc11eb44afa2ead2d33a66f
---

# Get started

There are two ways to apply the architecture: ask a coding assistant to do it or follow it by hand. In both cases the rules and the check are the same.

## With an assistant

The `aplicar-vertical-slices` skill works in assistants that read the [Agent Skills](https://agentskills.io) format:

```bash
npx skills add ivanlynch/vertical-slices
```

After that, just ask for the task, for example "create the favorites feature with vertical slices". If the project doesn't use the architecture yet, the assistant asks before adopting it.

## By hand

1. Create the first feature with the templates in [Examples](./ejemplos), in the order they appear.
2. Connect it in `composicion/` and display it from `app/`.
3. Install the boundary check.

A folder is only created once there's a file for it.

## The boundary check

It's a script with no dependencies for JavaScript or TypeScript projects, which also checks component files with other extensions. Copy [`check-boundaries.mjs`](https://github.com/ivanlynch/vertical-slices/blob/main/skills/aplicar-vertical-slices/assets/check-boundaries.mjs) into your project's `scripts/` folder and add it to `package.json`:

```json
{
  "scripts": {
    "check:boundaries": "node scripts/check-boundaries.mjs"
  }
}
```

At the top of the script there are two lists to fill in. `FRAMEWORK_UI` holds what the screens import from your UI framework, which can only be imported from `ui/` and `shared/ui`. `PERMITIDOS` holds the other packages you accept in features and in `shared/`. Any other package is wrapped in `platform/`.

The script expects the `@/` alias to point to `src/`. To confirm that it really enforces the rules, add a forbidden import, verify that it fails, and remove it.

## In an existing project

There's no need to rewrite it. New code is born with these rules, and old code moves into its feature when a task changes its rules. In the meantime, the check doesn't fail because of code that's still outside the structure: if a feature uses it, the check shows it as a warning, and that list is what's left to migrate.
