export type AccountCapabilities = { canManageRegistry?: boolean; canManageBounties?: boolean };
export function accountLinks(capabilities: AccountCapabilities) {
  return [
    { href: "/community/account", label: "Account home", section: "Work" },
    { href: "/community/account/notifications", label: "Notifications", section: "Work" },
    { href: "/community/account/role-requests", label: "Role requests", section: "Work" },
    { href: "/community/mine", label: "My Contributions", section: "Work" },
    { href: "/community/account/settings", label: "Profile settings", section: "Account" },
    { href: "/community/account/security", label: "Sign-in & access", section: "Account" },
    ...(capabilities.canManageRegistry ? [
      { href: "/community/admin", label: "Administration", section: "Administration" },
      { href: "/community/registry/submissions?all=1", label: "Review submissions", section: "Administration" }
    ] : []),
    ...(capabilities.canManageBounties ? [{ href: "/community/requests", label: "Request management", section: "Administration" }] : [])
  ];
}


export function isAccountArea(pathname: string | null) {
  return pathname !== null && (/^\/community\/account(?:\/(?:settings|security|notifications|role-requests(?:\/(?:new|[a-f0-9-]{36}))?))?$/.test(pathname) ||
    ["/community/mine", "/community/admin", "/community/registry/submissions"].includes(pathname));
}
