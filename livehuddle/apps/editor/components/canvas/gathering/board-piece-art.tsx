// A piece on the Board modal's squares (docs/specs/009-elements/gathering-pieces.md "Chess Table"; DEFAULTS D250):
// chess pieces as the solid chess glyphs in cream or walnut with a dark outline, forced to text (never an emoji),
// draughts as discs, a king with a crown ring. Decorative: each square's button names what stands on it.

const GLYPH: Record<string, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};
const TEXT_PRESENTATION = '︎';

export function BoardPiece({ rules, piece }: { rules: 'chess' | 'draughts'; piece: string }) {
  if (rules === 'chess') {
    const white = piece === piece.toUpperCase();
    return (
      <span
        aria-hidden
        data-piece={piece}
        className="relative select-none font-serif text-[min(9vw,40px)] leading-none"
        style={{
          color: white ? '#efe3c8' : '#5b3a24',
          // The outline is painted under the fill: on top, it filled a king's and a queen's inner strokes, so a black
          // king read white and a white one black (Chrome on macOS, 2026-11-28).
          WebkitTextStroke: white ? '2px #3f2a1a' : '2px #efe3c8',
          paintOrder: 'stroke fill',
        }}
      >
        {GLYPH[piece.toLowerCase()]}
        {TEXT_PRESENTATION}
      </span>
    );
  }
  const dark = piece.toLowerCase() === 'd';
  const king = piece === piece.toUpperCase();
  return (
    <span
      aria-hidden
      data-piece={piece}
      className={`relative flex size-[72%] items-center justify-center rounded-full border-2 shadow-sm ${
        dark ? 'border-[#efe3c8] bg-[#5b3a24]' : 'border-[#3f2a1a] bg-[#efe3c8]'
      }`}
    >
      {king ? (
        <span
          className={`size-[50%] rounded-full border-2 ${dark ? 'border-[#efe3c8]' : 'border-[#5b3a24]'}`}
        />
      ) : null}
    </span>
  );
}
