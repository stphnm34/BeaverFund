// BeaverFi `accounts` Edge Function: the only place logins are created,
// reset and deleted, because that needs the project's secret key, which must
// never be in the app. Deploy with "Verify JWT" turned OFF: `bootstrap` is
// called before anyone is signed in, and every other action checks the
// caller's session itself.
//
// Usernames sign in through a made-up address, `<username>@users.beaverfi.app`.
// No email is ever sent (email confirmation is off in the project).
import { createClient } from 'npm:@supabase/supabase-js@2';

const EMAIL_DOMAIN = 'users.beaverfi.app';
const USERNAME = /^[a-z0-9._-]{3,24}$/;
const MIN_PASSWORD = 6; // Supabase Auth's minimum

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}
const fail = (error: string, status = 400) => reply({ error }, status);

function secretKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  // Newer projects: {"default": "sb_secret_..."}
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
  return keys.default ?? Object.values(keys)[0];
}

const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const emailFor = (username: string) => `${username}@${EMAIL_DOMAIN}`;

async function createLogin(f: { username: string; name: string; password: string; role: 'admin' | 'client'; memberId?: string | null }) {
  const username = f.username.trim().toLowerCase();
  if (!USERNAME.test(username)) return '3-24 letters, numbers, . _ or -';
  if (f.password.length < MIN_PASSWORD) return `At least ${MIN_PASSWORD} characters`;
  const { data: taken } = await admin.from('profiles').select('id').eq('username', username).maybeSingle();
  if (taken) return 'This username is taken';

  const { data, error } = await admin.auth.admin.createUser({
    email: emailFor(username),
    password: f.password,
    email_confirm: true,
  });
  if (error || !data.user) return error?.message ?? 'Could not create the login';

  const { error: pErr } = await admin.from('profiles').insert({
    id: data.user.id,
    username,
    name: f.name.trim() || username,
    role: f.role,
    member_id: f.memberId || null,
    must_change_password: true,
  });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id);
    return pErr.message;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('POST only', 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail('Bad request');
  }
  const action = body.action;

  // First run only: create admin / admin123 (must be changed at first sign-in).
  if (action === 'bootstrap') {
    const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin');
    if ((count ?? 0) > 0) return reply({ created: false });
    const err = await createLogin({ username: 'admin', name: 'Administrator', password: 'admin123', role: 'admin' });
    return err ? fail(err, 500) : reply({ created: true });
  }

  // Everything else: the caller must be a signed-in admin.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return fail('Not signed in', 401);
  const { data: me } = await admin.from('profiles').select('role').eq('id', who.user.id).maybeSingle();
  if (me?.role !== 'admin') return fail('Only the admin can do this', 403);

  if (action === 'create') {
    const err = await createLogin({
      username: String(body.username ?? ''),
      name: String(body.name ?? ''),
      password: String(body.password ?? ''),
      role: 'client',
      memberId: typeof body.memberId === 'string' ? body.memberId : null,
    });
    return err ? fail(err) : reply({ ok: true });
  }

  if (action === 'reset') {
    const id = String(body.accountId ?? '');
    const password = String(body.password ?? '');
    if (password.length < MIN_PASSWORD) return fail(`At least ${MIN_PASSWORD} characters`);
    const { error } = await admin.auth.admin.updateUserById(id, { password });
    if (error) return fail(error.message);
    await admin.from('profiles').update({ must_change_password: true }).eq('id', id);
    return reply({ ok: true });
  }

  if (action === 'delete') {
    const id = String(body.accountId ?? '');
    if (id === who.user.id) return fail("You can't delete your own account");
    // The profile and personal records go with it (on delete cascade).
    const { error } = await admin.auth.admin.deleteUser(id);
    return error ? fail(error.message) : reply({ ok: true });
  }

  return fail('Unknown action');
});
