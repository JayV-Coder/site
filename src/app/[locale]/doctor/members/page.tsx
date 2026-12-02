import type { Metadata } from "next";
import Link from "next/link";
import { KeyRoundIcon, ShieldCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/molecules";
import { EmptyText } from "@/components/atoms";
import { readMembers } from "@/modules/doctor/management";
import { canManage } from "@/modules/doctor/labels";
import { getT } from "@/modules/i18n/server";
import { requireDoctor } from "../access";
import { DoctorShell } from "../DoctorShell";
import { UnavailablePage } from "../Unavailable";
import { MembersPanel } from "./MembersPanel";
import { RenewAccess } from "./RenewAccess";

export async function generateMetadata({ params }: PageProps<"/[locale]/doctor/members">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getT(locale);
  return { title: `${t("site.doctor.nav.members")} · ${t("site.doctor.name")}`, robots: { index: false } };
}

/** Membros e Convites da Organização ativa: só Owner e Admin, com a verificação em duas etapas. */
export default async function MembersPage({ params }: PageProps<"/[locale]/doctor/members">) {
  const { locale } = await params;
  const access = await requireDoctor(locale, "/doctor/members");
  const t = await getT(locale);
  if (!access) return <UnavailablePage locale={locale} />;
  // Owner ou Admin com MFA; para os outros, nem pergunta (o banco e a API recusariam).
  const found = await readMembers(canManage(access.me));
  const members = found?.members ?? null;
  const invitations = found?.invitations ?? null;
  const role = access.active.role;

  return (
    <DoctorShell locale={locale} active={access.active} current="members">
      <PageHeading title={t("site.doctor.nav.members")} description={t("site.doctor.members.intro")}>
        {/* O SSO é do Owner; a tela dele explica para quem não é. */}
        {(role === "owner" || role === "admin") && <Button asChild variant="outline" size="sm"><Link href={`/${locale}/doctor/policies`}><ShieldCheckIcon />{t("site.doctor.policies.title")}</Link></Button>}
        {role === "owner" && <Button asChild variant="outline" size="sm"><Link href={`/${locale}/doctor/sso`}><KeyRoundIcon />{t("site.doctor.sso.members")}</Link></Button>}
      </PageHeading>
      {members && invitations && role ? <MembersPanel members={members} invitations={invitations} viewerRole={role} /> : (
        <div className="grid justify-items-start gap-3">
          <EmptyText>{t("site.doctor.members.managersOnly")}</EmptyText>
          <RenewAccess />
        </div>
      )}
    </DoctorShell>
  );
}
