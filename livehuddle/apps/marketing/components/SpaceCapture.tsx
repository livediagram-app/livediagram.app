import { CAPTURES, captureSrc, type Capture, type CaptureName } from './captures';

// A real capture of the 3D Space (docs/specs/019-marketing/marketing-site.md "Real captures"), in the appearance in
// use only: one lazy <img> per appearance, the other hidden by the `dark` class, and a browser never fetches a lazy
// image it does not render, so a page fetches one. Its width and height are set, so it never shifts the layout; a
// capture with smaller copies offers them all through `srcset`, so a phone or a 1x screen fetches a smaller one.
export function SpaceCapture({
  name,
  sizes,
  className = '',
  decorative = false,
  priority = false,
}: {
  name: CaptureName;
  // How wide the capture is drawn, for `srcset` (a capture without smaller copies ignores it).
  sizes?: string;
  className?: string;
  // Inside an aria-hidden frame (a card's art), the image says nothing of its own.
  decorative?: boolean;
  // Above the fold (the hero): fetched first among the page's images. Still lazy, so the hidden appearance is never
  // fetched; a lazy image already on screen loads straight after layout.
  priority?: boolean;
}) {
  const capture: Capture = CAPTURES[name];
  const alt = decorative ? '' : capture.alt;
  return (
    <>
      {(['light', 'dark'] as const).map((theme) => (
        <img
          key={theme}
          src={captureSrc(name, theme)}
          srcSet={
            capture.copies
              ? [
                  ...capture.copies.map((w) => `${captureSrc(name, theme, w)} ${w}w`),
                  `${captureSrc(name, theme)} ${capture.width}w`,
                ].join(', ')
              : undefined
          }
          sizes={capture.copies ? sizes : undefined}
          width={capture.width}
          height={capture.height}
          alt={alt}
          loading="lazy"
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
          className={`${theme === 'light' ? 'dark:hidden' : 'hidden dark:block'} ${className}`}
        />
      ))}
    </>
  );
}
