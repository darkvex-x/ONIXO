import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";

/* ==========================================================================
   Liquid Chrome UI Primitives (CSP-safe, Zero External Deps)
   Monochrome specular physics. Honors prefers-reduced-motion automatically.
   ========================================================================== */

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/* --------------------------------------------------------------------------
   1. AuroraBackdrop — Subtle obsidian depth & top hairline ambient light
   -------------------------------------------------------------------------- */
export function AuroraBackdrop() {
  return (
    <div className="rb-obsidian-backdrop" aria-hidden="true">
      <span className="rb-obsidian-sheen" />
      <span className="rb-obsidian-grain" />
    </div>
  );
}

/* --------------------------------------------------------------------------
   2. ClickSpark — Delicate monochrome silver/white burst on pointer clicks
   -------------------------------------------------------------------------- */
interface SparkParticle {
  x: number;
  y: number;
  angle: number;
  startTime: number;
  color: string;
  length: number;
}

const SPARK_COLORS = ["#FFFFFF", "#E5E8EE", "#B8BFC9", "#848B98"];

export function ClickSpark({
  sparkSize = 5,
  sparkRadius = 22,
  sparkCount = 8,
  duration = 380,
}: {
  sparkSize?: number;
  sparkRadius?: number;
  sparkCount?: number;
  duration?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sparksRef = useRef<SparkParticle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const remaining: SparkParticle[] = [];
      for (const s of sparksRef.current) {
        const elapsed = now - s.startTime;
        if (elapsed >= duration) continue;
        const progress = elapsed / duration;
        const eased = 1 - Math.pow(1 - progress, 3);
        const distance = eased * sparkRadius;
        const lineLength = Math.max(1.5, s.length * (1 - progress));

        const x1 = s.x + distance * Math.cos(s.angle);
        const y1 = s.y + distance * Math.sin(s.angle);
        const x2 = s.x + (distance + lineLength) * Math.cos(s.angle);
        const y2 = s.y + (distance + lineLength) * Math.sin(s.angle);

        ctx.globalAlpha = Math.max(0, (1 - progress) * 0.72);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.25;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        remaining.push(s);
      }
      ctx.globalAlpha = 1;

      sparksRef.current = remaining;
      if (remaining.length > 0) {
        rafRef.current = requestAnimationFrame(draw);
      } else {
        rafRef.current = null;
      }
    };

    const onClick = (e: MouseEvent) => {
      if (prefersReducedMotion()) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("input, textarea, select")) return;

      const now = performance.now();
      for (let i = 0; i < sparkCount; i++) {
        sparksRef.current.push({
          x: e.clientX,
          y: e.clientY,
          angle: (2 * Math.PI * i) / sparkCount + 0.18,
          startTime: now,
          color: SPARK_COLORS[i % SPARK_COLORS.length],
          length: i % 2 === 0 ? sparkSize : Math.max(3, sparkSize - 2),
        });
      }

      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(draw);
      }
    };

    window.addEventListener("pointerdown", onClick, { passive: true });
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onClick);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [duration, sparkCount, sparkRadius, sparkSize]);

  return <canvas ref={canvasRef} className="rb-click-spark" aria-hidden="true" />;
}

/* --------------------------------------------------------------------------
   3. DecryptedText — Crisp cipher-to-clear diagnostic text reveal
   -------------------------------------------------------------------------- */
const SCRAMBLE_CHARS = "0123456789ABCDEF·×";

