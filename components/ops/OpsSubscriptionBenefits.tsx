'use client'

import { useRef, useState } from 'react'

type Call = (payload: Record<string, unknown>) => Promise<Record<string, unknown>>
export type BenefitPolicy = { user_id: string; extension_days: number; extension_count: number; upgrade_days: number; upgrade_count: number; revision: number }
type Account = { email: string; plan: string; expiry: string | null; used: number; month_used: number; bonus: string | null; bonus_end: string | null; expected: Record<string, unknown> }
type Kind = 'extend' | 'upgrade' | 'reset'
const card = 'space-y-4 rounded-2xl border border-white/10 bg-white/[0.025] p-5'
const button = 'rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40'
const field = 'ops-input mt-1'
const planNames: Record<string,string> = { custom_pro: 'Pro', custom_ultra: 'Ultra', custom_max: 'Max', custom_max_2: 'Max 2 · Spécial', custom_simple: 'Simple', free: 'Gratuit' }
const ranks: Record<string,number> = {custom:1, custom_starter:1, custom_simple:1, pro_plus:2, custom_pro:2, custom_ultra:3, custom_max:4, custom_max_2:5}
const showDate = (value: string | null) => value ? new Date(value).toLocaleString('fr-FR') : 'Aucune échéance'
const errors: Record<string,string> = {
  BENEFIT_CLIENT_UNKNOWN: 'Aucun compte actif accessible pour cette adresse.',
  BENEFIT_NO_SUBSCRIPTION: 'Ce compte ne possède pas d’abonnement à durée déterminée.',
  BENEFIT_DENIED: 'Votre accès à cette action a été retiré.',
  BENEFIT_DURATION: 'La durée dépasse votre autorisation ou son unité est incorrecte.',
  BENEFIT_REASON: 'Saisissez un motif de 1 à 1 500 caractères.',
  BENEFIT_QUOTA: 'Le quota de ce client est atteint.',
  BENEFIT_PLAN_DENIED: 'Cette formule est réservée au propriétaire.',
  BENEFIT_STALE: 'La fiche a changé. Rechargez-la avant de confirmer.',
  BENEFIT_UPGRADE_REQUIRED: 'Choisissez une formule supérieure pour un abonnement actif.',
  BENEFIT_ALREADY_ACTIVE: 'Un avantage temporaire est déjà en cours.',
  BENEFIT_CONTRACT_REVIEW: 'Le contrat de paiement doit être vérifié avant de modifier les droits.',
  BENEFIT_NO_QUOTA: 'Aucune prolongation déléguée à réautoriser.',
  BENEFIT_INVALID: 'Valeurs non valides. Vérifiez la durée et les limites.',
}
const explain = (e: unknown) => e instanceof Error ? errors[e.message] || e.message : 'Service indisponible.'

