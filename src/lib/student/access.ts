import { Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getStudentMessages, toStudentLocale } from "@/lib/i18n";

export async function getStudentApiSession() {
  const session = await getCurrentSession();
  return session?.role === Role.STUDENT ? session : null;
}

export async function requireStudentPage() {
  const session = await getStudentApiSession();
  if (!session) redirect("/login?returnTo=%2Fstudent");
  const profile = await prisma.studentProfile.findUnique({ where: { userId: session.id }, include: { user: { select: { firstName: true, lastName: true, phone: true } } } });
  if (!profile) redirect("/forbidden");
  const locale = toStudentLocale(profile.preferredLanguage);
  return { session, profile, locale, messages: getStudentMessages(locale) };
}

export async function getOwnedStudentApplication(userId: string, applicationId: string) {
  return prisma.application.findFirst({
    where: { id: applicationId, archivedAt: null, student: { userId } },
  });
}
