CREATE TYPE "public"."departamento_estado" AS ENUM('disponible', 'reservado', 'vendido', 'bloqueado', 'no_disponible');--> statement-breakpoint
CREATE TYPE "public"."documento_tipo" AS ENUM('boleto', 'recibo_reserva', 'otro');--> statement-breakpoint
CREATE TYPE "public"."generated_document_status" AS ENUM('pendiente', 'generado', 'fallido');--> statement-breakpoint
CREATE TYPE "public"."lead_estado" AS ENUM('nuevo', 'contactado', 'calificado', 'descartado', 'convertido');--> statement-breakpoint
CREATE TYPE "public"."project_output_type" AS ENUM('reporte', 'email', 'exportacion');--> statement-breakpoint
CREATE TYPE "public"."proyecto_estado" AS ENUM('activo', 'inactivo', 'borrador', 'archivado');--> statement-breakpoint
CREATE TYPE "public"."reserva_estado" AS ENUM('activa', 'realizada', 'cancelada', 'vencida');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'comercial');--> statement-breakpoint
CREATE TABLE "departamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"piso" text NOT NULL,
	"unidad" text NOT NULL,
	"tipologia" text,
	"ambientes" numeric(4, 1),
	"superficie_cubierta_m2" numeric(10, 2),
	"superficie_semicubierta_m2" numeric(10, 2),
	"superficie_total_m2" numeric(10, 2),
	"orientacion" text,
	"estado" "departamento_estado" DEFAULT 'disponible' NOT NULL,
	"precio_base" numeric(14, 2),
	"precio_lista" numeric(14, 2),
	"valor_m2" numeric(14, 2),
	"anticipo" numeric(14, 2),
	"saldo" numeric(14, 2),
	"cuotas" integer,
	"cochera" boolean DEFAULT false NOT NULL,
	"baulera" boolean DEFAULT false NOT NULL,
	"fecha_estimada_entrega" date,
	"notas" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "departamentos_proyecto_id_unique" UNIQUE("proyecto_id","id")
);
--> statement-breakpoint
CREATE TABLE "document_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"tipo" "documento_tipo" NOT NULL,
	"nombre" text NOT NULL,
	"storage_key" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "generated_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"reserva_id" uuid,
	"template_id" uuid,
	"tipo" "documento_tipo" NOT NULL,
	"status" "generated_document_status" DEFAULT 'pendiente' NOT NULL,
	"storage_key" text,
	"error_message" text,
	"created_by_user_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"assigned_to_user_id" text,
	"nombre" text NOT NULL,
	"telefono" text,
	"email" text,
	"mensaje" text,
	"estado" "lead_estado" DEFAULT 'nuevo' NOT NULL,
	"notas" text,
	"comprador_datos" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "leads_proyecto_id_unique" UNIQUE("proyecto_id","id")
);
--> statement-breakpoint
CREATE TABLE "project_outputs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid,
	"type" "project_output_type" NOT NULL,
	"nombre" text NOT NULL,
	"status" text DEFAULT 'pendiente' NOT NULL,
	"storage_key" text,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proyecto_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proyectos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"slug" text NOT NULL,
	"ubicacion" text,
	"descripcion" text,
	"estado" "proyecto_estado" DEFAULT 'borrador' NOT NULL,
	"imagenes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"landing_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"configuracion_comercial" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"reglas_operativas" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "proyectos_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "reservas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"departamento_id" uuid NOT NULL,
	"lead_id" uuid NOT NULL,
	"comercial_id" text NOT NULL,
	"estado" "reserva_estado" DEFAULT 'activa' NOT NULL,
	"forma_pago" text,
	"monto_reserva" numeric(14, 2),
	"precio_acordado" numeric(14, 2),
	"expires_at" timestamp,
	"realizada_at" timestamp,
	"cancelada_at" timestamp,
	"notas" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_profile" (
	"user_id" text PRIMARY KEY NOT NULL,
	"role" "user_role" DEFAULT 'comercial' NOT NULL,
	"must_change_password" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "departamentos" ADD CONSTRAINT "departamentos_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_templates" ADD CONSTRAINT "document_templates_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_documents" ADD CONSTRAINT "generated_documents_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_documents" ADD CONSTRAINT "generated_documents_reserva_id_reservas_id_fk" FOREIGN KEY ("reserva_id") REFERENCES "public"."reservas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_documents" ADD CONSTRAINT "generated_documents_template_id_document_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."document_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "generated_documents" ADD CONSTRAINT "generated_documents_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_assigned_to_user_id_user_id_fk" FOREIGN KEY ("assigned_to_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_outputs" ADD CONSTRAINT "project_outputs_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_outputs" ADD CONSTRAINT "project_outputs_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proyecto_assignments" ADD CONSTRAINT "proyecto_assignments_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proyecto_assignments" ADD CONSTRAINT "proyecto_assignments_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_comercial_id_user_id_fk" FOREIGN KEY ("comercial_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_departamento_same_project_fk" FOREIGN KEY ("proyecto_id","departamento_id") REFERENCES "public"."departamentos"("proyecto_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_lead_same_project_fk" FOREIGN KEY ("proyecto_id","lead_id") REFERENCES "public"."leads"("proyecto_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profile" ADD CONSTRAINT "user_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "departamentos_proyecto_unidad_unique_idx" ON "departamentos" USING btree ("proyecto_id","piso","unidad");--> statement-breakpoint
CREATE INDEX "departamentos_proyecto_estado_idx" ON "departamentos" USING btree ("proyecto_id","estado");--> statement-breakpoint
CREATE INDEX "departamentos_filters_idx" ON "departamentos" USING btree ("proyecto_id","piso","unidad","tipologia");--> statement-breakpoint
CREATE INDEX "document_templates_project_type_idx" ON "document_templates" USING btree ("proyecto_id","tipo","is_active");--> statement-breakpoint
CREATE INDEX "generated_documents_project_type_idx" ON "generated_documents" USING btree ("proyecto_id","tipo");--> statement-breakpoint
CREATE INDEX "generated_documents_reserva_idx" ON "generated_documents" USING btree ("reserva_id");--> statement-breakpoint
CREATE INDEX "leads_proyecto_estado_idx" ON "leads" USING btree ("proyecto_id","estado");--> statement-breakpoint
CREATE INDEX "leads_assigned_to_user_id_idx" ON "leads" USING btree ("assigned_to_user_id");--> statement-breakpoint
CREATE INDEX "leads_email_idx" ON "leads" USING btree ("email");--> statement-breakpoint
CREATE INDEX "project_outputs_project_type_idx" ON "project_outputs" USING btree ("proyecto_id","type");--> statement-breakpoint
CREATE INDEX "project_outputs_type_created_at_idx" ON "project_outputs" USING btree ("type","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "proyecto_assignments_unique_idx" ON "proyecto_assignments" USING btree ("proyecto_id","user_id");--> statement-breakpoint
CREATE INDEX "proyecto_assignments_user_id_idx" ON "proyecto_assignments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "proyectos_estado_idx" ON "proyectos" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "proyectos_slug_idx" ON "proyectos" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "reservas_active_departamento_unique_idx" ON "reservas" USING btree ("departamento_id") WHERE "reservas"."estado" = 'activa';--> statement-breakpoint
CREATE INDEX "reservas_proyecto_estado_idx" ON "reservas" USING btree ("proyecto_id","estado");--> statement-breakpoint
CREATE INDEX "reservas_comercial_idx" ON "reservas" USING btree ("comercial_id");--> statement-breakpoint
CREATE INDEX "reservas_fechas_idx" ON "reservas" USING btree ("proyecto_id","created_at");--> statement-breakpoint
CREATE INDEX "user_profile_role_idx" ON "user_profile" USING btree ("role");