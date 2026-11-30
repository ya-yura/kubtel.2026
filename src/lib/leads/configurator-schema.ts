import editorialCopy from "@content/copy/lib/leads/configurator-schema.json";

import { z } from "astro/zod";
import { normalizePhone } from "@lib/leads/schema";

const phonePattern = /^\+[1-9]\d{7,14}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const optionalTrimmedString = (maxLength: number) =>
  z.preprocess((value) => value ?? "", z.string().trim().max(maxLength));

const optionalNameSchema = optionalTrimmedString(80)
  .refine((value) => value.length === 0 || value.length >= 2, editorialCopy.data_1)
  .transform((value) => value || editorialCopy.data_2);

const optionalEmailSchema = optionalTrimmedString(160).refine(
  (value) => value.length === 0 || emailPattern.test(value),
  editorialCopy.data_3
);

const consentSchema = z
  .union([z.literal(true), z.literal("true"), z.literal("on")])
  .transform(() => true);

const honeypotSchema = z.preprocess((value) => value ?? "", z.string().max(160));

const formStartedAtSchema = z.preprocess((value) => {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  return typeof value === "number" ? value : Number(value);
}, z.number().int().positive().nullable());

export const configuratorFormSchema = z.object({
  name: optionalNameSchema,
  phone: z
    .string(editorialCopy.data_4)
    .trim()
    .min(5, editorialCopy.data_5)
    .max(32, editorialCopy.data_6)
    .transform(normalizePhone)
    .refine((phone) => phonePattern.test(phone), editorialCopy.data_7),
  email: optionalEmailSchema.transform((value) => value || null),
  address: optionalTrimmedString(240),
  service: z.enum(["internet", "cctv"]),
  configuration: z.string().trim().min(2, editorialCopy.data_8).max(12000),
  consent: consentSchema,
  website: honeypotSchema.default(""),
  formStartedAt: formStartedAtSchema.default(null),
  sourcePath: z.string().trim().max(160).optional().default("/")
});

export type ConfiguratorFormInput = z.infer<typeof configuratorFormSchema>;

export function hasHoneypotValue(input: Pick<ConfiguratorFormInput, "website">): boolean {
  return input.website.trim().length > 0;
}

export function isSuspiciousSubmitSpeed(
  input: Pick<ConfiguratorFormInput, "formStartedAt">,
  now = Date.now()
): boolean {
  if (input.formStartedAt === null) {
    return false;
  }

  return now - input.formStartedAt < 1200;
}
