// 체스 게임 핵심 로직

const PIECES = {
    'wK': '♔', 'wQ': '♕', 'wR': '♖', 'wB': '♗', 'wN': '♘', 'wP': '♙',
    'bK': '♚', 'bQ': '♛', 'bR': '♜', 'bB': '♝', 'bN': '♞', 'bP': '♟'
};

let chessGame = null;

// 게임 초기화
function initializeGame() {
    const chessboardEl = document.getElementById('chessboard');
    if (!chessboardEl) {
        console.error('chessboard element not found');
        setTimeout(initializeGame, 100); // 재시도
        return;
    }

    try {
        chessGame = new ChessGame();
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

// 기본 ChessGame 클래스 (최소 구현)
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
        this.boardFlipped = false; // 보드 뒤집기 여부 (플레이어가 항상 아래에 보이도록)
        this.lastMove = null; // 앙파상 및 체크 체크용
        this.castlingRights = { wK: true, wQ: true, bK: true, bQ: true }; // 캐슬링 권한
        this.enPassantTarget = null; // 앙파상 타겟
        
        // 던전 레벨 보드가 있으면 사용
        if (window.dungeonLevelBoard) {
            this.board = JSON.parse(JSON.stringify(window.dungeonLevelBoard));
        }
        
        this.renderBoard();
        this.setupEventListeners();
        this.updateGameStatus();
        
        // AI 초기화 (던전 모드일 때)
        if (this.aiEnabled && typeof initStockfishEngine !== 'undefined') {
            initStockfishEngine();
        }
        
        // 디버깅: AI 활성화 상태 확인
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
    
    // 플레이어 색상 결정 (항상 아래쪽에 보이도록)
    determinePlayerColor() {
        if (this.gameMode === 'dungeon') {
            return 'w'; // 던전: 플레이어는 항상 백색
        }
        
        if (this.gameMode === 'puzzle') {
            return 'w'; // 퍼즐: 플레이어는 항상 백색
        }
        
        const selectEl = document.getElementById('game-mode-select');
        if (!selectEl) return 'w'; // 기본값: 백색
        
        const mode = selectEl.value;
        if (mode === 'ai-white') return 'b'; // AI가 백색이면 플레이어는 흑색
        return 'w'; // 기본값: 백색
    }
    
    createInitialBoard() {
        const board = Array(8).fill(null).map(() => Array(8).fill(null));
        
        // 기본 체스 보드 설정
        board[7] = ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'];
        board[6] = Array(8).fill('wP');
        board[1] = Array(8).fill('bP');
        board[0] = ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'];
        
        return board;
    }
    
    renderBoard() {
        const chessboardEl = document.getElementById('chessboard');
        if (!chessboardEl) return;
        
        chessboardEl.innerHTML = '';
        chessboardEl.style.display = 'grid';
        chessboardEl.style.gridTemplateColumns = 'repeat(8, 1fr)';
        chessboardEl.style.width = '640px';
        chessboardEl.style.height = '640px';
        chessboardEl.style.margin = '0 auto';
        chessboardEl.style.border = '5px solid #333';
        chessboardEl.style.boxShadow = '0 5px 20px rgba(0, 0, 0, 0.3)';
        
        // 플레이어가 흑색이면 보드를 뒤집어서 렌더링 (플레이어가 항상 아래쪽에 보이도록)
        const shouldFlip = this.playerColor === 'b';
        
        for (let displayRow = 0; displayRow < 8; displayRow++) {
            for (let displayCol = 0; displayCol < 8; displayCol++) {
                // 실제 보드 좌표 계산
                const actualRow = shouldFlip ? 7 - displayRow : displayRow;
                const actualCol = shouldFlip ? 7 - displayCol : displayCol;
                
                const square = document.createElement('div');
                square.className = 'square';
                square.classList.add((displayRow + displayCol) % 2 === 0 ? 'light' : 'dark');
                square.dataset.row = actualRow; // 실제 보드 좌표 저장
                square.dataset.col = actualCol;
                
                const piece = this.board[actualRow][actualCol];
                if (piece) {
                    square.textContent = PIECES[piece] || '';
                }
                
                // 선택된 칸 표시
                if (this.selectedSquare && this.selectedSquare.row === actualRow && this.selectedSquare.col === actualCol) {
                    square.classList.add('selected');
                }
                
                // 이동 가능한 칸 표시
                if (this.possibleMoves.some(move => move.row === actualRow && move.col === actualCol)) {
                    square.classList.add('possible-move');
                }
                
                square.onclick = () => this.handleSquareClick(actualRow, actualCol);
                chessboardEl.appendChild(square);
            }
        }
    }
    
    handleSquareClick(row, col) {
        // 플레이어 색상 결정
        const playerColor = this.playerColor || (this.gameMode === 'dungeon' ? 'w' : this.currentPlayer);
        
        // AI 턴이면 클릭 무시
        if (this.aiEnabled && this.currentPlayer === this.aiPlayer) {
            return;
        }
        
        const piece = this.board[row][col];
        
        if (this.selectedSquare) {
            // 이동 시도
            if (this.isValidMove(this.selectedSquare.row, this.selectedSquare.col, row, col)) {
                this.movePiece(this.selectedSquare.row, this.selectedSquare.col, row, col);
                this.selectedSquare = null;
                this.possibleMoves = [];
                this.renderBoard();
            } else {
                // 다른 기물 선택
                this.selectedSquare = piece && piece[0] === playerColor ? 
                    { row, col, piece } : null;
                this.updatePossibleMoves();
                this.renderBoard();
            }
        } else {
            // 기물 선택 (던전 모드에서는 백색만 선택 가능)
            if (piece && piece[0] === playerColor) {
                this.selectedSquare = { row, col, piece };
                this.updatePossibleMoves();
                this.renderBoard();
            }
        }
    }
    
    updatePossibleMoves() {
        this.possibleMoves = [];
        if (!this.selectedSquare) return;
        
        // 체스 규칙을 사용하여 이동 가능한 위치 계산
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
            // 폴백: 모든 칸 검사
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
        const piece = this.board[fromRow][fromCol];
        if (!piece) return false;
        
        // 체스 규칙을 사용하여 유효한 이동인지 확인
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
        if (this.gameOver) return;
        
        const piece = this.board[fromRow][fromCol];
        if (!piece) return;
        
        // 던전 모드: 플레이어는 백색만, AI는 흑색만 이동 가능
        if (this.gameMode === 'dungeon') {
            // 플레이어 턴이면 백색만, AI 턴이면 흑색만
            const expectedColor = this.currentPlayer === 'w' ? 'w' : 'b';
            if (piece[0] !== expectedColor) {
                console.log(`Dungeon mode: expected ${expectedColor} but got ${piece[0]}, currentPlayer: ${this.currentPlayer}`);
                return;
            }
        }
        
        // 이동 가능한 위치에서 이동 정보 가져오기 (캐슬링, 앙파상 등)
        let moveInfo = null;
        if (typeof getPieceMoves !== 'undefined') {
            const possibleMoves = getPieceMoves(
                this.board, fromRow, fromCol, piece, 
                this.castlingRights, this.enPassantTarget
            );
            moveInfo = possibleMoves.find(m => m.row === toRow && m.col === toCol);
        }
        
        // 앙파상 처리
        if (moveInfo && moveInfo.enPassant) {
            const capturedRow = piece[0] === 'w' ? toRow + 1 : toRow - 1;
            this.board[capturedRow][toCol] = null;
        }
        
        // 캐슬링 처리
        if (moveInfo && moveInfo.castling) {
            const kingRow = piece[0] === 'w' ? 7 : 0;
            if (moveInfo.castling === 'king') {
                // 킹사이드: 룩을 f8/f1로 이동
                this.board[kingRow][5] = this.board[kingRow][7];
                this.board[kingRow][7] = null;
            } else if (moveInfo.castling === 'queen') {
                // 퀸사이드: 룩을 d8/d1로 이동
                this.board[kingRow][3] = this.board[kingRow][0];
                this.board[kingRow][0] = null;
            }
        }
        
        // 기물 이동 (애니메이션 및 효과음)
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
        
        // 폰 승급 처리
        if (typeof checkPromotion !== 'undefined' && checkPromotion(toRow, piece)) {
            // 기본적으로 퀸으로 승급 (나중에 선택 UI 추가 가능)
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
        
        // 앙파상 타겟 설정 (폰이 2칸 이동했을 때)
        if (typeof calculateEnPassantTarget !== 'undefined') {
            this.enPassantTarget = calculateEnPassantTarget(
                this.board, fromRow, fromCol, toRow, toCol, piece
            );
        } else {
            this.enPassantTarget = null;
        }
        
        // 이전 이동 저장 (앙파상용)
        this.lastMove = { fromRow, fromCol, toRow, toCol, piece };
        
        // 승패 조건 체크
        this.checkGameEnd();
        
        // 던전 모드: 플레이어는 항상 백색, AI는 항상 흑색
        if (this.gameMode === 'dungeon') {
            // 플레이어(백)가 움직였으면 AI(흑) 턴으로
            if (this.currentPlayer === 'w') {
                this.currentPlayer = 'b';
                // AI 이동
                if (this.aiEnabled && !this.gameOver) {
                    console.log('Player moved, triggering AI move');
                    setTimeout(() => this.makeAIMove(), 500);
                }
            } else {
                // AI가 움직였으면 플레이어(백) 턴으로
                this.currentPlayer = 'w';
            }
        } else {
            // 일반 모드: 기존 로직 (턴 전환)
            this.currentPlayer = this.currentPlayer === 'w' ? 'b' : 'w';
            
            // AI 턴이면 AI 이동
            if (this.aiEnabled && this.currentPlayer === this.aiPlayer && !this.gameOver) {
                console.log('Player moved, triggering AI move');
                setTimeout(() => this.makeAIMove(), 500);
            }
        }
        
        this.updateGameStatus();
    }
    
    // 킹 외 말이 없으면 패배 체크
    checkGameEnd() {
        // 백색(플레이어) 말 개수 확인
        let whitePieces = [];
        let blackPieces = [];
        
        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                const piece = this.board[i][j];
                if (piece) {
                    if (piece[0] === 'w') {
                        whitePieces.push(piece);
                    } else if (piece[0] === 'b') {
                        blackPieces.push(piece);
                    }
                }
            }
        }
        
        // 던전 모드: 킹이 없어도 말이 하나라도 있으면 게임 계속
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
            // 일반 모드: 기존 로직 (킹 체크 포함)
            // 플레이어(백색): 킹 외에 다른 말이 없으면 패배
            const whiteNonKing = whitePieces.filter(p => p[1] !== 'K');
            if (whiteNonKing.length === 0 && whitePieces.length > 0) {
                this.gameOver = true;
                this.showGameEnd('패배', '킹 외에 다른 말이 없습니다.');
                return;
            }
            
            // 적(흑색): 킹 외에 다른 말이 없으면 승리
            const blackNonKing = blackPieces.filter(p => p[1] !== 'K');
            if (blackNonKing.length === 0 && blackPieces.length > 0) {
                this.gameOver = true;
                this.showGameEnd('승리', '적의 모든 말을 제거했습니다!');
                return;
            }
            
            // 킹이 없으면 패배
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
    
    showGameEnd(result, message) {
        const statusEl = document.getElementById('game-status');
        if (statusEl) {
            const color = result === '승리' ? '#27ae60' : '#e74c3c';
            statusEl.innerHTML = `<div style="padding: 15px; background: ${color}; color: white; border-radius: 10px; text-align: center; font-size: 1.2em; font-weight: bold;">${result}: ${message}</div>`;
        }
        
        // 던전 모드에서 승리 처리
        if (this.gameMode === 'dungeon' && result === '승리') {
            this.showVictoryModal();
        }
    }
    
    // 승리 모달 표시
    showVictoryModal() {
        const levelId = localStorage.getItem('currentPlayingLevel');
        const savedLevels = JSON.parse(localStorage.getItem('dungeonLevels') || '[]');
        const level = savedLevels.find(l => l.id === levelId);
        
        // 레벨 완료 처리
        if (levelId && typeof completeLevel === 'function') {
            completeLevel(levelId);
        }
        
        // 보상 계산 (난이도별)
        const difficulty = level ? level.difficulty : 2;
        const goldReward = difficulty * 100; // 1단계: 100골드, 2단계: 200골드, 3단계: 300골드
        
        // 골드 지급
        if (typeof updateGold !== 'undefined') {
            updateGold(goldReward);
        } else {
            // 직접 localStorage 업데이트
            const currentGold = parseInt(localStorage.getItem('gameGold') || '1000');
            localStorage.setItem('gameGold', (currentGold + goldReward).toString());
        }
        
        // 승리 사운드 재생
        if (typeof playVictorySound !== 'undefined') {
            playVictorySound();
        }
        
        // 모달 표시
        const modal = document.getElementById('victory-modal');
        const rewardEl = document.getElementById('victory-reward');
        
        if (modal && rewardEl) {
            rewardEl.innerHTML = `
                <div class="reward-item">
                    <span class="reward-icon">🪙</span>
                    <span class="reward-text">+${goldReward} 골드 획득!</span>
                </div>
                <div class="victory-message">${level ? level.name : '레벨'} 완료!</div>
            `;
            
            modal.style.display = 'flex';
            
            // 현재 레벨 정보 저장 (다음 스테이지용)
            if (levelId) {
                window.currentLevelId = levelId;
            }
        }
    }
    
    // AI 이동 생성
    async makeAIMove() {
        if (this.gameOver || this.currentPlayer !== this.aiPlayer) {
            console.log('AI move skipped:', { gameOver: this.gameOver, currentPlayer: this.currentPlayer, aiPlayer: this.aiPlayer });
            return;
        }
        
        console.log('AI making move...');
        
        try {
            // Stockfish를 사용한 AI 이동
            if (typeof getStockfishMove !== 'undefined') {
                const move = await getStockfishMove(this.board, this.aiPlayer);
                if (move && move.from && move.to) {
                    const fromRow = move.from.row;
                    const fromCol = move.from.col;
                    const toRow = move.to.row;
                    const toCol = move.to.col;
                    
                    if (this.isValidAIMove(fromRow, fromCol, toRow, toCol)) {
                        console.log('AI using Stockfish move');
                        this.movePiece(fromRow, fromCol, toRow, toCol);
                        this.renderBoard();
                        return;
                    } else {
                        console.log('Stockfish move invalid, falling back to random');
                    }
                } else {
                    console.log('Stockfish returned no move, falling back to random');
                }
            } else {
                console.log('getStockfishMove not available, using random');
            }
            
            // Stockfish가 없거나 실패하면 랜덤 이동
            this.makeRandomAIMove();
        } catch (error) {
            console.error('AI move error:', error);
            // 오류 시 랜덤 이동
            this.makeRandomAIMove();
        }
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
        
        // 체스 규칙을 사용하여 이동 가능한 위치 찾기
        const allPossibleMoves = [];
        
        for (const { row, col, piece } of aiPieces) {
            let pieceMoves = [];
            
            if (typeof getPieceMoves !== 'undefined') {
                pieceMoves = getPieceMoves(
                    this.board, row, col, piece, 
                    this.castlingRights, this.enPassantTarget
                );
            } else {
                // 폴백: 간단한 이동
                pieceMoves = this.getSimpleMovesForPiece(row, col, piece);
            }
            
            for (const move of pieceMoves) {
                allPossibleMoves.push({
                    fromRow: row,
                    fromCol: col,
                    toRow: move.row,
                    toCol: move.col
                });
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
        // 간단한 이동 가능 위치 반환 (기본 구현)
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
            if (this.gameMode === 'dungeon') {
                // 던전 모드: 플레이어(백) vs AI(흑)
                turnEl.textContent = this.currentPlayer === 'w' ? '나의 차례' : 'AI 차례';
            } else {
                turnEl.textContent = this.currentPlayer === 'w' ? '백색' : '흑색';
            }
        }
    }
    
    // 기물 이동 애니메이션
    animatePieceMove(fromRow, fromCol, toRow, toCol) {
        const chessboardEl = document.getElementById('chessboard');
        if (!chessboardEl) return;
        
        // 실제 좌표를 화면 좌표로 변환
        const shouldFlip = this.playerColor === 'b';
        const displayFromRow = shouldFlip ? 7 - fromRow : fromRow;
        const displayFromCol = shouldFlip ? 7 - fromCol : fromCol;
        
        // 이동 애니메이션을 위한 클래스 추가
        const squares = chessboardEl.querySelectorAll('.square');
        squares.forEach(square => {
            const sqRow = parseInt(square.dataset.row);
            const sqCol = parseInt(square.dataset.col);
            
            if (sqRow === fromRow && sqCol === fromCol) {
                square.style.transition = 'opacity 0.2s';
                square.style.opacity = '0.6';
            } else if (sqRow === toRow && sqCol === toCol) {
                square.style.transition = 'transform 0.2s';
                square.style.transform = 'scale(1.15)';
                setTimeout(() => {
                    square.style.transform = 'scale(1)';
                }, 200);
            }
        });
        
        // 애니메이션 종료 후 원래 상태로 복원
        setTimeout(() => {
            squares.forEach(square => {
                square.style.opacity = '';
                square.style.transform = '';
            });
        }, 300);
    }
    
    setupEventListeners() {
        const resetBtn = document.getElementById('reset-btn');
        if (resetBtn) {
            resetBtn.onclick = () => this.reset();
        }
    }
    
    reset() {
        this.board = window.dungeonLevelBoard ? 
            JSON.parse(JSON.stringify(window.dungeonLevelBoard)) : 
            this.createInitialBoard();
        this.currentPlayer = 'w';
        this.selectedSquare = null;
        this.possibleMoves = [];
        this.gameOver = false;
        
        const statusEl = document.getElementById('game-status');
        if (statusEl) {
            statusEl.innerHTML = '';
        }
        
        this.renderBoard();
        this.updateGameStatus();
    }
}

