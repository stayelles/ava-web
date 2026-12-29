'use client'

import { useState, useEffect, useRef } from 'react'
import { Eye, RefreshCw, ShieldCheck } from 'lucide-react'

type Call = (payload: Record<string, unknown>)=>Promise<Record<string, unknown>>
type Report={id:string;created_at:string;version:string;gold:{symbol?:string;available?:boolean;age_seconds?:number;version?:string;last_execution_result?:string;positions?:{count:number};pending?:{count:number}}}
type State={active:boolean;expires_at:string|null;eligible:boolean;server_time:string;diagnostic?:Report|null}
const style='rounded-xl border border-white/15 px-3 py-2 text-sm font-bold disabled:opacity-40 enabled:hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300'
const date=(v:string)=>new Date(v).toLocaleString('fr-FR')

export function StrategyAssistance({target,reason,call}:{target:string;reason:string;call:Call}) {
  const [minutes,setMinutes]=useState(15)
  const [info,setInfo]=useState<State|null>(null)
  const [report,setReport]=useState<Report|null|undefined>()
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const latest=useRef(0)
  const valid=reason.trim().length>=10 && reason.trim().length<=1000
  const read=async(operation:'grant'|'status'|'revoke'|'diagnostic')=>{
    if(!valid)return
    const id=++latest.current
    setBusy(true);setNotice('')
    if(operation==='diagnostic')setReport(undefined)
    try{
      const data=await call({action:'strategy_access',target_user_id:target,operation,reason:reason.trim(),
        ...(operation==='grant'?{minutes}:{})}) as unknown as State
      if(id!==latest.current)return
      setInfo(data)
      if(operation==='diagnostic')setReport(data.diagnostic??null)
      if(operation==='grant'&&data.active)setNotice('Demandez au client de cliquer sur « Actualiser l’accès » dans Ava Desktop.')
      if(operation==='revoke')setNotice('Accès révoqué. La vue se ferme au prochain contrôle, sous 30 secondes.')
    }catch(error){
      if(id!==latest.current)return
      setInfo(null)
      setNotice(error instanceof Error ? error.message : 'Vérification indisponible. Actualisez le statut.')
    }finally{if(id===latest.current)setBusy(false)}
  }
  useEffect(()=>{
    void read('status')
    return ()=>{latest.current++}
    // Remount for each selected account. Editing the reason alone sends no request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[target])
  useEffect(()=>{
    if(!info?.active||!info.expires_at)return
    const timer=setTimeout(()=>{setInfo({...info,active:false});setNotice('Autorisation expirée.')},
      Math.max(0,Date.parse(info.expires_at)-Date.parse(info.server_time)))
    return ()=>clearTimeout(timer)
  },[info])
  return <section className="space-y-4 rounded-2xl border border-teal-300/20 bg-teal-300/[0.03] p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-bold"><Eye size={18} className="text-teal-300"/>Réglages Desktop · Sans abonnement</h3>
      <button type="button" className={style+' flex items-center gap-2'} onClick={()=>read('status')} disabled={busy||!valid}><RefreshCw size={14}/>Actualiser</button>
    </div>
    <p className="text-sm leading-6 text-slate-300">Le client pourra consulter ses propres réglages Boom, Crash et Gold en lecture seule. La session en cours reste active.</p>
    <p role="status" className="text-sm font-bold text-teal-200">{info?.active&&info.expires_at ? 'Accès ouvert jusqu’au '+date(info.expires_at) : !info ? 'Statut à vérifier' :
      info.eligible?'Réglages masqués':'Accès réservé à un compte sans abonnement ayant activé ses crédits.'}</p>
    <div className="flex flex-wrap items-center gap-2">
      <select aria-label="Durée de visibilité" className="ops-input" style={{width:'auto'}} disabled={busy||!info?.eligible} value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>
        <option value="15">15 minutes</option><option value="30">30 minutes</option><option value="60">1 heure</option>
      </select>
      <button type="button" className={style+' flex items-center gap-2 bg-teal-300/10 text-teal-200'} disabled={!valid||busy||!info?.eligible} onClick={()=>read('grant')}>
        <ShieldCheck size={16}/>{info?.active?'Renouveler à partir de maintenant':'Autoriser la consultation'}</button>
      {info?.active&&<button type="button" disabled={busy||!valid} className={style+' text-rose-200'} onClick={()=>read('revoke')}>Révoquer</button>}
    </div>
    {!valid&&<p className="text-sm text-amber-200">Précisez le motif de votre intervention (10 à 1 000 caractères).</p>}
    {notice&&<p role="status" className="text-sm text-amber-100">{notice}</p>}
    <div className="space-y-3 border-t border-white/10 pt-4">
      <button type="button" disabled={busy||!valid} className={style} onClick={()=>read('diagnostic')}>Consulter le dernier diagnostic Gold</button>
      {report===null&&<p role="status" className="text-sm">Aucun relevé Gold reçu. Demandez au client d’envoyer un diagnostic depuis Ava Desktop 1.6.91 ou une version ultérieure.</p>}
      {report&&<div className="space-y-2 break-words text-sm text-slate-300">
        <p>Reçu le {date(report.created_at)} · Ava {report.version} · {report.id.slice(0,8)}</p>
        <p>{report.gold.available ? [report.gold.symbol,'Bridge '+(report.gold.version??'—'),(report.gold.positions?.count??'—')+' positions',
          (report.gold.pending?.count??'—')+' ordres en attente','Dernière mise à jour '+(report.gold.age_seconds??'—')+' s avant le relevé'].join(' · ') :
          'Signal Gold indisponible au moment du diagnostic.'}</p>
        {report.gold.last_execution_result&&<p>{String(report.gold.last_execution_result)}</p>}
        <details><summary className="cursor-pointer font-bold text-teal-200">Détails de la grille, des positions et des ordres</summary>
          <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-black/30 p-3 text-xs">{JSON.stringify(report.gold,null,2)}</pre></details>
        <button type="button" className={style} onClick={()=>setReport(undefined)}>Masquer le diagnostic</button>
      </div>}
    </div>
  </section>
}
