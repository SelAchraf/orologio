import { Fragment, useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useTransform,
  type Variants,
} from 'framer-motion';
import { useLocale } from '@/lib/i18n';
import type { SiteImageName } from '@/lib/site-images';
import { Container } from '@/components/ui/Container';
import { ButtonLink } from '@/components/ui/Button';
import { SiteImage } from '@/components/ui/SiteImage';
import { Parallax } from '@/components/motion/Parallax';
import { EASE_OUT, EASE_SOFT } from '@/components/motion/ease';

/*
 * Entrance timings (D-030), in seconds. The photograph settles first; the copy starts only once it
 * is fully shown, and the whole sequence ends about 3 s after it starts.
 */
const IMAGE_DURATION = 1.4;
const OVERLAY_DURATION = 2.5;
const LETTER_STAGGER = 0.035;
/** Arabic is revealed word by word: splitting it into letters would break the joined script. */
const WORD_STAGGER = 0.14;
const LETTER_DURATION = 0.8;
const UNDERLINE_DELAY = 0.35;
const UNDERLINE_DURATION = 1;
const LINE_DURATION = 0.7;
const TEXT_DELAY = 0.85;
const ACTION_DELAY = TEXT_DELAY + 0.15;
/** A photograph that has not loaded by then no longer holds the copy back. */
const LOAD_FALLBACK_MS = 3000;

const piece: Variants = {
  hidden: { opacity: 0, y: 8 },
  shown: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay, duration: LETTER_DURATION, ease: EASE_SOFT },
  }),
};

const line: Variants = {
  hidden: { opacity: 0, y: 16 },
  shown: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay, duration: LINE_DURATION, ease: EASE_OUT },
  }),
};

/**
 * The title as animated pieces: letters in French, whole words in Arabic. Each word stays on one
 * line; the spaces between words are real text so the title wraps like ordinary type.
 */
function TitlePieces({ text, byWord }: { text: string; byWord: boolean }) {
  const words = text.split(' ');
  let index = 0;
  const stagger = byWord ? WORD_STAGGER : LETTER_STAGGER;
  return words.map((word, w) => (
    <Fragment key={w}>
      <span className="inline-block whitespace-nowrap">
        {(byWord ? [word] : [...word]).map((part) => {
          const delay = index++ * stagger;
          return (
            <motion.span key={index} custom={delay} variants={piece} className="inline-block">
              {part}
            </motion.span>
          );
        })}
      </span>
      {w < words.length - 1 && ' '}
    </Fragment>
  ));
}

/**
 * Full-bleed photo section (D-030, D-031): one of the house photographs fills the section under a
 * forest overlay, with a title, an underline, a short text and an optional button centred on it.
 *
 * Entrance: the photograph fades in from the forest ground while it zooms out into place, the
 * overlay deepens slowly, then the title appears piece by piece, the underline slides in and the
 * text and button rise. It starts when the photograph has loaded (`trigger="load"`, the page's
 * first screen) or when the section scrolls into view (`trigger="view"`), and plays once. Only
 * opacity and transform are animated; under reduced motion everything is shown at once.
 */
