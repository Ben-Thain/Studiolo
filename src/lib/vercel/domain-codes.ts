export type VercelDomainErrorCode =
  | "in_use"
  | "rate_limited"
  | "forbidden"
  | "vercel_unavailable"
  | "not_configured";

export type VercelDomainResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: VercelDomainErrorCode };

export type VercelVerificationRecord = {
  type: string;
  domain: string;
  value: string;
  reason?: string;
};

export type VercelProjectDomain = {
  name: string;
  verified: boolean;
  verification?: VercelVerificationRecord[];
};

export type VercelDomainConfig = {
  misconfigured: boolean;
  recommendedIPv4?: string[][] | string[];
  recommendedCNAME?: Array<{ rank?: number; value: string }> | string[];
};