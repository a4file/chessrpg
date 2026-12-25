// 체스 게임 핵심 로직
// - 반응형 보드(모바일 360px~), 터치 선택/이동 피드백
// - 로컬 AI(LocalAI) 사용: 외부 CDN/네트워크 불필요
// - 앱인토스 연동 훅(TossAdapter): 전면형/보상형 광고, 리더보드 점수 제출

const PIECES = {
    'wK': '♔', 'wQ': '♕', 'wR': '♖', 'wB': '♗', 'wN': '♘', 'wP': '♙',
    'bK': '♚', 'bQ': '♛', 'bR': '♜', 'bB': '♝', 'bN': '♞', 'bP': '♟'
};

const PIECE_NAMES_KO = { K: '킹', Q: '퀸', R: '룩', B: '비숍', N: '나이트', P: '폰' };
const FILE_NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const AI_DIFFICULTY_PRESETS = {
    '1': { depth: 1, randomness: 0.45, timeLimitMs: 400 },
    '2': { depth: 2, randomness: 0.12, timeLimitMs: 700 },
    '3': { depth: 3, randomness: 0, timeLimitMs: 1200 }
};

let chessGame = null;
let gameInitAttempts = 0;

// 간단한 토스트 메시지 (없으면 만들어서 사용)
function showToast(message, duration) {
    let el = document.getElementById('toast');
    if (!el) {
        el = document.createElement('div');
        el.id = 'toast';
        el.className = 'toast';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove('show'), duration || 2200);
}
window.showToast = window.showToast || showToast;

// 게임 초기화
function initializeGame() {
    const chessboardEl = document.getElementById('chessboard');
    if (!chessboardEl) {
        if (gameInitAttempts++ < 20) setTimeout(initializeGame, 100); // 재시도
        else console.error('chessboard element not found');
        return;
    }

    try {
        chessGame = new ChessGame();
        window.chessGame = chessGame; // 디버그/자동화 테스트용
        console.log('ChessGame initialized');
    } catch (error) {
        console.error('Failed to initialize ChessGame:', error);
    }
}

// DOMContentLoaded 또는 즉시 실행
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeGame);
} else {
    initializeGame();
}

class ChessGame {
    constructor() {
        this.board = this.createInitialBoard();
        this.currentPlayer = 'w';
        this.selectedSquare = null;
        this.possibleMoves = [];
        this.gameMode = this.getGameMode();
        this.gameOver = false;
        this.aiPlayer = this.determineAIPlayer(); // AI 플레이어 결정
        this.aiEnabled = this.determineAIEnabled(); // AI 활성화 여부
        this.playerColor = this.determinePlayerColor(); // 플레이어 색상 결정
        this.boardFlipped = false;
        this.lastMove = null;
        this.castlingRights = { wK: true, wQ: true, bK: true, bQ: true };
        this.enPassantTarget = null;
        this.moveHistory = []; // 무르기용 스냅샷
        this.hintMove = null; // 힌트 강조 표시
        this.aiThinking = false;
        this.aiRequestId = 0;
        this.difficulty = this.getAIDifficultySettings();
        this.currentLevelId = window.currentLevelId || null;
        const resetBtnEl = document.getElementById('reset-btn');
        this.resetLabel = resetBtnEl ? resetBtnEl.textContent : '다시 시작';

        // 던전 레벨 보드가 있으면 사용
        if (window.dungeonLevelBoard) {
            this.board = JSON.parse(JSON.stringify(window.dungeonLevelBoard));
        }

        if (this.gameMode === 'dungeon') this.playerColor = 'w';

        this.renderBoard();
        this.setupEventListeners();
        this.updateCustomButton();
        this.updatePlayerLabels();
        this.updateGameStatus();

        // AI가 백색(선공)인 경우 첫 수를 둔다 (기존: ai-white 선택 시 게임이 멈추던 문제 수정)
        if (this.aiEnabled && this.currentPlayer === this.aiPlayer) {
            this.scheduleAIMove(600);
        }

        console.log('ChessGame initialized:', {
            gameMode: this.gameMode,
            aiEnabled: this.aiEnabled,
            aiPlayer: this.aiPlayer,
            playerColor: this.playerColor,
            currentPlayer: this.currentPlayer
        });
    }

    getGameMode() {
        if (typeof window.getGameModeFromURL === 'function') {
            return window.getGameModeFromURL();
        }
        return 'practice';
    }

    // AI 플레이어 결정
    determineAIPlayer() {
        if (this.gameMode === 'dungeon' || this.gameMode === 'puzzle') {
            return 'b'; // 던전/퍼즐: 항상 흑색
        }

        const selectEl = document.getElementById('game-mode-select');
        if (!selectEl) return null;

        const mode = selectEl.value;
        if (mode === 'ai-black') return 'b';
        if (mode === 'ai-white') return 'w';
        return null; // 2인 플레이
    }

    // AI 활성화 여부 결정
    determineAIEnabled() {
        if (this.gameMode === 'dungeon' || this.gameMode === 'puzzle') {
            return true; // 던전/퍼즐: 항상 AI 활성화
        }

        const selectEl = document.getElementById('game-mode-select');
        if (!selectEl) return false;

        const mode = selectEl.value;
        return mode === 'ai-black' || mode === 'ai-white';
    }

