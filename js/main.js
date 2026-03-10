// ============================================================
// main.js — Entry point: wires everything together
// ============================================================

import { GameState } from './game.js';
import { BoardRenderer } from './board.js';
import { UI } from './ui.js';
import { getBestMove } from './ai.js';
import { COLOR } from './pieces.js';
import { isInCheck } from './moves.js';

// ---- State ----
let gs = new GameState();
let ui = new UI();
let aiColor = COLOR.BLACK; // AI plays Black by default
let aiEnabled = true;
let aiDepth = 3;
let pendingPromoMoves = null;

// ---- Board renderer ----
const boardContainer = document.getElementById('board');
const renderer = new BoardRenderer(boardContainer, handleMove);

// ---- Initial render ----
renderer.render(gs);
ui.update(gs);

// ---- Move handler ----
function handleMove(move, isPromotion) {
    if (isPromotion) {
        // move is an array of promotion moves; ask the user to pick
        pendingPromoMoves = move;
        const promoColor = gs.turn;
        ui.showPromotion(promoColor, (chosenType) => {
            const chosenMove = pendingPromoMoves.find(m => m.promotion === chosenType);
            pendingPromoMoves = null;
            if (chosenMove) executeMove(chosenMove);
        });
        return;
    }
    executeMove(move);
}

function executeMove(move) {
    const hadCapture = !!gs.board[move.to[0]][move.to[1]] || move.enPassant;
    gs.makeMove(move);
    renderer.setLastMove(move);
    renderer.render(gs);
    ui.update(gs);

    // Sound
    if (gs.isGameOver()) {
        ui.playSound('end');
    } else if (isInCheck(gs.board, gs.turn, gs)) {
        ui.playSound('check');
    } else if (hadCapture) {
        ui.playSound('capture');
    } else {
        ui.playSound('move');
    }

    if (gs.isGameOver()) {
        renderer.setInteractive(false);
        ui.showGameOver(gs);
        return;
    }

    // Trigger AI if it's AI's turn
    if (aiEnabled && gs.turn === aiColor) {
        renderer.setInteractive(false);
        document.getElementById('ai-thinking').classList.add('visible');
        setTimeout(() => {
            const best = getBestMove(gs, aiDepth);
            document.getElementById('ai-thinking').classList.remove('visible');
            if (best) {
                executeMove(best);
            }
            renderer.setInteractive(true);
        }, 50);
    }
}

// ---- Controls ----
document.getElementById('btn-new-game').addEventListener('click', () => {
    gs.reset();
    renderer.setLastMove(null);
    renderer._clearSelection();
    renderer.setInteractive(true);
    ui.hideGameOver();
    renderer.render(gs);
    ui.update(gs);
});

document.getElementById('btn-undo').addEventListener('click', () => {
    if (gs.isGameOver()) return;
    // Undo twice if playing against AI
    gs.undoMove();
    if (aiEnabled && gs.history.length > 0) gs.undoMove();
    renderer.setLastMove(gs.history.length > 0 ? gs.history[gs.history.length - 1].move : null);
    renderer.render(gs);
    ui.update(gs);
});

document.getElementById('btn-flip').addEventListener('click', () => {
    renderer.flip();
});

// AI toggle
document.getElementById('toggle-ai').addEventListener('change', (e) => {
    aiEnabled = e.target.checked;
});

// Difficulty selector
document.getElementById('difficulty').addEventListener('change', (e) => {
    const val = e.target.value;
    aiDepth = val === 'easy' ? 1 : val === 'medium' ? 2 : 3;
});

// AI color selector
document.getElementById('ai-color').addEventListener('change', (e) => {
    aiColor = e.target.value;
    gs.reset();
    renderer.setLastMove(null);
    renderer.setInteractive(true);
    renderer.render(gs);
    ui.update(gs);

    // If AI goes first (white), trigger it
    if (aiEnabled && gs.turn === aiColor) {
        renderer.setInteractive(false);
        document.getElementById('ai-thinking').classList.add('visible');
        setTimeout(() => {
            const best = getBestMove(gs, aiDepth);
            document.getElementById('ai-thinking').classList.remove('visible');
            if (best) executeMove(best);
            renderer.setInteractive(true);
        }, 100);
    }
});

// Game over modal "play again" button
document.getElementById('btn-play-again').addEventListener('click', () => {
    ui.hideGameOver();
    gs.reset();
    renderer.setLastMove(null);
    renderer._clearSelection();
    renderer.setInteractive(true);
    renderer.render(gs);
    ui.update(gs);
});
