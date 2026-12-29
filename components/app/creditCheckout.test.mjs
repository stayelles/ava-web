import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PACKS,creditAmount,hostedCheckout} from './creditCheckout.ts'
test('USD cents are integral credits, with decimal comma and dot',()=>{
  assert.equal(PACKS.length,10)
  for(const n of PACKS)assert.equal(creditAmount(String(n)),n*100)
  for(const s of ['5,01','5.01'])assert.equal(creditAmount(s),501)
  for(const s of ['1e3','4.99','10000.01','-50','NaN','', '5,011','0xFF'])assert.equal(creditAmount(s),0)
})
test('real checkout requires exact amount and matching HTTPS payment domain',()=>{
  for(const [provider,domain] of [['whop','whop.com'],['nowpayments','nowpayments.io']]){
    const url='https://'+domain+'/pay'
    assert.equal(hostedCheckout(provider,500,{url,amount:500}),url)
    assert.throws(()=>hostedCheckout(provider,500,{url,amount:5000}))
    for(const bad of ['https://'+domain+'.fake.test','http://'+domain,'https://u@'+domain,'https://'+domain+':8000','javascript:alert(1)'])
      assert.throws(()=>hostedCheckout(provider,500,{url:bad,amount:500}))
  }
})