export function PhotoBanner({
  image,
  alt,
  imageClassName,
  priority = false,
  title,
  headingLevel,
  text,
  action,
  trigger,
  animateImage = true,
  liftOnExit = false,
  copyClassName = 'py-16 sm:py-24',
  flushEnd = false,
}: {
  image: SiteImageName;
  alt: string;
  /** object-position for the crop, e.g. `object-[60%_55%]`. */
  imageClassName: string;
  priority?: boolean;
  title: string;
  headingLevel: 1 | 2;
  text: string;
  action?: { to: string; label: string };
  trigger: 'load' | 'view';
  /**
   * false: the photograph is shown as is from the start; only the overlay and the copy enter, and
   * the copy starts as soon as the entrance is triggered (the home story, D-031).
   */
  animateImage?: boolean;
  /** The copy lifts and dims as the section scrolls away (the first screen). */
  liftOnExit?: boolean;
  /** Vertical placement of the copy block. */
  copyClassName?: string;
  /** Last section before the footer (see SiteLayout). */
  flushEnd?: boolean;
}) {
  const { locale, dir } = useLocale();
  const reduce = useReducedMotion();
  const section = useRef<HTMLElement>(null);
  const inView = useInView(section, { once: true, amount: 0.35 });
  const [loaded, setLoaded] = useState(false);
  const [copyReady, setCopyReady] = useState(false);
  const started = trigger === 'load' || inView;
  const imageReady = started && loaded;

  const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end start'] });
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -48]);
  const copyOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0.25]);

  // A slow or failed photograph must not keep the section without its copy.
  useEffect(() => {
    if (!animateImage || loaded || !started) return;
    const timer = window.setTimeout(() => setLoaded(true), LOAD_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [animateImage, loaded, started]);

  const textState = reduce || (animateImage ? copyReady : started) ? 'shown' : 'hidden';
  // Reduced motion: everything starts in its final state, with no scale and no stagger.
  const initial = reduce ? false : 'hidden';
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  return (
    <section
      ref={section}
      data-flush-end={flushEnd || undefined}
      className="relative flex min-h-[max(34rem,calc(100svh-4rem-1px))] items-start overflow-hidden bg-forest text-ivory sm:min-h-[max(36rem,calc(100svh-5rem-1px))] sm:items-center"
    >
      <div className="absolute inset-0">
        <Parallax strength={4}>
          <motion.div
            className="size-full"
            initial={reduce || !animateImage ? false : { opacity: 0, scale: 1.12 }}
            animate={
              reduce || !animateImage || imageReady
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 1.12 }
            }
            transition={{ duration: IMAGE_DURATION, ease: EASE_OUT }}
            onAnimationComplete={() => {
              if (imageReady) setCopyReady(true);
            }}
          >
            <SiteImage
              name={image}
              alt={alt}
              sizes="100vw"
              priority={priority}
              className={`size-full object-cover ${imageClassName}`}
              onLoad={() => setLoaded(true)}
              onError={() => setLoaded(true)}
            />
          </motion.div>
        </Parallax>
      </div>

      {/* Legibility overlay: forest tint, darkest at the bottom and behind the copy. */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 60% at 50% 50%, rgb(8 29 19 / 0.78), rgb(8 29 19 / 0) 75%), linear-gradient(to bottom, rgb(13 45 30 / 0.45), rgb(13 45 30 / 0.55) 50%, rgb(8 29 19 / 0.88))',
        }}
        initial={reduce ? false : { opacity: 0 }}
        animate={reduce || started ? { opacity: 1 } : { opacity: 0 }}
        transition={{ duration: OVERLAY_DURATION, ease: EASE_SOFT }}
      />

      <Container className={`relative w-full ${copyClassName}`}>
        <motion.div
          className="mx-auto max-w-3xl text-center"
          style={reduce || !liftOnExit ? undefined : { y: copyY, opacity: copyOpacity }}
        >
          <motion.div initial={initial} animate={textState}>
            <Heading
              aria-label={title}
              className={`font-display text-balance ${headingLevel === 1 ? 'text-display-1' : 'text-display-2'}`}
            >
              <span aria-hidden="true">
                <TitlePieces text={title} byWord={locale === 'ar'} />
              </span>
            </Heading>
            <motion.span
              aria-hidden="true"
              className="mx-auto mt-6 block h-0.5 w-32 bg-champagne sm:w-44"
              variants={{
                hidden: { opacity: 0, x: dir === 'rtl' ? -50 : 50 },
                shown: {
                  opacity: 1,
                  x: 0,
                  transition: {
                    delay: UNDERLINE_DELAY,
                    duration: UNDERLINE_DURATION,
                    ease: EASE_OUT,
                  },
                },
              }}
            />
            <motion.p
              custom={TEXT_DELAY}
              variants={line}
              className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-ivory sm:text-lg"
            >
              {text}
            </motion.p>
            {action && (
              <motion.div
                custom={ACTION_DELAY}
                variants={line}
                className="mt-10 [&>a]:w-full sm:[&>a]:w-auto"
              >
                <ButtonLink to={action.to} variant="accent">
                  {action.label}
                </ButtonLink>
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      </Container>
    </section>
  );
}
