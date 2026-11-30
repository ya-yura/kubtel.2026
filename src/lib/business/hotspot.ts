export type HotspotPlan = {
  title: string;
  monthlyPrice: number;
  features: string[];
};

import content from "@content/business/hotspot.json";

export const hotspotPlans = content.hotspotPlans as HotspotPlan[];
