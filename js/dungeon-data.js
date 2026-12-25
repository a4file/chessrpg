// 던전 레벨/진행도 공용 저장소
// dungeon-select.html(목록), dungeon.html(플레이/완료 처리), dungeon-editor.html(편집)이 함께 사용한다.
(function (global) {
    'use strict';

    var LEVELS_KEY = 'dungeonLevels';
    var PROGRESS_KEY = 'dungeonProgress';

    // 기본 던전 레벨 (저장된 레벨이 없을 때 자동으로 채운다)
    var DEFAULT_LEVELS = [
        {
            id: 'level-1',
            name: '던전 입문',
            description: '첫 번째 던전에 도전하세요!',
            difficulty: 1,
            board: null, // null이면 기본 체스 보드
            winCondition: 'checkmate',
            createdAt: 1700000000000
        },
        {
            id: 'level-2',
            name: '검의 동굴',
            description: '강력한 적을 만나게 됩니다.',
            difficulty: 2,
            board: null,
            winCondition: 'checkmate',
            createdAt: 1700000000001
        }
    ];

    function readJSON(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            console.warn('localStorage write failed:', e);
            return false;
        }
    }

    function getLevels() {
        var levels = readJSON(LEVELS_KEY, null);
        if (!Array.isArray(levels) || levels.length === 0) {
            levels = DEFAULT_LEVELS.map(function (l) { return Object.assign({}, l); });
            writeJSON(LEVELS_KEY, levels);
        }
        return levels;
    }

    function saveLevels(levels) {
        return writeJSON(LEVELS_KEY, Array.isArray(levels) ? levels : []);
    }

    function getLevel(levelId) {
        if (!levelId) return null;
        var levels = getLevels();
        for (var i = 0; i < levels.length; i++) {
            if (levels[i] && levels[i].id === levelId) return levels[i];
        }
        return null;
    }

    function getProgress() {
        var progress = readJSON(PROGRESS_KEY, {});
        return (progress && typeof progress === 'object' && !Array.isArray(progress)) ? progress : {};
    }

    function saveProgress(progress) {
        return writeJSON(PROGRESS_KEY, progress || {});
    }

    function completeLevel(levelId) {
        if (!levelId) return;
        var progress = getProgress();
        if (!progress[levelId]) progress[levelId] = {};
        progress[levelId].completed = true;
        progress[levelId].completedAt = Date.now();
        saveProgress(progress);
    }

    function isCompleted(levelId) {
        var progress = getProgress();
        return !!(progress[levelId] && progress[levelId].completed);
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    global.DungeonData = {
        DEFAULT_LEVELS: DEFAULT_LEVELS,
        getLevels: getLevels,
        saveLevels: saveLevels,
        getLevel: getLevel,
        getProgress: getProgress,
        saveProgress: saveProgress,
        completeLevel: completeLevel,
        isCompleted: isCompleted,
        escapeHtml: escapeHtml
    };
})(window);
