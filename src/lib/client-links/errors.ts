import { CLIENT_COPY } from "@/lib/sites/copy";

export function clientLinkErrorMessage(code: string): string {
  switch (code) {
    case "publish_required":
      return CLIENT_COPY.publishRequired;
    case "name_required":
      return CLIENT_COPY.nameRequired;
    case "services_required":
      return CLIENT_COPY.servicesRequired;
    case "link_cap":
      return CLIENT_COPY.linkCap;
    case "rate_limited":
      return CLIENT_COPY.rateLimited;
    default:
      return CLIENT_COPY.saveFailed;
  }
}
