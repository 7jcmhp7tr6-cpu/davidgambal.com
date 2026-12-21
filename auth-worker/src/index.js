/*
  davidgambal.com site editor sign-in helper (Cloudflare Worker).

  /login     -> sends you to GitHub to sign in (GitHub handles your passkey / two-factor)
  /callback  -> GitHub sends you back here; we swap the one-time code for a short-lived token,
                check that the account is the allowed one, and return the token to the editor
                in the URL fragment (fragments are never sent to any server).

  Settings (wrangler.toml [vars]): GITHUB_CLIENT_ID, ALLOWED_LOGIN, ALLOWED_RETURN
  Secret (set with `wrangler secret put`): GITHUB_CLIENT_SECRET
*/

const COOKIE = 'dg_auth';

const page = (status, message) =>
  new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Sign-in</title>` +
      `<body style="font-family:-apple-system,system-ui,sans-serif;background:#000;color:#F5F1E9;padding:40px">` +
      `<p>${message}</p></body>`,
    { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  );

const allowedReturn = (env, url) => {
  try {
    const u = new URL(url);
    return env.ALLOWED_RETURN.split(',').some((prefix) => u.href.startsWith(prefix.trim()));
  } catch {
    return false;
  }
};

const back = (returnTo, params) => {
  const u = new URL(returnTo);
  u.hash = new URLSearchParams(params).toString();
  return new Response(null, {
    status: 302,
    headers: {
      Location: u.toString(),
      'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/login') {
      const returnTo = url.searchParams.get('return_to') || '';
      if (!allowedReturn(env, returnTo)) return page(400, 'That return address is not allowed.');
      const state = crypto.randomUUID();
      const gh = new URL('https://github.com/login/oauth/authorize');
      gh.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
      gh.searchParams.set('redirect_uri', `${url.origin}/callback`);
      gh.searchParams.set('state', state);
      return new Response(null, {
        status: 302,
        headers: {
          Location: gh.toString(),
          'Set-Cookie': `${COOKIE}=${state}|${encodeURIComponent(returnTo)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (url.pathname === '/callback') {
      const cookie = (request.headers.get('Cookie') || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
      const [state, encodedReturn] = cookie ? cookie.slice(COOKIE.length + 1).split('|') : [];
      const returnTo = decodeURIComponent(encodedReturn || '');
      if (!state || state !== url.searchParams.get('state') || !allowedReturn(env, returnTo)) {
        return page(400, 'Sign-in expired or was interrupted. Go back to the editor and try again.');
      }
      if (url.searchParams.get('error')) return back(returnTo, { error: url.searchParams.get('error') });

      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code: url.searchParams.get('code'),
          redirect_uri: `${url.origin}/callback`,
        }),
      });
      const tokenJson = await tokenRes.json().catch(() => ({}));
      if (!tokenJson.access_token) return back(returnTo, { error: tokenJson.error || 'no_token' });

      const userRes = await fetch('https://api.github.com/user', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}`, 'User-Agent': 'davidgambal-editor-auth', Accept: 'application/vnd.github+json' },
      });
      const user = await userRes.json().catch(() => ({}));
      if (!user.login || user.login.toLowerCase() !== env.ALLOWED_LOGIN.toLowerCase()) {
        return back(returnTo, { error: 'this_account_cannot_edit' });
      }
      return back(returnTo, { token: tokenJson.access_token });
    }

    return page(404, 'Nothing here.');
  },
};
