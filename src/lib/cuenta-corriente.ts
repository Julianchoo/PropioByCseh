import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
import type { AuthenticatedUser } from "@/lib/api-auth";
import { db } from "@/lib/db";
import {
  contratos,
  cuotas,
  departamentos,
  indicesCac,
  leads,
  pagos,
  proyectos,
  reservas,
} from "@/lib/schema";

type Contrato = typeof contratos.$inferSelect;
type Cuota = typeof cuotas.$inferSelect;
type Pago = typeof pagos.$inferSelect;
type Reserva = typeof reservas.$inferSelect;
type IndiceCac = typeof indicesCac.$inferSelect;

type EstadoCuota = Cuota["estado"];
type ModalidadContrato = Contrato["modalidad"];
type MonedaPago = Cuota["moneda"];

export type CuentaCorrienteSummary = {
  contratoId: string | null;
  reservaId: string;
  proyectoId: string;
  proyectoNombre: string;
  departamentoId: string;
  unidad: string;
  piso: string;
  comprador: string | null;
  email: string | null;
  telefono: string | null;
  comercialId: string;
  modalidad: ModalidadContrato;
  requiereRevision: boolean;
  totalVencido: number;
  saldoPendiente: number;
  cuotasPendientes: number;
  cuotasVencidas: number;
  cuotasPendienteIndice: number;
  cuotasProyectadas: number;
  proximoVencimiento: string | null;
  proximaCuotaMonto: number | null;
  moneda: MonedaPago;
  cuentaEstado: "creada" | "pendiente";
  mensajeCuotas: string;
};

export type CuentaCorrienteDetail = CuentaCorrienteSummary & {
  contrato: Contrato;
  reserva: Reserva;
  cuotas: Cuota[];
  pagos: Pago[];
  indices: IndiceCac[];
};

export type CreateContratoInput = {
  modalidad: ModalidadContrato;
  fechaInicio?: string | null | undefined;
  cantidadCuotas?: number | null | undefined;
  cuotaBase?: number | null | undefined;
  saldoInicial?: number | null | undefined;
  tipoCambioBna?: number | null | undefined;
  periodoBaseCac?: string | null | undefined;
  observaciones?: string | null | undefined;
};

const FINAL_CUOTA_STATES: EstadoCuota[] = ["pagada", "cancelada"];
const DIA_VENCIMIENTO = 10;

