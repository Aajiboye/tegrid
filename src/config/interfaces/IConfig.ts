interface ApiConfigProps {
  apiUrl: string;
  httpTimeout: number;
  defaultCountry: string;
}

interface PaymentConfigProps {
  upfrontReleasePercentage: number;
  upfrontWorkmanshipReleasePercentage: number;
  paystackSecret: string;
  paystackPublicKey: string;
  callbackUrl: string;
}

export interface EduveloxConfigProps {
  baseUrl: string;
  apiKey: string;
  webhookSecret: string;
}

export interface ConfigProps {
  port: number;
  api: ApiConfigProps;
  payment: PaymentConfigProps;
  eduvelox: EduveloxConfigProps;
  serviceRadiusKm: number;
  appEnv: string;
  frontEndLink: string;
}
