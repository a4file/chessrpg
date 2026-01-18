// 던전 레벨 에디터 로직

const PIECES = {
    'wK': '♔', 'wQ': '♕', 'wR': '♖', 'wB': '♗', 'wN': '♘', 'wP': '♙',
    'bK': '♚', 'bQ': '♛', 'bR': '♜', 'bB': '♝', 'bN': '♞', 'bP': '♟'
};

let currentTool = 'place';
let selectedPiece = null;
let editorBoard = [];
let boardFlipped = false;
let currentLevelId = null;

// 기물 최대 개수 제한
const PIECE_LIMITS = {
    'wK': 1, 'bK': 1,
    'wQ': 1, 'bQ': 1,
    'wR': 2, 'bR': 2,
    'wB': 2, 'bB': 2,
    'wN': 2, 'bN': 2,
    'wP': 8, 'bP': 8
};

// 현재 보드의 기물 개수 계산
function countPieces(pieceType) {
    let count = 0;
    for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
            if (editorBoard[i][j] === pieceType) {
                count++;
            }
        }
    }
    return count;
}

// 초기화
document.addEventListener('DOMContentLoaded', function() {
    initBoard();
    renderPiecePalette();
    renderSavedLevels();
    
    // URL에서 레벨 ID 가져오기
    const urlParams = new URLSearchParams(window.location.search);
    const levelId = urlParams.get('load');
    if (levelId) {
        loadLevelById(levelId);
    }
});

// 보드 초기화 - 말 하나로 시작 (킹 역할)
function initBoard() {
    editorBoard = Array(8).fill(null).map(() => Array(8).fill(null));
    // 기본: 백색 나이트(기사) 하나를 킹 역할로 중앙에 배치
    editorBoard[7][4] = 'wN'; // e1 위치 (하단 중앙)
    renderEditorBoard();
    updatePieceCounts();
}

// 기본 체스 보드 설정
function resetToDefault() {
    playButtonSound();
    editorBoard = Array(8).fill(null).map(() => Array(8).fill(null));
    
    // 기본: 백색 나이트(기사) 하나를 킹 역할로 중앙에 배치
    editorBoard[7][4] = 'wN'; // e1 위치 (하단 중앙)
    
    renderEditorBoard();
    updatePieceCounts();
}

// 기물 팔레트 렌더링 (개수 제한 표시)
function renderPiecePalette() {
    const palette = document.getElementById('piece-palette');
    palette.innerHTML = '';
    
    Object.entries(PIECES).forEach(([key, symbol]) => {
        const btn = document.createElement('button');
        btn.className = 'piece-btn';
        const count = countPieces(key);
        const limit = PIECE_LIMITS[key] || 0;
        const remaining = limit - count;
        
        btn.innerHTML = `<div>${symbol}</div><small>${count}/${limit}</small>`;
        btn.title = `${key} (${count}/${limit})`;
        
        // 개수 제한에 도달하면 비활성화
        if (remaining <= 0 && limit > 0) {
            btn.disabled = true;
            btn.style.opacity = '0.5';
            btn.style.cursor = 'not-allowed';
        }
        
        btn.onclick = () => {
            if (remaining > 0 || limit === 0) {
                selectPiece(key);
            } else {
                alert(`기물 개수 제한에 도달했습니다. (${limit}개)`);
            }
        };
        palette.appendChild(btn);
    });
}

// 기물 선택
function selectPiece(pieceKey) {
    const limit = PIECE_LIMITS[pieceKey] || 0;
    const count = countPieces(pieceKey);
    
    if (limit > 0 && count >= limit) {
        alert(`기물 개수 제한에 도달했습니다. (최대 ${limit}개)`);
        return;
    }
    
    selectedPiece = pieceKey;
    document.querySelectorAll('.piece-btn').forEach(btn => {
        btn.classList.toggle('selected', btn.title.startsWith(pieceKey));
    });
}

// 도구 선택
function selectTool(tool) {
    playButtonSound();
    currentTool = tool;
    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tool === tool);
    });
}

// 에디터 보드 렌더링
function renderEditorBoard() {
    const boardEl = document.getElementById('editor-board');
    boardEl.innerHTML = '';
    
    const rows = boardFlipped ? [...editorBoard].reverse() : editorBoard;
    
    for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
            const row = boardFlipped ? 7 - i : i;
            const col = boardFlipped ? 7 - j : j;
            const piece = rows[i][j];
            
            const square = document.createElement('div');
            square.className = 'square';
            square.style.backgroundColor = (i + j) % 2 === 0 ? '#f0d9b5' : '#b58863';
            square.style.width = '60px';
            square.style.height = '60px';
            square.style.display = 'flex';
            square.style.alignItems = 'center';
            square.style.justifyContent = 'center';
            square.style.fontSize = '40px';
            square.style.cursor = 'pointer';
            square.style.border = '1px solid #333';
            
            if (piece) {
                square.textContent = PIECES[piece] || '';
            }
            
            square.onclick = () => handleSquareClick(row, col);
            boardEl.appendChild(square);
        }
    }
}

