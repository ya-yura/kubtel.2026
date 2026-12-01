type StrapiConfigContext = {
  env: {
    (key: string, defaultValue?: string): string;
    int(key: string, defaultValue?: number): number;
    bool(key: string, defaultValue?: boolean): boolean;
    array(key: string, defaultValue?: string[]): string[];
  };
};

export default ({ env }: StrapiConfigContext) => ({
  host: env("HOST", "127.0.0.1"),
  port: env.int("PORT", 1337),
  url: env("STRAPI_PUBLIC_URL"),
  proxy: { koa: env.bool("STRAPI_TRUST_PROXY", false), maxIpsCount: 1 },
  app: {
    keys: env.array("APP_KEYS")
  }
});
