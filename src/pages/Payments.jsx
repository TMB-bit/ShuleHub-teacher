import { useCallback, useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'

const styles = {
  page: { maxWidth: 960, margin: '0 auto', padding: '24px 16px 48px', color: 'var(--text-primary, #e5e7eb)' },
  muted: { color: 'var(--text-secondary, #94a3b8)' },
  panel: { border: '1px solid var(--border, rgba(148,163,184,.22))', borderRadius: 18, padding: 20, background: 'var(--card, rgba(15,23,42,.45))' },
  button: { border: 0, borderRadius: 12, padding: '12px 16px', fontWeight: 700, cursor: 'pointer', background: '#2563eb', color: '#fff' },
  input: { width: '100%', boxSizing: 'border-box', padding: 12, borderRadius: 10, border: '1px solid var(--border, #475569)', background: 'var(--input, #0f172a)', color: 'inherit' },
}

function formatMoney(value) {
  return 'TSh ' + Number(value || 0).toLocaleString('en-TZ')
}

function formatRemaining(endsAt, now) {
  const total = Math.max(0, new Date(endsAt).getTime() - now)
  const days = Math.floor(total / 86400000)
  const hours = Math.floor((total % 86400000) / 3600000)
  const minutes = Math.floor((total % 3600000) / 60000)
  const seconds = Math.floor((total % 60000) / 1000)
  return `${days} siku · ${hours} saa · ${minutes} dakika · ${seconds} sekunde`
}

export default function Payments() {
  const { token } = useOutletContext()
  const [plans, setPlans] = useState([])
  const [selectedPlan, setSelectedPlan] = useState('')
  const [phone, setPhone] = useState('')
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [clock, setClock] = useState(Date.now())
  const [history, setHistory] = useState([])
  const [receipt, setReceipt] = useState(null)

  const invokePayment = useCallback(async (body) => {
    if (!supabase) throw new Error('Supabase haijaunganishwa.')
    const { data, error: invokeError } = await supabase.functions.invoke('mwiseco-payment', {
      body,
      headers: token ? { 'x-teacher-session': token } : {},
    })
    if (invokeError) {
      const response = invokeError.context
      let detail = ''
      if (response?.clone) {
        try { detail = (await response.clone().json())?.error || '' } catch {}
      }
      throw new Error(detail || invokeError.message || 'Ombi la malipo halikufanikiwa.')
    }
    if (data?.error) throw new Error(data.error)
    return data
  }, [token])

  const refresh = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true)
      setError('')
    }
    try {
      const [planData, statusData, historyData] = await Promise.all([
        invokePayment({ action: 'plans', app: 'teacher' }),
        invokePayment({ action: 'status' }),
        invokePayment({ action: 'history' }),
      ])
      setPlans(planData.plans || [])
      setSelectedPlan(current => current || planData.plans?.[0]?.code || '')
      setStatus(statusData)
      setHistory(historyData.orders || [])
    } catch (err) {
      setError(err.message || 'Imeshindikana kupakia taarifa za malipo.')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [invokePayment])

  useEffect(() => { refresh() }, [refresh])
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!status?.pending_order?.id) return
    const timer = window.setInterval(() => { refresh(true) }, 8000)
    return () => window.clearInterval(timer)
  }, [status?.pending_order?.id, refresh])

  async function startPayment(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    setMessage('')
    try {
      const result = await invokePayment({
        action: 'create_order',
        plan_code: selectedPlan,
        payer_phone: phone,
      })
      setMessage(result.message || 'Tafadhali weka PIN uliyotumiwa kwenye simu yako ili kuthibitisha malipo. Akaunti yako itafunguliwa baada ya Dvary kuthibitisha malipo.')
      await refresh()
    } catch (err) {
      setError(err.message || 'Imeshindikana kuanzisha malipo.')
    } finally {
      setSubmitting(false)
    }
  }

  const active = status?.active && status?.subscription
  const isFreeTrial = status?.subscription?.plan_code === 'free_trial'
  const activePlan = plans.find(plan => plan.code === status?.subscription?.plan_code)
  const subscriptionLabel = isFreeTrial
    ? 'Free Trial'
    : activePlan
      ? (Number(activePlan.duration_months) === 12 ? 'Kifurushi cha Mwaka' : Number(activePlan.duration_months) === 6 ? 'Kifurushi cha Muhula' : (activePlan.display_name || 'Kifurushi hai'))
      : status?.subscription?.plan_code
        ? String(status.subscription.plan_code).replace(/[_-]+/g, ' ')
        : ''

  return (
    <section className="payment-page" style={{ color: 'var(--text-primary, #e5e7eb)' }}>
      <header className="payment-hero">
        <div className="eyebrow">MWISECO TEACHER · AKAUNTI</div>
        <h1>Malipo ya Akaunti</h1>
        <p>Chagua kifurushi na utume ombi la malipo moja kwa moja kwenye namba yako ya simu.</p>
      </header>

      <section className="payment-status">
        <div className="payment-status-row">
          <div>
            <div className="status-label">Hali ya subscription</div>
            <div className="status-value">{loading ? 'Inakagua…' : active ? (isFreeTrial ? 'Free Trial inaendelea' : subscriptionLabel) : 'Subscription haijathibitishwa kuwa hai'}</div>
            {active && <div className="payment-muted">Aina: {subscriptionLabel} · Inaisha: {new Date(status.subscription.ends_at).toLocaleDateString('sw-TZ')}</div>}
            {active && <div className="payment-countdown">Muda uliobaki: {formatRemaining(status.subscription.ends_at, clock)}</div>}
            {active && (new Date(status.subscription.ends_at).getTime() - clock) <= 7 * 86400000 && <div className="payment-expiry-warning" role="status">Subscription yako inakaribia kuisha. Fanya upya malipo kabla muda haujaisha.</div>}
            {status?.pending_order && <div className="payment-pending-notice" role="status">Una malipo yanayosubiri uthibitisho. Hali itaendelea kusasishwa baada ya Dvary Pay kutuma uthibitisho.</div>}
            {isFreeTrial && <div className="payment-muted">Akaunti yako inatumia Free Trial bila malipo hadi 05/07/2027. Malipo yataanza tarehe 06/07/2027.</div>}
            {!active && !status?.pending_order && !isFreeTrial && <div className="payment-muted">Lipa kifurushi ili huduma yako iwe hai.</div>}
          </div>
          <button type="button" className="payment-refresh" onClick={refresh} disabled={loading}>Angalia hali</button>
        </div>
      </section>

      {!isFreeTrial && <section className="payment-plans">
        <h2>Chagua kifurushi</h2>
        {loading && <p style={styles.muted}>Inapakia vifurushi…</p>}
        {!loading && (
          <form onSubmit={startPayment}>
            <div className="payment-plan-grid">
              {plans.map(plan => (
                <label key={plan.code} className={`payment-plan ${selectedPlan === plan.code ? 'selected' : ''}`}>
                  <input type="radio" name="plan" value={plan.code} checked={selectedPlan === plan.code} onChange={() => setSelectedPlan(plan.code)} />
                  <div className="plan-name">{plan.duration_months === 12 ? 'Mwaka' : 'Muhula'}</div>
                  <div className="plan-price">{formatMoney(plan.amount_tzs)}</div>
                  <div className="plan-duration">{plan.duration_months} miezi</div>
                </label>
              ))}
            </div>
            <div className="payment-phone-label">
              <label htmlFor="payment-phone">Namba ya simu ya malipo</label>
              <input id="payment-phone" style={styles.input} value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" placeholder="Mfano 07XXXXXXXX" required />
            </div>
            <button type="submit" className="payment-submit" disabled={submitting || Boolean(status?.pending_order) || !selectedPlan || !phone.trim()}>
              {submitting ? 'Inatuma ombi…' : status?.pending_order ? 'SUBIRI UTHIBITISHO' : 'LIPA SALAMA'}
            </button>
          </form>
        )}
        {message && <p role="status" className="payment-success">{message}</p>}
        {error && <p role="alert" className="payment-error">{error}</p>}
      </section>}

      <section className="payment-history">
        <div className="payment-history-heading">
          <div><h2>Historia ya malipo</h2><p>Oda na miamala iliyohifadhiwa kwenye mfumo.</p></div>
          <span>{history.length} rekodi</span>
        </div>
        {loading && <p style={styles.muted}>Inapakia historia…</p>}
        {!loading && history.length === 0 && <p className="payment-muted">Bado hakuna rekodi za malipo.</p>}
        {history.map(order => (
          <article className="payment-history-item" key={order.id}>
            <div className="payment-history-main">
              <strong>{order.plan_code}</strong>
              <span>{formatMoney(order.amount_tzs)} · {new Date(order.created_at).toLocaleString('sw-TZ')}</span>
              <small>Rejea: {order.order_reference}</small>
            </div>
            <div className="payment-history-actions">
              <span className={`payment-order-status status-${order.status}`}>{order.status === 'paid' ? 'Imelipwa' : order.status === 'pending' || order.status === 'created' ? 'Inasubiri' : order.status === 'failed' ? 'Imeshindwa' : order.status === 'cancelled' ? 'Imeghairiwa' : order.status === 'expired' ? 'Muda umeisha' : order.status}</span>
              {order.status === 'paid' && <button type="button" onClick={() => setReceipt(order)}>Risiti</button>}
            </div>
          </article>
        ))}
      </section>

      {receipt && (
        <div className="payment-receipt-overlay" role="dialog" aria-modal="true" aria-label="Risiti ya malipo">
          <article className="payment-receipt">
            <div className="receipt-brand">MWISECO TEACHER</div>
            <h2>Risiti ya Malipo</h2>
            <p className="receipt-paid">MALIPO YAMETHIBITISHWA</p>
            <dl>
              <div><dt>Kiasi</dt><dd>{formatMoney(receipt.amount_tzs)}</dd></div>
              <div><dt>Kifurushi</dt><dd>{receipt.plan_code}</dd></div>
              <div><dt>Namba ya risiti</dt><dd>{receipt.order_reference}</dd></div>
              <div><dt>Tarehe</dt><dd>{receipt.paid_at ? new Date(receipt.paid_at).toLocaleString('sw-TZ') : '—'}</dd></div>
              <div><dt>Mtoa huduma</dt><dd>{receipt.provider || 'Dvary Pay'}</dd></div>
              <div><dt>Transaction ID</dt><dd>{receipt.provider_transaction_id || '—'}</dd></div>
              <div><dt>Hali</dt><dd>Imelipwa</dd></div>
            </dl>
            <p className="receipt-disclaimer">Huu ni uthibitisho wa malipo uliohifadhiwa ndani ya MWISECO Teacher. Kwa risiti rasmi ya mtoa huduma, tumia kumbukumbu ya muamala ya Dvary Pay.</p>
            <div className="receipt-actions">
              <button type="button" onClick={() => window.print()}>Chapisha / Hifadhi PDF</button>
              <button type="button" className="receipt-close" onClick={() => setReceipt(null)}>Funga</button>
            </div>
          </article>
        </div>
      )}
    </section>
  )
}
