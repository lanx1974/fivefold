// Sends the reminders the database hands it (see "Reminders" in supabase.sql). It holds no data and reads
// nothing: it only encrypts each message for its phone and passes it to that phone's push service.
// Called every 5 minutes by the database, which proves itself with the shared x-cron secret.
// Answers { sent, gone, answers }: "gone" lists push addresses that no longer work, which the database then forgets.
import { send } from './webpush.js';

const SUBJECT = 'https://lanx1974.github.io/fivefold/';   // who's sending, for the push services
const URL_OPEN = 'games/tasks/';                            // where a tap on a reminder goes

Deno.serve(async req => {
  const secret = Deno.env.get('PUSH_CRON');
  if (!secret || req.method !== 'POST' || req.headers.get('x-cron') !== secret) return new Response('no', { status: 401 });
  const jwk = JSON.parse(Deno.env.get('VAPID_JWK') || '{}');
  const { msgs = [] } = await req.json().catch(() => ({}));
  let sent = 0; const gone: string[] = [], answers: unknown[] = [];
  await Promise.all(msgs.slice(0, 500).map(async (m: Record<string, string>) => {
    const service = new URL(m.endpoint).host;
    try {
      const a = await send(m, { title: m.title, body: m.body, tag: m.tag, url: URL_OPEN }, jwk, SUBJECT);
      if (a.status === 404 || a.status === 410) gone.push(m.endpoint); else if (a.status < 300) sent++;
      answers.push({ service, ...a });   // what each push service said, for checking delivery (no addresses)
    } catch (e) { answers.push({ service, error: String(e).slice(0, 200) }); }
  }));
  return Response.json({ sent, gone, answers });
});
