"use client";

import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { getLocalNow } from "@/lib/time";
import {
  calcularComparativaMensual,
  calcularKpis,
  desglosePorCategoria,
  formatMoney,
  formatMonth,
  listarMeses,
  totalCategoria,
  totalIngresoPropioCategoria,
  type LedgerRow,
} from "@/lib/aranceles-calc";

// Filas de caja ya normalizadas por el servidor (ver getLedgerRows en aranceles-server.ts).
type ResumenResponse = {
  month: string;
  prevMonth: string | null;
  rows: LedgerRow[];
};

type DeudaRow = {
  studentId: string;
  studentName: string;
  tipoArancelId: string;
  tipoArancelName: string;
  categoria: string;
  mesesAdeudados: number;
  mesesParciales: number;
  montoRestanteParciales: number;
  desde: string;
  meses: string[];
};

/** "1 parcial, falta $7.000" — vacío si no hay meses parciales. */
function detalleParciales(d: DeudaRow): string {
  if (d.mesesParciales === 0) return "";
  const parciales = `${d.mesesParciales} ${d.mesesParciales === 1 ? "parcial" : "parciales"}`;
  return d.montoRestanteParciales > 0 ? `${parciales}, falta ${formatMoney(d.montoRestanteParciales)}` : parciales;
}

// A partir de cuántos meses sin pagar se considera "mora": el contador de meses se pinta de rojo.
const MESES_MORA = 3;

function KpiCard({ label, value, tone }: { label: string; value: string; tone?: "success" | "danger" }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-semibold ${tone === "success" ? "text-success" : tone === "danger" ? "text-danger" : ""}`}>
        {value}
      </p>
    </Card>
  );
}

function DeudaBadge({ meses }: { meses: number }) {
  const enMora = meses >= MESES_MORA;
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
        enMora ? "bg-danger/10 text-danger" : "bg-surface-2 text-muted-foreground"
      }`}
    >
      {meses} {meses === 1 ? "mes" : "meses"}
    </span>
  );
}

