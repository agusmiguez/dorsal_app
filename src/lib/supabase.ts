import { createClient } from '@supabase/supabase-js'
import type { Jersey } from '@/domain/types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

/**
 * true si ambas variables de entorno de Supabase están presentes.
 * Útil para mostrar un mensaje claro en la UI en vez de romper la app
 * cuando falta el archivo .env.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

if (!isSupabaseConfigured) {
  // No tiramos un error que deje la pantalla en blanco: avisamos en consola
  // y dejamos que la UI maneje el estado con isSupabaseConfigured.
  console.error(
    '[Dorsal] Faltan variables de entorno de Supabase. ' +
      'Revisá tu archivo .env (VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY) ' +
      'y reiniciá el servidor de Vite.'
  )
}

// Si faltan las claves usamos placeholders para que createClient no rompa;
// cualquier request real fallará, pero la app igual renderiza y puede mostrar
// el aviso de configuración.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
)

// Re-export types you'll need throughout the app
export type { User, Session } from '@supabase/supabase-js'

// ─── Storage helpers ────────────────────────────────────────────────────────

const JERSEY_BUCKET = 'jersey-images' // público
const SCAN_BUCKET = 'scan-uploads' // privado

/**
 * URL pública de una imagen del catálogo (bucket `jersey-images`, que es público).
 * No expira y no hace falta await — getPublicUrl es síncrono y codifica
 * espacios y caracteres especiales del path automáticamente.
 *
 * @param storagePath el valor de jersey_image.storage_path
 *   ej. "catalog/Wolverhampton Wanderers/Wolverhampton Wanderers_1981/82_away.jpg"
 */
export function jerseyImageUrl(storagePath: string): string {
  const { data } = supabase.storage.from(JERSEY_BUCKET).getPublicUrl(storagePath)
  return data.publicUrl
}

/**
 * URL firmada y temporal para una foto de escaneo subida por el usuario
 * (bucket `scan-uploads`, que es privado).
 *
 * @param storagePath ruta del archivo dentro del bucket scan-uploads
 * @param expiresIn segundos de validez (default 1 hora)
 */
export async function scanSignedUrl(
  storagePath: string,
  expiresIn = 3600
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(SCAN_BUCKET)
    .createSignedUrl(storagePath, expiresIn)

  if (error) throw error
  return data.signedUrl
}

/**
 * Alias retrocompatible. JerseyImage.tsx importa `jerseySignedUrl`, pero como
 * el bucket del catálogo es público, internamente devolvemos la URL pública.
 * Es síncrono pero lo dejamos async para no romper código que lo espera con await.
 */
export async function jerseySignedUrl(storagePath: string): Promise<string> {
  return jerseyImageUrl(storagePath)
}

// ─── Pipeline de reconocimiento (runScan) ───────────────────────────────────
//
// IMPORTANTE — cómo encaja con tu arquitectura:
//   1. El embedding CLIP (512 dims) se calcula EN EL NAVEGADOR con tu lib/clip.
//   2. Esta función sube la foto al bucket privado `scan-uploads`,
//      calcula el embedding, y llama a la Edge Function `scan`.
//   3. La Edge Function hace el KNN con pgvector (RPC match_jersey),
//      rerankea por la pista, calibra confianza y guarda el scan.
//   4. Devuelve { scan, vlm, jersey, confidence, band } — exactamente lo que
//      ScanPage espera.

import { embedImage } from './clip' // ← AJUSTÁ si tu función se llama distinto

export type ConfidenceBand = 'high' | 'medium' | 'low'

export interface VlmAlternativa {
  match_id: string | null
  equipo: string
  temporada: string
  confianza: number
}

/** Mirror de scan.raw_result que devuelve la Edge Function (valores en español). */
export interface VlmResult {
  match_id: string | null
  es_camiseta: boolean
  equipo: string
  tipo: string
  temporada: string
  rango_estimado: string
  marca: string
  sponsor: string
  liga_o_pais: string
  confianza: number
  detalles: string
  pistas_usadas: string[]
  limitaciones: string
  alternativas: VlmAlternativa[]
}

/** Forma exacta que devuelve la Edge Function `scan`. */
export interface RunScanResult {
  scan: { id: string; [key: string]: unknown }
  vlm: VlmResult
  jersey: Jersey | null
  confidence: number
  band: ConfidenceBand
}

export interface RunScanArgs {
  imageFile: File
  hint?: string
}

/**
 * Ejecuta un escaneo completo: sube la foto, calcula el embedding en el
 * navegador, y llama a la Edge Function `scan`.
 */
export async function runScan({ imageFile, hint }: RunScanArgs): Promise<RunScanResult> {
  // 1. Usuario actual (puede ser null si todavía no exigís login para escanear)
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // 2. Subir la foto al bucket privado scan-uploads
  const ext = imageFile.name.split('.').pop()?.toLowerCase() || 'jpg'
  const imagePath = `${user?.id ?? 'anon'}/${crypto.randomUUID()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from(SCAN_BUCKET)
    .upload(imagePath, imageFile, {
      contentType: imageFile.type || 'image/jpeg',
      upsert: false,
    })
  if (uploadError) throw new Error(`No se pudo subir la foto: ${uploadError.message}`)

  // 3. Calcular el embedding CLIP en el navegador (512 dims)
  const embedding = await embedImage(imageFile)

  // 4. Invocar la Edge Function `scan`
  const { data, error } = await supabase.functions.invoke<RunScanResult & { error?: string; step?: string }>(
    'scan',
    {
      body: {
        embedding,
        image_path: imagePath,
        hint: hint ?? '',
        user_id: user?.id ?? null,
      },
    }
  )

  if (error) throw new Error(`Error al escanear: ${error.message}`)
  if (!data || (data as { error?: string }).error) {
    throw new Error((data as { error?: string })?.error ?? 'Respuesta vacía del escáner')
  }

  return data as RunScanResult
}

// ─── Colección del usuario (collection_item) ────────────────────────────────
//
// Firma confirmada contra ResultPage.tsx:
//   saveToCollection(jerseyId, scanId, userId)  → fila de collection_item con jersey anidado

/**
 * Guarda una camiseta en la vitrina del usuario.
 *
 * @param jerseyId id del jersey del catálogo (puede ser null si es solo un scan)
 * @param scanId   id del scan asociado (puede ser null)
 * @param userId   id del usuario; si no se pasa, se toma del usuario autenticado
 * @param notes    notas personales opcionales
 */
export async function saveToCollection(
  jerseyId: string | null,
  scanId: string | null,
  userId?: string,
  notes?: string
) {
  // Resolver userId: el pasado, o el del usuario autenticado.
  let uid = userId
  if (!uid || uid === 'anonymous') {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    uid = user?.id
  }
  if (!uid) throw new Error('Tenés que iniciar sesión para guardar en tu colección.')
  if (!jerseyId && !scanId) throw new Error('Falta la camiseta o el escaneo a guardar.')

  const { data, error } = await supabase
    .from('collection_item')
    .insert({
      user_id: uid,
      jersey_id: jerseyId ?? null,
      scan_id: scanId ?? null,
      notes: notes ?? null,
    })
    .select('*, jersey:jersey_id(*)')
    .single()

  if (error) throw new Error(`No se pudo guardar en la colección: ${error.message}`)
  return data
}

/** Quita un ítem de la colección del usuario. */
export async function removeFromCollection(collectionItemId: string) {
  const { error } = await supabase
    .from('collection_item')
    .delete()
    .eq('id', collectionItemId)
  if (error) throw new Error(`No se pudo quitar de la colección: ${error.message}`)
}
