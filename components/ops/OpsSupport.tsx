'use client'

import { useEffect, useRef, useState } from 'react'
import { Bot, ImagePlus, Loader2, Send, Trash2, X } from 'lucide-react'
import { motion } from 'framer-motion'

type Turn = { question: string; answer: string; attached: boolean; fallback: boolean }
type Props = {
  call: (payload: Record<string, unknown>) => Promise<Record<string, unknown>>
  target?: string
  reason?: string
  onClients?: () => void
}

const notices: Record<string, string> = {
  MFA_AAL2_REQUIRED: 'Reconnectez-vous à OpS avec la double authentification.',
  PERMISSION_DENIED: 'Votre accès à l’assistant a changé. Actualisez OpS.',
  SUPPORT_RATE_LIMIT: 'Trop de messages rapprochés. Réessayez dans une minute.',
  SUPPORT_INPUT: 'Retirez les codes, mots de passe et numéros de compte du message et vérifiez la capture.',
  CLIENT_PERMISSION_DENIED: 'Accès à cette fiche retiré. Sélectionnez un client autorisé.',
  REASON_REQUIRED: 'Précisez le motif de votre intervention avant de continuer.',
  OPS_ACCESS_DENIED: 'Votre accès a changé. Reconnectez-vous à OpS.',
}
const control = 'inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-200 hover:bg-white/10 disabled:opacity-40'
async function screenshot(file: File) {
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 10000000) throw new Error()
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1,Math.round(bitmap.width*ratio))
    canvas.height = Math.max(1,Math.round(bitmap.height*ratio))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error()
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    const image = canvas.toDataURL('image/jpeg',0.82)
    if (image.length > 1500000) throw new Error()
    return image
  } finally { bitmap.close() }
}

