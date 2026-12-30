"use client";

import { BLOUB_COLORS, BLOUB_COPY, BLOUB_SHAPES } from "@/lib/agent/copy";
import { useAgent } from "./agent-provider";
import { BloubAvatar } from "./bloub-avatar";

export function AccountBloubSettings() {
  const { prefs, setPrefs, bloubState, bloubExpression } = useAgent();
  return (
    <section className="mt-10 border-t border-[#EBEBEF] pt-8">
      <h2 className="text-[15px] font-medium text-ink">{BLOUB_COPY.name}</h2>
      <p className="mt-1 text-[13px] leading-5 text-ink-3">
        Colour and shape for your assistant.
      </p>
      <div className="mt-4 flex items-center gap-4">
        <BloubAvatar
          size={48}
          color={prefs.color}
          shape={prefs.shape}
          state={bloubState}
          expression={bloubExpression}
        />
        <div className="flex flex-wrap gap-2">
          {BLOUB_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Colour ${color}`}
              onClick={() => setPrefs({ ...prefs, color })}
              className="size-6 rounded-full"
              style={{ background: color }}
            />
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {BLOUB_SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            onClick={() => setPrefs({ ...prefs, shape })}
            className="rounded-full bg-[#F2F2F5] px-2.5 py-1 text-[12px] text-ink-2"
          >
            {shape}
          </button>
        ))}
      </div>
    </section>
  );
}
