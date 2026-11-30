import copy from "@content/copy/lib/integrations/telegram.json";

import { getBusinessInquiryTitle } from "@lib/business/inquiry-topics";
import type { CareerApplicationSubmission } from "@lib/careers/submission";
import type { DeliveryResult } from "@lib/integrations/types";
import type { BusinessLeadSubmission } from "@lib/leads/business-submission";
import type { ConfiguratorLeadSubmission } from "@lib/leads/configurator-submission";
import type { LeadSubmission } from "@lib/leads/submission";

const editorialCopy = Object.fromEntries(
  Object.entries(copy).map(([key, value]) => [key, escapeHtml(value)])
) as typeof copy;

export async function sendLeadToTelegram(
  lead:
    | LeadSubmission
    | ConfiguratorLeadSubmission
    | BusinessLeadSubmission
    | CareerApplicationSubmission,
  env = process.env
): Promise<DeliveryResult> {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = isCareerApplication(lead)
    ? env.TELEGRAM_HR_CHAT_ID || env.TELEGRAM_SALES_CHAT_ID
    : env.TELEGRAM_SALES_CHAT_ID;

  if (!token || !chatId) {
    return {
      channel: "telegram",
      status: "skipped",
      message: editorialCopy.data_1
    };
  }

  try {
    const response = await postTelegramMessage(token, {
      chat_id: chatId,
      text: formatTelegramLead(lead),
      parse_mode: "HTML",
      disable_web_page_preview: true
    });

    if (!response.ok) {
      return {
        channel: "telegram",
        status: "failed",
        statusCode: response.status,
        message: `${editorialCopy.data_11}${response.status}`
      };
    }

    return {
      channel: "telegram",
      status: "sent",
      statusCode: response.status,
      message: editorialCopy.data_2
    };
  } catch (error) {
    return {
      channel: "telegram",
      status: "failed",
      message: error instanceof Error ? error.message : editorialCopy.data_3
    };
  }
}

function formatTelegramLead(
  lead:
    | LeadSubmission
    | ConfiguratorLeadSubmission
    | BusinessLeadSubmission
    | CareerApplicationSubmission
): string {
  if (isCareerApplication(lead)) {
    return formatTelegramCareerApplication(lead);
  }

  if (isBusinessLead(lead)) {
    return formatTelegramBusinessLead(lead);
  }

  if (isConfiguratorLead(lead)) {
    return formatTelegramConfiguratorLead(lead);
  }

  const optionList = lead.options.length > 0 ? lead.options.join(", ") : editorialCopy.data_4;

  return [
    `<b>${editorialCopy.data_5}</b>`,
    `ID: <code>${escapeHtml(lead.id)}</code>`,
    `${editorialCopy.data_12}${escapeHtml(lead.customer.name)}`,
    `${editorialCopy.data_13}${escapeHtml(lead.customer.phone)}`,
    `${editorialCopy.data_14}${lead.address ? escapeHtml(lead.address) : editorialCopy.data_6}`,
    `${editorialCopy.data_15}${escapeHtml(lead.tariff.title)}`,
    `${editorialCopy.data_16}${escapeHtml(optionList)}`,
    `${editorialCopy.data_17}${lead.pricing.total}${editorialCopy.data_18}`,
    `${editorialCopy.data_19}${escapeHtml(lead.coverage.message)}`
  ].join("\n");
}

function isBusinessLead(
  lead:
    | LeadSubmission
    | ConfiguratorLeadSubmission
    | BusinessLeadSubmission
    | CareerApplicationSubmission
): lead is BusinessLeadSubmission {
  return "leadType" in lead && lead.leadType === "b2b";
}

function isCareerApplication(
  lead:
    | LeadSubmission
    | ConfiguratorLeadSubmission
    | BusinessLeadSubmission
    | CareerApplicationSubmission
): lead is CareerApplicationSubmission {
  return "applicationType" in lead && lead.applicationType === "career";
}

function isConfiguratorLead(
  lead:
    | LeadSubmission
    | ConfiguratorLeadSubmission
    | BusinessLeadSubmission
    | CareerApplicationSubmission
): lead is ConfiguratorLeadSubmission {
  return "leadType" in lead && lead.leadType === "b2c-configurator";
}

