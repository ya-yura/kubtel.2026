export type DeviceProduct = {
  id: string;
  category: string;
  title: string;
  summary: string;
  image?: string;
  alt?: string;
  price?: number;
  specs: string[];
  detailHref?: string;
};

import content from "@content/devices/catalog.json";

export const residentialDeviceProducts = content.residentialDeviceProducts as DeviceProduct[];
export const businessDeviceProducts = content.businessDeviceProducts as DeviceProduct[];
