import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SITES_COPY } from "@/lib/sites/copy";
import type { DeletedSiteItem } from "@/lib/home/data";
import { LocalDate } from "./local-date";
import { RestoreSiteButton } from "./restore-site-button";

export function DeletedSitesTable({ sites }: { sites: DeletedSiteItem[] }) {
  return (
    <>
      <Table className="hidden w-full table-fixed min-[900px]:table">
        <colgroup>
          <col className="w-[520px]" />
          <col className="w-[164px]" />
          <col className="w-[164px]" />
          <col className="w-[120px]" />
        </colgroup>
        <TableHeader>
          <TableRow header>
            <TableHead>Site</TableHead>
            <TableHead>{SITES_COPY.deletedColumns.deleted}</TableHead>
            <TableHead>{SITES_COPY.deletedColumns.deletesOn}</TableHead>
            <TableHead>
              <span className="sr-only">{SITES_COPY.restore}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sites.map((site) => (
            <TableRow key={site.id} className="h-16">
              <TableCell>
                <div className="truncate text-sm leading-5 font-medium text-ink">
                  {site.name}
                </div>
                <div className="mt-0.5 truncate text-xs leading-4 text-ink-3">
                  {site.address}
                </div>
              </TableCell>
              <TableCell className="text-sm leading-5 text-ink-2">
                <LocalDate iso={site.deletedAt} format="day-month" />
              </TableCell>
              <TableCell className="text-sm leading-5 text-ink-2">
                <LocalDate iso={site.purgeAfter} format="day-month" />
              </TableCell>
              <TableCell className="text-right">
                <RestoreSiteButton siteId={site.id} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <ul className="min-[900px]:hidden">
        {sites.map((site) => (
          <li
            key={site.id}
            className="flex min-h-14 items-center gap-3 border-b border-line py-3"
          >
            <div className="min-w-0 flex-1">
              <div className="text-base leading-6 font-medium text-ink">
                {site.name}
              </div>
              <p className="mt-0.5 text-[13px] leading-[18px] text-ink-3">
                {SITES_COPY.deletedColumns.deleted}{" "}
                <LocalDate iso={site.deletedAt} format="day-month" />
                <span aria-hidden> · </span>
                {SITES_COPY.deletedColumns.deletesOn}{" "}
                <LocalDate iso={site.purgeAfter} format="day-month" />
              </p>
            </div>
            <RestoreSiteButton siteId={site.id} layout="mobile" />
          </li>
        ))}
      </ul>
    </>
  );
}
