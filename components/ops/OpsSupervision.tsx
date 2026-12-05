'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Send } from 'lucide-react'
import { capabilities, type ClientAccess } from './OpsClientWorkspace'
import type { BenefitPolicy } from './OpsSubscriptionBenefits'
import type { Operator } from './OpsTeamProfiles'

export type Call = (payload: Record<string, unknown>) => Promise<Record<string, unknown>>
export const roleNames = {owner:'Propriétaire', admin:'Administrateur', supervisor:'Contrôleur', operator:'Opérateur', auditor:'Auditeur'}
export const permissionNames: Record<string,string> = {
  'requests.read':'Consulter les demandes', 'requests.create':'Créer des demandes', 'requests.approve':'Approuver les interventions',
  'users.read':'Rechercher un compte pour une intervention', 'audit.read':'Lire le journal global', 'deployments.request':'Demander un déploiement',
  'team.activity':'Consulter le journal des membres rattachés', 'team.message':'Échanger avec les membres rattachés',
}
export const card = 'space-y-4 rounded-2xl border border-white/10 bg-white/[0.025] p-5'
const button = 'rounded-xl border border-white/15 px-3 py-2 text-sm font-bold hover:bg-white/5 disabled:opacity-40'
const when = (date:string) => new Date(date).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'})
const errorMessage = (e:unknown) => e instanceof Error ? e.message : 'Chargement indisponible.'
type Contact = {id:string; name:string; role:Operator['ops_role']; relation:'owner'|'supervisor'|'report'|'member'; message:boolean; unread:boolean}

export function RightsOverview({person,cloud,policy}:{person:Operator;cloud?:ClientAccess;policy?:BenefitPolicy}) {
  const owner=person.ops_role==='owner'
  const groups: [string, [string,boolean][]][]=[
    ['Opérations',Object.entries(permissionNames).map(([k,label])=>[label,owner || person.permissions.includes(k)])],
    ['Clients et Cloud',capabilities.map(([k,label])=>[label,owner || !!cloud?.permissions.includes(k)])],
    ['Abonnements',[
      [owner ? 'Prolonger un abonnement sans plafond' : 'Prolonger un abonnement'+(policy?.extension_days ? ' · '+policy.extension_days+' jours, '+policy.extension_count+' fois par compte' : ''),owner || !!policy?.extension_days],
      [owner ? 'Accorder toutes les formules, y compris les formules spéciales' : 'Accorder un surclassement jusqu’à Max'+(policy?.upgrade_days ? ' · '+policy.upgrade_days+' jours, '+policy.upgrade_count+' fois par mois' : ''),owner || !!policy?.upgrade_days],
    ]],
  ]
  if(owner) groups.push(['Équipe',[['Gérer les grades, les droits et les rattachements',true]]])
  return <section className={card}><h3 className="font-bold">Mes droits</h3>
    <div className="grid gap-5 md:grid-cols-2">{groups.map(([group,items])=><div key={group}><h4 className="mb-2 text-sm font-bold text-rose-200">{group}</h4>
      {items.map(([name,enabled])=><label key={name} className="mb-1.5 flex items-center gap-2 text-sm text-slate-300"><input type="checkbox" disabled checked={enabled}/>{name}</label>)}</div>)}</div>
  </section>
}

