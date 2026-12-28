import {
  AuthEnv,
  buildClearStateCookie,
  buildSessionCookie,
  createSessionToken,
  readAndVerifyState,
} from '../_session';

interface KakaoTokenResponse {
  access_token?: string;
  error?: string;
}

interface KakaoUserResponse {
  id?: number | string;
  kakao_account?: {
    email?: string;
    profile?: {
      nickname?: string;
      profile_image_url?: string;
      thumbnail_image_url?: string;
    };
  };
  properties?: {
    nickname?: string;
    profile_image?: string;
    thumbnail_image?: string;
  };
}

export const onRequestGet: PagesFunction<AuthEnv> = async ({ request, env }) => {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const returnedState = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  const { ok: stateOk, returnTo } = readAndVerifyState(request, returnedState);

  if (oauthError || !code || !stateOk || !env.KAKAO_CLIENT_ID) {
    const headers = new Headers({
      Location: `${url.origin}${returnTo}?authError=kakao_cancelled`,
      'Cache-Control': 'no-store',
    });
    headers.append('Set-Cookie', buildClearStateCookie(request.url));
    return new Response(null, { status: 302, headers });
  }

  try {
    const redirectUri = `${url.origin}/api/auth/kakao/callback`;
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: env.KAKAO_CLIENT_ID.trim(),
      redirect_uri: redirectUri,
      code,
    });
    if (env.KAKAO_CLIENT_SECRET && env.KAKAO_CLIENT_SECRET.trim()) {
      body.set('client_secret', env.KAKAO_CLIENT_SECRET.trim());
    }

    const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
      body: body.toString(),
    });
    const tokenData = (await tokenRes.json()) as KakaoTokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error('kakao_token_failed');
    }

    const userRes = await fetch('https://kapi.kakao.com/v2/user/me', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
      },
    });
    const userData = (await userRes.json()) as KakaoUserResponse;
    if (!userRes.ok || !userData.id) {
      throw new Error('kakao_userinfo_failed');
    }

    const name =
      userData.kakao_account?.profile?.nickname ||
      userData.properties?.nickname ||
      '카카오 블로거';
    const avatar =
      userData.kakao_account?.profile?.thumbnail_image_url ||
      userData.kakao_account?.profile?.profile_image_url ||
      userData.properties?.thumbnail_image ||
      undefined;
    const email = userData.kakao_account?.email || undefined;

    const sessionToken = await createSessionToken(
      {
        uid: `kakao_${userData.id}`,
        provider: 'kakao',
        name,
        email,
        avatar,
      },
      env
    );

    const headers = new Headers({
      Location: `${url.origin}${returnTo}?authSuccess=kakao`,
      'Cache-Control': 'no-store',
    });
    headers.append('Set-Cookie', buildSessionCookie(sessionToken, request.url));
    headers.append('Set-Cookie', buildClearStateCookie(request.url));
    return new Response(null, { status: 302, headers });
  } catch {
    const headers = new Headers({
      Location: `${url.origin}${returnTo}?authError=kakao_failed`,
      'Cache-Control': 'no-store',
    });
    headers.append('Set-Cookie', buildClearStateCookie(request.url));
    return new Response(null, { status: 302, headers });
  }
};
