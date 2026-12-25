// 전역 배경음악·효과음 시스템 (모든 페이지에서 사용)
// - AudioContext를 하나만 만들어 재사용 (모바일에서 컨텍스트 누수 방지)
// - 자동재생 정책: 첫 사용자 터치/키 입력 이후에만 재생 시작
// - 백그라운드 전환 시 정지, 복귀 시 재개 (앱인토스 게임 출시 가이드)
// - 광고 재생 중에는 음악과 효과음을 일시정지 (TossAdapter 이벤트 연동)

let backgroundMusicContext = null;
let musicPlaying = false;
let musicInterval = null;
let musicInitialized = false;
let musicSuspendedByAd = false;

function getAudioContext() {
    if (!backgroundMusicContext) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
            backgroundMusicContext = new Ctx();
        } catch (e) {
            return null;
        }
    }
    if (backgroundMusicContext.state === 'suspended' && !musicSuspendedByAd) {
        backgroundMusicContext.resume().catch(() => {});
    }
    return backgroundMusicContext;
}

// 전통 판타지 배경음악 생성
function createFantasyMusic() {
    if (musicInterval) {
        clearInterval(musicInterval);
        musicInterval = null;
    }

    const ctx = getAudioContext();
    if (!ctx) return;

    // 판타지 RPG 느낌의 음계 (저음, 중음, 고음)
    const bassNotes = [130.81, 146.83, 164.81, 174.61]; // C3, D3, E3, F3 (저음)
    const midNotes = [261.63, 293.66, 329.63, 349.23, 392.00]; // C4~G4 (중음)
    const highNotes = [523.25, 587.33, 659.25]; // C5, D5, E5 (고음)

    let melodyIndex = 0;
    let chordIndex = 0;

    // 판타지 멜로디 패턴
    const melodyPattern = [
        midNotes[0], midNotes[1], midNotes[2], midNotes[1],
        midNotes[2], midNotes[3], midNotes[4], midNotes[3],
        highNotes[0], midNotes[4], midNotes[3], midNotes[2],
        midNotes[1], midNotes[0], bassNotes[1], bassNotes[0]
    ];

    // 화음 패턴
    const chordPatterns = [
        [bassNotes[0], midNotes[0], midNotes[2]],
        [bassNotes[1], midNotes[1], midNotes[3]],
        [bassNotes[0], midNotes[2], midNotes[4]],
        [bassNotes[2], midNotes[3], highNotes[0]]
    ];

    function playFantasyNote() {
        if (!musicPlaying || !backgroundMusicContext || backgroundMusicContext.state !== 'running') return;

        const currentTime = backgroundMusicContext.currentTime;

        // 메인 멜로디
        const mainNote = melodyPattern[melodyIndex % melodyPattern.length];
        const mainOsc = backgroundMusicContext.createOscillator();
        const mainGain = backgroundMusicContext.createGain();

        mainOsc.type = 'sine';
        mainOsc.frequency.value = mainNote;

        mainGain.gain.setValueAtTime(0, currentTime);
        mainGain.gain.linearRampToValueAtTime(0.08, currentTime + 0.05);
        mainGain.gain.linearRampToValueAtTime(0, currentTime + 0.8);

        mainOsc.connect(mainGain);
        mainGain.connect(backgroundMusicContext.destination);

        mainOsc.start(currentTime);
        mainOsc.stop(currentTime + 0.8);

        // 화음 (주기적으로)
        if (melodyIndex % 4 === 0) {
            const chord = chordPatterns[chordIndex % chordPatterns.length];
            chord.forEach((freq, i) => {
                const chordOsc = backgroundMusicContext.createOscillator();
                const chordGain = backgroundMusicContext.createGain();

                chordOsc.type = i === 0 ? 'triangle' : 'sine';
                chordOsc.frequency.value = freq;

                const volume = i === 0 ? 0.04 : 0.02;
                chordGain.gain.setValueAtTime(0, currentTime);
                chordGain.gain.linearRampToValueAtTime(volume, currentTime + 0.1);
                chordGain.gain.linearRampToValueAtTime(0, currentTime + 1.2);

                chordOsc.connect(chordGain);
                chordGain.connect(backgroundMusicContext.destination);

                chordOsc.start(currentTime);
                chordOsc.stop(currentTime + 1.2);
            });
            chordIndex++;
        }

        melodyIndex++;
    }

    // 0.6초마다 음표 재생 (부드러운 판타지 리듬)
    musicInterval = setInterval(() => {
        if (musicPlaying && !document.hidden) {
            playFantasyNote();
        }
    }, 600);
}

function startMusic() {
    if (!musicPlaying || musicInterval) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended' && !musicSuspendedByAd) {
        ctx.resume().catch(() => {});
    }
    createFantasyMusic();
}

function stopMusic() {
    if (musicInterval) {
        clearInterval(musicInterval);
        musicInterval = null;
    }
}

