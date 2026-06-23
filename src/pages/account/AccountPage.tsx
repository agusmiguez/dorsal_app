import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDorsalStore } from "../../store/useDorsalStore";

// ── Types ─────────────────────────────────────────────────────────────────────

type AccountSubView =
  | "main" | "editProfile" | "plan"
  | "notifications" | "stats" | "help" | "news";

// ── Root ──────────────────────────────────────────────────────────────────────

export function AccountPage() {
  const [subView, setSubView] = useState<AccountSubView>("main");

  const sub: Record<Exclude<AccountSubView, "main">, React.ReactNode> = {
    editProfile:   <EditProfileView   onBack={() => setSubView("main")} />,
    plan:          <PlanView          onBack={() => setSubView("main")} />,
    notifications: <NotificationsView onBack={() => setSubView("main")} />,
    stats:         <StatsView         onBack={() => setSubView("main")} />,
    help:          <HelpView          onBack={() => setSubView("main")} />,
    news:          <NewsView          onBack={() => setSubView("main")} />,
  };

  if (subView !== "main") return <>{sub[subView]}</>;
  return <AccountMainView onNav={setSubView} />;
}

// ── Main account menu ─────────────────────────────────────────────────────────

interface MenuItem {
  icon: string;
  label: string;
  badge?: string;
  action?: AccountSubView;
  danger?: boolean;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

const MENU_SECTIONS: MenuSection[] = [
  {
    title: "Mi cuenta",
    items: [
      { icon: "ti-user",          label: "Editar perfil",           action: "editProfile" },
      { icon: "ti-star",          label: "Plan",  badge: "GRATIS",  action: "plan" },
    ],
  },
  {
    title: "Preferencias",
    items: [
      { icon: "ti-bell",          label: "Notificaciones",           action: "notifications" },
      { icon: "ti-world",         label: "Idioma",  badge: "Español" },
    ],
  },
  {
    title: "Estadísticas",
    items: [
      { icon: "ti-chart-bar",     label: "Mi historial de escáneos", action: "stats" },
    ],
  },
  {
    title: "DORSAL",
    items: [
      { icon: "ti-help-circle",   label: "Ayuda y preguntas frecuentes", action: "help" },
      { icon: "ti-sparkles",      label: "Novedades", badge: "v0.1",     action: "news" },
      { icon: "ti-star",          label: "Calificar DORSAL" },
    ],
  },
];

function AccountMainView({ onNav }: { onNav: (v: AccountSubView) => void }) {
  const { collection } = useDorsalStore();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const stats = [
    { value: "12",                    label: "Escáneos" },
    { value: String(collection.length), label: "En vitrina" },
    { value: "78%",                   label: "Precisión" },
  ];

  return (
    <div className="flex flex-col flex-1 overflow-hidden min-h-0">
      <div className="px-5 pt-3 pb-1 shrink-0">
        <p className="text-[9px] text-bone-dim tracking-[2px] uppercase font-semibold">Cuenta</p>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 px-5 pb-5 space-y-2">

        {/* Profile hero */}
        <div className="bg-felt rounded-2xl p-[18px] border border-brass/10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-brass/10 border-2 border-brass/30 flex items-center justify-center shrink-0">
            <span className="text-xl font-black text-brass">JG</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-black text-bone leading-tight truncate">Juan García</p>
            <p className="text-xs text-bone-dim mt-0.5 truncate">juan@email.com</p>
            <span className="inline-block mt-1.5 text-[9px] text-brass font-bold tracking-wide
              border border-brass/25 rounded-full px-2 py-0.5">
              GRATIS
            </span>
          </div>
          <button
            onClick={() => onNav("editProfile")}
            className="text-bone-faint text-lg shrink-0"
          >
            <i className="ti ti-chevron-right" aria-hidden />
          </button>
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-2">
          {stats.map(({ value, label }) => (
            <div
              key={label}
              className="bg-felt rounded-xl py-3 text-center border border-brass/10"
            >
              <p className="text-[18px] font-black text-bone leading-none">{value}</p>
              <p className="text-[9px] text-bone-dim tracking-wide uppercase mt-1">{label}</p>
            </div>
          ))}
        </div>

        {/* Menu sections */}
        {MENU_SECTIONS.map((section) => (
          <div key={section.title}>
            <p className="text-[9px] text-bone-faint tracking-[2px] uppercase font-semibold mb-1 pl-0.5">
              {section.title}
            </p>
            <div className="bg-felt rounded-xl overflow-hidden border border-brass/10">
              {section.items.map((item, i) => (
                <button
                  key={item.label}
                  onClick={() => item.action && onNav(item.action)}
                  disabled={!item.action}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-opacity
                    active:opacity-60 ${i > 0 ? "border-t border-brass/10" : ""}
                    ${!item.action ? "cursor-default" : "cursor-pointer"}`}
                >
                  <i className={`ti ${item.icon} text-bone-dim`} style={{ fontSize: 17 }} aria-hidden />
                  <span className="flex-1 text-[13px] text-bone">{item.label}</span>
                  {item.badge && (
                    <span className="text-[10px] text-bone-dim border border-bone/15 rounded-full px-2 py-0.5">
                      {item.badge}
                    </span>
                  )}
                  {item.action && (
                    <i className="ti ti-chevron-right text-bone-faint text-sm" aria-hidden />
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}

        {/* Sign out */}
        {!confirmSignOut ? (
          <button
            onClick={() => setConfirmSignOut(true)}
            className="w-full flex items-center gap-3 px-4 py-3 bg-felt rounded-xl
              border border-brass/10 text-alert text-[13px] active:opacity-70 transition-opacity"
          >
            <i className="ti ti-logout" style={{ fontSize: 17 }} aria-hidden />
            Cerrar sesión
          </button>
        ) : (
          <div className="bg-felt rounded-xl p-4 border border-alert/20">
            <p className="text-[13px] text-bone mb-3">¿Seguro que querés cerrar sesión?</p>
            <div className="flex gap-2">
              <button
                onClick={() => setConfirmSignOut(false)}
                className="flex-1 py-2.5 rounded-lg border border-bone/15 text-bone-dim text-[12px]"
              >
                Cancelar
              </button>
              <button className="flex-1 py-2.5 rounded-lg bg-alert/10 border border-alert/30 text-alert text-[12px] font-bold">
                Sí, cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-screens ───────────────────────────────────────────────────────────────

function SubHeader({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-2 px-5 py-3 shrink-0">
      <button onClick={onBack} className="text-bone flex items-center gap-1 text-sm">
        <i className="ti ti-arrow-left text-base" />
      </button>
      <span className="text-[10px] text-bone-dim tracking-[2px] uppercase font-semibold">{label}</span>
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

// · Edit profile ·

const AVATAR_COLORS = [
  "#C9A24B", // brass
  "#4FD87A", // mint
  "#4FB8FF", // sky
  "#F07070", // coral
  "#A78BFA", // lavender
  "#7DB88A", // sage
];

function EditProfileView({ onBack }: { onBack: () => void }) {
  const [name, setName]               = useState("Juan García");
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const initials = name.trim().split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase() || "JG";

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <SubHeader label="Editar perfil" onBack={onBack} />
      <div className="flex-1 overflow-y-auto min-h-0 px-5 pb-5 space-y-2.5">

        {/* Avatar */}
        <div className="flex flex-col items-center py-4 gap-4">
          <div
            className="w-20 h-20 rounded-full flex items-center justify-center border-2 transition-all"
            style={{
              background:   `${avatarColor}18`,
              borderColor:  `${avatarColor}55`,
            }}
          >
            <span className="text-[26px] font-black transition-colors" style={{ color: avatarColor }}>
              {initials}
            </span>
          </div>
          {/* Color picker */}
          <div className="flex gap-2.5">
            {AVATAR_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setAvatarColor(c)}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-all"
                style={{ border: `2.5px solid ${avatarColor === c ? c : "transparent"}` }}
                aria-label={`Color ${c}`}
              >
                <div className="w-4 h-4 rounded-full" style={{ background: c }} />
              </button>
            ))}
          </div>
        </div>

        <InfoCard title="Nombre">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-turf/75 border border-brass/15 rounded-lg px-3 py-2.5
              text-bone text-sm outline-none focus:border-brass/35 transition-colors"
          />
        </InfoCard>

        <InfoCard title="Email">
          <p className="text-sm text-bone-dim">juan@email.com</p>
          <p className="text-[11px] text-bone-faint mt-1">El email no se puede modificar por ahora</p>
        </InfoCard>

        <button className="w-full py-4 rounded-xl bg-brass text-turf font-bold text-sm
          tracking-widest uppercase active:scale-[0.97] transition-transform">
          Guardar cambios
        </button>
      </div>
    </div>
  );
}

// · Plan ·

function PlanView({ onBack }: { onBack: () => void }) {
  const FREE_FEATURES = [
    { text: "5 escáneos por día",                  included: true  },
    { text: "Catálogo básico (top 20 clubes)",      included: true  },
    { text: "Vitrina: hasta 20 camisetas",          included: true  },
    { text: "Historial completo",                   included: false },
    { text: "Catálogo completo",                    included: false },
  ];
  const PRO_FEATURES = [
    "Escáneos ilimitados",
    "Catálogo completo (+10.000 camisetas)",
    "Vitrina ilimitada",
    "Historial completo de escáneos",
    "Pista mejorada con IA",
    "Sin publicidad",
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <SubHeader label="Plan y suscripción" onBack={onBack} />
      <div className="flex-1 overflow-y-auto min-h-0 px-5 pb-5 space-y-2.5">

        <div className="flex justify-center mb-2">
          <span className="inline-flex items-center gap-2 border border-bone/15 rounded-full px-4 py-1.5">
            <span className="text-[11px] text-bone-dim font-semibold">Plan actual:</span>
            <span className="text-[11px] text-bone font-black tracking-wide">GRATIS</span>
          </span>
        </div>

        {/* Free plan */}
        <div className="bg-felt rounded-xl p-[18px] border border-brass/15">
          <p className="text-sm font-bold text-bone-dim mb-3">Plan Gratis</p>
          {FREE_FEATURES.map(({ text, included }) => (
            <div key={text} className="flex items-center gap-2 py-1">
              <span className="text-[13px] text-bone-faint shrink-0">·</span>
              <span className={`text-[13px] ${included ? "text-bone-dim" : "text-bone-faint line-through"}`}>
                {text}
              </span>
            </div>
          ))}
        </div>

        {/* Pro plan */}
        <div className="rounded-xl p-[18px] border-2 border-brass/55"
          style={{ background: "rgba(201,162,75,0.04)" }}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-base font-black text-brass">DORSAL Pro</p>
            <span className="bg-brass text-turf text-[9px] font-bold tracking-wide px-2 py-0.5 rounded-full uppercase">
              Recomendado
            </span>
          </div>

          {PRO_FEATURES.map((f) => (
            <div key={f} className="flex items-center gap-2 py-1">
              <span className="text-mint text-sm shrink-0">✓</span>
              <span className="text-[13px] text-bone">{f}</span>
            </div>
          ))}

          <div className="mt-4 pt-4 border-t border-brass/20 flex items-baseline gap-3 flex-wrap">
            <div>
              <span className="text-[22px] font-black text-brass">$4.99</span>
              <span className="text-xs text-bone-dim"> /mes</span>
            </div>
            <span className="text-xs text-bone-faint">o</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-bold text-bone">$39.99</span>
              <span className="text-xs text-bone-dim">/año</span>
              <span className="text-[9px] text-mint border border-mint/30 rounded-full px-1.5 py-0.5 font-bold">
                −33%
              </span>
            </div>
          </div>
        </div>

        <button className="w-full py-4 rounded-xl bg-brass text-turf font-bold text-sm
          tracking-widest uppercase active:scale-[0.97] transition-transform">
          Activar DORSAL Pro
        </button>
        <button className="w-full py-2.5 text-[12px] text-bone-faint">
          Restaurar compras anteriores
        </button>
      </div>
    </div>
  );
}

// · Notifications ·

function NotificationsView({ onBack }: { onBack: () => void }) {
  const [prefs, setPrefs] = useState([
    { id: "catalog", label: "Nuevas camisetas en el catálogo",    on: true  },
    { id: "scan",    label: "Actualizaciones de mis escáneos",    on: false },
    { id: "tips",    label: "Consejos y trucos",                   on: true  },
    { id: "promo",   label: "Novedades y ofertas",                 on: false },
  ]);

  const toggle = (id: string) =>
    setPrefs((p) => p.map((n) => (n.id === id ? { ...n, on: !n.on } : n)));

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <SubHeader label="Notificaciones" onBack={onBack} />
      <div className="flex-1 overflow-y-auto min-h-0 px-5 pb-5">
        <div className="bg-felt rounded-xl overflow-hidden border border-brass/10">
          {prefs.map((pref, i) => (
            <div
              key={pref.id}
              className={`flex items-center gap-3 px-4 py-[14px] ${i > 0 ? "border-t border-brass/10" : ""}`}
            >
              <span className="flex-1 text-[13px] text-bone leading-snug">{pref.label}</span>
              {/* Toggle */}
              <button
                onClick={() => toggle(pref.id)}
                className="shrink-0 w-11 h-[26px] rounded-full relative transition-all"
                style={{
                  background: pref.on ? "#C9A24B" : "rgba(239,233,218,0.12)",
                  border:     pref.on ? "none" : "1px solid rgba(239,233,218,0.18)",
                }}
                aria-checked={pref.on}
                role="switch"
                aria-label={pref.label}
              >
                <span
                  className="absolute top-[3px] w-5 h-5 rounded-full transition-all"
                  style={{
                    left:       pref.on ? "calc(100% - 23px)" : 3,
                    background: pref.on ? "#0F1D14" : "#A8A094",
                  }}
                />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// · Stats ·

function StatsView({ onBack }: { onBack: () => void }) {
  const { collection } = useDorsalStore();
  const grid = [
    { label: "Total escáneos",       value: "12" },
    { label: "Identificados",        value: "11" },
    { label: "En tu vitrina",        value: String(collection.length) },
    { label: "Precisión media",      value: "78%" },
    { label: "Club más escaneado",   value: "AC Milan" },
    { label: "Liga más escaneada",   value: "Serie A" },
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <SubHeader label="Mi historial" onBack={onBack} />
      <div className="flex-1 overflow-y-auto min-h-0 px-5 pb-5 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          {grid.map(({ label, value }) => (
            <div key={label} className="bg-felt rounded-xl p-3.5 border border-brass/10">
              <p className="text-[9px] text-bone-dim tracking-[1.5px] uppercase font-semibold mb-1">{label}</p>
              <p className="text-[20px] font-black text-bone leading-none">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// · Help ·

const FAQS = [
  {
    q: "¿Cómo funciona el identificador?",
    a: "Tomás una foto de la camiseta, nuestro sistema la compara con el catálogo usando visión por computadora y te muestra el mejor resultado con un nivel de confianza.",
  },
  {
    q: "¿Por qué no reconoció mi camiseta?",
    a: "El catálogo todavía está en construcción. Si tu camiseta no aparece, podés enviarnos la foto para que la agreguemos.",
  },
  {
    q: "¿Qué incluye el plan Gratis?",
    a: "5 escáneos por día, acceso al catálogo de los 20 clubes más populares y hasta 20 camisetas en tu vitrina.",
  },
  {
    q: "¿Mis datos están seguros?",
    a: "Sí. Tus fotos se usan solo para identificar la camiseta. Podés eliminar tu cuenta y todos tus datos en cualquier momento desde ajustes.",
  },
];

function HelpView({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <SubHeader label="Ayuda" onBack={onBack} />
      <div className="flex-1 overflow-y-auto min-h-0 px-5 pb-5 space-y-2.5">
        <p className="text-[13px] text-bone-dim">Preguntas frecuentes</p>
        <div className="bg-felt rounded-xl overflow-hidden border border-brass/10">
          {FAQS.map((faq, i) => (
            <div key={i} className={i > 0 ? "border-t border-brass/10" : ""}>
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="w-full flex items-center gap-3 px-4 py-3.5 text-left"
              >
                <span className="flex-1 text-[13px] text-bone font-medium">{faq.q}</span>
                <i
                  className="ti ti-chevron-right text-brass shrink-0 transition-transform"
                  style={{ transform: open === i ? "rotate(90deg)" : "none" }}
                  aria-hidden
                />
              </button>
              {open === i && (
                <p className="px-4 pb-4 text-[13px] text-bone-dim leading-relaxed">{faq.a}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// · News ·

function NewsView({ onBack }: { onBack: () => void }) {
  const items = [
    "Identificación de camisetas con IA y catálogo propio",
    "Vitrina personal para guardar tu colección",
    "Catálogo inicial con los 20 clubes europeos más populares",
    "Historial de escáneos con nivel de confianza",
    "Alternativas cuando hay más de un resultado posible",
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <SubHeader label="Novedades" onBack={onBack} />
      <div className="flex-1 overflow-y-auto min-h-0 px-5 pb-5 space-y-2.5">

        <div className="rounded-xl p-[18px] border-2 border-brass/40"
          style={{ background: "rgba(201,162,75,0.05)" }}>
          <div className="flex items-center gap-2 mb-3">
            <span className="bg-brass text-turf text-[9px] font-bold tracking-wide px-2.5 py-0.5 rounded-full uppercase">
              v0.1
            </span>
            <span className="text-xs text-bone-dim">Lanzamiento</span>
          </div>
          <p className="text-sm font-bold text-bone mb-3">Lanzamiento de DORSAL</p>
          {items.map((item) => (
            <div key={item} className="flex items-start gap-2 py-1">
              <span className="text-brass text-sm shrink-0 mt-px">·</span>
              <span className="text-[13px] text-bone-dim">{item}</span>
            </div>
          ))}
        </div>

        <div className="bg-felt rounded-xl p-4 border border-brass/10">
          <p className="text-[13px] text-bone-dim leading-relaxed">
            Estamos en versión inicial. Muchas funciones vienen en camino: catálogo completo, valoración de camisetas, modo offline y más.
          </p>
          <p className="text-[12px] text-bone-faint mt-3">
            ¿Tenés sugerencias?{" "}
            <a href="mailto:hola@dorsal.app" className="text-brass">hola@dorsal.app</a>
          </p>
        </div>
      </div>
    </div>
  );
}
