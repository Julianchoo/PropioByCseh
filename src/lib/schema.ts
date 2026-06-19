import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// IMPORTANT! ID fields should ALWAYS use UUID types, EXCEPT the BetterAuth tables.

export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    image: text("image"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("user_email_idx").on(table.email)]
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    index("session_user_id_idx").on(table.userId),
    index("session_token_idx").on(table.token),
  ]
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at"),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("account_user_id_idx").on(table.userId),
    index("account_provider_account_idx").on(table.providerId, table.accountId),
  ]
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const userRoleEnum = pgEnum("user_role", ["admin", "comercial"]);
export const proyectoEstadoEnum = pgEnum("proyecto_estado", [
  "activo",
  "inactivo",
  "borrador",
  "archivado",
]);
export const departamentoEstadoEnum = pgEnum("departamento_estado", [
  "disponible",
  "reservado",
  "vendido",
  "bloqueado",
  "no_disponible",
]);
export const tipoUnidadEnum = pgEnum("tipo_unidad", [
  "departamento",
  "cochera",
  "baulera",
]);
export const leadEstadoEnum = pgEnum("lead_estado", [
  "nuevo",
  "contactado",
  "calificado",
  "descartado",
  "convertido",
]);
export const reservaEstadoEnum = pgEnum("reserva_estado", [
  "activa",
  "realizada",
  "cancelada",
  "vencida",
]);
export const documentoTipoEnum = pgEnum("documento_tipo", ["boleto", "recibo_reserva", "otro"]);
export const generatedDocumentStatusEnum = pgEnum("generated_document_status", [
  "pendiente",
  "generado",
  "fallido",
]);
export const projectOutputTypeEnum = pgEnum("project_output_type", [
  "reporte",
  "email",
  "exportacion",
]);

export const userProfile = pgTable(
  "user_profile",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    role: userRoleEnum("role").default("comercial").notNull(),
    mustChangePassword: boolean("must_change_password").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [index("user_profile_role_idx").on(table.role)]
);

export const proyectos = pgTable(
  "proyectos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nombre: text("nombre").notNull(),
    slug: text("slug").notNull().unique(),
    ubicacion: text("ubicacion"),
    descripcion: text("descripcion"),
    estado: proyectoEstadoEnum("estado").default("borrador").notNull(),
    imagenes: jsonb("imagenes").$type<string[]>().default([]).notNull(),
    landingConfig: jsonb("landing_config").$type<Record<string, unknown>>().default({}).notNull(),
    configuracionComercial: jsonb("configuracion_comercial")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    reglasOperativas: jsonb("reglas_operativas")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("proyectos_estado_idx").on(table.estado),
    index("proyectos_slug_idx").on(table.slug),
  ]
);

export const proyectoAssignments = pgTable(
  "proyecto_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("proyecto_assignments_unique_idx").on(table.proyectoId, table.userId),
    index("proyecto_assignments_user_id_idx").on(table.userId),
  ]
);

export const departamentos = pgTable(
  "departamentos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    piso: text("piso").notNull(),
    unidad: text("unidad").notNull(),
    tipoUnidad: tipoUnidadEnum("tipo_unidad").default("departamento").notNull(),
    tipologia: text("tipologia"),
    ambientes: numeric("ambientes", { precision: 4, scale: 1 }),
    superficieCubiertaM2: numeric("superficie_cubierta_m2", {
      precision: 10,
      scale: 2,
    }),
    superficieSemicubiertaM2: numeric("superficie_semicubierta_m2", {
      precision: 10,
      scale: 2,
    }),
    superficieTotalM2: numeric("superficie_total_m2", {
      precision: 10,
      scale: 2,
    }),
    orientacion: text("orientacion"),
    estado: departamentoEstadoEnum("estado").default("disponible").notNull(),
    precioBase: numeric("precio_base", { precision: 14, scale: 2 }),
    precioLista: numeric("precio_lista", { precision: 14, scale: 2 }),
    valorM2: numeric("valor_m2", { precision: 14, scale: 2 }),
    anticipo: numeric("anticipo", { precision: 14, scale: 2 }),
    saldo: numeric("saldo", { precision: 14, scale: 2 }),
    cuotas: integer("cuotas"),
    cochera: boolean("cochera").default(false).notNull(),
    baulera: boolean("baulera").default(false).notNull(),
    fechaEstimadaEntrega: date("fecha_estimada_entrega"),
    notas: text("notas"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("departamentos_proyecto_unidad_unique_idx").on(
      table.proyectoId,
      table.piso,
      table.unidad
    ),
    unique("departamentos_proyecto_id_unique").on(table.proyectoId, table.id),
    index("departamentos_proyecto_estado_idx").on(table.proyectoId, table.estado),
    index("departamentos_filters_idx").on(
      table.proyectoId,
      table.piso,
      table.unidad,
      table.tipologia
    ),
  ]
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    assignedToUserId: text("assigned_to_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    nombre: text("nombre").notNull(),
    apellido: text("apellido"),
    telefono: text("telefono"),
    email: text("email"),
    dni: text("dni"),
    fechaNacimiento: date("fecha_nacimiento"),
    cuit: text("cuit"),
    domicilio: text("domicilio"),
    mensaje: text("mensaje"),
    estado: leadEstadoEnum("estado").default("nuevo").notNull(),
    notas: text("notas"),
    compradorDatos: jsonb("comprador_datos").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    unique("leads_proyecto_id_unique").on(table.proyectoId, table.id),
    index("leads_proyecto_estado_idx").on(table.proyectoId, table.estado),
    index("leads_assigned_to_user_id_idx").on(table.assignedToUserId),
    index("leads_email_idx").on(table.email),
  ]
);

