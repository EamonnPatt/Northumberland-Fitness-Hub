import type { CSSProperties } from "react";

// Light snow drifting down over the page during the Christmas theme. Purely
// decorative: it ignores the pointer and is hidden for reduced motion.
const FLAKES = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 3 + ((i * 7) % 5),
  duration: 11 + ((i * 13) % 12),
  delay: -((i * 17) % 20),
  drift: ((i % 5) - 2) * 18,
  opacity: 0.55 + ((i * 3) % 4) * 0.1,
}));

export default function Snowfall() {
  return (
    <div className="snowfall" aria-hidden="true">
      {FLAKES.map((flake, i) => (
        <span
          key={i}
          className="snowflake"
          style={
            {
              left: `${flake.left}%`,
              width: flake.size,
              height: flake.size,
              opacity: flake.opacity,
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              "--drift": `${flake.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
