import editorialCopy from "@content/copy/lib/business/inquiry-topics.json";

import topics from "@content/business/inquiry-topics.json";
import { getBusinessService } from "@lib/business/content";

export const businessInquiryTopics = topics.items;

export function getBusinessInquiryTitle(slug: string): string {
  return (
    businessInquiryTopics.find((topic) => topic.slug === slug)?.title ??
    getBusinessService(slug)?.title ??
    editorialCopy.data_1
  );
}
