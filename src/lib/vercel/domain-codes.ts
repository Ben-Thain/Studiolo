export type VercelDomainErrorCode =
  | "in_use"
  | "rate_limited"
  | "forbidden"
  | "vercel_unavailable"
  | "not_configured"
  | "invalid"
  | "missing";

export type VercelDomainResult<T> =
  { ok: true; data: T } | { ok: false; code: VercelDomainErrorCode };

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

export type VercelRankedIPv4 = { rank: number; value: string[] };
export type VercelRankedCNAME = { rank: number; value: string };

export type VercelDomainConfig = {
  misconfigured: boolean;
  recommendedIPv4?: VercelRankedIPv4[];
  recommendedCNAME?: VercelRankedCNAME[];
};
