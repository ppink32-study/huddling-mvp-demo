"use client";

import { useEffect, useRef } from "react";

/** 뒤 화면을 어둡게 하고 그 위에 띄우는 창. 바깥을 누르거나 Esc를 누르면 닫힙니다. */
export default function Dialog({
  label,
  onClose,
  className,
  children,
}: {
  label: string;
  onClose: () => void;
  className: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`backdrop:bg-black/40 ${className}`}
    >
      {children}
    </dialog>
  );
}
