import type { DocumentReviewFlag } from "@prisma/client";

export function studentDeficiencyMessage(flag: Pick<DocumentReviewFlag, "code" | "field" | "message">, locale: "en" | "hi") {
  const english = {
    MISSING_DOCUMENT: { title: "A required document is missing", message: "Please upload the required document listed in your application checklist. An authorised officer will review it after you respond." },
    DOCUMENT_EXPIRED: { title: "Please provide a current document", message: "The document on file appears to be expired. Please upload a current version so an authorised officer can review it." },
    FIELD_MISMATCH: { title: "Please check a document detail", message: "A detail in one document does not match the application details. Please review the information and upload a corrected document if needed. An authorised officer will make the decision." },
    DUPLICATE_DOCUMENT_SIGNAL: { title: "Please check an uploaded document", message: "Two uploaded files appear similar. Please check that the correct document is attached. An authorised officer will review the case." },
  } as const;
  const hindi = {
    MISSING_DOCUMENT: { title: "एक आवश्यक दस्तावेज़ बाकी है", message: "कृपया आवेदन सूची में दिया गया आवश्यक दस्तावेज़ अपलोड करें। आपके उत्तर के बाद अधिकृत अधिकारी इसकी समीक्षा करेंगे।" },
    DOCUMENT_EXPIRED: { title: "कृपया वर्तमान दस्तावेज़ दें", message: "फाइल में मौजूद दस्तावेज़ की समय-सीमा समाप्त दिखाई देती है। कृपया वर्तमान संस्करण अपलोड करें ताकि अधिकृत अधिकारी समीक्षा कर सकें।" },
    FIELD_MISMATCH: { title: "कृपया दस्तावेज़ का विवरण जाँचें", message: "एक दस्तावेज़ का विवरण आवेदन की जानकारी से मेल नहीं खाता। जानकारी जाँचें और जरूरत हो तो सही दस्तावेज़ अपलोड करें। अंतिम निर्णय अधिकृत अधिकारी करेंगे।" },
    DUPLICATE_DOCUMENT_SIGNAL: { title: "कृपया अपलोड किया दस्तावेज़ जाँचें", message: "दो अपलोड की गई फाइलें एक जैसी दिखाई देती हैं। कृपया सही दस्तावेज़ संलग्न होने की जाँच करें। अधिकृत अधिकारी मामले की समीक्षा करेंगे।" },
  } as const;
  return (locale === "hi" ? hindi : english)[flag.code as keyof typeof english] ?? { title: "Document review needed", message: flag.message };
}
