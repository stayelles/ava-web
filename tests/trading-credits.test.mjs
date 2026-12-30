import test from 'node:test'
import assert from 'node:assert/strict'
import {PACKS, creditAmount, creditPrice, hostedCheckout} from '../components/app/creditCheckout.ts'

test('all displayed packs use face-value credits and charge the discounted amount in USD cents', () => {
  assert.deepEqual(PACKS.map(usd => {
    const credits = creditAmount(String(usd))
    const {due, percent} = creditPrice(credits)
    return [credits, due, percent]
  }), [
    [500,500,0], [1000,1000,0], [5000,5000,0], [10000,10000,0], [25000,25000,0],
    [50000,50000,0], [100000,100000,0], [250000,237500,5], [500000,450000,10], [1000000,800000,20],
  ])
})

test('custom amounts keep cent precision and both payment providers must confirm the selected quote', () => {
  assert.equal(creditAmount('12,34'), 1234)
  assert.equal(creditAmount('12.34'), 1234)
  for (const invalid of ['4.99', '1e5', '12.333', '10000.01']) assert.equal(creditAmount(invalid), 0)
  for (const [provider, host] of [['whop', 'whop.com'], ['nowpayments', 'nowpayments.io']]) {
    const response = {url:'https://' + host + '/checkout', amount:250000, charge_minor:237500}
    assert.equal(hostedCheckout(provider, 250000, response), response.url)
    assert.throws(() => hostedCheckout(provider, 250000, {...response, charge_minor:250000}))
    assert.throws(() => hostedCheckout(provider, 500000, response))
  }
})