    // 플레이어 색상 결정 (내 기물이 항상 아래쪽에 보이도록)
    determinePlayerColor() {
        if (this.gameMode === 'dungeon' || this.gameMode === 'puzzle') {
            return 'w';
        }

        const selectEl = document.getElementById('game-mode-select');
        if (!selectEl) return 'w';

        const mode = selectEl.value;
        if (mode === 'ai-white') return 'b'; // AI가 백색이면 플레이어는 흑색
        return 'w';
    }

    // AI 난이도 설정 (탐색 깊이·실수 확률)
    getAIDifficultySettings() {
        const selectEl = document.getElementById('ai-difficulty');
        const value = selectEl ? selectEl.value : '2';
        if (value === 'custom') {
            try {
                const saved = JSON.parse(localStorage.getItem('customAISettings') || '{}');
                const depth = Math.min(4, Math.max(1, parseInt(saved.depth, 10) || 2));
                const percent = Math.min(60, Math.max(0, Number(saved.randomnessPercent) || 0));
                return { depth: depth, randomness: percent / 100, timeLimitMs: 1500, custom: true };
            } catch (e) {
                return Object.assign({}, AI_DIFFICULTY_PRESETS['2'], { custom: true });
            }
        }
        return Object.assign({}, AI_DIFFICULTY_PRESETS[value] || AI_DIFFICULTY_PRESETS['2']);
    }

    createInitialBoard() {
        const board = Array(8).fill(null).map(() => Array(8).fill(null));

        // 기본 체스 보드 설정
        board[7] = ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'];
        board[6] = Array(8).fill('wP');
        board[1] = Array(8).fill('bP');
        board[0] = ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'];

        // 메인 화면 '내 기물'에서 저장한 백색 배치를 반영 (일반 기물만 허용)
        try {
            const setup = JSON.parse(localStorage.getItem('pieceSetup') || 'null');
            if (setup && Array.isArray(setup[0])) {
                const backRank = ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'];
                for (let col = 0; col < 8; col++) {
                    const back = setup[0][col];
                    board[7][col] = (back && /^w[KQRBNP]$/.test(back)) ? back : backRank[col];
                    if (Array.isArray(setup[1])) {
                        const pawn = setup[1][col];
                        board[6][col] = (pawn && /^w[KQRBNP]$/.test(pawn)) ? pawn : 'wP';
                    }
                }
            }
        } catch (e) { /* 저장된 배치가 깨져 있으면 기본 배치 사용 */ }

        return board;
    }

    renderBoard() {
        const chessboardEl = document.getElementById('chessboard');
        if (!chessboardEl) return;

        const shouldFlip = this.playerColor === 'b';
        const fragment = document.createDocumentFragment();

        for (let displayRow = 0; displayRow < 8; displayRow++) {
            for (let displayCol = 0; displayCol < 8; displayCol++) {
                const actualRow = shouldFlip ? 7 - displayRow : displayRow;
                const actualCol = shouldFlip ? 7 - displayCol : displayCol;

                const square = document.createElement('div');
                square.className = 'square ' + ((displayRow + displayCol) % 2 === 0 ? 'light' : 'dark');
                square.dataset.row = actualRow;
                square.dataset.col = actualCol;

                const piece = this.board[actualRow][actualCol];
                if (piece) {
                    square.textContent = PIECES[piece] || '';
                    square.classList.add(piece[0] === 'w' ? 'piece-white' : 'piece-black');
                }
                square.setAttribute('role', 'button');
                square.setAttribute('aria-label',
                    FILE_NAMES[actualCol] + (8 - actualRow) + ' ' +
                    (piece ? (piece[0] === 'w' ? '백색 ' : '흑색 ') + (PIECE_NAMES_KO[piece[1]] || '기물') : '빈 칸'));

                // 마지막 이동 강조
                if (this.lastMove &&
                    ((this.lastMove.fromRow === actualRow && this.lastMove.fromCol === actualCol) ||
                     (this.lastMove.toRow === actualRow && this.lastMove.toCol === actualCol))) {
                    square.classList.add('last-move');
                }

                // 힌트 강조
                if (this.hintMove) {
                    if (this.hintMove.from.row === actualRow && this.hintMove.from.col === actualCol) square.classList.add('hint-from');
                    if (this.hintMove.to.row === actualRow && this.hintMove.to.col === actualCol) square.classList.add('hint-to');
                }

                // 선택된 칸 표시
                if (this.selectedSquare && this.selectedSquare.row === actualRow && this.selectedSquare.col === actualCol) {
                    square.classList.add('selected');
                }

                // 이동 가능한 칸 표시 (잡는 수는 possible-capture)
                const possible = this.possibleMoves.find(move => move.row === actualRow && move.col === actualCol);
                if (possible) {
                    square.classList.add('possible-move');
                    if (piece || possible.enPassant) square.classList.add('possible-capture');
                }

                square.addEventListener('click', () => this.handleSquareClick(actualRow, actualCol));
                fragment.appendChild(square);
            }
        }

        chessboardEl.innerHTML = '';
        chessboardEl.appendChild(fragment);
        chessboardEl.classList.toggle('flipped', shouldFlip);
        chessboardEl.dataset.turn = this.currentPlayer;
    }

    // 지금 기물을 움직일 수 있는 색
    activeColor() {
        return this.aiEnabled ? this.playerColor : this.currentPlayer;
    }