export function OpsSupport({call, target, reason, onClients}: Props) {
  const [turns,setTurns] = useState<Turn[]>([])
  const [text,setText] = useState('')
  const [pending,setPending] = useState('')
  const [image,setImage] = useState('')
  const [masked,setMasked] = useState(false)
  const [reading,setReading] = useState(false)
  const [error,setError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const locked = useRef(false)
  useEffect(() => { if (log.current) log.current.scrollTop=log.current.scrollHeight }, [turns,pending])
  async function attach(f: File) {
    if (reading || locked.current) return
    setReading(true); setError(''); setImage(''); setMasked(false)
    try { setImage(await screenshot(f)) }
    catch { setError('Recadrez la capture ou choisissez une image PNG, JPG ou WebP de moins de 10 Mo.') }
    finally { setReading(false) }
  }
  const enabled = !!text.trim() && !pending && !reading && (!image || masked) && (!target || (reason?.trim().length || 0)>=10)
  async function send() {
    if (!enabled || locked.current) return
    locked.current=true
    const question=text.trim()
    setPending(question); setError('')
    try {
      const result=await call({action:'support_chat', question, ...(target ? {target_user_id:target,reason} : {}),
        history:turns.slice(-6).map(t=>({question:t.question,answer:t.answer})), ...(image ? {image,masked} : {})})
      if (typeof result.answer!=='string' || !result.answer.trim()) throw new Error()
      const answer=result.answer
      setTurns(prev=>[...prev.slice(-29),{question,answer,attached:!!image,fallback:result.source==='local'}])
      setText(''); setImage(''); setMasked(false)
    } catch (e) {
      const code=e instanceof Error?e.message:''
      if (['CLIENT_PERMISSION_DENIED','OPS_ACCESS_DENIED','PERMISSION_DENIED','MFA_AAL2_REQUIRED'].includes(code)) {
        setTurns([]);setImage('');setText('');setMasked(false)
      }
      setError(notices[code] || 'La réponse n’a pas pu être chargée. Vérifiez votre session OpS et réessayez.')
    } finally { locked.current=false; setPending(''); field.current?.focus() }
  }
  return <motion.section initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} aria-label="Assistant OpS" className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl sm:p-5">
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-24 opacity-30" style={{backgroundImage:'radial-gradient(#64748b 0.6px, transparent 0.7px)',backgroundSize:'16px 16px'}}/>
    <div className="flex flex-wrap items-center gap-3">
      <Bot className="text-rose-400" size={25}/>
      <div className="flex-1"><h3 className="font-bold text-white">Assistant OpS</h3>
        <p className="text-xs text-slate-400">{target?'Fiche sélectionnée · lecture seule':'Aide générale · aucun dossier consulté'}</p>
      </div>
      {onClients && <button className={control} onClick={onClients}>Consulter un client</button>}
      {!!turns.length && <button disabled={!!pending} className={control} onClick={()=>{setTurns([]);setText('');setError('');setImage('');setMasked(false)}}><Trash2 size={15}/>Effacer</button>}
    </div>
    {!turns.length && !pending && <div className="my-4 flex flex-wrap gap-2">
      {(target?['Pourquoi Ava Cloud indique déconnecté ?','Pourquoi une seule position à la fois ?','Que vérifier pour cet abonnement ?']:['Quelle capture demander pour un blocage MT5 ?','Comment diagnostiquer une déconnexion Cloud ?']).map(q=>
        <button key={q} type="button" className={control+' text-left'} onClick={()=>{setText(q);field.current?.focus()}}>{q}</button>)}
    </div>}
    <div role="log" aria-live="polite" ref={log} className="my-3 max-h-[45vh] space-y-3 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-6">
      {turns.map((t,i)=><div className="space-y-2" key={i}>
        <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-rose-500/15 px-4 py-2 text-rose-50">{t.attached && 'Capture jointe · '}{t.question}</p>
        <p className="max-w-[95%] rounded-2xl rounded-bl-sm bg-slate-950/75 px-4 py-3 text-slate-100">{t.answer}{t.fallback&&t.attached&&' Capture non analysée.'}</p>
      </div>)}
      {pending && <div><p className="text-right text-rose-100">{pending}</p><p className="flex items-center gap-2 text-slate-400"><Loader2 size={16} className="animate-spin"/>Vérification en cours…</p></div>}
    </div>
    {image && <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-white/10 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="Capture à vérifier avant envoi" className="max-h-44 max-w-full rounded-lg"/>
      <label className="flex flex-1 items-center gap-2 text-sm"><input type="checkbox" disabled={!!pending} checked={masked} onChange={e=>setMasked(e.target.checked)}/>J’ai masqué les données personnelles, les codes, les soldes et les numéros de compte.</label>
      <button className={control} disabled={!!pending} onClick={()=>{setImage('');setMasked(false)}} aria-label="Retirer la capture"><X size={17}/></button>
    </div>}
    {error && <p role="alert" className="mb-2 text-sm text-rose-200">{error}</p>}
    <form onSubmit={e=>{e.preventDefault();void send()}} className="rounded-2xl border border-white/15 bg-slate-950/75 p-3 focus-within:border-rose-400/70">
      <textarea ref={field} aria-label="Message à l’assistant OpS" rows={2} maxLength={1500} readOnly={!!pending} placeholder="Décrivez le problème, le marché et l’heure…"
        className="w-full resize-y bg-transparent px-1 text-sm leading-6 text-white outline-none placeholder:text-slate-400" value={pending?'':text} onChange={e=>setText(e.target.value)}
        onPaste={e=>{const f=e.clipboardData.files[0];if(f){e.preventDefault();void attach(f)}}}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/>
      <div className="flex flex-wrap justify-between gap-2">
        <input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void attach(f);e.target.value=''}}/>
        <button className={control} disabled={reading||!!pending} type="button" onClick={()=>file.current?.click()}><ImagePlus size={16}/>{reading?'Préparation…':'Capture'}</button>
        <button type="submit" disabled={!enabled} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-500 disabled:opacity-50"><Send size={15}/>Envoyer</button>
      </div>
    </form>
    <p className="mt-3 text-xs leading-5 text-slate-400">OpenAI analyse les messages et la capture jointe. Masquez les données sensibles. Le fil s’efface en quittant la fiche. Les interventions restent dans les commandes autorisées et les demandes d’approbation.</p>
  </motion.section>
}