function toNumber(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(String(value).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function moneyString(value: number) {
  return String(Math.max(0, Math.round(value * 100) / 100));
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function periodFromDate(value: string) {
  return value.slice(0, 7);
}

function addMonthsToPeriod(period: string, monthsToAdd: number) {
  const [year, month] = period.split("-").map(Number);
  const date = new Date(Date.UTC(year ?? 2000, (month ?? 1) - 1 + monthsToAdd, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function cacPeriodForDueDate(fechaVencimiento: string) {
  return addMonthsToPeriod(periodFromDate(fechaVencimiento), -2);
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year ?? 2000, (month ?? 1) - 1, day ?? 1));
}

function formatDateKey(value: Date) {
  return value.toISOString().slice(0, 10);
}

function addMonthsOnDay(start: string, monthsToAdd: number, preferredDay: number) {
  const startDate = parseDateKey(start);
  const year = startDate.getUTCFullYear();
  const month = startDate.getUTCMonth() + monthsToAdd;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(Math.max(preferredDay, 1), lastDay);
  return formatDateKey(new Date(Date.UTC(year, month, day)));
}

function sumActivePayments(items: Pago[]) {
  return items
    .filter((pago) => pago.estado === "activo")
    .reduce((total, pago) => total + (toNumber(pago.monto) ?? 0), 0);
}

function statusForCuota(
  fechaVencimiento: string,
  saldo: number,
  paid: number,
  amountKind: "real" | "projected" | "missing",
  currentEstado: EstadoCuota
): EstadoCuota {
  if (currentEstado === "cancelada") return "cancelada";
  if (saldo <= 0) return "pagada";
  const isOverdue = fechaVencimiento < todayKey();
  if (amountKind === "missing") return "pendiente_indice";
  if (isOverdue && paid > 0) return "parcial_vencida";
  if (isOverdue) return "vencida";
  return amountKind === "projected" ? "proyectada" : "calculada";
}

function latestKnownCacIndex(indexRows: IndiceCac[]) {
  const sorted = [...indexRows].sort((a, b) => b.periodo.localeCompare(a.periodo));
  const latest = sorted.find((item) => {
    const value = toNumber(item.valor);
    return value !== null && value > 0;
  });
  const value = latest ? toNumber(latest.valor) : null;
  return latest && value !== null ? { periodo: latest.periodo, valor: value } : null;
}

function computeCuotaAmount(
  contrato: Contrato,
  cuota: Cuota,
  indicesByPeriodo: Map<string, number>,
  latestIndex: { periodo: string; valor: number } | null
) {
  const base = toNumber(cuota.importeBase) ?? 0;
  if (contrato.modalidad !== "pesos_cac") {
    return { amount: base, indiceCac: null, amountKind: "real" as const };
  }

  const basePeriod = contrato.periodoBaseCac;
  const cuotaPeriod = cacPeriodForDueDate(cuota.fechaVencimiento);
  const baseIndex =
    toNumber(contrato.indiceBaseCac) ??
    (basePeriod ? indicesByPeriodo.get(basePeriod) : undefined);
  const cuotaIndex = indicesByPeriodo.get(cuotaPeriod);
  if (!baseIndex || baseIndex <= 0) {
    return { amount: null, indiceCac: null, amountKind: "missing" as const };
  }
  if (cuotaIndex && cuotaIndex > 0) {
    return {
      amount: base * (cuotaIndex / baseIndex),
      indiceCac: cuotaIndex,
      amountKind: "real" as const,
    };
  }
  if (cuota.fechaVencimiento >= todayKey() && latestIndex) {
    return {
      amount: base * (latestIndex.valor / baseIndex),
      indiceCac: latestIndex.valor,
      amountKind: "projected" as const,
    };
  }

  return { amount: null, indiceCac: null, amountKind: "missing" as const };
}

export async function recomputeContratoCuotas(contratoId: string) {
  const [contrato] = await db.select().from(contratos).where(eq(contratos.id, contratoId));
  if (!contrato) return;

  const [cuotaRows, pagoRows, indexRows] = await Promise.all([
    db
      .select()
      .from(cuotas)
      .where(eq(cuotas.contratoId, contratoId))
      .orderBy(asc(cuotas.numero)),
    db.select().from(pagos).where(eq(pagos.contratoId, contratoId)),
    db.select().from(indicesCac),
  ]);
  const indicesByPeriodo = new Map(
    indexRows.map((item) => [item.periodo, toNumber(item.valor) ?? 0])
  );
  const latestIndex = latestKnownCacIndex(indexRows);

  for (const cuota of cuotaRows) {
    if (cuota.estado === "cancelada") continue;
    const cuotaPagos = pagoRows.filter((pago) => pago.cuotaId === cuota.id);
    const paid = sumActivePayments(cuotaPagos);
    const computed = computeCuotaAmount(contrato, cuota, indicesByPeriodo, latestIndex);
    const saldo = computed.amount === null ? toNumber(cuota.saldo) ?? 0 : computed.amount - paid;
    const nextEstado = statusForCuota(
      cuota.fechaVencimiento,
      Math.max(saldo, 0),
      paid,
      computed.amountKind,
      cuota.estado
    );

    await db
      .update(cuotas)
      .set({
        periodoCac:
          contrato.modalidad === "pesos_cac" ? cacPeriodForDueDate(cuota.fechaVencimiento) : null,
        indiceCac: computed.indiceCac === null ? null : moneyString(computed.indiceCac),
        importeAjustado: computed.amount === null ? null : moneyString(computed.amount),
        saldo: moneyString(saldo),
        estado: nextEstado,
        updatedAt: new Date(),
      })
      .where(eq(cuotas.id, cuota.id));
  }
}

export async function recomputeAllPesosCacCuotas() {
  const rows = await db
    .select({ id: contratos.id })
    .from(contratos)
    .where(eq(contratos.modalidad, "pesos_cac"));

  for (const row of rows) {
    await recomputeContratoCuotas(row.id);
  }
}

export async function createContratoForReserva(
  reservaId: string,
  input: CreateContratoInput,
  user: Pick<AuthenticatedUser, "id" | "email">
) {
  const [reserva] = await db.select().from(reservas).where(eq(reservas.id, reservaId));
  if (!reserva) return { kind: "not-found" as const };
  if (reserva.estado !== "realizada") return { kind: "not-realizada" as const };
  if (reserva.formaPago === "contado") return { kind: "contado" as const };

  const [existing] = await db
    .select({ id: contratos.id })
    .from(contratos)
    .where(eq(contratos.reservaId, reservaId));
  if (existing) return { kind: "exists" as const, contratoId: existing.id };

  const cantidadCuotas = input.cantidadCuotas ?? reserva.cantidadCuotas;
  const cuotaBaseUsd = input.cuotaBase ?? toNumber(reserva.cuotaMensual);
  const saldoInicialUsd = input.saldoInicial ?? toNumber(reserva.saldoFinanciado);
  const fechaInicio = input.fechaInicio ?? reserva.fechaFirma ?? reserva.fechaReserva;

  if (!cantidadCuotas || !cuotaBaseUsd || !saldoInicialUsd || !fechaInicio) {
    return { kind: "missing-data" as const };
  }
  if (input.modalidad === "pesos_cac" && (!input.tipoCambioBna || input.tipoCambioBna <= 0)) {
    return { kind: "missing-exchange-rate" as const };
  }

  const fechaPrimerVencimiento = addMonthsOnDay(fechaInicio, 1, DIA_VENCIMIENTO);
  const periodoBaseCac =
    input.modalidad === "pesos_cac" ? input.periodoBaseCac ?? periodFromDate(fechaInicio) : null;
  let indiceBaseCac: number | null = null;
  if (input.modalidad === "pesos_cac") {
    const [baseIndexRow] = await db
      .select({ valor: indicesCac.valor })
      .from(indicesCac)
      .where(eq(indicesCac.periodo, periodoBaseCac!))
      .limit(1);
    indiceBaseCac = toNumber(baseIndexRow?.valor);
    if (!indiceBaseCac || indiceBaseCac <= 0) {
      return { kind: "missing-base-cac" as const };
    }
  }

  const monedaBase: MonedaPago = input.modalidad === "pesos_cac" ? "ars" : "usd";
  const conversionRate = input.modalidad === "pesos_cac" ? input.tipoCambioBna! : 1;
  const cuotaBase = cuotaBaseUsd * conversionRate;
  const saldoInicial = saldoInicialUsd * conversionRate;

  const result = await db.transaction(async (tx) => {
    const [contrato] = await tx
      .insert(contratos)
      .values({
        proyectoId: reserva.proyectoId,
        reservaId,
        modalidad: input.modalidad,
        fechaInicio,
        fechaPrimerVencimiento,
        cantidadCuotas,
        diaVencimiento: DIA_VENCIMIENTO,
        saldoInicial: moneyString(saldoInicial),
        cuotaBase: moneyString(cuotaBase),
        monedaBase,
        tipoCambioBna: input.tipoCambioBna ? moneyString(input.tipoCambioBna) : null,
        periodoBaseCac,
        indiceBaseCac: indiceBaseCac === null ? null : moneyString(indiceBaseCac),
        requiereRevision: input.modalidad === "requiere_revision",
        observaciones: input.observaciones ?? null,
        creadoPorUserId: user.id,
        creadoPorEmail: user.email,
      })
      .returning();
    if (!contrato) throw new Error("No se pudo crear el contrato");

    const cuotaValues = Array.from({ length: cantidadCuotas }, (_, index) => {
      const fechaVencimiento = addMonthsOnDay(fechaPrimerVencimiento, index, DIA_VENCIMIENTO);
      return {
        proyectoId: reserva.proyectoId,
        contratoId: contrato.id,
        numero: index + 1,
        fechaVencimiento,
        periodoCac: input.modalidad === "pesos_cac" ? cacPeriodForDueDate(fechaVencimiento) : null,
        importeBase: moneyString(cuotaBase),
        importeAjustado: input.modalidad === "usd_fijo" ? moneyString(cuotaBase) : null,
        moneda: monedaBase,
        saldo: moneyString(cuotaBase),
        estado: input.modalidad === "pesos_cac" ? ("pendiente_indice" as const) : ("pendiente" as const),
      };
    });

    await tx.insert(cuotas).values(cuotaValues);
    return contrato;
  });

  await recomputeContratoCuotas(result.id);
  return { kind: "ok" as const, contratoId: result.id };
}

export async function getCuentaCorrienteDetailByReserva(reservaId: string) {
  const [row] = await db
    .select({
      contrato: contratos,
      reserva: reservas,
      departamento: departamentos,
      proyecto: proyectos,
      lead: leads,
    })
    .from(contratos)
    .innerJoin(reservas, eq(contratos.reservaId, reservas.id))
    .innerJoin(departamentos, eq(reservas.departamentoId, departamentos.id))
    .innerJoin(proyectos, eq(reservas.proyectoId, proyectos.id))
    .leftJoin(leads, and(eq(reservas.leadId, leads.id), eq(reservas.proyectoId, leads.proyectoId)))
    .where(and(eq(contratos.reservaId, reservaId), eq(reservas.estado, "realizada")));

  if (!row) return null;

  const [cuotaRows, pagoRows, indexRows] = await Promise.all([
    db.select().from(cuotas).where(eq(cuotas.contratoId, row.contrato.id)).orderBy(asc(cuotas.numero)),
    db.select().from(pagos).where(eq(pagos.contratoId, row.contrato.id)).orderBy(asc(pagos.fechaPago)),
    db.select().from(indicesCac).orderBy(asc(indicesCac.periodo)),
  ]);

  const summary = buildSummary(row, cuotaRows);
  return {
    ...summary,
    contrato: row.contrato,
    reserva: row.reserva,
    cuotas: cuotaRows,
    pagos: pagoRows,
    indices: indexRows,
  };
}

export async function getCuentasCorrientesSummaries() {
  const rows = await db
    .select({
      contrato: contratos,
      reserva: reservas,
      departamento: departamentos,
      proyecto: proyectos,
      lead: leads,
    })
    .from(contratos)
    .innerJoin(reservas, eq(contratos.reservaId, reservas.id))
    .innerJoin(departamentos, eq(reservas.departamentoId, departamentos.id))
    .innerJoin(proyectos, eq(reservas.proyectoId, proyectos.id))
    .leftJoin(leads, and(eq(reservas.leadId, leads.id), eq(reservas.proyectoId, leads.proyectoId)))
    .where(eq(reservas.estado, "realizada"))
    .orderBy(asc(proyectos.nombre), asc(departamentos.piso), asc(departamentos.unidad));

  const pendingRows = await db
    .select({
      reserva: reservas,
      departamento: departamentos,
      proyecto: proyectos,
      lead: leads,
    })
    .from(reservas)
    .innerJoin(departamentos, eq(reservas.departamentoId, departamentos.id))
    .innerJoin(proyectos, eq(reservas.proyectoId, proyectos.id))
    .leftJoin(leads, and(eq(reservas.leadId, leads.id), eq(reservas.proyectoId, leads.proyectoId)))
    .leftJoin(contratos, eq(contratos.reservaId, reservas.id))
    .where(and(eq(reservas.estado, "realizada"), ne(reservas.formaPago, "contado"), isNull(contratos.id)))
    .orderBy(asc(proyectos.nombre), asc(departamentos.piso), asc(departamentos.unidad));

  const pendingSummaries = pendingRows.map((row) => buildPendingSummary(row));
  if (rows.length === 0) return pendingSummaries;

  const contratoIds = rows.map((row) => row.contrato.id);
  const cuotaRows = await db
    .select()
    .from(cuotas)
    .where(inArray(cuotas.contratoId, contratoIds))
    .orderBy(asc(cuotas.numero));
  const cuotasByContrato = new Map<string, Cuota[]>();
  for (const cuota of cuotaRows) {
    const list = cuotasByContrato.get(cuota.contratoId) ?? [];
    list.push(cuota);
    cuotasByContrato.set(cuota.contratoId, list);
  }

  return [
    ...rows.map((row) => buildSummary(row, cuotasByContrato.get(row.contrato.id) ?? [])),
    ...pendingSummaries,
  ];
}

function buildPendingSummary(row: {
  reserva: Reserva;
  departamento: typeof departamentos.$inferSelect;
  proyecto: typeof proyectos.$inferSelect;
  lead: typeof leads.$inferSelect | null;
}): CuentaCorrienteSummary {
  const modalidad = row.reserva.modalidadContrato ?? "requiere_revision";
  return {
    contratoId: null,
    reservaId: row.reserva.id,
    proyectoId: row.proyecto.id,
    proyectoNombre: row.proyecto.nombre,
    departamentoId: row.departamento.id,
    unidad: row.departamento.unidad,
    piso: row.departamento.piso,
    comprador: leadName(row.lead),
    email: row.lead?.email ?? null,
    telefono: row.lead?.telefono ?? null,
    comercialId: row.reserva.comercialId,
    modalidad,
    requiereRevision: modalidad === "requiere_revision",
    totalVencido: 0,
    saldoPendiente: 0,
    cuotasPendientes: 0,
    cuotasVencidas: 0,
    cuotasPendienteIndice: 0,
    cuotasProyectadas: 0,
    proximoVencimiento: null,
    proximaCuotaMonto: null,
    moneda: modalidad === "pesos_cac" ? "ars" : "usd",
    cuentaEstado: "pendiente",
    mensajeCuotas: "",
  };
}

function buildSummary(
  row: {
    contrato: Contrato;
    reserva: Reserva;
    departamento: typeof departamentos.$inferSelect;
    proyecto: typeof proyectos.$inferSelect;
    lead: typeof leads.$inferSelect | null;
  },
  cuotaRows: Cuota[]
): CuentaCorrienteSummary {
  const today = todayKey();
  const activeCuotas = cuotaRows.filter((cuota) => !FINAL_CUOTA_STATES.includes(cuota.estado));
  const overdueCuotas = activeCuotas.filter((cuota) => cuota.fechaVencimiento < today);
  const nextCuota = activeCuotas
    .filter((cuota) => cuota.fechaVencimiento >= today)
    .sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento))[0];

  const summary: CuentaCorrienteSummary = {
    contratoId: row.contrato.id,
    reservaId: row.reserva.id,
    proyectoId: row.proyecto.id,
    proyectoNombre: row.proyecto.nombre,
    departamentoId: row.departamento.id,
    unidad: row.departamento.unidad,
    piso: row.departamento.piso,
    comprador: leadName(row.lead),
    email: row.lead?.email ?? null,
    telefono: row.lead?.telefono ?? null,
    comercialId: row.reserva.comercialId,
    modalidad: row.contrato.modalidad,
    requiereRevision: row.contrato.requiereRevision,
    totalVencido: overdueCuotas.reduce((total, cuota) => total + (toNumber(cuota.saldo) ?? 0), 0),
    saldoPendiente: activeCuotas.reduce((total, cuota) => total + (toNumber(cuota.saldo) ?? 0), 0),
    cuotasPendientes: activeCuotas.length,
    cuotasVencidas: overdueCuotas.length,
    cuotasPendienteIndice: cuotaRows.filter((cuota) => cuota.estado === "pendiente_indice").length,
    cuotasProyectadas: cuotaRows.filter((cuota) => cuota.estado === "proyectada").length,
    proximoVencimiento: nextCuota?.fechaVencimiento ?? null,
    proximaCuotaMonto: nextCuota ? toNumber(nextCuota.importeAjustado) ?? toNumber(nextCuota.importeBase) : null,
    moneda: row.contrato.monedaBase,
    cuentaEstado: "creada",
    mensajeCuotas: "",
  };

  return { ...summary, mensajeCuotas: buildMensajeCuentaCorriente(summary) };
}

function leadName(lead: typeof leads.$inferSelect | null) {
  if (!lead) return null;
  return [lead.nombre, lead.apellido].filter(Boolean).join(" ");
}

export function buildMensajeCuentaCorriente(summary: Pick<CuentaCorrienteSummary, "comprador" | "unidad" | "totalVencido" | "saldoPendiente" | "moneda" | "proximoVencimiento" | "proximaCuotaMonto">) {
  const comprador = summary.comprador ?? "cliente";
  if (summary.totalVencido > 0) {
    return [
      `Hola ${comprador}, te escribimos por el estado de cuenta de la unidad ${summary.unidad}.`,
      `A la fecha registra un saldo vencido de ${formatCuentaMoney(summary.totalVencido, summary.moneda)}.`,
      `El saldo total pendiente es ${formatCuentaMoney(summary.saldoPendiente, summary.moneda)}.`,
      "Por favor avisanos cuando realices el pago para registrarlo en la cuenta corriente.",
    ].join("\n");
  }

  return [
    `Hola ${comprador}, te escribimos por el estado de cuenta de la unidad ${summary.unidad}.`,
    summary.proximoVencimiento && summary.proximaCuotaMonto !== null
      ? `La proxima cuota vence el ${summary.proximoVencimiento} por ${formatCuentaMoney(summary.proximaCuotaMonto, summary.moneda)}.`
      : "No registra cuotas pendientes a la fecha.",
    `El saldo total pendiente es ${formatCuentaMoney(summary.saldoPendiente, summary.moneda)}.`,
  ].join("\n");
}

export function formatCuentaMoney(value: number | string | null, moneda: MonedaPago) {
  const amount = toNumber(value);
  if (amount === null) return "-";
  const prefix = moneda === "usd" ? "USD" : "$";
  return `${prefix} ${amount.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}
