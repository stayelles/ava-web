'use client'

import {motion,useReducedMotion} from 'framer-motion'
import {duration, filterCatalog, initialFilters, money, validResult, winRate, type DemoResult, type Filters} from '../../lib/presetCatalog'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Clock3, Download, Layers3, Loader2, ShieldCheck, RotateCcw } from 'lucide-react'

const PRESETS_ENDPOINT = 'https://bmcvyvyjqxehwmkddtya.supabase.co/functions/v1/ava-presets'

type Preset = {
  demo_result?: DemoResult | null
  id: string
  slug: string
  title: string
  description: string
  compatible_plans: Array<'custom_pro' | 'custom_ultra' | 'custom_max'>
  market_scope?: Array<'boom' | 'crash' | 'gold'>
  minimum_equity_usd: number
  recommended_equity_min_usd: number | null
  recommended_equity_max_usd: number | null
  application_version: string
  revision: number
  published_at: string | null
  updated_at: string
}

const MARKET_NAMES = { boom: 'Boom', crash: 'Crash', gold: 'Gold' } as const
const supportsPrepaid = (p: Preset) => p.compatible_plans.includes('custom_max')
  && !!p.market_scope?.length && p.market_scope.every(m => Object.prototype.hasOwnProperty.call(MARKET_NAMES, m))

const PLAN_LABELS = {
  prepaid: 'Sans abonnement',
  custom_pro: 'Custom Pro',
  custom_ultra: 'Custom Ultra',
  custom_max: 'Custom Max / Spécial',
} as const

