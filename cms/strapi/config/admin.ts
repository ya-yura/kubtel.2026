type StrapiConfigContext = {
  env: {
    (key: string, defaultValue?: string): string;
  };
};

export default ({ env }: StrapiConfigContext) => ({
  auth: {
    secret: env("ADMIN_JWT_SECRET")
  },
  apiToken: {
    salt: env("API_TOKEN_SALT")
  },
  secrets: {
    encryptionKey: env("ENCRYPTION_KEY")
  },
  transfer: {
    token: {
      salt: env("TRANSFER_TOKEN_SALT")
    }
  }
});
