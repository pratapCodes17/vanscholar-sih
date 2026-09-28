import { redirect } from "next/navigation";
import { StartApplication } from "@/components/student/start-application";
import { requireStudentPage } from "@/lib/student/access";

export default async function NewApplicationPage({ searchParams }: { searchParams: Promise<{ scheme?: string }> }) {
  const { messages } = await requireStudentPage();
  const { scheme } = await searchParams;
  if (!scheme) redirect("/student/schemes");
  return <StartApplication schemeCode={scheme} messages={messages} />;
}
