const generatedLogin = /^member-[a-f0-9]{16}$/;

/** Google and Apple sign-ins get a generated login. It is an internal handle, not a username to show. */
export function publicLogin(login?: string | null): string | null {
  return login && !generatedLogin.test(login) ? login : null;
}

/** How a member appears on public pages: their name, else their public handle, else "Community member". */
export function memberLabel(name?: string | null, login?: string | null): string {
  const handle = publicLogin(login);
  return name?.trim() || (handle ? `@${handle}` : "Community member");
}
