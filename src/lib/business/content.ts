export type ProofStatus = "confirmed" | "needs_verification" | "draft";

export type BusinessProof = {
  label: string;
  value: string;
  status: ProofStatus;
};

export type BusinessService = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  businessBenefit: string;
  proofPoints: BusinessProof[];
  ctaLabel: string;
  priority: "P0" | "P1";
  audience: string[];
  options: string[];
  calculatorFields: string[];
  relatedServices: string[];
  seoTitle: string;
  seoDescription: string;
};

export type BusinessSegment = {
  slug: string;
  title: string;
  summary: string;
  pain: string;
  trigger: string;
  ctaLabel: string;
  fields: string[];
  serviceSlugs: string[];
  seoTitle: string;
  seoDescription: string;
};

import content from "@content/business/catalog.json";

export const businessServices = content.businessServices as BusinessService[];
export const businessSegments = content.businessSegments as BusinessSegment[];
export const businessProofStrip = content.businessProofStrip as BusinessProof[];

/**
 * Public segment names are deliberately short and consistent with the audience router.
 * Legacy slugs stay supported so existing links and indexed pages keep working.
 */
export const businessSegmentRouteSlugs = {
  smb: "b2b",
  operators: "b2o",
  b2g: "b2g"
} as const;

export type BusinessSegmentRouteSlug =
  (typeof businessSegmentRouteSlugs)[keyof typeof businessSegmentRouteSlugs];

export function getBusinessSegmentRouteSlug(slug: string): BusinessSegmentRouteSlug {
  if (slug === "smb" || slug === "b2b") {
    return "b2b";
  }

  if (slug === "operators" || slug === "b2o") {
    return "b2o";
  }

  return "b2g";
}

export function getBusinessSegmentPath(slug: string): string {
  return `/business/${getBusinessSegmentRouteSlug(slug)}/`;
}

export function getBusinessService(slug: string): BusinessService | undefined {
  return businessServices.find((service) => service.slug === slug);
}

export function getBusinessSegment(slug: string): BusinessSegment | undefined {
  const canonicalSlug = slug === "b2b" ? "smb" : slug === "b2o" ? "operators" : slug;

  return businessSegments.find((segment) => segment.slug === canonicalSlug);
}

export function getRelatedBusinessServices(slugs: string[]): BusinessService[] {
  return slugs
    .map((slug) => getBusinessService(slug))
    .filter((service): service is BusinessService => Boolean(service));
}