    handleSquareClick(row, col) {
        if (this.gameOver || this.aiThinking) return;
        // AI 턴이면 클릭 무시
        if (this.aiEnabled && this.currentPlayer === this.aiPlayer) return;

        const active = this.activeColor();
        const piece = this.board[row][col];

        if (this.selectedSquare) {
            const sel = this.selectedSquare;
            if (sel.row === row && sel.col === col) {
                // 같은 칸을 다시 누르면 선택 해제
                this.selectedSquare = null;
                this.possibleMoves = [];
                this.renderBoard();
                return;
            }
            if (this.isValidMove(sel.row, sel.col, row, col)) {
                this.hintMove = null;
                this.selectedSquare = null;
                this.possibleMoves = [];
                this.movePiece(sel.row, sel.col, row, col);
                this.renderBoard();
                return;
            }
            // 다른 내 기물 선택 (아니면 선택 해제)
            if (piece && piece[0] === active) {
                this.selectedSquare = { row, col, piece };
                this.updatePossibleMoves();
            } else {
                this.selectedSquare = null;
                this.possibleMoves = [];
            }
            this.renderBoard();
        } else if (piece && piece[0] === active) {
            this.selectedSquare = { row, col, piece };
            this.updatePossibleMoves();
            this.renderBoard();
        }
    }

    updatePossibleMoves() {
        this.possibleMoves = [];
        if (!this.selectedSquare) return;

        const { row, col, piece } = this.selectedSquare;

        if (typeof getPieceMoves !== 'undefined') {
            this.possibleMoves = getPieceMoves(
                this.board,
                row,
                col,
                piece,
                this.castlingRights,
                this.enPassantTarget
            );
        } else {
            for (let i = 0; i < 8; i++) {
                for (let j = 0; j < 8; j++) {
                    if (this.isValidMove(row, col, i, j)) {
                        this.possibleMoves.push({ row: i, col: j });
                    }
                }
            }
        }
    }

    isValidMove(fromRow, fromCol, toRow, toCol) {
        const piece = this.board[fromRow] && this.board[fromRow][fromCol];
        if (!piece) return false;

        if (typeof getPieceMoves !== 'undefined') {
            const possibleMoves = getPieceMoves(
                this.board,
                fromRow,
                fromCol,
                piece,
                this.castlingRights,
                this.enPassantTarget
            );
            return possibleMoves.some(move => move.row === toRow && move.col === toCol);
        }

        // 체스 규칙이 없으면 기본 검증만
        const target = this.board[toRow][toCol];
        if (target && target[0] === piece[0]) return false;
        return true;
    }

    movePiece(fromRow, fromCol, toRow, toCol) {
        if (this.gameOver) return false;

        const piece = this.board[fromRow] && this.board[fromRow][fromCol];
        if (!piece) return false;

        // 던전 모드: 플레이어는 백색만, AI는 흑색만 이동 가능
        if (this.gameMode === 'dungeon') {
            const expectedColor = this.currentPlayer === 'w' ? 'w' : 'b';
            if (piece[0] !== expectedColor) {
                console.log(`Dungeon mode: expected ${expectedColor} but got ${piece[0]}, currentPlayer: ${this.currentPlayer}`);
                return false;
            }
        }

        let moveInfo = null;
        if (typeof getPieceMoves !== 'undefined') {
            const possibleMoves = getPieceMoves(
                this.board, fromRow, fromCol, piece,
                this.castlingRights, this.enPassantTarget
            );
            moveInfo = possibleMoves.find(m => m.row === toRow && m.col === toCol);
            if (!moveInfo) return false;
        } else {
            const fallbackTarget = this.board[toRow][toCol];
            if (fallbackTarget && fallbackTarget[0] === piece[0]) return false;
        }

        // 무르기용 스냅샷 저장
        this.moveHistory.push({
            board: this.board.map(r => r.slice()),
            currentPlayer: this.currentPlayer,
            castlingRights: Object.assign({}, this.castlingRights),
            enPassantTarget: this.enPassantTarget ? Object.assign({}, this.enPassantTarget) : null,
            lastMove: this.lastMove ? Object.assign({}, this.lastMove) : null
        });

        // 앙파상 처리
        if (moveInfo && moveInfo.enPassant) {
            const capturedRow = piece[0] === 'w' ? toRow + 1 : toRow - 1;
            this.board[capturedRow][toCol] = null;
        }

        // 캐슬링 처리
        if (moveInfo && moveInfo.castling) {
            const kingRow = piece[0] === 'w' ? 7 : 0;
            if (moveInfo.castling === 'king') {
                this.board[kingRow][5] = this.board[kingRow][7];
                this.board[kingRow][7] = null;
            } else if (moveInfo.castling === 'queen') {
                this.board[kingRow][3] = this.board[kingRow][0];
                this.board[kingRow][0] = null;
            }
        }

        const captured = this.board[toRow][toCol];

        // 이동 애니메이션 (시각적 피드백)
        this.animatePieceMove(fromRow, fromCol, toRow, toCol);

        // 효과음 재생
        if (typeof playMoveSound !== 'undefined') {
            playMoveSound(captured);
        } else if (typeof playButtonSound !== 'undefined') {
            playButtonSound();
        }

        this.board[fromRow][fromCol] = null;
        this.board[toRow][toCol] = piece;

        // 폰 승급 처리 (기본: 퀸)
        if (typeof checkPromotion !== 'undefined' && checkPromotion(toRow, piece)) {
            this.board[toRow][toCol] = piece[0] + 'Q';
        }

        // 캐슬링 권한 업데이트
        if (piece[1] === 'K') {
            this.castlingRights[piece[0] + 'K'] = false;
            this.castlingRights[piece[0] + 'Q'] = false;
        } else if (piece[1] === 'R') {
            if (fromRow === (piece[0] === 'w' ? 7 : 0)) {
                if (fromCol === 0) this.castlingRights[piece[0] + 'Q'] = false;
                if (fromCol === 7) this.castlingRights[piece[0] + 'K'] = false;
            }
        }
        if (captured && captured[1] === 'R') {
            const opponentHome = captured[0] === 'w' ? 7 : 0;
            if (toRow === opponentHome) {
                if (toCol === 0) this.castlingRights[captured[0] + 'Q'] = false;
                if (toCol === 7) this.castlingRights[captured[0] + 'K'] = false;
            }
        }

        // 앙파상 타겟 설정
        if (typeof calculateEnPassantTarget !== 'undefined') {
            this.enPassantTarget = calculateEnPassantTarget(
                this.board, fromRow, fromCol, toRow, toCol, piece
            );
        } else {
            this.enPassantTarget = null;
        }

        // 이전 이동 저장
        this.lastMove = { fromRow, fromCol, toRow, toCol, piece };

        // 승패 조건 체크
        this.checkGameEnd();

        if (this.gameOver) {
            this.updateGameStatus();
            return true;
        }

        // 턴 전환 (모든 모드 공통: 백 ↔ 흑)
        this.currentPlayer = this.currentPlayer === 'w' ? 'b' : 'w';

        // AI 턴이면 AI 이동 예약
        if (this.aiEnabled && this.currentPlayer === this.aiPlayer) {
            console.log('Player moved, triggering AI move');
            this.scheduleAIMove(450);
        }

        this.updateGameStatus();
        return true;
    }

