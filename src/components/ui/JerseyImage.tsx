import { useState, useEffect } from "react";
import { jerseySignedUrl } from "../../lib/supabase";
import type { Jersey } from "../../domain/types";

interface JerseyImageProps {
  jersey: Jersey | null | undefined;
  /** Tailwind size classes, e.g. "w-20 h-20" */
  className?: string;
  /** Emoji/icon size when no image */
  fallbackSize?: string;
  /** Sin fondo blanco ni borde (para usar dentro de un contenedor que ya es blanco) */
  plain?: boolean;
}

/** Extrae el storage_path primario de un jersey (viene del join jersey_image) */
function getPrimaryPath(jersey: Jersey | null | undefined): string | null {
  const images = (jersey as unknown as {
    jersey_image?: { storage_path: string; is_primary: boolean }[];
    images?: { storage_path: string; is_primary: boolean }[];
  });
  const arr = images?.jersey_image ?? images?.images;
  if (!arr || arr.length === 0) return null;
  const primary = arr.find((i) => i.is_primary) ?? arr[0];
  return primary?.storage_path ?? null;
}

/**
 * Muestra la foto de la camiseta desde el Storage (signed URL).
 * Si no hay foto, muestra un emoji de fallback.
 */
export function JerseyImage({ jersey, className = "w-20 h-20", fallbackSize = "text-3xl", plain = false }: JerseyImageProps) {
  const path = getPrimaryPath(jersey);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setUrl(null);
    if (path) {
      jerseySignedUrl(path).then((u) => { if (alive) setUrl(u); });
    }
    return () => { alive = false; };
  }, [path]);

  const wrap = plain
    ? "overflow-hidden shrink-0"
    : "bg-white rounded-xl border border-brass/10 overflow-hidden shrink-0";
  const fallbackWrap = plain
    ? "flex items-center justify-center shrink-0"
    : "bg-felt-mid rounded-xl border border-brass/10 flex items-center justify-center shrink-0";

  if (url && !failed) {
    return (
      <div className={`${className} ${wrap}`}>
        <img
          src={url}
          alt="Camiseta"
          className="w-full h-full object-contain"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className={`${className} ${fallbackWrap} ${fallbackSize}`}>
      👕
    </div>
  );
}
