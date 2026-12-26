import type { Metadata } from "next";
import { AccountSettings } from "@/components/home/account-settings";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { ACCOUNT_COPY } from "@/lib/home/copy";
import {
  countSites,
  getAccountDomainSummary,
  getHomeContext,
} from "@/lib/home/data";

export const metadata: Metadata = { title: "Account · Studiolo" };

export default async function AccountPage() {
  const [{ email, newEmail, profile }, siteCount, domains] = await Promise.all([
    getHomeContext(),
    countSites(),
    getAccountDomainSummary(),
  ]);
  return (
    <PageColumn>
      <PageHead
        size="responsive"
        title={ACCOUNT_COPY.title}
        lead={ACCOUNT_COPY.lead}
      />
      <AccountSettings
        name={profile.display_name}
        loginEmail={email}
        pendingEmail={newEmail}
        notificationEmail={profile.notification_email}
        siteCount={siteCount}
        domains={domains}
      />
    </PageColumn>
  );
}
