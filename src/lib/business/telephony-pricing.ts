import pricing from "@content/business/telephony-pricing.json";

export type TelephonyConnectionType = "analog" | "digital";
export type TelephonyTariff = "unlimited" | "timed";

export const telephonyPricing = pricing;

export type TelephonyPricing = typeof telephonyPricing;

const rateFormatter = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

export function formatTelephonyRate(template: string, rate: number): string {
  return template.replaceAll("{rate}", rateFormatter.format(rate));
}