    // AI 차례 예약 (중복 예약 방지용 requestId)
    scheduleAIMove(delay) {
        if (!this.aiEnabled || this.gameOver) return;
        const requestId = ++this.aiRequestId;
        this.aiThinking = true;
        this.updateGameStatus();

        setTimeout(async () => {
            if (requestId !== this.aiRequestId) return;
            try {
                await this.makeAIMove();
            } finally {
                if (requestId === this.aiRequestId) {
                    this.aiThinking = false;
                    this.updateGameStatus();
                }
            }
        }, delay || 450);
    }

    // 승패 체크
    checkGameEnd() {
        let whitePieces = [];
        let blackPieces = [];

        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                const piece = this.board[i][j];
                if (piece) {
                    if (piece[0] === 'w') whitePieces.push(piece);
                    else if (piece[0] === 'b') blackPieces.push(piece);
                }
            }
        }

        const isDungeonMode = this.gameMode === 'dungeon';

        if (isDungeonMode) {
            // 플레이어(백색): 말이 하나도 없으면 패배
            if (whitePieces.length === 0) {
                this.gameOver = true;
                this.showGameEnd('패배', '모든 말이 잡혔습니다.');
                return;
            }
            // 적(흑색): 말이 하나도 없으면 승리
            if (blackPieces.length === 0) {
                this.gameOver = true;
                this.showGameEnd('승리', '적의 모든 말을 제거했습니다!');
                return;
            }
        } else {
            const whiteNonKing = whitePieces.filter(p => p[1] !== 'K');
            if (whiteNonKing.length === 0 && whitePieces.length > 0) {
                this.gameOver = true;
                this.showGameEnd('패배', '킹 외에 다른 말이 없습니다.');
                return;
            }

            const blackNonKing = blackPieces.filter(p => p[1] !== 'K');
            if (blackNonKing.length === 0 && blackPieces.length > 0) {
                this.gameOver = true;
                this.showGameEnd('승리', '적의 모든 말을 제거했습니다!');
                return;
            }

            if (whitePieces.filter(p => p[1] === 'K').length === 0) {
                this.gameOver = true;
                this.showGameEnd('패배', '킹이 잡혔습니다.');
                return;
            }

            if (blackPieces.filter(p => p[1] === 'K').length === 0) {
                this.gameOver = true;
                this.showGameEnd('승리', '적의 킹을 잡았습니다!');
                return;
            }
        }
    }

    // 승리 보상 골드
    getWinReward() {
        if (this.gameMode === 'dungeon') {
            const levelId = this.currentLevelId || window.currentLevelId || localStorage.getItem('currentPlayingLevel');
            const level = (window.DungeonData && DungeonData.getLevel) ? DungeonData.getLevel(levelId) : null;
            const difficulty = level ? (parseInt(level.difficulty, 10) || 2) : 2;
            return difficulty * 100; // 1단계: 100골드, 2단계: 200골드, 3단계: 300골드
        }
        const selectEl = document.getElementById('ai-difficulty');
        const rewards = { '1': 50, '2': 100, '3': 200 };
        return rewards[selectEl ? selectEl.value : '2'] || 100;
    }

    awardGold(amount) {
        if (!amount) return 0;
        let current = parseInt(localStorage.getItem('gameGold') || '1000', 10);
        if (!isFinite(current)) current = 1000;
        const next = Math.max(0, current + amount);
        try { localStorage.setItem('gameGold', String(next)); } catch (e) { /* ignore */ }
        if (typeof GameData !== 'undefined' && GameData) GameData.gold = next;
        return next;
    }

    submitScoreToLeaderboard() {
        const gold = parseInt(localStorage.getItem('gameGold') || '1000', 10) || 0;
        if (window.TossAdapter && TossAdapter.leaderboard && typeof TossAdapter.leaderboard.submitScore === 'function') {
            TossAdapter.leaderboard.submitScore(gold, { source: this.gameMode }).then(result => {
                if (result && result.mock) console.log('[TossAdapter] mock leaderboard score:', result.score);
            }).catch(() => {});
        }
    }

    showGameEnd(result, message) {
        const statusEl = document.getElementById('game-status');
        let goldReward = 0;

        if (result === '승리') {
            goldReward = this.getWinReward();
        }

        if (statusEl) {
            const color = result === '승리' ? '#27ae60' : '#e74c3c';
            let extra = '';
            if (goldReward > 0) {
                extra += ` <span style="color:#ffd700">+${goldReward}🪙</span>`;
            }
            if (result === '패배' && this.moveHistory.length) {
                extra += `<div class="revive-wrap"><button id="revive-btn" class="revive-btn" type="button">🎬 광고 보고 한 번 더</button></div>`;
            }
            statusEl.innerHTML = `<div class="game-end-banner" style="padding: 12px; background: ${color}; color: white; border-radius: 10px; text-align: center; font-size: 1.05em; font-weight: bold;">${result}: ${message}${extra}</div>`;
        }

        const resetBtn = document.getElementById('reset-btn');
        if (resetBtn) resetBtn.textContent = '다음 판 시작';

        const reviveBtn = document.getElementById('revive-btn');
        if (reviveBtn) reviveBtn.addEventListener('click', () => this.reviveWithAd());

        if (result === '승리') {
            if (goldReward > 0) this.awardGold(goldReward);
            this.submitScoreToLeaderboard();
            if (typeof playVictorySound !== 'undefined') playVictorySound();
            if (this.gameMode === 'dungeon') this.showVictoryModal(goldReward);
        }
    }

    // 던전 승리 모달 표시
    showVictoryModal(goldReward) {
        const levelId = this.currentLevelId || window.currentLevelId || localStorage.getItem('currentPlayingLevel');
        const level = (window.DungeonData && DungeonData.getLevel) ? DungeonData.getLevel(levelId) : null;

        // 레벨 완료 처리 (dungeon.html에서도 동작하도록 공용 저장소 사용)
        if (levelId) {
            if (window.DungeonData && DungeonData.completeLevel) {
                DungeonData.completeLevel(levelId);
            } else if (typeof completeLevel === 'function') {
                completeLevel(levelId);
            }
        }

        const reward = (typeof goldReward === 'number') ? goldReward : (level ? (level.difficulty || 2) * 100 : 200);
        const levelName = (level && level.name) ? level.name : '레벨';

        const modal = document.getElementById('victory-modal');
        const rewardEl = document.getElementById('victory-reward');
        if (modal && rewardEl) {
            rewardEl.innerHTML = `
                <div class="reward-item">
                    <span class="reward-icon">🪙</span>
                    <span class="reward-text">+${reward} 골드 획득!</span>
                </div>
                <div class="victory-message">${levelName} 완료!</div>
            `;
            modal.style.display = 'flex';
            if (levelId) window.currentLevelId = levelId;
        }
    }

    // AI 이동 생성 (로컬 엔진 → 실패 시 랜덤)
    async makeAIMove() {
        if (this.gameOver || this.currentPlayer !== this.aiPlayer) {
            console.log('AI move skipped:', { gameOver: this.gameOver, currentPlayer: this.currentPlayer, aiPlayer: this.aiPlayer });
            return;
        }

        try {
            if (typeof LocalAI !== 'undefined' && typeof LocalAI.getBestMove === 'function') {
                const settings = Object.assign({}, this.difficulty, {
                    castlingRights: this.castlingRights,
                    enPassantTarget: this.enPassantTarget
                });
                const move = await LocalAI.getBestMove(this.board, this.aiPlayer, settings);
                if (move && move.from && move.to) {
                    if (this.isValidAIMove(move.from.row, move.from.col, move.to.row, move.to.col)) {
                        this.movePiece(move.from.row, move.from.col, move.to.row, move.to.col);
                        this.renderBoard();
                        return;
                    }
                    console.log('LocalAI move invalid, falling back to random');
                }
            }
        } catch (error) {
            console.error('AI move error:', error);
        }

        this.makeRandomAIMove();
    }

    // 랜덤 AI 이동 (체스 규칙 사용)
    makeRandomAIMove() {
        if (this.gameOver || this.currentPlayer !== this.aiPlayer) return;

        const aiColor = this.aiPlayer;
        const aiPieces = [];
        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                if (this.board[i][j] && this.board[i][j][0] === aiColor) {
                    aiPieces.push({ row: i, col: j, piece: this.board[i][j] });
                }
            }
        }

        if (aiPieces.length === 0) {
            console.log('AI: No pieces found for color', aiColor);
            return;
        }

        const allPossibleMoves = [];
        for (const { row, col, piece } of aiPieces) {
            let pieceMoves = [];
            if (typeof getPieceMoves !== 'undefined') {
                pieceMoves = getPieceMoves(
                    this.board, row, col, piece,
                    this.castlingRights, this.enPassantTarget
                );
            } else {
                pieceMoves = this.getSimpleMovesForPiece(row, col, piece);
            }
            for (const move of pieceMoves) {
                allPossibleMoves.push({ fromRow: row, fromCol: col, toRow: move.row, toCol: move.col });
            }
        }

        if (allPossibleMoves.length > 0) {
            const randomMove = allPossibleMoves[Math.floor(Math.random() * allPossibleMoves.length)];
            console.log(`AI moving from (${randomMove.fromRow},${randomMove.fromCol}) to (${randomMove.toRow},${randomMove.toCol})`);
            this.movePiece(randomMove.fromRow, randomMove.fromCol, randomMove.toRow, randomMove.toCol);
            this.renderBoard();
        } else {
            console.log('AI: Could not find valid move');
        }
    }

    // 간단한 이동 (체스 규칙이 없을 때)
    getSimpleMovesForPiece(row, col, piece) {
        const moves = [];
        const directions = [
            [-1, -1], [-1, 0], [-1, 1],
            [0, -1],           [0, 1],
            [1, -1],  [1, 0],  [1, 1]
        ];

        for (let [dr, dc] of directions) {
            for (let distance = 1; distance <= 2; distance++) {
                const newRow = row + dr * distance;
                const newCol = col + dc * distance;

                if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
                    const target = this.board[newRow][newCol];
                    if (!target || target[0] !== piece[0]) {
                        moves.push({ row: newRow, col: newCol });
                    }
                }
            }
        }

        return moves;
    }

    isValidAIMove(fromRow, fromCol, toRow, toCol) {
        const piece = this.board[fromRow] && this.board[fromRow][fromCol];
        if (!piece || piece[0] !== this.aiPlayer) return false;

        const target = this.board[toRow] && this.board[toRow][toCol];
        if (target && target[0] === this.aiPlayer) return false;

        return this.isValidMove(fromRow, fromCol, toRow, toCol);
    }

    getPossibleMoves(row, col) {
        const moves = [];
        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                if (this.isValidMove(row, col, i, j)) {
                    moves.push({ row: i, col: j });
                }
            }
        }
        return moves;
    }

    updateGameStatus() {
        const turnEl = document.getElementById('current-turn');
        if (turnEl) {
            if (this.gameOver) {
                turnEl.textContent = '게임 종료';
            } else if (this.aiThinking) {
                turnEl.textContent = 'AI 생각 중…';
            } else if (this.aiEnabled) {
                turnEl.textContent = this.currentPlayer === this.playerColor ? '내 차례' : 'AI 차례';
            } else {
                turnEl.textContent = this.currentPlayer === 'w' ? '백색 차례' : '흑색 차례';
            }
        }

        // 현재 차례인 플레이어 카드 강조
        const meCard = document.querySelector('.player-me');
        const oppCard = document.querySelector('.player-opponent');
        if (meCard && oppCard) {
            const meColor = this.aiEnabled ? this.playerColor : 'w';
            meCard.classList.toggle('active', !this.gameOver && this.currentPlayer === meColor);
            oppCard.classList.toggle('active', !this.gameOver && this.currentPlayer !== meColor);
        }
    }

    updatePlayerLabels() {
        const meName = document.querySelector('.player-me .player-name');
        const oppCardName = document.querySelector('.player-opponent .player-name');
        const isTwoPlayer = !this.aiEnabled;

        if (meName) {
            if (isTwoPlayer) meName.textContent = '플레이어 1 (백색)';
            else meName.textContent = `나 (${this.playerColor === 'w' ? '백색' : '흑색'})`;
        }

        if (this.gameMode === 'practice') {
            const oppName = document.getElementById('opponent-name');
            const oppIcon = document.getElementById('opponent-icon');
            if (oppName) {
                oppName.textContent = isTwoPlayer
                    ? '플레이어 2 (흑색)'
                    : `AI 연습 상대 (${this.aiPlayer === 'w' ? '백색' : '흑색'})`;
            }
            if (oppIcon) oppIcon.textContent = isTwoPlayer ? '🎮' : '🤖';
        } else if (this.gameMode === 'versus' && oppCardName) {
            oppCardName.textContent = '플레이어 2 (흑색)';
        }
    }

    // 기물 이동 애니메이션
    animatePieceMove(fromRow, fromCol, toRow, toCol) {
        const chessboardEl = document.getElementById('chessboard');
        if (!chessboardEl) return;

        const squares = chessboardEl.querySelectorAll('.square');
        squares.forEach(square => {
            const sqRow = parseInt(square.dataset.row, 10);
            const sqCol = parseInt(square.dataset.col, 10);

            if (sqRow === fromRow && sqCol === fromCol) {
                square.style.transition = 'opacity 0.2s';
                square.style.opacity = '0.6';
            } else if (sqRow === toRow && sqCol === toCol) {
                square.style.transition = 'transform 0.2s';
                square.style.transform = 'scale(1.12)';
                setTimeout(() => { square.style.transform = 'scale(1)'; }, 200);
            }
        });

        setTimeout(() => {
            squares.forEach(square => {
                square.style.opacity = '';
                square.style.transform = '';
            });
        }, 300);
    }

    setupEventListeners() {
        // 요소가 페이지에 그대로 남아 있으므로 onclick/onchange 할당으로 중복 리스너를 피한다.
        const resetBtn = document.getElementById('reset-btn');
        if (resetBtn) {
            resetBtn.onclick = () => this.reset();
        }

        const hintBtn = document.getElementById('hint-btn');
        if (hintBtn) {
            if (this.aiEnabled) hintBtn.onclick = () => this.requestHint();
            else hintBtn.hidden = true;
        }

        const undoBtn = document.getElementById('undo-btn');
        if (undoBtn) undoBtn.onclick = () => this.requestUndo();

        const diffSelect = document.getElementById('ai-difficulty');
        if (diffSelect) {
            diffSelect.onchange = () => {
                this.difficulty = this.getAIDifficultySettings();
                this.updateCustomButton();
                if (diffSelect.value === 'custom') {
                    openCustomAISettings();
                } else {
                    showToast(`AI 난이도: ${this.getDifficultyLabel()}`);
                }
            };
        }

        const modeSelect = document.getElementById('game-mode-select');
        if (modeSelect) {
            modeSelect.onchange = () => {
                // 대전 상대 설정이 바뀌면 새 판으로 다시 시작
                this.aiRequestId++;
                this.gameOver = true;
                initializeGame();
                showToast('설정을 적용해 새 판을 시작합니다.');
            };
        }

        const customBtn = document.getElementById('custom-ai-btn');
        if (customBtn) customBtn.onclick = () => openCustomAISettings();
    }

    getDifficultyLabel() {
        const d = this.difficulty || {};
        if (d.custom) return `커스텀 (깊이 ${d.depth}, 실수 ${Math.round((d.randomness || 0) * 100)}%)`;
        if (d.depth >= 3) return '어려움';
        if (d.depth === 2) return '보통';
        return '쉬움';
    }

    updateCustomButton() {
        const selectEl = document.getElementById('ai-difficulty');
        const customBtn = document.getElementById('custom-ai-btn');
        if (!selectEl || !customBtn) return;
        customBtn.style.display = selectEl.value === 'custom' ? 'inline-block' : 'none';
    }

    squareName(row, col) {
        return FILE_NAMES[col] + (8 - row);
    }

    // 보상형 광고 요청 (웹/어댑터 없음 → mock 허용)
    async askRewardedAd(reason) {
        if (window.TossAdapter && TossAdapter.ads && typeof TossAdapter.ads.showRewarded === 'function') {
            try {
                const result = await TossAdapter.ads.showRewarded(reason);
                return result || { rewarded: false };
            } catch (e) {
                console.error('Rewarded ad error:', e);
                return { rewarded: false, error: true };
            }
        }
        return { rewarded: true, mock: true };
    }

    // 힌트: 보상형 광고 시청 후 최적 수를 강조 표시
    async requestHint() {
        if (this.gameOver || this.aiThinking) return;
        if (this.aiEnabled && this.currentPlayer !== this.playerColor) return;
        if (typeof LocalAI === 'undefined') {
            showToast('힌트를 계산할 수 없어요.');
            return;
        }
        const active = this.activeColor();
        const adResult = await this.askRewardedAd('hint');
        if (!adResult.rewarded) {
            showToast('지금은 광고를 볼 수 없어요. 잠시 후 다시 시도해 주세요.');
            return;
        }
        if (this.gameOver || this.aiThinking) return;

        showToast('💡 힌트를 찾는 중…', 800);
        const move = await LocalAI.getBestMove(this.board, active, {
            depth: 3,
            randomness: 0,
            timeLimitMs: 900,
            castlingRights: this.castlingRights,
            enPassantTarget: this.enPassantTarget
        });
        if (!move || !move.from || !move.to) {
            showToast('힌트를 찾지 못했어요.');
            return;
        }
        this.hintMove = move;
        this.renderBoard();
        showToast(`💡 힌트: ${this.squareName(move.from.row, move.from.col)} → ${this.squareName(move.to.row, move.to.col)}`, 3200);
    }

    // 무르기: 보상형 광고 시청 후 마지막 수 되돌리기
    async requestUndo() {
        if (this.aiThinking) {
            showToast('AI가 생각하는 중이에요.');
            return;
        }
        if (!this.moveHistory.length) {
            showToast('무를 수 있는 수가 없어요.');
            return;
        }
        const adResult = await this.askRewardedAd('undo');
        if (!adResult.rewarded) {
            showToast('지금은 광고를 볼 수 없어요. 잠시 후 다시 시도해 주세요.');
            return;
        }
        this.undoMoves('↩️ 한 수 되돌렸어요.');
    }

    // 패배 후 보상형 광고로 되돌아가기(재도전)
    async reviveWithAd() {
        if (!this.gameOver || !this.moveHistory.length) return;
        const adResult = await this.askRewardedAd('retry');
        if (!adResult.rewarded) {
            showToast('지금은 광고를 볼 수 없어요. 잠시 후 다시 시도해 주세요.');
            return;
        }
        this.undoMoves('🎬 광고 보상으로 한 번 더 도전합니다!');
    }

    undoMoves(message) {
        if (!this.moveHistory.length) return false;
        // AI 모드에서는 플레이어 차례로 돌아올 때까지(최대 2수) 되돌린다
        let pops = this.aiEnabled ? 2 : 1;
        while (pops-- > 0 && this.moveHistory.length) {
            const snap = this.moveHistory.pop();
            this.board = snap.board;
            this.castlingRights = snap.castlingRights;
            this.enPassantTarget = snap.enPassantTarget;
            this.lastMove = snap.lastMove;
            this.currentPlayer = snap.currentPlayer;
            if (this.aiEnabled && this.currentPlayer !== this.aiPlayer) break;
        }

        this.aiRequestId++; // 예약된 AI 이동 취소
        this.aiThinking = false;
        this.gameOver = false;
        this.selectedSquare = null;
        this.possibleMoves = [];
        this.hintMove = null;

        const statusEl = document.getElementById('game-status');
        if (statusEl) statusEl.innerHTML = '';
        const resetBtn = document.getElementById('reset-btn');
        if (resetBtn) resetBtn.textContent = '다시 시작';

        this.renderBoard();
        this.updateGameStatus();
        if (message) showToast(message);
        return true;
    }

    async reset(options) {
        const afterGameEnd = this.gameOver;
        // 판이 끝난 뒤 새 판을 시작할 때만 전면 광고 (중간 리셋에는 노출하지 않음)
        if (afterGameEnd && !(options && options.skipAd) && window.TossAdapter && TossAdapter.ads) {
            try { await TossAdapter.ads.showInterstitial('next-round'); } catch (e) { /* ignore */ }
        }

        this.aiRequestId++; // 예약된 AI 이동 취소
        this.aiThinking = false;
        this.board = window.dungeonLevelBoard ?
            JSON.parse(JSON.stringify(window.dungeonLevelBoard)) :
            this.createInitialBoard();
        this.currentPlayer = 'w';
        this.selectedSquare = null;
        this.possibleMoves = [];
        this.gameOver = false;
        this.lastMove = null;
        this.hintMove = null;
        this.moveHistory = [];
        this.castlingRights = { wK: true, wQ: true, bK: true, bQ: true };
        this.enPassantTarget = null;
        this.difficulty = this.getAIDifficultySettings();

        const statusEl = document.getElementById('game-status');
        if (statusEl) statusEl.innerHTML = '';
        const resetBtn = document.getElementById('reset-btn');
        if (resetBtn) resetBtn.textContent = this.resetLabel || '다시 시작';

        this.renderBoard();
        this.updateGameStatus();

        if (this.aiEnabled && this.currentPlayer === this.aiPlayer) {
            this.scheduleAIMove(500);
        }
    }
}

