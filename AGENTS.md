# DORSAL

Web app mobile-first (en español) para escanear una camiseta de fútbol con la cámara, identificarla contra un catálogo en Supabase y guardarla en la "Vitrina" del usuario. Incluye scripts Python para armar el catálogo (scraping, carga de imágenes y embeddings).

## Stack

- Frontend: React 18 + TypeScript (lockfile resuelve TS 5.9) + Vite 5, React Router 6, Zustand 4, Tailwind CSS 3 (PostCSS + autoprefixer).
- Íconos: Tabler Icons webfont cargado por CDN en `index.html` (clases `ti ti-*`).
- Reconocimiento: CLIP `Xenova/clip-vit-base-patch32` corriendo en el navegador con `@huggingface/transformers` (cuantizado `q8`, embedding de 512 dims normalizado L2).
- Backend: Supabase (Postgres + pgvector, Auth, Storage, Edge Function `scan`) vía `@supabase/supabase-js`.
- Scripts de datos: Python (transformers/torch, supabase-py, Playwright, scikit-learn). No hay `requirements.txt`; las dependencias están en el docstring de cada script.
- Gestor de paquetes: npm (`package-lock.json`).

## Estructura

- `src/App.tsx`: router y shell (rutas `/`, `/auth`, `/scan`, `/result`, `/collection`, `/account`, bottom nav).
- `src/pages/`: una pantalla por archivo (`ScanPage`, `ResultPage`, `CollectionPage`, `AuthPage`, `account/AccountPage`).
- `src/components/ui/`: `JerseyImage`, `JerseyShape`.
- `src/domain/types.ts`: tipos de dominio; se declara espejo 1:1 del schema de Supabase ("single source of truth").
- `src/lib/supabase.ts`: cliente Supabase y helpers (`runScan`, `saveToCollection`, `removeFromCollection`, URLs de Storage).
- `src/lib/clip.ts`: carga perezosa del modelo CLIP y `embedImage`.
- `src/lib/demoData.ts`: camisetas de ejemplo para el modo demo.
- `src/lib/useSession.ts`: hook de sesión usado por el router.
- `src/store/`: `useDorsalStore` (Zustand con `persist`, clave `dorsal-storage`) y `authStore` (hoy no lo importa nadie).
- `supabase/migrations/`: SQL del schema (`0001_initial_schema.sql`, `0002_jersey_titles_players.sql`).
- `scripts/`: scripts Python de catálogo (`dorsal_regen_embeddings_vitb32.py`, `dorsal_upload_arsenal.py`, `primary_colors.py`) y sus salidas (`primary_colors_preview.html`, `primary_colors_proposed.csv`).
- Raíz: scrapers Playwright de footballkitarchive (`scraper_cazador_imagenes.py`, `import os.py`) y su salida `dorsal_urls.json`.
- `chrome_session/` y `playwright_user_data/`: perfiles de navegador de los scrapers (ver "Cuidado con").

## Comandos

- Instalar: `npm install`
- Dev: `npm run dev` (Vite)
- Build: `npm run build` (corre `tsc -b` y después `vite build`; es el único chequeo de tipos)
- Preview del build: `npm run preview`
- Test: no hay.
- Lint: no hay (sin ESLint/Prettier). El "lint" es el de TypeScript: `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`, `verbatimModuleSyntax`.
- Scripts Python: se corren a mano desde la raíz, p. ej. `python scripts/primary_colors.py` (dry-run) o `--all` / `--apply` (este último escribe en la base).

## Convenciones

- Textos de UI, comentarios y mensajes de error en español rioplatense ("Revisá", "Tenés que iniciar sesión"). Los nombres de columnas y tipos están en inglés; el resultado del VLM (`VlmResult`/`VLMResult`) usa claves en español (`equipo`, `temporada`, `confianza`, ...).
- Componentes de función con export nombrado (`export function ScanPage()`); el único default export es `App`.
- Imports de tipos con `import type` (lo exige `verbatimModuleSyntax`). Hay alias `@/` -> `src/` en Vite y tsconfig, pero la mayoría de los archivos usa imports relativos.
- Estilos con Tailwind usando la paleta propia de `tailwind.config.ts` (`turf`, `felt`, `brass`, `bone`, `mint`, `alert`, ...). En varios lugares los colores van hardcodeados en `style={{ color: "#C9A24B" }}`; si cambiás la paleta, buscá también los hex.
- Diseño mobile-first: `h-dvh`, safe areas (`pt-safe`, `pb-safe`, `h-safe-top` en `src/styles/globals.css`), `lang="es"` y meta tags de web app iOS.
- El acceso a Supabase se concentra en `src/lib/supabase.ts`; las páginas no llaman a `supabase.from(...)` directamente (salvo Auth en `AuthPage`).
- Los helpers tiran `Error` con mensaje en español listo para mostrar en la UI.