// 보드 칸 클릭 처리 (개수 제한 체크)
function handleSquareClick(row, col) {
    if (currentTool === 'place' && selectedPiece) {
        const currentPiece = editorBoard[row][col];
        const limit = PIECE_LIMITS[selectedPiece] || 0;
        const currentCount = countPieces(selectedPiece);
        
        // 같은 기물을 같은 위치에 배치하는 것은 무시 (개수 변화 없음)
        if (currentPiece === selectedPiece) {
            return;
        }
        
        // 개수 제한 체크 (제거되는 기물은 제외)
        if (limit > 0 && currentCount >= limit && currentPiece !== selectedPiece) {
            alert(`기물 개수 제한에 도달했습니다. (최대 ${limit}개)`);
            return;
        }
        
        editorBoard[row][col] = selectedPiece;
        renderEditorBoard();
        updatePieceCounts();
    } else if (currentTool === 'remove') {
        editorBoard[row][col] = null;
        renderEditorBoard();
        updatePieceCounts();
    }
}

// 기물 개수 업데이트 (팔레트 다시 렌더링)
function updatePieceCounts() {
    renderPiecePalette();
}

// 보드 뒤집기
function flipBoard() {
    playButtonSound();
    boardFlipped = !boardFlipped;
    renderEditorBoard();
}

// 보드 전체 삭제
function clearBoard() {
    playButtonSound();
    if (confirm('보드의 모든 기물을 삭제하시겠습니까?')) {
        editorBoard = Array(8).fill(null).map(() => Array(8).fill(null));
        renderEditorBoard();
    }
}

// 레벨 저장
function saveLevel() {
    playButtonSound();
    const name = document.getElementById('level-name').value.trim();
    if (!name) {
        alert('레벨 이름을 입력하세요.');
        return;
    }
    
    const level = {
        id: currentLevelId || 'level-' + Date.now(),
        name: name,
        description: document.getElementById('level-description').value.trim(),
        difficulty: parseInt(document.getElementById('level-difficulty').value),
        board: JSON.parse(JSON.stringify(editorBoard)),
        winCondition: document.getElementById('win-condition').value,
        isPublic: document.getElementById('level-public').checked,
        createdAt: currentLevelId ? 
            (loadSavedLevels().find(l => l.id === currentLevelId)?.createdAt || Date.now()) : 
            Date.now(),
        updatedAt: Date.now()
    };
    
    // 저장된 레벨 목록에 추가/업데이트
    let savedLevels = loadSavedLevels();
    const index = savedLevels.findIndex(l => l.id === level.id);
    if (index >= 0) {
        savedLevels[index] = level;
    } else {
        savedLevels.push(level);
    }
    
    localStorage.setItem('dungeonLevels', JSON.stringify(savedLevels));
    localStorage.setItem('editorCurrentLevel', JSON.stringify(level));
    
    currentLevelId = level.id;
    renderSavedLevels();
    
    alert('레벨이 저장되었습니다!');
}

// 저장된 레벨 불러오기
function loadSavedLevels() {
    const saved = localStorage.getItem('dungeonLevels');
    return saved ? JSON.parse(saved) : [];
}

// 레벨 불러오기 (선택창)
function loadLevel() {
    playButtonSound();
    const savedLevels = loadSavedLevels();
    if (savedLevels.length === 0) {
        alert('저장된 레벨이 없습니다.');
        return;
    }
    
    const levelNames = savedLevels.map(l => l.name).join('\n');
    const name = prompt(`저장된 레벨:\n${levelNames}\n\n불러올 레벨 이름을 입력하세요:`);
    if (name) {
        const level = savedLevels.find(l => l.name === name);
        if (level) {
            loadLevelById(level.id);
        } else {
            alert('해당 이름의 레벨을 찾을 수 없습니다.');
        }
    }
}

// ID로 레벨 불러오기
function loadLevelById(levelId) {
    const savedLevels = loadSavedLevels();
    const level = savedLevels.find(l => l.id === levelId);
    if (level) {
        editorBoard = level.board ? JSON.parse(JSON.stringify(level.board)) : 
            Array(8).fill(null).map(() => Array(8).fill(null));
        currentLevelId = level.id;
        
        document.getElementById('level-name').value = level.name;
        document.getElementById('level-description').value = level.description || '';
        document.getElementById('level-difficulty').value = level.difficulty || 2;
        document.getElementById('win-condition').value = level.winCondition || 'checkmate';
        document.getElementById('level-public').checked = level.isPublic || false;
        
        renderEditorBoard();
        renderSavedLevels();
    }
}

// 저장된 레벨 목록 렌더링
function renderSavedLevels() {
    const container = document.getElementById('saved-levels');
    container.innerHTML = '';
    
    const savedLevels = loadSavedLevels();
    savedLevels.forEach(level => {
        const item = document.createElement('div');
        item.className = 'saved-level-item';
        item.innerHTML = `
            <div class="saved-level-item-title">${level.name}</div>
            <div class="saved-level-item-meta">난이도: ${'⭐'.repeat(level.difficulty)}</div>
        `;
        item.onclick = () => {
            loadLevelById(level.id);
            container.scrollTop = 0;
        };
        container.appendChild(item);
    });
}

// 테스트 플레이
function testLevel() {
    playButtonSound();
    if (!currentLevelId) {
        if (!confirm('저장되지 않은 레벨입니다. 먼저 저장하시겠습니까?')) {
            return;
        }
        saveLevel();
    }
    
    // 던전 게임 화면으로 이동 (테스트 모드)
    window.location.href = `dungeon.html?level=${currentLevelId}&test=true`;
}

// 던전 선택 화면으로 돌아가기
function goBackToDungeon() {
    playButtonSound();
    window.location.href = 'dungeon-select.html';
}