// ===== 커스텀 AI 설정 모달 (puzzle/practice/tournament 공용) =====
function openCustomAISettings() {
    const modal = document.getElementById('custom-ai-modal');
    const content = document.getElementById('custom-ai-content');
    if (!modal || !content) return;

    let saved = { depth: 2, randomnessPercent: 10 };
    try {
        saved = Object.assign(saved, JSON.parse(localStorage.getItem('customAISettings') || '{}'));
    } catch (e) { /* ignore */ }
    const depth = Math.min(4, Math.max(1, parseInt(saved.depth, 10) || 2));
    const percent = Math.min(60, Math.max(0, Number(saved.randomnessPercent) || 0));

    content.innerHTML = `
        <div class="custom-ai-form">
            <label for="custom-depth">탐색 깊이 (높을수록 똑똑해요)</label>
            <select id="custom-depth">
                ${[1, 2, 3, 4].map(d => `<option value="${d}" ${d === depth ? 'selected' : ''}>${d}단계${d === 1 ? ' (쉬움)' : d === 4 ? ' (매우 어려움 · 느릴 수 있음)' : ''}</option>`).join('')}
            </select>
            <label for="custom-random">실수 확률 (가끔 엉뚱한 수를 둬요)</label>
            <select id="custom-random">
                ${[0, 10, 20, 30, 45].map(p => `<option value="${p}" ${p === percent ? 'selected' : ''}>${p}%</option>`).join('')}
            </select>
            <div class="custom-ai-actions">
                <button id="custom-ai-save" type="button" class="btn-primary">저장</button>
                <button id="custom-ai-cancel" type="button" class="btn-secondary">취소</button>
            </div>
        </div>
    `;
    modal.style.display = 'flex';

    const saveBtn = content.querySelector('#custom-ai-save');
    const cancelBtn = content.querySelector('#custom-ai-cancel');
    if (saveBtn) {
        saveBtn.addEventListener('click', () => {
            const newDepth = parseInt(content.querySelector('#custom-depth').value, 10) || 2;
            const newPercent = parseInt(content.querySelector('#custom-random').value, 10) || 0;
            try {
                localStorage.setItem('customAISettings', JSON.stringify({ depth: newDepth, randomnessPercent: newPercent }));
            } catch (e) { /* ignore */ }
            if (window.chessGame) {
                window.chessGame.difficulty = window.chessGame.getAIDifficultySettings();
            }
            closeCustomAIModal();
            showToast(`커스텀 AI: 깊이 ${newDepth}, 실수 ${newPercent}%`);
        });
    }
    if (cancelBtn) cancelBtn.addEventListener('click', closeCustomAIModal);
}

function closeCustomAIModal() {
    const modal = document.getElementById('custom-ai-modal');
    if (modal) modal.style.display = 'none';
}

// 커스텀 AI 모달 바깥(배경)을 누르면 닫기
document.addEventListener('click', (event) => {
    if (event.target && event.target.id === 'custom-ai-modal') closeCustomAIModal();
});
