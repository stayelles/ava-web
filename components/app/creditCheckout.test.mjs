import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PACKS,creditAmount,creditPrice,hostedCheckout} from './creditCheckout.ts'
test('USD cents are integral credits, with decimal comma and dot',()=>{
  assert.equal(PACKS.length,10)
  for(const n of PACKS)assert.equal(creditAmount(String(n)),n*100)
  for(const s of ['5,01','5.01'])assert.equal(creditAmount(s),501)
  for(const s of ['1e3','4.99','10000.01','-50','NaN','', '5,011','0xFF'])assert.equal(creditAmount(s),0)
})
test('real checkout requires exact amount and matching HTTPS payment domain',()=>{
  for(const [provider,domain] of [['whop','whop.com'],['nowpayments','nowpayments.io']]){
    const url='https://'+domain+'/pay'
    assert.equal(hostedCheckout(provider,500,{url,amount:500,charge_minor:500}),url)
    assert.throws(()=>hostedCheckout(provider,500,{url,amount:5000,charge_minor:500}))
    for(const bad of ['https://'+domain+'.fake.test','http://'+domain,'https://u@'+domain,'https://'+domain+':8000','javascript:alert(1)'])
      assert.throws(()=>hostedCheckout(provider,500,{url:bad,amount:500,charge_minor:500}))
  }
})

test('pack and custom amounts use rounded USD cents and preserve credits',()=>{
  for(const [text,percent,due] of [
    ['5',0,500],['1000',0,100000],['2499,99',0,249999],['2500',5,237500],
    ['2500.10',5,237510],['3333.33',5,316666],['4999.99',5,474999],
    ['5000',10,450000],['5000.05',10,450005],['9999.99',10,899999],['10000',20,800000],
  ]){
    const credits=creditAmount(text)
    assert.deepEqual(creditPrice(credits),{percent,due,saved:credits-due})
    for(const [provider,domain] of [['whop','whop.com'],['nowpayments','nowpayments.io']]){
      const url='https://'+domain+'/checkout'
      const original={amount:credits,url}
      assert.equal(hostedCheckout(provider,credits,{...original,charge_minor:due}),url)
      assert.throws(()=>hostedCheckout(provider,credits,original))
      assert.throws(()=>hostedCheckout(provider,credits,{...original,charge_minor:due+1}))
    }
  }
  for(const bad of [0,499,1000001,500.3,NaN])assert.equal(creditPrice(bad),null)
})
