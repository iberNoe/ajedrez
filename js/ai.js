// ============================================================
// ai.js — Minimax AI with alpha-beta pruning
// ============================================================

import { COLOR, TYPE, VALUES } from './pieces.js';
import { getAllLegalMoves, isInCheck } from './moves.js';

// ---- Piece-square tables for positional evaluation ----
// Values from White's perspective; mirrored for Black.

const PST = {
    [TYPE.PAWN]: [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [50, 50, 50, 50, 50, 50, 50, 50],
        [10, 10, 20, 30, 30, 20, 10, 10],
        [5, 5, 10, 25, 25, 10, 5, 5],
        [0, 0, 0, 20, 20, 0, 0, 0],
        [5, -5, -10, 0, 0, -10, -5, 5],
        [5, 10, 10, -20, -20, 10, 10, 5],
        [0, 0, 0, 0, 0, 0, 0, 0],
    ],
    [TYPE.KNIGHT]: [
        [-50, -40, -30, -30, -30, -30, -40, -50],
        [-40, -20, 0, 0, 0, 0, -20, -40],
        [-30, 0, 10, 15, 15, 10, 0, -30],
        [-30, 5, 15, 20, 20, 15, 5, -30],
        [-30, 0, 15, 20, 20, 15, 0, -30],
        [-30, 5, 10, 15, 15, 10, 5, -30],
        [-40, -20, 0, 5, 5, 0, -20, -40],
        [-50, -40, -30, -30, -30, -30, -40, -50],
    ],
    [TYPE.BISHOP]: [
        [-20, -10, -10, -10, -10, -10, -10, -20],
        [-10, 0, 0, 0, 0, 0, 0, -10],
        [-10, 0, 5, 10, 10, 5, 0, -10],
        [-10, 5, 5, 10, 10, 5, 5, -10],
        [-10, 0, 10, 10, 10, 10, 0, -10],
        [-10, 10, 10, 10, 10, 10, 10, -10],
        [-10, 5, 0, 0, 0, 0, 5, -10],
        [-20, -10, -10, -10, -10, -10, -10, -20],
    ],
    [TYPE.ROOK]: [
        [0, 0, 0, 0, 0, 0, 0, 0],
        [5, 10, 10, 10, 10, 10, 10, 5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [-5, 0, 0, 0, 0, 0, 0, -5],
        [0, 0, 0, 5, 5, 0, 0, 0],
    ],
    [TYPE.QUEEN]: [
        [-20, -10, -10, -5, -5, -10, -10, -20],
        [-10, 0, 0, 0, 0, 0, 0, -10],
        [-10, 0, 5, 5, 5, 5, 0, -10],
        [-5, 0, 5, 5, 5, 5, 0, -5],
        [0, 0, 5, 5, 5, 5, 0, -5],
        [-10, 5, 5, 5, 5, 5, 0, -10],
        [-10, 0, 5, 0, 0, 0, 0, -10],
        [-20, -10, -10, -5, -5, -10, -10, -20],
    ],
    [TYPE.KING]: [
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-30, -40, -40, -50, -50, -40, -40, -30],
        [-20, -30, -30, -40, -40, -30, -30, -20],
        [-10, -20, -20, -20, -20, -20, -20, -10],
        [20, 20, 0, 0, 0, 0, 20, 20],
        [20, 30, 10, 0, 0, 10, 30, 20],
    ],
};

/**
 * Static evaluation of the board (positive = White advantage, negative = Black).
 */
function evaluate(board) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (!p) continue;
            const materialVal = VALUES[p.type];
            const pstRow = p.color === COLOR.WHITE ? r : 7 - r;
            const pst = PST[p.type] ? PST[p.type][pstRow][c] : 0;
            const total = materialVal + pst;
            score += p.color === COLOR.WHITE ? total : -total;
        }
    }
    return score;
}

/**
 * Order moves: captures first, then others.
 * This improves alpha-beta pruning efficiency.
 */
function orderMoves(moves, board) {
    return moves.sort((a, b) => {
        const aCapture = board[a.to[0]][a.to[1]] ? 1 : 0;
        const bCapture = board[b.to[0]][b.to[1]] ? 1 : 0;
        return bCapture - aCapture;
    });
}

/**
 * Minimax with alpha-beta pruning.
 * @param {GameState} gs - current game state (mutable, restored after search)
 * @param {number} depth
 * @param {number} alpha
 * @param {number} beta
 * @param {boolean} maximizing - true = White's turn
 * @returns {number} evaluation score
 */
function minimax(gs, depth, alpha, beta, maximizing) {
    if (depth === 0) return evaluate(gs.board);

    const color = maximizing ? COLOR.WHITE : COLOR.BLACK;
    const moves = getAllLegalMoves(gs.board, color, gs);

    if (moves.length === 0) {
        if (isInCheck(gs.board, color, gs)) {
            // Checkmate: very bad for current player
            return maximizing ? -100000 : 100000;
        }
        return 0; // Stalemate
    }

    const ordered = orderMoves(moves, gs.board);

    if (maximizing) {
        let best = -Infinity;
        for (const move of ordered) {
            gs.makeMove(move);
            const val = minimax(gs, depth - 1, alpha, beta, false);
            gs.undoMove();
            best = Math.max(best, val);
            alpha = Math.max(alpha, best);
            if (beta <= alpha) break;
        }
        return best;
    } else {
        let best = Infinity;
        for (const move of ordered) {
            gs.makeMove(move);
            const val = minimax(gs, depth - 1, alpha, beta, true);
            gs.undoMove();
            best = Math.min(best, val);
            beta = Math.min(beta, best);
            if (beta <= alpha) break;
        }
        return best;
    }
}

/**
 * Get the best move for the current player.
 * @param {GameState} gs
 * @param {number} depth - search depth (1=easy, 2=medium, 3=hard)
 * @returns {object|null} best move or null if no moves available
 */
export function getBestMove(gs, depth = 3) {
    const color = gs.turn;
    const maximizing = color === COLOR.WHITE;
    const moves = getAllLegalMoves(gs.board, color, gs);

    if (moves.length === 0) return null;

    const ordered = orderMoves(moves, gs.board);

    let bestMove = null;
    let bestVal = maximizing ? -Infinity : Infinity;

    for (const move of ordered) {
        gs.makeMove(move);
        const val = minimax(gs, depth - 1, -Infinity, Infinity, !maximizing);
        gs.undoMove();

        if (maximizing ? val > bestVal : val < bestVal) {
            bestVal = val;
            bestMove = move;
        }
    }

    return bestMove;
}