export function ReportingEditor({person,members,call,refresh}:{person:Operator;members:Operator[];call:Call;refresh:()=>Promise<void>}) {
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('')
  async function assign(member:Operator,supervisor:string|null) {
    setBusy(true);setStatus('')
    try {await call({action:'team_assign',member:member.user_id,supervisor,expected:member.updated_at});await refresh();setStatus('Rattachement enregistré.')}
    catch(e){setStatus(errorMessage(e))}finally{setBusy(false)}
  }
  const eligible=members.filter(m=>m.active && (m.supervisor_id===person.user_id || !m.supervisor_id) && !['owner','supervisor'].includes(m.ops_role))
  return <section className={card}><h3 className="font-bold">{person.ops_role==='supervisor' ? 'Membres rattachés à ce contrôleur' : 'Contrôleur de ce membre'}</h3>
    {person.ops_role==='supervisor' ? <div className="grid gap-3 sm:grid-cols-2">{eligible.length ? eligible.map(m=><label key={m.user_id} className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={busy} checked={m.supervisor_id===person.user_id} onChange={e=>void assign(m,e.target.checked ? person.user_id : null)}/>{m.display_name}</label>) : <p className="text-sm text-slate-400">Aucun membre disponible. Un transfert se fait depuis la fiche du membre concerné.</p>}</div> :
      <label className="block text-sm">Supérieur direct<select className="ops-input mt-2" value={person.supervisor_id ?? ''} disabled={busy} onChange={e=>void assign(person,e.target.value || null)}>
        <option value="">Aucun contrôleur rattaché</option>{members.filter(m=>m.ops_role==='supervisor'&&m.active).map(m=><option key={m.user_id} value={m.user_id}>{m.display_name}</option>)}</select></label>}
    {status && <p role="status" className="text-sm text-rose-200">{status}</p>}</section>
}

type Event = {id:number;occurred_at:string;event_type:string;actor:string;target?:string;reason?:string;action?:string;status?:string;minutes?:number;plan?:string;previous_end?:string;ends_at?:string;mail_text?:string;mail_subject?:string;mail_accepted_at?:string}
type Message = {seq:number;sender:string;body:string;created_at:string}
const eventNames:Record<string,string> = {
 subscription_extend:'Abonnement prolongé',subscription_upgrade:'Surclassement accordé',subscription_reset:'Quota de prolongations réautorisé',
 client_search:'Recherche de client',client_viewed:'Consultation d’un compte',client_access_changed:'Droits client modifiés',client_access_denied:'Accès client refusé',
 client_desktop_requested:'Ouverture de bureau demandée',client_desktop_opened:'Bureau Cloud ouvert',client_desktop_failed:'Échec d’ouverture du bureau',
 client_command_requested:'Commande Cloud demandée',client_command_queued:'Commande Cloud en attente',request_created:'Demande créée',request_approved:'Demande approuvée',
 request_rejected:'Demande rejetée',request_succeeded:'Demande terminée',request_failed:'Échec de la demande',team_profile_saved:'Profil modifié',
 benefit_policy_saved:'Droits d’abonnement modifiés',supervisor_assigned:'Rattachement modifié',operator_granted:'Membre ajouté',operator_reactivated:'Membre réactivé',operator_revoked:'Accès révoqué',
}

function useTeamPage<T>(call:Call,action:'team_chat'|'team_activity',person:string|null) {
  const [rows,setRows]=useState<T[]>([]),[cursors,setCursors]=useState<number[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true)
  const before=cursors.at(-1) ?? null
  const sequence=useRef(0)
  const load=useCallback(async()=>{
    const version=++sequence.current
    try {
      const result=await call({action,[action==='team_chat'?'peer':'member']:person,before})
      if(version===sequence.current){setRows(result.rows as T[]);setError('')}
    }catch(e){if(version===sequence.current){setRows([]);setError(errorMessage(e))}}
    finally{if(version===sequence.current)setLoading(false)}
  },[action,call,person,before])
  useEffect(()=>{
    setRows([]);setLoading(true);void load()
    const timer=window.setInterval(()=>{if(!document.hidden)void load()},10000)
    return ()=>window.clearInterval(timer)
  },[load])
  function pages(last:number|undefined) {
    return <div className="flex flex-wrap gap-2">
      {cursors.length>0 && <button className={button} disabled={loading} onClick={()=>setCursors(c=>c.slice(0,-1))}><ChevronLeft className="inline" size={15}/> Plus récents</button>}
      {rows.length===50 && last && <button className={button} disabled={loading} onClick={()=>setCursors(c=>[...c,last])}>Plus anciens <ChevronRight className="inline" size={15}/></button>}
    </div>
  }
  const first=async()=>{if(before===null)await load();else setCursors([])}
  return {rows,error,loading,pages,first}
}

