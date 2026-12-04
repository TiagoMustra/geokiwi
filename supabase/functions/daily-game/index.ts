import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

const url = Deno.env.get('SUPABASE_URL')!;
const getKey = (modern: string, legacy: string) => {
  const keys = JSON.parse(Deno.env.get(modern) || '{}');
  const key = keys.default || Object.values(keys)[0] || Deno.env.get(legacy);
  if (typeof key !== 'string' || !key) throw Error('Missing Supabase key configuration');
  return key;
};
const authOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const publicClient = createClient(url, getKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), authOptions);
const service = createClient(url, getKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), authOptions);
const webOrigins = new Set(['https://geokiwi.pt', 'https://www.geokiwi.pt', 'https://geokiwi.pages.dev', 'http://localhost:5173', 'http://127.0.0.1:5173']);
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

Deno.serve(async request => {
  const origin = request.headers.get('origin');
  const cors = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
    ...(origin && webOrigins.has(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
  };
  const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: cors });
  if (origin && !webOrigins.has(origin)) return reply({ status: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return reply({ status: 'method' }, 405);
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return reply({ status: 'unauthorized' }, 401);
  try {
    const { data: { user }, error: authError } = await publicClient.auth.getUser(token);
    if (authError || !user) return reply({ status: 'unauthorized' }, 401);
    let payload;
    try { payload = await request.json(); } catch { return reply({ status: 'invalid_input' }, 400); }
    if (!payload || typeof payload !== 'object') return reply({ status: 'invalid_input' }, 400);
    const { action, date, position, text } = payload;
    if (date != null && (typeof date !== 'string' || !datePattern.test(date) ||
        Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) {
      return reply({ status: 'invalid_input' }, 400);
    }
    if (action === 'state') {
      const { data, error } = await service.rpc('get_daily_state', { p_user: user.id, p_date: date ?? null });
      if (error) return reply({ status: 'unavailable' }, 503);
      return reply({ status: 'ok', state: data });
    }
    if (action !== 'answer' || !date || !Number.isInteger(position) || position < 1 || position > 5 ||
        !(text === null || (typeof text === 'string' && text.trim() && text.length <= 120))) {
      return reply({ status: 'invalid_input' }, 400);
    }
    const { data, error } = await service.rpc('submit_answer', {
      p_user: user.id, p_date: date, p_position: position, p_text: text,
    });
    if (error) return reply({ status: 'unavailable' }, 503);
    return reply(data);
  } catch {
    return reply({ status: 'unavailable' }, 503);
  }
});
