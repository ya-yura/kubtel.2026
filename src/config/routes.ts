import content from "@content/pages/navigation.json";

export type NavItem = {
  href: string;
  label: string;
  external?: boolean;
};

export type SitemapRoute = {
  path: string;
  label: string;
  title: string;
  description: string;
  changeFrequency: "daily" | "weekly" | "monthly";
  priority: number;
  lastModified: string;
};

export type RouteMetadata = SitemapRoute;

export const mainNavItems: NavItem[] = content.mainNavItems;
export const footerNavItems: NavItem[] = content.footerNavItems;
export const sitemapRoutes = content.sitemapRoutes as SitemapRoute[];

export function getRouteMetadata(path: string): RouteMetadata | undefined {
  return sitemapRoutes.find((route) => route.path === path);
}
