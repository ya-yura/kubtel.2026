import optionCatalog from "@content/tariff-options.json";
import type { PriceBreakdown, Tariff, TariffOption } from "@models/domain";

export function calculateMonthlyPrice(
  tariff: Tariff,
  selectedOptions: TariffOption[] = []
): PriceBreakdown {
  const base = tariff.promoPrice ?? tariff.priceMonth;
  const options = selectedOptions
    .filter((option) => tariff.availableOptions.includes(option))
    .map((option) => ({
      id: option,
      label: optionCatalog[option].label,
      amount: getOptionPrice(tariff, option)
    }));

  const total = options.reduce((sum, option) => sum + option.amount, base);

  return {
    base,
    options,
    total
  };
}

function getOptionPrice(tariff: Tariff, option: TariffOption): number {
  if (option === "routerRent" && tariff.routerRentPrice !== null) {
    return tariff.routerRentPrice;
  }

  if (option === "staticIp" && tariff.staticIpPrice !== null) {
    return tariff.staticIpPrice;
  }

  return optionCatalog[option].monthly;
}
