import { cn } from "@/lib/utils";

interface Props {
  value: number;
  className?: string;
}

export const CartItemDetailsPrice: React.FC<Props> = ({ value, className }) => {
  return <span className={cn("font-bold", className)}>{value} zł</span>;
};
