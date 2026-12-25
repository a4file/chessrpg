// 게임 데이터 관리
const GameData = {
    gold: localStorage.getItem('gameGold') ? parseInt(localStorage.getItem('gameGold')) : 1000,
    collection: JSON.parse(localStorage.getItem('gameCollection') || '[]'),
    pieceSetup: JSON.parse(localStorage.getItem('pieceSetup') || 'null'),
    unlockedPieces: JSON.parse(localStorage.getItem('unlockedPieces') || '[]')
};

// 간단한 토스트 메시지 (game.js가 없는 메인 페이지용)
function showToast(message, duration) {
    if (typeof window.showToast === 'function' && window.showToast !== showToast) {
        window.showToast(message, duration);
        return;
    }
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

// 골드 업데이트
function updateGold(amount) {
    GameData.gold = Math.max(0, GameData.gold + amount);
    try { localStorage.setItem('gameGold', GameData.gold.toString()); } catch (e) { /* ignore */ }
    const goldEl = document.getElementById('gold-amount');
    if (goldEl) goldEl.textContent = GameData.gold;
}

// AI 난이도별 골드 보상
const GOLD_REWARDS = {
    1: 50,   // 쉬움
    2: 100,  // 보통
    3: 200   // 어려움
};

// 게임 모드로 이동
function navigateToMode(mode) {
    playButtonSound();
    const modePages = {
        'puzzle': 'puzzle.html',
        'tournament': 'tournament.html',
        'dungeon': 'dungeon-select.html',  // 던전 모드는 레벨 선택 화면으로
        'practice': 'practice.html',
        'versus': 'versus.html'
    };
    
    setTimeout(() => {
        window.location.href = modePages[mode] || 'practice.html';
    }, 200);
}

// 컬렉션 열기
function openCollection() {
    playButtonSound();
    const modal = document.getElementById('collection-modal');
    const content = document.getElementById('collection-content');
    
    content.innerHTML = `
        <div class="collection-container">
            <h3>기물 배치 설정</h3>
            <p>백색 말의 초기 배치를 설정할 수 있습니다.</p>
            <button onclick="setupPieces()" style="padding: 10px 20px; margin: 10px 0; background: #667eea; color: white; border: none; border-radius: 5px; cursor: pointer;">배치 설정하기</button>
            <button onclick="resetPieces()" style="padding: 10px 20px; margin: 10px 0; background: #e74c3c; color: white; border: none; border-radius: 5px; cursor: pointer;">기본 배치로 초기화</button>
            <div id="piece-setup-area" style="margin-top: 20px;"></div>
            
            <h3 style="margin-top: 30px;">보유 기물</h3>
            <div id="owned-pieces" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 15px; margin-top: 15px;"></div>
        </div>
    `;
    
    loadOwnedPieces();
    if (GameData.pieceSetup) {
        displayPieceSetup();
    }
    
    modal.style.display = 'block';
}

// 기물 설정하기
function setupPieces() {
    const area = document.getElementById('piece-setup-area');
    area.innerHTML = `
        <div style="background: rgba(255,255,255,0.1); padding: 20px; border-radius: 10px;">
            <h4>백색 말 배치 (1-2행만 설정 가능)</h4>
            <div id="setup-board" style="display: grid; grid-template-columns: repeat(8, 1fr); gap: 2px; max-width: 400px; margin: 20px auto; background: #333; padding: 10px; border-radius: 5px;"></div>
            <p style="margin-top: 10px; font-size: 0.9em; color: #aaa;">
                클릭하여 말을 배치하세요. 같은 칸을 다시 클릭하면 제거됩니다.
            </p>
            <button onclick="savePieceSetup()" style="padding: 10px 20px; margin-top: 10px; background: #27ae60; color: white; border: none; border-radius: 5px; cursor: pointer;">배치 저장</button>
        </div>
    `;
    
    renderSetupBoard();
}

// 설정 보드 렌더링
function renderSetupBoard() {
    const board = document.getElementById('setup-board');
    board.innerHTML = '';
    
    const pieces = ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'];
    const pieceSymbols = {
        'wR': '♖', 'wN': '♘', 'wB': '♗', 'wQ': '♕', 'wK': '♔', 'wP': '♙',
        '': ''
    };
    
    // 2행 (폰 라인)
    for (let col = 0; col < 8; col++) {
        const square = document.createElement('div');
        square.style.cssText = 'aspect-ratio: 1; background: #f0d9b5; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 30px; border: 1px solid #333;';
        square.dataset.row = 1;
        square.dataset.col = col;
        
        if (GameData.pieceSetup && GameData.pieceSetup[1] && GameData.pieceSetup[1][col]) {
            square.textContent = pieceSymbols[GameData.pieceSetup[1][col]] || '';
        } else if (col < 8) {
            square.textContent = pieceSymbols['wP'] || '';
        }
        
        square.onclick = () => togglePiece(square, 1, col);
        board.appendChild(square);
    }
    
    // 1행 (기물 라인)
    for (let col = 0; col < 8; col++) {
        const square = document.createElement('div');
        square.style.cssText = 'aspect-ratio: 1; background: #b58863; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 30px; border: 1px solid #333;';
        square.dataset.row = 0;
        square.dataset.col = col;
        
        if (GameData.pieceSetup && GameData.pieceSetup[0] && GameData.pieceSetup[0][col]) {
            square.textContent = pieceSymbols[GameData.pieceSetup[0][col]] || '';
        } else if (pieces[col]) {
            square.textContent = pieceSymbols[pieces[col]] || '';
        }
        
        square.onclick = () => togglePiece(square, 0, col);
        board.appendChild(square);
    }
}

function togglePiece(square, row, col) {
    // 변형체스 기물을 포함한 모든 기물 선택 가능
    const availablePieces = [
        'wR', 'wN', 'wB', 'wQ', 'wK', 'wP',
        ...GameData.unlockedPieces.filter(p => p.startsWith('w'))
    ];
    
    const pieceCycle = [
        'wR', 'wN', 'wB', 'wQ', 'wK', 'wP',
        ...availablePieces.slice(6)
    ];
    
    const pieceSymbols = {
        'wR': '♖', 'wN': '♘', 'wB': '♗', 'wQ': '♕', 'wK': '♔', 'wP': '♙',
        'wA': '♔', 'wC': '♗', 'wM': '♖', 'wD': '⬡', 'wF': '🏛',
        'wH': '♘', 'wG': '🦘', 'wE': '🐘', 'wX': '🐉'
    };
    
    if (square.textContent) {
        const currentPiece = GameData.pieceSetup && GameData.pieceSetup[row] && GameData.pieceSetup[row][col];
        if (currentPiece) {
            const currentIndex = pieceCycle.indexOf(currentPiece);
            const nextIndex = (currentIndex + 1) % pieceCycle.length;
            const nextPiece = pieceCycle[nextIndex];
            
            square.textContent = pieceSymbols[nextPiece] || '?';
            if (!GameData.pieceSetup) GameData.pieceSetup = [[], []];
            if (!GameData.pieceSetup[row]) GameData.pieceSetup[row] = [];
            GameData.pieceSetup[row][col] = nextPiece;
        } else {
            square.textContent = '';
            if (!GameData.pieceSetup) GameData.pieceSetup = [[], []];
            if (!GameData.pieceSetup[row]) GameData.pieceSetup[row] = [];
            GameData.pieceSetup[row][col] = null;
        }
    } else {
        // 기본 배치로 되돌리기
        const pieces = ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR'];
        if (row === 0) {
            square.textContent = pieceSymbols[pieces[col]] || '?';
            if (!GameData.pieceSetup) GameData.pieceSetup = [[], []];
            if (!GameData.pieceSetup[row]) GameData.pieceSetup[row] = [];
            GameData.pieceSetup[row][col] = pieces[col];
        } else {
            square.textContent = pieceSymbols['wP'];
            if (!GameData.pieceSetup) GameData.pieceSetup = [[], []];
            if (!GameData.pieceSetup[row]) GameData.pieceSetup[row] = [];
            GameData.pieceSetup[row][col] = 'wP';
        }
    }
}

function savePieceSetup() {
    localStorage.setItem('pieceSetup', JSON.stringify(GameData.pieceSetup));
    alert('기물 배치가 저장되었습니다!');
}

function resetPieces() {
    GameData.pieceSetup = null;
    try { localStorage.removeItem('pieceSetup'); } catch (e) { /* ignore */ }
    alert('기본 배치로 초기화되었습니다.');
    const area = document.getElementById('piece-setup-area');
    if (area && area.innerHTML) {
        renderSetupBoard();
    }
}

// 리더보드 열기 (앱인토스 게임센터 / 웹에서는 안내 메시지)
function openLeaderboard() {
    playButtonSound();
    if (window.TossAdapter && TossAdapter.leaderboard && typeof TossAdapter.leaderboard.open === 'function') {
        TossAdapter.leaderboard.open().then(function(result) {
            if (!result || !result.opened) {
                if (window.showToast) showToast('리더보드는 토스 앱에서 확인할 수 있어요.');
                else alert('리더보드는 토스 앱에서 확인할 수 있어요.');
            }
        }).catch(function() {});
    }
}

function displayPieceSetup() {
    // 저장된 배치 표시
}

// 보유 기물 로드
function loadOwnedPieces() {
    const container = document.getElementById('owned-pieces');
    const defaultPieces = ['wR', 'wN', 'wB', 'wQ', 'wK', 'wP'];
    const pieceNames = {
        // 기본 체스
        'wR': '룩', 'wN': '나이트', 'wB': '비숍', 'wQ': '퀸', 'wK': '킹', 'wP': '폰',
        // 변형체스 기물
        'wA': '아마존 (퀸+나이트)', 'bA': '아마존',
        'wC': '아크비숍 (비숍+나이트)', 'bC': '아크비숍',
        'wM': '마셜 (룩+나이트)', 'bM': '마셜',
        'wD': '다바 (팔찬)', 'bD': '다바',
        'wF': '페르시아 룩', 'bF': '페르시아 룩',
        'wH': '나이트라이더', 'bH': '나이트라이더',
        'wG': '캥거루', 'bG': '캥거루',
        'wE': '엘리펀트', 'bE': '엘리펀트',
        'wX': '드래곤 퀸', 'bX': '드래곤 퀸'
    };
    
    const allPieces = [...defaultPieces, ...GameData.unlockedPieces];
    container.innerHTML = allPieces.map(piece => `
        <div style="background: rgba(255,255,255,0.1); padding: 15px; border-radius: 10px; text-align: center;">
            <div style="font-size: 2em;">${getPieceSymbol(piece)}</div>
            <div style="margin-top: 5px; font-size: 0.9em;">${pieceNames[piece] || piece}</div>
        </div>
    `).join('');
}

function getPieceSymbol(piece) {
    const symbols = {
        // 기본 체스
        'wR': '♖', 'wN': '♘', 'wB': '♗', 'wQ': '♕', 'wK': '♔', 'wP': '♙',
        // 변형체스 기물
        'wA': '♔', 'bA': '♚',  // 아마존
        'wC': '♗', 'bC': '♝',  // 아크비숍
        'wM': '♖', 'bM': '♜',  // 마셜
        'wD': '⬡', 'bD': '⬢',  // 다바
        'wF': '🏛', 'bF': '🏛',  // 페르시아 룩
        'wH': '♘', 'bH': '♞',  // 나이트라이더
        'wG': '🦘', 'bG': '🦘', // 캥거루
        'wE': '🐘', 'bE': '🐘', // 엘리펀트
        'wX': '🐉', 'bX': '🐉'  // 드래곤 퀸
    };
    return symbols[piece] || '?';
}

// 상점 열기
function openShop() {
    playButtonSound();
    const modal = document.getElementById('shop-modal');
    const content = document.getElementById('shop-content');
    
    const shopItems = [
        { id: 'wA', name: '아마존 (퀸+나이트)', price: 1500, icon: '♔', desc: '퀸과 나이트의 움직임 결합' },
        { id: 'wC', name: '아크비숍 (비숍+나이트)', price: 800, icon: '♗', desc: '비숍과 나이트의 움직임 결합' },
        { id: 'wM', name: '마셜 (룩+나이트)', price: 900, icon: '♖', desc: '룩과 나이트의 움직임 결합' },
        { id: 'wD', name: '다바 (팔찬)', price: 600, icon: '⬡', desc: '인도 체스의 특수 기물' },
        { id: 'wF', name: '페르시아 룩', price: 700, icon: '🏛', desc: '페르시아 체스의 강력한 룩' },
        { id: 'wH', name: '나이트라이더', price: 1200, icon: '♘', desc: '나이트를 연속 이동 가능' },
        { id: 'wG', name: '캥거루', price: 1000, icon: '🦘', desc: '확장된 나이트 이동' },
        { id: 'wE', name: '엘리펀트', price: 500, icon: '🐘', desc: '비숍 + 폰 전진 이동' },
        { id: 'wX', name: '드래곤 퀸', price: 2000, icon: '🐉', desc: '최강 변형체스 기물' }
    ];
    
    content.innerHTML = `
        <div class="shop-container">
            <h3>보유 골드: <span style="color: #ffd700;">${GameData.gold}🪙</span></h3>
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 20px; margin-top: 20px;">
                ${shopItems.map(item => `
                    <div style="background: rgba(255,255,255,0.1); padding: 20px; border-radius: 10px; text-align: center;">
                        <div style="font-size: 3em; margin-bottom: 10px;">${item.icon}</div>
                        <h4 style="margin-bottom: 5px;">${item.name}</h4>
                        ${item.desc ? `<p style="font-size: 0.85em; color: #aaa; margin-bottom: 10px;">${item.desc}</p>` : ''}
                        <p style="color: #ffd700; font-size: 1.2em; margin-bottom: 15px;">${item.price}🪙</p>
                        <button onclick="buyItem('${item.id}', ${item.price})" 
                                style="padding: 10px 20px; background: #27ae60; color: white; border: none; border-radius: 5px; cursor: pointer; width: 100%;"
                                ${GameData.gold < item.price || GameData.unlockedPieces.includes(item.id) ? 'disabled' : ''}>
                            ${GameData.unlockedPieces.includes(item.id) ? '구매 완료' : '구매'}
                        </button>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
    
    modal.style.display = 'block';
}

function buyItem(itemId, price) {
    if (GameData.gold >= price && !GameData.unlockedPieces.includes(itemId)) {
        GameData.gold -= price;
        GameData.unlockedPieces.push(itemId);
        localStorage.setItem('gameGold', GameData.gold.toString());
        localStorage.setItem('unlockedPieces', JSON.stringify(GameData.unlockedPieces));
        updateGold(0); // UI 업데이트
        openShop(); // 상점 새로고침
    }
}

// 크레딧 열기
function openCredits() {
    playButtonSound();
    const modal = document.getElementById('credits-modal');
    const content = document.getElementById('credits-content');
    
    content.innerHTML = `
        <div style="text-align: center; padding: 20px;">
            <h2 style="color: #ffd700; margin-bottom: 30px;">⚔️ 기사의 모험 ⚔️</h2>
            <div style="line-height: 2; font-size: 1.1em;">
                <p><strong>게임 개발:</strong> 체스 어드벤쳐 팀</p>
                <p><strong>버전:</strong> 1.0.0</p>
                <p><strong>출시일:</strong> 2024</p>
                <br>
                <p style="color: #aaa; margin-top: 30px;">
                    기사의 모험은 체스와 어드벤처를 결합한 독특한 게임입니다.<br>
                    다양한 모드와 특수 기물로 체스를 더욱 즐겁게 플레이해보세요!
                </p>
                <br>
                <p style="color: #ffd700; font-size: 1.2em; margin-top: 30px;">
                    ⚔️ 기사의 여정을 시작하세요! ⚔️
                </p>
            </div>
        </div>
    `;
    
    modal.style.display = 'block';
}

// 모달 닫기
function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// 외부 클릭 시 모달 닫기
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
}

// 페이지 로드 시 골드 업데이트
document.addEventListener('DOMContentLoaded', () => {
    const goldEl = document.getElementById('gold-amount');
    if (goldEl) goldEl.textContent = GameData.gold;
    // 배경음악 초기화 (music.js에서 중복 호출은 무시됨)
    if (typeof initBackgroundMusic === 'function') initBackgroundMusic();
});

