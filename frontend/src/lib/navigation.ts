/** Only paths inside this app. Anything else could send people to a look-alike site. */
export const safeNext = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : '/dashboard');
