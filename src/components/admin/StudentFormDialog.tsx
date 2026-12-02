"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { esSoloGym } from "@/lib/validations";
import { getLocalNow } from "@/lib/time";
import type { StudentListItem } from "@/types";

const TODAY = getLocalNow().date;
const MIN_BIRTH_DATE = `${Number(TODAY.slice(0, 4)) - 120}-01-01`;

type OrientadorOption = { id: string; firstName: string; lastName: string };

type StudentFormDialogProps = {
  open: boolean;
  student: StudentListItem | null;
  orientadores: OrientadorOption[];
  onClose: () => void;
  onSaved: () => void;
};

export function StudentFormDialog({ open, student, orientadores, onClose, onSaved }: StudentFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [formaciones, setFormaciones] = useState<string[]>([]);
  const [formacionInput, setFormacionInput] = useState("");
  const [formacionSuggestions, setFormacionSuggestions] = useState<string[]>([]);
  const [graduacion, setGraduacion] = useState("");
  const [evaluationDate, setEvaluationDate] = useState("");
  const [graduacionDelivered, setGraduacionDelivered] = useState(false);
  const [graduacionDeliveredAt, setGraduacionDeliveredAt] = useState("");
  const [dni, setDni] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [orientadorId, setOrientadorId] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFirstName(student?.firstName ?? "");
      setLastName(student?.lastName ?? "");
      setFormaciones(student?.formaciones ?? []);
      setFormacionInput("");
      setGraduacion(student?.graduacion ?? "");
      setEvaluationDate(student?.evaluationDate ?? "");
      setGraduacionDelivered(student?.graduacionDelivered ?? false);
      setGraduacionDeliveredAt(student?.graduacionDeliveredAt ?? "");
      setDni(student?.dni ?? "");
      setBirthDate(student?.birthDate ?? "");
      setOrientadorId(student?.orientador?.id ?? "");
      setPhoto(null);
      setPreview(student?.photoUrl ?? null);
      setError(null);
    }
  }, [open, student]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Sugerencias para el autocompletado: formaciones que esta escuela ya usó en otros alumnos,
  // para evitar variantes por typo ("Taichi" vs "Tai Chi") sin forzar una lista cerrada.
  useEffect(() => {
    if (!open) return;
    fetch("/api/students/formaciones")
      .then((res) => res.json())
      .then((data) => setFormacionSuggestions(data.formaciones ?? []))
      .catch(() => {});
  }, [open]);

  const isGym = esSoloGym(formaciones);

  function addFormacion(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    setFormaciones((current) => {
      if (current.some((f) => f.toLowerCase() === trimmed.toLowerCase())) return current;
      const next = [...current, trimmed];
      // Al quedar Gym como única formación, graduación y orientador dejan de aplicar — ver
      // esSoloGym. Se limpian acá para no mandar un dato viejo que el formulario ya no muestra.
      if (esSoloGym(next)) {
        setGraduacion("");
        setOrientadorId("");
      }
      return next;
    });
    setFormacionInput("");
  }

  function removeFormacion(value: string) {
    setFormaciones((current) => current.filter((f) => f !== value));
  }

  function handleDniChange(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 9);
    setDni(digits.replace(/\B(?=(\d{3})+(?!\d))/g, "."));
  }

  function handlePhotoChange(file: File | null) {
    setPhoto(file);
    setPreview(file ? URL.createObjectURL(file) : (student?.photoUrl ?? null));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.set("firstName", firstName);
      formData.set("lastName", lastName);
      // "formacionesTouched" le marca a la API que esta lista viene completa, aunque quede
      // vacía — ver nota en /api/students/[id]/route.ts.
      formData.set("formacionesTouched", "1");
      for (const f of formaciones) formData.append("formaciones", f);
      formData.set("graduacion", graduacion);
      formData.set("evaluationDate", evaluationDate);
      formData.set("graduacionDelivered", String(graduacionDelivered));
      formData.set("graduacionDeliveredAt", graduacionDelivered ? graduacionDeliveredAt : "");
      formData.set("dni", dni);
      formData.set("birthDate", birthDate);
      formData.set("orientadorId", orientadorId);
      if (photo) formData.set("photo", photo);

      const res = await fetch(student ? `/api/students/${student.id}` : "/api/students", {
        method: student ? "PATCH" : "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "No se pudo guardar el alumno");
        return;
      }
      toast.success(student ? "Alumno actualizado" : "Alumno creado");
      onSaved();
    } catch {
      setError("Error de conexión");
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(90vw,28rem)] rounded-2xl border border-border bg-surface p-0 text-foreground backdrop:bg-black/50"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6">
        <h2 className="text-lg font-semibold">{student ? "Editar alumno" : "Nuevo alumno"}</h2>

        <div className="flex items-center gap-4">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2">
            {preview ? (
              // No next/image: puede ser un blob: URL de la foto recién elegida (vista previa
              // local, antes de subir), y el optimizador de next/image no puede resolverlo.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Vista previa de la foto del alumno" className="h-full w-full object-cover" />
            ) : (
              <span className="text-xs text-muted-foreground">Sin foto</span>
            )}
          </span>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Fotografía</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              onChange={(e) => handlePhotoChange(e.target.files?.[0] ?? null)}
              className="text-xs"
            />
          </label>
        </div>

        <Input
          label="Nombre"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          required
          maxLength={100}
          pattern="[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ\s'-]*"
          title="Solo letras, espacios, guiones y apóstrofes"
        />
        <Input
          label="Apellido"
          value={lastName}
          onChange={(e) => setLastName(e.target.value)}
          required
          maxLength={100}
          pattern="[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ\s'-]*"
          title="Solo letras, espacios, guiones y apóstrofes"
        />
        <div className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">Formación</span>
          {formaciones.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {formaciones.map((f) => (
                <span
                  key={f}
                  className="flex items-center gap-1.5 rounded-full border border-accent bg-accent/10 px-3 py-1 text-xs font-medium"
                >
                  {f}
                  <button
                    type="button"
                    onClick={() => removeFormacion(f)}
                    aria-label={`Quitar ${f}`}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
          <Input
            list="formacion-suggestions"
            placeholder="Escribí una formación y presioná Enter (ej: Arte Marcial)"
            value={formacionInput}
            onChange={(e) => setFormacionInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addFormacion(formacionInput);
              }
            }}
            onBlur={() => addFormacion(formacionInput)}
            maxLength={60}
          />
          <datalist id="formacion-suggestions">
            {formacionSuggestions
              .filter((s) => !formaciones.some((f) => f.toLowerCase() === s.toLowerCase()))
              .map((s) => (
                <option key={s} value={s} />
              ))}
          </datalist>
          {formaciones.length === 0 && <p className="text-xs text-muted-foreground">Sin especificar</p>}
        </div>
        {!isGym && (
          <>
            <Input
              label="Graduación"
              placeholder='Ej: "Cinto Naranja"'
              value={graduacion}
              onChange={(e) => setGraduacion(e.target.value)}
            />
            <Switch checked={graduacionDelivered} onChange={setGraduacionDelivered} label="Entregado" />
            {graduacionDelivered && (
              <Input
                label="¿Cuándo fue entregado?"
                type="date"
                max={TODAY}
                value={graduacionDeliveredAt}
                onChange={(e) => setGraduacionDeliveredAt(e.target.value)}
                required
              />
            )}
          </>
        )}
        <Input
          label={isGym ? "Fecha de Ingreso" : "¿Cuándo fue Autorizado?"}
          type="date"
          max={TODAY}
          value={evaluationDate}
          onChange={(e) => setEvaluationDate(e.target.value)}
        />
        <Input
          label="D.N.I."
          placeholder="00.000.000"
          value={dni}
          onChange={(e) => handleDniChange(e.target.value)}
        />
        <Input
          label="Fecha de Nacimiento"
          type="date"
          max={TODAY}
          min={MIN_BIRTH_DATE}
          value={birthDate}
          onChange={(e) => setBirthDate(e.target.value)}
        />
        {!isGym && (
          <Select label="Orientador" value={orientadorId} onChange={(e) => setOrientadorId(e.target.value)}>
            <option value="">Sin orientador asignado</option>
            {orientadores.map((o) => (
              <option key={o.id} value={o.id}>
                {o.lastName}, {o.firstName}
              </option>
            ))}
          </Select>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="mt-2 flex justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            Guardar
          </Button>
        </div>
      </form>
    </dialog>
  );
}
