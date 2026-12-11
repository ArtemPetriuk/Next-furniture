import { cn } from "@/lib/utils";
import React from "react";

interface Props {
  className?: string;
}

export const Container: React.FC<React.PropsWithChildren<Props>> = ({
  className,
  children,
}) => {
  return (
    // Бічні відступи потрібні на телефоні; max-w більший на їхню суму,
    // тож на десктопі ширина вмісту лишається 1280px
    <div className={cn("mx-auto w-full max-w-[1328px] px-4 sm:px-6", className)}>
      {children}
    </div>
  );
};
