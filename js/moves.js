// ============================================================
// moves.js — Move generation & validation for all piece types
// ============================================================

import { COLOR, TYPE } from './pieces.js';

const inBounds = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

/**
 * Returns all pseudo-legal destination squares (before check filtering)
 * for the piece at [row][col].
 */
function pseudoLegal(board, row, col, gs) {
    const p = board[row][col];
    if (!p) return [];
    const { color, type } = p;
    const opp = color === COLOR.WHITE ? COLOR.BLACK : COLOR.WHITE;
    const moves = [];

    const push = (r, c, extra = {}) => {
        if (!inBounds(r, c)) return false;
        const target = board[r][c];
        if (target && target.color === color) return false; // blocked by own piece
        moves.push({ from: [row, col], to: [r, c], ...extra });
        return !target; // return true if square was empty (can keep sliding)
    };

    const slide = (dr, dc) => {
        let r = row + dr, c = col + dc;
        while (inBounds(r, c)) {
            const target = board[r][c];
            if (target) {
                if (target.color !== color) moves.push({ from: [row, col], to: [r, c] });
                break;
            }
            moves.push({ from: [row, col], to: [r, c] });
            r += dr; c += dc;
        }
    };

    switch (type) {
        case TYPE.KNIGHT: {
            const deltas = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
            deltas.forEach(([dr, dc]) => push(row + dr, col + dc));
            break;
        }
        case TYPE.BISHOP: {
            [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([dr, dc]) => slide(dr, dc));
            break;
        }
        case TYPE.ROOK: {
            [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dc]) => slide(dr, dc));
            break;
        }
        case TYPE.QUEEN: {
            [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]].forEach(([dr, dc]) => slide(dr, dc));
            break;
        }
        case TYPE.KING: {
            [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]].forEach(([dr, dc]) => push(row + dr, col + dc));
            // Castling
            if (color === COLOR.WHITE && row === 7) {
                if (gs.castling.wk && !board[7][5] && !board[7][6] &&
                    !isSquareAttacked(board, 7, 4, opp, gs) &&
                    !isSquareAttacked(board, 7, 5, opp, gs) &&
                    !isSquareAttacked(board, 7, 6, opp, gs)) {
                    moves.push({ from: [7, 4], to: [7, 6], castle: 'wk' });
                }
                if (gs.castling.wq && !board[7][3] && !board[7][2] && !board[7][1] &&
                    !isSquareAttacked(board, 7, 4, opp, gs) &&
                    !isSquareAttacked(board, 7, 3, opp, gs) &&
                    !isSquareAttacked(board, 7, 2, opp, gs)) {
                    moves.push({ from: [7, 4], to: [7, 2], castle: 'wq' });
                }
            }
            if (color === COLOR.BLACK && row === 0) {
                if (gs.castling.bk && !board[0][5] && !board[0][6] &&
                    !isSquareAttacked(board, 0, 4, opp, gs) &&
                    !isSquareAttacked(board, 0, 5, opp, gs) &&
                    !isSquareAttacked(board, 0, 6, opp, gs)) {
                    moves.push({ from: [0, 4], to: [0, 6], castle: 'bk' });
                }
                if (gs.castling.bq && !board[0][3] && !board[0][2] && !board[0][1] &&
                    !isSquareAttacked(board, 0, 4, opp, gs) &&
                    !isSquareAttacked(board, 0, 3, opp, gs) &&
                    !isSquareAttacked(board, 0, 2, opp, gs)) {
                    moves.push({ from: [0, 4], to: [0, 2], castle: 'bq' });
                }
            }
            break;
        }
        case TYPE.PAWN: {
            const dir = color === COLOR.WHITE ? -1 : 1;
            const startRow = color === COLOR.WHITE ? 6 : 1;
            const promRow = color === COLOR.WHITE ? 0 : 7;

            // Forward
            const r1 = row + dir;
            if (inBounds(r1, col) && !board[r1][col]) {
                const isPromo = r1 === promRow;
                if (isPromo) {
                    ['q', 'r', 'b', 'n'].forEach(t => moves.push({ from: [row, col], to: [r1, col], promotion: t }));
                } else {
                    moves.push({ from: [row, col], to: [r1, col] });
                    // Double push from start
                    const r2 = row + dir * 2;
                    if (row === startRow && !board[r2][col]) {
                        moves.push({ from: [row, col], to: [r2, col], doublePush: true });
                    }
                }
            }
            // Captures
            [-1, 1].forEach(dc => {
                const cr = row + dir, cc = col + dc;
                if (!inBounds(cr, cc)) return;
                const isPromo = cr === promRow;
                const target = board[cr][cc];
                if (target && target.color === opp) {
                    if (isPromo) {
                        ['q', 'r', 'b', 'n'].forEach(t => moves.push({ from: [row, col], to: [cr, cc], promotion: t }));
                    } else {
                        moves.push({ from: [row, col], to: [cr, cc] });
                    }
                }
                // En passant
                if (gs.enPassant && gs.enPassant[0] === cr && gs.enPassant[1] === cc) {
                    moves.push({ from: [row, col], to: [cr, cc], enPassant: true });
                }
            });
            break;
        }
    }

    return moves;
}

