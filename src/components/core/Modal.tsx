import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  children?: ReactNode;
  className?: string;
}

const sizes: Record<NonNullable<ModalProps["size"]>, string> = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
};

/**
 * Modal unificado sobre o Dialog do shadcn.
 * Padroniza tipografia (h3), footer alinhado à direita e larguras.
 */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  footer,
  size = "md",
  children,
  className,
}: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(sizes[size], className)}>
        {(title || description) && (
          <DialogHeader>
            {title && (
              <DialogTitle className="text-h3 text-foreground">
                {title}
              </DialogTitle>
            )}
            {description && (
              <DialogDescription className="text-body-sm text-muted-foreground">
                {description}
              </DialogDescription>
            )}
          </DialogHeader>
        )}
        <div className="text-body text-foreground">{children}</div>
        {footer && (
          <DialogFooter className="gap-2 sm:gap-2">{footer}</DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
