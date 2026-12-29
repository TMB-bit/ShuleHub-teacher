import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { teacherApi } from '../services/teacherApi.js'
import { supabase } from '../lib/supabase.js'
import './Chat.css'

function initials(name = '') {
  return String(name).trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'M'
}

function timeLabel(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('sw-TZ', { hour: '2-digit', minute: '2-digit' })
}

function dayLabel(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  const key = date.toLocaleDateString('en-CA')
  if (key === today.toLocaleDateString('en-CA')) return 'Leo'
  if (key === yesterday.toLocaleDateString('en-CA')) return 'Jana'
  return date.toLocaleDateString('sw-TZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

function Avatar({ name, image, small = false }) {
  return <span className={`chat-avatar ${small ? 'small' : ''}`}>
    {image ? <img src={image} alt="" onError={event => { event.currentTarget.style.display = 'none' }} /> : initials(name)}
  </span>
}

export default function Chat() {
  const { teacher, token } = useOutletContext()
  const [searchParams, setSearchParams] = useSearchParams()
  const [conversations, setConversations] = useState([])
  const [people, setPeople] = useState([])
  const [selected, setSelected] = useState(null)
  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [inboxFilter, setInboxFilter] = useState('all')
  const [showPeople, setShowPeople] = useState(false)
  const [showGroup, setShowGroup] = useState(false)
  const [groupTitle, setGroupTitle] = useState('')
  const [groupMembers, setGroupMembers] = useState([])
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  const loadConversations = useCallback(async () => {
    const result = await teacherApi.chatList(token, false)
    setConversations(result.conversations || [])
    return result.conversations || []
  }, [token])

  const loadPeople = useCallback(async () => {
    const result = await teacherApi.chatPeople(token)
    setPeople(result.people || [])
  }, [token])

  // A notification click opens /chat?conversationId=...; select that exact chat
  // after the inbox has loaded, then remove the one-time deep-link parameters.
  useEffect(() => {
    const conversationId = searchParams.get('conversationId')
    if (!conversationId || loading) return
    const targetConversation = conversations.find(item => String(item.id) === conversationId)
    if (!targetConversation) return
    setSelected(targetConversation)
    setShowPeople(false)
    setShowGroup(false)
    setSearchParams({}, { replace: true })
  }, [conversations, loading, searchParams, setSearchParams])

  useEffect(() => {
    let alive = true
    Promise.all([loadConversations(), loadPeople()])
      .catch(err => { if (alive) setError(err.message || 'Imeshindikana kupakia chat.') })
      .finally(() => { if (alive) setLoading(false) })
    // Realtime events update the inbox immediately; this slow poll is only a recovery fallback.
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadConversations().catch(err => console.warn('Chat fallback refresh failed', err))
      }
    }, 20000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [loadConversations, loadPeople])

  const loadMessages = useCallback(async (conversationId, scroll = false) => {
    const result = await teacherApi.chatMessages(token, conversationId, 60)
    setMessages(result.messages || [])
    await teacherApi.markChatRead(token, conversationId)
    if (scroll) window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40)
    loadConversations().catch(() => {})
  }, [token, loadConversations])

  // Per-teacher inbox broadcasts refresh unread counts and the conversation list.
  useEffect(() => {
    if (!supabase || !teacher?.id) return
    const channel = supabase
      .channel(`teacher-inbox:${teacher.id}`)
      .on('broadcast', { event: 'chat_update' }, () => {
        loadConversations().catch(err => console.warn('Realtime inbox refresh failed', err))
      })
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('Teacher inbox realtime connection:', status)
        }
      })
    return () => { supabase.removeChannel(channel) }
  }, [teacher?.id, loadConversations])

  // Conversation broadcasts deliver new messages without waiting for a page refresh.
  useEffect(() => {
    if (!selected?.id) { setMessages([]); return }
    let alive = true
    const refresh = async () => {
      try {
        const result = await teacherApi.chatMessages(token, selected.id, 60)
        if (!alive) return
        setMessages(result.messages || [])
        await teacherApi.markChatRead(token, selected.id)
        loadConversations().catch(() => {})
      } catch (err) {
        if (alive) setError(err.message || 'Imeshindikana kupakia ujumbe.')
      }
    }
    refresh()
    let channel = null
    if (supabase) {
      channel = supabase
        .channel(`teacher-chat:${selected.id}`)
        .on('broadcast', { event: 'chat_update' }, () => { refresh() })
        .subscribe(status => {
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn('Teacher conversation realtime connection:', status)
          }
        })
    }
    // A slow fallback keeps the chat usable during temporary websocket/network loss.
    const timer = window.setInterval(() => {
      if (alive && document.visibilityState === 'visible') refresh()
    }, 15000)
    return () => {
      alive = false
      window.clearInterval(timer)
      if (channel && supabase) supabase.removeChannel(channel)
    }
  }, [selected?.id, token, loadConversations])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const filteredConversations = useMemo(() => conversations.filter(item => {
    const haystack = [item.display_title, item.last_message?.body, item.other_person?.subject].join(' ').toLowerCase()
    return haystack.includes(search.toLowerCase())
  }), [conversations, search])

  const filteredPeople = useMemo(() => people.filter(person =>
    [person.full_name, person.subject, person.role].join(' ').toLowerCase().includes(search.toLowerCase())
  ), [people, search])

  const visibleConversations = useMemo(() => filteredConversations.filter(item => {
    if (inboxFilter === 'groups') return item.conversation_type === 'group'
    if (inboxFilter === 'direct') return item.conversation_type === 'direct'
    return true
  }), [filteredConversations, inboxFilter])


  const renderConversationRow = item => <button key={item.id} className={`chat-conversation-row ${selected?.id === item.id ? 'selected' : ''}`} onClick={() => { setSelected(item); setShowPeople(false); setShowGroup(false) }}>
    <Avatar name={item.display_title} image={item.display_image} />
    <span className="chat-conversation-copy">
      <span className="chat-row-title"><strong>{item.display_title}</strong><time>{timeLabel(item.last_message?.created_at || item.last_message_at)}</time></span>
      <span className="chat-row-preview">{item.last_message?.body || (item.conversation_type === 'group' ? 'Kundi limeundwa' : 'Anza mazungumzo')}</span>
    </span>
    {item.unread_count > 0 && <span className="chat-unread">{item.unread_count > 99 ? '99+' : item.unread_count}</span>}
  </button>

  async function openDirect(person) {
    setBusy(true)
    setError('')
    try {
      const result = await teacherApi.createDirectChat(token, person.id)
      await loadConversations()
      const found = conversations.find(item => item.id === result.conversationId)
      setSelected(found || {
        id: result.conversationId,
        conversation_type: 'direct',
        display_title: person.full_name,
        display_image: person.image_url,
        other_person: person,
      })
      setShowPeople(false)
    } catch (err) {
      setError(err.message || 'Imeshindikana kuanzisha mazungumzo.')
    } finally { setBusy(false) }
  }

  function toggleMember(id) {
    setGroupMembers(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])
  }

  async function createGroup(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await teacherApi.createChatGroup(token, groupTitle, '', groupMembers)
      await loadConversations()
      setSelected({ id: result.conversationId, conversation_type: 'group', display_title: groupTitle, participant_count: groupMembers.length + 1 })
      setShowGroup(false)
      setShowPeople(false)
      setGroupTitle('')
      setGroupMembers([])
    } catch (err) {
      setError(err.message || 'Imeshindikana kuunda kundi.')
    } finally { setBusy(false) }
  }

  async function sendMessage(event) {
    event.preventDefault()
    const value = message.trim()
    if (!value || !selected?.id || busy) return
    setBusy(true)
    setError('')
    try {
      const result = await teacherApi.sendChatMessage(token, selected.id, value)
      setMessages(current => [...current, result.message])
      setMessage('')
      await loadConversations()
      inputRef.current?.focus()
    } catch (err) {
      setError(err.message || 'Ujumbe haukutumwa. Jaribu tena.')
    } finally { setBusy(false) }
  }

  return <section className="chat-page">
    <header className="chat-page-heading">
      <div>
        <span className="chat-eyebrow">SHULEHUB • STAFF COMMUNITY</span>
        <h1>Teachers Chat</h1>
        <p>Mawasiliano, ushirikiano na majadiliano ya kitaaluma ya walimu.</p>
      </div>
      <button className="chat-new-button" onClick={() => { setShowPeople(value => !value); setShowGroup(false) }}>
        <span>＋</span> Ujumbe mpya
      </button>
    </header>

    {error && <div className="chat-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Funga">×</button></div>}

    <div className={`chat-workspace ${selected ? 'has-selection' : ''}`}>
      <aside className={`chat-inbox ${selected ? 'mobile-hidden' : ''}`}>
        <div className="chat-inbox-top">
          <div className="chat-inbox-title"><strong>Ujumbe</strong><span>{conversations.length} chat</span></div>
          <label className="chat-inbox-search"><span aria-hidden="true">⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Tafuta mwalimu au ujumbe..." aria-label="Tafuta chat" /><kbd>⌕</kbd></label>
          <nav className="chat-filter-tabs" aria-label="Chuja mazungumzo">
            {[['all','Zote'],['groups','Makundi'],['direct','Binafsi']].map(([value,label]) => <button key={value} type="button" className={inboxFilter === value ? 'active' : ''} aria-pressed={inboxFilter === value} onClick={() => setInboxFilter(value)}>{label}</button>)}
          </nav>
          <div className="chat-inbox-actions">
            <button className={showPeople ? 'active' : ''} onClick={() => { setShowPeople(value => !value); setShowGroup(false) }}>＋ Chat mpya</button>
            <button onClick={() => { setShowGroup(true); setShowPeople(false) }}>＋ Kundi</button>
          </div>
        </div>

        {showGroup ? <form className="chat-group-form" onSubmit={createGroup}>
          <h3>Unda kundi la walimu</h3>
          <input value={groupTitle} onChange={event => setGroupTitle(event.target.value)} maxLength={80} placeholder="Jina la kundi" required />
                    <strong>Chagua wanachama</strong>
          <div className="chat-member-picker">
            {people.map(person => <label key={person.id}><input type="checkbox" checked={groupMembers.includes(person.id)} onChange={() => toggleMember(person.id)} /><span>{person.full_name}</span></label>)}
          </div>
          <button disabled={busy || groupTitle.trim().length < 2 || groupMembers.length < 1}>{busy ? 'Inaunda…' : 'Unda kundi'}</button>
          <button type="button" className="chat-cancel" onClick={() => setShowGroup(false)}>Ghairi</button>
        </form> : showPeople ? <div className="chat-people-list">
          <div className="chat-list-label">Watumishi wa shule</div>
          {filteredPeople.map(person => <button className="chat-person-row" key={person.id} onClick={() => openDirect(person)} disabled={busy}>
            <Avatar name={person.full_name} image={person.image_url} />
            <span className="chat-person-copy"><strong>{person.full_name}</strong><small>{person.subject || person.role || 'Mwalimu'}</small></span>
            <span className="chat-row-arrow">›</span>
          </button>)}
          {!filteredPeople.length && <div className="chat-empty-small">Hakuna mwalimu aliyepatikana.</div>}
        </div> : <div className="chat-conversation-list">
          {loading ? <div className="chat-empty-small">Inapakia mazungumzo…</div> : <>
            {visibleConversations.filter(item => item.group_scope === 'all').map(renderConversationRow)}
            {visibleConversations.some(item => item.group_scope === 'subject') && <div className="chat-list-label">MAGROUP YA MASOMO</div>}
            {visibleConversations.filter(item => item.group_scope === 'subject').map(renderConversationRow)}
            {visibleConversations.some(item => !item.group_scope) && <div className="chat-list-label">MAZUNGUMZO MENGINE</div>}
            {visibleConversations.filter(item => !item.group_scope).map(renderConversationRow)}
          </>}
          {!loading && !visibleConversations.length && <div className="chat-empty-small">{search ? 'Hakuna mazungumzo yanayolingana na utafutaji.' : 'Bado hakuna mazungumzo. Anzisha chat mpya na mwalimu mwenzako.'}</div>}
        </div>}
      </aside>

      <main className={`chat-thread ${selected ? 'mobile-visible' : ''}`}>
        {selected ? <>
          <header className="chat-thread-header">
            <button className="chat-back" onClick={() => setSelected(null)} aria-label="Rudi kwenye mazungumzo">‹</button>
            <Avatar name={selected.display_title} image={selected.display_image} small />
            <div className="chat-thread-title"><strong>{selected.display_title}</strong><small>{selected.conversation_type === 'group' ? `Kundi la walimu • ${selected.participant_count || '—'} wanachama` : (selected.other_person?.subject || 'Mazungumzo binafsi')}</small></div>
          </header>
          <div className="chat-thread-body">
            <div className="chat-privacy-note"><span>🔒</span> Mazungumzo haya ni kwa washiriki wa chat hii pekee.</div>
            {messages.map((item, index) => {
              const currentDay = new Date(item.created_at).toLocaleDateString('en-CA')
              const previousDay = index > 0 ? new Date(messages[index - 1].created_at).toLocaleDateString('en-CA') : ''
              const showDay = index === 0 || currentDay !== previousDay
              const separator = showDay ? <div className="chat-day-divider"><span>{dayLabel(item.created_at)}</span></div> : null
              if (item.message_type === 'system') return <Fragment key={item.id}>{separator}<div className="chat-system-message">{item.body}</div></Fragment>
              const own = item.sender_staff_id === teacher?.staff_id || item.sender_staff_id === teacher?.id
              return <Fragment key={item.id}>{separator}<article className={`chat-bubble-wrap ${own ? 'own' : 'other'}`}>
                <div className="chat-bubble">
                  {!own && selected.conversation_type === 'group' && <strong className="chat-sender-name">{people.find(person => person.id === item.sender_staff_id)?.full_name || 'Mwalimu'}</strong>}
                  <p>{item.deleted_at ? 'Ujumbe umefutwa.' : item.body}</p>
                  <div className="chat-message-meta"><time>{timeLabel(item.created_at)}{item.edited_at ? ' · imehaririwa' : ''}</time></div>
                </div>
              </article></Fragment>
            })}
            <div ref={bottomRef} />
          </div>
          <form className="chat-composer" onSubmit={sendMessage}>
            <textarea ref={inputRef} value={message} onChange={event => setMessage(event.target.value)} maxLength={4000} rows={1} placeholder="Andika ujumbe..." onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(event) } }} />
            <button type="submit" disabled={busy || !message.trim()} aria-label="Tuma ujumbe">➤</button>
          </form>
          <div className="chat-composer-hint">Enter kutuma • Shift + Enter kwenda mstari mpya</div>
        </> : <div className="chat-welcome">
          <div className="chat-welcome-icon">✉</div>
          <h2>Karibu Teachers Chat</h2>
          <p>Chagua mazungumzo au anzisha mazungumzo mapya na mwalimu mwenzako.</p>
          <button onClick={() => setShowPeople(true)}>Anza mazungumzo</button>
        </div>}
      </main>
    </div>
    <footer className="chat-footer-note">Tumia jukwaa hili kwa mawasiliano yenye heshima na ushirikiano wa kitaaluma.</footer>
  </section>
}