// 배경음악 초기화 (페이지당 한 번만 실행됨)
function initBackgroundMusic() {
    if (musicInitialized) {
        updateMusicButtons();
        return;
    }
    musicInitialized = true;

    let saved = null;
    try { saved = localStorage.getItem('musicEnabled'); } catch (e) { /* ignore */ }
    musicPlaying = saved !== 'false';
    updateMusicButtons();

    // 자동재생 정책: 첫 터치/키 입력에서 AudioContext를 깨우고 음악 시작
    const unlock = () => {
        document.removeEventListener('pointerdown', unlock, true);
        document.removeEventListener('keydown', unlock, true);
        if (musicPlaying) startMusic();
    };
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', unlock, true);

    // 백그라운드 전환 시 정지, 복귀 시 재개
    document.addEventListener('visibilitychange', () => {
        if (!backgroundMusicContext) return;
        if (document.hidden) {
            if (backgroundMusicContext.state === 'running') {
                backgroundMusicContext.suspend().catch(() => {});
            }
        } else if (musicPlaying && !musicSuspendedByAd) {
            backgroundMusicContext.resume().catch(() => {});
        }
    });

    // 광고 재생 중 음악 일시정지 / 종료 후 재개
    if (window.TossAdapter && typeof window.TossAdapter.on === 'function') {
        window.TossAdapter.on('adStart', () => {
            musicSuspendedByAd = true;
            if (backgroundMusicContext && backgroundMusicContext.state === 'running') {
                backgroundMusicContext.suspend().catch(() => {});
            }
        });
        window.TossAdapter.on('adEnd', () => {
            musicSuspendedByAd = false;
            if (musicPlaying && backgroundMusicContext && !document.hidden) {
                backgroundMusicContext.resume().catch(() => {});
            }
        });
    }
}

// 음악 On/Off 버튼 아이콘 갱신
function updateMusicButtons() {
    document.querySelectorAll('#music-toggle, .music-btn').forEach(btn => {
        btn.textContent = musicPlaying ? '🔊' : '🔇';
        btn.setAttribute('aria-label', musicPlaying ? '배경음악 끄기' : '배경음악 켜기');
        btn.setAttribute('aria-pressed', musicPlaying ? 'true' : 'false');
    });
}

// 배경음악 토글
function toggleBackgroundMusic() {
    musicPlaying = !musicPlaying;
    try { localStorage.setItem('musicEnabled', musicPlaying ? 'true' : 'false'); } catch (e) { /* ignore */ }

    if (musicPlaying) {
        startMusic();
    } else {
        stopMusic();
    }
    updateMusicButtons();
    return musicPlaying;
}

// 버튼 클릭 효과음
function playButtonSound() {
    try {
        const ctx = getAudioContext();
        if (!ctx || ctx.state !== 'running') return;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.value = 440;

        osc2.type = 'sine';
        osc2.frequency.value = 554.37;

        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start(ctx.currentTime);
        osc2.start(ctx.currentTime);
        osc1.stop(ctx.currentTime + 0.2);
        osc2.stop(ctx.currentTime + 0.2);
    } catch (e) {
        // Audio context not supported
    }
}

// 승리 사운드 (팡파르)
function playVictorySound() {
    try {
        const ctx = getAudioContext();
        if (!ctx || ctx.state !== 'running') return;

        const notes = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5, E5, G5, B5, D6

        notes.forEach((freq, index) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = 'sine';
            osc.frequency.value = freq;

            const startTime = ctx.currentTime + (index * 0.15);
            gain.gain.setValueAtTime(0.4, startTime);
            gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.5);

            osc.connect(gain);
            gain.connect(ctx.destination);

            osc.start(startTime);
            osc.stop(startTime + 0.5);
        });

        // 추가 화려한 효과 (0.8초 후)
        setTimeout(() => {
            if (!backgroundMusicContext || backgroundMusicContext.state !== 'running') return;
            for (let i = 0; i < 3; i++) {
                const osc1 = backgroundMusicContext.createOscillator();
                const osc2 = backgroundMusicContext.createOscillator();
                const gain = backgroundMusicContext.createGain();

                osc1.type = 'sine';
                osc1.frequency.value = 440 + (i * 110);

                osc2.type = 'sine';
                osc2.frequency.value = 880 + (i * 110);

                const startTime = backgroundMusicContext.currentTime + (i * 0.1);
                gain.gain.setValueAtTime(0.3, startTime);
                gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.3);

                osc1.connect(gain);
                osc2.connect(gain);
                gain.connect(backgroundMusicContext.destination);

                osc1.start(startTime);
                osc2.start(startTime);
                osc1.stop(startTime + 0.3);
                osc2.stop(startTime + 0.3);
            }
        }, 800);
    } catch (e) {
        // Audio context not supported
    }
}

// 기물 이동 효과음
function playMoveSound(captured = null) {
    try {
        const ctx = getAudioContext();
        if (!ctx || ctx.state !== 'running') return;

        if (captured) {
            // 기물을 잡았을 때: 낮은 톤 + 높은 톤 (강한 소리)
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();

            osc1.type = 'sine';
            osc1.frequency.value = 200;

            osc2.type = 'square';
            osc2.frequency.value = 600;

            gain.gain.setValueAtTime(0.4, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);

            osc1.start(ctx.currentTime);
            osc2.start(ctx.currentTime);
            osc1.stop(ctx.currentTime + 0.3);
            osc2.stop(ctx.currentTime + 0.3);
        } else {
            // 일반 이동: 부드러운 톤
            const osc1 = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();

            osc1.type = 'sine';
            osc1.frequency.value = 350;

            osc2.type = 'sine';
            osc2.frequency.value = 440;

            gain.gain.setValueAtTime(0.25, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);

            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);

            osc1.start(ctx.currentTime);
            osc2.start(ctx.currentTime);
            osc1.stop(ctx.currentTime + 0.25);
            osc2.stop(ctx.currentTime + 0.25);
        }
    } catch (e) {
        // Audio context not supported
    }
}

// 모든 페이지에서 자동 초기화 (이미 초기화됐으면 무시)
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBackgroundMusic);
} else {
    initBackgroundMusic();
}
