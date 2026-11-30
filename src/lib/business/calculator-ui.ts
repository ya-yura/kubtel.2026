import editorialCopy from "@content/copy/lib/business/calculator-ui.json";
import pricing from "@content/business/calculator-pricing.json";

import type { BusinessPricingCatalog } from "@lib/business/calculators";
import { formatTelephonyRate, telephonyPricing } from "@lib/business/telephony-pricing";

export type TelephonyVariant = "basic" | "multichannel" | "pro" | "virtual-pbx";

export type CalculatorType = "telephony" | "cctv" | "vps" | "colocation";

export type CalculatorField =
  | {
      kind: "number";
      name: string;
      label: string;
      min: number;
      max: number;
      step: number;
      value: number;
      individualAbove?: number;
      suffix?: string;
      help?: string;
    }
  | {
      kind: "checkbox";
      name: string;
      label: string;
      checked: boolean;
      help?: string;
    }
  | {
      kind: "select";
      name: string;
      label: string;
      value: string;
      options: Array<{ value: string; label: string }>;
      help?: string;
    };

export type CalculatorLine =
  | {
      kind: "fixed";
      key: string;
      label: string;
    }
  | {
      kind: "repeated";
      key: string;
      quantityField: string;
      quantityStep?: number;
      label: string;
    }
  | {
      kind: "optional";
      key: string;
      enabledField: string;
      label: string;
    }
  | {
      kind: "select";
      keyPrefix: string;
      selectField: string;
      labelPrefix: string;
      valueLabels?: Record<string, string>;
    }
  | {
      kind: "repeatedSelect";
      keyPrefix: string;
      selectField: string;
      quantityField: string;
      labelPrefix: string;
      valueLabels?: Record<string, string>;
    }
  | {
      kind: "telephony";
      label: string;
    };

export type CalculatorGlossaryItem = {
  term: string;
  description: string;
};

export type BusinessCalculatorConfig = {
  type: CalculatorType;
  id?: string;
  serviceSlug: string;
  title: string;
  lead: string;
  submitLabel: string;
  fields: CalculatorField[];
  lines: CalculatorLine[];
  telephonyVariant?: TelephonyVariant;
  showKnownTotalsWithQuoteItems?: boolean;
  sourceNote?: string | string[];
  sourceUrl?: string;
  sourceLabel?: string;
  glossary?: CalculatorGlossaryItem[];
};

export const businessCalculatorPricing: BusinessPricingCatalog = Object.fromEntries(
  pricing.items.map(({ id, ...value }) => [id, value as BusinessPricingCatalog[string]])
);

