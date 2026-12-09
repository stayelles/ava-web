import { test } from 'node:test'
import assert from 'node:assert/strict'
import { prepareWebMfa } from '../components/app/services/prepareWebMfa.ts'

test('interrupted legacy and web setups can enroll again without deleting factors or granting access', async () => {
  const names = new Set(['Ava Owner'])
  const mfa = {
    listFactors: async () => ({ data: { all: [...names].map(friendly_name=>({friendly_name,status:'unverified'})), totp: [] } }),
    enroll: async ({ factorType, issuer, friendlyName }) => {
      assert.equal(factorType,'totp'); assert.equal(issuer,'Ava'); assert.ok(!names.has(friendlyName))
      names.add(friendlyName)
      return { data: { id: String(names.size), totp:{qr_code:'fixture-qr',secret:'fixture-only'} } }
    },
  }
  for(const id of ['2','3']){
    const result=await prepareWebMfa(mfa)
    assert.equal(result.id,id);assert.deepEqual(result.prompt,{required:true,qrCode:'fixture-qr',secret:'fixture-only'})
  }
})

test('verified TOTP is challenged, even alongside a pending factor', async () => {
  const factor={status:'verified',id:'existing'}
  const result=await prepareWebMfa({listFactors:async()=>({data:{all:[factor],totp:[factor]}})})
  assert.deepEqual(result,{id:'existing',prompt:{required:true}})
})

test('list, enrollment and unsupported verified factors fail closed', async () => {
  await assert.rejects(prepareWebMfa({listFactors:async()=>({error:{}})}),/MFA_LIST_FAILED/)
  await assert.rejects(prepareWebMfa({listFactors:async()=>({data:{all:[{status:'verified',factor_type:'phone'}],totp:[]}})}),/EXISTING_FACTOR/)
  await assert.rejects(prepareWebMfa({listFactors:async()=>({data:{all:[],totp:[]}}),enroll:async()=>({error:{}})}),/ENROLL_FAILED/)
})
