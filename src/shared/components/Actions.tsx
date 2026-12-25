import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icons";

interface Props {
  label: string;
  trigger?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Actions({
  label,
  trigger,
  className = "icon",
  children,
}: Props) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const [above, setAbove] = useState(false);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!button.current?.parentElement?.contains(event.target as Node))
        setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);
  function close() {
    setOpen(false);
    button.current?.focus();
  }
  return (
    <div
      className="disclosure"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") close();
      }}
    >
      <button
        type="button"
        ref={button}
        title={label}
        aria-label={label}
        className={className}
        aria-expanded={open}
        onClick={(e) => {
          const top = e.currentTarget.getBoundingClientRect().top;
          setAbove(top > 220 && innerHeight - top < 245);
          setOpen(!open);
        }}
      >
        {trigger ?? <Icon name="dots" />}
      </button>
      {open && (
        <div
          className={"panel popover stack" + (above ? " above" : "")}
          onClick={(e) => {
            if ((e.target as Element).closest("button:not(.switch)")) close();
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}
