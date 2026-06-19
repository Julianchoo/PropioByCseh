# Multi-project CRM

## What it does

Defines the first Propio by Cseh CRM surface for project-scoped real estate operations.

The dashboard organizes:

- Projects
- Leads
- Departments/units
- Reservations
- Documents
- Exports and reports

## How it works

The visible app no longer uses starter-kit content. The home page presents the Propio public surface and the dashboard presents the authenticated CRM workspace with project context, role notes, and module entry points.

## Key files

- `src/app/page.tsx`
- `src/app/dashboard/page.tsx`
- `src/components/site-header.tsx`
- `src/components/site-footer.tsx`
- `src/app/layout.tsx`

## Design decisions

- The first CRM screen is intentionally operational, not marketing-style.
- Empty data states show `0` or disabled actions until real CRUD flows are connected.
- Navigation centers the application around project context, leads, reservations, and documents.
