// DORSAL — Domain types
// Mirrors the Supabase schema 1:1. Keep this as the single source of truth.

export type KitType =
  | "home" | "away" | "third"
  | "goalkeeper" | "special" | "training" | "unknown";

export type Provenance = "verified" | "user_confirmed" | "model_estimated";

/**
 * Procedencia por-campo (columna `provenance` jsonb).
 * Cada clave es un campo del jersey; el valor, cómo se obtuvo ese dato.
 * Ausencia de una clave = se asume "verified" (el default del catálogo).
 * Hoy en la DB solo aparece, p.ej., { iconic_players: "model_estimated" }.
 */
export type FieldProvenance = Partial<Record<keyof Jersey, Provenance>>;

// ── Catalog ──────────────────────────────────────────────────────────────────

export interface Jersey {
  id: string;                   // UUID
  club:           string | null;
  national_team:  string | null;
  season:         string;       // e.g. "2001/02" or "1998"
  kit_type:       KitType;
  manufacturer:   string | null;
  sponsor:        string | null;
  league_or_country: string | null;
  crest_variant:  string | null;
  primary_colors: string[];
  design_notes:   string | null;
  titles:         string[];     // títulos ganados con esta camiseta, ej. ["Champions League 2002/03"]
  iconic_players: string[];     // jugadores icónicos, ej. ["Shevchenko", "Maldini"]
  rarity:         string | null;
  source:         Provenance;
  provenance:     FieldProvenance | null;  // procedencia por-campo (jsonb); null = todo verified
  created_at:     string;       // ISO timestamp
  updated_at:     string;
  // Derived / joined:
  images?:        JerseyImage[];
}

export interface JerseyImage {
  id:           string;
  jersey_id:    string;
  storage_path: string;  // Supabase Storage key
  view:         "front" | "back" | "label" | "detail";
  is_primary:   boolean;
  created_at:   string;
}

// ── Scanning ─────────────────────────────────────────────────────────────────

/** The raw JSON the VLM returns — stored in scan.raw_result */
export interface VLMResult {
  match_id:       string | null;
  es_camiseta:    boolean;
  equipo:         string;
  tipo:           string;
  temporada:      string;
  rango_estimado: string;
  marca:          string;
  sponsor:        string;
  liga_o_pais:    string;
  confianza:      number;         // 0–100
  detalles:       string;
  pistas_usadas:  string[];
  limitaciones:   string;
  alternativas:   VLMAlternative[];
}

export interface VLMAlternative {
  match_id:   string | null;
  equipo:     string;
  temporada:  string;
  confianza:  number;
}

export interface Scan {
  id:              string;
  user_id:         string | null;
  image_path:      string;
  matched_jersey:  string | null;  // jersey.id
  confidence:      number | null;  // 0–100
  season_estimate: string | null;
  alternatives:    VLMAlternative[];
  raw_result:      VLMResult | null;
  user_hint:       string | null;
  created_at:      string;
}

// ── Collection ────────────────────────────────────────────────────────────────

export interface CollectionItem {
  id:        string;
  user_id:   string;
  jersey_id: string | null;
  scan_id:   string | null;
  notes:     string | null;
  saved_at:  string;
  // Joined:
  jersey?:   Jersey;
  scan?:     Scan;
}

// ── UI / View models ──────────────────────────────────────────────────────────

/** What the Result screen displays — assembled from Scan + Jersey + VLMResult */
export interface ScanResult {
  scanId:          string;
  jersey:          Jersey | null;       // null if no catalog match
  vlm:             VLMResult;
  confidence:      number;              // 0–100
  confidenceBand:  "high" | "medium" | "low";
  alternatives:    VLMAlternative[];
  isInCollection:  boolean;
}

export type ConfidenceBand = "high" | "medium" | "low";

export function getConfidenceBand(score: number): ConfidenceBand {
  if (score >= 70) return "high";
  if (score >= 40) return "medium";
  return "low";
}

// ── Convenience helpers ───────────────────────────────────────────────────────

export const KIT_LABEL: Record<KitType, string> = {
  home:       "Local",
  away:       "Visitante",
  third:      "Tercera",
  goalkeeper: "Arquero",
  special:    "Especial",
  training:   "Entrenamiento",
  unknown:    "Desconocido",
};

export function jerseyDisplayName(jersey: Jersey): string {
  const team = jersey.club ?? jersey.national_team ?? "Desconocido";
  return `${team} ${jersey.season}`;
}
