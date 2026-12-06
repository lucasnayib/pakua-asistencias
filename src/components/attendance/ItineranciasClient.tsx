"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { StudentCard } from "@/components/students/StudentCard";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { formatDateEs, formatTimeRange } from "@/lib/time";
import { getCurrentLocation } from "@/lib/geolocation-client";
import type {
  ItineranciaCategory,
  ItineranciaPerson,
  ItineranciaPublicActivity,
  ItineranciaPublicResponse,
} from "@/types";

const CATEGORY_LABELS: Record<string, string> = {
  EVALUACION: "Evaluación",
  SEMINARIO: "Seminario",
  CURSO: "Curso",
  COMPENSATORIOS: "Compensatorios",
  CLASES_ESPECIALES: "Clases Especiales",
};

const LOCATION_LABELS: Record<string, string> = {
  CORDOBA: "Córdoba",
  ALTA_GRACIA: "Alta Gracia",
};

type CategoryFilter = ItineranciaCategory | "TODAS";

const CATEGORY_FILTERS: { id: CategoryFilter; label: string }[] = [
  { id: "TODAS", label: "Todas" },
  { id: "CURSO", label: "Curso" },
  { id: "SEMINARIO", label: "Seminario" },
  { id: "EVALUACION", label: "Evaluación" },
  { id: "COMPENSATORIOS", label: "Compensatorios" },
  { id: "CLASES_ESPECIALES", label: "Clases Especiales" },
];

const REFRESH_MS = 30_000;

type ItineranciasClientProps = {
  adminId: string;
};

type PendingRegistration = {
  activity: ItineranciaPublicActivity;
  student: ItineranciaPerson;
};

export function ItineranciasClient({ adminId }: ItineranciasClientProps) {
  const [data, setData] = useState<ItineranciaPublicResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("TODAS");
  const [pending, setPending] = useState<PendingRegistration | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load(isInitial: boolean) {
      if (isInitial) setLoading(true);
      try {
        const res = await fetch(`/api/itinerancias/public?adminId=${adminId}`, { cache: "no-store" });
        const json = await res.json();
        if (!cancelled) setData(json);
      } finally {
        if (isInitial && !cancelled) setLoading(false);
      }
    }

    load(true);
    // Refresca sola cada 30s: esta pantalla suele quedar abierta en el celular del alumno, y si
    // el admin quita una inscripción desde otra pestaña/dispositivo, sin esto seguiría viéndose
    // la lista vieja hasta recargar a mano.
    const interval = setInterval(() => load(false), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [adminId]);

  async function handleConfirm() {
    if (!pending) return;
    setConfirming(true);
    try {
      let location: { latitude: number; longitude: number } | null = null;
      if (pending.activity.requiresLocation) {
        try {
          location = await getCurrentLocation();
        } catch (locationError) {
          toast.error(locationError instanceof Error ? locationError.message : "No se pudo obtener tu ubicación");
          return;
        }
      }
      const res = await fetch("/api/itinerancias/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityId: pending.activity.id,
          studentId: pending.student.id,
          ...(location ? { latitude: location.latitude, longitude: location.longitude } : {}),
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(body.error ?? "No se pudo registrar la inscripción");
        return;
      }
      const registeredActivityIds: string[] = body.registeredActivityIds ?? [pending.activity.id];
      setData((current) => {
        if (!current) return current;
        return {
          ...current,
          activities: current.activities.map((a) =>
            registeredActivityIds.includes(a.id)
              ? { ...a, registeredStudentIds: [...a.registeredStudentIds, pending.student.id] }
              : a
          ),
        };
      });
      toast.success(
        registeredActivityIds.length > 1
          ? `Inscripción confirmada: ${pending.student.firstName} ${pending.student.lastName} (en las ${registeredActivityIds.length} actividades "${pending.activity.title}")`
          : `Inscripción confirmada: ${pending.student.firstName} ${pending.student.lastName}`
      );
      setPending(null);
    } finally {
      setConfirming(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
        <Spinner className="h-4 w-4" /> Cargando…
      </div>
    );
  }

  const allActivities = data?.activities ?? [];
  const students = data?.students ?? [];
  const activities =
    categoryFilter === "TODAS" ? allActivities : allActivities.filter((a) => a.category === categoryFilter);

  const query = search.trim().toLowerCase();
  const matches =
    query.length === 0
      ? []
      : students.filter((s) => `${s.firstName} ${s.lastName}`.toLowerCase().includes(query));

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 p-4 sm:p-6">
        <div>
          <h1 className="text-2xl font-semibold">Itinerancias</h1>
          <p className="text-sm text-muted-foreground">
            Buscá tu nombre y tocalo en la actividad a la que querés anotarte. La inscripción es
            definitiva: no se puede deshacer sola.
          </p>
        </div>

        <Input
          label="Buscar mi nombre"
          placeholder="Nombre o apellido…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />

        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategoryFilter(f.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                categoryFilter === f.id
                  ? "bg-accent text-accent-foreground"
                  : "bg-surface-2 text-foreground hover:bg-surface-2/80"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {allActivities.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Todavía no hay actividades publicadas.
          </p>
        ) : activities.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No hay actividades de esta categoría.
          </p>
        ) : query.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Escribí tu nombre arriba para buscarte y anotarte a una actividad.
          </p>
        ) : matches.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No encontramos a nadie con ese nombre.
          </p>
        ) : (
          activities.map((activity) => (
            <Card key={activity.id} className="flex flex-col gap-4 p-4 sm:p-6">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-semibold">{activity.title}</h2>
                  <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-xs">
                    {CATEGORY_LABELS[activity.category] ?? activity.category}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatDateEs(activity.date)} · {formatTimeRange(activity.startTime, activity.endTime)}
                  {activity.location && <> · {LOCATION_LABELS[activity.location] ?? activity.location}</>}
                </p>
                {activity.description && <p className="mt-1 text-sm">{activity.description}</p>}
              </div>

              {(() => {
                // Como la inscripción no se puede deshacer, un alumno ya anotado no tiene nada
                // para hacer acá — en vez de mostrarlo deshabilitado ocupando lugar, se saca de
                // la vista para dejarle el espacio a los que todavía no se anotaron.
                const pendingMatches = matches.filter((s) => !activity.registeredStudentIds.includes(s.id));
                if (pendingMatches.length === 0) {
                  return (
                    <p className="text-sm text-muted-foreground">
                      {matches.length === 1
                        ? "Ya estás inscripto/a en esta actividad."
                        : "Ya están todos inscriptos en esta actividad."}
                    </p>
                  );
                }
                return (
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {pendingMatches.map((student) => (
                      <StudentCard
                        key={student.id}
                        firstName={student.firstName}
                        lastName={student.lastName}
                        photoUrl={student.photoUrl}
                        present={false}
                        onClick={() => setPending({ activity, student })}
                      />
                    ))}
                  </div>
                );
              })()}
            </Card>
          ))
        )}

      <ConfirmDialog
        open={pending !== null}
        title="Confirmar inscripción"
        message={
          pending
            ? `¿Confirmás la inscripción de ${pending.student.firstName} ${pending.student.lastName} a "${pending.activity.title}"? No se puede deshacer.`
            : ""
        }
        confirmLabel="Confirmar"
        loading={confirming}
        onConfirm={handleConfirm}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
