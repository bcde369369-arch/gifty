import { AuthEnv, getSessionFromRequest } from './_session';

export const onRequestGet: PagesFunction<AuthEnv> = async ({ request, env }) => {
  const user = await getSessionFromRequest(request, env);
  return new Response(
    JSON.stringify({
      user,
      providers: {
        kakao: Boolean(env.KAKAO_CLIENT_ID && env.KAKAO_CLIENT_ID.trim()),
        google: Boolean(
          env.GOOGLE_CLIENT_ID &&
            env.GOOGLE_CLIENT_ID.trim() &&
            env.GOOGLE_CLIENT_SECRET &&
            env.GOOGLE_CLIENT_SECRET.trim()
        ),
      },
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    }
  );
};