export default function PresetsPage() {
  const [presets, setPresets] = useState<Preset[]>([])
  const [filter, setFilter] = useState<'all' | keyof typeof PLAN_LABELS>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(PRESETS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'list', include_results: true }),
    })
      .then(async response => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok || data.ok === false) throw new Error(data.error ?? 'Bibliothèque indisponible.')
        setPresets(Array.isArray(data.presets) ? data.presets : [])
      })
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Bibliothèque indisponible.'))
      .finally(() => setLoading(false))
  }, [])

  const [criteria,setCriteria]=useState(initialFilters)
  const setField=(key:keyof Filters,value:string)=>setCriteria(current=>({...current,[key]:value}))
  const visible = useMemo(() => filterCatalog(filter === 'all' ? presets :
    presets.filter(preset => filter === 'prepaid' ? supportsPrepaid(preset) : preset.compatible_plans.includes(filter)), criteria),
    [filter,presets,criteria])
  const reduced = useReducedMotion()
  const fade = reduced ? {} : {initial:{opacity:0,y:8},animate:{opacity:1,y:0},transition:{duration:.24}}
  const controls = 'mt-2 h-10 w-full rounded-xl border border-white/10 bg-slate-950/80 px-3 text-sm font-medium text-white outline-none placeholder:text-slate-500 focus:border-rose-400'
  const reset = () => {setCriteria(initialFilters);setFilter('all')}
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#020617] text-white [color-scheme:dark]">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[540px] bg-[radial-gradient(ellipse_at_20%_0%,rgba(244,63,94,0.12),transparent_65%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-96 opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent)]" style={{backgroundImage:'radial-gradient(#64748b 0.7px, transparent 0.7px)',backgroundSize:'20px 20px'}} />
      <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-5 sm:px-7">
        <nav className="flex items-center justify-between gap-2 text-xs font-bold sm:text-sm">
          <Link href="/" className="inline-flex items-center gap-1 text-slate-300 hover:text-white"><ArrowLeft size={16}/> Ava</Link>
          <div className="flex items-center gap-3 sm:gap-6">
            <Link href="/downloads" className="text-slate-300 hover:text-white">Télécharger Desktop</Link>
            <Link href="/app" className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 hover:bg-white/10">Mon compte</Link>
          </div>
        </nav>

        <motion.header {...fade} className="mt-10 sm:mt-14">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.17em] text-rose-300"><Layers3 size={16}/> Ava Volatility · Bibliothèque officielle</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">Recettes de trading</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">Compare les presets testés en démo selon la durée, les gains encaissés et le capital conseillé. Les résultats passés ne garantissent aucun gain.</p>
        </motion.header>

        <motion.section {...fade} aria-label="Filtrer les recettes" className="mt-7 rounded-3xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'prepaid', 'custom_pro', 'custom_ultra', 'custom_max'] as const).map(item => (
              <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)} className={'rounded-full border px-3 py-2 text-xs font-bold transition-colors '+(filter===item?'border-rose-300/50 bg-rose-400/15 text-rose-100':'border-white/10 text-slate-300 hover:border-white/30')}>
                {item === 'all' ? 'Toutes les offres' : PLAN_LABELS[item]}
              </button>
            ))}
            <button type="button" className="ml-auto inline-flex items-center gap-1.5 px-1 py-2 text-xs text-slate-300 hover:text-white" onClick={reset}><RotateCcw size={13}/>Réinitialiser</button>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs font-semibold text-slate-300 sm:grid-cols-3 lg:grid-cols-5">
            <label className="col-span-2 sm:col-span-1">Marché
              <select value={criteria.market} className={controls} onChange={e=>setField('market',e.target.value)}>
                <option value="">Tous les marchés</option>
                {Object.entries(MARKET_NAMES).map(([k,name])=><option key={k} value={k}>{name}</option>)}
              </select>
            </label>
            {([['minutes','Durée min. (min)','95'],['gains','Gains min. ($)','100'],['capital','Capital conseillé max. ($)','666'],['winRate','Réussite min. (%)','90']] as const).map(([key,title,example])=>(
              <label key={key} className="flex flex-col justify-end">{title}
                <input type="number" step={key==='minutes'?1:0.01} inputMode={key==='minutes'?'numeric':'decimal'} min={key==='gains'?undefined:0} max={key==='winRate'?100:undefined}
                  className={controls} placeholder={'Ex. '+example} value={criteria[key]} onChange={e=>setField(key,e.target.value)}/>
              </label>
            ))}
          </div>
          {filter==='prepaid' && <p className="mt-3 text-xs text-slate-300">Avec tes crédits actifs, confirme les marchés dans Ava Desktop 1.6.91 ou plus récent, moteur arrêté.</p>}
        </motion.section>

        {loading && <p role="status" className="mt-12 flex items-center justify-center gap-3 text-slate-300"><Loader2 size={18} className="animate-spin"/> Chargement des recettes…</p>}
        {error && <p role="alert" className="mt-10 rounded-2xl bg-rose-400/10 p-5 text-rose-100">{error}</p>}
        {!loading && !error && <>
          <div className="my-5 flex flex-wrap items-center justify-between gap-2">
            <h2 aria-live="polite" className="text-sm font-bold">{visible.length} recette{visible.length!==1?'s':''}</h2>
            <select className="rounded-lg border border-white/10 bg-slate-950 px-2 py-2 text-xs font-semibold text-slate-200" aria-label="Trier par" value={criteria.sort} onChange={e=>setField('sort',e.target.value)}>
              <option value="latest">Plus récentes</option><option value="duration">Tests les plus longs</option>
              <option value="gains">Gains décroissants</option><option value="rate">Réussite décroissante</option>
              <option value="capital">Capital conseillé croissant</option>
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map(preset=>{
              const result=preset.demo_result
              const trial=validResult(result)?result:null
              return <motion.article {...fade} key={preset.id} className="flex min-w-0 flex-col rounded-3xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl transition-colors hover:border-rose-300/30">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-rose-300">{preset.market_scope?.map(m=>MARKET_NAMES[m]).join(' + ') || 'Ava Volatility'}</span>
                  <span className="inline-flex items-center gap-1.5 text-slate-300"><ShieldCheck size={14}/>Preset signé · r{preset.revision}</span>
                </div>
                <h3 className="mt-3 text-xl font-black tracking-tight [overflow-wrap:anywhere]">{preset.title}</h3>
                {preset.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300 [overflow-wrap:anywhere]">{preset.description}</p>}
                {trial ? <section aria-label="Résultats en démo" className="my-4 rounded-2xl border border-white/10 bg-slate-950/60 p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-300"><span className="font-bold text-rose-200">Test démo</span><span className="inline-flex items-center gap-1.5 tabular-nums"><Clock3 size={14}/>{duration(trial.duration_seconds)}</span></div>
                  <dl className="mt-4 grid grid-cols-2 gap-2 tabular-nums">
                    <div><dt className="text-xs text-slate-400">Gains encaissés</dt><dd className="mt-1 break-words text-xl font-black">{trial.realized_cents>0?'+':''}{money(trial.realized_cents)}</dd></div>
                    <div><dt className="text-xs text-slate-400">Réussite</dt><dd className="mt-1 text-xl font-black">{winRate(trial).toLocaleString('fr-FR',{maximumFractionDigits:2})} %</dd></div>
                    <div className="col-span-full text-xs text-slate-400"><dt className="sr-only">Clôtures gagnantes</dt><dd>{trial.wins} sur {trial.closed} clôtures gagnantes</dd></div>
                    <div className="col-span-full mt-2 flex flex-wrap justify-between gap-1 border-t border-white/10 pt-3 text-sm"><dt>Capital conseillé</dt><dd className="font-bold">{trial.advised_capital_cents===null?'Non mesuré':money(trial.advised_capital_cents)}</dd></div>
                  </dl>
                  <p className="mt-1 text-xs text-slate-400">Indication facultative pour ce test.</p>
                </section> : <p className="my-5 text-sm text-slate-400">Aucun relevé de test disponible.</p>}
                <div className="mt-auto flex flex-wrap gap-1.5 text-[11px] font-semibold text-slate-300">
                  {supportsPrepaid(preset) && <span className="rounded-full border border-white/10 px-2 py-1">Sans abonnement</span>}
                  {preset.compatible_plans.map(p=><span key={p} className="rounded-full border border-white/10 px-2 py-1">{PLAN_LABELS[p]}</span>)}
                </div>
                <p className="mt-4 text-xs text-slate-300">Minimum obligatoire · <strong className="text-white">{Number(preset.minimum_equity_usd||0).toLocaleString('fr-FR')} $</strong></p>
                {!trial && (preset.recommended_equity_min_usd!=null || preset.recommended_equity_max_usd!=null) && <p className="mt-1 text-xs text-slate-400">Capital conseillé · {preset.recommended_equity_min_usd??'—'} à {preset.recommended_equity_max_usd==null?'illimité':preset.recommended_equity_max_usd+' $'}</p>}
                <a href={`ava://preset/${preset.id}?revision=${preset.revision}`} className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-3 py-3 text-sm font-bold text-white transition-colors hover:bg-rose-500"><Download size={16}/> Installer dans Ava Desktop</a>
                <p className="mt-3 text-center text-xs text-slate-400">Publié le {new Date(preset.published_at??preset.updated_at).toLocaleDateString('fr-FR')} · Desktop {preset.application_version}</p>
              </motion.article>
            })}
          </div>
          {!visible.length && <div className="my-10 rounded-3xl border border-white/10 p-8 text-center text-sm text-slate-300">Aucune recette ne correspond à ces filtres. <button onClick={reset} className="font-bold text-rose-200 underline">Tout afficher</button></div>}
        </>}
        <p className="mx-auto mt-8 max-w-3xl text-center text-sm leading-6 text-slate-400">Les gains encaissés portent sur les positions clôturées. Le résultat du compte peut être inférieur. Ava Desktop vérifie la signature, ton offre et le minimum obligatoire avant l’installation.</p>
      </div>
    </main>
  )
}
