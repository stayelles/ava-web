import test from 'node:test'
import assert from 'node:assert/strict'
import {duration, filterCatalog, initialFilters, validResult, winRate} from '../lib/presetCatalog.ts'
const a={market_scope:['crash','gold'],demo_result:{duration_seconds:6202,realized_cents:10015,wins:206,closed:217,advised_capital_cents:null}}
const b={market_scope:['gold'],demo_result:{duration_seconds:5700,realized_cents:8106,wins:179,closed:188,advised_capital_cents:66646}}
const c={market_scope:['boom']}
const show=f=>filterCatalog([a,b,c],{...initialFilters,...f})
test('formats a session without rounding the duration or imputing missing data',()=>{
  assert.equal(duration(6202),'1 h 43 min 22 s')
  assert.equal(duration(5700),'1 h 35 min')
  assert.equal(winRate(a.demo_result).toFixed(2),'94.93')
  assert.equal(validResult(c.demo_result),false)
  assert.equal(validResult({...a.demo_result,closed:0}),false)
  assert.deepEqual(show({}),[a,b,c])
})
test('filters and sorts without changing the existing list or excluding older unmeasured recipes by default',()=>{
  assert.deepEqual(show({market:'gold',minutes:'95'}),[a,b])
  assert.deepEqual(show({minutes:'96',gains:'100'}),[a])
  assert.deepEqual(show({capital:'666.46',winRate:'95'}),[b])
  assert.deepEqual(show({capital:'666.45'}),[])
  assert.deepEqual(show({minutes:'120'}),[])
  assert.deepEqual(show({sort:'rate'}),[b,a,c])
  assert.deepEqual(show({sort:'capital'}),[b,a,c])
  assert.deepEqual(show({sort:'duration'}),[a,b,c])
  assert.deepEqual(show({market:'boom'}),[c])
})
