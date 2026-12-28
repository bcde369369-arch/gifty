import { AuthEnv, buildStateCookie, generateOAuthState } from './_session';

export const onRequestGet: PagesFunction<AuthEnv> = async ({ request, env }) => {
  const url = new URL(request.url);
  const returnTo = url.searchParams.get('returnTo') || '/experience-diary';
  const safeReturn = returnTo.startsWith('/') ? returnTo : '/experience-diary';

  if (
    !env.GOOGLE_CLIENT_ID ||
    !env.GOOGLE_CLIENT_ID.trim() ||
    !env.GOOGLE_CLIENT_SECRET ||
    !env.GOOGLE_CLIENT_SECRET.trim()
  ) {
    return Response.redirect(
      `${url.origin}${safeReturn}?authError=google_not_configured`,
      302
    );
  }

  const state = generateOAuthState();
  const redirectUri = `${url.origin}/api/auth/google/callback`;
  const authorizeUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authorizeUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID.trim());
  authorizeUrl.searchParams.set('redirect_uri', redirectUri);
  authorizeUrl.searchParams.set('response_type', 'code');
  authorizeUrl.searchParams.set('scope', 'openid email profile');
  authorizeUrl.searchParams.set('prompt', 'select_account');
  authorizeUrl.searchParams.set('state', state);

  return new Response(null, {
    status: 302,
    headers: {
      Location: authorizeUrl.toString(),
      'Set-Cookie': buildStateCookie(state, safeReturn, request.url),
      'Cache-Control': 'no-store',
    },
  });
};
