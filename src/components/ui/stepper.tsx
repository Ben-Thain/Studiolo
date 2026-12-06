import { Icon } from "./icons";
import { cn } from "@/lib/utils";

export type StepState = "done" | "current" | "upcoming";

export type Step = {
  label: string;
  state: StepState;
};

export function Stepper({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex items-center gap-3 max-[399px]:gap-1.5">
      {steps.map((step, index) => (
        <li
          key={step.label}
          aria-current={step.state === "current" ? "step" : undefined}
          className="flex items-center gap-3 max-[399px]:gap-1.5"
        >
          {index > 0 ? (
            <span className="h-px w-6 bg-line max-[399px]:hidden" />
          ) : null}
          <span className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex size-5 items-center justify-center rounded-full text-xs font-medium",
                step.state === "current" && "bg-ink text-bg",
                step.state === "done" && "border border-ink bg-bg text-ink",
                step.state === "upcoming" && "border border-line text-ink-3",
              )}
            >
              {step.state === "done" ? (
                <Icon name="check" size={12} />
              ) : (
                index + 1
              )}
            </span>
            <span
              className={cn(
                "whitespace-nowrap text-sm",
                step.state === "upcoming"
                  ? "font-normal text-ink-3"
                  : "font-medium text-ink",
              )}
            >
              {step.label}
              {step.state === "done" ? (
                <span className="sr-only"> (completed)</span>
              ) : null}
              {step.state === "current" ? (
                <span className="sr-only"> (current)</span>
              ) : null}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
