import { useRef, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

/**
 * Fills its (overflow-hidden) frame with a slightly taller layer that drifts against the scroll
 * while the frame crosses the viewport, so the picture appears to sit a little deeper than the page.
 *
 * Scroll-linked, transform only, no pinning. `strength` is the drift in percent of the layer's own
 * height in each direction; the layer overhangs the frame by 8% top and bottom, so keep it at or below 6
 * to never reveal an edge. Under reduced motion the layer is static and fits the frame exactly.
 */
export function Parallax({
  children,
  strength = 6,
  className = '',
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: frame, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${strength}%`, `${strength}%`]);

  return (
    <div ref={frame} className={`relative size-full overflow-hidden ${className}`}>
      {reduce ? (
        <div className="absolute inset-0">{children}</div>
      ) : (
        <motion.div
          className="absolute inset-x-0 -inset-y-[8%] will-change-transform"
          style={{ y }}
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}
