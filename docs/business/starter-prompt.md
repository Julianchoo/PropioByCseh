I'm working with an agentic coding boilerplate project that includes authentication, database integration, and AI capabilities. Here's what's already set up:

## Current Agentic Coding Boilerplate Structure

- **Authentication**: Better Auth with Google OAuth integration
- **Database**: Drizzle ORM with PostgreSQL setup
- **AI Integration**: Vercel AI SDK with OpenAI integration
- **UI**: shadcn/ui components with Tailwind CSS
- **Current Routes**:
  - `/` - Home page with setup instructions and feature overview
  - `/dashboard` - Protected dashboard page (requires authentication)
  - `/chat` - AI chat interface (requires OpenAI API key)

## Important Context

This is an **agentic coding boilerplate/starter template** - all existing pages and components are meant to be examples and should be **completely replaced** to build the actual AI-powered application.

### CRITICAL: You MUST Override All Boilerplate Content

**DO NOT keep any boilerplate components, text, or UI elements unless explicitly requested.** This includes:

- **Remove all placeholder/demo content** (setup checklists, welcome messages, boilerplate text)
- **Replace the entire navigation structure** - don't keep the existing site header or nav items
- **Override all page content completely** - don't append to existing pages, replace them entirely
- **Remove or replace all example components** (setup-checklist, starter-prompt-modal, etc.)
- **Replace placeholder routes and pages** with the actual application functionality

### Required Actions:

1. **Start Fresh**: Treat existing components as temporary scaffolding to be removed
2. **Complete Replacement**: Build the new application from scratch using the existing tech stack
3. **No Hybrid Approach**: Don't try to integrate new features alongside existing boilerplate content
4. **Clean Slate**: The final application should have NO trace of the original boilerplate UI or content

The only things to preserve are:

- **All installed libraries and dependencies** (DO NOT uninstall or remove any packages from package.json)
- **Authentication system** (but customize the UI/flow as needed)
- **Database setup and schema** (but modify schema as needed for your use case)
- **Core configuration files** (next.config.ts, tsconfig.json, tailwind.config.ts, etc.)
- **Build and development scripts** (keep all npm/pnpm scripts in package.json)

## Tech Stack

- Next.js 16 with App Router
- TypeScript
- Tailwind CSS
- Better Auth for authentication
- Drizzle ORM + PostgreSQL
- Vercel AI SDK
- shadcn/ui components
- Lucide React icons

## Component Development Guidelines

**Always prioritize shadcn/ui components** when building the application:

1. **First Choice**: Use existing shadcn/ui components from the project
2. **Second Choice**: Install additional shadcn/ui components using `pnpm dlx shadcn@latest add <component-name>`
3. **Last Resort**: Only create custom components or use other libraries if shadcn/ui doesn't provide a suitable option

