import { useNavigate } from "react-router-dom";
import { useDorsalStore } from "../store/useDorsalStore";
import { saveToCollection, jerseySignedUrl } from "../lib/supabase";
import { KIT_LABEL, getConfidenceBand } from "../domain/types";
import type { ConfidenceBand } from "../domain/types";
import { useState, useEffect } from "react";
import { JerseyImage } from "../components/ui/JerseyImage";

const CONF_STYLES: Record<ConfidenceBand, { color: string; bg: string; border: string; label: string }> = {
  high:   { color: "text-mint",  bg: "bg-mint/10",  border: "border-mint/20",  label: "Alta"  },
  medium: { color: "text-brass", bg: "bg-brass/10", border: "border-brass/20", label: "Media" },
  low:    { color: "text-alert", bg: "bg-alert/10", border: "border-alert/20", label: "Baja"  },
};

// primary_colors guarda nombres en inglés (del barrido k-means). Los mapeamos a
// hex para el acento de la ficha y los swatches. Fuera de tokens de Tailwind a
// propósito: son colores de dato, no de marca, así que van inline.
const COLOR_HEX: Record<string, string> = {
  white:     "#EFE9DA",
  black:     "#1A1A1A",
  red:       "#D7373B",
  blue:      "#2D6CDF",
  gray:      "#8A8A8A",
  gold:      "#C9A24B",
  navy:      "#1E2A4A",
  yellow:    "#E8C547",
  "sky blue":"#5BB8E8",
  maroon:    "#7A1F2B",
  green:     "#2E9E5B",
  pink:      "#E48FB4",
  orange:    "#E07A2F",
  purple:    "#7A4FA3",
};

/** Color de acento de la ficha: primer color del catálogo, con fallback al brass. */
function accentFor(colors: string[] | undefined): string {
  const first = colors?.[0]?.toLowerCase();
  return (first && COLOR_HEX[first]) || "#C9A24B";
}

/** Etiqueta legible para un color del catálogo. */
const COLOR_LABEL: Record<string, string> = {
  white: "Blanco", black: "Negro", red: "Rojo", blue: "Azul", gray: "Gris",
  gold: "Dorado", navy: "Azul marino", yellow: "Amarillo", "sky blue": "Celeste",
  maroon: "Granate", green: "Verde", pink: "Rosa", orange: "Naranja", purple: "Violeta",
};

/** true si un campo del jersey está marcado como estimado por un modelo. */
function isEstimated(jersey: { provenance?: Record<string, string> | null }, field: string): boolean {
  return jersey.provenance?.[field] === "model_estimated";
}

