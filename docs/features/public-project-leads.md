# Public project leads

## What it does

Adds a public API entry point for landing-page contact forms.

## How it works

`POST /api/proyectos/[slug]/leads`:

1. Validates the request body.
2. Looks up the active project by slug.
3. Creates the lead with that project's `proyectoId`.

This prevents public lead creation from assigning a lead to the wrong project.

## Key files

- `src/app/api/proyectos/[slug]/leads/route.ts`
- `src/lib/schema.ts`

## Required payload

```json
{
  "nombre": "Nombre del comprador",
  "telefono": "Opcional",
  "email": "comprador@example.com",
  "mensaje": "Opcional"
}
```

## Configuration

The route uses the existing `POSTGRES_URL` database connection.
