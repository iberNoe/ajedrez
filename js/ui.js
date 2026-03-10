// ============================================================
// ui.js — Sidebar panels, promotion dialog, game-over modal
// ============================================================

import { COLOR, TYPE, SYMBOLS, VALUES } from './pieces.js';

export class UI {
    constructor() {
        // Status bar
        this.statusEl = document.getElementById('status');
        this.turnIndicatorEl = document.getElementById('turn-indicator');
        this.turnColorEl = document.getElementById('turn-color');

        // Move history
        this.historyEl = document.getElementById('move-history');

        // Captured pieces
        this.capturedWhiteEl = document.getElementById('captured-white');
        this.capturedBlackEl = document.getElementById('captured-black');

        // Advantage bar
        this.advantageBarEl = document.getElementById('advantage-bar');
        this.advantageTextEl = document.getElementById('advantage-text');

        // Modals
        this.promotionModal = document.getElementById('promotion-modal');
        this.gameOverModal = document.getElementById('game-over-modal');
        this.gameOverTitle = document.getElementById('game-over-title');
        this.gameOverMsg = document.getElementById('game-over-msg');

        // Timers
        this.timerWhiteEl = document.getElementById('timer-white');
        this.timerBlackEl = document.getElementById('timer-black');
        this._timerInterval = null;
        this._times = { w: 0, b: 0 };
        this._timerRunning = false;

        // Check/checkmate sound toggle
        this._soundEnabled = true;
        this._setupSoundFeedback();
    }

    _setupSoundFeedback() {
        // Use AudioContext for simple beep sounds
        this._audioCtx = null;
        try {
            this._audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) { /* no audio */ }
    }

    playSound(type) {
        if (!this._audioCtx || !this._soundEnabled) return;
        const ctx = this._audioCtx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        switch (type) {
            case 'move': osc.frequency.value = 440; gain.gain.value = 0.05; break;
            case 'capture': osc.frequency.value = 220; gain.gain.value = 0.08; break;
            case 'check': osc.frequency.value = 880; gain.gain.value = 0.10; break;
            case 'end': osc.frequency.value = 330; gain.gain.value = 0.12; break;
        }

        const now = ctx.currentTime;
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
    }

    // ---- Turn indicator ----
    updateTurn(gs) {
        const color = gs.turn;
        if (gs.isGameOver()) {
            this.turnIndicatorEl.className = 'turn-dot';
            this.turnColorEl.textContent = 'Juego terminado';
            return;
        }
        this.turnIndicatorEl.className = 'turn-dot ' + (color === COLOR.WHITE ? 'white-turn' : 'black-turn');
        this.turnColorEl.textContent = color === COLOR.WHITE ? 'Turno: Blancas' : 'Turno: Negras';
    }

    // ---- Move history ----
    updateHistory(moveList) {
        if (!this.historyEl) return;
        this.historyEl.innerHTML = '';

        for (let i = 0; i < moveList.length; i += 2) {
            const num = Math.floor(i / 2) + 1;
            const row = document.createElement('div');
            row.className = 'history-row';

            const numEl = document.createElement('span');
            numEl.className = 'move-num';
            numEl.textContent = num + '.';

            const w = document.createElement('span');
            w.className = 'move-notation white-move';
            w.textContent = moveList[i] || '';

            const b = document.createElement('span');
            b.className = 'move-notation black-move';
            b.textContent = moveList[i + 1] || '';

            row.appendChild(numEl);
            row.appendChild(w);
            row.appendChild(b);
            this.historyEl.appendChild(row);
        }

        // Auto-scroll to bottom
        this.historyEl.scrollTop = this.historyEl.scrollHeight;
    }

    // ---- Captured pieces ----
    updateCaptured(captured) {
        const renderList = (list, el) => {
            // Sort by value descending
            const sorted = [...list].sort((a, b) => VALUES[b.type] - VALUES[a.type]);
            el.textContent = sorted.map(p => SYMBOLS[p.color + p.type]).join(' ') || '—';
        };
        if (this.capturedWhiteEl) renderList(captured.b, this.capturedWhiteEl); // pieces captured by white = black pieces gone
        if (this.capturedBlackEl) renderList(captured.w, this.capturedBlackEl); // pieces captured by black = white pieces gone
    }

