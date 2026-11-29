// Whether a Team Garden has wilted (docs/specs/009-elements/gathering-pieces.md "Team Garden"): no visit for a week by
// this viewer's clock. Read when its model is built and in its build key, so the day it wilts it is built once more.
import { gardenWilted, piecePlayOf, type Element } from '@livehuddle/document';

export function gardenWiltedOf(el: Element, now = Date.now()): boolean {
  if (el.type !== 'shape' || el.shape !== 'garden-bed') return false;
  const play = piecePlayOf(el, 'garden-bed');
  return play.piece === 'garden' && gardenWilted(play.lastVisit, now);
}
