import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { EASE_OUT, IN_VIEW } from './ease';

/**
 * An image frame that settles into place the first time it scrolls into view:
 * the picture eases from slightly enlarged to its resting size while fading in.
 * Only transform and opacity change. Under reduced motion the app-level
 * MotionConfig drops the scale and keeps the fade.
 *
 * `order` staggers siblings in a grid row; the delay is capped so long lists never feel slow.
 */
export function ImageReveal({
  children,
  className = '',
  order = 0,
}: {
  children: ReactNode;
  className?: string;
  order?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, scale: 1.05 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={IN_VIEW}
      transition={{ duration: 0.8, ease: EASE_OUT, delay: Math.min(order, 3) * 0.07 }}
    >
      {children}
    </motion.div>
  );
}

/** A block of text that rises a short distance into place the first time it scrolls into view. */
export function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={IN_VIEW}
      transition={{ duration: 0.6, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}
