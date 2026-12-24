import { createClient } from '@supabase/supabase-js';

export const STAFF_TOKEN_KEY = 'shulehub_staff_token';

export function createStaffClient(url, key) {
  const staffFetch = async (input, init) => {
    const request = input instanceof Request ? input : new Request(input, init);
    const target = new URL(request.url);
    if (!target.pathname.startsWith('/rest/v1/')) return fetch(request);
    const token = sessionStorage.getItem(STAFF_TOKEN_KEY);
    if (!token) return new Response(JSON.stringify({ message: 'Session ya mtumishi haipo. Ingia tena.' }), {
      status: 401, headers: { 'Content-Type': 'application/json' },
    });
    const headers = new Headers({ 'apikey': key, 'x-staff-token': token, 'x-rest-path': target.pathname + target.search });
    for (const name of ['accept', 'content-type', 'prefer', 'range']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer();
    return fetch(`${url}/functions/v1/staff-data`, { method: request.method, headers, body });
  };
  return createClient(url, key, { global: { fetch: staffFetch } });
}

export async function staffAuthCall(client, action, payload = {}, token) {
  const headers = token ? { 'x-staff-token': token } : {};
  const { data, error } = await client.functions.invoke('staff-auth', { body: { action, ...payload }, headers });
  if (error) {
    let message = error.message;
    try {
      const response = error.context?.clone();
      const body = response ? await response.json() : null;
      if (body?.error) message = body.error;
    } catch {}
    throw new Error(message || 'Imeshindikana kuthibitisha akaunti.');
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export function makeStaffSession(staff) {
  return { user: { id: staff.id, email: null, user_metadata: {
    full_name: staff.display_name, role: staff.role, teacher_id: staff.teacher_id || null,
  } } };
}

export function makeStaffMembership(staff) {
  return {
    id: staff.id, school_id: staff.school_id, branch_id: staff.branch_id,
    role: staff.role, status: 'active', schools: staff.school || {}, branches: staff.branch || {},
  };
}
