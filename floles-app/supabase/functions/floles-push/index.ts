import { createClient } from '@supabase/supabase-js';
// @deno-types="npm:@types/web-push@3.6.4"
import webpush from 'web-push';

type PushJob = {
  id: string; lease: string; payload: Record<string, unknown>;
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } };
};

const origin = 'https://achillesgit.github.io';
const headers = { 'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store' };
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } });
function json(value: unknown, status = 200) { return Response.json(value, { status, headers }); }
async function rpc(name: string, args = {}) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw Error('Push database operation failed');
  return data;
}
function validEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      ['push.apple.com', 'fcm.googleapis.com', 'push.services.mozilla.com']
        .some(host => url.hostname === host || url.hostname.endsWith('.' + host));
  } catch { return false; }
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const config = await rpc('floles_push_configuration');
    const dispatch = req.headers.get('x-floles-dispatch') === config.dispatchToken;
    if (!dispatch) {
      const token = req.headers.get('authorization')?.replace(/^Bearer /i, '');
      if (!token) return json({ error: 'Bitte anmelden.' }, 401);
      const { data: { user }, error } = await db.auth.getUser(token);
      if (error || !user) return json({ error: 'Bitte anmelden.' }, 401);
      const { data: member, error: memberError } = await db.from('floles_members')
        .select('user_id').eq('user_id', user.id).maybeSingle();
      if (memberError) throw Error('Membership lookup failed');
      if (!member) return json({ error: 'Nicht freigeschaltet.' }, 403);
      const body = await req.json();
      if (body.action !== 'public-key') return json({ error: 'Unknown action' }, 400);
    }
    const ready = config.vapid ? config : await rpc('floles_push_configuration',
      { candidate: webpush.generateVAPIDKeys() });
    if (!dispatch) return json({ publicKey: ready.vapid.publicKey });
    webpush.setVapidDetails('https://achillesgit.github.io/FlolesJournal/',
      ready.vapid.publicKey, ready.vapid.privateKey);
    const jobs = await rpc('floles_claim_push') as PushJob[];
    let sent = 0;
    // Bound a batch to four concurrent provider requests, within the runtime limit.
    for (let offset = 0; offset < jobs.length; offset += 4) {
      await Promise.all(jobs.slice(offset, offset + 4).map(async (job) => {
      let status = 400;
      if (validEndpoint(job.subscription.endpoint)) {
        try {
          const response = await webpush.sendNotification(job.subscription,
            JSON.stringify(job.payload), { TTL: 86400, timeout: 10000,
              // Stable provider topic and notification tag collapse retried deliveries.
              topic: job.id.replaceAll('-', ''), urgency: 'normal' });
          status = response.statusCode;
        } catch (error) {
          status = error && typeof error === 'object' && 'statusCode' in error &&
            typeof error.statusCode === 'number' ? error.statusCode : 503;
        }
      }
      await rpc('floles_finish_push', { job_id: job.id, lease_id: job.lease, status });
      if (status >= 200 && status < 300) sent++;
      }));
    }
    return json({ processed: jobs.length, sent });
  } catch {
    // Never log tokens, VAPID keys, endpoints, or journal content.
    return json({ error: 'Push ist vorübergehend nicht verfügbar.' }, 500);
  }
});
