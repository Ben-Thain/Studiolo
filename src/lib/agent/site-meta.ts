export type AgentSiteMeta = {
  siteName?: string;
  unread?: boolean;
};

const listeners = new Set<() => void>();
let meta: AgentSiteMeta = {};

export function subscribeAgentSiteMeta(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAgentSiteMetaSnapshot(): AgentSiteMeta {
  return meta;
}

const SERVER_META: AgentSiteMeta = {};

export function getAgentSiteMetaServerSnapshot(): AgentSiteMeta {
  return SERVER_META;
}

export function setAgentSiteMeta(next: AgentSiteMeta) {
  meta = next;
  for (const listener of listeners) listener();
}