The project already includes several shadcn/ui components (button, dialog, avatar, etc.) and follows their design system. Always check the [shadcn/ui documentation](https://ui.shadcn.com/docs/components) for available components before implementing alternatives.

## What I Want to Build
Tengo una desarrolladora inmobiliaria llamada "Propio by Cseh"
Necesito construir una aplicación para administrar multiples proyectos inmobiliarios.

La app debe soportar una entidad `proyectos`. Cada proyecto representa un edificio o desarrollo distinto y tiene sus propios datos: nombre, ubicación, descripción, imágenes, estado, configuración comercial, landing pública y reglas operativas.

Todas las entidades operativas deben estar asociadas a un proyecto:

- Departamentos/unidades pertenecen a un proyecto.
- Leads pertenecen a un proyecto.
- Reservas pertenecen a un proyecto y a un departamento de ese mismo proyecto.
- Reportes, documentos, emails y exportaciones deben poder filtrarse por proyecto.

El backend/CRM debe manejar:

- Proyectos: alta, edición, activación/desactivación, datos públicos para landing y configuración interna.
- Departamentos/unidades por proyecto: inventario con edificio/proyecto, piso, unidad, tipología, ambiente(s), superficie cubierta, superficie semicubierta/balcón, superficie total, orientación, estado, precio base, precio por etapa/lista, valor por m2, anticipo, saldo, cuotas, cochera/baulera si aplica, fecha estimada de entrega y notas.
- Leads por proyecto: nombre, teléfono, email, mensaje, estado, notas, asignación a comercial y datos completos del comprador.
- Usuarios: roles `admin` y `comercial`.
- Reservas: entidad separada del departamento, asociada a proyecto, unidad y opcionalmente a lead. Un departamento puede tener como máximo una reserva activa.
- Documentos: generación de DOCX por proyecto, usando templates configurables o seleccionables según el proyecto.

Reglas de permisos:

- Admin puede ver y editar todos los proyectos, usuarios, leads, departamentos, reservas, precios y datos de las unidades.
- Comercial solo puede trabajar sobre los proyectos y leads/unidades que tenga asignados o permitidos.
- Comercial puede reservar departamentos usando un lead existente del mismo proyecto.
- No se debe permitir crear una reserva con un lead de otro proyecto.
- No se debe permitir reservar un departamento sin lead.
- Si un departamento está reservado, solo el admin o el comercial que tomó esa reserva puede modificar o liberar esa reserva.
- Una reserva activa pone el departamento en estado `reservado`.
- Una reserva realizada pone el departamento en estado `vendido`.
- Cancelar/vencer una reserva debe liberar o sincronizar el estado del departamento según corresponda.

Flujos importantes:

- Landing pública por proyecto/edificio, con formulario de contacto que crea leads en ese proyecto.
- CRM con selector de proyecto activo.
- Listado y filtros de leads por proyecto.
- Listado y filtros de departamentos por proyecto, estado, piso, unidad, tipología, ambientes, superficie, precio y búsqueda general.
- Detalle de departamento con asociación de lead, carga de reserva y edición según permisos.
- Vista de reservas filtrable por proyecto, estado, comercial, forma de pago y fechas.
- Exportación de reservas a Excel, siempre filtrable por proyecto.
- Generación de documentos DOCX para boleto y recibo de reserva tomando datos del proyecto, departamento, lead y reserva.
- Reset administrativo de contraseña: admin genera contraseña temporal, la contraseña anterior deja de funcionar y el usuario queda obligado a cambiarla en el próximo login.
- Endpoints protegidos por `CRON_SECRET` para reportes automáticos. Los reportes deben poder ejecutarse por proyecto o para todos los proyectos, separando claramente la información de cada uno.

Requisitos de diseño de datos:

- Agregar `proyectoId` a departamentos, leads y reservas.
- Validar en backend que toda operación respete la pertenencia al mismo proyecto.
- Evitar mezclar datos entre proyectos en queries, reportes, documentos y permisos.
- Las búsquedas globales del CRM deben permitir filtrar por proyecto o ver todos si el usuario es admin.

## Request

Please help me transform this boilerplate into my actual application. **You MUST completely replace all existing boilerplate code** to match my project requirements. The current implementation is just temporary scaffolding that should be entirely removed and replaced.

## Final Reminder: COMPLETE REPLACEMENT REQUIRED

🚨 **IMPORTANT**: Do not preserve any of the existing boilerplate UI, components, or content. The user expects a completely fresh application that implements their requirements from scratch. Any remnants of the original boilerplate (like setup checklists, welcome screens, demo content, or placeholder navigation) indicate incomplete implementation.

**Success Criteria**: The final application should look and function as if it was built from scratch for the specific use case, with no evidence of the original boilerplate template.

## Post-Implementation Documentation

After completing the implementation, you MUST document any new features or significant changes in the `/docs/features/` directory:

1. **Create Feature Documentation**: For each major feature implemented, create a markdown file in `/docs/features/` that explains:

   - What the feature does
   - How it works
   - Key components and files involved
   - Usage examples
   - Any configuration or setup required

2. **Update Existing Documentation**: If you modify existing functionality, update the relevant documentation files to reflect the changes.

3. **Document Design Decisions**: Include any important architectural or design decisions made during implementation.

This documentation helps maintain the project and assists future developers working with the codebase.
