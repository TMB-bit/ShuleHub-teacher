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
  const [showHidden, setShowHidden] = useState(false)
  const [showPeople, setShowPeople] = useState(false)
  const [showGroup, setShowGroup] = useState(false)
  const [groupTitle, setGroupTitle] = useState('')
  const [groupDescription, setGroupDescription] = useState('')
  const [groupMembers, setGroupMembers] = useState([])
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [messageSearch, setMessageSearch] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [recording, setRecording] = useState(false)
  const [openMessageActionsId, setOpenMessageActionsId] = useState(null)
  const fileInputRef = useRef(null)
  const recorderRef = useRef(null)
  const recordingChunksRef = useRef([])
  const bottomRef = useRef(null)
  const inputRef = useRef(null)

  const loadConversations = useCallback(async (includeHidden = showHidden) => {
    const result = await teacherApi.chatList(token, includeHidden)
    setConversations(result.conversations || [])
    return result.conversations || []
  }, [token, showHidden])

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
    if (inboxFilter === 'unread') return Number(item.unread_count) > 0
    if (inboxFilter === 'groups') return item.conversation_type === 'group'
    if (inboxFilter === 'direct') return item.conversation_type === 'direct'
    return true
  }), [filteredConversations, inboxFilter])

  const unreadTotal = useMemo(() => conversations.reduce((total, item) => total + Number(item.unread_count || 0), 0), [conversations])

  const renderConversationRow = item => <button key={item.id} className={`chat-conversation-row ${selected?.id === item.id ? 'selected' : ''}`} onClick={() => { setSelected(item); setShowPeople(false); setShowGroup(false) }}>
    <Avatar name={item.display_title} image={item.display_image} />
    <span className="chat-conversation-copy">
      <span className="chat-row-title"><strong>{item.display_title}</strong><time>{timeLabel(item.last_message?.created_at || item.last_message_at)}</time></span>
      <span className="chat-row-preview">{item.last_message?.body || (item.conversation_type === 'group' ? 'Kundi limeundwa' : 'Anza mazungumzo')}</span>
    </span>
    {item.unread_count > 0 && <span className="chat-unread">{item.unread_count > 99 ? '99+' : item.unread_count}</span>}
  </button>

  async function hideSelectedChat() {
    if (!selected?.id) return
    const restore = Boolean(selected.hidden_at)
    const prompt = restore
      ? 'Unataka kurejesha mazungumzo haya kwenye Chat List?'
      : 'Ondoa mazungumzo haya kwenye Chat List yako? Ujumbe na historia vitabaki kwa washiriki wengine.'
    if (!window.confirm(prompt)) return
    setBusy(true)
    setError('')
    try {
      if (restore) await teacherApi.restoreChat(token, selected.id)
      else await teacherApi.hideChat(token, selected.id)
      setSelected(null)
      await loadConversations(showHidden)
    } catch (err) {
      setError(err.message || 'Imeshindikana kubadilisha Chat List.')
    } finally { setBusy(false) }
  }

  async function sendFile(file, caption = '') {
    if (!file || !selected?.id) return
    if (file.size > 4 * 1024 * 1024) { setError('Kwa sasa faili lisizidi MB 4 ili litumwe vizuri hata kwenye mtandao wa simu.'); return }
    setBusy(true)
    setError('')
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('Imeshindikana kusoma faili.'))
        reader.readAsDataURL(file)
      })
      const base64 = String(dataUrl).split(',')[1] || ''
      const result = await teacherApi.uploadChatAttachment(token, selected.id, file.name, file.type || 'application/octet-stream', base64, caption)
      setMessages(current => [...current, result.message])
      await loadConversations()
    } catch (err) { setError(err.message || 'Faili halikutumwa.') }
    finally { setBusy(false) }
  }

  async function toggleReaction(item, emoji) {
    try {
      await teacherApi.reactChatMessage(token, item.id, emoji)
      await loadMessages(selected.id)
    } catch (err) { setError(err.message || 'Reaction haikuhifadhiwa.') }
  }

  async function togglePin(item) {
    try {
      await teacherApi.pinChatMessage(token, item.id, !item.is_pinned)
      await loadMessages(selected.id)
    } catch (err) { setError(err.message || 'Ujumbe haukubandikwa.') }
  }

  async function searchInChat(value) {
    setMessageSearch(value)
    if (value.trim().length < 2 || !selected?.id) { setSearchResults([]); return }
    try {
      const result = await teacherApi.searchChatMessages(token, selected.id, value)
      setSearchResults(result.messages || [])
    } catch (err) { setError(err.message || 'Utafutaji haukufanikiwa.') }
  }

  function startEdit(item) {
    setEditingId(item.id)
    setReplyTo(null)
    setMessage(item.body)
    inputRef.current?.focus()
  }

  async function deleteMessage(item) {
    if (!window.confirm('Una uhakika unataka kufuta ujumbe huu?')) return
    try {
      await teacherApi.deleteChatMessage(token, item.id)
      await loadMessages(selected.id)
    } catch (err) { setError(err.message || 'Ujumbe haukufutika.') }
  }

  async function forwardMessage(item, targetConversationId) {
    if (!targetConversationId) return
    try {
      await teacherApi.forwardChatMessage(token, item.id, targetConversationId)
      await loadConversations()
    } catch (err) { setError(err.message || 'Ujumbe haukuweza kusambazwa.') }
  }

  async function startVoiceRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Kifaa hiki hakiruhusu kurekodi sauti kwenye kivinjari hiki.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      recordingChunksRef.current = []
      recorder.ondataavailable = event => { if (event.data.size) recordingChunksRef.current.push(event.data) }
      recorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop())
        const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        const file = new File([blob], 'voice-note.webm', { type: blob.type || 'audio/webm' })
        await sendFile(file)
        setRecording(false)
      }
      recorder.start()
      setRecording(true)
    } catch { setError('Ruhusu matumizi ya microphone ili kurekodi sauti.') }
  }

  function stopVoiceRecording() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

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
      const result = await teacherApi.createChatGroup(token, groupTitle, groupDescription, groupMembers)
      await loadConversations()
      setSelected({ id: result.conversationId, conversation_type: 'group', display_title: groupTitle, participant_count: groupMembers.length + 1 })
      setShowGroup(false)
      setShowPeople(false)
      setGroupTitle('')
      setGroupDescription('')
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
      if (editingId) {
        await teacherApi.editChatMessage(token, editingId, value)
        setEditingId(null)
        await loadMessages(selected.id)
      } else {
        const result = await teacherApi.sendChatMessage(token, selected.id, value, replyTo?.id || null)
        setMessages(current => [...current, result.message])
        setReplyTo(null)
      }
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
        <span className="chat-eyebrow">MWISECO • STAFF COMMUNITY</span>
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
          <div className="chat-inbox-title"><strong>Ujumbe</strong><span>{conversations.length} chat</span>{unreadTotal > 0 && <span className="chat-inbox-unread-total">{unreadTotal} mpya</span>}</div>
          <label className="chat-inbox-search"><span aria-hidden="true">⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Tafuta mwalimu au ujumbe..." aria-label="Tafuta chat" /><kbd>⌕</kbd></label>
          <nav className="chat-filter-tabs" aria-label="Chuja mazungumzo">
            {[['all','Zote'],['unread','Hazijasomwa'],['groups','Makundi'],['direct','Binafsi']].map(([value,label]) => <button key={value} type="button" className={inboxFilter === value ? 'active' : ''} aria-pressed={inboxFilter === value} onClick={() => setInboxFilter(value)}>{label}{value === 'unread' && unreadTotal > 0 && <span>{unreadTotal > 99 ? '99+' : unreadTotal}</span>}</button>)}
          </nav>
          <div className="chat-inbox-actions">
            <button className={showPeople ? 'active' : ''} onClick={() => { setShowPeople(value => !value); setShowGroup(false) }}>＋ Chat mpya</button>
            <button onClick={() => { setShowGroup(true); setShowPeople(false) }}>＋ Kundi</button>
            <button className={showHidden ? 'active' : ''} onClick={() => { setShowHidden(value => !value); setSelected(null); loadConversations(!showHidden).catch(err => setError(err.message)) }}>{showHidden ? 'Chat zilizofichwa' : 'Zilizofichwa'}</button>
          </div>
        </div>

        {showGroup ? <form className="chat-group-form" onSubmit={createGroup}>
          <h3>Unda kundi la walimu</h3>
          <input value={groupTitle} onChange={event => setGroupTitle(event.target.value)} maxLength={80} placeholder="Jina la kundi" required />
          <textarea value={groupDescription} onChange={event => setGroupDescription(event.target.value)} maxLength={500} placeholder="Maelezo ya kundi (si lazima)" rows={2} />
          <strong>Chagua wanachama</strong>
          <div className="chat-member-picker">
            {people.map(person => <label key={person.id}><input type="checkbox" checked={groupMembers.includes(person.id)} onChange={() => toggleMember(person.id)} /><span>{person.full_name}</span></label>)}
          </div>
          <button disabled={busy || groupTitle.trim().length < 2 || groupMembers.length < 1}>{busy ? 'Inaunda…' : 'Unda kundi'}</button>
          <button type="button" className="chat-cancel" onClick={() => setShowGroup(false)}>Ghairi</button>
        </form> : showPeople ? <div className="chat-people-list">
          <div className="chat-list-label">Walimu wa shule</div>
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
          {!loading && !visibleConversations.length && <div className="chat-empty-small">{showHidden ? 'Hakuna chat zilizofichwa.' : inboxFilter === 'unread' ? 'Hakuna ujumbe mpya ambao haujasomwa.' : search ? 'Hakuna mazungumzo yanayolingana na utafutaji.' : 'Bado hakuna mazungumzo. Anzisha chat mpya na mwalimu mwenzako.'}</div>}
        </div>}
      </aside>

      <main className={`chat-thread ${selected ? 'mobile-visible' : ''}`}>
        {selected ? <>
          <header className="chat-thread-header">
            <button className="chat-back" onClick={() => setSelected(null)} aria-label="Rudi kwenye mazungumzo">‹</button>
            <Avatar name={selected.display_title} image={selected.display_image} small />
            <div className="chat-thread-title"><strong>{selected.display_title}</strong><small>{selected.conversation_type === 'group' ? `Kundi la walimu • ${selected.participant_count || '—'} wanachama` : (selected.other_person?.subject || 'Mazungumzo binafsi')}</small></div>
            <input className="chat-message-search" value={messageSearch} onChange={event => searchInChat(event.target.value)} placeholder="Tafuta ujumbe..." aria-label="Tafuta ujumbe ndani ya chat" />
            <button className="chat-hide-button" onClick={hideSelectedChat} disabled={busy}>{selected.hidden_at ? 'Rejesha' : 'Ondoa list'}</button>
          </header>
          <div className="chat-thread-body">
            <div className="chat-privacy-note"><span>🔒</span> Mazungumzo haya ni kwa washiriki wa chat hii pekee.</div>
            {messages.some(item => item.is_pinned) && <div className="chat-pinned-banner">📌 Ujumbe uliobandikwa: {messages.find(item => item.is_pinned)?.body}</div>}
            {searchResults.length > 0 && <div className="chat-search-results"><strong>Matokeo ya utafutaji: {searchResults.length}</strong>{searchResults.map(hit => <button key={hit.id} onClick={() => setMessageSearch('')}>{hit.body}</button>)}</div>}
            {messages.map((item, index) => {
              const currentDay = new Date(item.created_at).toLocaleDateString('en-CA')
              const previousDay = index > 0 ? new Date(messages[index - 1].created_at).toLocaleDateString('en-CA') : ''
              const showDay = index === 0 || currentDay !== previousDay
              const separator = showDay ? <div className="chat-day-divider"><span>{dayLabel(item.created_at)}</span></div> : null
              if (item.message_type === 'system') return <Fragment key={item.id}>{separator}<div className="chat-system-message">{item.body}</div></Fragment>
              const own = item.sender_profile_id === teacher?.id
              return <Fragment key={item.id}>{separator}<article className={`chat-bubble-wrap ${own ? 'own' : 'other'}`}>
                <div className="chat-bubble">
                  {!own && selected.conversation_type === 'group' && <strong className="chat-sender-name">{item.sender_name || "Mwalimu"}</strong>}
                  {item.forwarded_from_id && <small className="chat-forwarded">↗ Imesambazwa</small>}
                  {item.reply_to_id && <small className="chat-reply-context">↪ Umejibu ujumbe uliotangulia</small>}
                  {item.message_type === 'image' && item.attachment_url && <a href={item.attachment_url} target="_blank" rel="noreferrer"><img className="chat-attachment-image" src={item.attachment_url} alt={item.attachment_name || 'Picha'} /></a>}
                  {item.message_type === 'audio' && item.attachment_url && <audio className="chat-audio-player" controls preload="none" src={item.attachment_url}>Kifaa hakichezi sauti hii.</audio>}
                  {item.message_type === 'file' && item.attachment_url && <a className="chat-file-link" href={item.attachment_url} target="_blank" rel="noreferrer">📎 {item.attachment_name || item.body} <small>{item.attachment_size ? (item.attachment_size / 1048576).toFixed(2) + ' MB' : ''}</small></a>}
                  <p>{item.body}</p>
                  {item.reactions?.length > 0 && <div className="chat-reactions">{item.reactions.map(reaction => <button key={reaction.emoji} className={reaction.reacted_by_me ? 'mine' : ''} onClick={() => toggleReaction(item, reaction.emoji)}>{reaction.emoji} {reaction.count}</button>)}</div>}
                  <div className="chat-message-meta">
                    <time>{timeLabel(item.created_at)}{item.edited_at ? ' · imehaririwa' : ''}{item.is_pinned ? ' · 📌' : ''}</time>
                    <button
                      type="button"
                      className="chat-message-menu-trigger"
                      aria-label="Vitendo vya ujumbe"
                      aria-expanded={openMessageActionsId === item.id}
                      onClick={() => setOpenMessageActionsId(current => current === item.id ? null : item.id)}
                    >⋮</button>
                  </div>
                  {openMessageActionsId === item.id && <div className="chat-message-actions-menu" role="group" aria-label="Vitendo vya ujumbe">
                    <div className="chat-action-reactions" aria-label="Weka reaction">
                      {['👍','❤️','😂','🙏'].map(emoji => <button type="button" key={emoji} aria-label={`Reaction ${emoji}`} onClick={() => { setOpenMessageActionsId(null); toggleReaction(item, emoji) }}>{emoji}</button>)}
                    </div>
                    <button type="button" onClick={() => { setOpenMessageActionsId(null); setReplyTo(item); setEditingId(null); inputRef.current?.focus() }}>
                      <span>↩</span> Jibu ujumbe
                    </button>
                    <button type="button" onClick={() => { setOpenMessageActionsId(null); togglePin(item) }}>
                      <span>📌</span> {item.is_pinned ? 'Ondoa pin' : 'Bandika ujumbe'}
                    </button>
                    {own && item.message_type === 'text' && !item.deleted_at && <button type="button" onClick={() => { setOpenMessageActionsId(null); startEdit(item) }}>
                      <span>✎</span> Hariri ujumbe
                    </button>}
                    <label className="chat-forward-control">
                      <span>↗</span>
                      <span>Sambaza kwenye</span>
                      <select aria-label="Chagua chat ya kusambaza" defaultValue="" onChange={event => {
                        const targetId = event.target.value
                        if (targetId) forwardMessage(item, targetId)
                        setOpenMessageActionsId(null)
                      }}>
                        <option value="">Chagua mazungumzo…</option>
                        {conversations.filter(chat => chat.id !== selected.id).map(chat => <option key={chat.id} value={chat.id}>{chat.display_title}</option>)}
                      </select>
                    </label>
                    {own && !item.deleted_at && <button type="button" className="chat-action-danger" onClick={() => { setOpenMessageActionsId(null); deleteMessage(item) }}>
                      <span>⌫</span> Futa ujumbe
                    </button>}
                  </div>}
                </div>
              </article></Fragment>
            })}
            <div ref={bottomRef} />
          </div>
          {(replyTo || editingId) && <div className="chat-replying-to"><span>{editingId ? 'Unahariri ujumbe' : `Unamjibu ${replyTo?.sender_name || 'ujumbe'}`}</span><strong>{editingId ? 'Unaweza kubadilisha maandishi hapa chini' : replyTo?.body}</strong><button onClick={() => { setReplyTo(null); setEditingId(null); setMessage('') }}>×</button></div>}
          <form className="chat-composer" onSubmit={sendMessage}>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt" hidden onChange={event => { const file = event.target.files?.[0]; if (file) sendFile(file); event.target.value = '' }} />
            <button type="button" className="chat-attach-button" disabled={busy} onClick={() => fileInputRef.current?.click()} title="Tuma picha au nyaraka">＋</button>
            <button type="button" className={recording ? 'chat-recording' : 'chat-attach-button'} disabled={busy} onClick={() => recording ? stopVoiceRecording() : startVoiceRecording()} title={recording ? 'Simamisha kurekodi' : 'Rekodi sauti'}>{recording ? '■' : '🎙'}</button>
            <textarea ref={inputRef} value={message} onChange={event => setMessage(event.target.value)} maxLength={4000} rows={1} placeholder={editingId ? 'Hariri ujumbe...' : replyTo ? 'Andika jibu...' : 'Andika ujumbe...'} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage(event) } }} />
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
