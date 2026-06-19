# Project-scoped data model

## What it does

Adds the database foundation for a multi-project real estate CRM.

The schema includes:

- `proyectos`
- `proyecto_assignments`
- `departamentos`
- `leads`
- `reservas`
- `document_templates`
- `generated_documents`
- `project_outputs`
- `user_profile`

## How it works

Operational entities carry `proyectoId` so queries, permissions, documents, reports, and exports can remain scoped to a project.

Reservations require:

- A project
- A department from that same project
- A lead from that same project
- A commercial user

The reservation schema includes composite foreign keys for same-project department and lead validation, plus a partial unique index that allows only one active reservation per department.

## Key files

- `src/lib/schema.ts`
- `src/lib/reservation-service.ts`
- `drizzle/0002_wet_silverclaw.sql`

## Design decisions

- Better Auth tables keep text IDs.
- New business tables use UUID primary keys with `defaultRandom()`.
- User roles live in `user_profile` to avoid changing Better Auth user ownership more than necessary.
