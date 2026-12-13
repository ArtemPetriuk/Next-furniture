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
 * Відкриває вікно AI-асистента. Якщо код чату ще не завантажено, просимо
 * ChatLauncher змонтувати його вже відкритим. Інакше натискаємо власну
 * кнопку CopilotPopup (клас "open" у неї, коли чат відкритий): ззовні
 * він керувати собою не дає.
 */
export const OpenAssistantButton: React.FC<Props> = ({ className }) => {
  const mount = useAssistantStore((s) => s.mount);

  const openChat = () => {
    const button =
      document.querySelector<HTMLButtonElement>(".copilotKitButton");
    if (!button) {
      mount(true);
      return;
    }
    if (!button.classList.contains("open")) button.click();
    // Курсор одразу в поле вводу, щоб можна було писати
    setTimeout(() => {
      document
        .querySelector<HTMLTextAreaElement>(".copilotKitInput textarea")
        ?.focus();
    }, 150);
  };

  return (
    <button
      type="button"
      onClick={openChat}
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
