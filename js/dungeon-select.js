// 던전 레벨 선택 화면 로직

let savedLevels = [];
let levelProgress = {};

function escapeHtml(value) {
    if (window.DungeonData && DungeonData.escapeHtml) return DungeonData.escapeHtml(value);
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// 초기화
document.addEventListener('DOMContentLoaded', function() {
    loadSavedLevels();
    loadLevelProgress();
    renderLevelList();

    // 모달 닫기 이벤트
    const modal = document.getElementById('level-preview-modal');
    window.__closePreviewHandler = function(event) {
        if (event.target === modal) {
            closeLevelPreview();
        }
    };
    window.addEventListener('click', window.__closePreviewHandler);
});

// 저장된 레벨 불러오기 (없으면 기본 레벨 자동 생성)
function loadSavedLevels() {
    if (window.DungeonData) {
        savedLevels = DungeonData.getLevels();
    } else {
        const saved = localStorage.getItem('dungeonLevels');
        savedLevels = saved ? JSON.parse(saved) : [];
    }
}

// 레벨 진행 상태 불러오기
function loadLevelProgress() {
    if (window.DungeonData) {
        levelProgress = DungeonData.getProgress();
    } else {
        const saved = localStorage.getItem('dungeonProgress');
        levelProgress = saved ? JSON.parse(saved) : {};
    }
}

// 레벨 진행 상태 저장
function saveLevelProgress() {
    if (window.DungeonData) DungeonData.saveProgress(levelProgress);
    else localStorage.setItem('dungeonProgress', JSON.stringify(levelProgress));
}

// 레벨 목록 저장
function saveLevels() {
    if (window.DungeonData) DungeonData.saveLevels(savedLevels);
    else localStorage.setItem('dungeonLevels', JSON.stringify(savedLevels));
}

// 레벨 목록 렌더링
function renderLevelList() {
    const listEl = document.getElementById('level-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (!savedLevels.length) {
        listEl.innerHTML = '<p class="empty-note">저장된 레벨이 없습니다. 새 레벨을 만들어 보세요!</p>';
        return;
    }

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
            <div class="level-card-title">${escapeHtml(level.name)}</div>
            <div class="level-card-difficulty">${difficultyStars}</div>
        </div>
        <div class="level-card-description">${escapeHtml(level.description || '')}</div>
        <div class="level-card-meta">
            <span>${getDifficultyText(level.difficulty)}</span>
            <span>${isCompleted ? '완료됨' : '미완료'}</span>
        </div>
        <div class="level-card-actions">
            <button class="btn-primary" type="button" onclick="playLevel('${escapeHtml(level.id)}')" style="flex: 2;">
                ${isCompleted ? '재도전' : '플레이'}
            </button>
            <button class="btn-secondary" type="button" onclick="previewLevel('${escapeHtml(level.id)}')">미리보기</button>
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
        try { localStorage.setItem('currentPlayingLevel', levelId); } catch (e) { /* ignore */ }
        window.location.href = `dungeon.html?level=${encodeURIComponent(levelId)}`;
    }
}

// 레벨 완료 처리 (호환용 래퍼)
function completeLevel(levelId) {
    if (window.DungeonData) {
        DungeonData.completeLevel(levelId);
        levelProgress = DungeonData.getProgress();
        return;
    }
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
        <h2>${escapeHtml(level.name)}</h2>
        <p><strong>난이도:</strong> ${difficultyStars} ${getDifficultyText(level.difficulty)}</p>
        <p><strong>설명:</strong> ${escapeHtml(level.description || '설명 없음')}</p>
        <p><strong>상태:</strong> ${isCompleted ? '✅ 완료됨' : '⏳ 미완료'}</p>
        <div style="margin-top: 20px; display: flex; gap: 10px;">
            <button class="btn-primary" type="button" onclick="playLevel('${escapeHtml(levelId)}'); closeLevelPreview();">플레이</button>
            <button class="btn-secondary" type="button" onclick="closeLevelPreview()">닫기</button>
        </div>
    `;

    modal.style.display = 'flex';
}

// 미리보기 닫기
function closeLevelPreview() {
    const modal = document.getElementById('level-preview-modal');
    if (modal) modal.style.display = 'none';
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
    if (!saved) {
        alert('에디터에서 저장된 레벨이 없습니다.');
        return;
    }
    try {
        const level = JSON.parse(saved);
        const exists = savedLevels.some(l => l.id === level.id);
        if (exists) {
            playLevel(level.id);
        } else {
            alert('에디터에서 레벨을 먼저 저장해 주세요.');
        }
    } catch (e) {
        alert('에디터에서 저장된 레벨을 읽을 수 없습니다.');
    }
}

// 메인으로 돌아가기
function goToMain() {
    playButtonSound();
    window.location.href = 'index.html';
}
