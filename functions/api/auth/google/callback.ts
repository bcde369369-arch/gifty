import {
  AuthEnv,
  buildClearStateCookie,
  buildSessionCookie,
  createSessionToken,
  readAndVerifyState,
} from '../_session';

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleUserResponse {
  sub?: string;
  name?: string;
  email?: string;
  picture?: string;
}

export const onRequestGet: PagesFunction<AuthEnv> = async ({ request, env }) => {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  const { ok: stateOk, returnTo } = readAndVerifyState(request, returnedState);

  if (
    oauthError ||
    !code ||
    !stateOk ||
    !env.GOOGLE_CLIENT_ID ||
    !env.GOOGLE_CLIENT_SECRET
  ) {
    const headers = new Headers({
      Location: `${url.origin}${returnTo}?authError=google_cancelled`,
      'Cache-Control': 'no-store',
    });
    headers.append('Set-Cookie', buildClearStateCookie(request.url));
    return new Response(null, { status: 302, headers });
  }

  try {
    const redirectUri = `${url.origin}/api/auth/google/callback`;
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: env.GOOGLE_CLIENT_ID.trim(),
      client_secret: env.GOOGLE_CLIENT_SECRET.trim(),
      redirect_uri: redirectUri,
      code,
    });

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
      body: body.toString(),
    });
    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error('google_token_failed');
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const userData = (await userRes.json()) as GoogleUserResponse;
    if (!userRes.ok || !userData.sub) {
      throw new Error('google_userinfo_failed');
    }

    const sessionToken = await createSessionToken(
      {
        uid: `google_${userData.sub}`,
        provider: 'google',
        name: userData.name || userData.email?.split('@')[0] || '구글 블로거',
        email: userData.email || undefined,
        avatar: userData.picture || undefined,
      },
      env
    );

    const headers = new Headers({
      Location: `${url.origin}${returnTo}?authSuccess=google`,
      'Cache-Control': 'no-store',
    });
    headers.append('Set-Cookie', buildSessionCookie(sessionToken, request.url));
    headers.append('Set-Cookie', buildClearStateCookie(request.url));
    return new Response(null, { status: 302, headers });
  } catch {
    const headers = new Headers({
      Location: `${url.origin}${returnTo}?authError=google_failed`,
      'Cache-Control': 'no-store',
    });
    headers.append('Set-Cookie', buildClearStateCookie(request.url));
    return new Response(null, { status: 302, headers });
  }
};
