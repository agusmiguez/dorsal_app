import { useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// ─── Types ────────────────────────────────────────────────────────────────────

type AuthMode = 'signin' | 'signup' | 'forgot'

// ─── Brand tokens ─────────────────────────────────────────────────────────────

const C = {
  bg: '#080F0B',
  bgCard: '#0D1810',
  bgInput: '#060C08',
  gold: '#C49345',
  goldHover: '#D4A855',
  text: '#EDE9E3',
  textMuted: '#4E6B54',
  textSecondary: '#8FA994',
  border: '#162419',
  borderFocus: '#C49345',
  error: 'rgba(180,60,60,0.12)',
  errorBorder: 'rgba(180,60,60,0.3)',
  errorText: '#F0A0A0',
  success: 'rgba(45,106,79,0.15)',
  successBorder: 'rgba(45,106,79,0.4)',
  successText: '#90D4A8',
} as const

// ─── Sub-components ───────────────────────────────────────────────────────────

const AppIcon = () => (
  <svg width="72" height="72" viewBox="0 0 72 72" fill="none">
    <defs>
      <linearGradient id="dorsalGold" x1="0" y1="0" x2="72" y2="72" gradientUnits="userSpaceOnUse">
        <stop stopColor="#D4A855" />
        <stop offset="1" stopColor="#9C6E28" />
      </linearGradient>
    </defs>
    <rect width="72" height="72" rx="19" fill="url(#dorsalGold)" />
    {/* Jersey silhouette */}
    <path
      d="M30 20C30 16 42 16 42 20L47 17L55 25L49 29L49 59L23 59L23 29L17 25L25 17Z"
      fill="#0D2318"
      opacity="0.92"
    />
    {/* Scan line */}
    <line x1="14" y1="38" x2="58" y2="38" stroke="#E8C47A" strokeWidth="1.5" />
    {/* Scan glow */}
    <line x1="14" y1="38" x2="58" y2="38" stroke="#E8C47A" strokeWidth="4" opacity="0.15" />
    {/* Corner brackets */}
    <path d="M14 32 L14 25 L21 25" stroke="#E8C47A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    <path d="M58 32 L58 25 L51 25" stroke="#E8C47A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    <path d="M14 44 L14 51 L21 51" stroke="#E8C47A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    <path d="M58 44 L58 51 L51 51" stroke="#E8C47A" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    {/* Center dot */}
    <circle cx="36" cy="38" r="2.5" fill="#E8C47A" />
  </svg>
)

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
)

// ─── Helper: shared input style ───────────────────────────────────────────────

function inputStyle(focusField: string | null, field: string): CSSProperties {
  return {
    width: '100%',
    background: C.bgInput,
    border: `1px solid ${focusField === field ? C.borderFocus : C.border}`,
    borderRadius: '12px',
    padding: '14px 16px',
    color: C.text,
    fontSize: '15px',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.15s ease',
    fontFamily: 'inherit',
  }
}

// ─── Main component ───────────────────────────────────────────────────────────

