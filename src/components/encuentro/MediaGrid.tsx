"use client";

import { useState } from "react";

export type MediaGridItem = { id: string; kind: "photo" | "video" };

type MediaGridProps = {
  items: MediaGridItem[];
  thumbUrl: (id: string) => string;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onOpenIndex?: (index: number) => void;
};

// La miniatura de video se genera recién al aprobar (ver encuentro-video-transcode.ts), así que
// un video pendiente —o uno aprobado cuya conversión haya fallado— todavía no tiene una: cae acá
// a un ícono simple en vez de un <img> roto.
function VideoPlaceholder() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-surface-2 text-muted-foreground">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
        <rect width="18" height="14" x="3" y="5" rx="2" />
        <path d="m10 9 5 3-5 3Z" fill="currentColor" stroke="none" />
      </svg>
    </div>
  );
}

function Tile({ item, thumbUrl }: { item: MediaGridItem; thumbUrl: (id: string) => string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <VideoPlaceholder />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tamaño dinámico, mismo criterio que PhotoLightbox
    <img src={thumbUrl(item.id)} alt="" className="h-full w-full object-cover" loading="lazy" onError={() => setBroken(true)} />
  );
}

/**
 * Grilla tipo mosaico compartida por la galería pública y las dos grillas del panel
 * (pendientes/aprobados). Fotos y videos usan por igual la miniatura liviana (sharp para
 * fotos, ffmpeg para videos aprobados): antes el video ponía un <video preload="metadata">
 * directo acá, y con varios a la vista el navegador tenía que inicializar varios reproductores
 * a la vez en vez de cargar imágenes chicas — eso era lo que hacía lenta la carga de la grilla.
 * El <video> real queda solo para el visor a pantalla completa (MediaLightbox).
 */
export function MediaGrid({
  items,
  thumbUrl,
  selectable = false,
  selectedIds,
  onToggleSelect,
  onOpenIndex,
}: MediaGridProps) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        No hay nada para mostrar.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {items.map((item, index) => {
        const selected = selectedIds?.has(item.id) ?? false;
        return (
          <div
            key={item.id}
            className="media-tile relative aspect-square overflow-hidden rounded-xl border border-border bg-surface-2"
            style={{ "--item-delay": `${Math.min(index, 20) * 25}ms` } as React.CSSProperties}
          >
            <button
              type="button"
              className="h-full w-full cursor-zoom-in"
              onClick={() => onOpenIndex?.(index)}
              aria-label="Ver en grande"
            >
              <Tile item={item} thumbUrl={thumbUrl} />
              {item.kind === "video" && (
                <span className="absolute bottom-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="6 3 20 12 6 21 6 3" />
                  </svg>
                </span>
              )}
            </button>

            {selectable && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelect?.(item.id);
                }}
                aria-label={selected ? "Quitar selección" : "Seleccionar"}
                className={`absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 transition ${
                  selected ? "border-accent bg-accent text-accent-foreground" : "border-white/80 bg-black/30"
                }`}
              >
                {selected && (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
