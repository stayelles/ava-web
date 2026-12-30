export type DemoResult = {
  duration_seconds: number
  realized_cents: number
  closed: number
  wins: number
  advised_capital_cents: number | null
}

export const initialFilters = {market:'', minutes:'', gains:'', capital:'', winRate:'', sort:'latest'}
export type Filters = typeof initialFilters
export type Market = 'gold'|'crash'|'boom'

export function duration(seconds: number) {
  const hours = Math.floor(seconds/3600), minutes=Math.floor(seconds/60)%60
  return [hours && hours+' h', minutes && minutes+' min', seconds%60 && seconds%60+' s'].filter(Boolean).join(' ')
}

export const winRate = (r:DemoResult) => 100*r.wins/r.closed
export const money = (cents:number) =>
  (cents/100).toLocaleString('fr-FR',{maximumFractionDigits:2})+' $'

export function validResult(r?:DemoResult|null): r is DemoResult {
  return !!r && [r.duration_seconds,r.realized_cents,r.closed,r.wins].every(Number.isSafeInteger) &&
    r.duration_seconds>0 && r.closed>0 && r.wins>=0 && r.wins<=r.closed &&
    (r.advised_capital_cents===null || (Number.isSafeInteger(r.advised_capital_cents) && r.advised_capital_cents>=0))
}

export function filterCatalog<T extends {market_scope?:Market[]; demo_result?:DemoResult|null}>(items:T[], filters:Filters) {
  const {market,minutes,gains,capital,winRate:rate,sort}=filters
  const cents=(value:string)=>Math.round(Number(value.replace(',','.'))*100)
  function rank(r?:DemoResult|null) {
    if (!validResult(r)) return null
    if (sort==='duration') return -r.duration_seconds
    if (sort==='gains') return -r.realized_cents
    if (sort==='rate') return -winRate(r)
    if (sort==='capital') return r.advised_capital_cents
    return 0
  }
  const visible=items.filter(item=>{
    if (market && !item.market_scope?.some(k=>k===market)) return false
    const r=item.demo_result
    if (!minutes && !gains && !capital && !rate) return true
    if (!validResult(r)) return false
    if (minutes && r.duration_seconds < Number(minutes)*60) return false
    if (gains && r.realized_cents < cents(gains)) return false
    if (capital && (r.advised_capital_cents===null || r.advised_capital_cents>cents(capital))) return false
    return !rate || winRate(r)>=Number(rate.replace(',','.'))
  })
  if (sort==='latest') return visible
  return visible.sort((a,b)=>{
    const x=rank(a.demo_result), y=rank(b.demo_result)
    return x===y ? 0 : x===null ? 1 : y===null ? -1 : x-y
  })
}
