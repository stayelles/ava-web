'use client'

import { useState, useCallback, useEffect } from 'react'
import { AvaUniverses } from '@/components/AvaUniverses'
import { AssistancePresence } from './admin/AssistancePresence'
import { GoldAccount } from './GoldAccount'
import { Sidebar } from './Sidebar'
import { BottomTabs } from './BottomTabs'
import { VoiceTab } from './tabs/VoiceTab'
import { ChatTab } from './tabs/ChatTab'
import { AvaAiTab } from './tabs/AvaAiTab'
import { AiCreditsTab } from './tabs/AiCreditsTab'
import { DefiTab } from './tabs/DefiTab'
import { CloudTab } from './tabs/CloudTab'
import { ProfileTab } from './tabs/ProfileTab'
import { SubscriptionTab } from './tabs/SubscriptionTab'
import { ReferralTab } from './tabs/ReferralTab'
import { SettingsTab } from './tabs/SettingsTab'
import { SupportDock } from './support/SupportDock'
import type { AppTab, AppSettings, UserData, AvaPermissions } from './types'
import { isCustomPlan, isPro } from './types'

interface Props {
  user: UserData
  permissions: AvaPermissions
  onLogout: () => void
  onUpdatePin: (currentPin: string, newPin: string) => Promise<{ ok: boolean; error?: string }>
  onRefresh: () => void
  assistance?: boolean
  onViewChange?: (tab: AppTab) => void
}

const SUPPORTED_LANGUAGES: AppSettings['language'][] = ['fr', 'en', 'tr', 'de', 'es']
const LANG_STORAGE_KEY = 'ava_language'

const DEFAULT_SETTINGS: AppSettings = { language: 'en', webSearch: false }

export function AppShell({ user, permissions, onLogout, onUpdatePin, onRefresh, assistance = false, onViewChange }: Props) {
  const shouldStartOnSubscription = !isPro(user) && !isCustomPlan(user)
  const [activeTab, setActiveTab] = useState<AppTab>(shouldStartOnSubscription ? 'subscription' : 'voice')
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const tab = params.get('tab') as AppTab | null
    const plan = params.get('plan')
    if (plan) {
      window.setTimeout(() => setActiveTab('subscription'), 0)
      return
    }
    if (tab && ['voice', 'chat', 'ai', 'ai-credits', 'defi', 'univers', 'cloud', 'profile', 'subscription', 'referral', 'settings'].includes(tab)) {
      window.setTimeout(() => setActiveTab(tab), 0)
    }
  }, [])

  // Detect browser language on mount (after hydration to avoid SSR mismatch)
  useEffect(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY) as AppSettings['language'] | null
    if (saved && SUPPORTED_LANGUAGES.includes(saved)) {
      window.setTimeout(() => setSettings(s => ({ ...s, language: saved })), 0)
      return
    }
    const browserLang = navigator.language.slice(0, 2).toLowerCase() as AppSettings['language']
    const detected = SUPPORTED_LANGUAGES.includes(browserLang) ? browserLang : 'en'
    window.setTimeout(() => setSettings(s => ({ ...s, language: detected })), 0)
  }, [])

  useEffect(() => { onViewChange?.(activeTab) }, [activeTab, onViewChange])

  const handleSettingsChange = useCallback((s: AppSettings) => {
    setSettings(s)
    localStorage.setItem(LANG_STORAGE_KEY, s.language)
  }, [])

  const handleSessionEnd = useCallback(() => {
    onRefresh()
  }, [onRefresh])

  const handleGoToSubscription = useCallback(() => {
    setActiveTab('subscription')
  }, [])

  return (
    <>
    {!assistance && <AssistancePresence user={user} onNavigate={setActiveTab} />}
    <div
      id="ava-workspace"
      className="flex h-screen w-screen overflow-hidden"
      style={{ background: '#020617' }}
    >
      {/* Desktop sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        userEmail={user.email}
        onLogout={onLogout}
        language={settings.language}
      />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {/* Page title bar (mobile) */}
        <div
          className="lg:hidden flex-shrink-0 px-4 py-3 flex items-center"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
        >
          <span className="font-black text-white text-base tracking-tight">Ava</span>
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full ml-2"
            style={{ background: 'rgba(225,29,72,0.15)', color: '#f43f5e' }}
          >
            Web
          </span>
        </div>

        {!assistance && activeTab === 'subscription' && (
          <GoldAccount key={user.id} user={user} en={settings.language === 'en'} subscription />
        )}
        {/* Tab content */}
        <div className="flex-1 overflow-hidden flex flex-col pb-16 lg:pb-0">
          {activeTab === 'voice' && (
            <VoiceTab
              user={user}
              language={settings.language}
              webSearch={settings.webSearch}
              permissions={permissions}
              onSessionEnd={handleSessionEnd}
              onGoToSubscription={handleGoToSubscription}
            />
          )}
          {activeTab === 'chat' && (
            <ChatTab
              user={user}
              permissions={permissions}
              language={settings.language}
              webSearch={settings.webSearch}
            />
          )}
          {activeTab === 'ai' && <AvaAiTab user={user} />}
          {activeTab === 'ai-credits' && <AiCreditsTab user={user} onGoToSubscription={handleGoToSubscription} />}
          {activeTab === 'cloud' && (
            <CloudTab user={user} language={settings.language} onGoToSubscription={handleGoToSubscription} onSessionExpired={onLogout} />
          )}
          {activeTab === 'univers' && <div className="flex-1 overflow-y-auto"><AvaUniverses language={settings.language} compact /></div>}
          {activeTab === 'defi' && <DefiTab language={settings.language} />}
          {activeTab === 'profile' && (
            <ProfileTab user={user} onUpdatePin={onUpdatePin} />
          )}
          {activeTab === 'subscription' && (
            <SubscriptionTab user={user} onRefresh={onRefresh} language={settings.language} />
          )}
          {activeTab === 'referral' && (
            <ReferralTab user={user} />
          )}
          {activeTab === 'settings' && (
            <SettingsTab
              settings={settings}
              onSettingsChange={handleSettingsChange}
              isPro={isPro(user)}
              onGoToSubscription={handleGoToSubscription}
              userEmail={user.email}
              onLogout={onLogout}
            />
          )}
        </div>
      </div>

      {/* Mobile bottom tabs */}
      <BottomTabs activeTab={activeTab} onTabChange={setActiveTab} language={settings.language} />
      <SupportDock user={user} />
    </div>
    </>
  )
}
