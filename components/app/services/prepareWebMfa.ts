import type { SupabaseClient } from '@supabase/supabase-js'

type WebMfa = Pick<SupabaseClient['auth']['mfa'], 'listFactors' | 'enroll'>

export async function prepareWebMfa(mfa: WebMfa) {
  const { data: factors, error } = await mfa.listFactors()
  if (error || !factors) throw new Error('MFA_LIST_FAILED')
  const existing = factors.totp.find(factor => factor.status === 'verified')
  if (existing) return { id: existing.id, prompt: { required: true as const } }
  if (factors.all.some(factor => factor.status === 'verified')) throw new Error('MFA_EXISTING_FACTOR_REQUIRED')

  // An interrupted setup leaves its name in use. The provider removes other
  // unverified TOTP factors after the user proves possession of this one.
  const { data, error: enrollError } = await mfa.enroll({
    factorType: 'totp', issuer: 'Ava', friendlyName: 'Ava Web ' + crypto.randomUUID(),
  })
  if (enrollError || !data) throw new Error('MFA_ENROLL_FAILED')
  return { id: data.id, prompt: { required: true as const, qrCode: data.totp.qr_code, secret: data.totp.secret } }
}
