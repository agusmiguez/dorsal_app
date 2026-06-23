import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { JerseyImage } from "../components/ui/JerseyImage";
import { useDorsalStore } from "../store/useDorsalStore";
import { runScan, isSupabaseConfigured } from "../lib/supabase";
import { randomDemoJersey, demoScanResult } from "../lib/demoData";
import { warmUpModel } from "../lib/clip";

export function ScanPage() {
  const navigate  = useNavigate();
  const fileRef   = useRef<HTMLInputElement>(null);
  const [hint, setHint]       = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg]   = useState("Identificando...");
  const [error, setError]       = useState<string | null>(null);

  const { recentJerseys, setLastScanResult, addRecentJersey } = useDorsalStore();

  // Pre-cargar el modelo CLIP en segundo plano al abrir la pantalla
  useEffect(() => {
    if (isSupabaseConfigured) warmUpModel();
  }, []);

  // Demo mode: no Supabase yet → show a sample result so the whole app is usable.
  function runDemoScan() {
    setScanning(true);
    setError(null);
    setTimeout(() => {
      const jersey = randomDemoJersey();
      setLastScanResult(demoScanResult(jersey));
      addRecentJersey(jersey);
      setScanning(false);
      navigate("/result");
    }, 1800);
  }

  async function handleFile(file: File) {
    if (!isSupabaseConfigured) {
      runDemoScan();
      return;
    }
    setScanning(true);
    setScanMsg("Analizando la imagen...");
    setError(null);
    try {
      const result = await runScan({ imageFile: file, hint: hint.trim() || undefined });
      setLastScanResult({
        scanId:         result.scan.id,
        jersey:         result.jersey,
        vlm:            result.vlm,
        confidence:     result.confidence,
        confidenceBand: result.band,
        alternatives:   result.vlm.alternativas,
        isInCollection: false,
      });
      if (result.jersey) addRecentJersey(result.jersey);
      navigate("/result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al escanear. Probá con otra foto.");
    } finally {
      setScanning(false);
    }
  }

  function handleScanClick() {
    if (!isSupabaseConfigured) {
      runDemoScan();
    } else {
      fileRef.current?.click();
    }
  }

  const corners = [
    { className: "top-4 left-4 border-t-2 border-l-2 rounded-tl" },
    { className: "top-4 right-4 border-t-2 border-r-2 rounded-tr" },
    { className: "bottom-4 left-4 border-b-2 border-l-2 rounded-bl" },
    { className: "bottom-4 right-4 border-b-2 border-r-2 rounded-br" },
  ];

  return (
    <div className="flex flex-col flex-1 px-5 pb-5 overflow-hidden min-h-0">

      {/* Logo + wordmark */}
      <div className="flex items-center justify-center gap-3 py-4">
        <img
          src="/logo.png"
          alt="DORSAL"
          className="w-12 h-12 rounded-xl shrink-0"
        />
        <div className="text-left inline-block">
          <h1 className="text-[26px] font-black tracking-[3px] text-bone leading-none flex items-center">
            <span>D</span>
            <svg width="22" height="22" viewBox="0 0 24 24" className="mx-[3px]" aria-hidden="true">
              <circle cx="12" cy="12" r="9" fill="none" stroke="#C9A24B" strokeWidth="3.5" />
            </svg>
            <span>RSAL</span>
          </h1>
          <p
            className="text-[9px] text-bone-dim uppercase mt-1 w-full"
            style={{ textAlign: "justify", textAlignLast: "justify" }}
          >
            identificador de camisetas
          </p>
        </div>
      </div>

      {/* Viewfinder */}
      <div
        className={`relative flex-1 bg-felt rounded-3xl flex items-center justify-center
          min-h-[220px] max-h-[320px] overflow-hidden cursor-pointer transition-all
          ${scanning ? "border border-brass/40" : "border border-brass/10"}
          ${!scanning ? "hover:border-brass/30" : ""}`}
        onClick={() => !scanning && handleScanClick()}
      >
        {/* Corners */}
        {corners.map((c, i) => (
          <span
            key={i}
            className={`absolute w-5 h-5 border-brass pointer-events-none ${c.className}`}
          />
        ))}

        {/* Idle state */}
        {!scanning && (
          <div className="text-center px-6">
            <p className="text-bone-dim text-sm leading-relaxed">
              Tocá para elegir una foto<br />
              o apuntá la cámara a tu camiseta
            </p>
          </div>
        )}

        {/* Scanning state */}
        {scanning && (
          <>
            <div className="absolute left-[12%] right-[12%] h-[2px] bg-brass animate-sweep opacity-85" />
            <p className="absolute bottom-4 text-[10px] text-brass tracking-[3px] uppercase font-semibold animate-blink">
              {scanMsg}
            </p>
          </>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      {/* Hint */}
      <input
        value={hint}
        onChange={(e) => setHint(e.target.value)}
        placeholder="Pista opcional: equipo, año, liga..."
        className="mt-3 w-full bg-felt border border-brass/10 rounded-xl px-4 py-3 text-bone
          text-sm placeholder-bone-faint outline-none focus:border-brass/30 transition-colors"
      />

      {/* Error */}
      {error && (
        <p className="mt-2 text-sm text-alert text-center">{error}</p>
      )}

      {/* Scan button */}
      <button
        disabled={scanning}
        onClick={() => !scanning && handleScanClick()}
        className={`mt-3 w-full py-4 rounded-xl text-sm font-bold tracking-widest uppercase
          transition-all active:scale-[0.97]
          ${scanning
            ? "bg-brass/15 text-brass border border-brass/30 cursor-not-allowed"
            : "bg-brass text-turf hover:bg-brass-light"
          }`}
      >
        {scanning ? "Escaneando..." : "Escanear camiseta"}
      </button>

      {/* Recents */}
      {recentJerseys.length > 0 && (
        <div className="mt-5">
          <p className="text-[9px] text-bone-dim tracking-[2px] uppercase font-semibold mb-2">
            Recientes
          </p>
          <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
            {recentJerseys.slice(0, 6).map((j) => (
              <button
                key={j.id}
                onClick={() => {
                  setLastScanResult(demoScanResult(j));
                  navigate("/result");
                }}
                className="flex flex-col items-center gap-1 min-w-[54px] active:scale-95 transition-transform"
              >
                <JerseyImage jersey={j} className="w-12 h-14" fallbackSize="text-lg" />
                <span className="text-[9px] text-bone-dim text-center leading-tight max-w-[54px] truncate">
                  {j.club ?? j.national_team}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
