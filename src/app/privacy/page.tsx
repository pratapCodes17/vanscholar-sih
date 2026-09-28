import Link from "next/link";

export const metadata = { title: "Privacy and consent" };

export default function PrivacyPage() {
  return (
    <section className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
      <p className="text-sm font-bold tracking-[0.14em] text-emerald-700">PRIVACY AND CONSENT</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight text-emerald-950">Your information is used only to process your scholarship application.</h1>
      <div className="mt-8 space-y-6 rounded-2xl border border-stone-200 bg-white p-6 leading-7 text-stone-700 shadow-sm">
        <p>VanScholar stores profile details, application answers, and the documents needed for an authorised scholarship workflow. Students are asked to confirm consent before submitting an application.</p>
        <p>Only the student, authorised case staff, regional supervisors, and authorised Ministry policy administrators may access information needed for their role. Documents are private and are not published as public links.</p>
        <p>The local SIH demonstration uses synthetic accounts and demonstration documents. Its OCR and payment adapters are not government databases or live DBT/payment services. Do not upload real personal documents to a public demonstration deployment.</p>
        <p>For a production programme, the implementing department must publish its official privacy notice, retention schedule, grievance contact, and data-controller details before accepting real applications.</p>
      </div>
      <Link className="mt-8 inline-block font-semibold text-emerald-700 underline underline-offset-4" href="/">Return to VanScholar</Link>
    </section>
  );
}
