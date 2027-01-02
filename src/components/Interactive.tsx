import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { Check, Copy, MagnifyingGlass } from "@phosphor-icons/react";

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  glowColor?: string;
}

export function SpotlightCard({
  children,
  className = "card",
  style,
  glowColor = "rgba(255, 255, 255, 0.1)",
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
    el.classList.add("is-spotted");
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove("is-spotted");
  };

  return (
    <div
      ref={ref}
      className={`spotlight-surface ${className}`}
      style={{ ["--spot-color" as string]: glowColor, ...style }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {children}
    </div>
  );
}

export function CopyPathButton({
  value,
  onCopied,
}: {
  value: string;
  onCopied?: (text: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: ReactMouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.("Copied path to clipboard");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onCopied?.("Clipboard unavailable");
    }
  };

  return (
    <button
      type="button"
      className={`copy-btn ${copied ? "copied" : ""}`}
      onClick={handleCopy}
      title="Copy path"
      aria-label="Copy path"
    >
      {copied ? (
        <Check size={13} weight="bold" />
      ) : (
        <Copy size={13} weight="duotone" />
      )}
    </button>
  );
}

export interface QuickAction {
  id: string;
  label: string;
  description: string;
  group: string;
  icon: ReactNode;
  run: () => void;
}

export function QuickJumpModal({
  open,
  actions,
  onClose,
}: {
  open: boolean;
  actions: QuickAction[];
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = actions.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      a.label.toLowerCase().includes(q) ||
      a.description.toLowerCase().includes(q) ||
      a.group.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (open) {
      setSearch("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [search]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Jump command palette"
      onClick={onClose}
    >
      <div className="cmd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-row">
          <MagnifyingGlass size={17} weight="duotone" color="var(--chrome-silver)" />
          <input
            ref={inputRef}
            className="cmd-input"
            placeholder="Jump to a page or run a diagnostic…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <kbd className="kbd">ESC</kbd>
        </div>
        <div className="cmd-list">
          {filtered.length === 0 ? (
            <div className="cmd-empty">No matching pages or actions.</div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`cmd-item ${idx === activeIndex ? "active" : ""}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  item.run();
                  onClose();
                }}
              >
                <span className="cmd-item-icon">{item.icon}</span>
                <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                  <span className="cmd-item-label">{item.label}</span>
                  <span className="cmd-item-desc">{item.description}</span>
                </span>
                <span className="cmd-item-group">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function ToastBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="toast-banner" role="status" aria-live="polite">
      <Check size={15} weight="bold" color="var(--mint)" />
      <span>{message}</span>
    </div>
  );
}
