// ============================================================
// board.js — Board rendering and interaction
// ============================================================

import { SYMBOLS, COLOR, TYPE } from './pieces.js';
import { getLegalMoves, isInCheck } from './moves.js';

export class BoardRenderer {
    /**
     * @param {HTMLElement} container - the board container element
     * @param {function} onMove - callback(move) when player selects a move
     */
    constructor(container, onMove) {
        this.container = container;
        this.onMove = onMove;
        this.squares = [];
        this.selected = null;       // [row, col] or null
        this.legalTargets = [];     // array of move objects for selected piece
        this.lastMove = null;       // {from, to}
        this.flipped = false;
        this.gameState = null;
        this.interactive = true;    // false during AI thinking
        this._buildGrid();
    }

    _buildGrid() {
        this.container.innerHTML = '';
        this.squares = [];
        for (let r = 0; r < 8; r++) {
            this.squares[r] = [];
            for (let c = 0; c < 8; c++) {
                const sq = document.createElement('div');
                sq.className = 'square';
                sq.dataset.row = r;
                sq.dataset.col = c;
                sq.addEventListener('click', () => this._onSquareClick(r, c));
                this.container.appendChild(sq);
                this.squares[r][c] = sq;
            }
        }
    }

    /** Full re-render after a move or state change */
    render(gs) {
        this.gameState = gs;
        const board = this.flipped
            ? gs.board.slice().reverse().map(row => row.slice().reverse())
            : gs.board;

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const displayR = this.flipped ? 7 - r : r;
                const displayC = this.flipped ? 7 - c : c;
                const sq = this.squares[r][c];
                const p = board[r][c];

                // Base color
                const isLight = (r + c) % 2 === 0;
                sq.className = 'square ' + (isLight ? 'light' : 'dark');
                sq.dataset.row = displayR;
                sq.dataset.col = displayC;

                // Piece content
                sq.innerHTML = '';
                if (p) {
                    const key = p.color + p.type;
                    const span = document.createElement('span');
                    span.className = 'piece ' + (p.color === COLOR.WHITE ? 'white-piece' : 'black-piece');
                    span.textContent = SYMBOLS[key] || '?';
                    sq.appendChild(span);
                }

                // Last move highlight
                if (this.lastMove) {
                    const { from, to } = this.lastMove;
                    if ((from[0] === displayR && from[1] === displayC) ||
                        (to[0] === displayR && to[1] === displayC)) {
                        sq.classList.add('last-move');
                    }
                }

                // Check highlight
                if (p && p.type === TYPE.KING && isInCheck(gs.board, p.color, gs)) {
                    sq.classList.add('in-check');
                }

                // Selected highlight
                if (this.selected && this.selected[0] === displayR && this.selected[1] === displayC) {
                    sq.classList.add('selected');
                }

                // Legal move dots
                const isTarget = this.legalTargets.some(m => m.to[0] === displayR && m.to[1] === displayC);
                if (isTarget) {
                    const dot = document.createElement('div');
                    const targetPiece = gs.board[displayR][displayC];
                    dot.className = targetPiece ? 'capture-ring' : 'move-dot';
                    sq.appendChild(dot);
                }
            }
        }

        // Coordinate labels (files a-h and ranks 1-8)
        this._renderCoordinates();
    }

    _renderCoordinates() {
        const files = this.flipped ? 'hgfedcba' : 'abcdefgh';
        const ranks = this.flipped ? '12345678' : '87654321';
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const sq = this.squares[r][c];
                // Remove old labels
                sq.querySelectorAll('.coord').forEach(el => el.remove());
                if (c === 0) {
                    const lbl = document.createElement('span');
                    lbl.className = 'coord rank-label';
                    lbl.textContent = ranks[r];
                    sq.appendChild(lbl);
                }
                if (r === 7) {
                    const lbl = document.createElement('span');
                    lbl.className = 'coord file-label';
                    lbl.textContent = files[c];
                    sq.appendChild(lbl);
                }
            }
        }
    }

    _onSquareClick(row, col) {
        if (!this.interactive || !this.gameState || this.gameState.isGameOver()) return;

        const gs = this.gameState;
        // Adjust for flipped board
        const r = this.flipped ? 7 - row : row;
        const c = this.flipped ? 7 - col : col;

        // If a piece is already selected
        if (this.selected) {
            const [sr, sc] = this.selected;

            // Check if this click is a legal target
            const move = this.legalTargets.find(m => m.to[0] === r && m.to[1] === c);
            if (move) {
                // Handle promotion: pick first (queen) unless UI overrides
                // Promotion dialog is handled in ui.js; here just call onMove
                const promoMoves = this.legalTargets.filter(m => m.to[0] === r && m.to[1] === c && m.promotion);
                if (promoMoves.length > 0) {
                    this._clearSelection();
                    this.onMove(promoMoves, true); // signal promotion needed
                    return;
                }
                this._clearSelection();
                this.onMove(move, false);
                return;
            }

            // Clicked same square: deselect
            if (r === sr && c === sc) {
                this._clearSelection();
                this.render(gs);
                return;
            }
        }

        // Try to select a piece of current player's color
        const piece = gs.board[r][c];
        if (piece && piece.color === gs.turn) {
            this.selected = [r, c];
            this.legalTargets = getLegalMoves(gs.board, r, c, gs);
            this.render(gs);
        }
    }

    _clearSelection() {
        this.selected = null;
        this.legalTargets = [];
    }

    setInteractive(val) {
        this.interactive = val;
    }

    flip() {
        this.flipped = !this.flipped;
        this._clearSelection();
        if (this.gameState) this.render(this.gameState);
    }

    setLastMove(move) {
        this.lastMove = move ? { from: move.from, to: move.to } : null;
    }
}
