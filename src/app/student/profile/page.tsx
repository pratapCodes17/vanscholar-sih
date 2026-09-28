import { ProfileForm } from "@/components/student/profile-form";
import { requireStudentPage } from "@/lib/student/access";

export default async function StudentProfilePage() {
  const { profile, messages } = await requireStudentPage();
  return <section className="max-w-4xl px-4 py-8 sm:px-8"><h1 className="text-3xl font-black text-emerald-950">{messages.profile.title}</h1><p className="mt-3 max-w-3xl text-stone-600">{messages.profile.subtitle}</p><div className="mt-7"><ProfileForm messages={messages} profile={{ state: profile.state, district: profile.district, tribalCommunity: profile.tribalCommunity, stCertificateNumber: profile.stCertificateNumber, annualFamilyIncome: profile.annualFamilyIncome?.toString() ?? null, city: profile.city, addressLine1: profile.addressLine1, postalCode: profile.postalCode, preferredLanguage: profile.preferredLanguage, user: profile.user }} /></div></section>;
}
