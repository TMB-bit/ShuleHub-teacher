import { useEffect, useState } from 'react'
import { teacherApi } from '../services/teacherApi.js'

function decodeVapidKey(value) {
  const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4)
  const raw = atob(padded)
  return Uint8Array.from(raw, char => char.charCodeAt(0))
}

function encodeKey(value) {
  if (!value) return ''
  const bytes = new Uint8Array(value)
  let binary = ''
  bytes.forEach(byte => { binary += String.fromCharCode(byte) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export default function PushNotificationSetup({ token, teacherId }) {
  const completionKey = `mwiseco_push_prompt_completed_${teacherId || 'teacher'}`
  const [supported, setSupported] = useState(true)
  const [permission, setPermission] = useState('default')
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  // The actual PushManager subscription is authoritative; stale local flags must not hide setup.
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    let alive = true
    async function inspect() {
      const available = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window
      if (!alive) return
      setSupported(available)
      if (!available) { setVisible(true); return }
      setPermission(Notification.permission)
      try {
        const registration = await navigator.serviceWorker.ready
        const subscription = await registration.pushManager.getSubscription()
        if (subscription && Notification.permission === 'granted') {
          // Re-bind an existing device subscription to the currently signed-in teacher.
          await teacherApi.pushSubscribe(token, subscription.toJSON())
          localStorage.setItem(completionKey, 'yes')
          if (alive) { setSubscribed(true); setVisible(false) }
        } else if (alive) {
          localStorage.removeItem(completionKey)
          setSubscribed(false)
          setVisible(true)
        }
      } catch {
        if (alive) { setSubscribed(false); setVisible(true) }
      }
    }
    inspect()
    return () => { alive = false }
  }, [token, completionKey])

  async function enableNotifications() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (!supported) throw new Error('Kivinjari hiki hakitumii Push Notifications. Fungua mfumo kwa Chrome kwenye Android.')
      let nextPermission = Notification.permission
      if (nextPermission !== 'granted') {
        nextPermission = await Notification.requestPermission()
        setPermission(nextPermission)
      }
      if (nextPermission !== 'granted') {
        if (nextPermission === 'denied') throw new Error('Ruhusa imekataliwa. Badilisha ruhusa ya Notifications kwenye mipangilio ya Chrome au ya app ya simu.')
        throw new Error('Ruhusa ya Notifications haijatolewa.')
      }

      const config = await teacherApi.pushConfig(token)
      if (!config?.configured || !config?.publicKey) {
        throw new Error('VAPID haijasanidiwa vizuri kwenye Supabase. Msimamizi ahakiki VAPID_SUBJECT, VAPID_PUBLIC_KEY na VAPID_PRIVATE_KEY.')
      }

      const registration = await navigator.serviceWorker.ready
      let subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        const existingKey = subscription.options?.applicationServerKey
        if (existingKey && encodeKey(existingKey) !== config.publicKey) {
          await subscription.unsubscribe()
          subscription = null
        }
      }
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeVapidKey(config.publicKey),
        })
      }

      await teacherApi.pushSubscribe(token, subscription.toJSON())
      setSubscribed(true)
      setMessage('Kifaa kimesajiliwa. Tunatuma arifa ya majaribio…')
      const test = await teacherApi.pushTest(token)
      if (!test?.sent) throw new Error('Usajili umehifadhiwa lakini arifa ya majaribio haijafika. Jaribu tena.')
      localStorage.setItem(completionKey, 'yes')
      setVisible(false)
      setMessage('Arifa za simu zimewashwa na jaribio limefanikiwa. Ujumbe mpya utaonekana kama notification ya simu.')
    } catch (err) {
      setError(err?.message || 'Imeshindikana kuwasha arifa.')
    } finally {
      setBusy(false)
    }
  }

  async function sendTestAgain() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await teacherApi.pushTest(token)
      if (!result?.sent) throw new Error('Arifa haikutumwa. Hakiki mtandao na ruhusa za kifaa kisha ujaribu tena.')
      localStorage.setItem(completionKey, 'yes')
      setVisible(false)
      setMessage('Arifa ya majaribio imetumwa kwenye kifaa hiki.')
    } catch (err) {
      setError(err?.message || 'Jaribio la arifa limeshindwa.')
    } finally {
      setBusy(false)
    }
  }

  if (!visible) return null

  return (
    <section className="push-setup-card" aria-live="polite">
      <div className="push-setup-icon" aria-hidden="true">🔔</div>
      <div className="push-setup-copy">
        <strong>Arifa za ujumbe kwenye simu</strong>
        <p>Ruhusu MWISECO Teachers ikuonyeshe arifa za ujumbe mpya kutoka kwa walimu na Secretary hata ukiwa nje ya mfumo.</p>
        {!supported && <small>Kivinjari hiki hakitumii Push Notifications. Tumia Chrome kwenye Android au sakinisha PWA inayotumika.</small>}
        {supported && permission === 'denied' && <small>Ruhusa imezimwa kwenye mipangilio ya kifaa/kivinjari. Iwashe huko kisha urudi hapa.</small>}
        {message && <small className="push-setup-success">{message}</small>}
        {error && <small className="push-setup-error">{error}</small>}
        <div className="push-setup-actions">
          {subscribed && permission === 'granted'
            ? <button type="button" onClick={sendTestAgain} disabled={busy}>{busy ? 'Inatuma…' : 'Jaribu notification'}</button>
            : <button type="button" onClick={enableNotifications} disabled={busy || !supported || permission === 'denied'}>{busy ? 'Inaunganisha…' : (permission === 'granted' ? 'Unganisha Notifications' : 'Ruhusu Notifications')}</button>}
          {subscribed && permission === 'granted' && <span>Arifa zimewashwa kwenye kifaa hiki</span>}
        </div>
      </div>
    </section>
  )
}
