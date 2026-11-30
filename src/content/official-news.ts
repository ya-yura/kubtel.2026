export type OfficialNewsItem = {
  title: string;
  summary: string;
  category: "Компания" | "Бизнес" | "Тарифы";
  publishedLabel: string;
  href: string;
  effectiveDate?: string;
  affectedTariffs?: string;
  basis?: string;
};

import content from "@content/news/catalog.json";

export const officialNews = content.officialNews as OfficialNewsItem[];
