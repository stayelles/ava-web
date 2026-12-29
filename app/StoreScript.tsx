'use client'
import Script from 'next/script'
import {usePathname} from 'next/navigation'
export default function StoreScript() {
  const path=usePathname()
  return !path || path.startsWith('/recharge')?null:<Script src="https://gumroad.com/js/gumroad.js" strategy="afterInteractive" />
}