/**
 * Returns true if the square [row][col] is attacked by any piece of `attackerColor`.
 */
export function isSquareAttacked(board, row, col, attackerColor, gs = {}) {
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (!p || p.color !== attackerColor) continue;
            const pseudo = pseudoLegal(board, r, c, { ...gs, castling: { wk: false, wq: false, bk: false, bq: false }, enPassant: null });
            if (pseudo.some(m => m.to[0] === row && m.to[1] === col)) return true;
        }
    }
    return false;
}

/**
 * Returns true if the king of `color` is in check.
 */
export function isInCheck(board, color, gs = {}) {
    const opp = color === COLOR.WHITE ? COLOR.BLACK : COLOR.WHITE;
    // Find king
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.color === color && p.type === TYPE.KING) {
                return isSquareAttacked(board, r, c, opp, gs);
            }
        }
    }
    return false;
}

/**
 * Returns all fully legal moves for the piece at [row][col].
 * Filters out moves that leave own king in check.
 */
export function getLegalMoves(board, row, col, gs) {
    const p = board[row][col];
    if (!p) return [];
    const pseudo = pseudoLegal(board, row, col, gs);
    return pseudo.filter(move => {
        const tempBoard = applyMoveToBoard(board, move);
        return !isInCheck(tempBoard, p.color, gs);
    });
}

/**
 * Returns all legal moves for a given color.
 */
export function getAllLegalMoves(board, color, gs) {
    const moves = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.color === color) {
                moves.push(...getLegalMoves(board, r, c, gs));
            }
        }
    }
    return moves;
}

/**
 * Apply a move to a board copy and return the new board.
 * Does NOT update game state (castling rights, enPassant, etc.)
 * Used only for check detection.
 */
export function applyMoveToBoard(board, move) {
    const b = board.map(row => [...row]);
    const { from, to, castle, enPassant, promotion } = move;
    const [fr, fc] = from;
    const [tr, tc] = to;
    const piece = b[fr][fc];

    b[tr][tc] = promotion ? { color: piece.color, type: promotion } : piece;
    b[fr][fc] = null;

    // En passant: remove captured pawn
    if (enPassant) {
        b[fr][tc] = null; // captured pawn is on same row as moving pawn, but target col
    }

    // Castling: move the rook
    if (castle) {
        if (castle === 'wk') { b[7][5] = b[7][7]; b[7][7] = null; }
        if (castle === 'wq') { b[7][3] = b[7][0]; b[7][0] = null; }
        if (castle === 'bk') { b[0][5] = b[0][7]; b[0][7] = null; }
        if (castle === 'bq') { b[0][3] = b[0][0]; b[0][0] = null; }
    }

    return b;
}
