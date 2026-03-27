import { cn } from "@/shared/utils/cn";
import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
}

export function Button({ variant = "primary", className, children, ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
        {
          primary: "bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800",
          secondary: "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50",
          ghost: "text-gray-600 hover:bg-gray-100",
        }[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
