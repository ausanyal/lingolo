"use client";

import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

/**
 * Accessible native <dialog> that renders as:
 * - A centered Liquid-Glass modal on desktop/tablet
 * - A thumb-first slide-up Bottom Sheet with drag handle & safe-area insets on mobile
 * Uses Modern Web Guidance: closedby="any", showModal(), @starting-style top-layer animation,
 * and Safari backdrop light-dismiss fallback.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener("close", handleClose);

    // Safari fallback for browsers without <dialog closedby="any">
    const handleBackdropClick = (event: MouseEvent) => {
      if ("closedBy" in HTMLDialogElement.prototype) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        dialog.close();
      }
    };
    dialog.addEventListener("click", handleBackdropClick);

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("click", handleBackdropClick);
    };
  }, [onClose]);

  const dialogProps = {
    closedby: "any",
  } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={`lingolo-dialog ${maxWidthClass || ""}`}
      {...dialogProps}
    >
      <div className="flex max-h-[90dvh] flex-col">
        {/* Mobile bottom-sheet drag indicator pill */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        <div
          className="flex items-start justify-between gap-4 border-b px-5 py-3.5 sm:px-6 sm:py-4"
          style={{ borderColor: "var(--border-soft)" }}
        >
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display truncate text-lg font-bold tracking-tight sm:text-xl"
            >
              {title}
            </h2>
            {subtitle && (
              <p
                className="mt-0.5 text-xs sm:text-sm"
                style={{ color: "var(--text-subtle)" }}
              >
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close dialog"
            className="shrink-0 rounded-full p-2 transition hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </dialog>
  );
}
