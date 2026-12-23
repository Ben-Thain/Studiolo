import { Icon } from "@/components/ui/icons";

export function ClientLinkTitleIcon({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <Icon name="check-circle" size={16} className="shrink-0 text-ink-2" />
      {children}
    </span>
  );
}
