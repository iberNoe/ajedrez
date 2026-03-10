// ============================================================
// game.js — Game state management
// ============================================================

import { COLOR, TYPE, piece, VALUES } from './pieces.js';
import { getAllLegalMoves, isInCheck, applyMoveToBoard } from './moves.js';

function buildInitialBoard() {
    const b = Array.from({ length: 8 }, () => Array(8).fill(null));

    const backRank = [TYPE.ROOK, TYPE.KNIGHT, TYPE.BISHOP, TYPE.QUEEN, TYPE.KING, TYPE.BISHOP, TYPE.KNIGHT, TYPE.ROOK];

    backRank.forEach((t, c) => {
        b[0][c] = piece(COLOR.BLACK, t);
        b[7][c] = piece(COLOR.WHITE, t);
    });
    for (let c = 0; c < 8; c++) {
        b[1][c] = piece(COLOR.BLACK, TYPE.PAWN);
        b[6][c] = piece(COLOR.WHITE, TYPE.PAWN);
    }

    return b;
}

export class GameState {
    constructor() {
        this.reset();
    }

    reset() {
        this.board = buildInitialBoard();
        this.turn = COLOR.WHITE;
        this.castling = { wk: true, wq: true, bk: true, bq: true };
        this.enPassant = null; // [row, col] or null
        this.halfmoveClock = 0;
        this.fullmoveNumber = 1;
        this.history = [];      // array of move records for undo
        this.moveList = [];     // algebraic notation strings for display
        this.captured = { w: [], b: [] }; // captured pieces by color
        this.result = null;     // null | 'checkmate' | 'stalemate' | 'draw'
        this.winner = null;     // null | 'w' | 'b'
        this.positionHistory = []; // for threefold repetition
        this._recordPosition();
    }

    _recordPosition() {
        // Simple board hash for repetition detection
        const hash = this.board.map(row =>
            row.map(p => p ? p.color + p.type : '.').join('')
        ).join('|') + '|' + this.turn;
        this.positionHistory.push(hash);
    }

    _currentHash() {
        return this.board.map(row =>
            row.map(p => p ? p.color + p.type : '.').join('')
        ).join('|') + '|' + this.turn;
    }

    /**
     * Execute a move object (from getLegalMoves) and update all state.
     * Returns the move record (for undo).
     */
    makeMove(move) {
        const { from, to, castle, enPassant, promotion, doublePush } = move;
        const [fr, fc] = from;
        const [tr, tc] = to;

        const movingPiece = this.board[fr][fc];
        const capturedPiece = enPassant ? this.board[fr][tc] : this.board[tr][tc];

        // Build record for undo
        const record = {
            move,
            moving: movingPiece,
            captured: capturedPiece,
            castling: { ...this.castling },
            enPassant: this.enPassant,
            halfmoveClock: this.halfmoveClock,
            fullmoveNumber: this.fullmoveNumber,
        };
        this.history.push(record);

        // Update captured list
        if (capturedPiece) this.captured[capturedPiece.color].push(capturedPiece);

        // Apply move to board
        this.board = applyMoveToBoard(this.board, move);

        // Update castling rights
        if (movingPiece.type === TYPE.KING) {
            if (movingPiece.color === COLOR.WHITE) { this.castling.wk = false; this.castling.wq = false; }
            else { this.castling.bk = false; this.castling.bq = false; }
        }
        if (movingPiece.type === TYPE.ROOK) {
            if (fr === 7 && fc === 0) this.castling.wq = false;
            if (fr === 7 && fc === 7) this.castling.wk = false;
            if (fr === 0 && fc === 0) this.castling.bq = false;
            if (fr === 0 && fc === 7) this.castling.bk = false;
        }

        // En passant target
        this.enPassant = doublePush
            ? [fr + (movingPiece.color === COLOR.WHITE ? -1 : 1), fc]
            : null;

        // Half-move clock (reset on capture or pawn move)
        this.halfmoveClock = (capturedPiece || movingPiece.type === TYPE.PAWN)
            ? 0 : this.halfmoveClock + 1;

        // Full-move number
        if (this.turn === COLOR.BLACK) this.fullmoveNumber++;

        // Algebraic notation
        this.moveList.push(this._toAlgebraic(move, movingPiece, capturedPiece, record.castling));

        // Switch turn
        this.turn = this.turn === COLOR.WHITE ? COLOR.BLACK : COLOR.WHITE;

        // Record position for repetition
        this._recordPosition();

        // Check game over
        this._checkGameOver();

        return record;
    }

