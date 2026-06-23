import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";
import { ScanPage }       from "./pages/ScanPage";
import { ResultPage }     from "./pages/ResultPage";
import { CollectionPage } from "./pages/CollectionPage";
import { AccountPage }    from "./pages/account/AccountPage";
import { AuthPage }       from "./pages/AuthPage";
import { useDorsalStore } from "./store/useDorsalStore";
import { useSession }     from "./lib/useSession";

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}

function Spinner() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <i className="ti ti-loader-2 animate-spin" style={{ fontSize: 28, color: "#C9A24B" }} aria-hidden />
    </div>
  );
}

/**
 * Decide el arranque: con sesión → escanear; sin sesión → login.
 * Como "continuar sin cuenta" navega directo a /scan (no pasa por aquí),
 * al recargar la app sin sesión siempre vuelve a aparecer el login.
 */
function RootRedirect() {
  const { isLoggedIn, loading } = useSession();
  if (loading) return <Spinner />;
  return <Navigate to={isLoggedIn ? "/scan" : "/auth"} replace />;
}

/** Protege rutas que requieren sesión (Vitrina, Cuenta). */
function RequireAuth({ children }: { children: ReactNode }) {
  const { isLoggedIn, loading } = useSession();
  const { pathname } = useLocation();

  if (loading) return <Spinner />;
  if (!isLoggedIn) return <Navigate to="/auth" replace state={{ from: pathname }} />;
  return <>{children}</>;
}

function Shell() {
  return (
    <div className="flex flex-col h-dvh bg-turf font-sans overflow-hidden">
      <div className="h-safe-top bg-turf shrink-0" />
      <main className="flex-1 flex flex-col overflow-hidden min-h-0">
        <Routes>
          {/* Arranque: decide login o escanear según haya sesión */}
          <Route path="/" element={<RootRedirect />} />

          {/* Login (con opción de continuar sin cuenta) */}
          <Route path="/auth" element={<AuthPage />} />

          {/* Libres: escanear y resultado no requieren sesión */}
          <Route path="/scan"   element={<ScanPage />} />
          <Route path="/result" element={<ResultPage />} />

          {/* Protegidas: requieren login */}
          <Route
            path="/collection"
            element={
              <RequireAuth>
                <CollectionPage />
              </RequireAuth>
            }
          />
          <Route
            path="/account"
            element={
              <RequireAuth>
                <AccountPage />
              </RequireAuth>
            }
          />

          {/* Cualquier ruta desconocida → arranque */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <BottomNav />
    </div>
  );
}

const NAV_ITEMS = [
  { path: "/scan",       icon: "ti-camera",      label: "Escanear" },
  { path: "/collection", icon: "ti-shirt",       label: "Vitrina"  },
  { path: "/account",    icon: "ti-user-circle", label: "Cuenta" },
] as const;

function BottomNav() {
  const { pathname } = useLocation();
  const navigate     = useNavigate();
  const { setSelectedCollectionItem } = useDorsalStore();

  // Ocultar en login, resultado y arranque — flujos de atención plena
  if (pathname === "/result" || pathname === "/auth" || pathname === "/") return null;

  return (
    <nav
      className="shrink-0 bg-felt border-t border-brass/10 flex pb-safe"
      aria-label="Navegación principal"
    >
      {NAV_ITEMS.map(({ path, icon, label }) => {
        const active = pathname === path;
        return (
          <button
            key={path}
            onClick={() => {
              if (path === "/collection") setSelectedCollectionItem(null);
              navigate(path);
            }}
            className="flex-1 flex flex-col items-center gap-0.5 py-2.5 cursor-pointer"
            aria-current={active ? "page" : undefined}
          >
            <i
              className={`ti ${icon} transition-colors`}
              style={{ fontSize: 22, color: active ? "#C9A24B" : "#A8A094" }}
              aria-hidden
            />
            <span
              className="text-[10px] transition-colors"
              style={{
                color:      active ? "#C9A24B" : "#A8A094",
                fontWeight: active ? 700 : 400,
              }}
            >
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
