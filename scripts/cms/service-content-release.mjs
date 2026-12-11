const copyChanges = {
  "copy/components/sections/BusinessCalculator.json": { add: ["data_109"] },
  "copy/components/sections/ChannelList.json": { add: ["label_17", "button_18", "button_19"] },
  "copy/components/sections/TelevisionContent.json": {
    replace: {
      p_3: [
        "отдельной услугой без интернета его не продаём.",
        "отдельной услугой не предоставляется."
      ]
    }
  },
  "copy/config/site.json": { remove: ["data_32", "data_33", "data_36", "data_37"] },
  "copy/lib/integrations/telegram.json": { remove: ["data_46"] },
  "copy/pages/careers.json": {
    add: ["message_55"],
    remove: ["span_37"],
    replace: {
      description_10: ["с возможностью приложить ссылку или файл резюме", "со ссылкой на резюме"]
    }
  }
};

const rentalFields = [
  ["tv-device", "tv-device-rent", "tv-device-rent-count"],
  ["internet-router", "router-rent", "router-rent-count"]
];

export function adaptServiceContent(records, sources) {
  const defaults = new Map(sources.map(({ sourceKey, data }) => [sourceKey, data]));

  return records.flatMap((record) => {
    const { sourceKey, data } = record;
    if (sourceKey === "copy/lib/careers/resume.json" && !defaults.has(sourceKey)) return [];
    if (!data || typeof data !== "object" || Array.isArray(data)) return [record];

    const source = defaults.get(sourceKey);
    const changes = Object.hasOwn(copyChanges, sourceKey) ? copyChanges[sourceKey] : null;
    if (changes && source) {
      const next = { ...data };
      for (const key of changes.remove ?? []) if (!Object.hasOwn(source, key)) delete next[key];
      for (const key of changes.add ?? []) if (!Object.hasOwn(next, key)) next[key] = source[key];
      for (const [key, [before, after]] of Object.entries(changes.replace ?? {})) {
        if (typeof next[key] === "string") next[key] = next[key].replace(before, after);
      }
      return [{ sourceKey, data: next }];
    }

    if (
      sourceKey === "business/telephony-pricing.json" &&
      source?.ordinary?.lineMonthly &&
      data.ordinary
    ) {
      return [
        {
          sourceKey,
          data: {
            ...data,
            ordinary: { lineMonthly: source.ordinary.lineMonthly, ...data.ordinary }
          }
        }
      ];
    }

    if (
      sourceKey === "tariff-options.json" &&
      data.routerRent?.monthly === 150 &&
      source?.routerRent
    ) {
      return [
        {
          sourceKey,
          data: { ...data, routerRent: { ...data.routerRent, monthly: source.routerRent.monthly } }
        }
      ];
    }

    if (
      sourceKey.startsWith("tariffs/") &&
      source?.routerRentPrice === null &&
      data.routerRentPrice === 150
    ) {
      return [{ sourceKey, data: { ...data, routerRentPrice: null } }];
    }

    if (sourceKey === "configurator/individual.json" && source && Array.isArray(data.services)) {
      return [{ sourceKey, data: adaptRentalOptions(data, source) }];
    }

    return [record];
  });
}

function adaptRentalOptions(data, source) {
  const next = structuredClone(data);
  const fields = next.services.find(({ id }) => id === "internet")?.fields;
  const defaults = source.services.find(({ id }) => id === "internet")?.fields;
  if (!Array.isArray(fields) || !defaults) return next;

  for (const [fieldId, choiceId, counterId] of rentalFields) {
    const counter = fields.find(({ id }) => id === counterId);
    const choice = fields
      .find(({ id }) => id === fieldId)
      ?.choices?.find(({ id }) => id === choiceId);
    const defaultChoice = defaults
      .find(({ id }) => id === fieldId)
      ?.choices?.find(({ id }) => id === choiceId);
    if (counter?.monthlyPrice !== 150 || choice?.monthlyPrice !== 0 || !defaultChoice) continue;

    counter.monthlyPrice = 0;
    choice.monthlyPrice = defaultChoice.monthlyPrice;
    if (/^Стоимость указана за (одну приставку|один роутер) в месяц$/.test(choice.description)) {
      choice.description = defaultChoice.description;
    }
  }
  return next;
}
