/** Minimal inline beacon — keep small for live-site JS budget. */
export function viewBeaconScript(siteId: string, pageId: string): string {
  const body = JSON.stringify({ siteId, pageId });
  return `(function(){var p=${body};function b(){if(document.prerendering||document.visibilityState!=="visible")return;if(!navigator.sendBeacon)return;navigator.sendBeacon("/api/views",new Blob([JSON.stringify(p)],{type:"application/json"}));}if(document.readyState==="complete")b();else addEventListener("load",b,{once:true});})();`;
}