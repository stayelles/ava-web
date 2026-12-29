'use client'
import {useCallback,useEffect,useRef,useState} from 'react'
import { ShieldCheck } from 'lucide-react'
import CreditPicker from '../../components/app/CreditPicker'
import {SUPABASE_HEADERS,SUPABASE_URL} from '../../components/app/constants'

export default function Recharge() {
  const ticket=useRef('')
  const [recipient,setRecipient]=useState('')
  const [expired,setExpired]=useState(false)
  const [en,setEn]=useState(false)
  const t=(fr:string,e:string)=>en?e:fr
  const request=useCallback(async(body:Record<string,unknown>)=>{
    const response=await fetch(SUPABASE_URL+'/functions/v1/gold-share',{
      method:'POST',headers:SUPABASE_HEADERS,signal:AbortSignal.timeout(20000),cache:'no-store',referrerPolicy:'no-referrer',
      body:JSON.stringify({...body,ticket:ticket.current})
    })
    const data=await response.json()
    if(!response.ok||!data?.ok) {
      if(data?.code==='LINK_EXPIRED')setExpired(true)
      throw Error('UNAVAILABLE')
    }
    return data
  },[])
  useEffect(()=>{
    let live=true,timer=0
    setEn(navigator.language.startsWith('en'))
    if(location.hash) {
      ticket.current=location.hash.slice(1)
      history.replaceState(history.state,'',location.pathname)
    }
    const expire=()=>{ticket.current='';setExpired(true)}
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)expire()}
    window.addEventListener('pageshow',restore)
    if(!/^[a-f0-9]{64}$/.test(ticket.current))expire()
    else void request({action:'recipient'}).then(data=>{
      if(!live)return
      setRecipient(data.recipient)
      timer=window.setTimeout(expire,Math.max(0,Date.parse(data.expires)-Date.now()))
    }).catch(()=>{if(live)expire()})
    return ()=>{live=false;clearTimeout(timer);window.removeEventListener('pageshow',restore)}
  },[request])
  return <main className="gcPage">
    <section className="gcWallet gcDirect">
      <div className="gcBrand"><img src="/logo.png" width={38} height={38} alt="Ava"/> Ava Volatility <ShieldCheck size={17}/></div>
      <h1>{t('Recharger mes crédits','Top up credits')}</h1>
      {expired?<p role="alert">{t('Lien expiré ou indisponible. Rouvre la recharge dans Ava ou connecte-toi ci-dessous.','Link expired or unavailable. Reopen checkout from Ava or sign in below.')}</p>:
       recipient?<><p>{t('Les crédits couvrent 50 % de chaque gain net réalisé sur les marchés à crédit. Les pertes ne compensent pas les gains.', 'Credits cover 50% of each realized net gain on metered markets. Losses do not offset gains.')}</p><CreditPicker en={en} recipient={recipient} request={request}/></>:<p role="status">{t('Vérification du compte…','Verifying account…')}</p>}
      <a href="/app/?tab=subscription&gold=1">{t('Accéder à mon compte Ava','Open my Ava account')} ↗</a>
    </section>
  </main>
}