function formatTelegramConfiguratorLead(lead: ConfiguratorLeadSubmission): string {
  return [
    `<b>${editorialCopy.data_7}</b>`,
    `ID: <code>${escapeHtml(lead.id)}</code>`,
    `${editorialCopy.data_20}${escapeHtml(lead.customer.name)}`,
    `${editorialCopy.data_21}${escapeHtml(lead.customer.phone)}`,
    lead.customer.email ? `Email: ${escapeHtml(lead.customer.email)}` : null,
    `${editorialCopy.data_22}${lead.address ? escapeHtml(lead.address) : editorialCopy.data_8}`,
    `${editorialCopy.data_23}${escapeHtml(lead.service.title)}`,
    `${editorialCopy.data_24}${escapeHtml(
      lead.configuration.lines
        .map((line) => `${line.label}: ${line.priceNote ?? line.valueLabel}`)
        .join("; ")
    )}`,
    `${editorialCopy.data_25}${lead.configuration.monthlyTotal}${editorialCopy.data_26}${lead.configuration.oneTimeTotal}${editorialCopy.data_27}`
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

function formatTelegramBusinessLead(lead: BusinessLeadSubmission): string {
  return [
    `<b>${editorialCopy.data_9}</b>`,
    `ID: <code>${escapeHtml(lead.id)}</code>`,
    `${editorialCopy.data_28}${escapeHtml(lead.contact.companyName)}`,
    lead.contact.inn ? `${editorialCopy.data_29}${escapeHtml(lead.contact.inn)}` : null,
    `${editorialCopy.data_30}${escapeHtml(lead.contact.contactPerson)}`,
    `${editorialCopy.data_31}${escapeHtml(lead.contact.phone)}`,
    lead.contact.email ? `Email: ${escapeHtml(lead.contact.email)}` : null,
    lead.contact.address ? `${editorialCopy.data_32}${escapeHtml(lead.contact.address)}` : null,
    `${editorialCopy.data_33}${escapeHtml(getBusinessInquiryTitle(lead.qualification.serviceInterest))}`,
    lead.qualification.businessSegment
      ? `${editorialCopy.data_34}${escapeHtml(lead.qualification.businessSegment)}`
      : null,
    `${editorialCopy.data_35}${escapeHtml(lead.qualification.urgency)}`,
    `${editorialCopy.data_36}${escapeHtml(lead.qualification.qualification)} / ${lead.qualification.leadScore}`,
    `${editorialCopy.data_37}${escapeHtml(lead.routing.priority)}`,
    `Pipeline: ${escapeHtml(lead.routing.pipeline)}`,
    `${editorialCopy.data_38}${escapeHtml(lead.routing.recipientEmail)}`,
    `${editorialCopy.data_39}${escapeHtml(lead.configuration.summary)}`,
    `${editorialCopy.data_40}${escapeHtml(lead.configuration.unknownItems.join(", "))}`
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

function formatTelegramCareerApplication(lead: CareerApplicationSubmission): string {
  return [
    `<b>${editorialCopy.data_10}</b>`,
    `ID: <code>${escapeHtml(lead.id)}</code>`,
    `${editorialCopy.data_41}${escapeHtml(lead.vacancy.title)}`,
    `${editorialCopy.data_42}${escapeHtml(lead.vacancy.department)}`,
    `${editorialCopy.data_43}${escapeHtml(lead.applicant.name)}`,
    `${editorialCopy.data_44}${escapeHtml(lead.applicant.phone)}`,
    `Email: ${escapeHtml(lead.applicant.email)}`,
    lead.resume.url ? `${editorialCopy.data_45}${escapeHtml(lead.resume.url)}` : null,
    lead.resume.fileName ? `${editorialCopy.data_46}${escapeHtml(lead.resume.fileName)}` : null,
    lead.message ? `${editorialCopy.data_47}${escapeHtml(lead.message)}` : null,
    `${editorialCopy.data_48}${escapeHtml(lead.sourcePath)}`
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

async function postTelegramMessage(
  token: string,
  body: Record<string, unknown>
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    return await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
