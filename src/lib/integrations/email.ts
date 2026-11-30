import editorialCopy from "@content/copy/lib/integrations/email.json";

import nodemailer from "nodemailer";
import { getBusinessInquiryTitle } from "@lib/business/inquiry-topics";
import { getSalesLeadEmail } from "@lib/integrations/lead-recipients";
import type { CareerResumeAttachment } from "@lib/careers/resume";
import type { CareerApplicationSubmission } from "@lib/careers/submission";
import type { DeliveryResult } from "@lib/integrations/types";
import type { BusinessLeadSubmission } from "@lib/leads/business-submission";
import type { ConfiguratorLeadSubmission } from "@lib/leads/configurator-submission";
import type { LeadSubmission } from "@lib/leads/submission";

export async function sendLeadToEmail(
  lead: LeadSubmission | ConfiguratorLeadSubmission,
  env = process.env
): Promise<DeliveryResult> {
  if (isConfiguratorLead(lead)) {
    return sendEmail(
      {
        to: getSalesLeadEmail(env),
        replyTo: lead.customer.email ?? undefined,
        subject: `[${lead.id}${editorialCopy.data_13}${lead.service.title}`,
        text: [
          editorialCopy.data_1,
          `${editorialCopy.data_14}${lead.id}`,
          `${editorialCopy.data_15}${lead.customer.name}`,
          `${editorialCopy.data_16}${lead.customer.phone}`,
          lead.customer.email ? `Email: ${lead.customer.email}` : null,
          `${editorialCopy.data_17}${lead.address || editorialCopy.data_2}`,
          `${editorialCopy.data_18}${lead.service.title}`,
          ...lead.configuration.lines.map(
            (line) =>
              `${line.label}: ${line.priceNote ?? `${line.valueLabel} — ${line.monthlyPrice}${editorialCopy.data_19}${line.oneTimePrice}${editorialCopy.data_20}`}`
          ),
          `${editorialCopy.data_21}${lead.configuration.monthlyTotal}${editorialCopy.data_22}`,
          `${editorialCopy.data_23}${lead.configuration.oneTimeTotal}${editorialCopy.data_24}`,
          `${editorialCopy.data_25}${lead.sourcePath}`
        ]
          .filter((line): line is string => Boolean(line))
          .join("\n")
      },
      env
    );
  }

  return sendEmail(
    {
      to: getSalesLeadEmail(env),
      subject: `[${lead.id}${editorialCopy.data_26}${lead.tariff.title}`,
      text: [
        editorialCopy.data_3,
        `${editorialCopy.data_27}${lead.id}`,
        `${editorialCopy.data_28}${lead.customer.name}`,
        `${editorialCopy.data_29}${lead.customer.phone}`,
        `${editorialCopy.data_30}${lead.address}`,
        `${editorialCopy.data_31}${lead.tariff.title}`,
        `${editorialCopy.data_32}${lead.options.join(", ") || editorialCopy.data_4}`,
        `${editorialCopy.data_33}${lead.sourcePath}`
      ].join("\n")
    },
    env
  );
}

function isConfiguratorLead(
  lead: LeadSubmission | ConfiguratorLeadSubmission
): lead is ConfiguratorLeadSubmission {
  return "leadType" in lead && lead.leadType === "b2c-configurator";
}

export async function sendCareerApplicationToEmail(
  application: CareerApplicationSubmission,
  attachment: CareerResumeAttachment | null,
  env = process.env
): Promise<DeliveryResult> {
  return sendEmail(
    {
      to: env.HR_EMAIL?.trim() || getSalesLeadEmail(env),
      replyTo: application.applicant.email,
      subject: `[${application.id}${editorialCopy.data_34}${application.vacancy.title}`,
      text: [
        editorialCopy.data_5,
        `${editorialCopy.data_35}${application.id}`,
        `${editorialCopy.data_36}${application.vacancy.title}`,
        `${editorialCopy.data_37}${application.applicant.name}`,
        `${editorialCopy.data_38}${application.applicant.phone}`,
        `Email: ${application.applicant.email}`,
        application.resume.url ? `${editorialCopy.data_39}${application.resume.url}` : null,
        application.message ? `${editorialCopy.data_40}${application.message}` : null,
        `${editorialCopy.data_41}${application.sourcePath}`
      ]
        .filter((line): line is string => Boolean(line))
        .join("\n"),
      attachments: attachment
        ? [
            {
              filename: attachment.safeName,
              content: Buffer.from(attachment.bytes),
              contentType: attachment.mimeType
            }
          ]
        : undefined
    },
    env
  );
}

