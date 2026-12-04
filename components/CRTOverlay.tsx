/**
 * Decorative CRT layer: horizontal scanlines plus film grain.
 * Fixed to the viewport, above page content, and never intercepts input.
 * Textures are pure CSS (gradient + inline SVG data URI), so there are no
 * external image requests. Total opacity is capped at 0.15 in globals.css.
 * This is the only place gradients are allowed by the design system.
 */
export default function CRTOverlay() {
  return (
    <div
      aria-hidden="true"
      className="crt-overlay pointer-events-none fixed inset-0 z-50"
    >
      <div className="crt-scanlines absolute inset-0" />
      <div className="crt-grain absolute inset-0" />
    </div>
  );
}
