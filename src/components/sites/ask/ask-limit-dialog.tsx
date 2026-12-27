"use client";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ASK_COPY } from "@/lib/ask/copy";
import { cn } from "@/lib/utils";

type AskLimitDialogProps = {
  open: boolean;
  onClose: () => void;
  onContinueTesting?: () => void;
  showTestingContinue?: boolean;
};

const actionButtonClass =
  "min-h-11 min-w-[5.5rem] px-4 text-[15px] leading-[22px]";

export function AskLimitDialog({
  open,
  onClose,
  onContinueTesting,
  showTestingContinue = false,
}: AskLimitDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={ASK_COPY.limitDialogTitle}
      panelClassName="max-w-[440px]"
      actions={
        <>
          <Button
            variant="secondary"
            size="desktop"
            type="button"
            className={actionButtonClass}
            onClick={onClose}
          >
            {ASK_COPY.close}
          </Button>
          {showTestingContinue && onContinueTesting ? (
            <Button
              variant="secondary"
              size="desktop"
              type="button"
              className={cn(actionButtonClass, "font-medium")}
              onClick={() => {
                onContinueTesting();
                onClose();
              }}
            >
              {ASK_COPY.limitDialogContinueTesting}
            </Button>
          ) : null}
        </>
      }
    >
      <p className="mt-2 text-[15px] leading-[22px] font-normal text-ink-2">
        {ASK_COPY.limitDialogBody}
      </p>
      {showTestingContinue ? (
        <p className="mt-3 text-[13px] leading-4 text-ink-3">
          {ASK_COPY.limitDialogTestingCaption}
        </p>
      ) : null}
    </Dialog>
  );
}