'use client'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { SUPABASE_URL, SUPABASE_HEADERS } from './constants'
import CreditPicker from './CreditPicker'
import type { UserData } from './types'
import {
  GoldStrip,
  LockScreen,
  validStatus,
  display,
  berlin,
  type GoldStatus,

} from './GoldView'

export function GoldAccount({
  user,
  en,
  subscription,
  onScope,
}: {
  user: UserData
  en: boolean
  subscription: boolean
  onScope?: (only: boolean) => void
}) {
  const [info, setInfo] = useState<GoldStatus | null>(null)
  const [lock, setLock] = useState('')
  const [stale, setStale] = useState(false)
  const [period, setPeriod] = useState(1)
  const dialog = useRef<HTMLDialogElement>(null)
  const initial = useRef(true)
  const t = (fr: string, e: string) => (en ? e : fr)
  const fmt = (n: number) => display(n, en, 4)
  const request = useCallback(
    async (body: Record<string, unknown>) => {
      const res = await fetch(SUPABASE_URL + '/functions/v1/gold-share', {
        method: 'POST',
        headers: SUPABASE_HEADERS,
        cache: 'no-store',
        signal: AbortSignal.timeout(18000),
        body: JSON.stringify({ ...body, user_id: user.id, ava_session_token: user.ava_session_token }),
      })
      const data = await res.json()
      if (!res.ok || !data?.ok) throw Error('UNAVAILABLE')
      return data
    },
    [user.id, user.ava_session_token],
  )
  function open() {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
  }
  useEffect(() => {
    let active = true,
      seq = 0
    const load = async () => {
      const n = ++seq
      try {
        const data = await request({ action: 'status' })
        if (!active || n !== seq) return
        if (data.locked && /^AVA-[A-F0-9]{12}$/i.test(data.reference)) {
          dialog.current?.close()
          setLock(data.reference)
          return
        }
        if (!validStatus(data)) throw Error()
        setInfo(data)
        setStale(false)
        setLock('')
        onScope?.(data.plan === 'gold_only' || data.plan === 'prepaid')
        if (initial.current && new URLSearchParams(location.search).get('gold') === '1') open()
        initial.current = false
      } catch {
        if (active && n === seq) {
          setStale(true)
          if (initial.current && new URLSearchParams(location.search).get('gold')==='1') open()
          initial.current=false
        }
      }
    }
    void load()
    const timer = setInterval(load, 15000)
    window.addEventListener('focus', load)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [request, onScope])
  if (lock) return <LockScreen en={en} code={lock} />
  const today = info ? berlin(info.clock) : ''
  const days = (info?.days || []).filter(
    (d) => Date.parse(today) - Date.parse(d.day) < period * 86400000 && d.day <= today,
  )
  const total = days.reduce(
    (a, d) => ({ earned: a.earned + d.earned, used: a.used + d.used, retained: a.retained + d.retained }),
    { earned: 0, used: 0, retained: 0 },
  )
  const special = info?.plan === 'custom_max_2'
  return (
    <>
      {info?.plan ? (
        <GoldStrip info={info} en={en} stale={stale} open={open} showToday />
      ) : (
        subscription && (
          <button className="self-start px-4 py-2 text-sm text-amber-200" onClick={open}>
            {t('Acheter des crédits', 'Buy credits')} ↗
          </button>
        )
      )}
      <dialog className="gcWallet" ref={dialog} aria-label={t("Crédits Ava","Ava credits")}>
        <div className="gcRow">
          <h2>{!info?.plan || info.plan==='prepaid' ? t('Crédits Ava','Ava credits') : t('Crédits Gold', 'Gold credits')}</h2>
          <button aria-label={t('Fermer', 'Close')} onClick={() => dialog.current?.close()}>
            ×
          </button>
        </div>
        {stale && (
          <p role="alert">
            {t(
              'Synchronisation indisponible. Réessaie dans un instant.',
              'Sync unavailable. Try again shortly.',
            )}
          </p>
        )}
        {info && (
          <>
            {special ? (
              <strong>{t('Gold inclus dans Spécial', 'Gold included with Special')}</strong>
            ) : (
              <>
                <div className="gcStats">
                  <div>
                    <small>{t('Disponibles', 'Available')}</small>
                    <strong>{fmt(info.available)}</strong>
                  </div>
                  <div>
                    <small>{t('Réservés', 'Reserved')}</small>
                    <strong>{fmt(info.reserved)}</strong>
                  </div>
                  <div>
                    <small>{t('Solde', 'Balance')}</small>
                    <strong>{fmt(info.balance)}</strong>
                  </div>
                </div>
                <p>
                  {t(
                    '100 crédits = 1 $. Ava prélève 50 % de chaque gain net réalisé en réel sur Boom, Crash et Gold sans abonnement, et sur Gold uniquement avec Max. Les pertes ne compensent pas les gains.',
                    '100 credits = $1. Ava charges 50% per profitable live close on Boom, Crash and Gold without a subscription, and on Gold only with Max. Losses do not offset gains.',
                  )}
                </p>
                <CreditPicker recipient={user.email} en={en} request={request} disabled={stale}/>
              </>
            )}
            <div className="gcRow">
              {[1, 7, 30].map((n) => (
                <button key={n} aria-pressed={period === n} onClick={() => setPeriod(n)}>
                  {n === 1 ? t('Aujourd’hui', 'Today') : n + t(' jours', ' days')}
                </button>
              ))}
            </div>
            <div className="gcStats">
              <div>
                <small>{t('Gains encaissés', 'Winning closes')}</small>
                <strong>{fmt(total.earned)} $</strong>
              </div>
              <div>
                <small>{t('Crédits utilisés', 'Credits used')}</small>
                <strong>{fmt(total.used)}</strong>
              </div>
              <div>
                <small>{t('Après crédits', 'After credits')}</small>
                <strong>{fmt(total.retained)} $</strong>
              </div>
            </div>
            <p>
              {t('Hors pertes et positions ouvertes · Berlin', 'Excludes losses and open positions · Berlin')}
            </p>
            <details>
              <summary>{t('Détail des gains', 'Daily gains')}</summary>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>{t('Gains', 'Wins')} $</th>
                    <th>{t('Crédits', 'Credits')}</th>
                    <th>{t('Reste', 'Kept')} $</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((d) => (
                    <tr key={d.day}>
                      <td>{d.day}</td>
                      <td>{fmt(d.earned)}</td>
                      <td>{fmt(d.used)}</td>
                      <td>{fmt(d.retained)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
            <details>
              <summary>{t('Recharges et bonus', 'Top-ups and bonuses')}</summary>
              {info.activity.map((a, i) => (
                <div className="gcRow" key={i}>
                  {berlin(a.created_at)} ·{' '}
                  {a.kind === 'bonus'
                    ? 'Bonus Max'
                    : a.kind === 'topup'
                      ? t('Recharge', 'Top-up')
                      : t('Annulation', 'Reversal')}{' '}
                  <b>{fmt(a.amount)}</b>
                </div>
              ))}
            </details>
          </>
        )}
      </dialog>
    </>
  )
}
