import { useRef } from "react";

export type JerseyPattern = "solid" | "stripes" | "band_h" | "band_diag";

interface JerseyShapeProps {
  primary:   string;
  secondary: string;
  pattern?:  JerseyPattern;
  size?:     number;
  className?: string;
}

let _clipCounter = 0;

/**
 * SVG jersey silhouette with pattern fill.
 * Patterns: solid | stripes (vertical) | band_h (horizontal band) | band_diag (diagonal sash)
 */
export function JerseyShape({
  primary, secondary, pattern = "solid", size = 100, className,
}: JerseyShapeProps) {
  const clipId = useRef(`jclip${++_clipCounter}`).current;

  // Jersey body path (100×115 viewBox)
  const body = "M26 12 L8 35 L24 40 L24 106 L76 106 L76 40 L92 35 L74 12 L63 18 Q50 23 37 18 Z";

  return (
    <svg
      width={size}
      height={size * 1.1}
      viewBox="0 0 100 115"
      className={className}
      style={{ display: "block" }}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={body} />
        </clipPath>
      </defs>

      {/* Body */}
      <path d={body} fill={primary} />

      {/* Patterns — clipped to jersey shape */}
      {pattern === "stripes" && (
        <g clipPath={`url(#${clipId})`}>
          {[28, 39, 50, 61].map((x) => (
            <rect key={x} x={x} y={0} width={8} height={115} fill={secondary} />
          ))}
        </g>
      )}
      {pattern === "band_h" && (
        <g clipPath={`url(#${clipId})`}>
          <rect x={0} y={44} width={100} height={22} fill={secondary} />
        </g>
      )}
      {pattern === "band_diag" && (
        <g clipPath={`url(#${clipId})`}>
          <path d="M33 5 L70 5 L56 115 L22 115 Z" fill={secondary} opacity={0.75} />
        </g>
      )}

      {/* Sleeves */}
      <path d="M26 12 L8 35 L24 40 L26 26 Z"  fill={secondary} opacity={0.88} />
      <path d="M74 12 L92 35 L76 40 L74 26 Z"  fill={secondary} opacity={0.88} />

      {/* Collar */}
      <path
        d="M37 18 Q50 25 63 18 Q59 9 50 8 Q41 9 37 18 Z"
        fill={secondary}
        opacity={0.9}
      />
    </svg>
  );
}
