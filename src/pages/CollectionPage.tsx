import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDorsalStore } from "../store/useDorsalStore";
import { KIT_LABEL, jerseyDisplayName } from "../domain/types";
import type { CollectionItem } from "../domain/types";
import { JerseyImage } from "../components/ui/JerseyImage";

// ── Collection screen ─────────────────────────────────────────────────────────

export function CollectionPage() {
  const { collection, selectedCollectionItem, setSelectedCollectionItem } = useDorsalStore();
  const navigate = useNavigate();

  if (selectedCollectionItem) {
    return <DetailView item={selectedCollectionItem} onBack={() => setSelectedCollectionItem(null)} />;
  }

  if (collection.length === 0) {
    return (
      <div className="flex-1 flex flex-col px-5">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center">
          <span className="text-5xl opacity-20">👕</span>
          <p className="text-bone font-bold text-base">Tu vitrina está vacía</p>
          <p className="text-bone-dim text-sm">Escaneá camisetas y guardalas acá</p>
          <button
            onClick={() => navigate("/")}
            className="mt-3 bg-brass text-turf font-bold py-2.5 px-6 rounded-xl text-sm tracking-widest uppercase"
          >
            Ir a escanear
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col px-5 overflow-hidden min-h-0">
      <Header count={collection.length} />
      <div
        className="flex-1 overflow-y-auto min-h-0 pb-5"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <div className="grid grid-cols-2 gap-3">
          {collection.map((item) => (
            <JerseyCard key={item.id} item={item} onClick={() => setSelectedCollectionItem(item)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function Header({ count }: { count?: number }) {
  return (
    <div className="py-3 mb-1 shrink-0">
      <h2 className="text-[20px] font-black text-bone">Mi Vitrina</h2>
      <p className="text-bone-dim text-[13px]">
        {count !== undefined ? `${count} camiseta${count !== 1 ? "s" : ""}` : ""}
      </p>
    </div>
  );
}

function JerseyCard({ item, onClick }: { item: CollectionItem; onClick: () => void }) {
  const j = item.jersey;
  return (
    <button
      onClick={onClick}
      className="bg-felt rounded-2xl border border-brass/10 overflow-hidden flex flex-col text-left
        active:scale-[0.97] transition-transform"
    >
      {/* Foto: altura fija, fondo blanco, camiseta centrada */}
      <div className="h-32 bg-white flex items-center justify-center">
        <JerseyImage jersey={j} className="w-24 h-28" fallbackSize="text-4xl" plain />
      </div>
      {/* Texto */}
      <div className="p-3">
        <p className="text-[13px] font-bold text-bone leading-tight truncate">
          {j?.club ?? j?.national_team ?? "Desconocida"}
        </p>
        <p className="text-[12px] text-brass font-semibold mt-0.5">{j?.season ?? "—"}</p>
        <p className="text-[10px] text-bone-dim mt-0.5">
          {j ? KIT_LABEL[j.kit_type] : ""}
        </p>
      </div>
    </button>
  );
}

// ── Detail view ───────────────────────────────────────────────────────────────

function DetailView({ item, onBack }: { item: CollectionItem; onBack: () => void }) {
  const { removeFromCollection } = useDorsalStore();
  const [notes, setNotes]  = useState(item.notes ?? "");
  const [confirm, setConfirm] = useState(false);
  const j = item.jersey;

  return (
    <div className="flex-1 flex flex-col min-h-0 animate-fadeUp">
      {/* Back */}
      <button onClick={onBack} className="flex items-center gap-1 px-5 py-3 text-bone text-sm shrink-0">
        ← <span className="text-[10px] text-bone-dim tracking-[2px] uppercase font-semibold">Vitrina</span>
      </button>

      <div className="flex-1 overflow-y-auto min-h-0 px-5 pb-5 space-y-2.5">

        {/* Hero */}
        <div className="bg-felt rounded-2xl p-5 border border-brass/10 text-center">
          <div className="flex justify-center mb-4">
            <JerseyImage jersey={j} className="w-32 h-32" fallbackSize="text-5xl" />
          </div>
          <h2 className="text-[22px] font-black text-bone leading-tight">
            {j?.club ?? j?.national_team ?? "Desconocida"}
          </h2>
          <p className="text-lg font-bold text-brass">{j?.season ?? "—"}</p>
          <p className="text-[11px] text-bone-dim mt-1">
            {j ? `${KIT_LABEL[j.kit_type]} · ${j.league_or_country ?? ""}` : ""}
          </p>
        </div>

        {/* Ficha técnica */}
        {j && (
          <InfoCard title="Ficha técnica">
            <div className="grid grid-cols-2 gap-3">
              {[
                { k: "Marca",   v: j.manufacturer ?? "—" },
                { k: "Sponsor", v: j.sponsor ?? "Sin sponsor" },
                { k: "Tipo",    v: KIT_LABEL[j.kit_type] },
                { k: "Liga",    v: j.league_or_country ?? "—" },
              ].map(({ k, v }) => (
                <div key={k}>
                  <p className="text-[9px] text-bone-dim tracking-[1.5px] uppercase font-semibold mb-0.5">{k}</p>
                  <p className="text-[13px] text-bone font-semibold">{v}</p>
                </div>
              ))}
            </div>
          </InfoCard>
        )}

        {/* Design notes */}
        {j?.design_notes && (
          <InfoCard title="Descripción">
            <p className="text-bone-dim text-[13px] leading-relaxed">{j.design_notes}</p>
          </InfoCard>
        )}

        {j && j.titles.length > 0 && (
          <InfoCard title="Títulos ganados">
            {j.titles.map((t) => (
              <div key={t} className="flex items-center gap-2 py-0.5">
                <i className="ti ti-trophy text-brass shrink-0" style={{ fontSize: 14 }} aria-hidden />
                <span className="text-bone text-[13px]">{t}</span>
              </div>
            ))}
          </InfoCard>
        )}

        {j && j.iconic_players.length > 0 && (
          <InfoCard title="Jugadores icónicos">
            <div className="flex flex-wrap gap-1.5">
              {j.iconic_players.map((p) => (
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

        {/* Personal notes */}
        <InfoCard title="Mis notas">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Dónde la compraste, talle, condición..."
            className="w-full bg-turf/80 border border-brass/10 rounded-lg px-3 py-2.5
              text-bone text-[13px] placeholder-bone-faint resize-none outline-none
              focus:border-brass/30 transition-colors min-h-[68px]"
          />
        </InfoCard>

        {/* Remove */}
        {!confirm ? (
          <button
            onClick={() => setConfirm(true)}
            className="w-full py-3 rounded-xl text-[12px] font-semibold text-alert/60
              border border-alert/20 hover:text-alert hover:border-alert/40 transition-colors"
          >
            Quitar de la vitrina
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={() => { removeFromCollection(item.id); onBack(); }}
              className="flex-1 py-3 rounded-xl text-[12px] font-bold text-alert border border-alert/40"
            >
              Sí, quitar
            </button>
            <button
              onClick={() => setConfirm(false)}
              className="flex-1 py-3 rounded-xl text-[12px] font-semibold text-bone-dim border border-bone/10"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-felt rounded-xl p-4 border border-brass/10">
      <p className="text-[9px] text-bone-dim tracking-[2px] uppercase font-semibold mb-2.5">{title}</p>
      {children}
    </div>
  );
}