export function AuthPage() {
  const navigate = useNavigate()

  const [mode, setMode] = useState<AuthMode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [focusField, setFocusField] = useState<string | null>(null)

  // ── Helpers ──────────────────────────────────────────────────────────────

  const reset = () => {
    setError(null)
    setSuccess(null)
  }

  const changeMode = (m: AuthMode) => {
    setMode(m)
    reset()
  }

  // ── Auth handlers ─────────────────────────────────────────────────────────

  const handleSignIn = async () => {
    setLoading(true)
    reset()

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError(translateError(error.message))
    } else {
      navigate('/scan', { replace: true })
    }
    setLoading(false)
  }

  const handleSignUp = async () => {
    setLoading(true)
    reset()

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: `${window.location.origin}/`,
      },
    })

    if (error) {
      setError(translateError(error.message))
    } else {
      setSuccess('Revisá tu email para confirmar tu cuenta y luego iniciá sesión.')
    }
    setLoading(false)
  }

  const handleForgotPassword = async () => {
    setLoading(true)
    reset()

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset`,
    })

    if (error) {
      setError(translateError(error.message))
    } else {
      setSuccess('Si tu email está registrado recibirás un enlace para restablecer tu contraseña.')
    }
    setLoading(false)
  }

  const handleGoogleSignIn = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/` },
    })
  }

  const handleSubmit = () => {
    if (mode === 'signin') handleSignIn()
    else if (mode === 'signup') handleSignUp()
    else handleForgotPassword()
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      style={{
        minHeight: '100vh',
        background: C.bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        padding: '24px 16px',
        position: 'relative',
        overflowX: 'hidden',
      }}
    >
      {/* Ambient background glow */}
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `
            radial-gradient(ellipse at 20% 20%, rgba(45,106,79,0.1) 0%, transparent 55%),
            radial-gradient(ellipse at 80% 85%, rgba(196,147,69,0.06) 0%, transparent 55%)
          `,
          pointerEvents: 'none',
        }}
      />

      <div style={{ width: '100%', maxWidth: '400px', position: 'relative' }}>

        {/* ── Logo ── */}
        <div style={{ textAlign: 'center', marginBottom: '28px' }}>
          <div style={{ display: 'inline-flex', marginBottom: '14px' }}>
            <AppIcon />
          </div>
          <h1
            style={{
              color: C.text,
              fontSize: '30px',
              fontWeight: '800',
              margin: '0 0 4px',
              letterSpacing: '-0.5px',
            }}
          >
            Dorsal
          </h1>
          <p style={{ color: C.textMuted, fontSize: '14px', margin: 0 }}>
            Identificá y coleccioná camisetas
          </p>
        </div>

        {/* ── Card ── */}
        <div
          style={{
            background: C.bgCard,
            borderRadius: '24px',
            border: `1px solid ${C.border}`,
            padding: '32px 28px',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Gold top accent line */}
          <div
            aria-hidden
            style={{
              position: 'absolute',
              top: 0,
              left: '25%',
              right: '25%',
              height: '1px',
              background: `linear-gradient(90deg, transparent, rgba(196,147,69,0.5), transparent)`,
            }}
          />

          {/* ── Mode toggle (hidden in forgot mode) ── */}
          {mode !== 'forgot' && (
            <div
              style={{
                display: 'flex',
                background: '#040A05',
                borderRadius: '14px',
                padding: '4px',
                marginBottom: '24px',
                border: `1px solid ${C.border}`,
              }}
            >
              {(['signin', 'signup'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => changeMode(m)}
                  style={{
                    flex: 1,
                    padding: '11px 4px',
                    borderRadius: '11px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: '600',
                    fontFamily: 'inherit',
                    transition: 'all 0.18s ease',
                    background: mode === m ? C.gold : 'transparent',
                    color: mode === m ? '#FFF8EE' : C.textMuted,
                    boxShadow: mode === m ? '0 2px 10px rgba(196,147,69,0.22)' : 'none',
                  }}
                >
                  {m === 'signin' ? 'Iniciar sesión' : 'Crear cuenta'}
                </button>
              ))}
            </div>
          )}

          {/* ── Forgot header ── */}
          {mode === 'forgot' && (
            <div style={{ marginBottom: '20px' }}>
              <h2 style={{ color: C.text, fontSize: '17px', fontWeight: '700', margin: '0 0 6px' }}>
                Restablecer contraseña
              </h2>
              <p style={{ color: C.textMuted, fontSize: '13px', margin: 0, lineHeight: 1.6 }}>
                Ingresá tu email y te enviamos un enlace para restablecerla.
              </p>
            </div>
          )}

          {/* ── Feedback banners ── */}
          {error && (
            <div
              role="alert"
              style={{
                background: C.error,
                border: `1px solid ${C.errorBorder}`,
                borderRadius: '10px',
                padding: '12px 14px',
                color: C.errorText,
                fontSize: '13px',
                marginBottom: '16px',
                lineHeight: '1.5',
              }}
            >
              {error}
            </div>
          )}
          {success && (
            <div
              role="status"
              style={{
                background: C.success,
                border: `1px solid ${C.successBorder}`,
                borderRadius: '10px',
                padding: '12px 14px',
                color: C.successText,
                fontSize: '13px',
                marginBottom: '16px',
                lineHeight: '1.5',
              }}
            >
              {success}
            </div>
          )}

          {/* ── Form fields ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {mode === 'signup' && (
              <div>
                <Label>Nombre</Label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tu nombre"
                  autoComplete="name"
                  style={inputStyle(focusField, 'name')}
                  onFocus={() => setFocusField('name')}
                  onBlur={() => setFocusField(null)}
                />
              </div>
            )}

            <div>
              <Label>Email</Label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@email.com"
                autoComplete="email"
                style={inputStyle(focusField, 'email')}
                onFocus={() => setFocusField('email')}
                onBlur={() => setFocusField(null)}
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <Label noMargin>Contraseña</Label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => changeMode('forgot')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: C.gold,
                        fontSize: '12px',
                        cursor: 'pointer',
                        padding: 0,
                        fontFamily: 'inherit',
                      }}
                    >
                      ¿Olvidaste?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  style={inputStyle(focusField, 'password')}
                  onFocus={() => setFocusField('password')}
                  onBlur={() => setFocusField(null)}
                />
              </div>
            )}

            {/* ── Primary CTA ── */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              style={{
                width: '100%',
                background: loading ? '#4A3510' : C.gold,
                border: 'none',
                borderRadius: '13px',
                padding: '15px',
                color: loading ? C.gold : '#FFF8EE',
                fontSize: '16px',
                fontWeight: '700',
                cursor: loading ? 'not-allowed' : 'pointer',
                marginTop: '4px',
                boxShadow: loading ? 'none' : '0 6px 20px rgba(196,147,69,0.28)',
                fontFamily: 'inherit',
                transition: 'all 0.18s ease',
              }}
            >
              {loading
                ? 'Cargando...'
                : mode === 'signin'
                ? 'Ingresar'
                : mode === 'signup'
                ? 'Crear cuenta'
                : 'Enviar enlace'}
            </button>

            {/* ── Back link (forgot mode) ── */}
            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => changeMode('signin')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: C.textMuted,
                  fontSize: '13px',
                  cursor: 'pointer',
                  textAlign: 'center',
                  fontFamily: 'inherit',
                  marginTop: '-4px',
                }}
              >
                ← Volver al inicio de sesión
              </button>
            )}

            {/* ── Social auth (hidden in forgot mode) ── */}
            {mode !== 'forgot' && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '2px 0' }}>
                  <div style={{ flex: 1, height: '1px', background: C.border }} />
                  <span style={{ color: C.textMuted, fontSize: '12px' }}>o continuá con</span>
                  <div style={{ flex: 1, height: '1px', background: C.border }} />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  style={{
                    width: '100%',
                    background: C.bgInput,
                    border: `1px solid ${C.border}`,
                    borderRadius: '13px',
                    padding: '13px 16px',
                    color: C.textSecondary,
                    fontSize: '15px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '10px',
                    fontFamily: 'inherit',
                    transition: 'border-color 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = '#2D6A4F')}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = C.border)}
                >
                  <GoogleIcon />
                  Continuar con Google
                </button>
              </>
            )}
          </div>

          {/* ── Footer ── */}
          {mode !== 'forgot' && (
            <p
              style={{
                textAlign: 'center',
                color: C.textMuted,
                fontSize: '11px',
                margin: '24px 0 0',
                lineHeight: '1.6',
              }}
            >
              Al continuar aceptás los{' '}
              <span style={{ color: C.gold, cursor: 'pointer' }}>Términos de uso</span> y la{' '}
              <span style={{ color: C.gold, cursor: 'pointer' }}>Política de privacidad</span>
            </p>
          )}
        </div>

        {/* ── Continuar sin cuenta ── */}
        {mode !== 'forgot' && (
          <button
            type="button"
            onClick={() => navigate('/scan', { replace: true })}
            style={{
              width: '100%',
              background: 'none',
              border: 'none',
              color: C.textSecondary,
              fontSize: '14px',
              fontWeight: '500',
              cursor: 'pointer',
              fontFamily: 'inherit',
              marginTop: '20px',
              padding: '8px',
            }}
          >
            Continuar sin cuenta →
          </button>
        )}
      </div>
    </div>
  )
}

// ─── Tiny helpers ─────────────────────────────────────────────────────────────

function Label({ children, noMargin }: { children: React.ReactNode; noMargin?: boolean }) {
  return (
    <div
      style={{
        color: '#8FA994',
        fontSize: '11px',
        fontWeight: '700',
        letterSpacing: '0.8px',
        textTransform: 'uppercase',
        marginBottom: noMargin ? 0 : '6px',
      }}
    >
      {children}
    </div>
  )
}

/**
 * Map Supabase error messages to friendly Spanish equivalents.
 * Extend as needed.
 */
function translateError(msg: string): string {
  if (msg.includes('Invalid login credentials')) return 'Email o contraseña incorrectos.'
  if (msg.includes('Email not confirmed')) return 'Primero confirmá tu email haciendo clic en el enlace que te enviamos.'
  if (msg.includes('User already registered')) return 'Ya existe una cuenta con ese email. Iniciá sesión.'
  if (msg.includes('Password should be at least')) return 'La contraseña debe tener al menos 6 caracteres.'
  if (msg.includes('Unable to validate email')) return 'El formato del email no es válido.'
  return msg
}
