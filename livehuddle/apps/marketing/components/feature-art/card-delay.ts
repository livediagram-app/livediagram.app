import type { CSSProperties } from 'react';

/** A build delay for the shared card keyframes (app/feature-art/canvas.css's fa-a-*). */
export const at = (seconds: number) => ({ '--d': `${seconds}s` }) as CSSProperties;
