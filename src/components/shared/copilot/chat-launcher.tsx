"use client";

import React from "react";
import dynamic from "next/dynamic";
import { preloadAssistant, useAssistantStore } from "./assistant-store";
import { LauncherButton } from "./launcher-button";

const CopilotChat = dynamic(
  () => import("../CopilotChat").then((m) => m.CopilotChat),
  { ssr: false, loading: () => <LauncherButton loading /> },
);

/**
 * Місце чату в layout. До першого звернення — легка кнопка,
 * потім справжній CopilotKit, який лишається змонтованим (розмова не губиться).
 */
export const ChatLauncher: React.FC = () => {
  const mounted = useAssistantStore((s) => s.mounted);
  const requestOpen = useAssistantStore((s) => s.requestOpen);

  if (mounted) return <CopilotChat />;

  return <LauncherButton onIntent={preloadAssistant} onClick={requestOpen} />;
};
