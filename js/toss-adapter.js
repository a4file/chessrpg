/*!
 * toss-adapter.js — Apps in Toss(앱인토스) 연동 어댑터 (얇은 래퍼 + 웹 fallback)
 *
 * 목적
 *  - 광고(전면형/보상형)와 게임센터 리더보드 SDK 호출을 이 파일 한 곳으로 모은다.
 *  - 지금처럼 일반 브라우저(웹)에서 열면 아무것도 하지 않는 안전한 fallback으로 동작하고,
 *    토스 미니앱 번들에서 SDK가 연결되면(아래 __TOSS_SDK__) 설정만 바꾸면 바로 실제 동작한다.
 *
 * 실제 SDK 연결 방법 (앱인토스 빌드 단계에서)
 *  1) `npm install @apps-in-toss/web-framework` 후 번들 진입점에서
 *       import * as sdk from '@apps-in-toss/web-framework';
 *       window.__TOSS_SDK__ = sdk;
 *     처럼 전역에 SDK 모듈을 넘겨준다. (이 파일은 그 전역 객체만 얇게 사용한다)
 *  2) 앱인토스 콘솔 > 인앱 광고에서 발급받은 광고 그룹 ID를 아래 AD_GROUP_IDS에 채운다.
 *  3) 리더보드(게임 카테고리) 승인 후 자동으로 점수 제출/열기가 연결된다.
 *
 * 지원 SDK 표면 (v2 함수형 / v3 도메인 객체 모두)
 *  - loadFullScreenAd({ options: { adGroupId }, onEvent, onError }) => cleanup
 *  - showFullScreenAd({ options: { adGroupId }, onEvent, onError }) => cleanup
 *      onEvent: { type: 'userEarnedReward', data } | 'dismissed' | 'failedToShow' | ...
 *  - Game.setLeaderboardScore({ score: string })  (구: submitGameCenterLeaderBoardScore)
 *  - Game.openLeaderboard()                       (구: openGameCenterLeaderboard)
 *
 * 반환 규약
 *  - ads.showInterstitial(reason) => Promise<{ shown, mock, reason }>
 *  - ads.showRewarded(reason)     => Promise<{ rewarded, mock, reason }>
 *      · 웹(mock)에서는 rewarded: true 로 돌려줘서 힌트/무르기 기능을 그대로 시험할 수 있다.
 *      · 실제 SDK에서는 `userEarnedReward` 이벤트를 받았을 때만 rewarded: true.
 *      · 광고를 못 불러오면(재고 부족·제한 지면 등) rewarded: false, 화면 흐름은 막지 않는다.
 *  - leaderboard.submitScore(score) => Promise<{ submitted, mock, score, statusCode? }>
 *  - leaderboard.open()             => Promise<{ opened, mock }>
 *
 * 이벤트: 'adStart', 'adEnd', 'mockInterstitial', 'mockRewarded', 'mockScore', 'scoreSubmitted', 'adsError', 'scoreError'
 */
