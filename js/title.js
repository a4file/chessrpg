// 게임 시작
function startGame() {
    playButtonSound();
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 200);
}

// 저장된 게임 불러오기
function loadGame() {
    playButtonSound();
    const savedGame = localStorage.getItem('savedGame');
    if (savedGame) {
        try {
            const gameData = JSON.parse(savedGame);
            // 저장된 게임 데이터를 로드하여 게임 화면으로 이동
            // 현재는 간단히 메인 메뉴로 이동
            setTimeout(() => {
                if (confirm('저장된 게임을 불러오시겠습니까?')) {
                    window.location.href = 'index.html';
                }
            }, 200);
        } catch (e) {
            setTimeout(() => {
                alert('저장된 게임 데이터를 불러올 수 없습니다.');
            }, 200);
        }
    } else {
        setTimeout(() => {
            alert('저장된 게임이 없습니다.');
        }, 200);
    }
}

// 크레딧 표시
function showCredits() {
    playButtonSound();
    const modal = document.getElementById('credits-modal');
    const content = document.getElementById('credits-content');
    
    content.innerHTML = `
        <div style="text-align: center; padding: 20px; line-height: 2;">
            <h2 style="color: #ffd700; margin-bottom: 30px;">⚔️ 기사의 모험 ⚔️</h2>
            <div style="font-size: 1.1em;">
                <p><strong>게임 개발:</strong> 체스 어드벤쳐 팀</p>
                <p><strong>버전:</strong> 1.0.0</p>
                <p><strong>출시일:</strong> 2024</p>
                <br>
                <p style="color: rgba(255, 255, 255, 0.8); margin-top: 30px; font-size: 0.9em;">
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

// 페이지 로드 애니메이션
document.addEventListener('DOMContentLoaded', () => {
    // 터치 디바이스 최적화
    if ('ontouchstart' in window) {
        document.body.classList.add('touch-device');
    }
    
    // 배경음악 초기화
    initBackgroundMusic();
});