export function OpsSubscriptionBenefits({ call, owner, policy }: {call: Call; owner: boolean; policy?: BenefitPolicy}) {
  const [email, setEmail] = useState('')
  const [account,setAccount] = useState<Account | null>(null)
  const [kind,setKind] = useState<Kind>(owner || policy?.extension_days ? 'extend' : 'upgrade')
  const [duration,setDuration] = useState('5')
  const [unit,setUnit] = useState('days')
  const [plan,setPlan] = useState('custom_max')
  const [reason,setReason] = useState('')
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const [error,setError] = useState('')
  const pending = useRef<{ signature: string; id: string } | null>(null)
  const inFlight = useRef(false)
  const lookup = async (target: string) => {
    const result = await call({ action: 'benefit_lookup', email: target })
    setAccount(result.benefit as Account)
  }
  async function search() {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true); setAccount(null); setNotice(''); setError('')
    try { await lookup(email.trim()) } catch (e) { setError(explain(e)) }
    finally { setBusy(false); inFlight.current = false }
  }
  const cap = kind === 'upgrade' ? policy?.upgrade_days : policy?.extension_days
  const limitReached = !owner && account && (kind === 'extend' ? account.used >= (policy?.extension_count ?? 0) : account.month_used >= (policy?.upgrade_count ?? 0))
  const allowedPlans = Object.keys(planNames).filter(value => ranks[value] > Math.max(ranks[account?.plan ?? ''] || 0, ranks[account?.bonus ?? ''] || 0) && (owner || value !== 'custom_max_2'))
  const chosenPlan = allowedPlans.includes(plan) ? plan : allowedPlans[0]
  const minutes = Number(duration) * (unit === 'days' ? 1440 : 1)
  async function apply() {
    if (!account || inFlight.current) return
    inFlight.current = true
    setBusy(true); setError(''); setNotice('')
    const data = {action: 'benefit_' + kind, email: account.email, expected: account.expected, minutes: kind === 'reset' ? 0 : minutes,
      plan: kind === 'upgrade' ? chosenPlan : null, reason: reason.trim()}
    const signature = JSON.stringify(data)
    if (pending.current?.signature !== signature) pending.current = {signature,id: crypto.randomUUID()}
    try {
      const result = await call({...data, request_id: pending.current.id})
      const receipt = result.benefit as {ends_at:string|null}
      setNotice(kind === 'reset' ? 'Le compteur des prolongations a été remis à zéro.' :
        (kind === 'extend' ? 'Abonnement prolongé' : 'Surclassement accordé') + ' jusqu’au ' + showDate(receipt.ends_at) + '. Notification au propriétaire enregistrée.')
      setReason(''); setAccount(null)
      await lookup(account.email)
    } catch (e) { setError(explain(e)) }
    finally { setBusy(false); inFlight.current = false }
  }
  return <section className={card + ' mt-5 max-w-2xl'}>
    <h2 className="text-lg font-bold">Abonnements</h2>
    <form className="flex items-end gap-3" onSubmit={e=>{e.preventDefault(); void search()}}>
      <label className="grow text-sm">E-mail du client<input type="email" required disabled={busy} className={field} value={email} onChange={e=>{setEmail(e.target.value); setAccount(null);setNotice('');setError('')}} /></label>
      <button className={button} disabled={busy}>Rechercher</button>
    </form>
    {account && <form className="space-y-4" onSubmit={e=>{e.preventDefault(); void apply()}}>
      <div className="rounded-xl bg-white/5 p-3 text-sm"><strong>{account.email}</strong><p>Abonnement {planNames[account.plan] || account.plan} · {showDate(account.expiry)}</p>
      {account.bonus && <p>Avantage {planNames[account.bonus]} jusqu’au {showDate(account.bonus_end)}</p>}</div>
      <p className="text-sm text-slate-300">Prolongations déléguées utilisées · {account.used}{!owner && ' / ' + policy?.extension_count}<br/>Surclassements délégués ce mois-ci · {account.month_used}{!owner && ' / ' + policy?.upgrade_count}</p>
      <fieldset disabled={busy} className="space-y-3">
        <label className="block text-sm">Action<select className={field} value={kind} onChange={e=>setKind(e.target.value as Kind)}>
          {(owner || !!policy?.extension_days) && <option value="extend">Prolonger l’abonnement</option>}
          {(owner || !!policy?.upgrade_days) && <option value="upgrade">Accorder un surclassement temporaire</option>}
          {owner && <option value="reset">Réautoriser les prolongations sur ce compte</option>}
        </select></label>
        {kind === 'upgrade' && <label className="block text-sm">Formule temporaire<select className={field} value={chosenPlan || ''} onChange={e=>setPlan(e.target.value)}>
          {!allowedPlans.length && <option value="">Aucune formule supérieure disponible</option>}
          {allowedPlans.map(p=><option key={p} value={p}>{planNames[p]}</option>)}</select></label>}
        {kind !== 'reset' && <div className="flex gap-3"><label className="grow text-sm">Durée {owner ? '' : 'en jours (maximum ' + cap + ')'}
          <input required className={field} value={duration} type="number" step="1" min="1" max={owner ? undefined : cap} onChange={e=>setDuration(e.target.value)} /></label>
          {owner && <label className="text-sm">Unité<select className={field} value={unit} onChange={e=>setUnit(e.target.value)}><option value="days">Jours</option><option value="minutes">Minutes</option></select></label>}</div>}
        <label className="block text-sm">Motif obligatoire<textarea required maxLength={1500} className={field} value={reason} onChange={e=>setReason(e.target.value)} /></label>
        {limitReached && <p className="text-sm text-amber-300">{kind === 'extend' ? 'Limite atteinte. Le propriétaire peut réautoriser ce compte.' : 'Quota mensuel atteint pour ce compte.'}</p>}
        <button className={button} disabled={busy || !reason.trim() || Boolean(limitReached) || (kind==='reset' ? !account.used : !Number.isSafeInteger(minutes) || minutes<=0)
          || (kind==='upgrade' && (!chosenPlan || (!owner && Boolean(account.bonus))))}> {kind==='upgrade'?'Accorder le surclassement':kind==='reset'?'Réautoriser ce compte':'Confirmer la prolongation'}</button>
      </fieldset>
    </form>}
    {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
    {notice && <p role="status" className="text-sm text-emerald-300">{notice}</p>}
  </section>
}

