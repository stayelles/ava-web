'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Script from 'next/script'
import { ArrowRight, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { motion } from 'framer-motion'

type MfaPrompt = { required: boolean; qrCode?: string; secret?: string }

interface Props {
  language?: 'fr' | 'en' | 'es' | 'de'
  challenge?: string
  embeddedIntro?: {title: string; subtitle: string}
  translations?: Record<string,string>
  loading: boolean
  error: string
  onOtpRequest: (email: string, turnstileToken?: string) => Promise<{
    ok: boolean
    error?: string
    captchaRequired?: boolean
    captchaSiteKey?: string
    captchaAction?: string
  }>
  onOtpVerify: (email: string, code: string) => Promise<{ ok: boolean; error?: string; mfa?: MfaPrompt }>
  onMfaVerify: (code: string) => Promise<{ ok: boolean; error?: string }>
}

type Step = 'email' | 'otp' | 'mfa'

export function LoginScreen({ loading, error, onOtpRequest, onOtpVerify, onMfaVerify, language='fr', translations={}, challenge, embeddedIntro }: Props) {
  const t=(fr:string,en:string)=>translations[en]||(language==='en'?en:fr)
  const authErrors:Record<string,string>={"Impossible d’envoyer le code pour le moment.": "Unable to send the code right now.", "Code incorrect ou expiré.": "Incorrect or expired code.", "Ce compte nécessite une vérification manuelle du support.": "This account requires a manual support review.", "Connexion sécurisée indisponible. Réessayez.": "Secure sign-in unavailable. Please retry.", "Code d’authentification incorrect ou expiré.": "Incorrect or expired authentication code."}
  authErrors['Le serveur met trop de temps à répondre. Vérifiez vos e-mails avant de réessayer.'] = 'The server is taking too long. Check your email before retrying.'
  authErrors['Trop de demandes. Patientez une minute avant de réessayer.'] = 'Too many requests. Wait a minute before retrying.'
  const errorText=(value:string)=>translations[authErrors[value]||value]||(language==='en'?(authErrors[value]||value):value)
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [localError, setLocalError] = useState('')
  const [mfa, setMfa] = useState<MfaPrompt | null>(null)
  const [captcha, setCaptcha] = useState<{ siteKey: string; action: string } | null>(null)
  const [turnstileToken, setTurnstileToken] = useState('')
  const captchaRef = useRef<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<string | null>(null)

  const renderCaptcha = () => {
    if (!captcha || !captchaRef.current || !window.turnstile || widgetIdRef.current) return
    widgetIdRef.current = window.turnstile.render(captchaRef.current, {
      sitekey: captcha.siteKey,
      action: captcha.action,
      theme: embeddedIntro ? 'light' : 'dark',
      language,
      callback: (token: string) => { setTurnstileToken(token); setLocalError('') },
      'expired-callback': () => setTurnstileToken(''),
      'error-callback': () => { setTurnstileToken(''); setLocalError(t("Vérification anti-robot indisponible. Réessayez.","Anti-bot verification unavailable. Please retry.")) },
    })
  }

  useEffect(() => {
    renderCaptcha()
    return () => {
      if (widgetIdRef.current && window.turnstile) window.turnstile.remove(widgetIdRef.current)
      widgetIdRef.current = null
    }
  // renderCaptcha intentionally depends on the current challenge only.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captcha])

  // A reload while reading the email must return to code entry in this tab.
  // The email is a display hint. The OTP and session are never cached here.
  const pendingKey = 'ava-noverive-pending-otp'
  useEffect(() => {
    if (!challenge) return
    try {
      const pending = JSON.parse(sessionStorage.getItem(pendingKey) || 'null')
      if (pending?.challenge === challenge && pending.until > Date.now() && typeof pending.email === 'string') {
        setEmail(pending.email)
        setStep('otp')
      } else sessionStorage.removeItem(pendingKey)
    } catch {}
  }, [challenge])
  function forgetPending() {
    if (challenge) try { sessionStorage.removeItem(pendingKey) } catch {}
  }
  const submittingRef = useRef(false)
  const submit = async () => {
    if (loading || submittingRef.current) return
    submittingRef.current = true
    try {
    setLocalError('')
    if (step === 'email') {
      if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setLocalError(t("Entrez une adresse e-mail valide.","Enter a valid email address."))
      if (captcha && !turnstileToken) return setLocalError(t("Terminez la vérification anti-robot.","Complete the anti-bot verification."))
      const result = await onOtpRequest(email, turnstileToken || undefined)
      if (result.ok) {
        if (challenge) try {
          sessionStorage.setItem(pendingKey, JSON.stringify({challenge,email:email.trim(),until:Date.now()+300_000}))
        } catch {}
        setCode('')
        setCaptcha(null)
        setTurnstileToken('')
        setStep('otp')
      } else if (result.captchaRequired && result.captchaSiteKey) {
        widgetIdRef.current = null
        setTurnstileToken('')
        setCaptcha({ siteKey: result.captchaSiteKey, action: result.captchaAction ?? 'ava_web_otp' })
        setLocalError(t("Confirmez que vous n’êtes pas un robot, puis continuez.","Confirm you are not a robot, then continue."))
      } else {
        if (captcha) {
          if (widgetIdRef.current && window.turnstile) window.turnstile.remove(widgetIdRef.current)
          widgetIdRef.current = null
          setTurnstileToken('')
          setCaptcha({ ...captcha })
        }
        setLocalError(result.error ?? '')
      }
      return
    }
    if (!/^\d{6}$/.test(code)) return setLocalError(t("Le code doit contenir 6 chiffres.","The code must contain 6 digits."))
    if (step === 'otp') {
      const result = await onOtpVerify(email, code)
      if (result.ok || result.mfa?.required) forgetPending()
      if (result.mfa?.required) {
        setMfa(result.mfa)
        setCode('')
        setStep('mfa')
      } else if (!result.ok) setLocalError(result.error ?? '')
      return
    }
    const result = await onMfaVerify(code)
    if (!result.ok) setLocalError(result.error ?? '')
    } finally { submittingRef.current = false }
  }

  const title = step === 'email' ? t("Connexion ou création de compte","Sign in or create an account") : step === 'otp' ? t("Vérifiez votre e-mail","Check your email") : t("Protection administrateur","Administrator protection")
  const subtitle = step === 'email'
    ? t("Un seul code temporaire, sans mot de passe","One temporary code, no password")
    : step === 'otp'
      ? t('Code envoyé à ','Code sent to ')+email.trim()
      : t("Authentification TOTP obligatoire","TOTP authentication required")

  const fields = (
    <>
        <div className="mb-8 flex flex-col items-center text-center">
          {!embeddedIntro && <div className="mb-4 h-[88px] w-[88px] overflow-hidden rounded-full shadow-[0_0_60px_rgba(225,29,72,0.45)]">
            <Image src="/logo.png" alt="Ava" width={88} height={88} className="h-full w-full object-cover" />
          </div>}
          <h1 className="text-2xl font-black tracking-tight text-white">{step === 'email' && embeddedIntro ? embeddedIntro.title : title}</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">{step === 'email' && embeddedIntro ? embeddedIntro.subtitle : subtitle}</p>
        </div>

        {step === 'mfa' && mfa?.qrCode && (
          <div data-auth-mfa className="mb-5 rounded-2xl border border-rose-400/20 bg-rose-400/[0.06] p-4 text-center">
            <p className="mb-3 text-xs leading-relaxed text-slate-300">
              {t('Scannez ce QR code avec votre application d’authentification, puis saisissez le code à six chiffres.','Scan this QR code with your authenticator app, then enter the six-digit code.')}
            </p>
            {/* Supabase returns a data URL for the enrollment QR code. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mfa.qrCode} alt={t('Code QR TOTP Ava','Ava TOTP QR code')} className="mx-auto h-44 w-44 rounded-xl bg-white p-2" />
            {mfa.secret && <p className="mt-3 break-all font-mono text-[10px] text-slate-500">{t('Clé manuelle : ','Manual key: ')}{mfa.secret}</p>}
          </div>
        )}

        <div className="space-y-3">
          {step === 'email' ? (
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-slate-600">E-mail</span>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" size={17} />
                <input
                  type="email" value={email} onChange={event => {
                    setEmail(event.target.value)
                    setCaptcha(null)
                    setTurnstileToken('')
                    widgetIdRef.current = null
                  }}
                  onKeyDown={event => event.key === 'Enter' && void submit()}
                  autoComplete="email" placeholder={t('votre@email.com','you@email.com')}
                  className="w-full rounded-2xl border border-white/[0.09] bg-white/[0.05] py-3.5 pl-11 pr-4 text-[15px] text-slate-50 outline-none transition focus:border-rose-500/50"
                />
              </div>
            </label>
          ) : (
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-slate-600">
                {step === 'otp' ? t("Code e-mail","Email code") : t("Code TOTP","TOTP code")}
              </span>
              <div className="relative">
                {step === 'otp'
                  ? <LockKeyhole className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" size={17} />
                  : <ShieldCheck className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" size={17} />}
                <input
                  type="text" inputMode="numeric" autoComplete="one-time-code"
                  value={code} onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  onKeyDown={event => event.key === 'Enter' && void submit()}
                  placeholder="000000"
                  className="w-full rounded-2xl border border-white/[0.09] bg-white/[0.05] py-3.5 pl-11 pr-4 font-mono text-lg tracking-[0.28em] text-slate-50 outline-none transition focus:border-rose-500/50"
                />
              </div>
            </label>
          )}

          {step === 'email' && captcha && (
            <div data-auth-captcha className="rounded-2xl border border-white/[0.09] bg-white/[0.025] p-3">
              <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={renderCaptcha} />
              <div ref={captchaRef} className="flex min-h-[65px] items-center justify-center" />
            </div>
          )}

          {(localError || error) && <p role="alert" className="text-sm text-rose-400">{errorText(localError || error)}</p>}

          <button data-auth-primary
            onClick={() => void submit()} disabled={loading}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3.5 text-sm font-bold text-white shadow-[0_4px_24px_rgba(225,29,72,0.35)] transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? <span key="progress" className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <><span key="label">{step === 'email' ? t("Recevoir le code","Send me a code") : t("Continuer","Continue")}</span><ArrowRight size={15} /></>}
          </button>

          {step !== 'email' && (
            <button data-auth-secondary
              onClick={() => { forgetPending(); setStep('email'); setCode(''); setMfa(null); setLocalError('') }}
              className="w-full pt-2 text-xs font-semibold text-slate-500 hover:text-slate-300"
            >
              {t('Utiliser une autre adresse','Use another email address')}
            </button>
          )}
        </div>

        <div data-auth-note className="mt-7 flex gap-3 rounded-2xl border border-emerald-400/10 bg-emerald-400/[0.04] p-3.5">
          <ShieldCheck className="mt-0.5 shrink-0 text-emerald-400" size={17} />
          <p className="text-[11px] leading-relaxed text-slate-500">
            {t('Si l’adresse est nouvelle, Ava crée le compte uniquement après validation du code e-mail. Les comptes privilégiés exigent aussi une seconde vérification TOTP.','New accounts are created only after email verification. Privileged accounts also require TOTP verification.')}
          </p>
        </div>
    </>
  )
  if (embeddedIntro) return fields
  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-[#020617]">
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(ellipse_80%_60%_at_50%_35%,rgba(225,29,72,0.09),transparent_65%)]" />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="relative w-full max-w-sm rounded-[28px] border border-white/[0.08] bg-white/[0.03] p-9 backdrop-blur-2xl"
      >
        {fields}
      </motion.div>
    </div>
  )
}
