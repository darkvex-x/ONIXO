import chromeRingsBg from "../assets/chrome-rings-bg.jpg";

/**
 * Atmospheric Liquid Chrome Cover Backdrop.
 * Uses the locally bundled `chrome-rings-bg.jpg` via ES import so Vite
 * bundles it cleanly offline inside `dist/`. Soft radial + vertical vignette
 * ensures razor-sharp foreground typography contrast.
 */
export function InkBackdrop() {
  return (
    <div className="chrome-backdrop" aria-hidden="true">
      <img
        src={chromeRingsBg}
        alt=""
        className="chrome-backdrop-img"
        decoding="async"
      />
      <div className="chrome-backdrop-vignette" />
    </div>
  );
}
