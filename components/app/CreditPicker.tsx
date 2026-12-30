'use client'
import Image from 'next/image'
import React, { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, CreditCard, Coins, LoaderCircle } from 'lucide-react'
import { PACKS, creditAmount, creditPrice, hostedCheckout } from './creditCheckout'
import type { Provider } from './GoldView'
import './gold-share.css'

const CARDS = [
  ['visa.png','Visa',''], ['mastercard.png','Mastercard',''], ['apple-pay.svg','Apple Pay',''],
  ['google-pay.svg','Google Pay',''], ['paypal.png','PayPal',''],
] as const
// Local CC0 marks from cryptocurrency-icons 0.18.1.
const COINS = [
  ['btc.svg','Bitcoin','BTC'], ['usdt.svg','Tether USDT','USDT'], ['sol.svg','Solana','SOL'],
  ['eth.svg','Ethereum','ETH'], ['trx.svg','TRON','TRX'],
] as const

export default function CreditPicker({en,recipient,request,disabled=false,selection,notice}:{
  en:boolean
  recipient:string
  request:(body:Record<string,unknown>)=>Promise<{url:string,amount:number,charge_minor:number}>
  disabled?:boolean
  selection?:[string, (value:string)=>void]
  notice?:string
}) {
  const localAmount=useState('50')
  const [amount,setAmount]=selection ?? localAmount
  const [paying,setPaying]=useState<Provider|null>(null)
  const [failed,setFailed]=useState(false)
  const attempt=useRef<{key:string,id:string}|null>(null)
  const pending=useRef(false)
  const mounted=useRef(false)
  const t=(fr:string,e:string)=>en?e:fr
  const fmt=(n:number)=>n.toLocaleString(en?'en-US':'fr-FR')
  const money=(cents:number)=>(cents/100).toLocaleString(en?'en-US':'fr-FR',{
    style:'currency',currency:'USD',currencyDisplay:'narrowSymbol',
    minimumFractionDigits:cents%100===0?0:2,maximumFractionDigits:2,
  })
  const credits=creditAmount(amount)
  const price=creditPrice(credits)
  useEffect(()=>{
    mounted.current=true
    const reset=(event:PageTransitionEvent)=>{
      if(event.persisted){attempt.current=null;pending.current=false;setPaying(null)}
    }
    window.addEventListener('pageshow',reset)
    return ()=>{mounted.current=false;window.removeEventListener('pageshow',reset)}
  },[])
  async function pay(provider:Provider) {
    if(!price || disabled || pending.current || !recipient)return
    pending.current=true
    setPaying(provider)
    setFailed(false)
    try{
      const key=provider+'-'+credits
      if(attempt.current?.key!==key) attempt.current={key,id:crypto.randomUUID()}
      const result=await request({action:'topup',provider,amount:credits,quoted_minor:price.due,request_id:attempt.current.id})
      if(mounted.current)window.location.assign(hostedCheckout(provider,credits,result))
    }catch{
      pending.current=false
      setFailed(true)
      setPaying(null)
    }
  }
  // Direct checkout links identify the recipient without exposing their plan.
  const planNotice = notice ?? t(
    'Une recharge ne débloque pas Gold avec un abonnement Simple, Pro ou Ultra actif.',
    'A top-up does not unlock Gold on an active Simple, Pro or Ultra plan.',
  )
  return <section className="gcPurchase">
    {planNotice && <p className="gcPlanNotice">{planNotice}</p>}
    <p className="gcRecipient">{t('Compte à créditer','Recipient account')} <b>{recipient}</b></p>
    <div className="gcPacks">
      {PACKS.map(n=>{
        const pct = creditPrice(n*100)!.percent
        const selected = credits===n*100
        return <button type="button" key={n} aria-pressed={selected} disabled={!!paying}
          onClick={()=>{setFailed(false);setAmount(String(n))}}>
          <span>{selected&&<Check size={12} aria-hidden/>}{money(n*100)}</span>
          {pct>0 && <span className="gcDiscount">−{pct} %</span>}
        </button>
      })}
    </div>
    <div className="gcAmount">
      <label>{t('Valeur de la recharge (USD)','Top-up value (USD)')}
        <input disabled={!!paying} inputMode="decimal" maxLength={8} aria-invalid={!price} value={amount}
          onChange={e=>{setFailed(false);setAmount(e.target.value)}}/>
      </label>
      <div>
        <small>{t('Pour 1 $ de recharge','Per $1 of top-up value')} · 100 {t('crédits','credits')}</small>
        <strong>{price?fmt(credits)+' '+t('crédits','credits'):t('De 5 à 10 000 $','$5 to $10,000')}</strong>
      </div>
    </div>
    <div className="gcTotal" aria-live="polite" aria-atomic="true">
      {price && price.percent>0 && <div>
        <span>{t('Remise','Discount')} · {price.percent} %</span>
        <b>−{money(price.saved)}</b>
      </div>}
      <div>
        <b>{t('À payer','Due today')}</b>
        <span>{price && price.percent>0 && <s>{money(credits)}</s>}<strong>{price?money(price.due):'—'}</strong></span>
      </div>
    </div>
    <div className="gcMethods">
      {(['whop','nowpayments'] as const).map(method=>{
        const card=method==='whop'
        const brands=card?CARDS:COINS
        const label=card?t('Carte · Whop','Card · Whop'):'Crypto · NOWPayments'
        return <div key={method} className="gcMethod">
          <button type="button" className={card?'gcPay':''} aria-describedby={'brands-'+method}
            disabled={!price||!recipient||!!paying||disabled} onClick={()=>void pay(method)}>
            {paying===method?<LoaderCircle className="animate-spin" size={16}/>:card?<CreditCard size={16}/>:<Coins size={16}/>}
            {label}<ArrowUpRight size={14}/>
          </button>
          <div className={card?'gcBrands gcCards':'gcBrands gcCoins'} id={'brands-'+method}>
            {brands.map(([file,name,code])=><span key={file} title={name}>
              <Image src={'/payment/'+file} width={card?40:23} height={23} alt={name} unoptimized/>
              {code && <span aria-hidden="true">{code}</span>}
            </span>)}
          </div>
        </div>
      })}
    </div>
    <small>{t('Les options disponibles dépendent du pays, de l’appareil et du prestataire.',
      'Available methods depend on the country, device and provider.')}</small>
    {failed&&<p role="alert">{t('Impossible d’ouvrir le paiement. Vérifie ton solde avant de réessayer depuis Ava.','Unable to open checkout. Check your balance before trying again from Ava.')}</p>}
    <small>{t('Ce paiement crédite ton compte Ava. Le solde simulé Deriv-Demo reste séparé.','This purchase credits your Ava account. The Deriv-Demo balance stays separate.')}</small>
    <small>{t('Paiement unique. Les crédits sont ajoutés après confirmation du paiement.','One-time payment. Credits are added after payment confirmation.')}</small>
  </section>
}