export function TeamActivity({call,member}:{call:Call;member:string|null}) {
  const {rows,error,loading,pages}=useTeamPage<Event>(call,'team_activity',member)
  return <section className={card}><h3 className="font-bold">Journal d’activité</h3>
    {error ? <p role="alert">{error}</p> : loading ? <p>Chargement…</p> : !rows.length ? <p className="text-sm text-slate-400">Aucune action enregistrée pour cette sélection.</p> :
    <ul className="divide-y divide-white/10">{rows.map(e=><li key={e.id} className="py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><strong>{eventNames[e.event_type] ?? e.event_type.replaceAll('_',' ')}</strong><time className="text-xs text-slate-400">{when(e.occurred_at)}</time></div>
      <p className="mt-1 break-words text-sm text-slate-300">{e.actor}{e.target ? ' · '+e.target : ''}</p>
      {e.minutes!=null && e.minutes>0 && <p className="mt-1 text-sm">{e.minutes%1440===0 ? (e.minutes/1440)+' jours' : e.minutes+' minutes'} · {e.plan}</p>}
      {(e.previous_end || e.ends_at) && <p className="mt-1 text-sm text-slate-400">Échéance {e.previous_end ? 'du '+when(e.previous_end)+' ' : ''}{e.ends_at ? 'au '+when(e.ends_at) : ''}</p>}
      {e.action && <p className="text-sm">{e.action}</p>}{e.reason && <p className="mt-2 whitespace-pre-wrap break-words text-sm">Motif · {e.reason}</p>}
      {e.mail_text && <details className="mt-2 text-sm"><summary className="cursor-pointer text-rose-200">Notification au propriétaire · {e.mail_accepted_at ? 'envoi accepté le '+when(e.mail_accepted_at) : 'en attente d’envoi'}</summary><p className="mt-2 font-semibold">{e.mail_subject}</p><p className="mt-2 whitespace-pre-wrap break-words text-slate-300">{e.mail_text}</p></details>}
    </li>)}</ul>}{pages(rows.at(-1)?.id)}</section>
}

export function TeamChat({call,peer,myId,name}:{call:Call;peer:string;myId:string;name:string}) {
  const {rows,error,loading,pages,first}=useTeamPage<Message>(call,'team_chat',peer)
  const [draft,setDraft]=useState(''),[sending,setSending]=useState(false),[notice,setNotice]=useState('')
  const retry=useRef<{id:string;text:string}|null>(null)
  return <section className={card}><h3 className="font-bold">Conversation avec {name}</h3>
    {error ? <p role="alert">{error}</p> : loading ? <p>Chargement…</p> : !rows.length ? <p className="text-sm text-slate-400">Aucun message dans cette conversation.</p> :
      <ol className="max-h-96 space-y-3 overflow-y-auto">{[...rows].reverse().map(m=><li key={m.seq} className={'max-w-[85%] rounded-xl px-3 py-2 '+(m.sender===myId?'ml-auto bg-rose-500/15':'bg-white/5')}>
        <div className="text-xs text-slate-400">{m.sender===myId?'Vous':name} · {when(m.created_at)}</div><p className="mt-1 whitespace-pre-wrap break-words text-sm">{m.body}</p></li>)}</ol>}
    {pages(rows.at(-1)?.seq)}
    <form className="space-y-3" onSubmit={async e=>{
      e.preventDefault();const text=draft.trim();if(sending||!text)return
      if(retry.current?.text!==text)retry.current={id:crypto.randomUUID(),text}
      setSending(true);setNotice('')
      try {await call({action:'team_send',peer,request_id:retry.current.id,message:text});retry.current=null;setDraft('');await first()}
      catch(e){setNotice(errorMessage(e))}finally{setSending(false)}
    }}>
      <label className="block text-sm">Votre message<textarea className="ops-input mt-2" rows={2} maxLength={3000} value={draft} disabled={sending} onChange={e=>setDraft(e.target.value)}/></label>
      <button className={button} disabled={sending||!!error||!draft.trim()}><Send className="mr-2 inline" size={15}/>{sending?'Envoi…':'Envoyer'}</button>
      {notice && <p role="alert" className="text-sm">{notice}</p>}
    </form></section>
}

