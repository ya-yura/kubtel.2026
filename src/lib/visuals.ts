import editorialCopy from "@content/copy/lib/visuals.json";

export type PromoVisual = {
  src: string;
  alt: string;
  label: string;
  caption: string;
};

export const promoVisuals = {
  home: {
    src: editorialCopy.data_1,
    alt: editorialCopy.data_2,
    label: editorialCopy.data_3,
    caption: editorialCopy.data_4
  },
  business: {
    src: editorialCopy.data_5,
    alt: editorialCopy.data_6,
    label: editorialCopy.data_7,
    caption: editorialCopy.data_8
  },
  connection: {
    src: editorialCopy.data_9,
    alt: editorialCopy.data_10,
    label: editorialCopy.data_11,
    caption: editorialCopy.data_12
  },
  support: {
    src: editorialCopy.data_13,
    alt: editorialCopy.data_14,
    label: editorialCopy.data_15,
    caption: editorialCopy.data_16
  },
  entertainment: {
    src: editorialCopy.data_17,
    alt: editorialCopy.data_18,
    label: editorialCopy.data_19,
    caption: editorialCopy.data_20
  },
  datacenter: {
    src: editorialCopy.data_21,
    alt: editorialCopy.data_22,
    label: editorialCopy.data_23,
    caption: editorialCopy.data_24
  },
  documents: {
    src: editorialCopy.data_25,
    alt: editorialCopy.data_26,
    label: editorialCopy.data_27,
    caption: editorialCopy.data_28
  },
  news: {
    src: editorialCopy.data_29,
    alt: editorialCopy.data_30,
    label: editorialCopy.data_31,
    caption: editorialCopy.data_32
  },
  cafeWifi: {
    src: editorialCopy.data_33,
    alt: editorialCopy.data_34,
    label: editorialCopy.data_35,
    caption: editorialCopy.data_36
  },
  localTeam: {
    src: editorialCopy.data_37,
    alt: editorialCopy.data_38,
    label: editorialCopy.data_39,
    caption: editorialCopy.data_40
  }
} satisfies Record<string, PromoVisual>;

const residentialServiceVisualKeys: Record<string, keyof typeof promoVisuals> = {
  internet: "home",
  tv: "entertainment",
  "static-ip": "datacenter"
};

const businessVisualKeys: Record<string, keyof typeof promoVisuals> = {
  internet: "business",
  "static-ip": "datacenter",
  telephony: "support",
  cctv: "business",
  "wifi-auth": "cafeWifi",
  hotspot: "cafeWifi",
  vps: "datacenter",
  vdi: "business",
  virtualization: "datacenter",
  colocation: "datacenter",
  "datacenter-access": "datacenter",
  smb: "cafeWifi",
  operators: "datacenter",
  b2g: "business",
  government: "business"
};

export function getResidentialServiceVisual(slug: string): PromoVisual {
  return promoVisuals[residentialServiceVisualKeys[slug] ?? "home"];
}

export function getBusinessVisual(slug: string): PromoVisual {
  return promoVisuals[businessVisualKeys[slug] ?? "business"];
}
