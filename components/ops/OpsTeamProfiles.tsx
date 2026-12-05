'use client'

import { useState } from 'react'
import { BenefitPolicyEditor, type BenefitPolicy } from './OpsSubscriptionBenefits'
import { useTeamContacts, RightsOverview, ReportingEditor, TeamChat, TeamActivity, roleNames as roles, permissionNames as labels } from './OpsSupervision'
import { ClientPermissions } from './OpsClientWorkspace'

export type Operator = {
  user_id: string; display_name: string; ops_role: 'owner' | 'admin' | 'operator' | 'auditor' | 'supervisor'
  permissions: string[]; active: boolean; mfa_required: boolean; updated_at: string; supervisor_id?: string | null
}
type Call = (payload: Record<string, unknown>) => Promise<Record<string, unknown>>
type Role = Exclude<Operator['ops_role'], 'owner'>
export const rolePermissions: Record<Role, string[]> = {
  admin: ['requests.read', 'requests.create', 'requests.approve', 'users.read', 'audit.read', 'deployments.request'],
  operator: ['requests.read', 'requests.create', 'users.read'],
  auditor: ['requests.read', 'audit.read'],
  supervisor: ['team.activity', 'team.message'],
}
const panel = 'space-y-4 rounded-2xl border border-white/10 bg-white/[0.025] p-5'
const button = 'rounded-xl border border-white/15 px-4 py-2 text-sm font-bold disabled:opacity-40'