export const businessCalculatorConfigs: Record<CalculatorType, BusinessCalculatorConfig> = {
  telephony: {
    type: "telephony",
    serviceSlug: "telephony",
    title: editorialCopy.data_25,
    lead: editorialCopy.data_26,
    submitLabel: editorialCopy.data_27,
    sourceNote: [
      editorialCopy.data_28,
      editorialCopy.data_29,
      editorialCopy.data_30,
      editorialCopy.data_31
    ],
    sourceUrl: "https://kubtel.ru/legal/smallbusiness/tel/",
    sourceLabel: editorialCopy.data_32,
    fields: [
      {
        kind: "select",
        name: "location",
        label: editorialCopy.data_33,
        value: "krasnodar",
        options: [
          { value: "krasnodar", label: editorialCopy.data_34 },
          { value: "takhtamukay", label: editorialCopy.data_35 },
          { value: "manual", label: editorialCopy.data_36 }
        ],
        help: editorialCopy.data_37
      },
      {
        kind: "number",
        name: "ports",
        label: editorialCopy.data_38,
        min: 1,
        max: 200,
        step: 1,
        value: 8,
        help: editorialCopy.data_39
      },
      {
        kind: "number",
        name: "phoneNumbers",
        label: editorialCopy.data_40,
        min: 0,
        max: 100,
        step: 1,
        value: 2,
        help: editorialCopy.data_41
      },
      {
        kind: "number",
        name: "externalLines",
        label: editorialCopy.data_42,
        min: 0,
        max: 100,
        step: 1,
        value: 2,
        help: editorialCopy.data_43
      },
      {
        kind: "checkbox",
        name: "virtualPbx",
        label: editorialCopy.data_44,
        checked: true,
        help: editorialCopy.data_45
      },
      {
        kind: "checkbox",
        name: "autoAttendant",
        label: editorialCopy.data_46,
        checked: false,
        help: editorialCopy.data_47
      },
      {
        kind: "checkbox",
        name: "monthlyDetailEmail",
        label: editorialCopy.data_48,
        checked: true,
        help: editorialCopy.data_49
      }
    ],
    lines: [
      {
        kind: "repeated",
        key: "telephony.port",
        quantityField: "ports",
        label: editorialCopy.data_50
      },
      {
        kind: "repeated",
        key: "telephony.phone_number",
        quantityField: "phoneNumbers",
        label: editorialCopy.data_51
      },
      {
        kind: "repeated",
        key: "telephony.external_line",
        quantityField: "externalLines",
        label: editorialCopy.data_52
      },
      {
        kind: "optional",
        key: "telephony.virtual_pbx",
        enabledField: "virtualPbx",
        label: editorialCopy.data_53
      },
      {
        kind: "optional",
        key: "telephony.auto_attendant",
        enabledField: "autoAttendant",
        label: editorialCopy.data_54
      },
      {
        kind: "optional",
        key: "telephony.monthly_detail_email",
        enabledField: "monthlyDetailEmail",
        label: editorialCopy.data_55
      }
    ],
    glossary: [
      {
        term: editorialCopy.data_56,
        description: editorialCopy.data_57
      },
      {
        term: editorialCopy.data_58,
        description: editorialCopy.data_59
      },
      {
        term: editorialCopy.data_60,
        description: editorialCopy.data_61
      }
    ]
  },
  cctv: {
    type: "cctv",
    serviceSlug: "cctv",
    title: editorialCopy.data_62,
    lead: editorialCopy.data_63,
    submitLabel: editorialCopy.data_64,
    showKnownTotalsWithQuoteItems: true,
    fields: [
      {
        kind: "number",
        name: "camerasCount",
        label: editorialCopy.data_65,
        min: 1,
        max: 128,
        step: 1,
        value: 8,
        individualAbove: 30,
        help: editorialCopy.data_66
      },
      {
        kind: "select",
        name: "archiveDays",
        label: editorialCopy.data_67,
        value: "7",
        options: [
          { value: "7", label: editorialCopy.data_68 },
          { value: "14", label: editorialCopy.data_69 },
          { value: "30", label: editorialCopy.data_70 }
        ],
        help: editorialCopy.data_71
      },
      {
        kind: "number",
        name: "hardwareCount",
        label: editorialCopy.data_72,
        min: 0,
        max: 128,
        step: 1,
        value: 0,
        help: editorialCopy.data_73
      },
      {
        kind: "checkbox",
        name: "installNeed",
        label: editorialCopy.data_74,
        checked: false,
        help: editorialCopy.data_75
      }
    ],
    lines: [
      {
        kind: "repeatedSelect",
        keyPrefix: "cctv.archive.",
        selectField: "archiveDays",
        quantityField: "camerasCount",
        labelPrefix: editorialCopy.data_76,
        valueLabels: {
          "7": editorialCopy.data_77,
          "14": editorialCopy.data_78,
          "30": editorialCopy.data_79
        }
      },
      {
        kind: "repeated",
        key: "cctv.camera",
        quantityField: "hardwareCount",
        label: editorialCopy.data_80
      },
      {
        kind: "optional",
        key: "cctv.install",
        enabledField: "installNeed",
        label: editorialCopy.data_81
      }
    ]
  },
  vps: {
    type: "vps",
    serviceSlug: "vps",
    title: editorialCopy.data_82,
    lead: editorialCopy.data_83,
    submitLabel: editorialCopy.data_84,
    fields: [
      {
        kind: "number",
        name: "vCpu",
        label: "vCPU",
        min: 1,
        max: 64,
        step: 1,
        value: 4,
        help: editorialCopy.data_85
      },
      {
        kind: "number",
        name: "ramGb",
        label: "RAM",
        min: 1,
        max: 256,
        step: 1,
        value: 8,
        suffix: editorialCopy.data_86,
        help: editorialCopy.data_87
      },
      {
        kind: "number",
        name: "ssdGb",
        label: "SSD",
        min: 0,
        max: 4000,
        step: 10,
        value: 160,
        suffix: editorialCopy.data_88
      },
      {
        kind: "number",
        name: "ipCount",
        label: "IPv4",
        min: 0,
        max: 64,
        step: 1,
        value: 1
      },
      {
        kind: "checkbox",
        name: "backup",
        label: editorialCopy.data_89,
        checked: true
      }
    ],
    lines: [
      { kind: "repeated", key: "vps.cpu", quantityField: "vCpu", label: "vCPU" },
      { kind: "repeated", key: "vps.ram_gb", quantityField: "ramGb", label: "RAM" },
      { kind: "repeated", key: "vps.ssd_gb", quantityField: "ssdGb", label: "SSD" },
      { kind: "repeated", key: "vps.ip", quantityField: "ipCount", label: "IPv4" },
      { kind: "optional", key: "vps.backup", enabledField: "backup", label: "Backup" }
    ]
  },
  colocation: {
    type: "colocation",
    serviceSlug: "colocation",
    title: editorialCopy.data_90,
    lead: editorialCopy.data_91,
    submitLabel: editorialCopy.data_92,
    fields: [
      {
        kind: "number",
        name: "rackUnits",
        label: editorialCopy.data_93,
        min: 1,
        max: 48,
        step: 1,
        value: 2,
        suffix: "U"
      },
      {
        kind: "number",
        name: "powerWatts",
        label: editorialCopy.data_94,
        min: 100,
        max: 10000,
        step: 100,
        value: 400,
        suffix: editorialCopy.data_95,
        help: editorialCopy.data_96
      },
      {
        kind: "number",
        name: "ipv4Count",
        label: "IPv4",
        min: 0,
        max: 128,
        step: 1,
        value: 1
      },
      {
        kind: "select",
        name: "internetPlan",
        label: editorialCopy.data_97,
        value: "1g-50tb",
        options: [
          { value: "100m", label: editorialCopy.data_98 },
          { value: "1g-50tb", label: editorialCopy.data_99 },
          { value: "1g-unlimited", label: editorialCopy.data_100 }
        ],
        help: editorialCopy.data_101
      },
      {
        kind: "checkbox",
        name: "ipmi",
        label: editorialCopy.data_102,
        checked: true
      }
    ],
    lines: [
      {
        kind: "repeated",
        key: "colocation.unit",
        quantityField: "rackUnits",
        label: editorialCopy.data_103
      },
      {
        kind: "repeated",
        key: "colocation.power_100w",
        quantityField: "powerWatts",
        quantityStep: 100,
        label: editorialCopy.data_104
      },
      {
        kind: "repeated",
        key: "colocation.ipv4",
        quantityField: "ipv4Count",
        label: "IPv4"
      },
      {
        kind: "select",
        keyPrefix: "colocation.internet.",
        selectField: "internetPlan",
        labelPrefix: editorialCopy.data_105,
        valueLabels: {
          "100m": editorialCopy.data_106,
          "1g-50tb": editorialCopy.data_107,
          "1g-unlimited": editorialCopy.data_108
        }
      },
      {
        kind: "optional",
        key: "colocation.ipmi",
        enabledField: "ipmi",
        label: editorialCopy.data_109
      },
      {
        kind: "fixed",
        key: "colocation.initial_placement",
        label: editorialCopy.data_110
      }
    ],
    glossary: [
      { term: editorialCopy.data_111, description: editorialCopy.data_112 },
      {
        term: "IPMI/ILO/iDRAC",
        description: editorialCopy.data_113
      }
    ]
  }
};

