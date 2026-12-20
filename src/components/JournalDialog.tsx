"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

interface JournalDialogProps {
  label: string;
  onCancel: () => void;
  busy?: boolean;
  children: ReactNode;
}

export function JournalDialog({
  label,
  onCancel,
  busy,
  children,
}: JournalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className="journal-dialog"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      {children}
    </dialog>
  );
}
