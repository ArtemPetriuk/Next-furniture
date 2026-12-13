"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  className?: string;
}

/**
 * Відкриває вікно AI-асистента. CopilotPopup не дає керувати собою ззовні,
 * тож натискаємо його власну кнопку (клас "open" у неї, коли чат відкритий).
 */
export const OpenAssistantButton: React.FC<Props> = ({ className }) => {
  const openChat = () => {
    const button =
      document.querySelector<HTMLButtonElement>(".copilotKitButton");
    if (!button) return;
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