export function DecryptedText({
  text,
  className = "",
  speed = 22,
  animateOnHover = false,
}: {
  text: string;
  className?: string;
  speed?: number;
  animateOnHover?: boolean;
}) {
  const [display, setDisplay] = useState(text);
  const timerRef = useRef<number | null>(null);

  const runScramble = () => {
    if (prefersReducedMotion() || text.length === 0) {
      setDisplay(text);
      return;
    }
    if (timerRef.current !== null) window.clearInterval(timerRef.current);

    let iteration = 0;
    const total = text.length;
    const step = Math.max(0.75, total / 13);
    timerRef.current = window.setInterval(() => {
      iteration += step;
      const resolvedCount = Math.floor(iteration);
      if (resolvedCount >= total) {
        setDisplay(text);
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        return;
      }

      let out = "";
      for (let i = 0; i < total; i++) {
        const ch = text[i];
        if (ch === " " || i < resolvedCount) {
          out += ch;
        } else {
          out += SCRAMBLE_CHARS[(i * 7 + resolvedCount * 3) % SCRAMBLE_CHARS.length];
        }
      }
      setDisplay(out);
    }, speed);
  };

  useEffect(() => {
    runScramble();
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return (
    <span
      className={`rb-decrypted-text ${className}`}
      onMouseEnter={animateOnHover ? runScramble : undefined}
    >
      <span className="rb-sr-only">{text}</span>
      <span aria-hidden="true">{display}</span>
    </span>
  );
}

/* --------------------------------------------------------------------------
   4. ShinyText — Refined liquid-silver shimmer text
   -------------------------------------------------------------------------- */
export function ShinyText({
  children,
  className = "",
  speed = 4.8,
  tone = "silver",
}: {
  children: ReactNode;
  className?: string;
  speed?: number;
  tone?: "yellow" | "silver" | "mint" | "blue" | "violet" | "cyan";
}) {
  return (
    <span
      className={`rb-shiny-text rb-shiny-${tone} ${className}`}
      style={{ ["--rb-shine-speed" as string]: `${speed}s` }}
    >
      {children}
    </span>
  );
}

/* --------------------------------------------------------------------------
   5. BlurText — Crisp optical text wrapper (zero blur)
   -------------------------------------------------------------------------- */
export function BlurText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
  delayStep?: number;
}) {
  return <span className={`rb-crisp-text ${className}`}>{text}</span>;
}

/* --------------------------------------------------------------------------
   6. CountUp — Smooth eased numeric counter (strictly animates real values)
   -------------------------------------------------------------------------- */
export function CountUp({
  value,
  duration = 560,
  formatter = (n) => Math.round(n).toLocaleString(),
}: {
  value: number;
  duration?: number;
  formatter?: (n: number) => string;
}) {
  const [display, setDisplay] = useState(() => (prefersReducedMotion() ? value : 0));
  const prevRef = useRef<number>(prefersReducedMotion() ? value : 0);

  useEffect(() => {
    if (!Number.isFinite(value)) {
      setDisplay(value);
      return;
    }
    if (prefersReducedMotion()) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    const delta = value - from;
    if (delta === 0) return;

    const start = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -9 * progress);
      const current = from + delta * eased;
      prevRef.current = current;
      setDisplay(current);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
        prevRef.current = value;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [duration, value]);

  return <span className="tabular">{formatter(display)}</span>;
}

/* --------------------------------------------------------------------------
   7. TiltedCard — Precision flat wrapper preserving crisp hairline borders
   -------------------------------------------------------------------------- */
export function TiltedCard({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  maxTilt?: number;
  scale?: number;
}) {
  return (
    <div className={`rb-chrome-card-shell ${className}`} style={style}>
      {children}
    </div>
  );
}

/* --------------------------------------------------------------------------
   8. GlareHover — Subtle specular chrome sheen sweep on hover
   -------------------------------------------------------------------------- */
export function GlareHover({
  children,
  className = "",
  style,
  glareColor = "rgba(255, 255, 255, 0.12)",
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  glareColor?: string;
}) {
  return (
    <div
      className={`rb-glare-wrap ${className}`}
      style={{ ["--rb-glare-color" as string]: glareColor, ...style }}
    >
      {children}
    </div>
  );
}

/* --------------------------------------------------------------------------
   9. StarBorder — Sleek anodized chrome hairline wrapper
   -------------------------------------------------------------------------- */
export function StarBorder({
  children,
  className = "",
  style,
  color = "rgba(255, 255, 255, 0.22)",
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  color?: string;
  secondaryColor?: string;
  speed?: number;
}) {
  return (
    <div
      className={`rb-chrome-frame ${className}`}
      style={{
        ["--rb-frame-color" as string]: color,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/* --------------------------------------------------------------------------
   10. Magnet — Subtle magnetic pull on interactive controls
   -------------------------------------------------------------------------- */
export function Magnet({
  children,
  strength = 0.16,
  className = "",
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion()) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = "translate3d(0, 0, 0)";
  };

  return (
    <div
      ref={ref}
      className={`rb-magnet ${className}`}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      {children}
    </div>
  );
}
