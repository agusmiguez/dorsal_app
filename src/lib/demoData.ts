import type { Jersey, ScanResult, VLMResult } from "../domain/types";

const now = new Date().toISOString();

/** Sample catalog jerseys for demo mode (when Supabase isn't configured yet). */
export const DEMO_JERSEYS: Jersey[] = [
  {
    id: "demo-1", club: "AC Milan", national_team: null, season: "2002/03",
    kit_type: "home", manufacturer: "adidas", sponsor: "Opel",
    league_or_country: "Serie A", crest_variant: null,
    primary_colors: ["#CC0000", "#111111"],
    design_notes: "Rayas verticales rojas y negras con ribete dorado. La camiseta más icónica del rossonero de principios de los 2000.",
    titles: ["Champions League 2002/03"],
    iconic_players: ["Shevchenko", "Kaká", "Maldini", "Pirlo"],
    rarity: null, source: "verified", created_at: now, updated_at: now,
  },
  {
    id: "demo-2", club: null, national_team: "Argentina", season: "1998",
    kit_type: "away", manufacturer: "adidas", sponsor: null,
    league_or_country: "Selección", crest_variant: null,
    primary_colors: ["#F5F5F5", "#74ACDF"],
    design_notes: "Blanca con banda diagonal celeste. Copa del Mundo Francia '98.",
    titles: [],
    iconic_players: ["Batistuta", "Ortega", "Verón"],
    rarity: null, source: "verified", created_at: now, updated_at: now,
  },
  {
    id: "demo-3", club: "Boca Juniors", national_team: null, season: "2001/02",
    kit_type: "home", manufacturer: "Nike", sponsor: "Pepsi",
    league_or_country: "Liga Argentina", crest_variant: null,
    primary_colors: ["#003087", "#FFCC00"],
    design_notes: "Azul con franja horizontal dorada. La camiseta símbolo de Riquelme y la Copa Libertadores 2001.",
    titles: ["Copa Libertadores 2001", "Intercontinental 2000"],
    iconic_players: ["Riquelme", "Palermo", "Bermúdez", "Abbondanzieri"],
    rarity: null, source: "verified", created_at: now, updated_at: now,
  },
  {
    id: "demo-4", club: "Real Madrid", national_team: null, season: "1999/00",
    kit_type: "home", manufacturer: "adidas", sponsor: "Teka",
    league_or_country: "La Liga", crest_variant: null,
    primary_colors: ["#F7F7F7", "#00529F"],
    design_notes: "Blanca clásica con sponsor Teka. El año de la Séptima Champions.",
    titles: ["Champions League 1999/00"],
    iconic_players: ["Figo", "Raúl", "Roberto Carlos", "Hierro"],
    rarity: null, source: "verified", created_at: now, updated_at: now,
  },
];

const CONF: Record<string, number> = {
  "demo-1": 88, "demo-2": 57, "demo-3": 95, "demo-4": 73,
};

/** Build a fake ScanResult from a demo jersey, mimicking the real pipeline output. */
export function demoScanResult(jersey: Jersey): ScanResult {
  const confidence = CONF[jersey.id] ?? 80;
  const team = jersey.club ?? jersey.national_team ?? "Desconocido";
  const vlm: VLMResult = {
    match_id:       jersey.id,
    es_camiseta:    true,
    equipo:         team,
    tipo:           jersey.kit_type,
    temporada:      jersey.season,
    rango_estimado: jersey.season,
    marca:          jersey.manufacturer ?? "",
    sponsor:        jersey.sponsor ?? "",
    liga_o_pais:    jersey.league_or_country ?? "",
    confianza:      confidence,
    detalles:       jersey.design_notes ?? "",
    pistas_usadas:  ["escudo", "colores", "sponsor"],
    limitaciones:   "",
    alternativas:   [],
  };
  return {
    scanId:         `demo-scan-${Date.now()}`,
    jersey,
    vlm,
    confidence,
    confidenceBand: confidence >= 70 ? "high" : confidence >= 40 ? "medium" : "low",
    alternatives:   [],
    isInCollection: false,
  };
}

/** Pick a random demo jersey — used when tapping "scan" in demo mode. */
export function randomDemoJersey(): Jersey {
  return DEMO_JERSEYS[Math.floor(Math.random() * DEMO_JERSEYS.length)];
}
