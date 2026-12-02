const dailyReturnKey = 'geokiwi:google-daily-return';
const returnLifetimeMs = 15 * 60 * 1000;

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

export function rememberGoogleDailyReturn() {
  try {
    globalThis.sessionStorage.setItem(dailyReturnKey, String(Date.now() + returnLifetimeMs));
  } catch {
    // Signing in still works if the browser blocks session storage.
  }
}

export function initialGoogleReturnPage() {
  try {
    if (Number(globalThis.sessionStorage.getItem(dailyReturnKey)) > Date.now()) return 'daily';
  } catch {
    // Use the home page if the browser blocks session storage.
  }
  return 'home';
}

export function clearGoogleDailyReturn() {
  try {
    globalThis.sessionStorage.removeItem(dailyReturnKey);
  } catch {
    // There is no return marker to clear if session storage is unavailable.
  }
}
