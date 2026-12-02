"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { DatePicker } from "@/components/ui/DatePicker";
import { Switch } from "@/components/ui/Switch";
import { formatMoney } from "@/lib/aranceles-calc";
import { getLocalNow } from "@/lib/time";

export type EntregaInput = { monto: number; date: string; completa: boolean };

type AgregarEntregaDialogProps = {
  open: boolean;
  concepto?: string;
  /** Lo ya cobrado hasta ahora (suma de las entregas anteriores). */
  amount?: number;
  /** Valor total de la cuota, fijado por la primera entrega (ver calcularMontoCuota). */
  montoCuota?: number | null;
  /** Lo que falta según ese valor (ver montoRestante). */
  montoRestante?: number | null;
  onClose: () => void;
  onSaved: () => void;
  onSubmit: (entrega: EntregaInput) => Promise<{ ok: boolean; error?: string }>;
};

// Agrega una entrega a una cuota Parcial: el monto viene completado con lo que falta, y la
// casilla "Este pago completa la cuota" se marca sola si el monto lo cubre. El admin puede
// cambiar las dos cosas: si marca la casilla aunque falte plata, la cuota queda Pagada y la
// diferencia se perdona; si la deja sin marcar, la cuota sigue Parcial y admite más entregas.
export function AgregarEntregaDialog({
  open,
  concepto,
  amount,
  montoCuota,
  montoRestante,
  onClose,
  onSaved,
  onSubmit,
}: AgregarEntregaDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [monto, setMonto] = useState("");
  const [date, setDate] = useState(() => getLocalNow().date);
  const [completa, setCompleta] = useState(true);
  // Mientras el admin no toque la casilla, sigue al monto (marcada si cubre lo que falta).
  const [completaTocada, setCompletaTocada] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMonto(montoRestante ? String(montoRestante) : "");
      setDate(getLocalNow().date);
      setCompleta(true);
      setCompletaTocada(false);
      setError(null);
    }
  }, [open, montoRestante]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const valor = Math.round(Number(monto));
  const valido = Number.isFinite(valor) && valor > 0;
  const cubreLoQueFalta = valido && montoRestante != null && valor >= montoRestante;
  const completaEfectiva = completaTocada ? completa : montoRestante == null ? completa : cubreLoQueFalta;
  const totalFinal = valido && amount != null ? amount + valor : null;
  const excede = valido && montoRestante != null && valor > montoRestante;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!valido) {
      setError("Completá un monto válido");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await onSubmit({ monto: valor, date, completa: completaEfectiva });
      if (!result.ok) {
        setError(result.error ?? "No se pudo guardar");
        return;
      }
      toast.success(completaEfectiva ? "Entrega cargada: cuota completa" : "Entrega cargada");
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-border bg-surface p-0 text-foreground backdrop:bg-black/50"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6">
        <div>
          <h2 className="text-lg font-semibold">Agregar entrega</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {concepto ? `"${concepto}"` : "Esta cuota"}
            {amount != null && `: ya se cobró ${formatMoney(amount)}`}
            {montoCuota != null && ` de ${formatMoney(montoCuota)}`}
            {montoRestante != null && ` · falta ${formatMoney(montoRestante)}`}.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input
            label="Monto recibido"
            type="number"
            min={1}
            step={1}
            autoFocus
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            required
          />
          <DatePicker label="Fecha" value={date} onChange={setDate} align="right" />
        </div>
        {excede && (
          <p className="text-xs text-warning">Esto supera lo que faltaba ({formatMoney(montoRestante!)}).</p>
        )}
        <Switch
          checked={completaEfectiva}
          onChange={(v) => {
            setCompleta(v);
            setCompletaTocada(true);
          }}
          label="Este pago completa la cuota"
        />
        {completaEfectiva && valido && montoRestante != null && valor < montoRestante && (
          <p className="text-xs text-muted-foreground">
            La cuota queda Pagada y se perdona la diferencia ({formatMoney(montoRestante - valor)}).
          </p>
        )}
        {totalFinal !== null && (
          <p className="text-sm text-muted-foreground">
            Total cobrado: <span className="font-medium text-success">{formatMoney(totalFinal)}</span>
          </p>
        )}
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="mt-1 flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" loading={busy}>
            Guardar
          </Button>
        </div>
      </form>
    </dialog>
  );
}
