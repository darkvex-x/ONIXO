import kebabaseLogo from "../assets/kebabase-logo.png";

/**
 * Transparent KebaBase emblem (bundled offline via Vite).
 */
export function KebaBaseMark({ size = 44 }: { size?: number }) {
  return (
    <img
      src={kebabaseLogo}
      alt="KebaBase"
      width={size}
      height={size}
      draggable={false}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        display: "block",
        flexShrink: 0,
        userSelect: "none",
      }}
    />
  );
}
