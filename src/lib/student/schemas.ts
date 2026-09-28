import { z } from "zod";

const optionalText = (maximum: number) => z.string().trim().max(maximum).optional().or(z.literal(""));

export const studentProfileSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name.").max(100),
  lastName: z.string().trim().min(1, "Enter your last name.").max(100),
  phone: optionalText(20),
  state: z.string().trim().min(1, "Select or enter your state.").max(100),
  district: optionalText(100),
  tribalCommunity: optionalText(120),
  stCertificateNumber: optionalText(120),
  annualFamilyIncome: z.coerce.number().min(0, "Income cannot be negative.").max(100000000, "Enter a valid annual income.").optional().nullable(),
  city: optionalText(100),
  addressLine1: optionalText(300),
  postalCode: optionalText(12),
  preferredLanguage: z.enum(["en", "hi"]).optional(),
});

export const applicationDraftSchema = z.object({
  programme: z.string().trim().max(200).optional().or(z.literal("")),
  studyLevel: z.string().trim().max(100).optional().or(z.literal("")),
  purpose: z.string().trim().max(1000).optional().or(z.literal("")),
  institutionName: z.string().trim().max(200).optional().or(z.literal("")),
  consent: z.boolean().optional(),
});

export const createApplicationSchema = z.object({ schemeCode: z.string().trim().min(2).max(80) });

export const preliminaryEligibilitySchema = z.object({
  hasStCertificate: z.boolean(),
  annualFamilyIncome: z.coerce.number().min(0).max(100000000),
  hasAdmissionOrOffer: z.boolean(),
});

export const deficiencyResponseSchema = z.object({
  responseText: z.string().trim().min(10, "Explain how you addressed the request in at least 10 characters.").max(2000),
});

export const grievanceSchema = z.object({
  applicationId: z.string().uuid("Choose one of your applications."),
  subject: z.string().trim().min(5, "Write a subject with at least 5 characters.").max(180),
  description: z.string().trim().min(20, "Describe the issue in at least 20 characters.").max(4000),
  priority: z.coerce.number().int().min(1).max(5).default(3),
});

export const notificationReadSchema = z.object({ read: z.boolean() });
