"use client";

import React from "react";
import { cn } from "@/lib/utils";

/** Та сама іконка, що й на кнопці CopilotKit, щоб заміна була непомітною */
const ChatIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="currentColor"
    width="24"
    height="24"
    aria-hidden="true"
  >
    <g transform="translate(24, 0) scale(-1, 1)">
      <path
        fillRule="evenodd"
        d="M5.337 21.718a6.707 6.707 0 01-.533-.074.75.75 0 01-.44-1.223 3.73 3.73 0 00.814-1.686c.023-.115-.022-.317-.254-.543C3.274 16.587 2.25 14.41 2.25 12c0-5.03 4.428-9 9.75-9s9.75 3.97 9.75 9c0 5.03-4.428 9-9.75 9-.833 0-1.643-.097-2.417-.279a6.721 6.721 0 01-4.246.997z"
        clipRule="evenodd"
      />
    </g>
  </svg>
);

interface Props {
  /** Чат вантажиться або підключається: спінер замість іконки */
  loading?: boolean;
  onClick?: () => void;
  onIntent?: () => void;
}

/**
 * Кругла кнопка в куті: копія .copilotKitButton на Tailwind. Стоїть на місці
 * чату, поки його код не завантажився і поки він не підключився до сервера.
 */
export const LauncherButton: React.FC<Props> = ({
  loading = false,
  onClick,
  onIntent,
}) => (
  <div className="fixed bottom-4 right-4 z-30">
    <button
      type="button"
      aria-label={
        loading ? "Ładowanie czatu z doradcą AI" : "Otwórz czat z doradcą AI"
      }
      aria-busy={loading || undefined}
      onClick={onClick}
      onPointerEnter={onIntent}
      onFocus={onIntent}
      onTouchStart={onIntent}
      className={cn(
        "flex h-14 w-14 items-center justify-center rounded-full border border-primary bg-primary text-white shadow-[0_10px_25px_-5px_rgba(124,58,237,0.5)] transition-all duration-200 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        loading && "cursor-progress",
      )}
    >
      {loading ? (
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      ) : (
        <ChatIcon />
      )}
    </button>
  </div>
);
