import assert from 'node:assert/strict';
import test from 'node:test';
import { getGoogleSignInUrl } from '../src/auth/google.js';

const config = { url: 'https://example.supabase.co', key: 'public-test-key' };

test('Google login redirects through Supabase and returns to the site origin', async () => {
  const redirectTo = 'http://127.0.0.1:5173/';
  const auth = {
    async signInWithOAuth(options) {
      assert.deepEqual(options, { provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
      return { data: { url: config.url + '/auth/v1/authorize?provider=google' }, error: null };
    },
  };
  const settings = async (url, options) => {
    assert.equal(url.href, config.url + '/auth/v1/settings');
    assert.equal(options.headers.apikey, config.key);
    return Response.json({ external: { google: true } });
  };
  assert.equal(await getGoogleSignInUrl(auth, config, redirectTo, settings), config.url + '/auth/v1/authorize?provider=google');
});

test('disabled Google provider stays in the modal so email sign-in remains available', async () => {
  const auth = { signInWithOAuth() { assert.fail('Should not navigate to a disabled provider'); } };
  await assert.rejects(
    getGoogleSignInUrl(auth, config, 'https://geokiwi.pt/', async () => Response.json({ external: { google: false } })),
    { code: 'google_unavailable' },
  );
});