const telephonySourceNote = [
  editorialCopy.data_114,
  editorialCopy.data_115,
  editorialCopy.data_116,
  editorialCopy.data_117
];

const telephonyGlossary: CalculatorGlossaryItem[] = [
  {
    term: editorialCopy.data_118,
    description: editorialCopy.data_119
  },
  {
    term: editorialCopy.data_120,
    description: editorialCopy.data_121
  },
  {
    term: editorialCopy.data_122,
    description: editorialCopy.data_123
  }
];

const virtualPbxGlossary: CalculatorGlossaryItem[] = [
  {
    term: editorialCopy.data_124,
    description: editorialCopy.data_125
  },
  ...telephonyGlossary.slice(1)
];

export const telephonyCalculatorConfigs: Record<TelephonyVariant, BusinessCalculatorConfig> = {
  basic: {
    id: "telephony-basic",
    type: "telephony",
    telephonyVariant: "basic",
    serviceSlug: "telephony",
    title: editorialCopy.data_126,
    lead: editorialCopy.data_127,
    submitLabel: editorialCopy.data_128,
    sourceNote: telephonySourceNote,
    fields: [
      {
        kind: "select",
        name: "connectionType",
        label: editorialCopy.data_129,
        value: "digital",
        options: [
          { value: "analog", label: editorialCopy.data_130 },
          { value: "digital", label: editorialCopy.data_131 }
        ]
      },
      {
        kind: "select",
        name: "tariff",
        label: editorialCopy.data_132,
        value: "unlimited",
        options: [
          { value: "unlimited", label: editorialCopy.data_133 },
          { value: "timed", label: editorialCopy.data_134 }
        ],
        help: formatTelephonyRate(
          editorialCopy.timedTariffHelp,
          telephonyPricing.ordinary.trafficPerMinute
        )
      }
    ],
    lines: [{ kind: "telephony", label: editorialCopy.data_136 }],
    glossary: telephonyGlossary
  },
  multichannel: {
    id: "telephony-multichannel",
    type: "telephony",
    telephonyVariant: "multichannel",
    serviceSlug: "telephony-multichannel",
    title: editorialCopy.data_137,
    lead: editorialCopy.data_138,
    submitLabel: editorialCopy.data_139,
    sourceNote: telephonySourceNote,
    fields: [
      {
        kind: "select",
        name: "connectionType",
        label: editorialCopy.data_140,
        value: "digital",
        options: [
          { value: "analog", label: editorialCopy.data_141 },
          { value: "digital", label: editorialCopy.data_142 }
        ]
      },
      {
        kind: "select",
        name: "tariff",
        label: editorialCopy.data_143,
        value: "unlimited",
        options: [
          { value: "unlimited", label: editorialCopy.data_144 },
          { value: "timed", label: editorialCopy.data_145 }
        ],
        help: formatTelephonyRate(
          editorialCopy.timedTariffHelp,
          telephonyPricing.multichannel.trafficPerMinute
        )
      },
      {
        kind: "number",
        name: "ports",
        label: editorialCopy.data_147,
        min: 2,
        max: 30,
        step: 1,
        value: 4
      }
    ],
    lines: [{ kind: "telephony", label: editorialCopy.data_148 }],
    glossary: telephonyGlossary
  },
  pro: {
    id: "telephony-pro",
    type: "telephony",
    telephonyVariant: "pro",
    serviceSlug: "telephony-pro",
    title: editorialCopy.data_149,
    lead: editorialCopy.data_150,
    submitLabel: editorialCopy.data_151,
    sourceNote: telephonySourceNote,
    fields: [
      {
        kind: "select",
        name: "tariff",
        label: editorialCopy.data_152,
        value: "unlimited",
        options: [
          { value: "unlimited", label: editorialCopy.data_153 },
          { value: "timed", label: editorialCopy.data_154 }
        ],
        help: formatTelephonyRate(
          editorialCopy.timedTariffHelp,
          telephonyPricing.pro.trafficPerMinute
        )
      },
      {
        kind: "number",
        name: "phoneNumbers",
        label: editorialCopy.data_156,
        min: 1,
        max: 30,
        step: 1,
        value: 1
      },
      {
        kind: "number",
        name: "externalLines",
        label: editorialCopy.data_157,
        min: 1,
        max: 30,
        step: 1,
        value: 1
      }
    ],
    lines: [{ kind: "telephony", label: editorialCopy.data_158 }],
    glossary: telephonyGlossary
  },
  "virtual-pbx": {
    id: "telephony-virtual-pbx",
    type: "telephony",
    telephonyVariant: "virtual-pbx",
    serviceSlug: "telephony-virtual-pbx",
    title: editorialCopy.data_159,
    lead: editorialCopy.data_160,
    submitLabel: editorialCopy.data_161,
    sourceNote: telephonySourceNote,
    fields: [
      {
        kind: "select",
        name: "connectionType",
        label: editorialCopy.data_162,
        value: "digital",
        options: [
          { value: "analog", label: editorialCopy.data_163 },
          { value: "digital", label: editorialCopy.data_164 }
        ]
      },
      {
        kind: "select",
        name: "tariff",
        label: editorialCopy.data_165,
        value: "unlimited",
        options: [
          { value: "unlimited", label: editorialCopy.data_166 },
          { value: "timed", label: editorialCopy.data_167 }
        ],
        help: formatTelephonyRate(
          editorialCopy.timedTariffHelp,
          telephonyPricing.virtualPbx.trafficPerMinute
        )
      },
      {
        kind: "number",
        name: "ports",
        label: editorialCopy.data_169,
        min: 2,
        max: 30,
        step: 1,
        value: 4
      },
      {
        kind: "number",
        name: "phoneNumbers",
        label: editorialCopy.data_170,
        min: 1,
        max: 30,
        step: 1,
        value: 1
      },
      {
        kind: "number",
        name: "externalLines",
        label: editorialCopy.data_171,
        min: 1,
        max: 30,
        step: 1,
        value: 1
      }
    ],
    lines: [{ kind: "telephony", label: editorialCopy.data_172 }],
    glossary: virtualPbxGlossary
  }
};

const serviceToCalculator: Partial<Record<string, CalculatorType>> = {
  telephony: "telephony",
  cctv: "cctv",
  vps: "vps",
  colocation: "colocation"
};

export function getBusinessCalculatorConfig(
  serviceSlug: string
): BusinessCalculatorConfig | undefined {
  if (serviceSlug === "telephony") {
    return telephonyCalculatorConfigs.basic;
  }

  const type = serviceToCalculator[serviceSlug];

  return type ? businessCalculatorConfigs[type] : undefined;
}
