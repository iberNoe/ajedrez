// ============================================================
// pieces.js — Piece types, colors, symbols, and values
// ============================================================

export const COLOR = { WHITE: 'w', BLACK: 'b' };

export const TYPE = {
  KING:   'k',
  QUEEN:  'q',
  ROOK:   'r',
  BISHOP: 'b',
  KNIGHT: 'n',
  PAWN:   'p',
};

/** Unicode symbols for rendering */
export const SYMBOLS = {
  wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
  bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟',
};

/** Centipawn values for AI evaluation */
export const VALUES = {
  [TYPE.PAWN]:   100,
  [TYPE.KNIGHT]: 320,
  [TYPE.BISHOP]: 330,
  [TYPE.ROOK]:   500,
  [TYPE.QUEEN]:  900,
  [TYPE.KING]:   20000,
};

/**
 * Create a piece object.
 * @param {string} color - 'w' or 'b'
 * @param {string} type  - one of TYPE values
 */
export function piece(color, type) {
  return { color, type };
}

/** Returns the string key used in SYMBOLS map: e.g. 'wk', 'bp' */
export function pieceKey(p) {
  return p ? p.color + p.type : null;
}
