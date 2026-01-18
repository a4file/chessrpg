// 던전 레벨 선택 화면 로직

let savedLevels = [];
let levelProgress = {};

// 초기화
document.addEventListener('DOMContentLoaded', function() {
    loadSavedLevels();
    loadLevelProgress();
    renderLevelList();
    
    // 모달 닫기 이벤트
    const modal = document.getElementById('level-preview-modal');
    window.onclick = function(event) {
        if (event.target === modal) {
            closeLevelPreview();
        }
    };
});

// 저장된 레벨 불러오기
function loadSavedLevels() {
    const saved = localStorage.getItem('dungeonLevels');
    savedLevels = saved ? JSON.parse(saved) : [];
    
    // 기본 레벨이 없으면 샘플 레벨 추가
    if (savedLevels.length === 0) {
        savedLevels = [
            {
                id: 'level-1',
                name: '던전 입문',
                description: '첫 번째 던전에 도전하세요!',
                difficulty: 1,
                board: null, // 기본 보드 사용
                winCondition: 'checkmate',
                createdAt: Date.now()
            },
            {
                id: 'level-2',
                name: '검의 동굴',
                description: '강력한 적을 만나게 됩니다.',
                difficulty: 2,
                board: null,
                winCondition: 'checkmate',
                createdAt: Date.now() + 1
            }
        ];
        saveLevels();
    }
}

// 레벨 진행 상태 불러오기
function loadLevelProgress() {
    const saved = localStorage.getItem('dungeonProgress');
    levelProgress = saved ? JSON.parse(saved) : {};
}

// 레벨 진행 상태 저장
function saveLevelProgress() {
    localStorage.setItem('dungeonProgress', JSON.stringify(levelProgress));
}

// 레벨 목록 저장
function saveLevels() {
    localStorage.setItem('dungeonLevels', JSON.stringify(savedLevels));
}

// 레벨 목록 렌더링
function renderLevelList() {
    const listEl = document.getElementById('level-list');
    listEl.innerHTML = '';
    
    savedLevels.forEach(level => {
        const card = createLevelCard(level);
        listEl.appendChild(card);
    });
}

// 레벨 카드 생성
function createLevelCard(level) {
    const card = document.createElement('div');
    card.className = 'level-card';
    
    const isCompleted = levelProgress[level.id]?.completed || false;
    if (isCompleted) {
        card.classList.add('completed');
    }
    
    const difficultyStars = '⭐'.repeat(level.difficulty || 1);
    
    card.innerHTML = `
        <div class="level-card-header">
            <div class="level-card-title">${level.name}</div>
            <div class="level-card-difficulty">${difficultyStars}</div>
        </div>
        <div class="level-card-description">${level.description || ''}</div>
        <div class="level-card-meta">
            <span>${getDifficultyText(level.difficulty)}</span>
            <span>${isCompleted ? '완료됨' : '미완료'}</span>
        </div>
        <div class="level-card-actions">
            <button class="btn-primary" onclick="playLevel('${level.id}')" style="flex: 2;">
                ${isCompleted ? '재도전' : '플레이'}
            </button>
            <button class="btn-secondary" onclick="previewLevel('${level.id}')">미리보기</button>
        </div>
    `;
    
    return card;
}

// 난이도 텍스트
function getDifficultyText(difficulty) {
    const texts = { 1: '쉬움', 2: '보통', 3: '어려움' };
    return texts[difficulty] || '보통';
}

// 레벨 플레이
function playLevel(levelId) {
    playButtonSound();
    const level = savedLevels.find(l => l.id === levelId);
    if (level) {
        // 던전 게임 화면으로 이동 (레벨 ID 전달)
        // 게임 완료 후 돌아오면 레벨 완료 상태를 업데이트할 수 있도록
        localStorage.setItem('currentPlayingLevel', levelId);
        window.location.href = `dungeon.html?level=${levelId}`;
    }
}

// 레벨 완료 처리 (게임 화면에서 호출)
function completeLevel(levelId) {
    if (!levelProgress[levelId]) {
        levelProgress[levelId] = {};
    }
    levelProgress[levelId].completed = true;
    levelProgress[levelId].completedAt = Date.now();
    saveLevelProgress();
}

// 레벨 미리보기
function previewLevel(levelId) {
    playButtonSound();
    const level = savedLevels.find(l => l.id === levelId);
    if (!level) return;
    
    const modal = document.getElementById('level-preview-modal');
    const body = document.getElementById('level-preview-body');
    
    const difficultyStars = '⭐'.repeat(level.difficulty || 1);
    const isCompleted = levelProgress[level.id]?.completed || false;
    
    body.innerHTML = `
        <h2>${level.name}</h2>
        <p><strong>난이도:</strong> ${difficultyStars} ${getDifficultyText(level.difficulty)}</p>
        <p><strong>설명:</strong> ${level.description || '설명 없음'}</p>
        <p><strong>상태:</strong> ${isCompleted ? '✅ 완료됨' : '⏳ 미완료'}</p>
        <div style="margin-top: 20px; display: flex; gap: 10px;">
            <button class="btn-primary" onclick="playLevel('${levelId}'); closeLevelPreview();">플레이</button>
            <button class="btn-secondary" onclick="closeLevelPreview()">닫기</button>
        </div>
    `;
    
    modal.style.display = 'block';
}

// 미리보기 닫기
function closeLevelPreview() {
    document.getElementById('level-preview-modal').style.display = 'none';
}

// 에디터 열기
function openEditor() {
    playButtonSound();
    window.location.href = 'dungeon-editor.html';
}

// 에디터에서 레벨 불러오기
function loadLevelFromEditor() {
    playButtonSound();
    const saved = localStorage.getItem('editorCurrentLevel');
    if (saved) {
        const level = JSON.parse(saved);
        playLevel(level.id);
    } else {
        alert('에디터에서 저장된 레벨이 없습니다.');
    }
}

// 메인으로 돌아가기
function goToMain() {
    playButtonSound();
    window.location.href = 'index.html';
}

