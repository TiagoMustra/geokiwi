export async function readDailyGuest(auth) {
  const { data, error } = await auth.getSession();
  if (error && error.name !== 'AuthSessionMissingError') throw error;
  const user = data.session?.user;
  return user?.is_anonymous === true ? user : null;
}

export function startDailyGuest(auth, locks = globalThis.navigator?.locks) {
  const authenticate = async () => {
    const guest = await readDailyGuest(auth);
    if (guest) return guest;
    const { data, error } = await auth.signInAnonymously();
    if (error) throw error;
    if (!data.session || data.user?.is_anonymous !== true) {
      throw Error('Expected a Daily guest session');
    }
    return data.user;
  };
  return locks ? locks.request('geokiwi:daily:guest-start', authenticate) : authenticate();
}
