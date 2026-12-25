import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { translator } from "../shared/i18n";
import type { Locale } from "../shared/types";

interface DialogProps {
  locale: Locale;
  title: string;
  onClose: () => void;
}
export function Dialog({
  locale,
  title,
  onClose,
  children,
  drawer = false,
}: DialogProps & { children: ReactNode; drawer?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={drawer ? "drawer" : ""}
      ref={ref}
      aria-label={title}
      onCancel={onClose}
    >
      <div className="row between dialog-title">
        <h2>{title}</h2>
        <button
          className="icon"
          aria-label={translator(locale)("close")}
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function ConfirmDialog({
  onConfirm,
  children,
  ...props
}: DialogProps & { onConfirm: () => void; children: ReactNode }) {
  return (
    <Dialog {...props}>
      <p>{children}</p>
      <div className="row actions">
        <button onClick={props.onClose}>
          {translator(props.locale)("cancel")}
        </button>
        <button className="danger" onClick={onConfirm}>
          {props.title}
        </button>
      </div>
    </Dialog>
  );
}
