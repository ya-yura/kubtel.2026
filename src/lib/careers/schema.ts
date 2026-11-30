import editorialCopy from "@content/copy/lib/careers/schema.json";

import { z } from "astro/zod";
import { hasHoneypotValue, isSuspiciousSubmitSpeed, normalizePhone } from "@lib/leads/schema";

const phonePattern = /^\+[1-9]\d{7,14}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

const optionalText = (maxLength: number) =>
  z
    .preprocess((value) => value ?? "", z.string().trim().max(maxLength))
    .transform((value) => (value ? value : ""));

export const careerApplicationFormSchema = z.object({
  name: z
    .string(editorialCopy.data_1)
    .trim()
    .min(2, editorialCopy.data_2)
    .max(100, editorialCopy.data_3),
  phone: z
    .string(editorialCopy.data_4)
    .trim()
    .min(5, editorialCopy.data_5)
    .max(32, editorialCopy.data_6)
    .transform(normalizePhone)
    .refine((phone) => phonePattern.test(phone), editorialCopy.data_7),
  email: z
    .string(editorialCopy.data_8)
    .trim()
    .max(120, editorialCopy.data_9)
    .refine((value) => emailPattern.test(value), editorialCopy.data_10)
    .transform((value) => value.toLowerCase()),
  vacancySlug: z.string(editorialCopy.data_11).trim().min(1, editorialCopy.data_12).max(120),
  resumeUrl: optionalText(300).refine(
    (value) => value.length === 0 || /^https?:\/\/\S+$/i.test(value),
    editorialCopy.data_13
  ),
  resumeFile: optionalText(180),
  message: optionalText(1200),
  consent: consentSchema,
  website: honeypotSchema.default(""),
  formStartedAt: formStartedAtSchema.default(null),
  sourcePath: z.string().trim().max(160).optional().default("/careers/")
});

export type CareerApplicationFormInput = z.infer<typeof careerApplicationFormSchema>;

export { hasHoneypotValue, isSuspiciousSubmitSpeed };
