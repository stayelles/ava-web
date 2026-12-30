'use client'
import React from 'react'
import './gold-share.css'
export type Provider = 'whop' | 'nowpayments'
export interface GoldStatus {
  plan: 'custom_max' | 'custom_max_2' | 'gold_only' | 'prepaid' | null
  terms: string
  accepted: boolean
  allowed: boolean
  blocked: boolean
  purchased: boolean
  clock: string
  balance: number
  reserved: number
  available: number
  base: number
  hours: number | null
  days: { day: string; earned: number; used: number; retained: number }[]
  activity: { kind: string; created_at: string; amount: number }[]
}
export function display(n: number, en: boolean, digits = 2) {
  return n.toLocaleString(en ? 'en-US' : 'fr-FR', { maximumFractionDigits: digits })
}
export function berlin(clock: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(clock))
}
export function validStatus(data: any): data is GoldStatus {
  return (
    data?.ok &&
    [data.balance, data.reserved, data.base, data.available].every((x) => Number.isFinite(x) && x >= 0) &&
    Array.isArray(data.days) &&
    Array.isArray(data.activity) &&
    Number.isFinite(Date.parse(data.clock))
  )
}
export function LockScreen({ code, en, close }: { code: string; en: boolean; close?: () => void }) {
  return (
    <section className="gcLock" role="alert">
      <div>
        <strong>{en ? 'Account blocked' : 'Compte bloqué'}</strong>
        <p>{en ? 'Give this code to Ava support.' : 'Transmets ce code au service client Ava.'}</p>
        <code>{code}</code>
        {close && <button onClick={close}>{en ? 'Sign out' : 'Se déconnecter'}</button>}
      </div>
    </section>
  )
}
export function GoldStrip({
  info,
  en,
  stale,
  showToday,
  balanceOnly = false,
  open,
}: {
  info: GoldStatus | null
  en: boolean
  stale: boolean
  showToday?: boolean
  balanceOnly?: boolean
  open: () => void
}) {
  if (!info?.plan) return null
  const t = (fr: string, eng: string) => (en ? eng : fr)
  const fmt = (n: number) => display(n, en)
  const special = info.plan === 'custom_max_2'
  const showCredits = balanceOnly || info.plan === 'prepaid'
  const pct = info.base > 0 ? Math.min(100, Math.floor((100 * info.available) / info.base)) : 0
  const state = stale
    ? 'offline'
    : special
      ? 'ok'
      : info.blocked || pct < 10
        ? 'low'
        : pct <= 30
          ? 'watch'
          : 'ok'
  const day = info.days.find((d) => d.day === berlin(info.clock))
  const hours = info.hours
  return (
    <section aria-label={showCredits ? t('Crédits Ava','Ava credits') : 'Ava Gold'} className={'gcStrip gc-' + state}>
      <div className="gcName">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          width="23"
          height="23"
          aria-hidden="true"
        >
          <path d="M3 16l4-9h10l4 9v1H3zM7 7l4 3h7M11 10l-2 7" />
        </svg>
        {showCredits?t("Crédits","Credits"):"Gold"}
      </div>
      {special ? (
        <strong>{t('Inclus · Spécial', 'Included · Special')}</strong>
      ) : (
        <>
          <div className="gcGauge">
            <div>
              <b>
                {fmt(info.available)} <small>{t('disponibles', 'available')}</small>
              </b>
              <span>{pct}%</span>
            </div>
            <meter
              aria-label={t('Disponible depuis la recharge', 'Available since top-up')}
              min="0"
              max="100"
              value={pct}
            />
          </div>
          <div>
            <small>{t('Réservés', 'Reserved')}</small>
            <strong>{fmt(info.reserved)}</strong>
          </div>
          <div>
            <small>{t('Solde', 'Balance')}</small>
            <strong>{fmt(info.balance)}</strong>
          </div>
          {!balanceOnly && !stale && !info.blocked && (
            <div
              title={t(
                'Estimation selon la consommation des dernières 24 h',
                'Estimate based on usage over the last 24h',
              )}
            >
              <small>{t('Autonomie estimée', 'Est. runtime')}</small>
              <strong>
                {hours == null
                  ? t('En calcul', 'Learning')
                  : hours < 1
                    ? '≈ ' + Math.round(hours * 60) + ' min'
                    : '≈ ' + fmt(hours) + ' h'}
              </strong>
            </div>
          )}
        </>
      )}
      {showToday && (
        <div>
          <small>{t('Gains du jour', 'Wins today')}</small>
          <strong>{fmt(day?.earned || 0)} $</strong>
        </div>
      )}
      {(stale || (!balanceOnly && !special && info.blocked)) && (
        <b role="status">{stale ? t('Hors ligne', 'Offline') : t('Entrées en pause', 'Entries paused')}</b>
      )}
      <button type="button" onClick={open}>
        {special ? t('Historique', 'History') : t('Recharger', 'Top up')} ↗
      </button>
    </section>
  )
}
