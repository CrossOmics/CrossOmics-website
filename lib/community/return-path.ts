const communityPath = /^\/community(?:\/(?:account(?:\/(?:settings|security|notifications|role-requests(?:\/(?:new|[a-f0-9-]{36}))?))?|activity|mine|submit|admin|registry\/(?:submit|submissions)|desktop-sign-in|catalog\/cp_[a-z0-9_]{1,61}(?:\/manage)?|(?:bounties|requests)(?:\/(?:new|[a-f0-9-]{36}))?))?$/;

export function safeCommunityReturn(value: unknown, fallback = "/community/mine"): string {
  if (typeof value !== "string" || value.length > 220) return fallback;
  const [path] = value.split("?");
  if (!communityPath.test(path) || /[\\#\u0000-\u0020\u007f]/.test(value)) return fallback;
  // Existing remote OAuth services allow the legacy destination. Its permanent
  // website redirect returns users to the canonical request page after sign-in.
  return value.replace(/^\/community\/requests(?=\/|\?|$)/, "/community/bounties");
}

export function communitySignInPath(returnTo: string, error?: string) {
  const query = new URLSearchParams({ returnTo: safeCommunityReturn(returnTo) });
  if (error) query.set("login", error);
  return `/community/sign-in?${query}`;
}
