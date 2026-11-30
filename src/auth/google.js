export async function getGoogleSignInUrl(auth, config, redirectTo, fetchSettings = fetch) {
  const response = await fetchSettings(new URL('/auth/v1/settings', config.url), {
    headers: { apikey: config.key },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error('Could not check sign-in providers');
  const settings = await response.json();
  if (settings.external?.google !== true) {
    throw Object.assign(Error('Google provider is disabled'), { code: 'google_unavailable' });
  }
  const { data, error } = await auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data?.url) throw Error('Missing OAuth authorization URL');
  return data.url;
}
