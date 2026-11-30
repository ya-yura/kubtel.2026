import editorialCopy from "@content/copy/lib/leads/business-schema.json";

import { z } from "astro/zod";
import { hasHoneypotValue, isSuspiciousSubmitSpeed, normalizePhone } from "@lib/leads/schema";

const phonePattern = /^\+[1-9]\d{7,14}$/;

const consentSchema = z
  .union([z.literal(true), z.literal("true"), z.literal("on")])
  .transform(() => true);

const honeypotSchema = z.preprocess((value) => value ?? "", z.string().max(160));

const formStartedAtSchema = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value === "number") {
    return value;
  }

  return Number(value);
}, z.number().int().positive().nullable());

const nullableText = (maxLength: number) =>
  z
    .preprocess((value) => value ?? "", z.string().trim().max(maxLength))
    .transform((value) => (value ? value : null));

const optionalText = (maxLength: number) =>
  z
    .preprocess((value) => value ?? "", z.string().trim().max(maxLength))
    .transform((value) => (value ? value : ""));

const requiredText = (maxLength: number, message: string) =>
  z.preprocess((value) => value ?? "", z.string().trim().min(1, message).max(maxLength, message));

const nullableNumber = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  return Number(value);
}, z.number().nonnegative().nullable());

const businessLeadBaseSchema = z.object({
  companyName: z
    .preprocess((value) => value ?? "", z.string().trim().max(160, editorialCopy.data_1))
    .transform((value) => (value ? value : editorialCopy.data_2)),
  contactPerson: z
    .preprocess((value) => value ?? "", z.string().trim().max(120, editorialCopy.data_3))
    .transform((value) => (value ? value : editorialCopy.data_4)),
  phone: z
    .string(editorialCopy.phoneRequired)
    .trim()
    .min(5, editorialCopy.phoneRequired)
    .max(32, editorialCopy.data_7)
    .transform(normalizePhone)
    .refine((phone) => phonePattern.test(phone), editorialCopy.data_8),
  mobilePhone: nullableText(32),
  preferredContact: optionalText(80),
  email: nullableText(120),
  inn: nullableText(12),
  segment: optionalText(80),
  officeProfile: optionalText(40),
  service: requiredText(80, editorialCopy.data_9),
  city: optionalText(200),
  address: nullableText(240),
  urgency: z.enum(["planning", "30_days", "7_days", "asap"]).default("planning"),
  employeesOrSites: nullableNumber.default(null),
  configurationSummary: nullableText(1200),
  monthlyEstimate: nullableNumber.default(null),
  oneTimeEstimate: nullableNumber.default(null),
  message: optionalText(800),
  consent: consentSchema,
  website: honeypotSchema.default(""),
  formStartedAt: formStartedAtSchema.default(null),
  sourcePath: z.string().trim().max(160).optional().default("/business/request/")
});

const generalInquiryTopics = new Set(["documents-payment", "callback", "other"]);

export const businessLeadFormSchema = businessLeadBaseSchema.superRefine((input, context) => {
  if (!generalInquiryTopics.has(input.service) && !input.address) {
    context.addIssue({
      code: "custom",
      message: editorialCopy.data_10,
      path: ["address"]
    });
  }
});

export type BusinessLeadFormInput = z.infer<typeof businessLeadFormSchema>;

export { hasHoneypotValue, isSuspiciousSubmitSpeed };
