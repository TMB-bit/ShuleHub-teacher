import { useEffect, useState } from 'react'

const INSTALLED_KEY = 'shulehub_teacher_pwa_installed'
const LEGACY_INSTALLED_KEY = 'mwiseco_teachers_pwa_installed'

function isRunningAsApp() {
  return window.matchMedia?.('(display-mode: standalone)').matches
    || window.matchMedia?.('(display-mode: fullscreen)').matches
    || window.navigator.standalone === true
}

export default function PwaInstallPrompt() {
  const [installEvent, setInstallEvent] = useState(null)
  const [installed, setInstalled] = useState(() => {
    try {
      const saved = localStorage.getItem(INSTALLED_KEY) || localStorage.getItem(LEGACY_INSTALLED_KEY)
      if (saved === 'yes') localStorage.setItem(INSTALLED_KEY, 'yes')
      return saved === 'yes' || isRunningAsApp()
    }
    catch { return isRunningAsApp() }
  })
  const [installing, setInstalling] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (isRunningAsApp()) {
      setInstalled(true)
      try { localStorage.setItem(INSTALLED_KEY, 'yes') } catch { /* storage may be unavailable */ }
    }
    const onBeforeInstall = (event) => {
      event.preventDefault()
      setInstallEvent(event)
    }
    const onInstalled = () => {
      try { localStorage.setItem(INSTALLED_KEY, 'yes') } catch { /* storage may be unavailable */ }
      setInstalled(true)
      setInstallEvent(null)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function installApp() {
    if (!installEvent) {
      setMessage('Kwenye Chrome bonyeza ⋮ kisha chagua “Install app” au “Add to Home screen”.')
      return
    }
    setInstalling(true)
    setMessage('')
    try {
      await installEvent.prompt()
      const choice = await installEvent.userChoice
      if (choice?.outcome === 'accepted') {
        try { localStorage.setItem(INSTALLED_KEY, 'yes') } catch { /* storage may be unavailable */ }
        setInstalled(true)
        setMessage('Ombi la kusakinisha limekubaliwa. Fungua ShuleHub Teacher kupitia icon yake kwenye simu.')
      }
      setInstallEvent(null)
    } catch {
      setMessage('Imeshindikana kufungua usakinishaji. Tumia menyu ya Chrome kisha Install app.')
    } finally {
      setInstalling(false)
    }
  }

  if (installed) return null

  return (
    <section className="push-setup-card app-install-card" aria-live="polite">
      <div className="push-setup-icon" aria-hidden="true">📲</div>
      <div className="push-setup-copy">
        <strong>Weka ShuleHub Teacher kwenye simu</strong>
        <p>Sakinisha app ili uifungue moja kwa moja kutoka kwenye icon yake, bila kutafuta tovuti kila mara.</p>
        {message && <small className="push-setup-success">{message}</small>}
        <div className="push-setup-actions">
          <button type="button" onClick={installApp} disabled={installing}>
            {installing ? 'Inafungua…' : 'Install / Download App'}
          </button>
        </div>
      </div>
    </section>
  )
}