export function ResultPage() {
  const navigate     = useNavigate();
  const { lastScanResult, addToCollection } = useDorsalStore();
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);

  if (!lastScanResult) {
    navigate("/scan");
    return null;
  }

  const { jersey, vlm, confidence, confidenceBand, alternatives, scanId } = lastScanResult;
  const cs = CONF_STYLES[confidenceBand];
  const team = jersey?.club ?? jersey?.national_team ?? vlm.equipo;

  async function handleSave() {
    if (!jersey || saved || saving) return;
    setSaving(true);
    try {
      // In production: get real userId from Supabase auth
      const item = await saveToCollection(jersey.id, scanId, "anonymous");
      addToCollection(item);
      setSaved(true);
    } catch {
      // Optimistic fallback for demo
      addToCollection({
        id:        crypto.randomUUID(),
        user_id:   "anonymous",
        jersey_id: jersey.id,
        scan_id:   scanId,
        notes:     null,
        saved_at:  new Date().toISOString(),
        jersey,
      });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  // "None of these" path
  if (!vlm.es_camiseta) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-5 gap-4 text-center animate-fadeUp">
        <p className="text-4xl">🤔</p>
        <h2 className="text-bone text-xl font-bold">No parece una camiseta</h2>
        <p className="text-bone-dim text-sm leading-relaxed max-w-[260px]">
          Probá con una foto más clara, en buena luz y con la camiseta bien visible.
        </p>
        <button
          onClick={() => navigate("/scan")}
          className="mt-2 bg-brass text-turf font-bold py-3 px-8 rounded-xl text-sm tracking-widest uppercase"
        >
          Intentar de nuevo
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 animate-fadeUp">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-3 shrink-0">
        <button onClick={() => navigate("/scan")} className="text-bone text-sm flex items-center gap-1">
          ← <span className="text-[10px] text-bone-dim tracking-[2px] uppercase font-semibold">Resultado</span>
        </button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto min-h-0 px-5 pb-5 space-y-2.5">

        {/* Hero card */}
        <div
          className="bg-felt rounded-2xl p-5 border border-brass/10 flex justify-between items-center gap-4 border-l-4"
          style={{ borderLeftColor: accentFor(jersey?.primary_colors) }}
        >
          <div className="flex-1 min-w-0">
            <p className="text-[9px] text-bone-dim tracking-[2px] uppercase font-semibold mb-1">
              {jersey ? KIT_LABEL[jersey.kit_type] : vlm.tipo} · {jersey?.league_or_country ?? vlm.liga_o_pais}
            </p>
            <h2 className="text-[22px] font-black text-bone leading-tight truncate">{team}</h2>
            <p className="text-lg font-bold text-brass mt-0.5 mb-3">
              {jersey?.season ?? (vlm.rango_estimado || vlm.temporada)}
            </p>
            <div className="flex flex-wrap gap-1.5 items-center">
              {(jersey?.manufacturer ?? vlm.marca) && (
                <Chip>{jersey?.manufacturer ?? vlm.marca}</Chip>
              )}
              {(jersey?.sponsor ?? vlm.sponsor) && (
                <Chip>{jersey?.sponsor ?? vlm.sponsor}</Chip>
              )}
              {/* Swatches de colores dominantes del catálogo */}
              {jersey && jersey.primary_colors.length > 0 && (
                <span className="flex items-center gap-1 ml-0.5">
                  {jersey.primary_colors.slice(0, 4).map((c) => {
                    const key = c.toLowerCase();
                    return (
                      <span
                        key={c}
                        title={COLOR_LABEL[key] ?? c}
                        className="w-3 h-3 rounded-full border border-bone/20 shrink-0"
                        style={{ backgroundColor: COLOR_HEX[key] ?? "#8A8A8A" }}
                      />
                    );
                  })}
                </span>
              )}
            </div>
          </div>
          {/* Jersey photo from catalog, or emoji fallback */}
          <JerseyImage jersey={jersey} className="w-20 h-20" />
        </div>

        {/* Confidence */}
        <div className={`rounded-xl p-4 border flex items-center justify-between ${cs.bg} ${cs.border}`}>
          <div>
            <p className={`text-[9px] tracking-[2px] uppercase font-semibold mb-0.5 ${cs.color}`}>
              Confianza · {cs.label}
            </p>
            <p className={`text-2xl font-black ${cs.color}`}>{confidence}%</p>
          </div>
          <div className="w-24 h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${cs.color.replace("text-", "bg-")}`}
              style={{ width: `${confidence}%` }}
            />
          </div>
        </div>

        {/* Description */}
        {(jersey?.design_notes ?? vlm.detalles) && (
          <InfoCard title="Descripción">
            <p className="text-bone-dim text-[13px] leading-relaxed">
              {jersey?.design_notes ?? vlm.detalles}
            </p>
          </InfoCard>
        )}

        {/* Titles won */}
        {jersey && jersey.titles.length > 0 && (
          <InfoCard title="Títulos ganados">
            {jersey.titles.map((t) => (
              <div key={t} className="flex items-center gap-2 py-0.5">
                <i className="ti ti-trophy text-brass shrink-0" style={{ fontSize: 14 }} aria-hidden />
                <span className="text-bone text-[13px]">{t}</span>
              </div>
            ))}
          </InfoCard>
        )}

        {/* Iconic players */}
        {jersey && jersey.iconic_players.length > 0 && (
          <InfoCard
            title="Jugadores icónicos"
            badge={isEstimated(jersey, "iconic_players") ? <EstimatedPill /> : undefined}
          >
            <div className="flex flex-wrap gap-1.5">
              {jersey.iconic_players.map((p) => (
                <span
                  key={p}
                  className="inline-block px-2.5 py-0.5 rounded-full bg-brass/10 text-brass-light text-[11px] font-medium border border-brass/30"
                >
                  {p}
                </span>
              ))}
            </div>
          </InfoCard>
        )}

        {/* What the model used */}
        {vlm.pistas_usadas.length > 0 && (
          <InfoCard title="Pistas usadas">
            <div className="flex flex-wrap gap-1.5">
              {vlm.pistas_usadas.map((p) => <Chip key={p}>{p}</Chip>)}
            </div>
          </InfoCard>
        )}

        {/* Limitations */}
        {vlm.limitaciones && (
          <InfoCard title="Limitaciones">
            <p className="text-bone-dim text-[13px] leading-relaxed">{vlm.limitaciones}</p>
          </InfoCard>
        )}

        {/* Alternatives */}
        {alternatives.length > 0 && (
          <InfoCard title="Podría ser también">
            {alternatives.map((a, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 py-2 ${i > 0 ? "border-t border-brass/10" : ""}`}
              >
                <AltThumb equipo={a.equipo} temporada={a.temporada} />
                <span className="text-bone-dim text-[13px] flex-1">{a.equipo} {a.temporada}</span>
                <span className={`text-[13px] font-bold ${CONF_STYLES[getConfidenceBand(a.confianza)].color}`}>
                  {a.confianza}%
                </span>
              </div>
            ))}
          </InfoCard>
        )}

        {/* Save */}
        <button
          onClick={handleSave}
          disabled={saved || saving || !jersey}
          className={`w-full py-4 rounded-xl text-[13px] font-bold tracking-wide uppercase
            flex items-center justify-center gap-2 transition-all active:scale-[0.97]
            ${saved
              ? "bg-brass/10 text-brass border border-brass/30 cursor-default"
              : "bg-brass text-turf hover:bg-brass-light"
            }`}
        >
          {saved ? "✓  Guardada en tu vitrina" : "Guardar en vitrina"}
        </button>
      </div>
    </div>
  );
}

function AltThumb({ equipo, temporada }: { equipo: string; temporada: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    // Convención del pipeline: club-en-minúsculas-con-guiones/temporada-con-guiones-home.jpg
    const safeClub = equipo.toLowerCase().replace(/\s+/g, "-");
    const safeSeason = temporada.replace(/\//g, "-");
    const path = `${safeClub}/${safeSeason}-home.jpg`;
    jerseySignedUrl(path).then((u) => { if (alive) setUrl(u); });
    return () => { alive = false; };
  }, [equipo, temporada]);

  if (url && !failed) {
    return (
      <div className="w-10 h-10 bg-white rounded-lg overflow-hidden shrink-0 border border-brass/10">
        <img src={url} alt="" className="w-full h-full object-contain" onError={() => setFailed(true)} />
      </div>
    );
  }
  return (
    <div className="w-10 h-10 bg-felt-mid rounded-lg flex items-center justify-center shrink-0 text-base">
      👕
    </div>
  );
}

function InfoCard({ title, badge, children }: { title: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-felt rounded-xl p-4 border border-brass/10">
      <div className="flex items-center gap-2 mb-2.5">
        <p className="text-[9px] text-bone-dim tracking-[2px] uppercase font-semibold">{title}</p>
        {badge}
      </div>
      {children}
    </div>
  );
}

/** Pill "estimado" para campos marcados como model_estimated en provenance. */
function EstimatedPill() {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-brass/10 text-brass-light text-[8px] tracking-wide uppercase font-semibold border border-brass/30">
      Estimado
    </span>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block px-2.5 py-0.5 rounded-full bg-bone/10 text-bone-dim text-[11px] border border-bone/10">
      {children}
    </span>
  );
}
