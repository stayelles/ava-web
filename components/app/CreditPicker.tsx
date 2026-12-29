'use client'
import React, { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, CreditCard, Coins, LoaderCircle } from 'lucide-react'
import { PACKS, creditAmount, hostedCheckout } from './creditCheckout'
import type { Provider } from './GoldView'
import './gold-share.css'

export default function CreditPicker({en,recipient,request,disabled=false}:{
  en:boolean
  recipient:string
  request:(body:Record<string,unknown>)=>Promise<{url:string,amount:number}>
  disabled?:boolean
}) {
  const [amount,setAmount]=useState('50')
  const [paying,setPaying]=useState<Provider|null>(null)
  const [failed,setFailed]=useState(false)
  const attempt=useRef<{key:string,id:string}|null>(null)
  const pending=useRef(false)
  const mounted=useRef(false)
  const t=(fr:string,e:string)=>en?e:fr
  const fmt=(n:number)=>n.toLocaleString(en?'en-US':'fr-FR')
  const credits=creditAmount(amount)
  useEffect(()=>{
    mounted.current=true
    const reset=(event:PageTransitionEvent)=>{
      if(event.persisted){attempt.current=null;pending.current=false;setPaying(null)}
    }
    window.addEventListener('pageshow',reset)
    return ()=>{mounted.current=false;window.removeEventListener('pageshow',reset)}
  },[])
  async function pay(provider:Provider) {
    if(!credits || disabled || pending.current || !recipient)return
    pending.current=true
    setPaying(provider)
    setFailed(false)
    try{
      const key=provider+'-'+credits
      if(attempt.current?.key!==key) attempt.current={key,id:crypto.randomUUID()}
      const result=await request({action:'topup',provider,amount:credits,request_id:attempt.current.id})
      if(mounted.current)window.location.assign(hostedCheckout(provider,credits,result))
    }catch{
      pending.current=false
      setFailed(true)
      setPaying(null)
    }
  }
  return <section className="gcPurchase">
    <p className="gcRecipient">{t('Compte à créditer','Recipient account')} <b>{recipient}</b></p>
    <div className="gcPacks">
      {PACKS.map(n=><button type="button" key={n} aria-pressed={credits===n*100} disabled={!!paying} onClick={()=>setAmount(String(n))}>
        {credits===n*100&&<Check size={12} aria-hidden/>}{fmt(n)} $
      </button>)}
    </div>
    <div className="gcAmount">
      <label>{t('Montant en USD','Amount in USD')}
        <input disabled={!!paying} inputMode="decimal" maxLength={8} aria-invalid={!credits} value={amount} onChange={e=>setAmount(e.target.value)}/>
      </label>
      <div aria-live="polite">
        <small>{t('Pour 1 $','Per $1')} · 100 {t('crédits','credits')}</small>
        <strong>{credits?fmt(credits)+' '+t('crédits','credits'):t('De 5 à 10 000 $','$5 to $10,000')}</strong>
      </div>
    </div>
    <div className="gcMethods">
      {(['whop','nowpayments'] as const).map(method=>
        <button type="button" key={method} className={method==='whop'?'gcPay':''} disabled={!credits||!recipient||!!paying||disabled} onClick={()=>void pay(method)}>
          {paying===method?<LoaderCircle className="animate-spin" size={16}/>:method==='whop'?<CreditCard size={16}/>:<Coins size={16}/>}
          {method==='whop'?t('Carte · Whop','Card · Whop'):'Crypto · NOWPayments'}<ArrowUpRight size={14}/>
        </button>)}
    </div>
    {failed&&<p role="alert">{t('Impossible d’ouvrir le paiement. Vérifie ton solde avant de réessayer depuis Ava.','Unable to open checkout. Check your balance before trying again from Ava.')}</p>}
    <small>{t('Ce paiement crédite ton compte Ava. Le solde simulé Deriv-Demo reste séparé.','This purchase credits your Ava account. The Deriv-Demo balance stays separate.')}</small>
    <small>{t('Paiement unique. Les crédits sont ajoutés après confirmation du paiement.','One-time payment. Credits are added after payment confirmation.')}</small>
  </section>
}
