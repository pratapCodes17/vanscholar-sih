import { StudentShell } from "@/components/student/student-shell";
import { requireStudentPage } from "@/lib/student/access";

export default async function StudentLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { profile, locale, messages } = await requireStudentPage();
  return <StudentShell locale={locale} messages={messages} studentName={`${profile.user.firstName} ${profile.user.lastName}`}>{children}</StudentShell>;
}