    // ---- Material advantage bar ----
    updateAdvantage(gs) {
        if (!this.advantageBarEl) return;
        let score = 0;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = gs.board[r][c];
                if (!p || p.type === TYPE.KING) continue;
                score += p.color === COLOR.WHITE ? VALUES[p.type] : -VALUES[p.type];
            }
        }
        // Clamp to ±1500 and map to 0-100%
        const max = 1500;
        const clamped = Math.max(-max, Math.min(max, score));
        const pct = ((clamped + max) / (2 * max)) * 100;
        this.advantageBarEl.style.background =
            `linear-gradient(to right, #f0d9b5 ${pct}%, #b58863 ${pct}%)`;

        const diff = Math.abs(score) / 100;
        if (diff < 0.5) {
            this.advantageTextEl.textContent = 'Igualado';
        } else {
            const who = score > 0 ? '⬜' : '⬛';
            this.advantageTextEl.textContent = `${who} +${diff.toFixed(1)}`;
        }
    }

    // ---- Promotion dialog ----
    showPromotion(color, callback) {
        const types = [TYPE.QUEEN, TYPE.ROOK, TYPE.BISHOP, TYPE.KNIGHT];
        const container = this.promotionModal.querySelector('.promo-pieces');
        container.innerHTML = '';
        types.forEach(t => {
            const btn = document.createElement('button');
            btn.className = 'promo-btn';
            btn.textContent = SYMBOLS[color + t];
            btn.title = t.toUpperCase();
            btn.addEventListener('click', () => {
                this.hidePromotion();
                callback(t);
            });
            container.appendChild(btn);
        });
        this.promotionModal.classList.add('visible');
    }

    hidePromotion() {
        this.promotionModal.classList.remove('visible');
    }

    // ---- Game over modal ----
    showGameOver(gs) {
        let title = '', msg = '';
        if (gs.result === 'checkmate') {
            const winner = gs.winner === COLOR.WHITE ? 'Blancas' : 'Negras';
            title = `¡Jaque Mate!`;
            msg = `${winner} ganan la partida. 🏆`;
        } else if (gs.result === 'stalemate') {
            title = 'Ahogado';
            msg = 'Ningún jugador puede mover. ½-½';
        } else if (gs.result === 'draw') {
            title = 'Tablas';
            msg = 'La partida termina en empate.';
        }
        this.gameOverTitle.textContent = title;
        this.gameOverMsg.textContent = msg;
        setTimeout(() => this.gameOverModal.classList.add('visible'), 600);
        this.playSound('end');
    }

    hideGameOver() {
        this.gameOverModal.classList.remove('visible');
    }

    // ---- Timer ----
    startTimer(color) {
        this._timerRunning = true;
    }

    stopTimer() {
        this._timerRunning = false;
    }

    resetTimers() {
        this._times = { w: 0, b: 0 };
        clearInterval(this._timerInterval);
        this._updateTimerDisplay();
        this._timerInterval = setInterval(() => {
            // Timer counts up per color — simple version
        }, 1000);
    }

    _updateTimerDisplay() {
        const fmt = t => {
            const m = Math.floor(t / 60).toString().padStart(2, '0');
            const s = (t % 60).toString().padStart(2, '0');
            return `${m}:${s}`;
        };
        if (this.timerWhiteEl) this.timerWhiteEl.textContent = fmt(this._times.w);
        if (this.timerBlackEl) this.timerBlackEl.textContent = fmt(this._times.b);
    }

    // ---- Convenience full update ----
    update(gs) {
        this.updateTurn(gs);
        this.updateHistory(gs.moveList);
        this.updateCaptured(gs.captured);
        this.updateAdvantage(gs);
    }
}