export async function sendBusinessLeadToEmail(
  lead: BusinessLeadSubmission,
  env = process.env
): Promise<DeliveryResult> {
  return sendEmail(
    {
      to: resolveBusinessLeadEmailRecipient(lead, env),
      replyTo: lead.contact.email ?? undefined,
      subject: buildBusinessLeadEmailSubject(lead),
      text: buildBusinessLeadEmailText(lead)
    },
    env
  );
}

export function resolveBusinessLeadEmailRecipient(
  lead: { routing: Pick<BusinessLeadSubmission["routing"], "pipeline" | "recipientEmail"> },
  env: NodeJS.ProcessEnv = process.env
): string {
  if (lead.routing.pipeline === "b2g") {
    return lead.routing.recipientEmail;
  }

  return env.SALES_EMAIL?.trim() || lead.routing.recipientEmail;
}

export function buildBusinessLeadEmailSubject(lead: BusinessLeadSubmission): string {
  const audience = lead.routing.pipeline === "b2g" ? editorialCopy.data_6 : editorialCopy.data_7;
  return `[${lead.id}] ${audience}: ${getBusinessInquiryTitle(lead.qualification.serviceInterest)}`;
}

export function buildBusinessLeadEmailText(lead: BusinessLeadSubmission): string {
  return [
    editorialCopy.data_8,
    `${editorialCopy.data_42}${lead.id}`,
    `${editorialCopy.data_43}${lead.routing.pipeline === "b2g" ? editorialCopy.data_9 : editorialCopy.data_10}`,
    `${editorialCopy.data_44}${lead.routing.recipientEmail}`,
    `${editorialCopy.data_45}${lead.contact.companyName}`,
    `${editorialCopy.data_46}${lead.contact.contactPerson}`,
    `${editorialCopy.data_47}${lead.contact.phone}`,
    lead.contact.email ? `Email: ${lead.contact.email}` : null,
    lead.contact.address ? `${editorialCopy.data_48}${lead.contact.address}` : null,
    `${editorialCopy.data_49}${getBusinessInquiryTitle(lead.qualification.serviceInterest)}`,
    `${editorialCopy.data_50}${lead.configuration.summary}`,
    `${editorialCopy.data_51}${lead.sourcePath}`
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

function parseSmtpPort(value: string | undefined): number {
  const port = Number(value ?? 465);
  return Number.isInteger(port) && port > 0 ? port : 465;
}

type EmailMessage = {
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  attachments?: Array<{
    filename: string;
    content: Buffer;
    contentType: string;
  }>;
};

async function sendEmail(message: EmailMessage, env: NodeJS.ProcessEnv): Promise<DeliveryResult> {
  const host = env.SMTP_HOST;
  const from = env.SMTP_FROM ?? env.SMTP_USER;

  if (!host || !from) {
    return {
      channel: "email",
      status: "skipped",
      message: editorialCopy.data_11
    };
  }

  const port = parseSmtpPort(env.SMTP_PORT);
  const secure = env.SMTP_SECURE ? env.SMTP_SECURE === "true" : port === 465;
  const auth = env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? "" } : undefined;

  try {
    const transport = nodemailer.createTransport({ host, port, secure, auth });
    await transport.sendMail({ from, ...message });

    return {
      channel: "email",
      status: "sent",
      message: `${editorialCopy.data_52}${message.to}`
    };
  } catch (error) {
    return {
      channel: "email",
      status: "failed",
      message: error instanceof Error ? error.message : editorialCopy.data_12
    };
  }
}