function GeneralPermissions({person, call, saved}: {person:Operator; call:Call; saved:()=>Promise<void>}) {
  const [role,setRole] = useState(person.ops_role as Role)
  const [permissions,setPermissions] = useState(person.permissions)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  return <form className={panel} onSubmit={async e=>{
    e.preventDefault(); setBusy(true); setError('')
    try {
      await call({action:'team_profile_save',employee_id:person.user_id,ops_role:role,permissions,expected:person.updated_at})
      await saved()
    } catch (e) {setError(e instanceof Error ? e.message : 'Enregistrement indisponible.')} finally {setBusy(false)}
  }}>
    <h3 className="font-bold">Rôle et accès OPS</h3>
    <fieldset disabled={busy} className="space-y-4">
      <label className="block text-sm">Rôle dans l’équipe<select className="ops-input mt-2" value={role} onChange={e=>{
        const next=e.target.value as Role
        setRole(next); setPermissions(next==='supervisor' && person.ops_role!=='supervisor' ? [...rolePermissions.supervisor] : permissions.filter(k=>rolePermissions[next].includes(k)))
      }}>{(Object.keys(rolePermissions) as Role[]).map(r=><option key={r} value={r}>{roles[r]}</option>)}</select></label>
      {role !== person.ops_role && person.ops_role === 'supervisor' && <p className="text-sm text-amber-200">Changer ce grade détache les membres de son équipe.</p>}
      {role !== person.ops_role && role === 'auditor' && <p className="text-sm text-amber-200">Le passage au rôle Auditeur retire les droits de prolongation et de surclassement.</p>}
      {role !== person.ops_role && role === 'admin' && <p className="text-sm text-amber-200">Le rôle Administrateur donne accès à tous les clients et à la gestion Cloud, sauf si un périmètre personnalisé est déjà enregistré.</p>}
      <div className="grid gap-3 sm:grid-cols-2">{rolePermissions[role].map(k=><label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={permissions.includes(k)} onChange={e=>setPermissions(e.target.checked ? [...permissions,k] : permissions.filter(v=>v!==k))} />{labels[k]}</label>)}</div>
      <button className={button}>Enregistrer les accès OPS</button>
    </fieldset>
    {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
  </form>
}

export function OpsTeamProfiles({members, policies, ownerId, call, refresh, initialMember}: {
  initialMember?:string; members:Operator[]; policies:BenefitPolicy[]; ownerId:string; call:Call; refresh:()=>Promise<void>
}) {
  const {contacts}=useTeamContacts(call)
  const [selected,setSelected] = useState(initialMember || ownerId)
  const [section,setSection] = useState<'rights'|'activity'|'chat'>('rights')
  const [notice,setNotice] = useState({id:'',text:''})
  const [busy,setBusy] = useState(false)
  const person=members.find(m=>m.user_id===selected)
  const policy=policies.find(p=>p.user_id===selected)
  const saveNotice=async (message:string)=>{await refresh(); setNotice({id:selected,text:message})}
  const toggleAccess=async (member:Operator)=>{
    setBusy(true); setNotice({id:'',text:''})
    try {
      await call({action:'set_operator_active',target_user_id:member.user_id,active:!member.active})
      await saveNotice(member.active ? 'Accès à Ava OPS révoqué.' : 'Accès à Ava OPS réactivé.')
    } catch(e) {setNotice({id:member.user_id,text:e instanceof Error ? e.message : 'Action indisponible.'})} finally {setBusy(false)}
  }
  return <div className="grid items-start gap-5 lg:grid-cols-[minmax(230px,1fr)_2fr]">
    <div className={panel}><h2 className="font-bold">Membres de l’équipe</h2><p className="text-sm text-slate-400">Choisissez une personne pour gérer ses droits.</p>
      {members.map(m=><button type="button" key={m.user_id} aria-pressed={m.user_id===selected} disabled={busy}
        className="block w-full rounded-xl border border-white/10 p-3 text-left hover:bg-white/5 aria-pressed:border-rose-400/60 aria-pressed:bg-rose-400/10"
        onClick={()=>{setSelected(m.user_id); setSection('rights'); setNotice({id:'',text:''})}}><strong>{m.display_name}</strong>{contacts.some(c=>c.id===m.user_id&&c.unread) && <span className="ml-2 text-xs text-rose-200">Message non lu</span>}
        <span className="mt-1 block text-xs text-slate-400">{roles[m.ops_role]} · {m.active ? 'Actif' : 'Révoqué'}</span></button>)}
    </div>
    {!person ? <p className={panel}>Sélectionne un profil pour consulter ou modifier ses accès.</p> :
      <div className="space-y-4" key={person.user_id}>
        <header className={panel}><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">{person.display_name}</h2><p className="text-sm text-slate-400">{roles[person.ops_role]} · {person.active ? 'Accès actif' : 'Accès révoqué'}</p></div>
          {person.ops_role!=='owner' && <button className={button} disabled={busy} onClick={()=>void toggleAccess(person)}>{person.active ? 'Révoquer l’accès OPS' : 'Réactiver l’accès OPS'}</button>}</div>
          <nav className="flex flex-wrap gap-2">
            <button className={button+' aria-pressed:bg-rose-500/20'} aria-pressed={section==='rights'} onClick={()=>setSection('rights')}>{person.ops_role==='owner'?'Mon profil':'Droits et rattachement'}</button>
            <button className={button+' aria-pressed:bg-rose-500/20'} aria-pressed={section==='activity'} onClick={()=>setSection('activity')}>Journal d’activité</button>
            {person.ops_role!=='owner' && person.active && <button className={button+' aria-pressed:bg-rose-500/20'} aria-pressed={section==='chat'} onClick={()=>setSection('chat')}>Messages</button>}
          </nav>
          {notice.id===selected && notice.text && <p role="status" className="text-sm">{notice.text}</p>}
        </header>
        {section==='activity' ? <TeamActivity call={call} member={person.user_id}/> :
         section==='chat' && person.active && person.user_id!==ownerId ? <TeamChat call={call} myId={ownerId} peer={person.user_id} name={person.display_name}/> :
         person.ops_role==='owner' ? <RightsOverview person={person}/> :
         !person.active ? <div className={panel}><h3 className="font-bold">Accès suspendus</h3><p className="text-sm">Accès OPS enregistrés · {person.permissions.map(k=>labels[k] || k).join(', ') || 'Aucun'}</p>
          <p className="text-sm">Prolongations · {policy?.extension_days ? policy.extension_days+' jours, '+policy.extension_count+' fois par compte' : 'Désactivées'}</p>
          <p className="text-sm">Surclassements · {policy?.upgrade_days ? policy.upgrade_days+' jours, '+policy.upgrade_count+' fois par mois' : 'Désactivés'}</p></div> :
          <>
            <ReportingEditor person={person} members={members} call={call} refresh={refresh}/>
            <GeneralPermissions key={person.updated_at} person={person} call={call} saved={()=>saveNotice('Accès OPS enregistrés.')} />
            {person.ops_role==='auditor' ? <p className={panel}>Le rôle Auditeur ne peut accorder ni prolongation ni surclassement.</p> :
              <BenefitPolicyEditor key={policy?.revision ?? 0} person={person} policy={policy} call={call} onSaved={()=>saveNotice('Droits d’abonnement enregistrés.')} />}
            <ClientPermissions key={person.ops_role} call={call} userId={ownerId} profile={person} />
          </>}
      </div>}
  </div>
}
