(function () {
  'use strict';
  var Chess = window.ChessLib.Chess;
  var validateFen = window.ChessLib.validateFen;

  var START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var FILES = 'abcdefgh';
  var VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

  var RATINGS = [
    { k: 'brilliant',  label: 'Brilliant',  c: '#1baca6', on: '#ffffff', g: '!!' },
    { k: 'great',      label: 'Great',      c: '#5c8bb0', on: '#ffffff', g: '!' },
    { k: 'best',       label: 'Best',       c: '#6a9a38', on: '#ffffff', g: 'star' },
    { k: 'excellent',  label: 'Excellent',  c: '#8fba4c', on: '#14200a', g: 'thumb' },
    { k: 'good',       label: 'Good',       c: '#a9b78f', on: '#1d2412', g: 'check' },
    { k: 'book',       label: 'Book',       c: '#a37f55', on: '#ffffff', g: 'book' },
    { k: 'inaccuracy', label: 'Inaccuracy', c: '#f2c230', on: '#2a2200', g: '?!' },
    { k: 'mistake',    label: 'Mistake',    c: '#e8912d', on: '#2a1500', g: '?' },
    { k: 'miss',       label: 'Miss',       c: '#e5675c', on: '#ffffff', g: 'x' },
    { k: 'blunder',    label: 'Blunder',    c: '#c93a36', on: '#ffffff', g: '??' }
  ];
  var RBY = {};
  RATINGS.forEach(function (r) { RBY[r.k] = r; });

  var els = {};
  ['board', 'evalfill', 'nav', 'status', 'analyze', 'analyze-label', 'prog', 'msg', 'input', 'example', 'depth',
   'report', 'movelist', 'ml', 'sub', 'flip', 'b-first', 'b-prev', 'b-next', 'b-last'].forEach(function (id) { els[id] = document.getElementById(id); });

  var OPEN = {};
  var openingsReady = fetch('openings.json').then(function (r) { if (!r.ok) throw new Error('Openings unavailable'); return r.json(); }).then(function (j) { OPEN = j; }).catch(function () {});

  /* ---------- helpers ---------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function epd(fen) { return fen.split(' ').slice(0, 4).join(' '); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  function glyph(g) {
    switch (g) {
      case 'star': return '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z"/></svg>';
      case 'thumb': return '<svg viewBox="0 0 24 24"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.3l1-4.6.03-.3c0-.4-.2-.8-.4-1.1L14.2 1 7.6 7.6C7.2 8 7 8.5 7 9v10c0 1.1.9 2 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7v-2z"/></svg>';
      case 'check': return '<svg viewBox="0 0 24 24" data-s="1"><path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      case 'book': return '<svg viewBox="0 0 24 24"><path d="M2.5 5.5c3.200-1.200 6.200-.9 9.500 1v13c-3.300-1.900-6.300-2.200-9.500-1zM21.500 5.500c-3.200-1.200-6.200-.9-9.500 1v13c3.300-1.900 6.300-2.200 9.500-1z"/></svg>';
      case 'x': return '<svg viewBox="0 0 24 24" data-s="1"><path d="M6 6l12 12M18 6L6 18" stroke-width="3.6" stroke-linecap="round"/></svg>';
      default: return '<span>' + g + '</span>';
    }
  }
  function badge(k) {
    var r = RBY[k];
    return '<span class="bd" style="--c:' + r.c + ';--on:' + r.on + '" title="' + r.label + '">' + glyph(r.g) + '</span>';
  }

  function cpOf(sc) {
    if (sc.mate !== undefined) return sc.mate > 0 ? 1000 : -1000;
    return clamp(sc.cp, -1000, 1000);
  }
  function win(sc) { return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cpOf(sc))) - 1); }
  function neg(sc) { return sc.mate !== undefined ? { mate: -sc.mate } : { cp: -sc.cp }; }
  function fmtScore(sc) {
    if (sc.mate !== undefined) return sc.mate === 0 ? '#' : (sc.mate > 0 ? '+' : '-') + 'M' + Math.abs(sc.mate);
    var v = sc.cp / 100;
    return (v > 0 ? '+' : '') + v.toFixed(1);
  }

  /* ---------- board rendering ---------- */
  function arrowSvg(uci) {
    var f = [FILES.indexOf(uci[0]), 8 - +uci[1]], t = [FILES.indexOf(uci[2]), 8 - +uci[3]];
    if (flipped) { f = [7 - f[0], 7 - f[1]]; t = [7 - t[0], 7 - t[1]]; }
    var x1 = f[0] + 0.5, y1 = f[1] + 0.5, x2 = t[0] + 0.5, y2 = t[1] + 0.5;
    var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy), ux = dx / len, uy = dy / len;
    var head = 0.42, bx = x2 - ux * head, by = y2 - uy * head, px = -uy, py = ux;
    var sx = x1 + ux * 0.18, sy = y1 + uy * 0.18;
    return '<svg class="arrow" viewBox="0 0 8 8"><line x1="' + sx + '" y1="' + sy + '" x2="' + bx + '" y2="' + by + '" stroke="var(--arrow)" stroke-width="0.17" stroke-linecap="round"/>' +
      '<polygon points="' + x2 + ',' + y2 + ' ' + (bx + px * 0.24) + ',' + (by + py * 0.24) + ' ' + (bx - px * 0.24) + ',' + (by - py * 0.24) + '" fill="var(--arrow)"/></svg>';
  }

  var flipped = false, lastRender = null, lastBar = 50;
  function renderBoard(fen, last, rating, arrow) {
    lastRender = [fen, last, rating, arrow];
    var ch = new Chess(fen), b = ch.board(), h = '';
    for (var rr = 0; rr < 8; rr++) {
      for (var cc = 0; cc < 8; cc++) {
        var r = flipped ? 7 - rr : rr, c = flipped ? 7 - cc : cc;
        var sqn = FILES[c] + (8 - r), p = b[r][c];
        var cls = 'sq' + ((r + c) % 2 === 1 ? ' dark' : '') + (last && (last.from === sqn || last.to === sqn) ? ' hl' : '');
        h += '<div class="' + cls + '" data-square="' + sqn + '" role="button" tabindex="-1" aria-label="' + sqn + (p ? ' ' + p.color + p.type : '') + '">';
        if (cc === 0) h += '<span class="co rank">' + (8 - r) + '</span>';
        if (rr === 7) h += '<span class="co file">' + FILES[c] + '</span>';
        if (p) h += '<svg class="pc ' + (p.color === 'w' ? 'w' : 'b') + '" viewBox="0 0 100 100"><use href="#pc-' + p.type + '"/></svg>';
        if (rating && last && last.to === sqn) h += badge(rating);
        h += '</div>';
      }
    }
    if (arrow) h += arrowSvg(arrow);
    els.board.innerHTML = h;
    decorateBoard();
  }

  function setBar(whiteWinPct) { lastBar = whiteWinPct; els.evalfill.style.height = clamp(whiteWinPct, 2, 98) + '%'; }

  /* ---------- engine ---------- */
  var engine = null, cancelled = false;

  function Engine() {
    var self = this;
    this.listeners = [];
    this.w = new Worker('stockfish-18-lite-single.js');
    this.w.onmessage = function (e) {
      var line = typeof e.data === 'string' ? e.data : '';
      self.listeners.slice().forEach(function (l) { l(line); });
    };
    this.failed = null;
    this.w.onerror = function (e) {
      self.failed = (e && e.message) || 'The engine failed to start.';
      self.listeners.slice().forEach(function (l) { l(null, self.failed); });
    };
  }
  Engine.prototype.send = function (cmd) { this.w.postMessage(cmd); };
  Engine.prototype.waitFor = function (token, ms) {
    var self = this;
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { off(); reject(new Error('The engine took too long to start.')); }, ms || 60000);
      function off() { clearTimeout(timer); var i = self.listeners.indexOf(fn); if (i >= 0) self.listeners.splice(i, 1); }
      function fn(line, err) {
        if (err) { off(); reject(new Error(err)); return; }
        if (line && line.indexOf(token) === 0) { off(); resolve(); }
      }
      self.listeners.push(fn);
    });
  };
  Engine.prototype.init = function () {
    var self = this;
    var p = this.waitFor('uciok');
    this.send('uci');
    return p.then(function () {
      self.send('setoption name Hash value 32');
      var r = self.waitFor('readyok');
      self.send('isready');
      return r;
    });
  };
  Engine.prototype.analyse = function (fen, depth, multipv) {
    var self = this;
    return new Promise(function (resolve, reject) {
      var best = {};
      var timer = setTimeout(function(){ off(); self.failed = 'Analysis timed out'; self.w.terminate(); reject(new Error('Analysis timed out. Try a lower depth.')); }, 180000);
      function off() { clearTimeout(timer); var i = self.listeners.indexOf(fn); if (i >= 0) self.listeners.splice(i, 1); }
      function fn(line, err) {
        if (err) { off(); reject(new Error(err)); return; }
        if (!line) return;
        if (line.indexOf('info') === 0 && line.indexOf(' pv ') > 0) {
          var sc = /score (cp|mate) (-?\d+)/.exec(line);
          if (!sc || /lowerbound|upperbound/.test(line)) return;
          var mp = /multipv (\d+)/.exec(line), pv = / pv (.+)$/.exec(line), d = /depth (\d+)/.exec(line);
          var s = {}; s[sc[1]] = +sc[2];
          best[mp ? +mp[1] : 1] = { depth: d ? +d[1] : 0, score: s, pv: pv[1].trim().split(/\s+/) };
        } else if (line.indexOf('bestmove') === 0) {
          off();
          resolve(Object.keys(best).sort(function (a, b) { return a - b; }).map(function (k) { return best[k]; }));
        }
      }
      self.listeners.push(fn);
      self.send('setoption name MultiPV value ' + multipv);
      self.send('position fen ' + fen);
      self.send('go depth ' + depth);
    });
  };
  Engine.prototype.stop = function () { this.send('stop'); };

  function ensureEngine() {
    if (engine && !engine.failed) return Promise.resolve(engine);
    if (engine) engine.w.terminate();
    try { engine = new Engine(); } catch (e) { return Promise.reject(new Error('This browser could not start the engine.')); }
    return engine.init().then(function () { return engine; }, function (e) { if(engine) engine.w.terminate(); engine = null; throw e; });
  }

  /* ---------- input parsing ---------- */
  function parseInput(text) {
    var t = text.trim();
    if (!t) return { error: 'Paste a PGN or a FEN into the box first.' };
    var one = t.replace(/\s+/g, ' ');
    var fenLike = t.indexOf('[') < 0 && /^[prnbqkPRNBQK1-8]+(\/[prnbqkPRNBQK1-8]+){7} [wb]( |$)/.test(one);
    if (fenLike) {
      var parts = one.split(' ');
      if(parts.length>6)return {error:'A FEN must have at most six fields.'};
      var defaults = ['', 'w', '-', '-', '0', '1'];
      for (var i = parts.length; i < 6; i++) parts.push(defaults[i]);
      var fen = parts.slice(0, 6).join(' ');
      var v = validateFen(fen);
      if (!v.ok) return { error: 'That looks like a FEN, but it is not valid: ' + v.error.replace(/^Invalid FEN: /, '') };
      try { assertPosition(fen); } catch (e) { return { error: e.message || 'That FEN is not a legal position.' }; }
      return { type: 'fen', fen: fen };
    }
    var g = new Chess();
    try { g.loadPgn(t); } catch (e) {
      return { error: 'Could not read that as a PGN or a FEN. ' + String(e.message || e).split('\n')[0] };
    }
    var moves = g.history({ verbose: true });
    var headers = g.getHeaders();
    if (!moves.length) {
      if (headers.FEN) { try { assertPosition(headers.FEN); } catch(e) { return {error:e.message}; } return { type: 'fen', fen: headers.FEN }; }
      return { error: 'No moves found in that PGN.' };
    }
    try { assertPosition(moves[0].before); } catch(e) { return {error:e.message}; }
    return { type: 'pgn', moves: moves, headers: headers };
  }

  /* ---------- analysis ---------- */
  function terminalEval(fen) {
    var c = new Chess(fen);
    if (c.isCheckmate()) return { terminal: 'mate', lines: [], score: { mate: 0 } };
    if (c.isDraw() || c.isStalemate() || c.isInsufficientMaterial()) return { terminal: 'draw', lines: [], score: { cp: 0 } };
    return null;
  }

  function seeLoss(fenAfter, mover, to) {
    var ch = new Chess(fenAfter);
    var opp = mover === 'w' ? 'b' : 'w';
    var vals = function (color) {
      return ch.attackers(to, color).map(function (s) { return VAL[ch.get(s).type]; }).sort(function (a, b) { return a - b; });
    };
    function swap(a, b, on) {
      if (!a.length) return 0;
      return Math.max(0, on - swap(b, a.slice(1), a[0]));
    }
    var onSq = VAL[ch.get(to).type];
    return swap(vals(opp), vals(mover), onSq);
  }

  function classify(i, moves, E, prevLoss) {
    var m = moves[i], A = E[i], B = E[i + 1];
    var top = A.lines[0], second = A.lines[1];
    if (!top) return { key: 'good', cpLoss: 0, loss: 0, winBefore: win(A.score), winAfter: 100-win(B.score), played: m.from+m.to+(m.promotion||'') };
    var winBefore = win(top.score);
    var played = m.from + m.to + (m.promotion || '');
    var idx = -1;
    A.lines.forEach(function (l, j) { if (idx < 0 && l.pv[0] === played) idx = j; });
    var winAfter = idx >= 0 ? win(A.lines[idx].score) : 100 - win(B.score);
    var loss = Math.max(0, winBefore - winAfter);
    var cpAfter = idx >= 0 ? cpOf(A.lines[idx].score) : -cpOf(B.score);
    var cpLoss = idx === 0 ? 0 : clamp(cpOf(top.score) - cpAfter, 0, 500);
    var isTop = loss <= 0.3;
    var key;

    var isBook = !!OPEN[epd(m.after)] && loss <= 5;
    if (isBook) {
      key = 'book';
    } else {
      var sacrificed = false;
      if (loss <= 2 && 'nbrq'.indexOf(m.piece) >= 0) {
        var cap = m.captured ? VAL[m.captured] : 0;
        var lost = seeLoss(m.after, m.color, m.to);
        sacrificed = (cap - lost) <= -2;
      }
      var mateSac = top.score.mate !== undefined && top.score.mate >= 2 && top.score.mate <= 4;
      var recapture = i > 0 && moves[i - 1].captured && moves[i - 1].to === m.to;
      if (loss <= 2 && sacrificed && (winBefore < 85 || mateSac) && winAfter >= 40) key = 'brilliant';
      else if (isTop && !recapture && second && (winBefore - win(second.score)) >= 12 && winBefore > 10 && winBefore < 92) key = 'great';
      else if (isTop) key = 'best';
      else if (loss <= 2) key = 'excellent';
      else if (loss <= 5) key = 'good';
      else if (loss <= 10) key = 'inaccuracy';
      else if (loss <= 20) key = 'mistake';
      else key = 'blunder';
      if ((key === 'inaccuracy' || key === 'mistake') && prevLoss >= 10) key = 'miss';
    }
    return { key: key, cpLoss: cpLoss, loss: loss, winBefore: winBefore, winAfter: winAfter, played: played };
  }

  function accuracyFor(color, moves, res, wp) {
    var n = moves.length, ws = clamp(Math.floor(n / 10), 2, 8), accs = [], wts = [];
    for (var i = 0; i < n; i++) {
      if (moves[i].color !== color) continue;
      var a = clamp(103.1668 * Math.exp(-0.04354 * res[i].loss) - 3.1669 + 1, 0, 100);
      var s = Math.max(0, i - Math.floor(ws / 2)), e = Math.min(wp.length, s + ws + 1);
      var seg = wp.slice(s, e), mean = seg.reduce(function (x, y) { return x + y; }, 0) / seg.length;
      var sd = Math.sqrt(seg.reduce(function (x, y) { return x + (y - mean) * (y - mean); }, 0) / seg.length);
      accs.push(a); wts.push(clamp(sd, 0.5, 12));
    }
    if (!accs.length) return null;
    var sw = 0, swa = 0, inv = 0;
    for (var j = 0; j < accs.length; j++) { sw += wts[j]; swa += wts[j] * accs[j]; inv += 1 / Math.max(accs[j], 0.5); }
    return (swa / sw + accs.length / inv) / 2;
  }

  function eloFor(color, moves, res) {
    var sum = 0, n = 0;
    for (var i = 0; i < moves.length; i++) {
      if (moves[i].color !== color || res[i].key === 'book') continue;
      sum += res[i].cpLoss; n++;
    }
    if (!n) return null;
    var acpl = sum / n;
    return Math.round(clamp(3100 * Math.exp(-0.01 * acpl), 400, 3000) / 50) * 50;
  }

  var session = null; // {fens, moves, E, res, mode}
  var ply = 0;

  function setBusy(busy, text, frac) {
    els.analyze.setAttribute('aria-busy', busy ? 'true' : 'false');
    els['analyze-label'].textContent = text;
    els.prog.style.width = busy && frac ? Math.round(frac * 100) + '%' : '0';
  }
  function showMsg(text, info) {
    els.msg.hidden = !text; els.msg.textContent = text || '';
    els.msg.className = 'msg' + (info ? ' info' : '');
  }

  var running = false;
  function onAnalyze() {
    if (running) { cancelled = true; if (engine) engine.stop(); return; }
    showMsg('');
    var parsed = parseInput(els.input.value);
    if (parsed.error) { showMsg(parsed.error); return; }
    var depth = +els.depth.value;
    running = true; cancelled = false;
    setBusy(true, 'Loading engine\u2026', 0);
    showMsg('The engine file is about 7 MB and only loads once.', true);
    activeAnalysisInput = els.input.value.trim();
    setImportOpen(true);
    document.body.classList.remove('focus-board');$('board-focus').setAttribute('aria-pressed','false');selectTools('Import');
    updateBusyUI();
    Promise.all([ensureEngine(), openingsReady]).then(function () {
      showMsg('');
      if (cancelled) return;
      return parsed.type === 'fen' ? runFen(parsed.fen, depth) : runPgn(parsed, depth);
    }).catch(function (e) {
      if (!cancelled) { showMsg('Analysis failed. ' + (e && e.message ? e.message : '')); if(session)goTo(ply); else if(positionSession)restoreFen(); }
    }).then(function () {
      running = false; setBusy(false, 'Analyze game', 0); updateBusyUI();
      if (cancelled) {showMsg('Analysis stopped. Any previous review is unchanged.', true); if(session)goTo(ply); else if(positionSession)restoreFen(); else {renderBoard(START_FEN,null,null,null);updateBoardControls();}}
    });
  }

  function lineSan(fen, pv, max) {
    var c = new Chess(fen), out = [], num = +fen.split(' ')[5] || 1, white = fen.split(' ')[1] === 'w';
    for (var i = 0; i < pv.length && i < max; i++) {
      var u = pv[i], mv;
      try { mv = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; }
      if (!mv) break;
      out.push((white ? num + '. ' : (i === 0 ? num + '\u2026 ' : '')) + mv.san);
      if (!white) num++;
      white = !white;
    }
    return out.join(' ');
  }
  function uciSan(fen, u) {
    try { var mv = new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return mv ? mv.san : u; } catch (e) { return u; }
  }

  function runFen(fen, depth) {
    setBusy(true, 'Analyzing… · tap to stop', 0.05);
    var term = terminalEval(fen);
    var p = term ? Promise.resolve(term) : engine.analyse(fen, depth, 3).then(function (lines) {
      if (!lines.length) throw new Error('The engine returned no result.');
      return { lines: lines, score: lines[0].score };
    });
    return p.then(function (E) {
      if (cancelled) return;
      var stm = fen.split(' ')[1];
      var wScore = stm === 'w' ? E.score : neg(E.score);
      session = null; positionSession = { fen: fen, E: E, depth: depth, input: activeAnalysisInput }; variation = null; selectedSquare = null;
      els.nav.hidden = true; els.status.hidden = true; els.movelist.hidden = true;
      els.sub.textContent = 'Position analysis';
      var best = E.lines[0] ? E.lines[0].pv[0] : null;
      renderBoard(fen, null, null, best);
      setBar(stm === 'w' ? win(E.score) : 100 - win(E.score));
      var h = '<h2>Position evaluation</h2><div class="big">' + (E.terminal === 'mate' ? 'Checkmate' : E.terminal === 'draw' ? 'Draw' : fmtScore(wScore)) + '</div>';
      h += '<p class="meta">' + (stm === 'w' ? 'White' : 'Black') + ' to move \u00b7 depth ' + depth + ' \u00b7 scores are from White\'s point of view</p>';
      if (E.lines.length) {
        h += '<div class="lines">';
        E.lines.forEach(function (l) {
          var ws = stm === 'w' ? l.score : neg(l.score);
          h += '<div class="ln"><b>' + fmtScore(ws) + '</b><span>' + esc(lineSan(fen, l.pv, 8)) + '</span></div>';
        });
        h += '</div>';
      }
      els.report.innerHTML = h; els.report.hidden = true;
      afterFen();progress.positions++;activity('Position analysis');selectTools('Insights');
      scrollToBoard();
    });
  }

  function runPgn(parsed, depth) {
    var moves = parsed.moves, headers = parsed.headers;
    var fens = [moves[0].before].concat(moves.map(function (m) { return m.after; }));
    var N = moves.length, E = [];
    var chain = Promise.resolve();
    fens.forEach(function (fen, i) {
      chain = chain.then(function () {
        if (cancelled) return;
        setBusy(true, 'Analyzing ' + (i + 1) + ' / ' + fens.length + ' \u00b7 tap to stop', (i + 1) / fens.length);
        var term = terminalEval(fen);
        if (term) { E[i] = term; return; }
        return engine.analyse(fen, depth, 3).then(function (lines) {
          if (cancelled) return;
          if (!lines.length) throw new Error('The engine returned no result.');
          E[i] = { lines: lines, score: lines[0].score };
        });
      });
    });
    return chain.then(function () {
      if (cancelled) return;
      var res = [], wp = [];
      var s0 = E[0].score, stm0 = fens[0].split(' ')[1];
      wp.push(stm0 === 'w' ? win(s0) : 100 - win(s0));
      var prevLoss = 0;
      for (var i = 0; i < N; i++) {
        var r = classify(i, moves, E, prevLoss);
        res.push(r); prevLoss = r.loss;
        wp.push(moves[i].color === 'w' ? r.winAfter : 100 - r.winAfter);
      }
      session = { fens: fens, moves: moves, E: E, res: res, wp: wp, headers: headers, depth: depth, input: activeAnalysisInput };
      positionSession = null; variation = null; selectedSquare = null;
      buildReport();
      buildMoveList();
      els.nav.hidden = false; els.status.hidden = false; els.movelist.hidden = false;
      goTo(0);
      afterPgn();progress.analyses++;activity('Game analysis · '+moves.length+' half-moves');selectTools('Insights');
      scrollToBoard();
    });
  }

  function scrollToBoard() { if (window.innerWidth < 681) document.getElementById('board-column').scrollIntoView({behavior:'smooth',block:'start'}); }

  /* ---------- report ---------- */
  function buildReport() {
    var S = session, hd = S.headers, counts = { w: {}, b: {} };
    RATINGS.forEach(function (r) { counts.w[r.k] = 0; counts.b[r.k] = 0; });
    S.res.forEach(function (r, i) { counts[S.moves[i].color][r.key]++; });
    var accW = accuracyFor('w', S.moves, S.res, S.wp), accB = accuracyFor('b', S.moves, S.res, S.wp);
    var eloEW = eloFor('w', S.moves, S.res), eloEB = eloFor('b', S.moves, S.res);
    var fmtE = function (e) { return e === null ? '\u2013' : e; };
    var fmtA = function (a) { return a === null ? '\u2013' : a.toFixed(1) + '%'; };
    var nameW = hd.White && hd.White !== '?' ? hd.White : 'White', nameB = hd.Black && hd.Black !== '?' ? hd.Black : 'Black';
    var eloW = hd.WhiteElo && hd.WhiteElo !== '?' ? ' (' + hd.WhiteElo + ')' : '', eloB = hd.BlackElo && hd.BlackElo !== '?' ? ' (' + hd.BlackElo + ')' : '';
    var opening = '';
    for (var i = S.moves.length - 1; i >= 0; i--) { var o = OPEN[epd(S.moves[i].after)]; if (o) { opening = o[0] + ' \u00b7 ' + o[1]; break; } }
    var h = '<h2>Game report</h2><div class="players">' +
      '<div class="pl"><div class="nm"><span class="sw w"></span><span>' + esc(nameW + eloW) + '</span></div><div class="acc">' + fmtA(accW) + '</div><div class="acc-l">Accuracy</div><div class="elo">Est. rating <b>' + fmtE(eloEW) + '</b></div></div>' +
      '<div class="pl"><div class="nm"><span class="sw b"></span><span>' + esc(nameB + eloB) + '</span></div><div class="acc">' + fmtA(accB) + '</div><div class="acc-l">Accuracy</div><div class="elo">Est. rating <b>' + fmtE(eloEB) + '</b></div></div></div>';
    var bits = [];
    if (hd.Result && hd.Result !== '*') bits.push('Result ' + esc(hd.Result));
    bits.push(S.moves.length + ' half-moves');
    bits.push('depth ' + S.depth);
    if (opening) bits.push(esc(opening));
    h += '<p class="meta">' + bits.join(' \u00b7 ') + '</p>';
    h += '<table class="rt"><thead><tr><td>Move quality</td><td class="n">White</td><td class="n">Black</td></tr></thead><tbody>';
    RATINGS.forEach(function (r) {
      var w = counts.w[r.k], b = counts.b[r.k];
      h += '<tr><td><span class="lab">' + badge(r.k) + r.label + '</span></td><td class="n' + (w ? '' : ' z') + '">' + w + '</td><td class="n' + (b ? '' : ' z') + '">' + b + '</td></tr>';
    });
    h += '</tbody></table>';
    els.report.innerHTML = h; els.report.hidden = false;
  }

  function buildMoveList() {
    var S = session, h = '', open = false;
    S.moves.forEach(function (m, i) {
      var full = m.before.split(' ')[5];
      if (m.color === 'w') { h += '<span class="mn">' + full + '.</span>'; }
      else if (i === 0) { h += '<span class="mn">' + full + '.</span><span></span>'; }
      h += '<button type="button" class="mv" data-ply="' + (i + 1) + '">' + esc(m.san) + badge(S.res[i].key) + '</button>';
    });
    els.ml.innerHTML = h;
  }

  /* ---------- navigation ---------- */
  function goTo(p) {
    var S = session; if (!S) return;
    variation = null; selectedSquare = null; show('nav',true); show('status',true);
    ply = clamp(p, 0, S.moves.length);
    var fen = S.fens[ply], E = S.E[ply];
    var last = null, rating = null, arrow = null, top = '', sub = '';
    var stm = fen.split(' ')[1];
    var wScore = stm === 'w' ? E.score : neg(E.score);
    if (ply > 0) {
      var m = S.moves[ply - 1], r = S.res[ply - 1], A = S.E[ply - 1];
      last = { from: m.from, to: m.to }; rating = r.key;
      var full = m.before.split(' ')[5];
      top = '<div class="st-top"><span>' + full + (m.color === 'w' ? '. ' : '\u2026 ') + esc(m.san) + '</span>' + badge(r.key) + '<span class="lbl">' + RBY[r.key].label + '</span></div>';
      var evTxt = E.terminal === 'mate' ? 'Checkmate' : E.terminal === 'draw' ? 'Draw' : fmtScore(wScore);
      var parts = [evTxt];
      if (r.key === 'book') {
        var o = OPEN[epd(m.after)]; if (o) parts.push(esc(o[0] + ' \u00b7 ' + o[1]));
      } else if (['best', 'brilliant', 'great'].indexOf(r.key) < 0 && A.lines[0]) {
        var bu = A.lines[0].pv[0], bw = m.color === 'w' ? A.lines[0].score : neg(A.lines[0].score);
        parts.push('Best was ' + esc(uciSan(S.fens[ply - 1], bu)) + ' (' + fmtScore(bw) + ')');
        arrow = null;
      }
      sub = parts.join(' \u00b7 ');
    } else {
      top = '<div class="st-top"><span>Start of game</span></div>';
      sub = fmtScore(wScore);
    }
    if (!arrow && E.lines[0]) arrow = E.lines[0].pv[0];
    renderBoard(fen, last, rating, arrow);
    setBar(stm === 'w' ? win(E.score) : 100 - win(E.score));
    els.status.innerHTML = top + '<div class="st-sub">' + sub + '</div>';
    els.sub.textContent = (ply === 0 ? 'Start of game' : 'After half-move ' + ply + ' of ' + S.moves.length) + ' · ' + (stm === 'w' ? 'White' : 'Black') + ' to move';
    els['b-first'].disabled = els['b-prev'].disabled = ply === 0;
    els['b-next'].disabled = els['b-last'].disabled = ply === S.moves.length;
    updatePositionInsights(); updateGraphCursor(); updateBoardControls();
    var cur = els.ml.querySelector('.mv.cur'); if (cur) cur.classList.remove('cur');
    if (ply > 0) {
      var btn = els.ml.querySelector('.mv[data-ply="' + ply + '"]');
      if (btn) {
        btn.classList.add('cur');
        var top0 = btn.offsetTop, h0 = els.ml.clientHeight;
        if (top0 < els.ml.scrollTop || top0 + btn.offsetHeight > els.ml.scrollTop + h0) els.ml.scrollTop = Math.max(0, top0 - h0 / 2);
      }
    }
  }

  els.flip.addEventListener('click', function () {
    flipped = !flipped;
    els.flip.setAttribute('aria-pressed', flipped ? 'true' : 'false');
    document.getElementById('evalbar').classList.toggle("inv", flipped);
    if (page === "editor") drawEditor(); else if (lastRender) renderBoard.apply(null, lastRender);
  });
  els.analyze.addEventListener('click', onAnalyze);
  els['b-first'].addEventListener('click', function () { goTo(0); });
  els['b-prev'].addEventListener('click', function () { goTo(ply - 1); sound(); });
  els['b-next'].addEventListener('click', function () { goTo(ply + 1); sound(); });
  els['b-last'].addEventListener('click', function () { goTo(session ? session.moves.length : 0); });
  els.ml.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.mv') : null;
    if (b) goTo(+b.getAttribute('data-ply'));
  });
  document.addEventListener('keydown', function (e) {
    if (!session || page !== 'analysis' || variation) return;
    var t = e.target && e.target.tagName;
    if (t === 'TEXTAREA' || t === 'SELECT' || t === 'INPUT') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(ply - 1); sound(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(ply + 1); sound(); }
  });
  els.example.addEventListener('click', function () {
    els.input.value = '[Event "Opera Game"]\n[Site "Paris FRA"]\n[Date "1858.??.??"]\n[White "Paul Morphy"]\n[Black "Duke Karl / Count Isouard"]\n[Result "1-0"]\n\n' +
      '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
    els.input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  /* ---------- Chessalytic workspace ---------- */
  const $ = id => document.getElementById(id);
  const all = (sel,root=document) => Array.from(root.querySelectorAll(sel));
  const show = (id, visible) => { $(id).hidden = !visible; };
  const text = (id, value) => { $(id).textContent = value; };
  const listen = (id, event, handler) => $(id).addEventListener(event,handler);
  let page = 'analysis', positionSession = null, variation = null, selectedSquare = null;
  let draftFen = START_FEN, activeAnalysisInput = '', analysisBoard = null, toastTimer, editorBoard = {}, editorPiece = 'wq', editorSource = START_FEN, trainingMode='puzzle', task=null;
  let puzzles=[], puzzleIndex=0, solvedPuzzles=0, saved=[];
  let graphPoints=[];
  const storageKey='chessalytic.review.v2';
  const sideName = c => c==='w'?'White':'Black';
  function notify(message) { text('toast',message); show('toast',true); clearTimeout(toastTimer); toastTimer=setTimeout(()=>show('toast',false),2800); }
  function safeRead(key, fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch(e){return fallback;}}
  function safeWrite(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch(e){return false;}}
  const prefKey='chessalytic.preferences.v2', progressKey='chessalytic.progress.v2', historyKey='chessalytic.play-history.v2', activeKey='chessalytic.active-game.v2';
  const defaultPrefs={board:'slate',accent:'gold',legal:true,volume:65,depth:14};
  let prefs={...defaultPrefs,...safeRead(prefKey,{})};
  let progress={analyses:0,positions:0,solved:0,assisted:0,attempts:0,streak:0,best:0,openings:0,games:0,daily:null,activity:[],...safeRead(progressKey,{})};
  function saveProgress(){safeWrite(progressKey,progress);updateStats();}
  function activity(label){progress.activity=[{label,date:Date.now()},...(Array.isArray(progress.activity)?progress.activity:[])].slice(0,30);saveProgress();}
  function updateStats(){text('home-analyses',progress.analyses);text('home-puzzles',progress.solved);text('home-games',progress.games);text('train-streak',progress.streak);text('train-solved',progress.solved);text('train-best',progress.best);}
  function renderDashboard(){const stats=[['Game reviews',progress.analyses],['Position reviews',progress.positions],['Unaided puzzles',progress.solved],['Solved with help/retries',progress.assisted],['Puzzle attempts',progress.attempts],['Best streak',progress.best],['Opening lines completed',progress.openings],['Games finished',progress.games],['Saved reviews',getSaved().length]];$('dashboard-stats').innerHTML=stats.map(([label,v])=>'<div class="stat-item"><small>'+esc(label)+'</small><strong>'+esc(v)+'</strong></div>').join('');$('activity-list').innerHTML=progress.activity.length?progress.activity.map(a=>'<div class="activity-row"><strong>'+esc(a.label)+'</strong><small>'+esc(new Date(a.date).toLocaleDateString())+'</small></div>').join(''):'<p class="empty-text">Your completed games, puzzles and reviews will appear here.</p>';}
  function applyPrefs(){let root=document.documentElement;root.dataset.board=prefs.board;root.dataset.accent=prefs.accent;root.dataset.legal=prefs.legal?'on':'off';safeWrite(prefKey,prefs);}
  function renderSettings(){$('setting-theme').value=document.documentElement.dataset.theme;$('setting-board').value=prefs.board;$('setting-accent').value=prefs.accent;$('setting-legal').checked=prefs.legal;$('setting-sound').checked=soundEnabled;$('setting-volume').value=prefs.volume;$('setting-depth').value=String(prefs.depth);}
  let soundEnabled=safeRead('chessalytic.sound',true), audioCtx=null, feedback=null;
  function updateSound(){text('sound',soundEnabled?'♪':'♪̸');$('sound').setAttribute('aria-pressed',String(soundEnabled));$('sound').title=soundEnabled?'Mute sounds':'Enable sounds';}
  function sound(kind='move'){if(!soundEnabled||!prefs.volume)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioCtx=audioCtx||new AC();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});const t=audioCtx.currentTime;const notes=kind==='correct'?[523,784]:kind==='wrong'?[220,165]:kind==='capture'?[160,110]:kind==='check'?[440,660]:[290];notes.forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),start=t+i*.09;o.type=kind==='move'||kind==='capture'?'triangle':'sine';o.frequency.setValueAtTime(f,start);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(Math.max(.0001,.13*prefs.volume/100),start+.008);g.gain.exponentialRampToValueAtTime(.0001,start+.12);o.connect(g);g.connect(audioCtx.destination);o.start(start);o.stop(start+.13);});}catch(e){}}
  updateSound();listen('sound','click',()=>{soundEnabled=!soundEnabled;safeWrite('chessalytic.sound',soundEnabled);updateSound();if(soundEnabled)sound();});
  function clearBoardFeedback(){feedback=null;show('board-feedback',false);show('board-next',false);}
  function boardFeedback(kind,message,from,to){feedback={kind,from,to};const el=$('board-feedback');el.dataset.kind=kind;text('board-feedback',message);show('board-feedback',true);decorateBoard();}
  listen('board-next','click',()=>$('next-task').click());
  function currentFen(){return lastRender?.[0]||START_FEN;}
  function baseFen(){return session?session.fens[ply]:positionSession?positionSession.fen:draftFen;}
  function getWhiteScore(fen,E){return fen.split(' ')[1]==='w'?E.score:neg(E.score);}
  function evalLabel(fen,E){return E.terminal==='mate'?'Mate':E.terminal==='draw'?'Draw':fmtScore(getWhiteScore(fen,E));}
  function whiteChance(fen,E){return fen.split(' ')[1]==='w'?win(E.score):100-win(E.score);}
  function setBoardEvaluation(fen,E){setBar(whiteChance(fen,E));text('eval-text',evalLabel(fen,E));}
  function uci(m){return m.from+m.to+(m.promotion||'');}
  function moveUci(game,u){return game.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});}
  function moveName(m){return m.before.split(' ')[5]+(m.color==='w'?'. ':'… ')+m.san;}
  function assertPosition(fen){
    const v=validateFen(fen); if(!v.ok)throw Error(v.error);
    const ff=fen.split(' ');if(!/^\d+$/.test(ff[4])||!/^\d+$/.test(ff[5])||+ff[4]>10000||+ff[5]>10000)throw Error('Invalid FEN move counters.');
    const game=new Chess(fen), fields=fen.split(' '), opposite=fields[1]==='w'?'b':'w';
    const king=game.findPiece({type:'k',color:opposite})[0];
    if(game.isAttacked(king,fields[1]))throw Error('Invalid position: the side that just moved cannot be in check.');
    if(fields[3]!=='-'){const ep=fields[3],rank=Number(ep[1]),pawnSquare=ep[0]+(rank+(fields[1]==='w'?-1:1)),originSquare=ep[0]+(rank+(fields[1]==='w'?1:-1));if(game.get(ep)||game.get(originSquare)||game.get(pawnSquare)?.type!=='p'||game.get(pawnSquare)?.color!==opposite)throw Error('Invalid en passant square: the preceding double pawn move is not possible.');}
    const castling={K:['e1','h1','w'],Q:['e1','a1','w'],k:['e8','h8','b'],q:['e8','a8','b']};
    for(const c of fields[2])if(c!=='-'){const [k,r,color]=castling[c]||[];if(game.get(k)?.type!=='k'||game.get(k)?.color!==color||game.get(r)?.type!=='r'||game.get(r)?.color!==color)throw Error('Castling rights require the corresponding king and rook on their starting squares.');}
    for(const color of ['w','b']){
      let count=0,pawns=0; for(const row of game.board())for(const p of row)if(p?.color===color){count++;if(p.type==='p')pawns++;}
      if(count>16||pawns>8)throw Error('Invalid position: a side has too many pieces or pawns.');
    }
    return game;
  }
  function changeTheme(){const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;safeWrite('chessalytic.theme',next);textTheme();}
  function textTheme(){let dark=document.documentElement.dataset.theme==='dark';$('theme').setAttribute('aria-pressed',String(!dark));$('theme').innerHTML=dark?'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>':'<svg viewBox="0 0 24 24"><path d="M20.5 14.5A9 9 0 0 1 9.5 3.5 9 9 0 1 0 20.5 14.5Z"/></svg>';}
  document.documentElement.dataset.theme=safeRead('chessalytic.theme','dark')==='light'?'light':'dark';textTheme();listen('theme','click',changeTheme);
  async function copy(value){try{await navigator.clipboard.writeText(value);notify('Copied to clipboard');}catch(e){const t=document.createElement('textarea');t.value=value;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();try{if(!document.execCommand('copy'))throw Error();notify('Copied to clipboard');}catch(e){notify('Copy unavailable in this browser.');}t.remove();}}
  listen('copy-fen','click',()=>copy(page==='editor'?editorFen():currentFen()));
  listen('share-position','click',()=>copy(location.origin+location.pathname+'#analysis?fen='+encodeURIComponent(currentFen())));
  function setImportOpen(open){show('import-body',open);$('toggle-import').setAttribute('aria-expanded',String(open));text('toggle-import',open?'Hide import':'New analysis');}
  function reviewReady(){show('toggle-import',true);show('import-tag',false);setImportOpen(false);}
  listen('toggle-import','click',()=>setImportOpen($('import-body').hidden));
  function updateBusyUI(){
    for(const b of all('.site-tab'))b.disabled=running;
    for(const id of ['depth','file','example','clear-input','input','analyze-variation'])$(id).disabled=running;
    if(running){variation=null;selectedSquare=null;}
    decorateBoard();
    $('explore').disabled=running;$('toggle-import').disabled=running;
  }
  const pageInfo={
    home:['Home','Your personal chess workspace.',''],
    analysis:['Game analysis','Review your games, find the turning points, and explore better moves.','Analysis board'],
    editor:['Position editor','Create a custom chess position and send it to the engine.','Position setup'],
    play:['Play chess','Challenge a computer or a friend on the same device.','Game board'],
    training:['Training','Practice critical moves from your games or memorize opening lines.','Training board'],
    library:['Your library','Open your saved analyses without running the engine again.',''],
    dashboard:['Your progress','Track your reviews, practice sessions and local games.',''],
    learn:['Learn chess','Build a foundation and practice key ideas.',''],
    settings:['Settings','Make the workspace your own.','']
  };
  function switchPage(next){
    if(running&&next!==page){notify('Stop or finish the current analysis first.');return;}
    if(!pageInfo[next])next='home';const pageChanged=next!==page;
    if(page==='analysis'&&next!==page){analysisBoard=lastRender?.[0]||START_FEN;editorSource=analysisBoard;}
    if(page==='play'&&next!=='play'){pauseClock();stopBot();persistPlay();}
    document.body.classList.remove('focus-board');$('board-focus').setAttribute('aria-pressed','false');closeMore();
    page=next;document.body.dataset.page=next;selectedSquare=null;variation=null;clearBoardFeedback();show('workspace',next!=='home');
    all('.site-tab').forEach(b=>{const active=b.dataset.page===next;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    $('more-toggle').classList.toggle('active',['dashboard','editor','library','learn','settings'].includes(next));
    for(const name of Object.keys(pageInfo))show(name+'-panel',name===next);
    text('page-title',pageInfo[next][0]);text('page-description',pageInfo[next][1]);text('board-title',pageInfo[next][2]);
    $('workspace').classList.toggle('library-view',['library','dashboard','learn','settings'].includes(next));
    all('.analysis-only').forEach(el=>el.hidden=next!=='analysis'||!session);
    show('explore-controls',next==='analysis');$('evalbar').style.visibility=next==='analysis'?'visible':'hidden';
    show('clock-top',false);show('clock-bottom',false);show('nav',next==='analysis'&&!!session);show('status',next==='analysis'&&!!session);
    if(next==='analysis'){if(session){goTo(ply);show('nav',true);show('status',true);}else if(positionSession)restoreFen();else{renderBoard(draftFen,null,null,null);setBar(50);text('eval-text','–');text('sub',draftFen===START_FEN?'Starting position':'Shared position');text('board-hint','Import a game to begin reviewing moves.');}updateBoardControls();}
    if(next==='editor'){loadEditor(editorSource);text('board-hint','Tap a square to place the selected piece.');}
    if(next==='training'){if(task){setFlipped(task.kind==='opening'?task.side==='b':task.originalSide==='b');drawTask();if(task.kind==='puzzle'&&task.finished&&task.original.level!=='daily')show('board-next',true);}else{show('training-task',false);renderBoard(START_FEN,null,null,null);text('sub','Choose a practice mode');text('board-hint','Select a practice mode to begin.');}updatePuzzleInfo();}
    if(next==='play'){if(playState){setFlipped(playState.mode==='bot'&&playState.side==='b');resumeClock();drawPlay();maybeBot();}else{renderBoard(START_FEN,null,null,null);text('sub','Choose an opponent');text('board-hint','Start a new game to play.');}}
    if(next==='library')renderLibrary();if(next==='dashboard')renderDashboard();if(next==='settings')renderSettings();if(next==='home'){updateStats();renderHomeHub();}
    if(location.hash!=='#'+next)history.replaceState(null,'','#'+next);if(pageChanged)window.scrollTo?.(0,0);
  }
  all('.site-tab').filter(b=>b.dataset.page).forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.page)));
  document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();switchPage('home');});
  all('[data-open-page]').forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.openPage)));
  window.addEventListener('hashchange',()=>switchPage(location.hash.slice(1)));
  listen('clear-input','click',()=>{els.input.value='';showMsg('');});
  listen('file','change',async e=>{const file=e.target.files[0];if(!file)return;if(file.size>2*1024*1024){showMsg('Please choose a single PGN or FEN under 2 MB.');return;}try{els.input.value=await file.text();showMsg('File loaded. Select Analyze game.',true);}catch(err){showMsg('Could not read that file.');}e.target.value='';});
  function materialBalance(fen){const val={p:1,n:3,b:3,r:5,q:9,k:0};let material={w:0,b:0};for(const row of new Chess(fen).board())for(const piece of row)if(piece)material[piece.color]+=val[piece.type];return material.w-material.b;}
  function describeMaterial(fen){const m=materialBalance(fen);return m===0?'Material even':(m>0?'White':'Black')+' +'+Math.abs(m)+' material';}
  function updateBoardControls(){
    const enabled=page==='analysis'&&!running;
    show('reset-variation',!!variation);show('variation-undo',!!variation);show('explore',!variation);
    $('explore').disabled=!enabled;$('variation-undo').disabled=!variation?.game?.history().length;
    if(page==='analysis'){text('material',describeMaterial(currentFen()));if(!variation)text('board-hint',session?'Navigate moves, or select a graph point. The green arrow shows the engine’s next move.':positionSession?'Green arrow: engine’s top move. Explore a continuation to try alternatives.':'Import a game or explore legal moves on the board.');}
    decorateBoard();
  }
  const pieceNames={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
  function tacticalReply(fen,pv){try{const g=new Chess(fen),m=moveUci(g,pv[0]);let s='The opponent’s top reply is '+m.san;if(m.captured)s+=' (captures a '+pieceNames[m.captured]+')';if(g.isCheckmate())s+=' and ends the game in mate';else if(g.isCheck())s+=' and gives check';return s+'.';}catch(e){return '';}}
  function lineConsequence(fen,pv){try{const g=new Chess(fen),initial=materialBalance(fen),moves=[];for(const u of pv.slice(0,6))moves.push(moveUci(g,u));if(g.isCheckmate())return 'The suggested continuation ends in checkmate.';const diff=materialBalance(g.fen())-initial;if(diff)return 'In the displayed continuation, '+(diff>0?'White':'Black')+' gains '+Math.abs(diff)+' net material points after '+moves.length+' half-moves.';return '';}catch(e){return '';}}
  function updatePositionInsights(){
    if(page!=='analysis'||variation)return;
    const S=session, fen=S?S.fens[ply]:positionSession?.fen, E=S?S.E[ply]:positionSession?.E;
    if(!fen||!E)return;
    text('position-depth','Depth '+(S?S.depth:positionSession.depth));setBoardEvaluation(fen,E);
    let h='<div class="insight-eval"><strong>'+esc(evalLabel(fen,E))+'</strong><span class="meta">'+sideName(fen.split(' ')[1])+' to move · White perspective</span></div>';
    if(S&&ply>0){
      const m=S.moves[ply-1],r=S.res[ply-1],A=S.E[ply-1],before=m.before,best=A.lines[0],bestSan=best?uciSan(before,best.pv[0]):null;
      let desc='';
      if(r.key==='book')desc='This position appears in the opening database. The engine finds the move close to its top choice.';
      else if(r.key==='brilliant')desc='The move appears to offer material while preserving the evaluation. This is a heuristic brilliant classification, not a proven sacrifice.';
      else if(r.key==='great')desc='The engine found this move considerably stronger than its next candidate.';
      else if(r.loss<=2)desc='This move preserves almost all of the estimated winning chance.';
      else desc='This move gives up about '+r.loss.toFixed(1)+' percentage points of estimated winning chance.';
      if(bestSan&&best.pv[0]!==r.played){desc+=' Stockfish preferred '+bestSan+'.'; const actual=S.E[ply].lines[0];if(actual?.pv[0])desc+=' '+tacticalReply(fen,actual.pv); if(best.pv.length>1)desc+=' '+lineConsequence(before,best.pv);}
      h+='<div class="insight-explanation">'+badge(r.key)+' <strong>'+esc(moveName(m))+' · '+RBY[r.key].label+'</strong><br>'+esc(desc)+'</div>';
      if(best&&best.pv[0]!==r.played)h+='<button class="line-btn" data-line-kind="previous" data-line="0"><b>'+fmtScore(getWhiteScore(before,A))+'</b><span><strong>Better continuation</strong><br>'+esc(lineSan(before,best.pv,8))+'</span></button>';
    }
    if(E.lines.length){h+='<p class="meta" style="margin-top:12px">Engine continuations · select to explore</p>';E.lines.forEach((l,i)=>{const score=fen.split(' ')[1]==='w'?l.score:neg(l.score);h+='<button class="line-btn" data-line-kind="current" data-line="'+i+'"><b>'+fmtScore(score)+'</b><span>'+esc(lineSan(fen,l.pv,10))+'</span></button>';});}
    else h+='<p class="meta">'+(E.terminal==='mate'?'The game is over by checkmate.':'No further engine lines are available.')+'</p>';
    $('insight-content').innerHTML=h;show('line-actions',false);
  }
  listen('insight-content','click',e=>{let b=e.target.closest('[data-line]');if(!b||running)return;let previous=b.dataset.lineKind==='previous';let f=previous?session.fens[ply-1]:baseFen(),E=previous?session.E[ply-1]:session?session.E[ply]:positionSession?.E;let line=E?.lines[+b.dataset.line];if(!line)return;startVariation(f,line.pv);});
  function startVariation(fen=baseFen(),pv=[]){
    if(running)return;variation={game:new Chess(fen),origin:fen,pv:pv.slice(),index:0};selectedSquare=null;
    if(pv.length)stepLine();
    else renderVariation();
  }
  function stepLine(){if(!variation)return;const u=variation.pv[variation.index];if(u){try{moveUci(variation.game,u);variation.index++;}catch(e){variation.pv=[];}}renderVariation();}
  function renderVariation(){
    const h=variation.game.history({verbose:true}),last=h.at(-1),next=variation.pv[variation.index];renderBoard(variation.game.fen(),last,null,next||null);setBar(50);text('eval-text','–');
    text('sub','Exploring a variation · '+sideName(variation.game.turn())+' to move');show('status',false);show('nav',false);text('board-hint','Tap a piece, then a legal destination. Your original game is unchanged.');
    const moves=h.map(moveName).join(' ');$('insight-content').innerHTML='<p class="meta">Variation preview · no new engine evaluation yet</p><div class="insight-explanation">'+esc(moves||'Select a piece and make a move.')+'</div>'+(next?'<button class="secondary" id="line-next">Next engine move: '+esc(uciSan(variation.game.fen(),next))+'</button>':'');
    if($('line-next'))listen('line-next','click',stepLine);show('line-actions',true);updateBoardControls();
  }
  listen('explore','click',()=>startVariation());
  listen('reset-variation','click',()=>{variation=null;selectedSquare=null;if(session){show('nav',true);show('status',true);goTo(ply);}else if(positionSession)restoreFen();else{renderBoard(draftFen,null,null,null);text('sub',draftFen===START_FEN?'Starting position':'Shared position');$('insight-content').innerHTML='<p class="empty-text">Analyze a game or position to see engine lines.</p>';show('line-actions',false);updateBoardControls();}});
  listen('variation-undo','click',()=>{if(variation){variation.game.undo();variation.pv=[];variation.index=0;selectedSquare=null;renderVariation();}});
  listen('analyze-variation','click',()=>{if(!variation)return;els.input.value=variation.game.fen();onAnalyze();});
  function restoreFen(){const p=positionSession;variation=null;selectedSquare=null;renderBoard(p.fen,null,null,p.E.lines[0]?.pv[0]||null);text('sub','Position analysis · '+sideName(p.fen.split(' ')[1])+' to move');setBoardEvaluation(p.fen,p.E);show('nav',false);show('status',false);updatePositionInsights();updateBoardControls();}
  function afterFen(){reviewReady();show('export-annotated',false);['graph-card','critical-card','phase-card','movelist'].forEach(id=>show(id,false));show('review-actions',true);$('practice-game').hidden=true;text('export-pgn','Download FEN');restoreFen();}
  function afterPgn(){reviewReady();show('export-annotated',true);['graph-card','critical-card','phase-card','movelist','review-actions'].forEach(id=>show(id,true));$('practice-game').hidden=false;text('export-pgn','Download PGN');buildGraph();buildCritical();buildPhases();updatePositionInsights();updateBoardControls();applyMoveFilter();}
  function buildGraph(){
    const S=session,W=560,H=164,pad=26,N=S.fens.length-1;
    graphPoints=S.fens.map((fen,i)=>{let value=whiteChance(fen,S.E[i]);return {x:pad+(W-2*pad)*i/Math.max(1,N),y:12+(H-34)*(1-value/100),value};});
    const pts=graphPoints.map(p=>p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ');
    const middle=12+(H-34)/2;
    let h='<div class="graph-wrap"><svg class="graph-svg" viewBox="0 0 '+W+' '+H+'" aria-label="Estimated White winning chance by move" role="img"><defs><linearGradient id="graph-fill" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="var(--accent)" stop-opacity=".25"/><stop offset="1" stop-color="var(--accent)" stop-opacity=".02"/></linearGradient></defs>';
    [0,25,50,75,100].forEach(v=>{let y=12+(H-34)*(1-v/100);h+='<line x1="'+pad+'" x2="'+(W-pad)+'" y1="'+y+'" y2="'+y+'" stroke="var(--line)" stroke-dasharray="'+(v===50?'0':'3 4')+'"/>';if(v===0||v===50||v===100)h+='<text x="2" y="'+(y+4)+'" fill="var(--muted)" font-size="10">'+v+'</text>';});
    h+='<polygon points="'+pad+','+middle+' '+pts+' '+(W-pad)+','+middle+'" fill="url(#graph-fill)"/><polyline points="'+pts+'" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';
    S.res.forEach((r,i)=>{if(r.loss>=10){let p=graphPoints[i+1];h+='<circle cx="'+p.x+'" cy="'+p.y+'" r="3.4" fill="'+RBY[r.key].c+'" stroke="var(--field)" stroke-width="1"/>';}});
    h+='<line id="graph-cursor" x1="'+pad+'" x2="'+pad+'" y1="8" y2="'+(H-20)+'" stroke="var(--fg)" opacity=".7" stroke-width="1.2"/><circle id="graph-dot" cx="'+pad+'" cy="'+graphPoints[0].y+'" r="5" fill="var(--accent)" stroke="var(--fg)" stroke-width="1.5"/><text x="'+pad+'" y="'+(H-3)+'" font-size="10" fill="var(--muted)">Start</text><text x="'+(W-pad)+'" y="'+(H-3)+'" text-anchor="end" font-size="10" fill="var(--muted)">'+N+' half-moves</text></svg><input class="graph-range" type="range" min="0" max="'+N+'" value="'+ply+'" id="graph-range" aria-label="Move position"></div>';
    $('eval-graph').innerHTML=h;
    const svg=$('eval-graph').querySelector('svg');svg.addEventListener('click',e=>{if(running)return;const rect=svg.getBoundingClientRect(),x=(e.clientX-rect.left)*W/rect.width;goTo(Math.round((x-pad)/(W-2*pad)*N));});
    listen('graph-range','input',e=>{if(!running)goTo(+e.target.value);});updateGraphCursor();
  }
  function updateGraphCursor(){if(!session||!graphPoints[ply]||!$('graph-cursor'))return;let p=graphPoints[ply];$('graph-cursor').setAttribute('x1',p.x);$('graph-cursor').setAttribute('x2',p.x);$('graph-dot').setAttribute('cx',p.x);$('graph-dot').setAttribute('cy',p.y);$('graph-range').value=ply;text('graph-score',evalLabel(session.fens[ply],session.E[ply]));}
  function criticalMoves(){if(!session)return [];return session.res.map((r,i)=>({r,i,m:session.moves[i]})).filter(x=>x.r.loss>=5&&session.E[x.i].lines.length).sort((a,b)=>b.r.loss-a.r.loss);}
  function buildCritical(){const c=criticalMoves().slice(0,6);$('critical-list').innerHTML=c.length?c.map(({r,i,m})=>'<div class="critical-item">'+badge(r.key)+'<button class="text-btn" data-jump="'+(i+1)+'"><strong>'+esc(moveName(m))+' · '+RBY[r.key].label+'</strong><small>'+sideName(m.color)+' · Best: '+esc(uciSan(m.before,session.E[i].lines[0].pv[0]))+'</small></button><span class="critical-drop">−'+r.loss.toFixed(1)+' pp</span></div>').join(''):'<p class="empty-text">No moves lost at least five percentage points of estimated winning chance.</p>';}
  listen('critical-list','click',e=>{const b=e.target.closest('[data-jump]');if(b&&!running)goTo(+b.dataset.jump);});
  function phaseFor(m){let pieces=0;for(const row of new Chess(m.before).board())for(const p of row)if(p&&'nbrq'.includes(p.type))pieces+=VAL[p.type];return +m.before.split(' ')[5]<=10?'Opening':pieces<=18?'Endgame':'Middlegame';}
  function buildPhases(){let h='<div class="phase-row"><span></span><span class="meta">White</span><span class="meta">Black</span></div>';for(const phase of ['Opening','Middlegame','Endgame']){h+='<div class="phase-row"><strong>'+phase+'</strong>';for(const c of ['w','b']){const losses=session.moves.map((m,i)=>({m,loss:session.res[i].loss})).filter(x=>x.m.color===c&&phaseFor(x.m)===phase).map(x=>clamp(104.1668*Math.exp(-.04354*x.loss)-3.1669,0,100));const a=losses.length?losses.reduce((a,b)=>a+b,0)/losses.length:null;h+='<div class="phase-track"><i style="width:'+(a||0)+'%"></i><span>'+(a===null?'—':a.toFixed(1)+'%')+'</span></div>';}h+='</div>';} $('phase-list').innerHTML=h;}
  function applyMoveFilter(){if(!session)return;const filter=$('move-filter').value;all('.mv',els.ml).forEach(b=>{const r=session.res[+b.dataset.ply-1];const dim=filter==='critical'?r.loss<5:filter==='best'?!['best','brilliant','great'].includes(r.key):false;b.classList.toggle('dimmed',dim);});}
  listen('move-filter','change',applyMoveFilter);
  /* ---------- interactive board ---------- */
  function playableGame(){return page==='analysis'?variation?.game:page==='training'&&!task?.finished?task?.game:page==='play'&&playState&&!playState.over&&!playState.busy&&(playState.mode==='local'||playState.game.turn()===playState.side)?playState.game:null;}
  function decorateBoard(){
    if(!els.board)return;const g=playableGame();const interactive=page==='editor'||!!g;
    els.board.classList.toggle('interactive',interactive&&!running);
    let legal=[];if(g&&selectedSquare)try{legal=g.moves({square:selectedSquare,verbose:true}).map(m=>m.to);}catch(e){}
    all('.sq',els.board).forEach(s=>{const sq=s.dataset.square;s.classList.toggle('task-correct',page==='training'&&feedback?.kind==='correct'&&(sq===feedback.from||sq===feedback.to));s.classList.toggle('task-wrong',page==='training'&&feedback?.kind==='wrong'&&(sq===feedback.from||sq===feedback.to));s.classList.toggle('task-target',page==='training'&&feedback?.to===sq);s.classList.toggle('selected',sq===selectedSquare);s.classList.toggle('legal',legal.includes(sq));s.tabIndex=interactive&&!running?0:-1;});
  }
  function promoChoice(){return new Promise(resolve=>{let d=$('promotion-dialog');if(!d.showModal){resolve('q');return;}d.returnValue='cancel';d.addEventListener('close',()=>resolve('qrbn'.includes(d.returnValue)&&d.returnValue.length===1?d.returnValue:null),{once:true});d.showModal();});}
  async function boardClick(sq){
    if(running)return;
    if(page==='editor'){if(editorPiece==='erase')delete editorBoard[sq];else{if(editorPiece[1]==='k')for(const k of Object.keys(editorBoard))if(editorBoard[k]===editorPiece)delete editorBoard[k];editorBoard[sq]=editorPiece;}drawEditor();return;}
    const g=playableGame();if(!g)return;let piece=g.get(sq);
    if(selectedSquare===sq){selectedSquare=null;decorateBoard();return;}
    if(piece?.color===g.turn()){if(page==='training'&&feedback?.kind==='wrong')clearBoardFeedback();selectedSquare=sq;decorateBoard();return;}
    if(!selectedSquare)return;
    let possible=g.moves({square:selectedSquare,verbose:true}).filter(m=>m.to===sq);
    if(!possible.length){if(page==='training'){if(task?.kind==='puzzle'){task.errors++;if(task.original.level!=='daily'||progress.daily!==dateKey()){progress.streak=0;saveProgress();}}boardFeedback('wrong','Illegal move — try another square.',selectedSquare,sq);sound('wrong');}else notify('That move is not legal.');return;}
    let promotion=possible[0].promotion?await promoChoice():undefined;if(possible[0].promotion&&!promotion)return;
    let from=selectedSquare;selectedSquare=null;
    if(page==='analysis'&&variation){try{const m=g.move({from,to:sq,promotion});sound(g.isCheck()?'check':m.captured?'capture':'move');if(uci(m)===variation.pv[variation.index])variation.index++;else{variation.pv=[];variation.index=0;}renderVariation();}catch(e){notify('That move is not legal.');}}
    else if(page==='training')handleTaskMove(from,sq,promotion);
    else if(page==='play'&&playableGame()===g){try{if(!beginPlayMove())return;const m=g.move({from,to:sq,promotion});endPlayMove(m.color);sound(g.isCheck()?'check':m.captured?'capture':'move');drawPlay();maybeBot();}catch(e){notify('That move is not legal.');}}
  }
  els.board.addEventListener('click',e=>{let s=e.target.closest('[data-square]');if(s)boardClick(s.dataset.square);});
  els.board.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){let s=e.target.closest('[data-square]');if(s){e.preventDefault();boardClick(s.dataset.square);}}});
  /* ---------- position editor ---------- */
  function editorFen(){
    const ranks=[];for(let r=8;r>=1;r--){let rank='',empty=0;for(const f of FILES){let p=editorBoard[f+r];if(!p){empty++;continue;}if(empty){rank+=empty;empty=0;}rank+=p[0]==='w'?p[1].toUpperCase():p[1];}if(empty)rank+=empty;ranks.push(rank);}
    let castling=all('.castle').filter(x=>x.checked).map(x=>x.value).join('')||'-';const ep=$('editor-ep').value.trim()||'-';return ranks.join('/')+' '+$('editor-turn').value+' '+castling+' '+ep+' '+($('editor-half').value||'0')+' '+($('editor-full').value||'1');
  }
  function editorError(message){text('editor-msg',message||'');show('editor-msg',!!message);}
  function drawEditor(){
    // Render incomplete setups without invoking the legal-position constructor.
    let h='';for(let rr=0;rr<8;rr++)for(let cc=0;cc<8;cc++){
      let r=flipped?7-rr:rr,c=flipped?7-cc:cc,sq=FILES[c]+(8-r),p=editorBoard[sq];
      h+='<div class="sq'+((r+c)%2?' dark':'')+'" data-square="'+sq+'" role="button" tabindex="0" aria-label="'+sq+(p?' '+p:' empty')+'">';
      if(cc===0)h+='<span class="co rank">'+(8-r)+'</span>';if(rr===7)h+='<span class="co file">'+FILES[c]+'</span>';if(p)h+='<svg class="pc '+p[0]+'" viewBox="0 0 100 100"><use href="#pc-'+p[1]+'"/></svg>';h+='</div>';
    }
    els.board.innerHTML=h;els.board.classList.add('interactive');els['flip'].setAttribute('aria-pressed',flipped?'true':'false');
    $('editor-fen').value=editorFen();text('sub',sideName($('editor-turn').value)+' to move · setup mode');editorError('');
  }
  function loadEditor(f){
    try{let g=new Chess(f);editorBoard={};for(const row of g.board())for(const p of row)if(p)editorBoard[p.square]=p.color+p.type;$('editor-turn').value=g.turn();const fields=f.split(' ');all('.castle').forEach(c=>c.checked=fields[2].includes(c.value));$('editor-ep').value=fields[3]==='-'?'':(fields[3]||'');$('editor-half').value=fields[4]||'0';$('editor-full').value=fields[5]||'1';drawEditor();}catch(e){editorError('Invalid FEN: '+e.message);}
  }
  function buildPalette(){let h='';for(const c of ['w','b']){h+='<div class="piece-row">';for(const p of 'kqrbnp')h+='<button class="piece-btn" data-piece="'+c+p+'" aria-label="'+sideName(c)+' '+({k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'}[p])+'"><svg class="pc '+c+'" viewBox="0 0 100 100"><use href="#pc-'+p+'"/></svg></button>';h+='</div>';}h+='<button class="secondary" data-piece="erase">Erase piece</button>';$('piece-palette').innerHTML=h;selectPiece(editorPiece);}
  function selectPiece(piece){editorPiece=piece;all('[data-piece]').forEach(b=>{b.classList.toggle('active',b.dataset.piece===piece);b.setAttribute('aria-pressed',String(b.dataset.piece===piece));});}
  listen('piece-palette','click',e=>{const b=e.target.closest('[data-piece]');if(b)selectPiece(b.dataset.piece);});
  listen('editor-start','click',()=>loadEditor(START_FEN));listen('editor-current','click',()=>loadEditor(editorSource));listen('editor-empty','click',()=>{editorBoard={};all('.castle').forEach(c=>c.checked=false);$('editor-ep').value='';$('editor-half').value='0';$('editor-full').value='1';drawEditor();});listen('editor-turn','change',drawEditor);all('.castle').forEach(c=>c.addEventListener('change',drawEditor));
  for(const id of ['editor-ep','editor-half','editor-full'])listen(id,'input',()=>{$('editor-fen').value=editorFen();editorError('');});
  listen('editor-load','click',()=>loadEditor($('editor-fen').value.trim()));
  listen('editor-copy','click',()=>copy(editorFen()));
  listen('editor-analyze','click',()=>{const fen=editorFen();try{assertPosition(fen);}catch(e){editorError(e.message);return;}switchPage('analysis');els.input.value=fen;onAnalyze();});
  /* ---------- training ---------- */
  const openingLines=[
    ['Italian Game · Giuoco Piano','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4'],
    ['Ruy Lopez · Morphy Defense','e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'],
    ['Sicilian · Open Sicilian','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'],
    ['Caro-Kann · Advance','e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5'],
    ['Queen’s Gambit · Declined','d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O'],
    ['French Defense · Advance','e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6'],
    ['London System','d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6'],
    ['Scandinavian Defense','e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6'],
    ['Italian · Fried Liver setup','e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7'],
    ['King’s Indian Defense','d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O'],
    ['Vienna Game','e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3'],
    ['Scotch Game','e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3'],
    ['English Opening','c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2'],
    ['Pirc Defense','e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O'],
    ['Caro-Kann · Classical','e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6'],
    ['Sicilian · Alapin','e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 cxd4'],
    ['Petrov Defense','e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4'],
    ['Four Knights','e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O']
  ];
  $('opening-select').innerHTML=openingLines.map((l,i)=>'<option value="'+i+'">'+esc(l[0])+'</option>').join('');
  function setTrainingMode(mode){clearBoardFeedback();trainingMode=mode;task=null;selectedSquare=null;show('training-task',false);show('puzzle-options',mode==='puzzle');show('opening-options',mode==='opening');$('mode-puzzle').classList.toggle('active',mode==='puzzle');$('mode-opening').classList.toggle('active',mode==='opening');renderBoard(START_FEN,null,null,null);text('sub','Choose a practice mode');updatePuzzleInfo();}
  listen('mode-puzzle','click',()=>setTrainingMode('puzzle'));listen('mode-opening','click',()=>setTrainingMode('opening'));
  const builtInFens=[
    '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',
    '8/8/8/8/8/6k1/5q2/7K b - - 0 1',
    '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    '4r1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1',
    '7k/8/5KQ1/8/8/8/8/8 w - - 0 1'
  ];
  function builtInPuzzles(){return builtInFens.map(fen=>{const g=new Chess(fen),answers=g.moves({verbose:true}).filter(m=>m.san.endsWith('#')).map(uci);return {fen,answers,expected:answers[0],label:'Mate in one'};}).filter(p=>p.answers.length);}
  function gamePuzzles(){return criticalMoves().slice(0,20).map(p=>({fen:p.m.before,expected:session.E[p.i].lines[0].pv[0],label:'From '+moveName(p.m)})).filter(p=>p.expected);}
  const dateKey=()=>{let d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  function dayIndex(key){let n=2166136261;for(const c of key)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;}
  function updatePuzzleInfo(){const level=$('puzzle-level').value,bank=window.ChessalyticPuzzleBank||[[],[],[]];let message=level==='game'?(gamePuzzles().length?gamePuzzles().length+' critical positions from your most recent review.':'Analyze a game with missed opportunities first.'):level==='daily'?(progress.daily===dateKey()?'Today’s challenge is complete. Replay it for practice.':'A new verified mate puzzle every day.'):level==='hard'?'Find a forced mate in two against every legal defense.':'Find checkmate in one move. Difficulty bands are approximate.';text('puzzle-info',message);$('start-puzzles').disabled=level==='game'&&!gamePuzzles().length;updateStats();}
  function randomPuzzle(level=$('puzzle-level').value){const bank=window.ChessalyticPuzzleBank||[[],[],[]];let pool=level==='game'?gamePuzzles():level==='easy'?[...builtInPuzzles(),...bank[0]]:level==='hard'?bank[2]:level==='daily'?[...bank[1],...bank[2]]:bank[1];if(!pool.length)return null;const daily=level==='daily',n=dayIndex(dateKey());let p=pool[daily?n%pool.length:Math.floor(Math.random()*pool.length)];const mirror=daily?!!(n&256):Math.random()<.5,swap=daily?!!(n&512):Math.random()<.5;if(level==='game')return {...p,answers:[p.expected],level};const square=s=>(mirror?'hgfedcba'['abcdefgh'.indexOf(s[0])]:s[0])+(swap?9-Number(s[1]):s[1]);const transform=u=>square(u.slice(0,2))+square(u.slice(2,4))+u.slice(4);let f=p.fen.split(' '),rows=f[0].split('/').map(r=>r.replace(/[1-8]/g,n=>'.'.repeat(+n)));if(mirror)rows=rows.map(r=>[...r].reverse().join(''));if(swap){rows.reverse();rows=rows.map(r=>r.replace(/[a-zA-Z]/g,c=>c===c.toUpperCase()?c.toLowerCase():c.toUpperCase()));f[1]=f[1]==='w'?'b':'w';}f[0]=rows.map(r=>r.replace(/\.+/g,x=>x.length)).join('/');const txBranches=b=>Object.fromEntries(Object.entries(b).map(([r,ans])=>[transform(r),ans.map(transform)]));let roots=p.roots?Object.fromEntries(Object.entries(p.roots).map(([r,ans])=>[transform(r),txBranches(ans)])):p.branches?{[transform(p.answers[0])]:txBranches(p.branches)}:null;let answers=p.answers.map(transform);return {...p,fen:f.join(' '),answers,expected:answers[0],roots,level};}
  function startPuzzles(){if(task?.kind==='puzzle'&&!task.finished)recordPuzzle(false);puzzles=[];puzzleIndex=0;solvedPuzzles=0;loadPuzzle();}
  function loadPuzzle(retry=false){clearBoardFeedback();let p=retry?task?.original:randomPuzzle();if(!p){notify('No puzzles available for that mode.');return;}if(!retry&&p.level!=='daily'){for(let i=0;i<15&&puzzles.some(x=>x.fen===p.fen);i++)p=randomPuzzle();puzzles.push(p);if(puzzles.length>150)puzzles.shift();}task={kind:'puzzle',game:new Chess(p.fen),fen:p.fen,expected:p.expected,answers:p.answers||[p.expected],roots:p.roots,original:p,originalSide:p.fen.split(' ')[1],finished:false,assisted:false,errors:0,recorded:false};selectedSquare=null;setFlipped(task.originalSide==='b');show('training-task',true);show('next-task',false);show('skip-task',p.level!=='daily');text('task-title',p.level==='daily'?'Daily · '+p.label:p.label);text('task-progress',p.level==='daily'?dateKey():'Puzzle '+(puzzleIndex+1));text('task-instruction',sideName(task.game.turn())+' to move · '+p.label);text('task-feedback','Select a piece and make your move.');drawTask();selectTools('Practice');}
  function recordPuzzle(solved){if(!task||task.recorded)return;task.recorded=true;if(task.original.level==='daily'&&progress.daily===dateKey())return;progress.attempts++;if(solved){if(task.assisted||task.errors){progress.assisted++;progress.streak=0;}else{progress.solved++;progress.streak++;progress.best=Math.max(progress.best,progress.streak);}if(task.original.level==='daily')progress.daily=dateKey();activity('Puzzle solved · '+task.original.label);}else{progress.streak=0;saveProgress();}}
  function startOpening(){clearBoardFeedback();show('skip-task',false);const l=openingLines[+$('opening-select').value],side=$('opening-side').value;const g=new Chess(),moves=[];try{for(const san of l[1].split(' '))moves.push(uci(g.move(san)));}catch(e){notify('This opening line is unavailable.');return;}task={kind:'opening',game:new Chess(),moves,side,index:0,finished:false,name:l[0]};selectedSquare=null;setFlipped(side==='b');show('training-task',true);show('next-task',false);text('task-title',l[0]);text('task-instruction','Reproduce the selected line as '+sideName(side)+'. Other legal moves may also be good.');text('task-feedback','Find the next move in the repertoire.');advanceOpening();selectTools('Practice');}
  function advanceOpening(){while(task.index<task.moves.length&&task.game.turn()!==task.side){moveUci(task.game,task.moves[task.index++]);}if(task.index===task.moves.length){task.finished=true;if(!task.recorded){task.recorded=true;progress.openings++;activity('Opening practiced · '+task.name);}text('task-feedback','Opening complete! Restart to practice again.');}text('task-progress',task.index+' / '+task.moves.length);drawTask();}
  function setFlipped(value){flipped=value;els.flip.setAttribute('aria-pressed',String(value));$('evalbar').classList.toggle('inv',value);}
  function drawTask(arrow=null){const last=task.game.history({verbose:true}).at(-1);renderBoard(task.game.fen(),last,null,arrow);text('sub',task.finished?'Practice complete':sideName(task.game.turn())+' to move');text('board-hint',task.finished?'Restart or continue to the next puzzle.':'Tap a piece and then its destination square.');$('hint').disabled=task.finished;$('reveal').disabled=task.finished;decorateBoard();}
  function handleTaskMove(from,to,promotion){if(!task||task.finished)return;const u=from+to+(promotion||''),expected=task.kind==='puzzle'?task.expected:task.moves[task.index];if(task.kind==='puzzle'?!task.answers.includes(u):u!==expected){if(task.kind==='puzzle'){task.errors++;if(task.original.level!=='daily'||progress.daily!==dateKey()){progress.streak=0;saveProgress();}}text('task-feedback',task.kind==='puzzle'?'Not the solution for this position. Try again.':'That is not the move in this repertoire line. Try again.');drawTask();boardFeedback('wrong','✕ Not quite — try again.',from,to);sound('wrong');return;}moveUci(task.game,u);sound('correct');if(task.kind==='puzzle'&&task.roots){const branches=task.roots[u],replies=Object.keys(branches),reply=replies[Math.floor(Math.random()*replies.length)];moveUci(task.game,reply);task.answers=branches[reply];task.expected=task.answers[0];task.roots=null;drawTask();boardFeedback('correct','✓ Correct! Now finish the mate.',from,to);text('task-feedback','Find the final checkmate.');return;}if(task.kind==='puzzle'){task.finished=true;if(!task.assisted&&!task.errors)solvedPuzzles++;recordPuzzle(true);text('task-feedback',task.assisted||task.errors?'Solved with assistance or retries.':'Correct! '+solvedPuzzles+' solved unaided this session.');const daily=task.original.level==='daily';show('next-task',!daily);text('next-task','Next puzzle');drawTask();boardFeedback('correct',daily?'✓ Daily challenge complete!':'✓ Correct! Solution found.',from,to);show('board-next',!daily);text('board-next','Next puzzle →');}else{task.index++;text('task-feedback','Correct. Find the next move.');advanceOpening();boardFeedback('correct',task.finished?'✓ Opening complete!':'✓ Correct! Keep going.',from,to);}}
  listen('puzzle-level','change',updatePuzzleInfo);
  listen('start-puzzles','click',startPuzzles);listen('start-opening','click',startOpening);
  listen('hint','click',()=>{if(!task||task.finished)return;const u=task.kind==='puzzle'?task.expected:task.moves[task.index];task.assisted=true;selectedSquare=u.slice(0,2);text('task-feedback','Hint: move the piece on '+selectedSquare+'.');decorateBoard();});
  listen('reveal','click',()=>{if(!task||task.finished)return;const u=task.kind==='puzzle'?task.expected:task.moves[task.index];task.assisted=true;text('task-feedback','Recommended move: '+uciSan(task.game.fen(),u)+'. Play it to continue.');drawTask(u);});
  listen('next-task','click',()=>{puzzleIndex++;loadPuzzle();});
  listen('restart-task','click',()=>{if(trainingMode==='opening')startOpening();else {if(task&&!task.finished)recordPuzzle(false);loadPuzzle(true);}});
  listen('skip-task','click',()=>{if(!task||task.kind!=='puzzle')return;if(task.original.level==='daily'){notify('Choose another difficulty in Setup to leave the daily challenge.');return;}recordPuzzle(false);puzzleIndex++;loadPuzzle();});
  listen('practice-game','click',()=>{switchPage('training');setTrainingMode('puzzle');$('puzzle-level').value='game';updatePuzzleInfo();startPuzzles();});
  /* Local play: independent Stockfish worker; no interference with analysis. */
  let playState=null, botEngine=null, botEpoch=0;
  function selectTools(label){window.dispatchEvent(new CustomEvent('chessalytic:tab',{detail:label}));}
  function playHistory(){let v=safeRead(historyKey,[]);return Array.isArray(v)?v:[];}
  function persistPlay(){const s=playState;if(!s)return;safeWrite(activeKey,{pgn:s.game.pgn(),mode:s.mode,level:s.level,side:s.side,over:s.over,result:s.result,outcome:s.outcome,recorded:s.recorded,control:s.control,remaining:s.remaining,increment:s.increment,snapshots:s.snapshots});}
  function restorePlay(){try{let p=safeRead(activeKey,null);if(!p)return;let g=new Chess();g.loadPgn(p.pgn);playState={...p,game:g,busy:false,since:0,snapshots:p.snapshots||[],remaining:p.remaining||{w:0,b:0}};$('play-mode').value=p.mode;$('bot-level').value=String(p.level);$('play-side').value=p.side;$('play-time').value=p.control||'0+0';show('bot-settings',p.mode==='bot');}catch(e){playState=null;}}
  function finishPlay(result,outcome){const s=playState;if(!s||s.recorded)return;s.over=true;s.result=result;s.outcome=outcome;s.recorded=true;s.since=0;stopBot();s.game.setHeader('Result',outcome);let list=playHistory();list.unshift({id:Date.now().toString(36),date:Date.now(),label:s.mode==='bot'?'Computer · '+s.level:'Local game',result,outcome,pgn:s.game.pgn()});safeWrite(historyKey,list.slice(0,50));progress.games++;activity('Game finished · '+result);persistPlay();}
  function clockText(ms){if(ms==null)return '∞';let t=Math.max(0,Math.ceil(ms/1000));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');}
  function clockNow(s,c){return s.remaining[c]==null?null:Math.max(0,s.remaining[c]-(s.since&&s.game.turn()===c?Date.now()-s.since:0));}
  function updateClocks(){const s=playState;if(page!=='play'||!s){show('clock-top',false);show('clock-bottom',false);return;}const timed=s.remaining.w!=null;show('clock-top',timed);show('clock-bottom',timed);if(!timed)return;for(const [id,c] of [['clock-top',flipped?'w':'b'],['clock-bottom',flipped?'b':'w']]){const v=clockNow(s,c);text(id+'-name',sideName(c)+(s.mode==='bot'?(c===s.side?' · You':' · Computer'):''));text(id+'-time',clockText(v));$(id).classList.toggle('active',!s.over&&s.game.turn()===c&&!!s.since);$(id).classList.toggle('low',v<20000);}}
  function tickPlay(){const s=playState;if(!s||!s.since||s.over)return;const c=s.game.turn();if(clockNow(s,c)<=0){s.remaining[c]=0;s.since=0;const other=c==='w'?'b':'w';const opp=s.game.board().flat().filter(x=>x&&x.color===other&&x.type!=='k');const draw=!opp.length||s.game.isInsufficientMaterial();finishPlay(draw?'Draw on time · insufficient material':sideName(other)+' wins on time',draw?'1/2-1/2':other==='w'?'1-0':'0-1');if(page==='play')drawPlay();}updateClocks();}
  function pauseClock(){const s=playState;if(!s||!s.since)return;tickPlay();if(s.since){s.remaining[s.game.turn()]=clockNow(s,s.game.turn());s.since=0;}}
  function resumeClock(){const s=playState;if(s&&!s.over&&s.remaining.w!=null&&!s.since&&page==='play'&&!document.hidden)s.since=Date.now();}
  function beginPlayMove(){const s=playState;tickPlay();if(s.over)return false;pauseClock();if(s.over)return false;s.snapshots.push({...s.remaining});return true;}
  function endPlayMove(color){const s=playState;if(s.remaining[color]!=null)s.remaining[color]+=s.increment*1000;resumeClock();persistPlay();}
  setInterval(()=>{if(page==='play')tickPlay();},200);
  document.addEventListener('visibilitychange',()=>{if(page!=='play')return;if(document.hidden){pauseClock();stopBot();persistPlay();}else{resumeClock();drawPlayIf();maybeBot();}});
  window.addEventListener('pagehide',()=>{pauseClock();persistPlay();});
  function drawPlayIf(){if(playState)drawPlay();}

  function stopBot(){botEpoch++;if(botEngine){botEngine.w.terminate();botEngine=null;}if(playState)playState.busy=false;}
  function drawPlay(){const s=playState,g=s.game; if(g.isGameOver()&&!s.over){const winner=g.turn()==='w'?'b':'w';finishPlay(g.isCheckmate()?sideName(winner)+' wins by checkmate':'Draw',g.isCheckmate()?(winner==='w'?'1-0':'0-1'):'1/2-1/2');} const last=g.history({verbose:true}).at(-1);renderBoard(g.fen(),last,null,null);show('play-game',true);text('play-opponent',s.mode==='local'?'Local game':s.level+' · approximate');let status=s.result||(g.isCheckmate()?sideName(g.turn()==='w'?'b':'w')+' wins by checkmate':g.isDraw()?'Draw':s.busy?'Computer thinking…':sideName(g.turn())+' to move'+(g.isCheck()?' · Check':''));text('play-status',status);text('sub',status);text('board-hint',s.over?'Game complete. Review or start again.':'Select a piece, then its destination.');$('play-moves').textContent=g.history().map((m,i)=>(i%2===0?Math.floor(i/2)+1+'. ':'')+m).join(' ');$('play-undo').disabled=!last||s.over;$('play-resign').disabled=s.over;updateClocks();}
  function chooseBotMove(e,g,level){return new Promise((resolve,reject)=>{let timer;const done=(err,m)=>{clearTimeout(timer);e.listeners=e.listeners.filter(x=>x!==fn);err?reject(err):resolve(m);};const fn=(line,err)=>{if(err)done(Error(err));else if(line?.startsWith('bestmove '))done(null,line.split(' ')[1]);};e.listeners.push(fn);timer=setTimeout(()=>done(Error('Computer timed out')),30000);const skill=level>=3200?20:Math.max(0,Math.min(19,Math.round((level-800)/90)));e.send('setoption name Skill Level value '+skill);e.send('setoption name MultiPV value 1');e.send('position startpos'+(g.history({verbose:true}).length?' moves '+g.history({verbose:true}).map(uci).join(' '):''));e.send('go depth '+(level>=3200?15:level>=2000?11:8));});}
  async function maybeBot(){const s=playState;if(page!=='play'||!s||document.hidden||s.over||s.busy||s.mode!=='bot'||s.game.turn()===s.side)return;const token=++botEpoch;s.busy=true;show('play-retry',false);drawPlay();try{let u;const moves=s.game.moves({verbose:true});if(s.level<=800&&Math.random()<(s.level===400?.75:.35)){await new Promise(r=>setTimeout(r,250));u=uci(moves[Math.floor(Math.random()*moves.length)]);}else{if(!botEngine){botEngine=new Engine();await botEngine.init();}if(token!==botEpoch)return;u=await chooseBotMove(botEngine,s.game,s.level);}if(token!==botEpoch||page!=='play'||s!==playState)return;if(!beginPlayMove())return;const m=moveUci(s.game,u);endPlayMove(m.color);s.busy=false;sound(s.game.isCheck()?'check':m.captured?'capture':'move');drawPlay();}catch(e){if(token!==botEpoch)return;stopBot();drawPlay();text('play-status','Computer unavailable. Retry or start a new game.');show('play-retry',true);}}
  listen('play-mode','change',()=>show('bot-settings',$('play-mode').value==='bot'));
  listen('play-start','click',()=>{if(playState&&!playState.over&&playState.game.history().length&&!confirm('Replace the current game?'))return;stopBot();const side=$('play-side').value,control=$('play-time').value,[min,inc]=control.split('+').map(Number),ms=min?min*60000:null;playState={game:new Chess(),mode:$('play-mode').value,level:+$('bot-level').value,side:side==='random'?(Math.random()<.5?'w':'b'):side,busy:false,over:false,result:'',control,remaining:{w:ms,b:ms},increment:inc,since:0,snapshots:[]};selectedSquare=null;show('play-retry',false);setFlipped(playState.mode==='bot'&&playState.side==='b');resumeClock();persistPlay();sound();drawPlay();selectTools('Game');maybeBot();});
  listen('play-undo','click',()=>{const s=playState;if(!s||s.over||!s.game.history().length)return;pauseClock();stopBot();s.game.undo();s.remaining=s.snapshots.pop()||s.remaining;if(s.mode==='bot'&&s.game.turn()!==s.side&&s.game.history().length){s.game.undo();s.remaining=s.snapshots.pop()||s.remaining;}selectedSquare=null;show('play-retry',false);resumeClock();persistPlay();drawPlay();maybeBot();});
  listen('play-resign','click',()=>{const s=playState;if(!s||s.over)return;const loser=s.mode==='bot'?s.side:s.game.turn();if(!confirm(sideName(loser)+' resigns?'))return;pauseClock();finishPlay(sideName(loser)+' resigned',loser==='w'?'0-1':'1-0');drawPlay();});
  listen('play-retry','click',()=>{if(playState&&!playState.over){show('play-retry',false);maybeBot();}});
  listen('play-export','click',()=>{if(playState)download('chessalytic-play.pgn',playState.game.pgn());});
  listen('play-review','click',()=>{if(!playState)return;const pgn=playState.game.pgn();switchPage('analysis');els.input.value=pgn;setImportOpen(true);selectTools('Import');showMsg('Game loaded. Select Analyze game.',true);});
  /* ---------- saved reviews / exports ---------- */
  function getSaved(){const data=safeRead(storageKey,[]);return Array.isArray(data)?data.filter(x=>x&&x.id&&(x.type==='pgn'||x.type==='fen')):[];}
  function saveReview(){if(running)return;if(!session&&!positionSession)return;const S=session||positionSession;let name=session?((S.headers.White&&S.headers.White!=='?'?S.headers.White:'White')+' vs '+(S.headers.Black&&S.headers.Black!=='?'?S.headers.Black:'Black')):'Custom position';let list=getSaved(),existing=list.find(x=>x.data.input===S.input&&x.data.depth===S.depth);if(existing){notify('This review is already saved.');return;}list.unshift({id:Date.now().toString(36),name,type:session?'pgn':'fen',date:Date.now(),data:S});if(!safeWrite(storageKey,list)){notify('Could not save: browser storage may be full.');return;}notify('Review saved to your library.');}
  function renderLibrary(){renderPlayHistory();saved=getSaved();text('library-count',saved.length+' saved');const q=$('library-search').value.trim().toLowerCase();saved=saved.filter(x=>x.name.toLowerCase().includes(q));$('library-list').innerHTML=saved.length?saved.map(x=>'<div class="library-item"><button class="text-btn open-saved" data-open="'+esc(x.id)+'"><strong>'+esc(x.name)+'</strong><small>'+esc(new Date(x.date).toLocaleDateString())+' · Depth '+esc(x.data.depth)+' · '+(x.type==='pgn'?x.data.moves.length+' half-moves':'Position')+'</small></button><button class="secondary" data-delete="'+esc(x.id)+'" aria-label="Delete '+esc(x.name)+'">Delete</button></div>').join(''):'<p class="empty-text">No saved reviews yet. Analyze a game or position, then select Save to library.</p>';}
  listen('library-list','click',e=>{const open=e.target.closest('[data-open]'),del=e.target.closest('[data-delete]');if(del){if(!confirm('Delete this saved review?'))return;const list=getSaved().filter(x=>x.id!==del.dataset.delete);if(!safeWrite(storageKey,list))notify('Could not update library.');renderLibrary();}if(open){const x=getSaved().find(x=>x.id===open.dataset.open);if(!x)return;try{if(x.type==='pgn'){session=x.data;positionSession=null;ply=0;buildReport();buildMoveList();switchPage('analysis');afterPgn();}else{positionSession=x.data;session=null;switchPage('analysis');els.report.innerHTML='<h2>Position evaluation</h2><div class="big">'+esc(evalLabel(positionSession.fen,positionSession.E))+'</div><p class="meta">Saved position · depth '+esc(positionSession.depth)+'</p>';show('report',false);afterFen();}els.input.value=x.data.input;els.depth.value=String(x.data.depth);notify('Saved review opened.');}catch(err){notify('This saved review could not be opened.');}}});
  listen('save-game','click',saveReview);listen('print-report','click',()=>window.print());
  function download(filename,value){let a=document.createElement('a');let url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  listen('export-pgn','click',()=>{if(session)download('chessalytic-game.pgn',session.input);else if(positionSession)download('chessalytic-position.fen',positionSession.fen);});
  function closeMore(){$('more-toggle').setAttribute('aria-expanded','false');document.querySelector('.site-tabs').classList.remove('more-open');}
  listen('more-toggle','click',()=>{const nav=document.querySelector('.site-tabs'),open=nav.classList.toggle('more-open');$('more-toggle').setAttribute('aria-expanded',String(open));});
  document.addEventListener('click',e=>{if(!e.target.closest('.site-tabs'))closeMore();});
  listen('board-focus','click',()=>{const active=document.body.classList.toggle('focus-board');$('board-focus').setAttribute('aria-pressed',String(active));});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.body.classList.remove('focus-board');$('board-focus').setAttribute('aria-pressed','false');closeMore();}});
  listen('flip','click',()=>{if(page==='play')updateClocks();});
  listen('library-search','input',renderLibrary);
  function renderPlayHistory(){const list=playHistory();$('play-history').innerHTML=list.length?list.map(g=>'<div class="library-item"><button class="text-btn open-saved" data-game="'+esc(g.id)+'"><strong>'+esc(g.label)+'</strong><small>'+esc(g.result)+' · '+esc(new Date(g.date).toLocaleDateString())+'</small></button><button class="secondary" data-game-download="'+esc(g.id)+'">PGN</button></div>').join(''):'<p class="empty-text">Completed local and computer games appear here.</p>';}
  listen('play-history','click',e=>{const a=e.target.closest('[data-game]'),d=e.target.closest('[data-game-download]');let g=playHistory().find(x=>x.id===(a?.dataset.game||d?.dataset.gameDownload));if(!g)return;if(d)download('chessalytic-'+g.id+'.pgn',g.pgn);else{switchPage('analysis');els.input.value=g.pgn;setImportOpen(true);selectTools('Import');showMsg('Game loaded. Select Analyze game.',true);}});
  listen('export-annotated','click',()=>{if(!session)return;try{let g=new Chess(session.fens[0]);for(const [k,v] of Object.entries(session.headers||{}))if(typeof v==='string')g.setHeader(k,v);session.moves.forEach((m,i)=>{moveUci(g,uci(m));const r=session.res[i],best=session.E[i].lines[0]?.pv[0];g.setComment((RBY[r.key]?.label||'Reviewed')+'; evaluation '+evalLabel(session.fens[i+1],session.E[i+1])+(best?'; suggested '+uciSan(session.fens[i],best):'')+'.');});download('chessalytic-annotated.pgn',g.pgn());}catch(e){notify('Could not export annotated PGN.');}});
  listen('setting-theme','change',()=>{document.documentElement.dataset.theme=$('setting-theme').value;safeWrite('chessalytic.theme',$('setting-theme').value);textTheme();});
  for(const [id,k] of [['setting-board','board'],['setting-accent','accent'],['setting-legal','legal'],['setting-volume','volume'],['setting-depth','depth']])listen(id,'change',()=>{const e=$(id);prefs[k]=k==='legal'?e.checked:k==='volume'||k==='depth'?+e.value:e.value;applyPrefs();if(k==='depth')els.depth.value=String(prefs.depth);if(k==='volume')sound();});
  listen('setting-sound','change',()=>{soundEnabled=$('setting-sound').checked;safeWrite('chessalytic.sound',soundEnabled);updateSound();sound();});
  listen('reset-prefs','click',()=>{prefs={...defaultPrefs};document.documentElement.dataset.theme='dark';safeWrite('chessalytic.theme','dark');soundEnabled=true;safeWrite('chessalytic.sound',true);updateSound();textTheme();applyPrefs();els.depth.value=String(prefs.depth);renderSettings();notify('Preferences restored.');});
  listen('export-data','click',()=>download('chessalytic-data.json',JSON.stringify({version:2,preferences:prefs,theme:document.documentElement.dataset.theme,sound:soundEnabled,progress,reviews:getSaved(),history:playHistory(),active:safeRead(activeKey,null)},null,2)));
  const lessons=[
    ['Board & notation','Files run a–h and ranks run 1–8. White starts on ranks 1 and 2. SAN uses K, Q, R, B and N; pawn moves use the destination square. x marks a capture; + is check; # is checkmate.'],
    ['Checks and checkmate','A king in check must escape, block the attack when possible, or capture the attacking piece. Checkmate ends the game; stalemate (no legal move, no check) is a draw.'],
    ['Opening principles','Fight for the center, develop knights and bishops, and get your king to safety. Avoid moving the same piece repeatedly without a reason.'],
    ['Forks','A fork attacks two targets at once. Knights are especially good at forks because their move pattern is hard to block. Look for forcing checks and captures.'],
    ['Pins and skewers','A pin restricts a piece because moving it would expose a valuable piece behind it. A skewer attacks the valuable piece first, allowing a capture behind it when it moves.'],
    ['Discovered attacks','Move one piece out of a line to uncover an attack from a bishop, rook or queen. A discovered check can be particularly forcing.'],
    ['Pawn promotion','A pawn reaching the last rank must become a queen, rook, bishop or knight. Promotion to a knight can sometimes be more useful than a queen.'],
    ['Endgame fundamentals','Activate the king when queens are gone, create passed pawns, and coordinate your pieces. Practice king-and-queen and king-and-rook checkmates.'],
    ['Reading engine evaluations','A positive evaluation usually favors White; a negative one favors Black. Mate scores indicate a forced checkmate under best play. The engine searches deeper as analysis depth increases.'],
    ['Reviewing your games','Start with the critical moments. Ask what threats you missed, compare your move with the engine line, and try solving positions again without hints.']
  ];
  $('lesson-list').innerHTML=lessons.map(([title,body])=>'<details><summary>'+esc(title)+'</summary><p>'+esc(body)+'</p></details>').join('');
  /* Home hub uses the same chess rules, puzzle selector and storage as the workspaces. */
  function hubDiagram(id,game,flip=false,last=null){
    const board=game.board(),html=[];
    for(let r=0;r<8;r++)for(let c=0;c<8;c++){
      const rr=flip?7-r:r,cc=flip?7-c:c,square=FILES[cc]+(8-rr),piece=board[rr][cc];
      const cls='mini-sq'+((rr+cc)%2?' dark':'')+(last&&(last.from===square||last.to===square)?' hl':'');
      html.push('<div class="'+cls+'">'+(c===0?'<span class="mini-coordinate">'+(8-rr)+'</span>':'')+(piece?'<svg aria-hidden="true" class="pc '+piece.color+'" viewBox="0 0 100 100"><use href="#pc-'+piece.type+'"/></svg>':'')+'</div>');
    }
    $(id).innerHTML=html.join('');
  }
  function hubOpeningIndex(){return dayIndex('opening:'+dateKey())%openingLines.length;}
  function renderHomeHub(){
    const today=new Date(),done=progress.daily===dateKey(),daily=randomPuzzle('daily');
    text('hub-date',today.toLocaleDateString(undefined,{month:'short',day:'numeric',weekday:'short'}));
    if(daily){
      const g=new Chess(daily.fen);hubDiagram('hub-puzzle-board',g,g.turn()==='b');
      $('hub-puzzle-board').setAttribute('aria-label',daily.label+' chess position, '+sideName(g.turn())+' to move');
      text('hub-puzzle-title',daily.label);text('hub-puzzle-turn',sideName(g.turn())+' to move · '+(done?'Challenge completed':'Find the winning move'));
      text('hub-daily-status',done?'✓ Completed':'Today');
      document.querySelector('.hub-daily').dataset.done=String(done);
      $('hub-daily-start').innerHTML=done?'Replay puzzle <span aria-hidden="true">→</span>':'Solve puzzle <span aria-hidden="true">→</span>';
      $('hub-daily-start').disabled=false;
    }else{$('hub-daily-start').disabled=true;text('hub-puzzle-title','No puzzle available');}
    const opening=openingLines[hubOpeningIndex()],og=new Chess();
    const line=opening[1].split(' ');let last=null;for(const san of line.slice(0,Math.min(8,line.length)))last=og.move(san);
    hubDiagram('hub-opening-board',og,false,last);
    $('hub-opening-board').setAttribute('aria-label',opening[0]+' after '+og.history().length+' half-moves');
    text('hub-opening-title',opening[0]);text('hub-opening-moves',line.slice(0,6).map((m,i)=>(i%2===0?(Math.floor(i/2)+1)+'. ':'')+m).join(' '));
    const level=$('bot-level').value;
    text('hub-bot-label','Computer · '+(level==='3200'?'Maximum strength':level+' approximate rating'));
    const active=!!playState&&!playState.over;show('hub-resume',active);
    if(active)text('hub-resume-info',(playState.mode==='bot'?'Computer · '+playState.level:'Local game')+' · '+playState.game.history().length+' half-moves · '+sideName(playState.game.turn())+' to move');
    text('hub-streak',progress.streak);
    const activity=Array.isArray(progress.activity)?progress.activity:[],days=[];
    for(let i=6;i>=0;i--){const d=new Date(today);d.setDate(d.getDate()-i);const count=activity.filter(x=>new Date(x.date).toDateString()===d.toDateString()).length;days.push({d,count});}
    const total=days.reduce((a,v)=>a+v.count,0),max=Math.max(1,...days.map(v=>v.count));
    text('hub-week-total',total+' recorded'+(total===30?' (latest 30)':''));
    $('hub-week').innerHTML=days.map(({d,count},i)=>'<div class="hub-day'+(i===6?' today':'')+'" title="'+esc(d.toLocaleDateString())+' · '+count+' activities" aria-label="'+esc(d.toLocaleDateString())+': '+count+' completed"><div class="hub-day-track"><i style="height:'+Math.round(count/max*100)+'%"></i></div><span>'+esc(d.toLocaleDateString(undefined,{weekday:'short'}))+'</span></div>').join('');
    const recent=[...getSaved().map(x=>({kind:'review',id:x.id,title:x.name,detail:x.type==='pgn'?'Saved game review':'Saved position',date:x.date})),...playHistory().map(x=>({kind:'game',id:x.id,title:x.label,detail:x.result,date:x.date}))].sort((a,b)=>b.date-a.date).slice(0,4);
    $('hub-recent-list').innerHTML=recent.map(x=>'<button class="hub-recent-row" data-hub-kind="'+x.kind+'" data-hub-id="'+esc(x.id)+'"><span class="hub-row-icon" aria-hidden="true">'+(x.kind==='review'?'↗':'♟')+'</span><span><strong>'+esc(x.title)+'</strong><small>'+esc(x.detail)+' · '+esc(new Date(x.date).toLocaleDateString())+'</small></span><span aria-hidden="true">›</span></button>').join('');
    show('hub-recent-empty',!recent.length);
  }
  function hubImport(example=false){switchPage('analysis');if(page!=='analysis')return;setImportOpen(true);selectTools('Import');if(example){$('example').click();showMsg('Example game loaded. Select Analyze game.',true);}else setTimeout(()=>els.input.focus?.(),80);}
  listen('home-analyze','click',()=>hubImport());listen('hub-first-review','click',()=>hubImport());listen('home-example','click',()=>hubImport(true));
  listen('hub-daily-start','click',()=>{switchPage('training');if(page!=='training')return;const daily=randomPuzzle('daily');if(task?.kind==='puzzle'&&!task.finished&&task.original.level==='daily'&&task.original.fen===daily?.fen){selectTools('Practice');return;}if(task?.kind==='puzzle'&&!task.finished)recordPuzzle(false);setTrainingMode('puzzle');$('puzzle-level').value='daily';updatePuzzleInfo();startPuzzles();});
  function hubOpening(start){switchPage('training');if(page!=='training')return;if(task?.kind==='puzzle'&&!task.finished)recordPuzzle(false);setTrainingMode('opening');$('opening-select').value=String(hubOpeningIndex());if(start)startOpening();else selectTools('Setup');}
  listen('hub-opening-start','click',()=>hubOpening(true));listen('hub-openings-all','click',()=>hubOpening(false));
  listen('hub-resume','click',()=>{switchPage('play');if(page==='play')selectTools('Game');});
  all('[data-quick-time]').forEach(b=>b.addEventListener('click',()=>{
    const active=!!playState&&!playState.over;
    switchPage('play');if(page!=='play')return;
    $('play-mode').value='bot';show('bot-settings',true);$('play-time').value=b.dataset.quickTime;
    if(active){selectTools('Setup');notify('Game in progress. Select New game to replace it.');}
    else $('play-start').click();
  }));
  listen('hub-recent-list','click',e=>{const b=e.target.closest('[data-hub-kind]');if(!b)return;
    switchPage('library');if(page!=='library')return;
    $('library-search').value='';renderLibrary();
    const selector=b.dataset.hubKind==='review'?'[data-open]':'[data-game]';
    const target=all(selector).find(x=>(b.dataset.hubKind==='review'?x.dataset.open:x.dataset.game)===b.dataset.hubId);if(target)target.click();
  });
  applyPrefs();els.depth.value=String(prefs.depth);updateStats();restorePlay();
  /* Replace initial render with the complete workspace. */
  buildPalette();
  renderBoard(START_FEN,null,null,null);setBar(50);text('eval-text','–');updateBoardControls();
  const initialHash=location.hash.slice(1);
  if(initialHash.startsWith('analysis?fen=')){try{const fen=decodeURIComponent(initialHash.slice(13));assertPosition(fen);switchPage('analysis');els.input.value=fen;draftFen=fen;renderBoard(fen,null,null,null);text('sub','Shared position');showMsg('Shared position loaded. Select Analyze game.',true);}catch(e){switchPage('analysis');showMsg('Shared position is invalid.');}}else switchPage(initialHash||'home');

})();
