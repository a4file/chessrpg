// 로컬 체스 AI 엔진 (외부 CDN·Stockfish 없이 오프라인으로 동작)
// - 알파-베타 미니맥스 + 반복 심화(iterative deepening) + 시간 제한
// - 난이도는 탐색 깊이(depth)와 '실수 확률'(randomness, 0~1)로 조절
// - 이동 생성은 chess-rules.js의 getPieceMoves를 그대로 사용한다.
(function (global) {
    'use strict';

    var PIECE_VALUES = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };
    var MATE_SCORE = 100000;
    var TIMEOUT = { timeout: true };

    // 표준 기물-위치 점수표 (row 0 = 8랭크, 흑색 진영 기준). 흑색 기물은 행을 뒤집어 사용한다.
    var PST = {
        P: [
            0, 0, 0, 0, 0, 0, 0, 0,
            50, 50, 50, 50, 50, 50, 50, 50,
            10, 10, 20, 30, 30, 20, 10, 10,
            5, 5, 10, 25, 25, 10, 5, 5,
            0, 0, 0, 20, 20, 0, 0, 0,
            5, -5, -10, 0, 0, -10, -5, 5,
            5, 10, 10, -20, -20, 10, 10, 5,
            0, 0, 0, 0, 0, 0, 0, 0
        ],
        N: [
            -50, -40, -30, -30, -30, -30, -40, -50,
            -40, -20, 0, 0, 0, 0, -20, -40,
            -30, 0, 10, 15, 15, 10, 0, -30,
            -30, 5, 15, 20, 20, 15, 5, -30,
            -30, 0, 15, 20, 20, 15, 0, -30,
            -30, 5, 10, 15, 15, 10, 5, -30,
            -40, -20, 0, 5, 5, 0, -20, -40,
            -50, -40, -30, -30, -30, -30, -40, -50
        ],
        B: [
            -20, -10, -10, -10, -10, -10, -10, -20,
            -10, 0, 0, 0, 0, 0, 0, -10,
            -10, 0, 5, 10, 10, 5, 0, -10,
            -10, 5, 5, 10, 10, 5, 5, -10,
            -10, 0, 10, 10, 10, 10, 0, -10,
            -10, 10, 10, 10, 10, 10, 10, -10,
            -10, 5, 0, 0, 0, 0, 5, -10,
            -20, -10, -10, -10, -10, -10, -10, -20
        ],
        R: [
            0, 0, 0, 0, 0, 0, 0, 0,
            5, 10, 10, 10, 10, 10, 10, 5,
            -5, 0, 0, 0, 0, 0, 0, -5,
            -5, 0, 0, 0, 0, 0, 0, -5,
            -5, 0, 0, 0, 0, 0, 0, -5,
            -5, 0, 0, 0, 0, 0, 0, -5,
            -5, 0, 0, 0, 0, 0, 0, -5,
            0, 0, 0, 5, 5, 0, 0, 0
        ],
        Q: [
            -20, -10, -10, -5, -5, -10, -10, -20,
            -10, 0, 0, 0, 0, 0, 0, -10,
            -10, 0, 5, 5, 5, 5, 0, -10,
            -5, 0, 5, 5, 5, 5, 0, -5,
            0, 0, 5, 5, 5, 5, 0, -5,
            -10, 5, 5, 5, 5, 5, 0, -10,
            -10, 0, 5, 0, 0, 0, 0, -10,
            -20, -10, -10, -5, -5, -10, -10, -20
        ],
        K: [
            -30, -40, -40, -50, -50, -40, -40, -30,
            -30, -40, -40, -50, -50, -40, -40, -30,
            -30, -40, -40, -50, -50, -40, -40, -30,
            -30, -40, -40, -50, -50, -40, -40, -30,
            -20, -30, -30, -40, -40, -30, -30, -20,
            -10, -20, -20, -20, -20, -20, -20, -10,
            20, 20, 0, 0, 0, 0, 20, 20,
            20, 30, 10, 0, 0, 10, 30, 20
        ]
    };

    function now() {
        return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    }

    function opponent(color) {
        return color === 'w' ? 'b' : 'w';
    }

    // color 관점 점수 (양수면 color가 유리)
    function evaluate(board, color) {
        var score = 0;
        for (var r = 0; r < 8; r++) {
            var row = board[r];
            for (var c = 0; c < 8; c++) {
                var piece = row[c];
                if (!piece) continue;
                var type = piece[1];
                var value = PIECE_VALUES[type] || 0;
                var table = PST[type];
                var pst = table ? table[(piece[0] === 'w' ? r : 7 - r) * 8 + c] : 0;
                var total = value + pst;
                score += piece[0] === 'w' ? total : -total;
            }
        }
        return color === 'w' ? score : -score;
    }

    function generateMoves(board, color, state) {
        var moves = [];
        for (var r = 0; r < 8; r++) {
            for (var c = 0; c < 8; c++) {
                var piece = board[r][c];
                if (!piece || piece[0] !== color) continue;
                var list = getPieceMoves(board, r, c, piece, state.castlingRights, state.enPassantTarget);
                for (var i = 0; i < list.length; i++) {
                    var m = list[i];
                    moves.push({
                        fromRow: r,
                        fromCol: c,
                        toRow: m.row,
                        toCol: m.col,
                        piece: piece,
                        captured: board[m.row][m.col] || null,
                        enPassant: !!m.enPassant,
                        castling: m.castling || null
                    });
                }
            }
        }
        return moves;
    }

    // 보드를 복사해 수를 적용하고 새 상태(캐슬링 권한/앙파상)를 돌려준다.
    function makeMove(board, move, state) {
        var nb = [board[0].slice(), board[1].slice(), board[2].slice(), board[3].slice(),
                  board[4].slice(), board[5].slice(), board[6].slice(), board[7].slice()];
        var piece = move.piece;
        var color = piece[0];
        var kingRow = color === 'w' ? 7 : 0;

        if (move.enPassant) {
            var capRow = color === 'w' ? move.toRow + 1 : move.toRow - 1;
            nb[capRow][move.toCol] = null;
        }
        if (move.castling) {
            if (move.castling === 'king') {
                nb[kingRow][5] = nb[kingRow][7];
                nb[kingRow][7] = null;
            } else if (move.castling === 'queen') {
                nb[kingRow][3] = nb[kingRow][0];
                nb[kingRow][0] = null;
            }
        }
        nb[move.fromRow][move.fromCol] = null;
        var placed = piece;
        if (piece[1] === 'P' && (move.toRow === 0 || move.toRow === 7)) {
            placed = color + 'Q';
        }
        nb[move.toRow][move.toCol] = placed;

        var rights = {
            wK: state.castlingRights.wK, wQ: state.castlingRights.wQ,
            bK: state.castlingRights.bK, bQ: state.castlingRights.bQ
        };
        if (piece[1] === 'K') {
            rights[color + 'K'] = false;
            rights[color + 'Q'] = false;
        } else if (piece[1] === 'R' && move.fromRow === kingRow) {
            if (move.fromCol === 0) rights[color + 'Q'] = false;
            if (move.fromCol === 7) rights[color + 'K'] = false;
        }
        if (move.captured && move.captured[1] === 'R') {
            var oc = move.captured[0];
            if (move.toRow === (oc === 'w' ? 7 : 0)) {
                if (move.toCol === 0) rights[oc + 'Q'] = false;
                if (move.toCol === 7) rights[oc + 'K'] = false;
            }
        }

        var enPassantTarget = null;
        if (piece[1] === 'P' && Math.abs(move.toRow - move.fromRow) === 2) {
            enPassantTarget = { row: (move.fromRow + move.toRow) / 2, col: move.toCol };
        }

        return {
            board: nb,
            state: { castlingRights: rights, enPassantTarget: enPassantTarget }
        };
    }

    function moveOrderScore(m) {
        var s = 0;
        if (m.captured) s += 10 * (PIECE_VALUES[m.captured[1]] || 0) - (PIECE_VALUES[m.piece[1]] || 0);
        if (m.enPassant) s += 9 * PIECE_VALUES.P;
        if (m.piece[1] === 'P' && (m.toRow === 0 || m.toRow === 7)) s += 800;
        if (m.castling) s += 60;
        return s;
    }

    function search(board, color, depth, alpha, beta, state, ctx) {
        if ((ctx.nodes++ & 255) === 0 && now() > ctx.deadline) throw TIMEOUT;
        if (depth <= 0) return evaluate(board, color);

        var moves = generateMoves(board, color, state);
        if (!moves.length) return -MATE_SCORE + (ctx.rootDepth - depth);
        moves.sort(function (a, b) { return moveOrderScore(b) - moveOrderScore(a); });

        var best = -Infinity;
        for (var i = 0; i < moves.length; i++) {
            var child = makeMove(board, moves[i], state);
            var score = -search(child.board, opponent(color), depth - 1, -beta, -alpha, child.state, ctx);
            if (score > best) best = score;
            if (best > alpha) alpha = best;
            if (alpha >= beta) break;
        }
        return best;
    }

    function searchRoot(board, color, depth, state, ctx) {
        var moves = generateMoves(board, color, state);
        moves.sort(function (a, b) { return moveOrderScore(b) - moveOrderScore(a); });
        var scored = [];
        for (var i = 0; i < moves.length; i++) {
            var child = makeMove(board, moves[i], state);
            var score = -search(child.board, opponent(color), depth - 1, -Infinity, Infinity, child.state, ctx);
            scored.push({ move: moves[i], score: score });
        }
        return scored;
    }

    /**
     * 동기 계산. options: { depth(1~4), randomness(0~1), timeLimitMs, castlingRights, enPassantTarget }
     * 반환: { from:{row,col}, to:{row,col}, score, depth, nodes } 또는 null
     */
    function chooseBest(board, color, options) {
        if (typeof getPieceMoves === 'undefined') return null;
        var opts = options || {};
        var maxDepth = Math.min(4, Math.max(1, parseInt(opts.depth, 10) || 2));
        var randomness = Math.min(0.9, Math.max(0, Number(opts.randomness) || 0));
        var timeLimitMs = Math.max(120, parseInt(opts.timeLimitMs, 10) || 800);

        var state = {
            castlingRights: opts.castlingRights || { wK: false, wQ: false, bK: false, bQ: false },
            enPassantTarget: opts.enPassantTarget || null
        };
        var ctx = { deadline: now() + timeLimitMs, nodes: 0, rootDepth: 1 };
        var bestScored = null;

        for (var d = 1; d <= maxDepth; d++) {
            ctx.rootDepth = d;
            try {
                bestScored = searchRoot(board, color, d, state, ctx);
            } catch (e) {
                if (e !== TIMEOUT) throw e;
                break;
            }
            if (now() > ctx.deadline) break;
        }
        if (!bestScored || !bestScored.length) return null;

        bestScored.sort(function (a, b) { return b.score - a.score; });
        var pick = bestScored[0];
        if (randomness > 0 && bestScored.length > 1 && Math.random() < randomness) {
            var pool = bestScored.slice(0, Math.min(4, bestScored.length)).filter(function (s) {
                return s.score >= bestScored[0].score - 120;
            });
            if (pool.length) pick = pool[Math.floor(Math.random() * pool.length)];
        }

        return {
            from: { row: pick.move.fromRow, col: pick.move.fromCol },
            to: { row: pick.move.toRow, col: pick.move.toCol },
            score: pick.score,
            depth: ctx.rootDepth,
            nodes: ctx.nodes
        };
    }

    // 비동기 래퍼 (UI가 'AI 생각 중…'을 그릴 틈을 준다)
    function getBestMove(board, color, options) {
        return new Promise(function (resolve) {
            setTimeout(function () {
                var result = null;
                try {
                    result = chooseBest(board, color, options);
                } catch (e) {
                    console.error('LocalAI error:', e);
                }
                resolve(result);
            }, 30);
        });
    }

    global.LocalAI = {
        getBestMove: getBestMove,
        chooseBest: chooseBest,
        evaluate: evaluate,
        PIECE_VALUES: PIECE_VALUES
    };
})(window);
