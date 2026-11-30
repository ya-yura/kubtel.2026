import editorialCopy from "@content/copy/config/site.json";

const defaultOrigin = "http://127.0.0.1:4321";

function normalizeOrigin(origin: string): string {
  return origin.replace(/\/+$/, "");
}

function normalizeBasePath(basePath: string): string {
  if (!basePath || basePath === "/") {
    return "/";
  }

  return `/${basePath.replace(/^\/+|\/+$/g, "")}/`;
}

function getOptionalPublicUrl(value: string | undefined): string | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

const basePath = normalizeBasePath(import.meta.env.BASE_URL ?? "/");
const unifiedResidentialPhone = editorialCopy.data_2;
const unifiedCompanyEmail = editorialCopy.data_3;

export const SITE = {
  name: "Kubtel",
  legalName: editorialCopy.data_4,
  language: "ru",
  locale: "ru_RU",
  origin: normalizeOrigin(import.meta.env.PUBLIC_SITE_URL ?? defaultOrigin),
  basePath,
  defaultTitle: editorialCopy.data_5,
  defaultDescription: editorialCopy.data_6,
  accountUrl: editorialCopy.data_7,
  paymentUrl: editorialCopy.data_8,
  paymentDocumentsUrl: editorialCopy.data_9,
  licensesUrl: editorialCopy.data_10,
  privacyUrl: editorialCopy.data_11,
  individualTermsUrl: editorialCopy.data_12,
  officialDocumentsUrl: editorialCopy.data_13,
  officialNewsUrl: editorialCopy.data_14,
  officialContactsUrl: editorialCopy.data_15,
  maxChatUrl: getOptionalPublicUrl(import.meta.env.PUBLIC_MAX_CHAT_URL) ?? editorialCopy.data_16,
  vkChatUrl: getOptionalPublicUrl(import.meta.env.PUBLIC_VK_CHAT_URL) ?? editorialCopy.data_17,
  vkGroupUrl: editorialCopy.data_18,
  maxGroupUrl: editorialCopy.data_19,
  supportPhone: unifiedResidentialPhone,
  supportDirectPhone: unifiedResidentialPhone,
  salesPhone: unifiedResidentialPhone,
  supportEmail: unifiedCompanyEmail,
  email: unifiedCompanyEmail,
  businessEmail: unifiedCompanyEmail,
  businessPhone: editorialCopy.data_20,
  budgetEmail: editorialCopy.data_21,
  budgetPhone: editorialCopy.data_22,
  officeAddress: editorialCopy.data_23,
  legalAddress: editorialCopy.data_24,
  inn: editorialCopy.data_25,
  kpp: editorialCopy.data_26,
  ogrn: editorialCopy.data_27,
  titleTemplate: "%s | Kubtel",
  themeColor: "#c43d87",
  shortDescription: editorialCopy.data_28,
  areaServed: editorialCopy.data_29,
  serviceLocations: [
    editorialCopy.data_30,
    editorialCopy.data_31,
    editorialCopy.data_32,
    editorialCopy.data_33,
    editorialCopy.data_34,
    editorialCopy.data_35,
    editorialCopy.data_36,
    editorialCopy.data_37,
    editorialCopy.data_38
  ],
  countryCode: "RU",
  currency: "RUB",
  dateModified: editorialCopy.data_39,
  audience: editorialCopy.data_40
} as const;

export const SOCIAL_LINKS = [
  {
    id: "vk",
    label: editorialCopy.data_41,
    shortLabel: "VK",
    href: SITE.vkGroupUrl,
    description: editorialCopy.data_42
  },
  {
    id: "max",
    label: "MAX",
    shortLabel: "MAX",
    href: SITE.maxGroupUrl,
    description: editorialCopy.data_43
  }
] as const;

export function getAbsoluteUrl(path = "/"): string {
  return new URL(getSitePath(path), `${SITE.origin}/`).href;
}

export function getSitePath(path = "/"): string {
  const normalizedPath = path.startsWith("/") ? path.slice(1) : path;

  if (SITE.basePath === "/") {
    return `/${normalizedPath}`;
  }

  return `${SITE.basePath}${normalizedPath}`;
}

export function getPhoneHref(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalizedDigits =
    digits.length === 11 && digits.startsWith("8") ? `7${digits.slice(1)}` : digits;

  return `tel:+${normalizedDigits}`;
}
