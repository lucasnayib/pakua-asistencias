import { describe, expect, it } from "vitest";
import {
  calcularKpis,
  calcularMontoCuota,
  listarMeses,
  ordenarDeudas,
  detalleEntregas,
  entregaToLedgerRow,
  estadoCuota,
  mesDeCobro,
  montoRestante,
  porcentajeAcumulado,
  previousMonth,
  rangoMesArgentina,
} from "@/lib/aranceles-calc";

describe("estadoCuota", () => {
  it("sin pago es Adeudada", () => {
    expect(estadoCuota(null)).toBe("ADEUDADA");
    expect(estadoCuota(undefined)).toBe("ADEUDADA");
  });

  it("un pago completo es Pagada y uno sin completar es Parcial", () => {
    expect(estadoCuota({ pagoCompletado: true })).toBe("PAGADA");
    expect(estadoCuota({ pagoCompletado: false })).toBe("PARCIAL");
  });
});

describe("calcularMontoCuota (regla de 3)", () => {
  it("$3.000 que son el 30% → cuota de $10.000", () => {
    expect(calcularMontoCuota(3000, 30)).toBe(10000);
  });

  it("redondea al peso más cercano", () => {
    // 2500 * 100 / 33 = 7575,75…
    expect(calcularMontoCuota(2500, 33)).toBe(7576);
  });
});

describe("montoRestante", () => {
  it("Parcial: valor de la cuota menos lo cobrado", () => {
    expect(montoRestante({ amount: 3000, montoCuota: 10000, pagoCompletado: false })).toBe(7000);
  });

  it("Parcial con dos entregas que todavía no cubren la cuota", () => {
    expect(montoRestante({ amount: 3000 + 4000, montoCuota: 10000, pagoCompletado: false })).toBe(3000);
  });

  it("Pagada es 0 aunque el admin la haya dado por completa con menos plata", () => {
    expect(montoRestante({ amount: 7000, montoCuota: 10000, pagoCompletado: true })).toBe(0);
  });

  it("si pagaron de más no queda negativo", () => {
    expect(montoRestante({ amount: 12000, montoCuota: 10000, pagoCompletado: false })).toBe(0);
  });

  it("Adeudada no tiene monto: no hay de dónde sacar el valor de la cuota", () => {
    expect(montoRestante(null)).toBeNull();
  });
});

describe("porcentajeAcumulado", () => {
  it("devuelve null si el pago nunca fue parcial", () => {
    expect(porcentajeAcumulado(null, 5000)).toBeNull();
  });

  it("redondea el % cobrado", () => {
    expect(porcentajeAcumulado(10000, 3333)).toBe(33);
  });
});

describe("detalleEntregas (lo que muestra el recibo)", () => {
  it("numera en orden de cobro con el % acumulado y la fecha en hora de Argentina", () => {
    const detalle = detalleEntregas(10000, [
      // cargadas desordenadas a propósito
      { amount: 7000, paidAt: "2026-12-03T12:00:00.000Z" },
      { amount: 3000, paidAt: "2026-11-15T12:00:00.000Z" },
    ]);
    expect(detalle).toEqual([
      { numero: 1, amount: 3000, fecha: "2026-11-15", porcentajeAcumulado: 30 },
      { numero: 2, amount: 7000, fecha: "2026-12-03", porcentajeAcumulado: 100 },
    ]);
  });
});

describe("mes de cobro y caja del mes", () => {
  it("usa la hora de Argentina: el 1/12 a las 01:00 UTC todavía es noviembre", () => {
    expect(mesDeCobro("2026-12-01T01:00:00.000Z")).toBe("2026-11");
    expect(mesDeCobro("2026-12-01T03:00:00.000Z")).toBe("2026-12");
  });

  it("rangoMesArgentina cubre el mes entero en hora de Argentina", () => {
    const { gte, lt } = rangoMesArgentina("2026-12");
    expect(gte.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(lt.toISOString()).toBe("2027-01-01T03:00:00.000Z");
  });

  it("previousMonth cruza el año", () => {
    expect(previousMonth("2027-01")).toBe("2026-12");
  });

  it("una cuota de noviembre pagada en dos meses suma cada entrega en su mes", () => {
    const pago = { escuelaPorcentaje: null, tipoArancel: { name: "Arte Marcial", categoria: "CUOTAS" } };
    const rows = [
      entregaToLedgerRow({ amount: 3000, paidAt: "2026-11-15T12:00:00.000Z" }, pago),
      entregaToLedgerRow({ amount: 7000, paidAt: "2026-12-03T12:00:00.000Z" }, pago),
    ];
    expect(calcularKpis(rows.filter((r) => r.month === "2026-11")).ingresosTotales).toBe(3000);
    expect(calcularKpis(rows.filter((r) => r.month === "2026-12")).ingresosTotales).toBe(7000);
  });
});

describe("ordenarDeudas", () => {
  const fila = (studentName: string, tipoArancelName: string, mesesAdeudados: number) => ({
    studentName,
    tipoArancelName,
    mesesAdeudados,
  });

  it("de mayor a menor cantidad de meses, aunque sean del mismo alumno", () => {
    const rows = [
      fila("Bravo, Beto", "Yoga", 2),
      fila("Álvarez, Ana", "Taichi", 3),
      fila("Bravo, Beto", "Taichi", 5),
      fila("Castro, Caro", "Yoga", 1),
    ];
    expect(ordenarDeudas(rows).map((r) => r.mesesAdeudados)).toEqual([5, 3, 2, 1]);
  });

  it("a igual cantidad de meses, por apellido y después por actividad", () => {
    const rows = [fila("Zárate, Zoe", "Yoga", 3), fila("Álvarez, Ana", "Yoga", 3), fila("Álvarez, Ana", "Taichi", 3)];
    expect(ordenarDeudas(rows).map((r) => `${r.studentName} ${r.tipoArancelName}`)).toEqual([
      "Álvarez, Ana Taichi",
      "Álvarez, Ana Yoga",
      "Zárate, Zoe Yoga",
    ]);
  });
});

describe("listarMeses", () => {
  it("nombra cada mes y pone el año una vez por año", () => {
    expect(listarMeses(["2026-10", "2026-11", "2026-12"])).toBe("Octubre, Noviembre y Diciembre 2026");
    expect(listarMeses(["2026-12", "2027-01"])).toBe("Diciembre 2026 y Enero 2027");
    expect(listarMeses(["2026-12"])).toBe("Diciembre 2026");
  });
});
