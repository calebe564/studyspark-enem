import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * NORTA buttons — editorial, gold-accented, max radius 8px.
 *
 * - Primary: solid gold, dark ink text, uppercase tracked, lifts on hover.
 * - Outline: transparent + #2a2824 border, gold border + gold text on hover.
 * - Secondary / ghost: muted text → foreground on hover.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[6px] text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--gold)] text-[var(--background)] font-semibold uppercase tracking-[0.18em] hover:bg-[var(--gold-light)] hover:-translate-y-0.5",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90 uppercase tracking-[0.18em] font-semibold",
        outline:
          "border border-[var(--border)] bg-transparent text-foreground hover:border-[var(--gold)] hover:text-[var(--gold)]",
        secondary:
          "bg-[var(--background-card)] text-foreground border border-[var(--border)] hover:border-[var(--gold)]/40",
        ghost:
          "bg-transparent text-muted-foreground hover:text-foreground",
        link:
          "text-[var(--gold)] underline-offset-4 hover:underline px-0",
      },
      size: {
        default: "h-10 px-6 py-2",
        sm: "h-8 px-4 text-xs",
        lg: "h-12 px-9 text-sm",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
