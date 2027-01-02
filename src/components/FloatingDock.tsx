import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import type { NavSection } from "../types/diagnostics";

export interface DockNavItem {
  id: NavSection;
  index: string;
  label: string;
  icon: ComponentType<{ size?: number; weight?: "fill" | "duotone" | "bold" | "regular"; className?: string }>;
  badge?: number;
  badgeWarn?: boolean;
}

interface FloatingDockProps {
  items: DockNavItem[];
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  onOpenQuickJump: () => void;
  serviceStatusLabel: string;
  serviceDotClass: string;
}

const BASE_SIZE = 42;
const MAX_SIZE = 60;
const INFLUENCE_RADIUS = 128;

function computeTargetSize(distance: number): number {
  if (distance >= INFLUENCE_RADIUS) return BASE_SIZE;
  const t = 1 - distance / INFLUENCE_RADIUS;
  // Smooth cosine falloff like Rauno's / macOS / Aceternity magnified dock
  const eased = Math.sin((t * Math.PI) / 2);
  return BASE_SIZE + (MAX_SIZE - BASE_SIZE) * eased * eased;
}

export function FloatingDock({
  items,
  activeSection,
  onSelect,
  onOpenQuickJump,
  serviceStatusLabel,
  serviceDotClass,
}: FloatingDockProps) {
  const dockRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const currentSizesRef = useRef<number[]>(items.map(() => BASE_SIZE));
  const targetSizesRef = useRef<number[]>(items.map(() => BASE_SIZE));
  const rafRef = useRef<number | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const stepAnimation = useCallback(() => {
    let stillMoving = false;
    const lerp = 0.22;

    for (let i = 0; i < itemRefs.current.length; i++) {
      const btn = itemRefs.current[i];
      const target = targetSizesRef.current[i] ?? BASE_SIZE;
      const cur = currentSizesRef.current[i] ?? BASE_SIZE;
      const next = cur + (target - cur) * lerp;

      if (Math.abs(target - next) > 0.2) {
        stillMoving = true;
      }
      const clamped = Math.abs(target - next) <= 0.2 ? target : next;
      currentSizesRef.current[i] = clamped;

      if (btn) {
        btn.style.width = `${clamped.toFixed(1)}px`;
        btn.style.height = `${clamped.toFixed(1)}px`;
        const scale = clamped / BASE_SIZE;
        btn.style.setProperty("--dock-icon-scale", scale.toFixed(3));
      }
    }

    if (stillMoving) {
      rafRef.current = window.requestAnimationFrame(stepAnimation);
    } else {
      rafRef.current = null;
    }
  }, []);

  const scheduleAnimation = useCallback(() => {
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(stepAnimation);
    }
  }, [stepAnimation]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || window.innerWidth <= 720) return;
    const mouseY = e.clientY;
    for (let i = 0; i < itemRefs.current.length; i++) {
      const btn = itemRefs.current[i];
      if (!btn) continue;
      const rect = btn.getBoundingClientRect();
      const centerY = rect.top + rect.height / 2;
      targetSizesRef.current[i] = computeTargetSize(Math.abs(mouseY - centerY));
    }
    scheduleAnimation();
  };

  const handleMouseLeave = () => {
    setHoveredId(null);
    targetSizesRef.current = items.map(() => BASE_SIZE);
    scheduleAnimation();
  };

  return (
    <aside className="dock-rail-wrap" aria-label="Application navigation">
      <div
        ref={dockRef}
        className="floating-dock"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {/* Magnified Navigation Icons */}
        <nav className="dock-items" aria-label="Primary">
          {items.map((item, idx) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const showTip = hoveredId === item.id;
            return (
              <div key={item.id} className="dock-slot">
                <button
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  className={`dock-item ${active ? "active" : ""}`}
                  onClick={() => onSelect(item.id)}
                  onMouseEnter={() => setHoveredId(item.id)}
                  onFocus={() => setHoveredId(item.id)}
                  onBlur={() => setHoveredId(null)}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                >
                  {active && <span className="dock-active-pip" aria-hidden="true" />}
                  <Icon
                    size={19}
                    weight={active ? "fill" : "duotone"}
                    className="dock-icon"
                  />
                  {item.badge !== undefined && (
                    <span
                      className={`dock-badge ${item.badgeWarn ? "warn" : ""}`}
                      aria-hidden="true"
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
                {showTip && (
                  <div className="dock-tooltip" role="tooltip">
                    <span className="dock-tooltip-index">{item.index}</span>
                    <span>{item.label}</span>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="dock-divider" aria-hidden="true" />

        {/* Ctrl+K Quick Jump */}
        <div className="dock-slot">
          <button
            type="button"
            className="dock-util-btn"
            onClick={onOpenQuickJump}
            onMouseEnter={() => setHoveredId("__cmd__")}
            onMouseLeave={() => setHoveredId(null)}
            onFocus={() => setHoveredId("__cmd__")}
            onBlur={() => setHoveredId(null)}
            aria-label="Open Quick Jump (Ctrl+K)"
          >
            <MagnifyingGlass size={17} weight="duotone" />
          </button>
          {hoveredId === "__cmd__" && (
            <div className="dock-tooltip" role="tooltip">
              <span>Quick jump</span>
              <kbd className="kbd">Ctrl K</kbd>
            </div>
          )}
        </div>

        {/* Live WSearch indicator dot */}
        <div
          className="dock-status-pill"
          title={`Local-only · WSearch: ${serviceStatusLabel}`}
          aria-label={`Windows Search status: ${serviceStatusLabel}`}
        >
          <span className={serviceDotClass} aria-hidden="true" />
        </div>
      </div>
    </aside>
  );
}
