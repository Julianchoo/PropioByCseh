CREATE TYPE "public"."estado_cuota" AS ENUM('pendiente', 'calculada', 'proyectada', 'pendiente_indice', 'vencida', 'parcial_vencida', 'pagada', 'cancelada');--> statement-breakpoint
CREATE TYPE "public"."estado_pago" AS ENUM('activo', 'anulado');--> statement-breakpoint
CREATE TYPE "public"."modalidad_contrato" AS ENUM('usd_fijo', 'pesos_cac', 'requiere_revision');--> statement-breakpoint
CREATE TYPE "public"."moneda_pago" AS ENUM('usd', 'ars');--> statement-breakpoint
CREATE TABLE "contratos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"reserva_id" uuid NOT NULL,
	"modalidad" "modalidad_contrato" NOT NULL,
	"fecha_inicio" date NOT NULL,
	"fecha_primer_vencimiento" date NOT NULL,
	"cantidad_cuotas" integer NOT NULL,
	"dia_vencimiento" integer DEFAULT 10 NOT NULL,
	"saldo_inicial" numeric(14, 2) NOT NULL,
	"cuota_base" numeric(14, 2) NOT NULL,
	"moneda_base" "moneda_pago" NOT NULL,
	"tipo_cambio_bna" numeric(14, 4),
	"periodo_base_cac" text,
	"indice_base_cac" numeric(14, 4),
	"requiere_revision" boolean DEFAULT false NOT NULL,
	"observaciones" text,
	"creado_por_user_id" text,
	"creado_por_email" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "contratos_proyecto_id_unique" UNIQUE("proyecto_id","id")
);
--> statement-breakpoint
CREATE TABLE "cuotas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"contrato_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"fecha_vencimiento" date NOT NULL,
	"periodo_cac" text,
	"indice_cac" numeric(14, 4),
	"importe_base" numeric(14, 2) NOT NULL,
	"importe_ajustado" numeric(14, 2),
	"moneda" "moneda_pago" NOT NULL,
	"saldo" numeric(14, 2) NOT NULL,
	"estado" "estado_cuota" DEFAULT 'pendiente' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "cuotas_proyecto_id_unique" UNIQUE("proyecto_id","id")
);
--> statement-breakpoint
CREATE TABLE "indices_cac" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"periodo" text NOT NULL,
	"valor" numeric(14, 4) NOT NULL,
	"fuente" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pagos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"contrato_id" uuid NOT NULL,
	"cuota_id" uuid NOT NULL,
	"fecha_pago" date NOT NULL,
	"monto" numeric(14, 2) NOT NULL,
	"moneda" "moneda_pago" NOT NULL,
	"medio" text,
	"observacion" text,
	"estado" "estado_pago" DEFAULT 'activo' NOT NULL,
	"creado_por_user_id" text,
	"creado_por_email" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reservas" ADD COLUMN "modalidad_contrato" "modalidad_contrato";--> statement-breakpoint
ALTER TABLE "reservas" ADD COLUMN "cantidad_cuotas" integer;--> statement-breakpoint
ALTER TABLE "reservas" ADD COLUMN "cuota_mensual" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "reservas" ADD COLUMN "saldo_financiado" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "reservas" ADD COLUMN "fecha_reserva" date;--> statement-breakpoint
ALTER TABLE "reservas" ADD COLUMN "fecha_firma" date;--> statement-breakpoint
ALTER TABLE "reservas" ADD COLUMN "tipo_cambio_bna" numeric(14, 4);--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_proyecto_id_unique" UNIQUE("proyecto_id","id");--> statement-breakpoint
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_creado_por_user_id_user_id_fk" FOREIGN KEY ("creado_por_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_reserva_same_project_fk" FOREIGN KEY ("proyecto_id","reserva_id") REFERENCES "public"."reservas"("proyecto_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cuotas" ADD CONSTRAINT "cuotas_contrato_same_project_fk" FOREIGN KEY ("proyecto_id","contrato_id") REFERENCES "public"."contratos"("proyecto_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_creado_por_user_id_user_id_fk" FOREIGN KEY ("creado_por_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_contrato_same_project_fk" FOREIGN KEY ("proyecto_id","contrato_id") REFERENCES "public"."contratos"("proyecto_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_cuota_same_project_fk" FOREIGN KEY ("proyecto_id","cuota_id") REFERENCES "public"."cuotas"("proyecto_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contratos_reserva_unique_idx" ON "contratos" USING btree ("reserva_id");--> statement-breakpoint
CREATE INDEX "contratos_proyecto_modalidad_idx" ON "contratos" USING btree ("proyecto_id","modalidad");--> statement-breakpoint
CREATE UNIQUE INDEX "cuotas_contrato_numero_unique_idx" ON "cuotas" USING btree ("contrato_id","numero");--> statement-breakpoint
CREATE INDEX "cuotas_proyecto_estado_idx" ON "cuotas" USING btree ("proyecto_id","estado");--> statement-breakpoint
CREATE INDEX "cuotas_vencimiento_idx" ON "cuotas" USING btree ("proyecto_id","fecha_vencimiento");--> statement-breakpoint
CREATE UNIQUE INDEX "indices_cac_periodo_unique_idx" ON "indices_cac" USING btree ("periodo");--> statement-breakpoint
CREATE INDEX "indices_cac_periodo_idx" ON "indices_cac" USING btree ("periodo");--> statement-breakpoint
CREATE INDEX "pagos_cuota_idx" ON "pagos" USING btree ("cuota_id");--> statement-breakpoint
CREATE INDEX "pagos_contrato_idx" ON "pagos" USING btree ("contrato_id");--> statement-breakpoint
