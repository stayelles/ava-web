import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: { absolute: 'Noverive · Ava' },
  icons: { icon: '/noverive-brand/n-logo-v1.png' },
}

export default function ConnectLayout({children}: {children: ReactNode}) {
  return children
}