export function ResumenTab() {
  const [month, setMonth] = useState(() => getLocalNow().date.slice(0, 7));
  const [mesesConDatos, setMesesConDatos] = useState<string[]>(() => [getLocalNow().date.slice(0, 7)]);
  const [data, setData] = useState<ResumenResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [deuda, setDeuda] = useState<DeudaRow[]>([]);
  const [deudaLoading, setDeudaLoading] = useState(true);
  // Solo se listan los alumnos en mora (3 meses o más); el servidor ya los manda ordenados.
  const deudaEnMora = useMemo(() => deuda.filter((d) => d.mesesAdeudados >= MESES_MORA), [deuda]);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/aranceles/resumen?month=${month}`)
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, [month]);

  // La deuda es "a hoy", no depende del mes elegido arriba — por eso se carga una sola vez,
  // aparte del resto del resumen.
  useEffect(() => {
    setDeudaLoading(true);
    fetch("/api/aranceles/deuda")
      .then((r) => r.json())
      .then((d) => setDeuda(d.deuda ?? []))
      .finally(() => setDeudaLoading(false));
  }, []);

  // Desplegable con los meses que ya tienen algo cargado, en vez de un selector de mes libre
  // donde hay que tipear — mismo criterio y mismo endpoint que el filtro de Gastos e ingresos.
  useEffect(() => {
    fetch("/api/aranceles/movimientos/meses")
      .then((r) => r.json())
      .then((d) => setMesesConDatos(d.meses ?? []))
      .catch(() => {});
  }, []);

  const rows: LedgerRow[] = useMemo(() => data?.rows ?? [], [data]);

  const verTodo = month === "all";
  const rowsThisMonth = useMemo(() => (verTodo ? rows : rows.filter((r) => r.month === month)), [rows, month, verTodo]);
  const kpis = useMemo(() => calcularKpis(rowsThisMonth), [rowsThisMonth]);
  const desgloseIngresos = useMemo(() => desglosePorCategoria(rowsThisMonth, "INGRESO"), [rowsThisMonth]);
  const desgloseEgresos = useMemo(() => desglosePorCategoria(rowsThisMonth, "EGRESO"), [rowsThisMonth]);
  const totalFederacion = useMemo(() => totalCategoria(rowsThisMonth, "INGRESO", "FEDERACION"), [rowsThisMonth]);
  const totalFederacionPropio = useMemo(
    () => totalIngresoPropioCategoria(rowsThisMonth, "FEDERACION"),
    [rowsThisMonth]
  );
  const comparativa = useMemo(
    () => (data?.prevMonth ? calcularComparativaMensual(rows, data.month, data.prevMonth) : null),
    [rows, data]
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{verTodo ? "Todo" : formatMonth(month)}</h2>
        <Select value={month} onChange={(e) => setMonth(e.target.value)} className="w-48">
          <option value="all">Ver todo</option>
          {mesesConDatos.map((m) => (
            <option key={m} value={m}>
              {formatMonth(m)}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Spinner className="h-4 w-4" /> Cargando…
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard label="Ingresos" value={formatMoney(kpis.ingresosTotales)} tone="success" />
            <KpiCard label="Egresos" value={formatMoney(kpis.egresosTotales)} tone="danger" />
            <KpiCard label="Saldo" value={formatMoney(kpis.saldo)} />
          </div>

          {totalFederacion > 0 && (
            <Card className="p-4 text-sm">
              <p className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">Recaudado para la Federación{verTodo ? "" : " este mes"}</span>
                <span className="font-semibold">{formatMoney(totalFederacion)}</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                <span className="text-xs text-muted-foreground">Le queda a la escuela (ya incluido en &quot;Ingresos&quot;)</span>
                <span className="text-sm font-medium text-success">{formatMoney(totalFederacionPropio)}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">Se le pasa a la Federación</span>
                <span className="text-sm font-medium">{formatMoney(totalFederacion - totalFederacionPropio)}</span>
              </div>
              {totalFederacionPropio === 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Todavía no se cargó el % que le corresponde a la escuela en estos pagos — se está contando como $0.
                </p>
              )}
            </Card>
          )}

          {comparativa && comparativa.egresosAnterior > 0 && (
            <Card className="p-4 text-sm">
              <p className="text-muted-foreground">
                Egresos vs. mes anterior ({formatMonth(data!.prevMonth!)}):{" "}
                <span className={comparativa.diferencia > 0 ? "text-danger" : "text-success"}>
                  {comparativa.diferencia > 0 ? "+" : ""}
                  {formatMoney(comparativa.diferencia)}
                  {comparativa.variacionPorcentual !== null && ` (${comparativa.variacionPorcentual.toFixed(0)}%)`}
                </span>
              </p>
            </Card>
          )}

          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Cuotas y federación atrasadas (a hoy)
            </h3>

            {deudaLoading ? (
              <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
                <Spinner className="h-4 w-4" /> Cargando…
              </div>
            ) : (
              <>
                {deudaEnMora.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nadie debe {MESES_MORA} meses o más.
                  </p>
                ) : (
                  <ul className="flex flex-col divide-y divide-border rounded-xl border border-border text-sm">
                    {deudaEnMora.map((d) => (
                      <li
                        key={`${d.studentId}:${d.tipoArancelId}`}
                        className="flex items-center justify-between gap-2 p-3"
                      >
                        <div>
                          <p className="font-medium">{d.studentName}</p>
                          <p className="text-xs text-muted-foreground">
                            {d.tipoArancelName} · debe {listarMeses(d.meses)}
                            {d.mesesParciales > 0 && ` · ${detalleParciales(d)}`}
                          </p>
                        </div>
                        <DeudaBadge meses={d.mesesAdeudados} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section className="flex flex-col gap-2">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Ingresos por categoría
              </h3>
              {desgloseIngresos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin ingresos{verTodo ? " registrados" : " este mes"}.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-border rounded-xl border border-border text-sm">
                  {desgloseIngresos.map((d) => (
                    <li key={d.categoria} className="flex items-center justify-between p-3">
                      <span>{d.categoria}</span>
                      <span className="font-medium text-success">{formatMoney(d.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="flex flex-col gap-2">
              <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Egresos por categoría
              </h3>
              {desgloseEgresos.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin egresos{verTodo ? " registrados" : " este mes"}.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-border rounded-xl border border-border text-sm">
                  {desgloseEgresos.map((d) => (
                    <li key={d.categoria} className="flex items-center justify-between p-3">
                      <span>{d.categoria}</span>
                      <span className="font-medium text-danger">{formatMoney(d.total)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
