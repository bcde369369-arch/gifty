import { AuthEnv, buildClearSessionCookie } from './_session';

export const onRequestPost: PagesFunction<AuthEnv> = async ({ request }) => {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Set-Cookie': buildClearSessionCookie(request.url),
      'Cache-Control': 'no-store',
    },
  });
};