export const reservas = pgTable(
  "reservas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    departamentoId: uuid("departamento_id").notNull(),
    leadId: uuid("lead_id").notNull(),
    comercialId: text("comercial_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    estado: reservaEstadoEnum("estado").default("activa").notNull(),
    formaPago: text("forma_pago"),
    montoReserva: numeric("monto_reserva", { precision: 14, scale: 2 }),
    precioAcordado: numeric("precio_acordado", { precision: 14, scale: 2 }),
    expiresAt: timestamp("expires_at"),
    realizadaAt: timestamp("realizada_at"),
    canceladaAt: timestamp("cancelada_at"),
    notas: text("notas"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    foreignKey({
      name: "reservas_departamento_same_project_fk",
      columns: [table.proyectoId, table.departamentoId],
      foreignColumns: [departamentos.proyectoId, departamentos.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "reservas_lead_same_project_fk",
      columns: [table.proyectoId, table.leadId],
      foreignColumns: [leads.proyectoId, leads.id],
    }).onDelete("restrict"),
    uniqueIndex("reservas_active_departamento_unique_idx")
      .on(table.departamentoId)
      .where(sql`${table.estado} = 'activa'`),
    index("reservas_proyecto_estado_idx").on(table.proyectoId, table.estado),
    index("reservas_comercial_idx").on(table.comercialId),
    index("reservas_fechas_idx").on(table.proyectoId, table.createdAt),
  ]
);

export const documentTemplates = pgTable(
  "document_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    tipo: documentoTipoEnum("tipo").notNull(),
    nombre: text("nombre").notNull(),
    storageKey: text("storage_key").notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    index("document_templates_project_type_idx").on(table.proyectoId, table.tipo, table.isActive),
  ]
);

export const generatedDocuments = pgTable(
  "generated_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    proyectoId: uuid("proyecto_id")
      .notNull()
      .references(() => proyectos.id, { onDelete: "cascade" }),
    reservaId: uuid("reserva_id").references(() => reservas.id, {
      onDelete: "set null",
    }),
    templateId: uuid("template_id").references(() => documentTemplates.id, {
      onDelete: "set null",
    }),
    tipo: documentoTipoEnum("tipo").notNull(),
    status: generatedDocumentStatusEnum("status").default("pendiente").notNull(),
    storageKey: text("storage_key"),
    errorMessage: text("error_message"),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("generated_documents_project_type_idx").on(table.proyectoId, table.tipo),
    index("generated_documents_reserva_idx").on(table.reservaId),
  ]
);

export const projectOutputs = pgTable(
  "project_outputs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    proyectoId: uuid("proyecto_id").references(() => proyectos.id, {
      onDelete: "cascade",
    }),
    type: projectOutputTypeEnum("type").notNull(),
    nombre: text("nombre").notNull(),
    status: text("status").default("pendiente").notNull(),
    storageKey: text("storage_key"),
    payload: jsonb("payload").$type<Record<string, unknown>>().default({}).notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("project_outputs_project_type_idx").on(table.proyectoId, table.type),
    index("project_outputs_type_created_at_idx").on(table.type, table.createdAt),
  ]
);
