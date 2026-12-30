import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const SESSION_KEY = 'mwiseco_teacher_session'

function readStaffToken() {
  try {
    const saved = localStorage.getItem(SESSION_KEY)
    const parsed = saved ? JSON.parse(saved) : null
    return typeof parsed?.data?.token === 'string' ? parsed.data.token : ''
  } catch {
    return ''
  }
}

const staffFetch = async (input, init) => {
  const request = input instanceof Request ? input : new Request(input, init)
  const target = new URL(request.url)
  const projectOrigin = url ? new URL(url).origin : ''

  if (target.origin !== projectOrigin || !target.pathname.startsWith('/rest/v1/')) {
    return fetch(request)
  }

  const token = readStaffToken()
  if (!token) {
    return new Response(JSON.stringify({ message: 'Kikao cha mwalimu hakipo. Ingia tena.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    })
  }

  const headers = new Headers({
    apikey: publishableKey,
    'x-staff-token': token,
    'x-rest-path': target.pathname + target.search,
    'Cache-Control': 'no-store',
  })
  for (const name of ['accept', 'content-type', 'prefer', 'range']) {
    const value = request.headers.get(name)
    if (value) headers.set(name, value)
  }

  const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer()
  return fetch(`${url}/functions/v1/staff-data`, {
    method: request.method,
    headers,
    ...(body ? { body } : {}),
    signal: request.signal,
    cache: 'no-store',
  })
}

export const isSupabaseConfigured = Boolean(url && publishableKey)
export const supabase = isSupabaseConfigured
  ? createClient(url, publishableKey, {
      global: { fetch: staffFetch },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  : null


/** Resolve the public logo belonging to the teacher's active school. */
export function schoolLogoUrl(path) {
  if (!path) return '//shulehub-logo.png'
  const value = String(path).trim()
  if (/^https?:\/\//i.test(value)) return value
  const objectPath = value.replace(/^\/+/, '').replace(/^school-logos\//i, '')
  return supabase.storage.from('school-logos').getPublicUrl(objectPath).data.publicUrl
}
