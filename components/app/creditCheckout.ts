export const PACKS = [5,10,50,100,250,500,1000,2500,5000,10000] as const

export function creditAmount(value:string) {
  const match=/^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(value.trim())
  if (!match) return 0
  const cents=Number(match[1])*100 + Number((match[2]||'').padEnd(2,'0'))
  return cents>=500 && cents<=1000000 ? cents : 0
}
export function hostedCheckout(provider:'whop'|'nowpayments',amount:number,result:{url:string,amount:number}) {
  const {url}=result
  const dest=new URL(url)
  const domain=provider==='whop'?'whop.com':'nowpayments.io'
  if (result.amount!==amount || dest.protocol!=='https:' || dest.port || dest.username || dest.password ||
      !(dest.hostname===domain || dest.hostname.endsWith('.'+domain))) throw Error('INVALID_CHECKOUT')
  return dest.href
}
