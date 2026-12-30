'use client'

import { useState } from 'react'
import { ArrowUpRight, CircleAlert, Coins, SlidersHorizontal } from 'lucide-react'
import { PACKS, creditPrice } from './creditCheckout'
import styles from './CreditOffers.module.css'

type Props = {
  en: boolean
  notice: string
  open: (usd: number) => void
}

const large = PACKS.filter(usd => usd >= 1000)
const standard = PACKS.filter(usd => usd < 1000).reverse()
const maxDiscount = creditPrice(large[large.length - 1] * 100)!.percent

export function CreditOffers({ en, notice, open }: Props) {
  const [index, setIndex] = useState(0)
  const locale = en ? 'en-US' : 'fr-FR'
  const fmt = (n: number) => n.toLocaleString(locale)
  const money = (minor: number) => (minor / 100).toLocaleString(locale, {
    style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: minor % 100 ? 2 : 0,
  })
  const quantity = (usd: number) => fmt(usd * 100).replaceAll('\u202f', '\u00a0')
  const unit = en ? 'credits' : 'crédits'

  function pack(usd: number, tone = '') {
    const adjustable = tone === styles.silver
    const price = creditPrice(usd * 100)!
    return <div key={adjustable ? 'large' : usd} className={styles.card + ' ' + tone}>
      <button type="button" className={styles.offer} onClick={() => open(usd)} aria-haspopup="dialog">
        <span className={styles.top}>
          <span className={styles.quantity}>{quantity(usd)} <span>{unit}</span></span>
          {price.percent > 0 && <span className={styles.discount}>−{price.percent} %</span>}
        </span>
        {adjustable && <span className={styles.hint}>
          <SlidersHorizontal size={14} aria-hidden />
          {en ? `Adjust quantity · up to ${maxDiscount}% off` : `Quantité au choix · jusqu’à −${maxDiscount} %`}
        </span>}
        <span className={styles.bottom}>
          <span className={styles.price}>{money(price.due)}
            {price.saved > 0 && <s>{money(usd * 100)}</s>}
          </span>
          <span className={styles.action}>{en ? 'Buy' : 'Acheter'} <ArrowUpRight size={15} aria-hidden /></span>
        </span>
      </button>
      {adjustable && <div className={styles.range}>
        <input type="range" min={0} max={large.length - 1} step={1} value={index}
          aria-label={en ? 'Credit quantity' : 'Nombre de crédits'} aria-valuetext={quantity(usd) + ' ' + unit + ' · ' + money(price.due)}
          onChange={event => setIndex(event.currentTarget.valueAsNumber)} />
        <div aria-hidden="true">{large.map(amount => <span key={amount}>{fmt(amount * 100)}</span>)}</div>
      </div>}
    </div>
  }

  return <section id="ava-credit-packs" aria-labelledby="ava-credits-heading" tabIndex={-1} className={styles.section}>
    <header className={styles.header}>
      <div>
        <h2 id="ava-credits-heading">{en ? 'Trading credits' : 'Crédits de trading'}</h2>
        <p>{en ? 'One-time purchase in USD. Choose a pack or edit the amount at checkout.' :
          'Achat unique en dollars US. Choisissez un pack ou ajustez le montant dans le formulaire.'}</p>
      </div>
      <span className={styles.rate}><Coins size={16} aria-hidden />{en ? '100 credits = $1' : '100 crédits = 1 $'}</span>
    </header>
    {notice && <p className={styles.notice}><CircleAlert size={17} aria-hidden />{notice}</p>}
    <div className={styles.grid}>
      {pack(large[index], styles.silver)}
      {standard.map((usd, i) => pack(usd, i === 0 ? styles.green : ''))}
    </div>
  </section>
}