export function BenefitPolicyEditor({ person, policy, call, onSaved }: {person:{user_id:string;display_name:string}; policy?:BenefitPolicy; call:Call; onSaved:()=>Promise<void>}) {
  const [extend, setExtend] = useState(Boolean(policy?.extension_days))
  const [upgrade, setUpgrade] = useState(Boolean(policy?.upgrade_days))
  const [values, setValues] = useState({
    extension_days: String(policy?.extension_days || 5), extension_count: String(policy?.extension_count || 2),
    upgrade_days: String(policy?.upgrade_days || 10), upgrade_count: String(policy?.upgrade_count || 2),
  })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  function limit(key: keyof typeof values, label: string) {
    return <label className="text-sm">{label}<input className={field} type="number" required min="1" step="1"
      value={values[key]} onChange={event => setValues({...values, [key]:event.target.value})} /></label>
  }
  return <form className={card} onSubmit={async event => {
    event.preventDefault()
    setBusy(true); setMessage('')
    try {
      await call({action:'benefit_policy', employee_id:person.user_id, revision:policy?.revision ?? 0,
        extension_days:extend ? Number(values.extension_days) : 0, extension_count:extend ? Number(values.extension_count) : 0,
        upgrade_days:upgrade ? Number(values.upgrade_days) : 0, upgrade_count:upgrade ? Number(values.upgrade_count) : 0})
      await onSaved(); setMessage('Droits d’abonnement enregistrés.')
    } catch (error) { setMessage(explain(error)) } finally { setBusy(false) }
  }}>
    <h3 className="font-bold">Droits d’abonnement</h3>
    <fieldset disabled={busy} className="space-y-4">
      <label className="flex items-center gap-2"><input type="checkbox" checked={extend} onChange={e=>setExtend(e.target.checked)} />Prolonger un abonnement</label>
      {extend && <div className="grid gap-3 sm:grid-cols-2">{limit('extension_days','Jours maximum par prolongation')}{limit('extension_count','Prolongations par compte avant réautorisation')}</div>}
      <label className="flex items-center gap-2"><input type="checkbox" checked={upgrade} onChange={e=>setUpgrade(e.target.checked)} />Accorder un surclassement temporaire jusqu’à Max</label>
      {upgrade && <div className="grid gap-3 sm:grid-cols-2">{limit('upgrade_days','Jours maximum par surclassement')}{limit('upgrade_count','Surclassements par compte et par mois')}</div>}
      <button className={button}>Enregistrer les droits d’abonnement</button>
    </fieldset>
    {message && <p role="status" className="text-sm">{message}</p>}
  </form>
}
