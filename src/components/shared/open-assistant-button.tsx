"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  preloadAssistant,
  useAssistantStore,
} from "./copilot/assistant-store";

interface Props {
  className?: string;
}

/**
 * Відкриває вікно AI-асистента. Саме відкриття робить чат (CopilotChat),
 * коли він завантажений і підключений: повідомлення, написане раніше, загубилося б.
 */
export const OpenAssistantButton: React.FC<Props> = ({ className }) => {
  const requestOpen = useAssistantStore((s) => s.requestOpen);

  return (
    <button
      type="button"
      onClick={requestOpen}
      onPointerEnter={preloadAssistant}
      onFocus={preloadAssistant}
      className={cn(
        "inline-flex h-12 items-center gap-2 rounded-2xl border border-gray-900/10 bg-white/80 px-5 font-bold text-gray-900 backdrop-blur transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        className,
      )}
    >
      <Sparkles size={18} className="text-primary" />
      Zapytaj doradcę AI
    </button>
  );
};