## Datos y servicios externos

- Variables de entorno del frontend (archivo `.env`, ignorado por git): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Si faltan, `isSupabaseConfigured` es `false` y la app entra en modo demo (`ScanPage` usa `demoData`) en vez de romper.
- Variables que lee `scripts/primary_colors.py` (con `python-dotenv`): `SUPABASE_URL` (o `VITE_SUPABASE_URL`), `SUPABASE_SERVICE_KEY` (o alias `SUPABASE_SERVICE_ROLE_KEY`, etc.) para `--apply`, y la anon key para el dry-run.
- Tablas: `jersey` (con `embedding vector`, `titles`, `iconic_players`), `jersey_image`, `scan`, `collection_item`. Enums `kit_type` y `provenance`.
- Storage: bucket público `jersey-images` (catálogo, rutas tipo `catalog/<Club>/<archivo>.jpg`) y bucket privado `scan-uploads` (fotos del usuario, URLs firmadas).
- Flujo de escaneo (`runScan`): sube la foto a `scan-uploads` -> calcula el embedding CLIP en el navegador -> invoca la Edge Function `scan`, que hace KNN con pgvector (RPC `match_jersey`), guarda el `scan` y devuelve `{ scan, vlm, jersey, confidence, band }`.
- Auth: Supabase Auth con email/contraseña y Google OAuth. `/scan` y `/result` son públicas; `/collection` y `/account` requieren sesión.
- Hugging Face Hub: el modelo CLIP se descarga en el navegador la primera vez (~85 MB, `env.allowLocalModels = false`).
- Fuente de las imágenes del catálogo: footballkitarchive.com (scrapers Playwright).

## Cuidado con

- **Secretos commiteados:** `scripts/dorsal_regen_embeddings_vitb32.py` y `scripts/dorsal_upload_arsenal.py` tienen la URL del proyecto y una key `service_role` hardcodeadas. No las copies, no agregues más y, si tocás esos scripts, pasalos a variables de entorno como `primary_colors.py`.
- **Perfiles de navegador en git:** `chrome_session/` y `playwright_user_data/` (~6.500 archivos, con `Login Data` y `Cookies`) están versionados y no figuran en `.gitignore`. No los leas, no los modifiques ni los agregues a commits nuevos.
- **Lo que no está en el repo:** el código de la Edge Function `scan`, la función `match_jersey`, las políticas RLS y la columna `jersey.provenance` (jsonb, usada en `types.ts` y `ResultPage`) no aparecen en `supabase/migrations/`. El schema real de la base difiere de las migraciones.
- **Dimensión del embedding:** la migración `0001` declara `embedding vector(768)`, pero el navegador y `dorsal_regen_embeddings_vitb32.py` usan 512 dims. Cualquier cambio de modelo tiene que regenerar el catálogo con el mismo modelo exacto en Python y en `clip.ts`.
- **Dos "colecciones":** la Vitrina (`CollectionPage`) lee solo el store local persistido en `localStorage` (`dorsal-storage`); `ResultPage` guarda en la tabla `collection_item` y además lo agrega al store. Si falla el insert, igual lo agrega localmente (fallback "optimista" con `user_id: "anonymous"`), así que la Vitrina puede mostrar ítems que no están en la base, y nunca se recarga desde Supabase.
- `ResultPage` llama `saveToCollection(..., "anonymous")`; el helper trata `"anonymous"` como "usar el usuario autenticado".
- El reset de contraseña redirige a `/auth/reset`, pero esa ruta no existe en `App.tsx` (cae en el catch-all y vuelve a `/`).
- Los scrapers y `dorsal_upload_arsenal.py` usan rutas absolutas de Windows a una ubicación vieja (`C:\Users\Usuario\Desktop\dorsal\dorsal_app\...`); ajustalas antes de correrlos.
- `scripts/primary_colors.py --apply` y los scripts de embeddings/carga escriben directo en la base de producción: no los corras sin que te lo pidan.
- `@huggingface/transformers` está excluido de `optimizeDeps` en `vite.config.ts` (binarios WASM/ONNX); no lo saques.
- No hay README, CI ni configuración de deploy en el repo.