    undoMove() {
        if (this.history.length === 0) return;
        const record = this.history.pop();
        this.moveList.pop();
        const { move, moving, captured, castling, enPassant, halfmoveClock, fullmoveNumber } = record;
        const { from, to, castle, enPassant: epMove, promotion } = move;
        const [fr, fc] = from;
        const [tr, tc] = to;

        // Restore board
        this.board[fr][fc] = moving;
        this.board[tr][tc] = null;

        if (epMove && captured) {
            this.board[fr][tc] = captured; // en passant captured pawn
        } else if (captured) {
            this.board[tr][tc] = captured;
        }

        // Undo castling rook move
        if (castle) {
            if (castle === 'wk') { this.board[7][7] = this.board[7][5]; this.board[7][5] = null; }
            if (castle === 'wq') { this.board[7][0] = this.board[7][3]; this.board[7][3] = null; }
            if (castle === 'bk') { this.board[0][7] = this.board[0][5]; this.board[0][5] = null; }
            if (castle === 'bq') { this.board[0][0] = this.board[0][3]; this.board[0][3] = null; }
        }

        // Remove from captured list
        if (captured) {
            const list = this.captured[captured.color];
            const idx = list.findLastIndex(p => p.type === captured.type);
            if (idx !== -1) list.splice(idx, 1);
        }

        this.castling = castling;
        this.enPassant = enPassant;
        this.halfmoveClock = halfmoveClock;
        this.fullmoveNumber = fullmoveNumber;
        this.turn = this.turn === COLOR.WHITE ? COLOR.BLACK : COLOR.WHITE;
        this.result = null;
        this.winner = null;
        this.positionHistory.pop();
    }

    _checkGameOver() {
        const legalMoves = getAllLegalMoves(this.board, this.turn, this);
        if (legalMoves.length === 0) {
            if (isInCheck(this.board, this.turn, this)) {
                this.result = 'checkmate';
                this.winner = this.turn === COLOR.WHITE ? COLOR.BLACK : COLOR.WHITE;
            } else {
                this.result = 'stalemate';
            }
            return;
        }

        // 50-move rule
        if (this.halfmoveClock >= 100) {
            this.result = 'draw';
            return;
        }

        // Threefold repetition
        const hash = this._currentHash();
        const count = this.positionHistory.filter(h => h === hash).length;
        if (count >= 3) {
            this.result = 'draw';
            return;
        }

        // Insufficient material
        if (this._isInsufficientMaterial()) {
            this.result = 'draw';
        }
    }

    _isInsufficientMaterial() {
        const pieces = [];
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                if (this.board[r][c]) pieces.push(this.board[r][c]);
            }
        }
        if (pieces.length === 2) return true; // K vs K
        if (pieces.length === 3) {
            const weak = pieces.find(p => p.type !== TYPE.KING);
            if (weak && (weak.type === TYPE.BISHOP || weak.type === TYPE.KNIGHT)) return true;
        }
        if (pieces.length === 4) {
            const minors = pieces.filter(p => p.type === TYPE.BISHOP);
            if (minors.length === 2 && minors[0].color !== minors[1].color) return true;
        }
        return false;
    }

    isGameOver() {
        return this.result !== null;
    }

    _toAlgebraic(move, movingPiece, capturedPiece, oldCastling) {
        const { from, to, castle, enPassant, promotion } = move;
        if (castle === 'wk' || castle === 'bk') return 'O-O';
        if (castle === 'wq' || castle === 'bq') return 'O-O-O';

        const files = 'abcdefgh';
        const ranks = '87654321';
        const [tr, tc] = to;
        const [fr, fc] = from;

        let notation = '';
        if (movingPiece.type !== TYPE.PAWN) {
            notation += movingPiece.type.toUpperCase();
        }

        // Disambiguation (simplified: add file if pawn captures)
        if (capturedPiece || enPassant) {
            if (movingPiece.type === TYPE.PAWN) notation += files[fc];
            notation += 'x';
        }

        notation += files[tc] + ranks[tr];
        if (promotion) notation += '=' + promotion.toUpperCase();
        if (enPassant) notation += ' e.p.';

        return notation;
    }
}
