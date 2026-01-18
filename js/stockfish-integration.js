// Stockfish.js 및 Fairy-Stockfish 통합
let stockfishEngine = null;
let fairyStockfishReady = false;

// Stockfish.js 초기화
function initStockfishEngine() {
    if (typeof Stockfish === 'undefined') {
        console.warn('Stockfish.js가 로드되지 않았습니다. CDN을 확인하세요.');
        return false;
    }
    
    stockfishEngine = Stockfish();
    stockfishEngine.addMessageListener(handleStockfishMessage);
    
    // 기본 설정
    stockfishEngine.postMessage('uci');
    stockfishEngine.postMessage('isready');
    
    fairyStockfishReady = true;
    return true;
}

// Fairy-Stockfish 초기화 (Fairy-Stockfish는 서버 측이므로 Stockfish.js로 대체)
function initFairyStockfishEngine() {
    // Fairy-Stockfish는 기본적으로 Stockfish와 유사한 UCI 프로토콜 사용
    // 브라우저에서는 Stockfish.js를 사용
    return initStockfishEngine();
}

// Stockfish 메시지 처리
let stockfishBestMove = null;
let stockfishPending = false;

function handleStockfishMessage(message) {
    const line = message.trim();
    
    if (line.startsWith('bestmove')) {
        const match = line.match(/bestmove\s+(\S+)/);
        if (match) {
            stockfishBestMove = match[1];
            stockfishPending = false;
        }
    }
}

// FEN 포맷으로 보드 상태 변환
function boardToFEN(board, currentPlayer) {
    let fen = '';
    
    // 보드 상태
    for (let row = 0; row < 8; row++) {
        let empty = 0;
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (!piece) {
                empty++;
            } else {
                if (empty > 0) {
                    fen += empty;
                    empty = 0;
                }
                const pieceMap = {
                    'wK': 'K', 'wQ': 'Q', 'wR': 'R', 'wB': 'B', 'wN': 'N', 'wP': 'P',
                    'bK': 'k', 'bQ': 'q', 'bR': 'r', 'bB': 'b', 'bN': 'n', 'bP': 'p'
                };
                fen += pieceMap[piece] || '';
            }
        }
        if (empty > 0) fen += empty;
        if (row < 7) fen += '/';
    }
    
    // 현재 플레이어
    fen += ' ' + (currentPlayer === 'w' ? 'w' : 'b');
    
    // 캐슬링 권한 (간단히 모두 허용)
    fen += ' KQkq - 0 1';
    
    return fen;
}

// FEN에서 이동 좌표로 변환 (예: "e2e4" -> {from: {row: 6, col: 4}, to: {row: 4, col: 4}})
function fenMoveToCoordinates(fenMove) {
    if (!fenMove || fenMove.length < 4) return null;
    
    const colMap = {'a': 0, 'b': 1, 'c': 2, 'd': 3, 'e': 4, 'f': 5, 'g': 6, 'h': 7};
    const fromCol = colMap[fenMove[0]];
    const fromRow = 8 - parseInt(fenMove[1]);
    const toCol = colMap[fenMove[2]];
    const toRow = 8 - parseInt(fenMove[3]);
    
    if (fromCol === undefined || toCol === undefined || 
        fromRow < 0 || fromRow >= 8 || toRow < 0 || toRow >= 8) {
        return null;
    }
    
    return {
        from: { row: fromRow, col: fromCol },
        to: { row: toRow, col: toCol }
    };
}

// Stockfish/Fairy-Stockfish로 AI 이동 계산
async function getStockfishMove(board, currentPlayer, depth = 10) {
    if (!fairyStockfishReady || !stockfishEngine) {
        if (!initFairyStockfishEngine()) {
            return null;
        }
    }
    
    const fen = boardToFEN(board, currentPlayer);
    stockfishBestMove = null;
    stockfishPending = true;
    
    // Stockfish에 명령 전송
    stockfishEngine.postMessage(`position fen ${fen}`);
    stockfishEngine.postMessage(`go depth ${depth}`);
    
    // 응답 대기 (최대 5초)
    let attempts = 0;
    while (stockfishPending && attempts < 100) {
        await new Promise(resolve => setTimeout(resolve, 50));
        attempts++;
    }
    
    if (stockfishBestMove && stockfishBestMove !== '0000') {
        return fenMoveToCoordinates(stockfishBestMove);
    }
    
    return null;
}

// 엔진 종료
function stopStockfishEngine() {
    if (stockfishEngine) {
        stockfishEngine.postMessage('quit');
        stockfishEngine = null;
        fairyStockfishReady = false;
    }
}

