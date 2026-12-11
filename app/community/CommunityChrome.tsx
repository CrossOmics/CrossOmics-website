"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import { isAccountArea, type AccountCapabilities } from "@/lib/community/account-links";
import { communitySignInPath } from "@/lib/community/return-path";
import NotificationShortcut from "./NotificationShortcut";
import AccountMenu from "./AccountMenu";
import CommunityNav from "./CommunityNav";

type Props = { signedIn: boolean; accountName: string; pendingInvitations?: number | null } & AccountCapabilities;

export function CommunityHeader({signedIn,accountName,pendingInvitations = null,...capabilities}:Props) {
  const privateArea = isAccountArea(usePathname());
  const controls = signedIn
    ? privateArea ? <AccountMenu name={accountName} {...capabilities} /> : <Link className="community-secondary" href="/community/account">My profile</Link>
    : <Link className="community-secondary" href={communitySignInPath("/community/account")}>Sign in</Link>;
  return <SiteHeader compact={privateArea} controls={<>{signedIn && <NotificationShortcut initialCount={pendingInvitations} />}{controls}</>} />;
}

export function CommunityPageNavigation() {
  if (isAccountArea(usePathname())) return null;
  return <CommunityNav />;
}
