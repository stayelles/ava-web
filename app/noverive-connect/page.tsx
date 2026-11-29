'use client'
import {useEffect,useState} from 'react'
import Image from 'next/image'
import styles from './connect.module.css'
import {ArrowRight} from 'lucide-react'
import {useUserData} from '@/components/app/hooks/useUserData'
import {LoginScreen} from '@/components/app/LoginScreen'
import {supabaseAuth} from '@/components/app/services/supabaseAuth'
import {SUPABASE_URL,SUPABASE_ANON_KEY} from '@/components/app/constants'
import {loginTranslations} from './translations'
const copy = {
 fr: {title:'Connexion à Noverive', intro:'Ava vérifie votre adresse e-mail, puis vous revenez dans le jeu.',ready:'Revenir sur Noverive', detail:'Votre compte Ava permet de vous connecter au jeu. Seule votre identité est transmise à Noverive.',continue:'Continuer vers Noverive',change:'Changer de compte',returning:'Retour vers Noverive…',opening:'Ouverture de votre session de jeu.',expired:'Connexion expirée',expiredHint:'Relancez la connexion depuis Noverive.',retry:'Reprendre la connexion',error:'Impossible de rejoindre Noverive pour le moment. Réessayez.'},
 en: {title:'Sign in to Noverive', intro:'Ava verifies your email address, then you return to the game.',ready:'Return to Noverive',detail:'Your Ava account lets you sign in to the game. Only your identity is shared with Noverive.',continue:'Continue to Noverive',change:'Switch account',returning:'Returning to Noverive…',opening:'Opening your game session.',expired:'Sign-in expired',expiredHint:'Start sign-in again from Noverive.',retry:'Restart sign-in',error:'Could not connect to Noverive. Please try again.'},
 es: {title:'Accede a Noverive', intro:'Ava verifica tu dirección de correo y después vuelves al juego.',ready:'Volver a Noverive',detail:'Tu cuenta Ava te permite acceder al juego. Solo se comparte tu identidad con Noverive.',continue:'Continuar a Noverive',change:'Cambiar de cuenta',returning:'Volviendo a Noverive…',opening:'Abriendo tu sesión de juego.',expired:'La sesión de acceso ha caducado',expiredHint:'Vuelve a iniciar sesión desde Noverive.',retry:'Volver a iniciar sesión',error:'No se ha podido conectar con Noverive. Inténtalo de nuevo.'},
 de: {title:'Bei Noverive anmelden', intro:'Ava bestätigt deine E-Mail-Adresse. Anschließend kehrst du ins Spiel zurück.',ready:'Zurück zu Noverive',detail:'Mit deinem Ava-Konto meldest du dich im Spiel an. Nur deine Identität wird an Noverive übermittelt.',continue:'Weiter zu Noverive',change:'Konto wechseln',returning:'Zurück zu Noverive…',opening:'Deine Spielsitzung wird geöffnet.',expired:'Anmeldung abgelaufen',expiredHint:'Starte die Anmeldung bei Noverive erneut.',retry:'Anmeldung neu starten',error:'Die Verbindung zu Noverive ist fehlgeschlagen. Bitte versuche es erneut.'}
}
function BrandBridge({returning}: {returning: boolean}) {
 return <div className={styles.bridge}>
  <figure className={styles.brand}><Image src="/noverive-brand/n-logo-v1.png" alt="" width={60} height={60} priority/><figcaption>Noverive</figcaption></figure>
  <span aria-hidden="true" className={returning ? styles.track+' '+styles.returning : styles.track}/>
  <figure className={styles.brand}><Image src="/noverive-brand/ava-128.png" alt="" width={60} height={60} priority/><figcaption>Ava</figcaption></figure>
 </div>
}
type Language=keyof typeof copy
export default function NoveriveConnect(){
 const auth=useUserData(),[lang,setLang]=useState<Language>('fr'),[state,setState]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false)
 useEffect(()=>{
  const url=new URL(location.href), requested=url.searchParams.get('state')
  let value=requested, language=url.searchParams.get('lang')||'fr'
  // Some browser recovery pages reopen only the path. Restore a recent
  // challenge in this tab. Noverive still requires its original HttpOnly cookie.
  try{
   const key='ava-noverive-handoff'
   if(requested && /^[-_a-zA-Z0-9]{43}$/.test(requested)){
    const old=JSON.parse(sessionStorage.getItem(key)||'null')
    if(old?.state!==requested)sessionStorage.setItem(key,JSON.stringify({state:requested,language,until:Date.now()+300_000}))
   }else if(requested===null){
    const old=JSON.parse(sessionStorage.getItem(key)||'null')
    if(old?.until>Date.now()&&typeof old.state==='string'&&/^[-_a-zA-Z0-9]{43}$/.test(old.state)){
     value=old.state;language=old.language;url.searchParams.set('state',old.state);url.searchParams.set('lang',language);history.replaceState(null,'',url)
    }else sessionStorage.removeItem(key)
   }
  }catch{}
  setLang(Object.prototype.hasOwnProperty.call(copy,language)?language as Language:'fr')
  setState(value&&/^[-_a-zA-Z0-9]{43}$/.test(value)?value:'')
 },[])
 useEffect(()=>{document.documentElement.lang=lang;document.title=copy[lang].title+' · Ava'},[lang])
 useEffect(()=>{
  function handleReturn(event: PageTransitionEvent) {
   if(event.persisted)setBusy(false)
  }
  window.addEventListener('pageshow',handleReturn)
  return ()=>window.removeEventListener('pageshow',handleReturn)
 },[])
 const t=copy[lang]
 async function connect(){
  if(busy||!state||!auth.user)return
  setBusy(true);setError(false)
  try{
   const {data,error}=await supabaseAuth.auth.getSession();if(error||!data.session)throw Error()
   const response=await fetch(SUPABASE_URL+'/functions/v1/ava-terra-identity',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({challenge:state})})
   if(!response.ok)throw Error();const result=await response.json();if(typeof result.assertion!=='string')throw Error()
   // Ava's access token stays on Ava. Only the dedicated 5-minute game
   // assertion travels in a POST body to the fixed, allowlisted destination.
   const form=document.createElement('form');form.method='POST';form.action='https://noverive.com/auth/complete?lang='+lang
   const input=document.createElement('input');input.type='hidden';input.name='assertion';input.value=result.assertion;form.append(input);document.body.append(form);form.submit()
  }catch{setError(true);setBusy(false)}
 }
 const entering = !!state && !auth.user
 return <main className={styles.page} translate="no">
  <section className={styles.card}>
   <BrandBridge returning={!!state && !!auth.user}/>
   {state === null ? null : entering ? (
    <LoginScreen challenge={state} language={lang} translations={loginTranslations[lang]} embeddedIntro={{title:t.title,subtitle:t.intro}}
     loading={auth.loginLoading} error={auth.loginError} onOtpRequest={auth.requestOtp} onOtpVerify={auth.verifyOtp} onMfaVerify={auth.verifyMfa}/>
   ) : !state ? (
    <><h1>{t.expired}</h1><p>{t.expiredHint}</p><a className={styles.secondary} href={'https://noverive.com/auth/start?lang='+lang}>{t.retry}</a></>
   ) : busy ? (
    <div role="status"><h1>{t.returning}</h1><p>{t.opening}</p></div>
   ) : (
    <><h1>{t.ready}</h1><p>{t.detail}</p><p className={styles.account}>{auth.user?.email}</p>
     {error&&<p role="alert">{t.error}</p>}
     <button className={styles.primary} onClick={connect}><span>{t.continue}</span><ArrowRight size={17}/></button>
     <button className={styles.secondary} onClick={()=>void auth.logout()}>{t.change}</button>
     {error&&<a className={styles.secondary} href={'https://noverive.com/auth/start?lang='+lang}>{t.retry}</a>}
    </>
   )}
  </section>
 </main>
}
