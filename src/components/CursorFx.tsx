import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { useCursorFx } from "../hooks/useCursorFx";

function StarShape({ size, color }: { size: number; color: string }) {
  return (
    // a single cross stitch, the same stitch the logo is made of
    <svg width={size} height={size * (82 / 92)} viewBox="0 0 92 82" fill={color} aria-hidden="true">
      <path d="M10.0198 19.1334L65.5842 73.8C68.3168 75.6222 71.0495 75.6222 74.6931 75.6222C80.1584 75.6222 84.7129 72.8889 84.7129 66.5111C84.7129 61.9556 83.802 56.4889 80.1584 52.8445L29.1485 1.82226C27.3267 0 25.505 0 23.6832 0C16.396 0 6.37624 0.911156 6.37624 10.9334C6.37624 13.6667 6.37624 16.4 10.0198 19.1334Z" />
      <path d="M20.0396 79.2667L41.901 59.2223L24.5941 41.9111L0.91089 62.8666C0 63.7778 0 67.4223 0 68.3334C0 75.6222 5.46535 82 12.7525 82C15.4851 82 17.3069 81.0889 20.0396 79.2667Z" />
      <path d="M70.1386 36.4445L89.2673 19.1334C91.0891 17.3112 92 14.5778 92 11.8445C92 5.4667 83.802 0.911149 77.4257 0.911149C74.6931 0.911149 71.0495 0.911162 69.2277 2.73336L51.0099 18.2223L70.1386 36.4445Z" />
    </svg>
  );
}

/**
 * The glowing stitch cursor and the little stitch burst on click. It owns its own state, so moving
 * the mouse or clicking only re-renders this layer, never the page under it.
 */
export function CursorFx() {
  const { x, y, visible, bursts, onBurstDone } = useCursorFx();
  return createPortal(
    <div className="cursor-layer">
      {bursts.map((star) => {
        const rad = (star.angle * Math.PI) / 180;
        const dx = Math.cos(rad) * star.distance;
        const dy = Math.sin(rad) * star.distance;

        return (
          <span
            key={star.id}
            className="click-star"
            style={{ left: star.x, top: star.y }}
          >
            <motion.span
              className="click-star-inner"
              initial={{ x: 0, y: 0, opacity: 1, scale: 0.35, rotate: 0 }}
              animate={{
                x: dx,
                y: dy,
                opacity: 0,
                scale: 1,
                rotate: star.rotate,
              }}
              transition={{ duration: star.duration, ease: "easeOut" }}
              onAnimationComplete={() => onBurstDone(star.id)}
            >
              <StarShape size={star.size} color={star.color} />
            </motion.span>
          </span>
        );
      })}

      <motion.span
        className={`glitch-cursor${visible ? " is-on" : ""}`}
        style={{ x, y }}
      >
        <span className="glitch-cursor-glyph" />
      </motion.span>
    </div>,
    document.body,
  );
}