export function useTeamContacts(call:Call) {
  const [contacts,setContacts]=useState<Contact[]>([]),[error,setError]=useState('')
  useEffect(()=>{
    let live=true, seq=0
    const load=async()=>{const n=++seq;try{const result=await call({action:'team_contacts'});if(live&&n===seq){setContacts((result.rows as Contact[]) ?? []);setError('')}}catch(e){if(live&&n===seq){setContacts([]);setError(errorMessage(e))}}}
    void load();const timer=window.setInterval(()=>{if(!document.hidden)void load()},10000)
    return ()=>{live=false;window.clearInterval(timer)}
  },[call])
  return {contacts,error}
}

export function StaffProfile({person,policy,cloud,call}:{person:Operator;policy?:BenefitPolicy;cloud:ClientAccess;call:Call}) {
  const {contacts,error}=useTeamContacts(call)
  const [tab,setTab]=useState<'rights'|'activity'|'messages'>('rights')
  const [peer,setPeer]=useState(''),[filter,setFilter]=useState('')
  const boss=contacts.find(p=>p.relation==='supervisor')
  const reports=contacts.filter(p=>p.relation==='report')
  const recipient=contacts.find(p=>p.id===peer&&p.message)
  const canRead=person.ops_role==='supervisor' && person.permissions.includes('team.activity')
  return <section className="mt-5 space-y-4"><header className={card}><h2 className="text-xl font-bold">{person.display_name}</h2>
    <p className="text-sm text-slate-300">{roleNames[person.ops_role]} · {boss ? 'Contrôleur : '+boss.name : person.ops_role==='supervisor' ? reports.length+' membre(s) rattaché(s)' : 'Aucun contrôleur rattaché'}</p>
    {boss?.message && <button className={button} onClick={()=>{setPeer(boss.id);setTab('messages')}}>Écrire à {boss.name}</button>}
    {error && <p role="alert">{error}</p>}
    <nav className="flex flex-wrap gap-2">{([['rights','Mes droits'],...(canRead ? [['activity','Activité de mon équipe']] : []),['messages',contacts.some(c=>c.unread)?'Messages · Non lus':'Messages']] as const).map(([k,label])=><button key={k} className={button+' aria-pressed:bg-rose-500/20'} aria-pressed={tab===k} onClick={()=>setTab(k as typeof tab)}>{label}</button>)}</nav></header>
    {tab==='rights' && <RightsOverview person={person} cloud={cloud} policy={policy}/>}
    {tab==='activity' && canRead && <><label className="block text-sm">Membre<select className="ops-input mt-2" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Toute mon équipe</option>{reports.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label><TeamActivity key={filter} call={call} member={filter||null}/></>}
    {tab==='messages' && <><label className="block text-sm">Destinataire<select className="ops-input mt-2" value={recipient?.id??''} onChange={e=>setPeer(e.target.value)}><option value="">Choisir une personne</option>{contacts.filter(c=>c.message).map(c=><option key={c.id} value={c.id}>{c.name} · {roleNames[c.role]}{c.unread ? ' · Non lu' : ''}</option>)}</select></label>
      {recipient && <TeamChat key={recipient.id} call={call} peer={recipient.id} name={recipient.name} myId={person.user_id}/>}</>}
  </section>
}
