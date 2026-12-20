'use client'

import { useEffect, useCallback, useRef, useState } from 'react'
import { Bot, Copy, ExternalLink, RotateCw, ImagePlus, Loader2, Send, Trash2, X } from 'lucide-react'
import { motion } from 'framer-motion'

type Turn = { question: string; answer: string; attached: boolean; source: keyof typeof labels; at: string }
type Props = {
  call: (payload: Record<string, unknown>) => Promise<Record<string, unknown>>
  target?: string
  reason?: string
  onClients?: () => void
}

const labels = { local: 'Diagnostic local', manual: 'Réponse ajoutée par vous', chatgpt: 'ChatGPT' }
const notices: Record<string, string> = {
  SUPPORT_STALE: 'Ce fil a changé dans un autre onglet. Actualisez le fil avant de poursuivre.',
  CHATGPT_SESSION: 'Connexion ChatGPT indisponible. Réessayez depuis OpS.',
  CHATGPT_PLAN: 'Ce compte n’a pas autorisé l’utilisation du forfait ChatGPT.',
  CHATGPT_LOGIN: 'La connexion ChatGPT a expiré. Reconnectez votre compte pour continuer.',
  CHATGPT_INVALID: 'Connexion annulée ou expirée. Vous pouvez réessayer.',
  CHATGPT_DISABLED: 'La connexion directe à ChatGPT n’est pas encore activée pour OpS.',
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
  const [revision,setRevision] = useState<number|null>(null)
  const [available,setAvailable] = useState(false)
  const [connected,setConnected] = useState(false)
  const [busy,setBusy] = useState(false)
  const [manual,setManual] = useState(false)
  const [answer,setAnswer] = useState('')
  const [copied,setCopied] = useState(false)
  const [connecting,setConnecting] = useState(false)
  const [confirmClear,setConfirmClear] = useState(false)
  const currentReason=useRef(reason)
  const login=useRef<null|(()=>void)>(null)
  const version=useRef(0)
  useEffect(()=>{currentReason.current=reason},[reason])
  const scope=useCallback(()=>target?{target_user_id:target,reason:currentReason.current}:{},[target])
  const fail=useCallback((e:unknown)=>{
    const code=e instanceof Error?e.message:''
    if (['CLIENT_PERMISSION_DENIED','OPS_ACCESS_DENIED','PERMISSION_DENIED','MFA_AAL2_REQUIRED',
      'AUTH_SESSION_INVALID','AVA_WEB_SESSION_INVALID','AUTH_REQUIRED'].includes(code)) {
      setTurns([]);setRevision(null);setImage('');setText('');setAnswer('');setMasked(false);setConnected(false)
    }
    if (code==='CHATGPT_LOGIN') {setConnected(false);setImage('');setMasked(false)}
    setError(notices[code] || 'Impossible de charger le fil. Vérifiez votre session OpS et actualisez.')
  },[])
  const applyThread=useCallback((result:Record<string,unknown>)=>{
    if(!Array.isArray(result.turns)||!Number.isInteger(result.revision))throw Error()
    setTurns(result.turns as Turn[]);setRevision(Number(result.revision))
  },[])
  const refresh=useCallback(async()=>{
    const v=++version.current
    setBusy(true);setError('');setConfirmClear(false)
    try{
      const data=await call({action:'support_thread',...scope()})
      if(v!==version.current)return
      applyThread(data);setAvailable(data.available===true);setConnected(data.connected===true)
      if(data.connected===true)setManual(false)
      else {setImage('');setMasked(false)}
    }catch(e){if(v===version.current)fail(e)}
    finally{if(v===version.current)setBusy(false)}
  },[call,scope,fail,applyThread])
  useEffect(()=>{
    void refresh()
    const invalidate=()=>{version.current++;login.current?.()}
    return invalidate
  },[refresh])
  async function connect(){
    setBusy(true);setError('')
    if(connected){
      try{await call({action:'support_disconnect'});setConnected(false);setImage('');setMasked(false)}
      catch(e){fail(e)}finally{setBusy(false)}
      return
    }
    const popup=window.open('about:blank','_blank')
    if(!popup){setError('Autorisez l’ouverture de la fenêtre de connexion ChatGPT.');setBusy(false);return}
    setConnecting(true);popup.opener=null
    let channel:BroadcastChannel|undefined
    let timeout:number|undefined
    const stop=()=>{channel?.close();window.clearTimeout(timeout);popup.close();login.current=null;setConnecting(false)}
    login.current=stop
    try {
      const start=await call({action:'support_connect'})
      if(login.current!==stop)return
      const url=new URL(String(start.url))
      if(url.origin!=='https://auth.openai.com'||url.pathname!=='/api/accounts/authorize'||!start.state||url.searchParams.get('state')!==start.state)throw Error()
      channel=new BroadcastChannel('ops-chatgpt-'+start.state)
      channel.onmessage=async e=>{
        if(e.data?.state!==start.state || login.current!==stop)return
        channel?.postMessage('received');stop()
        try{
          if(!e.data.code)throw Error('CHATGPT_INVALID')
          await call({action:'support_exchange',state:start.state,code:e.data.code})
          await refresh()
        }catch(e){fail(e)}finally{setBusy(false)}
      }
      timeout=window.setTimeout(()=>{stop();fail(Error('CHATGPT_INVALID'));setBusy(false)},300000)
      popup.location.replace(url.href)
    }catch(e){stop();fail(e);setBusy(false)}
  }
  async function attach(f:File){
    if(reading||locked.current||!connected||busy||manual)return
    setReading(true);setError('');setImage('');setMasked(false)
    try{setImage(await screenshot(f))}catch{setError('Recadrez la capture ou utilisez une image PNG, JPG ou WebP de moins de 10 Mo.')}
    finally{setReading(false)}
  }
  const enabled=revision!==null && !busy && !pending && !reading && !!text.trim() &&
    (!manual||!!answer.trim()) && (!image||masked) && (!target||(reason?.trim().length||0)>=10)
  async function send(clear=false){
    if(locked.current||busy||(!clear&&!enabled))return
    locked.current=true;setError('');setConfirmClear(false)
    const question=text.trim()
    if(clear)setBusy(true)
    else setPending(question)
    try{
      const result=await call({action:clear?'support_clear':manual?'support_note':'support_chat',...scope(),revision,
        ...(!clear?{question,...(manual?{answer}:{use_chatgpt:connected,...(image?{image,masked}:{})})}:{})})
      applyThread(result)
      if(!clear&&connected&&!manual&&result.source==='local')setError('ChatGPT n’a pas répondu. Le diagnostic local reste disponible.')
      setText('');setImage('');setMasked(false);setManual(false);setAnswer('');setCopied(false)
    }catch(e){fail(e)}
    finally{locked.current=false;setPending('');setBusy(false);field.current?.focus()}
  }
  const wait=busy||!!pending
  return <motion.section initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} aria-label="Assistant OpS" className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl sm:p-5">
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-24 opacity-30" style={{backgroundImage:'radial-gradient(#64748b 0.6px, transparent 0.7px)',backgroundSize:'16px 16px'}}/>
    <div className="flex flex-wrap items-center gap-3">
      <Bot className="text-rose-400" size={25}/>
      <div className="min-w-40 flex-1"><h3 className="font-bold text-white">Assistant OpS</h3>
        <p className="text-xs text-slate-400">{target?'Votre fil privé pour ce client':'Aide générale · aucun dossier consulté'}</p>
      </div>
      {onClients&&<button className={control} onClick={onClients}>Consulter un client</button>}
      <button title="Actualiser le fil" aria-label="Actualiser le fil" disabled={wait} className={control} onClick={()=>void refresh()}><RotateCw size={15}/></button>
      {!!turns.length && <button disabled={wait} className={control} onClick={()=>setConfirmClear(true)}><Trash2 size={15}/>Effacer</button>}
    </div>
    {confirmClear && <div role="alert" className="my-3 flex flex-wrap items-center gap-2 text-sm text-rose-100">
      Effacer définitivement ce fil dans OpS ?
      <button className={control} onClick={()=>setConfirmClear(false)}>Annuler</button>
      <button className={control} disabled={wait} onClick={()=>void send(true)}>Confirmer</button>
    </div>}
    {revision!==null && <div className="my-4 flex flex-wrap items-center gap-2 border-y border-white/10 py-3">
      <span className="mr-auto text-sm font-medium text-rose-200">{connected?'Votre compte ChatGPT':'Diagnostic local'}</span>
      {available&&<button disabled={wait} className={control} data-oai-siwc-button="" onClick={()=>void connect()}>{connected?'Déconnecter ChatGPT':'Continuer avec ChatGPT'}</button>}
      {!connected && <button disabled={wait} className={control} onClick={()=>{setManual(!manual); setCopied(false)}}>{manual?'Retour au diagnostic':'Utiliser mon ChatGPT'}</button>}
      {connecting && <button className={control} onClick={()=>{login.current?.();setBusy(false)}}>Annuler la connexion</button>}
    </div>}
    {!turns.length && !pending && revision!==null && <div className="my-4 flex flex-wrap gap-2">
      {(target?['Pourquoi Ava Cloud indique déconnecté ?','Pourquoi une seule position à la fois ?','Que vérifier pour cet abonnement ?']:['Quelle capture demander pour un blocage MT5 ?','Comment diagnostiquer une déconnexion Cloud ?']).map(q=>
        <button key={q} type="button" className={control+' text-left'} onClick={()=>{setText(q);setCopied(false);field.current?.focus()}}>{q}</button>)}
    </div>}
    <div role="log" aria-live="polite" ref={log} className="my-3 max-h-[45vh] space-y-3 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-6">
      {turns.map((t,i)=><div className="space-y-2" key={t.at+i}>
        <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-rose-500/15 px-4 py-2 text-rose-50">{t.attached && 'Capture jointe · '}{t.question}</p>
        <div className="max-w-[95%] rounded-2xl rounded-bl-sm bg-slate-950/75 px-4 py-3 text-slate-100">
          <div className="mb-1 text-xs text-slate-400">{labels[t.source]} · {new Date(t.at).toLocaleString('fr-FR')}</div>
          {t.answer}{t.source==='local'&&t.attached&&' Capture non analysée.'}
        </div>
      </div>)}
      {(pending||busy)&&<p className="flex items-center gap-2 text-slate-400"><Loader2 size={16} className="animate-spin"/>{pending?'Vérification en cours…':'Chargement…'}</p>}
    </div>
    {image && <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-white/10 p-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="Capture à vérifier avant envoi" className="max-h-44 max-w-full rounded-lg"/>
      <label className="flex flex-1 items-center gap-2 text-sm"><input type="checkbox" disabled={wait} checked={masked} onChange={e=>setMasked(e.target.checked)}/>J’ai masqué les données personnelles, les codes, les soldes et les numéros de compte.</label>
      <button className={control} disabled={wait} onClick={()=>{setImage('');setMasked(false)}} aria-label="Retirer la capture"><X size={17}/></button>
    </div>}
    {error&&<p role="alert" className="mb-2 text-sm text-rose-200">{error}</p>}
    <form onSubmit={e=>{e.preventDefault();void send()}} className="rounded-2xl border border-white/15 bg-slate-950/75 p-3 focus-within:border-rose-400/70">
      <textarea ref={field} aria-label="Message à l’assistant OpS" rows={2} maxLength={1500} readOnly={wait||revision===null} placeholder="Décrivez le problème, le marché et l’heure…"
        className="w-full resize-y bg-transparent px-1 text-sm leading-6 text-white outline-none placeholder:text-slate-400" value={text} onChange={e=>{setText(e.target.value);setCopied(false)}}
        onPaste={e=>{const f=e.clipboardData.files[0];if(f){e.preventDefault();void attach(f)}}}
        onKeyDown={e=>{if(!manual&&e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/>
      {manual && <div className="my-2 space-y-3 border-t border-white/10 pt-3">
        <p className="text-sm text-slate-300">En mode manuel, utilisez votre propre compte. Copiez votre question anonymisée, collez-la dans votre conversation ChatGPT et rapportez la réponse ici. Le lien ne transmet aucune donnée à ChatGPT.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={wait||!text.trim()} className={control} onClick={async()=>{
            if(/@|https?:|(?:\d{1,3}\.){3}\d{1,3}|\b\d{6,}\b|password|token|mot de passe|secret/i.test(text)){setError(notices.SUPPORT_INPUT);return}
            try{await navigator.clipboard.writeText(text.trim());setCopied(true);setError('')}
            catch{setError('Sélectionnez le texte et utilisez la commande Copier.')}}
          }><Copy size={15}/>{copied?'Question copiée':'Copier la question'}</button>
          <a className={control} target="_blank" rel="noopener noreferrer" href="https://chatgpt.com/">Ouvrir ChatGPT<ExternalLink size={15}/></a>
        </div>
        <textarea className="w-full bg-transparent px-1 text-sm text-white outline-none placeholder:text-slate-400" aria-label="Réponse à enregistrer" placeholder="Collez la réponse anonymisée ici…" maxLength={1800} rows={3} readOnly={wait} value={answer} onChange={e=>setAnswer(e.target.value)}/>
      </div>}
      <div className="flex flex-wrap justify-between gap-2">
        {connected&&!manual&&<>
          <input hidden ref={file} type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void attach(f);e.target.value=''}}/>
          <button className={control} disabled={reading||wait} type="button" onClick={()=>file.current?.click()}><ImagePlus size={15}/>{reading?'Préparation…':'Capture'}</button>
        </>}
        <button type="submit" disabled={!enabled} className="ml-auto inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-500 disabled:opacity-50"><Send size={15}/>{manual?'Ajouter au fil':connected?'Envoyer à ChatGPT':'Diagnostiquer'}</button>
      </div>
    </form>
    <p className="mt-3 text-xs leading-5 text-slate-400">OpS conserve vos 30 derniers échanges par fil, sans les images. {connected?'ChatGPT reçoit votre question, les six derniers échanges, les faits autorisés et la capture jointe. Les limites de votre forfait s’appliquent.':'Aucun envoi automatique à ChatGPT.'} Masquez les informations sensibles. Les actions restent soumises à vos autorisations.</p>
  </motion.section>
}