(function (global) {
    'use strict';

    /* ===== 콘솔에서 발급받은 ID를 여기에 채우세요 ===== */
    var AD_GROUP_IDS = {
        interstitial: '', // 전면형 광고 그룹 ID (판 종료/스테이지 전환)
        rewarded: ''      // 보상형 광고 그룹 ID (힌트/무르기/재도전)
    };

    var DEFAULT_CONFIG = {
        enabled: true,
        adGroupIds: AD_GROUP_IDS,
        leaderboard: { enabled: true },
        // 광고를 못 불러왔을 때 흐름을 막지 않기 위한 대기 상한(ms)
        adLoadTimeoutMs: 4000,
        adShowTimeoutMs: 60000,
        // 웹(mock)에서 보상형 광고를 허용할지 (기능 시험용)
        mockRewardedWhenUnavailable: true,
        debug: false
    };

    var config = mergeConfig(DEFAULT_CONFIG, global.TOSS_ADAPTER_CONFIG || {});
    var listeners = {};
    var adStates = {
        interstitial: createAdState(),
        rewarded: createAdState()
    };

    function mergeConfig(base, override) {
        var out = {};
        var key;
        for (key in base) { if (Object.prototype.hasOwnProperty.call(base, key)) out[key] = base[key]; }
        for (key in override) {
            if (!Object.prototype.hasOwnProperty.call(override, key)) continue;
            var value = override[key];
            if (value && typeof value === 'object' && !Array.isArray(value) &&
                out[key] && typeof out[key] === 'object' && !Array.isArray(out[key])) {
                out[key] = mergeConfig(out[key], value);
            } else if (value !== undefined) {
                out[key] = value;
            }
        }
        return out;
    }

    function createAdState() {
        return { loaded: false, loadPromise: null, cleanup: null, showCleanup: null };
    }

    function log() {
        if (!config.debug) return;
        try {
            var args = Array.prototype.slice.call(arguments);
            args.unshift('[TossAdapter]');
            console.log.apply(console, args);
        } catch (e) { /* ignore */ }
    }

    function emit(name, payload) {
        var list = listeners[name];
        if (!list || !list.length) return;
        list.slice().forEach(function (fn) {
            try { fn(payload); } catch (e) { console.warn('[TossAdapter] listener error:', e); }
        });
    }

    function on(name, fn) {
        if (typeof fn !== 'function') return function () {};
        if (!listeners[name]) listeners[name] = [];
        listeners[name].push(fn);
        return function off() {
            listeners[name] = (listeners[name] || []).filter(function (f) { return f !== fn; });
        };
    }

    function off(name, fn) {
        if (!listeners[name]) return;
        listeners[name] = fn ? listeners[name].filter(function (f) { return f !== fn; }) : [];
    }

    /* ===== SDK ===== */
    function getSdk() {
        return global.__TOSS_SDK__ || null;
    }

    function setSdk(sdk) {
        global.__TOSS_SDK__ = sdk || null;
    }

    function isToss() {
        return !!getSdk();
    }

    function configure(partial) {
        config = mergeConfig(config, partial || {});
        return config;
    }

    function getConfig() {
        return config;
    }

    /* ===== 광고 ===== */
    function getAdGroupId(kind) {
        return (config.adGroupIds && config.adGroupIds[kind]) || '';
    }

    function adSupported(kind) {
        if (!config.enabled) return false;
        var sdk = getSdk();
        if (!sdk) return false;
        if (!getAdGroupId(kind)) return false;
        if (typeof sdk.loadFullScreenAd !== 'function' || typeof sdk.showFullScreenAd !== 'function') return false;
        try {
            if (typeof sdk.loadFullScreenAd.isSupported === 'function' && !sdk.loadFullScreenAd.isSupported()) return false;
            if (typeof sdk.showFullScreenAd.isSupported === 'function' && !sdk.showFullScreenAd.isSupported()) return false;
        } catch (e) {
            return false;
        }
        return true;
    }

    function clearAdState(kind) {
        var st = adStates[kind];
        st.loaded = false;
        st.loadPromise = null;
        st.cleanup = null;
        st.showCleanup = null;
    }

    // 광고 미리 불러오기 (load → show → load 패턴)
    function loadAd(kind) {
        var st = adStates[kind];
        if (st.loadPromise) return st.loadPromise;
        st.loadPromise = new Promise(function (resolve) {
            if (!adSupported(kind)) { resolve(false); return; }
            var sdk = getSdk();
            var adGroupId = getAdGroupId(kind);
            var settled = false;
            var timer = setTimeout(function () {
                if (settled) return;
                settled = true;
                st.loadPromise = null;
                log('ad load timeout:', kind);
                resolve(false);
            }, config.adLoadTimeoutMs);

            function finish(ok) {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                if (st.cleanup) { try { st.cleanup(); } catch (e) { /* ignore */ } st.cleanup = null; }
                if (!ok) st.loadPromise = null;
                st.loaded = ok;
                resolve(ok);
            }

            try {
                st.cleanup = sdk.loadFullScreenAd({
                    options: { adGroupId: adGroupId },
                    onEvent: function (event) {
                        if (event && event.type === 'loaded') finish(true);
                    },
                    onError: function (error) {
                        emit('adsError', { kind: kind, error: error });
                        finish(false);
                    }
                });
            } catch (e) {
                emit('adsError', { kind: kind, error: e });
                finish(false);
            }
        });
        return st.loadPromise;
    }

    function preload(kind) {
        if (!adSupported(kind)) return Promise.resolve(false);
        var st = adStates[kind];
        if (st.loaded) return Promise.resolve(true);
        return loadAd(kind);
    }

    function preloadAll() {
        if (!config.enabled) return;
        if (adSupported('interstitial')) preload('interstitial');
        if (adSupported('rewarded')) preload('rewarded');
    }

    // 실제 광고 표시: 로드돼 있으면 바로 show, 없으면 load 후 show
    function showAd(kind) {
        return loadAd(kind).then(function (loaded) {
            if (!loaded) {
                return { shown: false, rewarded: false, unavailable: true };
            }
            return new Promise(function (resolve) {
                var sdk = getSdk();
                var st = adStates[kind];
                var adGroupId = getAdGroupId(kind);
                var gotReward = false;
                var settled = false;
                var timer = null;

                function finish(result) {
                    if (settled) return;
                    settled = true;
                    if (timer) clearTimeout(timer);
                    if (st.showCleanup) { try { st.showCleanup(); } catch (e) { /* ignore */ } st.showCleanup = null; }
                    clearAdState(kind);
                    emit('adEnd', { kind: kind, shown: !!result.shown, rewarded: !!result.rewarded });
                    // 다음 광고를 미리 불러와 둔다 (load → show → load)
                    if (adSupported(kind)) loadAd(kind);
                    resolve(result);
                }

                emit('adStart', { kind: kind });
                timer = setTimeout(function () {
                    finish({ shown: true, rewarded: gotReward, timeout: true });
                }, config.adShowTimeoutMs);

                try {
                    st.showCleanup = sdk.showFullScreenAd({
                        options: { adGroupId: adGroupId },
                        onEvent: function (event) {
                            if (!event) return;
                            if (event.type === 'userEarnedReward') {
                                gotReward = true;
                            } else if (event.type === 'dismissed') {
                                finish({ shown: true, rewarded: gotReward });
                            } else if (event.type === 'failedToShow') {
                                finish({ shown: false, rewarded: false });
                            }
                        },
                        onError: function (error) {
                            emit('adsError', { kind: kind, error: error });
                            finish({ shown: false, rewarded: false, error: error });
                        }
                    });
                } catch (e) {
                    emit('adsError', { kind: kind, error: e });
                    finish({ shown: false, rewarded: false, error: e });
                }
            });
        });
    }

    function showInterstitial(reason) {
        if (!adSupported('interstitial')) {
            log('interstitial mock (skipped):', reason);
            emit('mockInterstitial', { reason: reason });
            return Promise.resolve({ shown: false, mock: true, reason: reason });
        }
        return showAd('interstitial').then(function (result) {
            return { shown: !!result.shown, mock: false, reason: reason };
        });
    }

    function showRewarded(reason) {
        if (!adSupported('rewarded')) {
            log('rewarded mock:', reason);
            emit('mockRewarded', { reason: reason });
            return Promise.resolve({
                shown: false,
                rewarded: !!config.mockRewardedWhenUnavailable,
                mock: true,
                reason: reason
            });
        }
        return showAd('rewarded').then(function (result) {
            return {
                shown: !!result.shown,
                rewarded: !!result.rewarded,
                mock: false,
                reason: reason
            };
        });
    }

    /* ===== 리더보드 (토스 게임센터) ===== */
    function getLeaderboardFns() {
        var sdk = getSdk();
        if (!sdk) return {};
        var game = sdk.Game || {};
        return {
            submit: (typeof game.setLeaderboardScore === 'function' && game.setLeaderboardScore) ||
                    (typeof sdk.submitGameCenterLeaderBoardScore === 'function' && sdk.submitGameCenterLeaderBoardScore) || null,
            open: (typeof game.openLeaderboard === 'function' && game.openLeaderboard) ||
                  (typeof sdk.openGameCenterLeaderboard === 'function' && sdk.openGameCenterLeaderboard) || null
        };
    }

    function normalizeScore(score) {
        var value = Number(score);
        if (!isFinite(value) || value < 0) value = 0;
        // 소수 둘째 자리까지의 문자열 (SDK 요구: 실수 형태의 숫자 문자열, 예 "123.45")
        return String(Math.round(value * 100) / 100);
    }

    function submitScore(score, meta) {
        var scoreStr = normalizeScore(score);
        try { localStorage.setItem('tossLeaderboardLastScore', scoreStr); } catch (e) { /* ignore */ }
        var fns = (config.enabled && config.leaderboard.enabled) ? getLeaderboardFns() : {};
        if (!fns.submit) {
            log('leaderboard submit mock:', scoreStr, meta || '');
            emit('mockScore', { score: scoreStr, meta: meta || null });
            return Promise.resolve({ submitted: false, mock: true, score: scoreStr });
        }
        try {
            if (typeof fns.submit.isSupported === 'function' && !fns.submit.isSupported()) {
                return Promise.resolve({ submitted: false, mock: false, unsupported: true, score: scoreStr });
            }
        } catch (e) { /* ignore */ }
        return Promise.resolve()
            .then(function () { return fns.submit({ score: scoreStr }); })
            .then(function (result) {
                var ok = !result || result.statusCode === 'SUCCESS';
                emit('scoreSubmitted', { score: scoreStr, result: result || null });
                return {
                    submitted: !!ok,
                    mock: false,
                    score: scoreStr,
                    statusCode: result && result.statusCode
                };
            })
            .catch(function (error) {
                emit('scoreError', { error: error, score: scoreStr });
                return { submitted: false, mock: false, score: scoreStr, error: String((error && error.message) || error) };
            });
    }

    function openLeaderboard() {
        var fns = (config.enabled && config.leaderboard.enabled) ? getLeaderboardFns() : {};
        if (!fns.open) {
            log('leaderboard open mock');
            return Promise.resolve({ opened: false, mock: true });
        }
        try {
            if (typeof fns.open.isSupported === 'function' && !fns.open.isSupported()) {
                return Promise.resolve({ opened: false, mock: false, unsupported: true });
            }
        } catch (e) { /* ignore */ }
        return Promise.resolve()
            .then(function () { return fns.open(); })
            .then(function () { return { opened: true, mock: false }; })
            .catch(function (error) {
                emit('scoreError', { error: error });
                return { opened: false, mock: false, error: String((error && error.message) || error) };
            });
    }

    var TossAdapter = {
        version: '1.0.0',
        isToss: isToss,
        getSdk: getSdk,
        setSdk: setSdk,
        configure: configure,
        getConfig: getConfig,
        on: on,
        off: off,
        ads: {
            isSupported: adSupported,
            preload: preload,
            preloadAll: preloadAll,
            showInterstitial: showInterstitial,
            showRewarded: showRewarded
        },
        leaderboard: {
            submitScore: submitScore,
            open: openLeaderboard
        }
    };

    global.TossAdapter = TossAdapter;

    // 페이지 로드 후 광고 미리 불러오기 + 포그라운드 복귀 시 재로드
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', preloadAll);
    } else {
        preloadAll();
    }
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) preloadAll();
    });
})(window);
