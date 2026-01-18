// 체스 규칙 구현 (캐슬링, 승급, 앙파상, 각 기물별 이동)

// 각 기물별 이동 가능한 위치 계산
function getPieceMoves(board, row, col, piece, castlingRights = {}, enPassantTarget = null) {
    const moves = [];
    const pieceType = piece[1];
    const pieceColor = piece[0];
    
    switch (pieceType) {
        case 'P': // 폰
            return getPawnMoves(board, row, col, piece, enPassantTarget);
        case 'R': // 룩
            return getRookMoves(board, row, col, piece);
        case 'N': // 나이트
            return getKnightMoves(board, row, col, piece);
        case 'B': // 비숍
            return getBishopMoves(board, row, col, piece);
        case 'Q': // 퀸
            return getQueenMoves(board, row, col, piece);
        case 'K': // 킹
            return getKingMoves(board, row, col, piece, castlingRights);
    }
    return moves;
}

// 폰 이동
function getPawnMoves(board, row, col, piece, enPassantTarget) {
    const moves = [];
    const color = piece[0];
    const direction = color === 'w' ? -1 : 1;
    const startRow = color === 'w' ? 6 : 1;
    
    // 앞으로 1칸
    if (row + direction >= 0 && row + direction < 8) {
        if (!board[row + direction][col]) {
            moves.push({ row: row + direction, col });
            
            // 시작 위치에서 2칸 이동
            if (row === startRow && !board[row + 2 * direction][col]) {
                moves.push({ row: row + 2 * direction, col });
            }
        }
    }
    
    // 대각선 공격 (왼쪽)
    if (col > 0 && row + direction >= 0 && row + direction < 8) {
        const target = board[row + direction][col - 1];
        if (target && target[0] !== color) {
            moves.push({ row: row + direction, col: col - 1 });
        }
    }
    
    // 대각선 공격 (오른쪽)
    if (col < 7 && row + direction >= 0 && row + direction < 8) {
        const target = board[row + direction][col + 1];
        if (target && target[0] !== color) {
            moves.push({ row: row + direction, col: col + 1 });
        }
    }
    
    // 앙파상
    if (enPassantTarget) {
        const targetRow = color === 'w' ? 3 : 4;
        if (row === targetRow) {
            if (Math.abs(col - enPassantTarget.col) === 1) {
                moves.push({ 
                    row: row + direction, 
                    col: enPassantTarget.col,
                    enPassant: true 
                });
            }
        }
    }
    
    return moves;
}

// 룩 이동
function getRookMoves(board, row, col, piece) {
    const moves = [];
    const color = piece[0];
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    
    for (const [dr, dc] of directions) {
        for (let i = 1; i < 8; i++) {
            const newRow = row + dr * i;
            const newCol = col + dc * i;
            
            if (newRow < 0 || newRow >= 8 || newCol < 0 || newCol >= 8) break;
            
            const target = board[newRow][newCol];
            if (!target) {
                moves.push({ row: newRow, col: newCol });
            } else {
                if (target[0] !== color) {
                    moves.push({ row: newRow, col: newCol });
                }
                break;
            }
        }
    }
    
    return moves;
}

// 나이트 이동
function getKnightMoves(board, row, col, piece) {
    const moves = [];
    const color = piece[0];
    const knightMoves = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1]
    ];
    
    for (const [dr, dc] of knightMoves) {
        const newRow = row + dr;
        const newCol = col + dc;
        
        if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
            const target = board[newRow][newCol];
            if (!target || target[0] !== color) {
                moves.push({ row: newRow, col: newCol });
            }
        }
    }
    
    return moves;
}

// 비숍 이동
function getBishopMoves(board, row, col, piece) {
    const moves = [];
    const color = piece[0];
    const directions = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    
    for (const [dr, dc] of directions) {
        for (let i = 1; i < 8; i++) {
            const newRow = row + dr * i;
            const newCol = col + dc * i;
            
            if (newRow < 0 || newRow >= 8 || newCol < 0 || newCol >= 8) break;
            
            const target = board[newRow][newCol];
            if (!target) {
                moves.push({ row: newRow, col: newCol });
            } else {
                if (target[0] !== color) {
                    moves.push({ row: newRow, col: newCol });
                }
                break;
            }
        }
    }
    
    return moves;
}

// 퀸 이동 (룩 + 비숍)
function getQueenMoves(board, row, col, piece) {
    return [...getRookMoves(board, row, col, piece), ...getBishopMoves(board, row, col, piece)];
}

// 킹 이동 (캐슬링 포함)
function getKingMoves(board, row, col, piece, castlingRights) {
    const moves = [];
    const color = piece[0];
    const directions = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
    
    // 일반 이동
    for (const [dr, dc] of directions) {
        const newRow = row + dr;
        const newCol = col + dc;
        
        if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
            const target = board[newRow][newCol];
            if (!target || target[0] !== color) {
                moves.push({ row: newRow, col: newCol });
            }
        }
    }
    
    // 캐슬링 (킹사이드)
    const kingSideKey = color + 'K';
    if (castlingRights[kingSideKey] && row === (color === 'w' ? 7 : 0) && col === 4) {
        // 킹과 룩 사이가 비어있고, 룩이 있어야 함
        if (!board[row][5] && !board[row][6] && board[row][7] === color + 'R') {
            moves.push({ row, col: 6, castling: 'king' });
        }
    }
    
    // 캐슬링 (퀸사이드)
    const queenSideKey = color + 'Q';
    if (castlingRights[queenSideKey] && row === (color === 'w' ? 7 : 0) && col === 4) {
        // 킹과 룩 사이가 비어있고, 룩이 있어야 함
        if (!board[row][1] && !board[row][2] && !board[row][3] && board[row][0] === color + 'R') {
            moves.push({ row, col: 2, castling: 'queen' });
        }
    }
    
    return moves;
}

// 앙파상 타겟 계산 (폰이 2칸 이동했을 때)
function calculateEnPassantTarget(board, fromRow, fromCol, toRow, toCol, piece) {
    if (piece[1] === 'P' && Math.abs(toRow - fromRow) === 2) {
        return {
            row: (fromRow + toRow) / 2,
            col: toCol
        };
    }
    return null;
}

// 승급 체크 (폰이 끝까지 도달)
function checkPromotion(row, piece) {
    if (piece[1] === 'P') {
        if (piece[0] === 'w' && row === 0) return true;
        if (piece[0] === 'b' && row === 7) return true;
    }
    return false;
}

