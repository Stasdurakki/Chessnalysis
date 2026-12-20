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

  var flipped = false, lastRender = null, lastBar = 50, lastRenderFlipped=false,lastRenderPage=null;
  function renderBoard(fen, last, rating, arrow, recent=null) {
    if(drag?.active){drag.ghost?.remove();drag.square.classList.remove('drag-origin');drag=null;}const previous=lastRender,animate=previous&&previous[0]!==fen&&lastRenderFlipped===flipped&&lastRenderPage===page;lastRenderFlipped=flipped;lastRenderPage=page;
    lastRender = [fen, last, rating, arrow];
    var ch = new Chess(fen), b = ch.board(), h = '',checked=ch.isCheck()?ch.findPiece({type:'k',color:ch.turn()})[0]:null;
    for (var rr = 0; rr < 8; rr++) {
      for (var cc = 0; cc < 8; cc++) {
        var r = flipped ? 7 - rr : rr, c = flipped ? 7 - cc : cc;
        var sqn = FILES[c] + (8 - r), p = b[r][c];
        var cls = 'sq' + ((r + c) % 2 === 1 ? ' dark' : '') + (last && (last.from === sqn || last.to === sqn) ? ' hl' : '') + (prefs.check&&sqn===checked?' king-checked':'');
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
    if(animate)animateBoardPieces(previous,fen,recent||[last]);
  }
  function animateBoardPieces(previous,fen,moves){
    if(!prefs.motion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
    const start=moves.findIndex(m=>m?.before===previous[0]);let sequence=start>=0?moves.slice(start).filter(Boolean):[];
    if(!sequence.length&&previous[1]?.before===fen){const m=previous[1];sequence=[{...m,from:m.to,to:m.from,reverse:true}];}
    if(!sequence.length||sequence.length>2)return;
    const g=new Chess(fen),sign=flipped?-1:1;
    function slide(from,to,color,delay=0){
      const piece=g.get(to);if(!piece||piece.color!==color)return;
      const dest=els.board.querySelector('[data-square="'+to+'"]'),el=dest?.querySelector('.pc');if(!el?.animate)return;
      const dx=(FILES.indexOf(from[0])-FILES.indexOf(to[0]))*100*sign,dy=(Number(to[1])-Number(from[1]))*100*sign;
      dest.classList.add('piece-in-flight');
      try{const anim=el.animate([{transform:'translate('+dx+'%,'+dy+'%)'},{transform:'translate(0,0)'}],{duration:190,delay,easing:'cubic-bezier(.22,.72,.25,1)',fill:'backwards'});
        anim.onfinish=anim.oncancel=()=>dest.classList.remove('piece-in-flight');
      }catch(e){dest.classList.remove('piece-in-flight');}
    }
    sequence.forEach((m,i)=>{
      slide(m.from,m.to,m.color,i*90);
      if(/^O-O/.test(m.san||'')){
        const rank=m.from[1],long=m.san.startsWith('O-O-O'),rookFrom=(long?'a':'h')+rank,rookTo=(long?'d':'f')+rank;
        slide(m.reverse?rookTo:rookFrom,m.reverse?rookFrom:rookTo,m.color,i*90+28);
      }
      if(!m.reverse&&m.captured){
        const dest=els.board.querySelector('[data-square="'+m.to+'"]');
        if(dest){const effect=document.createElement('span');effect.className='capture-ring';effect.setAttribute('aria-hidden','true');dest.append(effect);effect.addEventListener('animationend',()=>effect.remove(),{once:true});setTimeout(()=>effect.remove(),500);}
      }
    });
  }

  function setBar(whiteWinPct) { lastBar = whiteWinPct; els.evalfill.style.height = clamp(whiteWinPct, 2, 98) + '%'; }

  /* ---------- engine ---------- */
  var engine = null, cancelled = false;

  function Engine(version = "18") {
    var self = this;
    this.listeners = [];
    this.version = version === '19' ? '19' : '18';
    this.w = new Worker('stockfish-'+this.version+'-lite-single.js');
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
    const version=prefs.engine;
    if (engine && !engine.failed && engine.version===version) return Promise.resolve(engine);
    if (engine) engine.w.terminate();
    try { engine = new Engine(version); } catch (e) { return Promise.reject(new Error('This browser could not start the engine.')); }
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

  var running = false, analysisStart=0;
  function onAnalyze() {
    if(onlineState?.status==='active'){showMsg('Finish or synchronize your online game before starting a new engine analysis.');return;}
    if (running) { cancelled = true; if (engine) engine.stop(); return; }
    showMsg('');
    var parsed = parseInput(els.input.value);
    if (parsed.error) { showMsg(parsed.error); return; }
    var depth = +els.depth.value;
    running = true; cancelled = false;analysisStart=performance.now();
    setBusy(true, 'Loading engine\u2026', 0);
    showMsg('Loading Stockfish '+prefs.engine+' ('+(prefs.engine==='19'?'about 1.8 MB':'about 7 MB')+'). The browser can cache the engine.', true);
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
      session = null; positionSession = { fen: fen, E: E, depth: depth, engineVersion: engine.version, elapsedMs:Math.round(performance.now()-analysisStart), input: activeAnalysisInput }; variation = null; selectedSquare = null;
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
      afterFen();rememberAnalysis();progress.positions++;activity('Position analysis');selectTools('Insights');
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
      session = { fens: fens, moves: moves, E: E, res: res, wp: wp, headers: headers, depth: depth, engineVersion: engine.version, elapsedMs:Math.round(performance.now()-analysisStart), input: activeAnalysisInput };
      positionSession = null; variation = null; selectedSquare = null;
      buildReport();
      buildMoveList();
      els.nav.hidden = false; els.status.hidden = false; els.movelist.hidden = false;
      goTo(0);
      afterPgn();rememberAnalysis();progress.analyses++;activity('Game analysis · '+moves.length+' half-moves');selectTools('Insights');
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
    bits.push('Stockfish '+(S.engineVersion||'18')+' · depth ' + S.depth);if(Number.isFinite(S.elapsedMs))bits.push((S.elapsedMs/1000).toFixed(1)+' s');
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
      last = m; rating = r.key;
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
  const storageKey='chessalytic.review.v2',lastReviewKey='chessalytic.last-review.v1';
  let pendingReview=safeRead(lastReviewKey,null);
  function rememberAnalysis(){pendingReview=null;if(!prefs.resumeAnalysis)return;const data=session||positionSession;if(!data)return;const snapshot={type:session?'pgn':'fen',data};try{if(JSON.stringify(snapshot).length<1700000)safeWrite(lastReviewKey,snapshot);else safeWrite(lastReviewKey,null);}catch(e){}}
  function resumeAnalysis(){if(!pendingReview||!prefs.resumeAnalysis||session||positionSession)return false;const item=pendingReview;pendingReview=null;try{const x=item.data;if(!x||!x.input||!x.depth)return false;if(item.type==='pgn'&&x.moves?.length&&x.fens?.length===x.moves.length+1&&x.res?.length===x.moves.length){session=x;positionSession=null;ply=0;buildReport();buildMoveList();}else if(item.type==='fen'&&x.fen&&x.E?.lines){assertPosition(x.fen);positionSession=x;session=null;}else return false;els.input.value=x.input;els.depth.value=String(x.depth);return true;}catch(e){session=null;positionSession=null;return false;}}
  const sideName = c => c==='w'?'White':'Black';
  function notify(message) { text('toast',message); show('toast',true); clearTimeout(toastTimer); toastTimer=setTimeout(()=>show('toast',false),2800); }
  function safeRead(key, fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch(e){return fallback;}}
  function safeWrite(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch(e){return false;}}
  const prefKey='chessalytic.preferences.v2', progressKey='chessalytic.progress.v2', historyKey='chessalytic.play-history.v2', activeKey='chessalytic.active-game.v2';
  const defaultPrefs={board:'slate',accent:'gold',legal:true,volume:65,depth:14,motion:true,engine:'18',drag:true,check:true,captures:true,premove:false,confirm:false,lowTime:true,resumeAnalysis:true};
  let prefs={...defaultPrefs,...safeRead(prefKey,{})};prefs.engine=prefs.engine==='19'?'19':'18';
  let progress={analyses:0,positions:0,solved:0,assisted:0,attempts:0,streak:0,best:0,openings:0,games:0,daily:null,puzzleRating:1000,ratedPuzzles:[],missedPuzzles:[],trainingDay:null,activity:[],...safeRead(progressKey,{})};
  function saveProgress(){safeWrite(progressKey,progress);updateStats();}
  function activity(label){progress.activity=[{label,date:Date.now()},...(Array.isArray(progress.activity)?progress.activity:[])].slice(0,30);saveProgress();}
  function updateStats(){text('home-analyses',progress.analyses);text('home-puzzles',progress.solved);text('home-games',progress.games);text('train-streak',progress.streak);text('train-solved',progress.solved);text('train-best',progress.best);text('puzzle-rating',progress.puzzleRating||1000);const daily=progress.trainingDay?.date===dateKey()?progress.trainingDay.solved:0;text('puzzle-goal',Math.min(5,daily)+' / 5');$('puzzle-goal-fill').style.width=Math.min(100,daily*20)+'%';show('retry-missed',!!progress.missedPuzzles?.length);if(progress.missedPuzzles?.length)text('retry-missed','Retry missed puzzles · '+progress.missedPuzzles.length);}
  function renderDashboard(){const stats=[['Game reviews',progress.analyses],['Position reviews',progress.positions],['Unaided puzzles',progress.solved],['Solved with help/retries',progress.assisted],['Puzzle attempts',progress.attempts],['Best streak',progress.best],['Opening lines completed',progress.openings],['Opening sides mastered',Object.values(progress.openingRecords||{}).filter(x=>x.clean).length],['Practice Elo',progress.puzzleRating||1000],['Games finished',progress.games],['Saved reviews',getSaved().length]];$('dashboard-stats').innerHTML=stats.map(([label,v])=>'<div class="stat-item"><small>'+esc(label)+'</small><strong>'+esc(v)+'</strong></div>').join('');$('activity-list').innerHTML=progress.activity.length?progress.activity.map(a=>'<div class="activity-row"><strong>'+esc(a.label)+'</strong><small>'+esc(new Date(a.date).toLocaleDateString())+'</small></div>').join(''):'<p class="empty-text">Your completed games, puzzles and reviews will appear here.</p>';}
  function applyPrefs(){let root=document.documentElement;root.dataset.board=prefs.board;root.dataset.accent=prefs.accent;root.dataset.legal=prefs.legal?'on':'off';root.dataset.motion=prefs.motion?'on':'off';root.dataset.drag=prefs.drag?'on':'off';$('setting-premove').disabled=!!prefs.confirm;$('analysis-engine').value=prefs.engine;$('setting-engine').value=prefs.engine;text('engine-version-label','Stockfish '+prefs.engine);safeWrite(prefKey,prefs);}
  function renderSettings(){$('setting-theme').value=safeRead('chessalytic.theme','dark');for(const [id,key] of [['drag','drag'],['check','check'],['captures','captures'],['premove','premove'],['confirm','confirm'],['low-time','lowTime'],['resume-analysis','resumeAnalysis']])$('setting-'+id).checked=!!prefs[key];$('setting-board').value=prefs.board;$('setting-accent').value=prefs.accent;$('setting-legal').checked=prefs.legal;$('setting-motion').checked=prefs.motion;$('setting-sound').checked=soundEnabled;$('setting-volume').value=prefs.volume;$('setting-depth').value=String(prefs.depth);}
  let soundEnabled=safeRead('chessalytic.sound',true), feedback=null;
  function updateSound(){text('sound',soundEnabled?'♪':'♪̸');$('sound').setAttribute('aria-pressed',String(soundEnabled));$('sound').title=soundEnabled?'Mute sounds':'Enable sounds';}
  function sound(kind='move'){if(soundEnabled&&prefs.volume)window.ChessalyticSfx?.play(kind,prefs.volume);}
  function moveSound(g,m){if((page==='play'||page==='online')&&g.isGameOver())return; sound(m?.promotion?'promotion':g.isCheck()?'check':m?.san?.startsWith('O-O')?'castle':m?.captured?'capture':'move');}
  function ratingSummary(value){return Number.isFinite(value)?(value>0?'+':'')+value+' Elo':'';}
  function lowTimeAlert(key,ms,active){if(!active||ms==null||!prefs.lowTime||document.hidden)return;if(ms>20000){lowAlerts.delete(key);return;}if(ms>0&&!lowAlerts.has(key)){lowAlerts.add(key);sound('low');}}
  const lowAlerts=new Set();
  function captureSummary(id,g,color){
    const node=$(id+'-captures');if(!prefs.captures||!g){if(!node.hidden){node.replaceChildren();node.hidden=true;}delete node.dataset.sig;return;}if(node.hidden)node.hidden=false;
    const signature=g.fen()+'|'+color;if(node.dataset.sig===signature)return;node.dataset.sig=signature;const moves=g.history({verbose:true}),taken=moves.filter(m=>m.color===color&&m.captured).map(m=>m.captured).sort((a,b)=>VAL[a]-VAL[b]);
    const diff=materialBalance(g.fen())*(color==='w'?1:-1);
    const opp=color==='w'?'b':'w';
    node.innerHTML=taken.map(p=>'<svg class="captured-piece '+opp+'" viewBox="0 0 100 100" aria-hidden="true"><use href="#pc-'+p+'"/></svg>').join('')+(diff>0?'<b>+'+diff+'</b>':'');
    node.setAttribute('aria-label',taken.length+' pieces captured'+(diff>0?', material advantage '+diff:''));
  }
  function closeResult(){const d=$('result-dialog');if(d.open)d.close();}
  function resultPopup(mode,result,outcome,side,delta=null,elo=null){
    if(document.hidden||page!==mode)return;const d=$('result-dialog'),won=side&&(outcome==='1-0'&&side==='w'||outcome==='0-1'&&side==='b'),draw=outcome==='1/2-1/2';
    for(const id of ['promotion-dialog','move-confirm']){const old=$(id);if(old.open){old.returnValue='cancel';old.close();}}
    text('result-title',draw?'Game drawn':side?(won?'Victory!':'Game over'):'Game over');text('result-detail',result);
    text('result-symbol',draw?'½':won||!side?'♛':'♚');d.dataset.result=draw?'draw':won||!side?'win':'loss';
    show('result-elo',delta!=null);if(delta!=null)text('result-elo',ratingSummary(delta)+(elo!=null?' · '+elo+' rated Elo':''));
    text('result-next',mode==='online'?'Find another opponent':'Play again');d.dataset.mode=mode;if(!d.open)d.showModal();sound(draw?'draw':won||!side?'win':'loss');
  }
  listen('result-close','click',closeResult);
  listen('result-next','click',()=>{const mode=$('result-dialog').dataset.mode;closeResult();$(mode==='online'?'online-finish':'play-rematch').click();});
  listen('result-review','click',()=>{const mode=$('result-dialog').dataset.mode;closeResult();$(mode==='online'?'online-review':'play-review').click();});
  updateSound();listen('sound','click',()=>{soundEnabled=!soundEnabled;safeWrite('chessalytic.sound',soundEnabled);updateSound();if(soundEnabled)sound();else window.ChessalyticSfx?.stop();});
  listen('sound-preview','click',()=>{if(!soundEnabled||!prefs.volume){notify('Enable sounds and raise the volume first.');return;}sound($('sound-preview-type').value);});
  function clearBoardFeedback(){feedback=null;show('board-feedback',false);show('board-next',false);}
  function boardFeedback(kind,message,from,to){feedback={kind,from,to};const el=$('board-feedback');el.dataset.kind=kind;text('board-feedback',message);show('board-feedback',true);decorateBoard();}
  listen('board-next','click',()=>{if(task?.kind==='opening')coachNext();else $('next-task').click();});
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
  const deviceTheme=matchMedia('(prefers-color-scheme: light)');function setThemeMode(mode){const theme=mode==='system'?(deviceTheme.matches?'light':'dark'):mode==='light'?'light':'dark';document.documentElement.dataset.theme=theme;textTheme();}setThemeMode(safeRead('chessalytic.theme','dark'));deviceTheme.addEventListener('change',()=>{if(safeRead('chessalytic.theme','dark')==='system')setThemeMode('system');});listen('theme','click',changeTheme);
  async function copy(value){try{await navigator.clipboard.writeText(value);notify('Copied to clipboard');}catch(e){const t=document.createElement('textarea');t.value=value;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();try{if(!document.execCommand('copy'))throw Error();notify('Copied to clipboard');}catch(e){notify('Copy unavailable in this browser.');}t.remove();}}
  listen('copy-fen','click',()=>copy(page==='editor'?editorFen():currentFen()));
  listen('share-position','click',()=>copy(location.origin+location.pathname+'#analysis?fen='+encodeURIComponent(currentFen())));
  function setImportOpen(open){show('import-body',open);$('toggle-import').setAttribute('aria-expanded',String(open));text('toggle-import',open?'Hide import':'New analysis');}
  function reviewReady(){show('toggle-import',true);show('import-tag',false);setImportOpen(false);}
  listen('toggle-import','click',()=>setImportOpen($('import-body').hidden));
  function updateBusyUI(){
    for(const b of all('.site-tab'))b.disabled=running;
    for(const id of ['depth','file','example','clear-input','input','analyze-variation','analysis-engine','setting-engine'])$(id).disabled=running;
    if(running){variation=null;selectedSquare=null;}
    decorateBoard();
    $('explore').disabled=running;$('toggle-import').disabled=running;
  }
  const pageInfo={
    home:['Home','Your personal chess workspace.',''],
    analysis:['Game analysis','Review your games, find the turning points, and explore better moves.','Analysis board'],
    editor:['Position editor','Create a custom chess position and send it to the engine.','Position setup'],
    play:['Play chess','Challenge a computer or a friend on the same device.','Game board'],
    online:['Play chess','Find a ranked opponent.','Online chessboard'],
    training:['Training','Practice critical moves from your games or memorize opening lines.','Training board'],
    library:['Your library','Open your saved analyses without running the engine again.',''],
    account:['Your account','Create a profile and track your online Elo ratings.',''],
    owner:['Owner panel','Your chess platform at a glance.',''],
    dashboard:['Your progress','Track your reviews, practice sessions and local games.',''],
    learn:['Learn chess','Build a foundation and practice key ideas.',''],
    settings:['Settings','Make the workspace your own.','']
  };
  let lastPlayPage=safeRead('chessalytic.play-mode','play')==='online'?'online':'play';
  function switchPage(next){
    if(running&&next!==page){notify('Stop or finish the current analysis first.');return;}
    if(next==='owner'&&!isOwner())next='home';
    if(!pageInfo[next])next='home';const pageChanged=next!==page;if(pageChanged){closeResult();clearPremove();if(drag){drag.ghost?.remove();drag.square.classList.remove('drag-origin');drag=null;}for(const id of ['clock-top-captures','clock-bottom-captures'])delete $(id).dataset.sig;}
    if(page==='analysis'&&next!==page){analysisBoard=lastRender?.[0]||START_FEN;editorSource=analysisBoard;}
    if(page==='owner'&&next!=='owner')ownerLeave();
    if(page==='play'&&next!=='play'){pauseClock();stopBot();persistPlay();closeResult();}if(page==='online'&&next!=='online')onlineLeave();
    document.body.classList.remove('focus-board');$('board-focus').setAttribute('aria-pressed','false');closeMore();
    page=next;const playing=next==='play'||next==='online';show('play-route-switch',playing);if(playing){lastPlayPage=next;safeWrite('chessalytic.play-mode',next);all('#play-route-switch button').forEach(b=>{const active=b.dataset.openPage===next;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});}document.body.dataset.page=next;selectedSquare=null;variation=null;clearBoardFeedback();show('workspace',next!=='home');
    all('.site-tab').forEach(b=>{const active=b.dataset.page===next||next==='online'&&b.dataset.page==='play';b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    $('more-toggle').classList.toggle('active',['account','dashboard','editor','library','learn','settings'].includes(next));
    for(const name of Object.keys(pageInfo)){show(name+'-panel',name===next);$(name+'-panel').classList.toggle('page-enter',name===next&&pageChanged);}
    text('page-title',pageInfo[next][0]);text('page-description',pageInfo[next][1]);text('board-title',pageInfo[next][2]);
    $('workspace').classList.toggle('library-view',['library','dashboard','learn','settings','account','owner'].includes(next));
    const resumed=next==='analysis'&&resumeAnalysis();all('.analysis-only').forEach(el=>el.hidden=next!=='analysis'||!session);
    show('explore-controls',next==='analysis');$('evalbar').style.visibility=next==='analysis'?'visible':'hidden';
    show('clock-top',false);show('clock-bottom',false);show('nav',next==='analysis'&&!!session);show('status',next==='analysis'&&!!session);
    if(next==='analysis'){if(session){goTo(ply);show('nav',true);show('status',true);}else if(positionSession)restoreFen();else{renderBoard(draftFen,null,null,null);setBar(50);text('eval-text','–');text('sub',draftFen===START_FEN?'Starting position':'Shared position');text('board-hint','Import a game to begin reviewing moves.');}if(resumed){if(session)afterPgn();else afterFen();}updateBoardControls();}
    if(next==='editor'){loadEditor(editorSource);text('board-hint','Tap a square to place the selected piece.');}
    if(next==='training'){if(task){setFlipped(task.kind==='opening'?task.side==='b':task.originalSide==='b');drawTask();if(task.kind==='puzzle'&&task.finished&&task.original.level!=='daily')show('board-next',true);}else{show('training-task',false);renderBoard(START_FEN,null,null,null);text('sub','Choose a practice mode');text('board-hint','Select a practice mode to begin.');}updatePuzzleInfo();if(trainingMode==='opening')updateOpeningInfo();}
    if(next==='play'){if(playState){setFlipped(playState.mode==='bot'&&playState.side==='b');resumeClock();drawPlay();maybeBot();}else{renderBoard(START_FEN,null,null,null);text('sub','Choose an opponent');text('board-hint','Start a new game to play.');}}
    if(next==='online')onlineEnter();if(next==='account')accountRefresh();if(next==='owner')ownerEnter();ownerFab();if(next==='library')renderLibrary();if(next==='dashboard')renderDashboard();if(next==='settings')renderSettings();if(next==='home'){updateStats();renderHomeHub();}
    if(location.hash!=='#'+next)history.replaceState(null,'','#'+next);if(pageChanged)window.scrollTo?.(0,0);
  }
  all('.site-tab').filter(b=>b.dataset.page).forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.page==='play'?lastPlayPage:b.dataset.page)));
  document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();switchPage('home');});
  all('[data-open-page]').forEach(b=>b.addEventListener('click',()=>switchPage(b.dataset.openPage)));
  window.addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(h.startsWith('online?room='))onlineInvite(h.slice(12));else switchPage(h);});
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
    text('position-depth','SF '+((S||positionSession).engineVersion||'18')+' · Depth '+(S||positionSession).depth);const elapsed=(S||positionSession).elapsedMs;show('analysis-runtime',Number.isFinite(elapsed));if(Number.isFinite(elapsed))text('analysis-runtime','Analyzed in '+(elapsed/1000).toFixed(1)+' s');setBoardEvaluation(fen,E);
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
    if(E.lines.length){h+='<p class="meta" style="margin-top:12px">Engine continuations · select to explore</p>';E.lines.forEach((l,i)=>{const score=fen.split(' ')[1]==='w'?l.score:neg(l.score);h+='<div class="copy-line-row"><button class="line-btn" data-line-kind="current" data-line="'+i+'"><b>'+fmtScore(score)+'</b><span>'+esc(lineSan(fen,l.pv,10))+'</span></button><button class="secondary copy-line" data-copy-line="'+i+'" aria-label="Copy engine line '+(i+1)+'">Copy</button></div>';});}
    else h+='<p class="meta">'+(E.terminal==='mate'?'The game is over by checkmate.':'No further engine lines are available.')+'</p>';
    $('insight-content').innerHTML=h;show('line-actions',false);
  }
  listen('insight-content','click',e=>{const c=e.target.closest('[data-copy-line]');if(c&&!running){const E=session?session.E[ply]:positionSession?.E,l=E?.lines[+c.dataset.copyLine];if(l)copy(lineSan(baseFen(),l.pv,20));return;}let b=e.target.closest('[data-line]');if(!b||running)return;let previous=b.dataset.lineKind==='previous';let f=previous?session.fens[ply-1]:baseFen(),E=previous?session.E[ply-1]:session?session.E[ply]:positionSession?.E;let line=E?.lines[+b.dataset.line];if(!line)return;startVariation(f,line.pv);});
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
  function playableGame(){return page==='online'?onlinePlayableGame():page==='analysis'?variation?.game:page==='training'&&!task?.finished?(task?.kind==='opening'&&!((task.phase==='quiz'&&!task.quizAnswered)||task.phase==='final')?null:task?.game):page==='play'&&playState&&!playState.over&&!playState.busy&&(playState.mode==='local'||playState.game.turn()===playState.side)?playState.game:null;}
  function decorateBoard(){
    if(!els.board)return;const g=playableGame();const waiting=canPremove(),interactive=page==='editor'||!!g||waiting;
    els.board.classList.toggle('interactive',interactive&&!running);
    let legal=[];if(g&&selectedSquare)try{legal=g.moves({square:selectedSquare,verbose:true}).map(m=>m.to);}catch(e){}
    all('.sq',els.board).forEach(s=>{const sq=s.dataset.square;s.classList.toggle('task-correct',page==='training'&&feedback?.kind==='correct'&&(sq===feedback.from||sq===feedback.to));s.classList.toggle('task-wrong',page==='training'&&feedback?.kind==='wrong'&&(sq===feedback.from||sq===feedback.to));const target=page==='training'&&feedback?.to===sq;s.classList.toggle('task-target',target);let mark=s.querySelector('.feedback-mark');if(target){if(!mark){mark=document.createElement('span');mark.setAttribute('aria-hidden','true');mark.className='feedback-mark';mark.append(document.createElement('i'));s.append(mark);}mark.classList.toggle('wrong',feedback.kind==='wrong');mark.classList.toggle('correct',feedback.kind==='correct');}else if(mark)mark.remove();s.classList.toggle('draggable-square',!!(prefs.drag&&(g&&g.get(sq)?.color===g.turn()||waiting&&onlineGame?.get(sq)?.color===onlineState.side)));s.classList.toggle('premove-square',!!queuedPremove&&(sq===queuedPremove.from||sq===queuedPremove.to));s.classList.toggle('selected',sq===selectedSquare);s.classList.toggle('legal',legal.includes(sq));s.tabIndex=interactive&&!running?0:-1;});
  }
  function promoChoice(){return new Promise(resolve=>{let d=$('promotion-dialog');if(!d.showModal){resolve('q');return;}d.returnValue='cancel';d.addEventListener('close',()=>resolve('qrbn'.includes(d.returnValue)&&d.returnValue.length===1?d.returnValue:null),{once:true});d.showModal();});}
  let queuedPremove=null, drag=null, skipClickUntil=0;
  function canPremove(){const s=onlineState;return page==='online'&&prefs.premove&&!prefs.confirm&&!!s&&onlineConnected&&!onlineBusy&&!onlineExpired&&s.status==='active'&&!s.funState&&!s.sandbox&&s.turn!==s.side&&!!onlineGame;}
  function clearPremove(){queuedPremove=null;show('premove-status',false);all('.premove-square',els.board).forEach(el=>el.classList.remove('premove-square'));}
  function queuePremove(sq){
    if(!canPremove())return;const p=onlineGame.get(sq),s=onlineState;
    if(p?.color===s.side){if(selectedSquare===sq){selectedSquare=null;}else{clearPremove();selectedSquare=sq;}decorateBoard();return;}
    if(!selectedSquare)return;const from=selectedSquare,source=onlineGame.get(from);selectedSquare=null;if(!source||source.color!==s.side)return;
    if(source.type==='p'&&['1','8'].includes(sq[1])){notify('Play promotion moves on your turn.');decorateBoard();return;}
    queuedPremove={from,to:sq,code:s.code,ply:s.moves.length,rev:s.positionRev};text('premove-label','Premove: '+from+' → '+sq);show('premove-status',true);decorateBoard();
  }
  function tryPremove(){
    const q=queuedPremove,s=onlineState;if(!q)return;if(!s||page!=='online'||s.code!==q.code||s.status!=='active'||s.funState||s.sandbox||q.rev!==s.positionRev||!onlineConnected||onlineExpired||s.moves.length>q.ply+1){clearPremove();decorateBoard();return;}
    if(!onlinePlayableGame()||s.moves.length!==q.ply+1)return;
    clearPremove();const legal=onlineGame.moves({square:q.from,verbose:true}).find(m=>m.to===q.to&&!m.promotion);if(legal){onlineMove(q.from,q.to);return;}decorateBoard();notify('Premove cancelled: no longer legal.');
  }
  listen('premove-cancel','click',()=>{clearPremove();selectedSquare=null;decorateBoard();});
  function confirmTouchMove(from,to){
    const d=$('move-confirm');if(!d.showModal)return Promise.resolve(true);text('move-confirm-detail',from+' → '+to+' · The game clock continues.');d.returnValue='no';return new Promise(resolve=>{d.addEventListener('close',()=>resolve(d.returnValue==='yes'),{once:true});d.showModal();});
  }
  async function boardClick(sq){
    if(running||document.querySelector('dialog[open]'))return;
    if(page==='editor'){if(editorPiece==='erase')delete editorBoard[sq];else{if(editorPiece[1]==='k')for(const k of Object.keys(editorBoard))if(editorBoard[k]===editorPiece)delete editorBoard[k];editorBoard[sq]=editorPiece;}drawEditor();return;}
    const g=playableGame();if(!g){if(canPremove())queuePremove(sq);return;}let piece=g.get(sq);
    if(selectedSquare===sq){selectedSquare=null;decorateBoard();return;}
    if(piece?.color===g.turn()){if(page==='training'&&feedback?.kind==='wrong')clearBoardFeedback();selectedSquare=sq;decorateBoard();return;}
    if(!selectedSquare)return;
    let possible=g.moves({square:selectedSquare,verbose:true}).filter(m=>m.to===sq);
    if(!possible.length){if(page==='training'){if(task?.kind==='puzzle'){task.errors++;if(task.original.level!=='daily'||progress.daily!==dateKey()){progress.streak=0;saveProgress();}}else if(task?.kind==='opening'){coachMistake();coachSync();}boardFeedback('wrong','Illegal move — try another square.',selectedSquare,sq);sound('wrong');}else notify('That move is not legal.');return;}
    const from=selectedSquare,originalFen=g.fen(),originalPage=page;let promotion=possible[0].promotion?await promoChoice():undefined;if(possible[0].promotion&&!promotion)return;
    if(page!==originalPage||playableGame()!==g||g.fen()!==originalFen)return;
    if(prefs.confirm&&(page==='play'||page==='online')&&matchMedia('(pointer: coarse)').matches&&!(await confirmTouchMove(from,sq)))return;
    if(page!==originalPage||playableGame()!==g||g.fen()!==originalFen)return;selectedSquare=null;
    if(page==='analysis'&&variation){try{const m=g.move({from,to:sq,promotion});moveSound(g,m);if(uci(m)===variation.pv[variation.index])variation.index++;else{variation.pv=[];variation.index=0;}renderVariation();}catch(e){notify('That move is not legal.');}}
    else if(page==='training')handleTaskMove(from,sq,promotion);
    else if(page==='online'&&onlinePlayableGame()===g)onlineMove(from,sq,promotion);
    else if(page==='play'&&playableGame()===g){try{if(!beginPlayMove())return;const m=g.move({from,to:sq,promotion});endPlayMove(m.color);moveSound(g,m);drawPlay();maybeBot();}catch(e){notify('That move is not legal.');}}
  }
  els.board.addEventListener('click',e=>{if(performance.now()<skipClickUntil&&e.detail!==0)return;let s=e.target.closest('[data-square]');if(s)boardClick(s.dataset.square);});
  function endDrag(e,cancel=false){
    if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;if(!d.active)return;
    d.ghost?.remove();d.square.classList.remove('drag-origin');try{els.board.releasePointerCapture(d.id);}catch{}
    skipClickUntil=performance.now()+250;if(cancel)return;const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-square]');
    if(!target||!els.board.contains(target)||target.dataset.square===d.from)return;
    const g=playableGame(),piece=(g||onlineGame)?.get(d.from);if(!piece||!(g?piece.color===g.turn():canPremove()&&piece.color===onlineState.side))return;
    selectedSquare=d.from;boardClick(target.dataset.square);
  }
  els.board.addEventListener('pointerdown',e=>{
    skipClickUntil=0;if(!prefs.drag||running||page==='editor'||e.button!==0||!e.isPrimary||document.querySelector('dialog[open]'))return;
    const sq=e.target.closest('[data-square]'),g=playableGame(),p=sq&&(g||onlineGame)?.get(sq.dataset.square);
    if(!sq||!p||!(g?p.color===g.turn():canPremove()&&p.color===onlineState.side))return;
    drag={id:e.pointerId,from:sq.dataset.square,square:sq,x:e.clientX,y:e.clientY,active:false,ghost:null};
  });
  els.board.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;if(!drag.active&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
    if(!drag.active){const piece=drag.square.querySelector('.pc');if(!piece){drag=null;return;}drag.active=true;drag.ghost=piece.cloneNode(true);drag.ghost.classList.add('drag-ghost');drag.ghost.style.width=drag.ghost.style.height=drag.square.getBoundingClientRect().width+'px';document.body.append(drag.ghost);drag.square.classList.add('drag-origin');try{els.board.setPointerCapture(e.pointerId);}catch{}}
    e.preventDefault();drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
  });
  els.board.addEventListener('pointerup',e=>endDrag(e));els.board.addEventListener('pointercancel',e=>endDrag(e,true));els.board.addEventListener('lostpointercapture',e=>endDrag(e,true));els.board.addEventListener('pointerleave',e=>{if(drag&&!drag.active&&e.pointerType==='mouse')drag=null;});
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
    ['Italian Game · Giuoco Piano','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4','Develop quickly, control the center, and prepare the central d4 break.'],
    ['Ruy Lopez · Morphy Defense','e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7','The bishop pressures the knight defending e5; White develops and castles.'],
    ['Sicilian · Open Sicilian','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6','Black challenges the center from the flank and creates an unbalanced pawn structure.'],
    ['Caro-Kann · Advance','e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5','White gains space; Black develops the light-squared bishop and challenges the center.'],
    ['Queen’s Gambit · Declined','d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O','White offers the c-pawn to challenge d5; Black reinforces the center.'],
    ['French Defense · Advance','e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6','White builds a pawn chain; Black attacks its base with c5 and puts pressure on d4.'],
    ['London System','d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6','Develop the dark-squared bishop before e3, then build a solid central setup.'],
    ['Scandinavian Defense','e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6','Black challenges e4 immediately; White gains a development tempo against the queen.'],
    ['Italian · Fried Liver setup','e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7','White targets f7 with the bishop and knight. This line depends on Black choosing the indicated replies.'],
    ['King’s Indian Defense','d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O','Black fianchettoes the bishop and prepares to challenge White’s broad center.'],
    ['Vienna Gambit','e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3','White uses f4 to challenge e5; this line features a central counterattack by Black.'],
    ['Scotch Game','e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3','White opens the center early and develops pieces into the resulting space.'],
    ['English Opening','c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2','White controls central squares from the flank and develops the bishop on the long diagonal.'],
    ['Pirc Defense','e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O','Black allows a broad center and prepares counterplay with a fianchetto.'],
    ['Caro-Kann · Classical','e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6','Black exchanges in the center and develops the bishop before closing it in.'],
    ['Sicilian · Alapin','e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 cxd4','White prepares d4 with c3, aiming for central pawn control.'],
    ['Petrov Defense','e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4','Black counterattacks e4 with the knight instead of defending e5 immediately.'],
    ['Four Knights','e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O','Both sides develop their knights early and prepare safe king placement.'],
    ['King’s Gambit · Accepted','e4 e5 f4 exf4 Nf3 g5 Bc4 g4 O-O gxf3','White offers the f-pawn for open lines and activity. This sharp example is not a guaranteed advantage.'],
    ['Evans Gambit','e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4','White gives a pawn to gain time against the bishop and build a center.'],
    ['Danish Gambit · Accepted','e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2','White offers pawns to open diagonals for both bishops and accelerate development.'],
    ['Smith–Morra Gambit','e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6','White offers a central pawn for rapid development and open files.'],
    ['Scotch Gambit','e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 O-O','White develops the bishop instead of immediately recapturing the pawn.'],
    ['Queen’s Gambit · Accepted','d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5','White develops and recovers the c-pawn while Black challenges the center.'],
    ['Budapest Gambit','d4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+','Black offers the e-pawn and uses active piece play to attack the advanced pawn.'],
    ['Benko Gambit','d4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 Bxa6','Black offers queenside pawns to gain open files and bishop activity.'],
    ['Blackmar–Diemer Gambit','d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3','White offers a pawn to speed development and open the f-file.'],
    ['Albin Countergambit','d4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Be6','Black counters the Queen’s Gambit by advancing a central pawn and seeking activity.']
  ];
  $('opening-select').innerHTML=openingLines.map((l,i)=>'<option value="'+i+'">'+esc(l[0])+'</option>').join('');
  function setTrainingMode(mode){clearBoardFeedback();trainingMode=mode;task=null;selectedSquare=null;show('training-task',false);show('puzzle-options',mode==='puzzle');show('opening-options',mode==='opening');$('mode-puzzle').classList.toggle('active',mode==='puzzle');$('mode-opening').classList.toggle('active',mode==='opening');renderBoard(START_FEN,null,null,null);text('sub','Choose a practice mode');updatePuzzleInfo();if(mode==='opening')updateOpeningInfo();}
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
  function loadPuzzle(retry=false,forced=null){clearBoardFeedback();let p=forced||(retry?task?.original:randomPuzzle());if(!p){notify('No puzzles available for that mode.');return;}if(!forced&&!retry&&p.level!=='daily'){for(let i=0;i<15&&puzzles.some(x=>x.fen===p.fen);i++)p=randomPuzzle();puzzles.push(p);if(puzzles.length>150)puzzles.shift();}task={kind:'puzzle',game:new Chess(p.fen),fen:p.fen,expected:p.expected,answers:p.answers||[p.expected],roots:p.roots,original:p,originalSide:p.fen.split(' ')[1],finished:false,assisted:false,errors:0,recorded:false};selectedSquare=null;setFlipped(task.originalSide==='b');show('training-task',true);show('next-task',false);show('skip-task',p.level!=='daily');text('task-title',p.level==='daily'?'Daily · '+p.label:p.label);text('task-progress',p.level==='daily'?dateKey():'Puzzle '+(puzzleIndex+1));text('task-instruction',sideName(task.game.turn())+' to move · '+p.label);text('task-feedback','Select a piece and make your move.');drawTask();selectTools('Practice');}
  function recordPuzzle(solved){if(!task||task.recorded)return;task.recorded=true;if(task.original.level==='daily'&&progress.daily===dateKey())return;updatePracticeRating(task,solved);if(solved&&!task.assisted&&!task.errors){if(progress.trainingDay?.date!==dateKey())progress.trainingDay={date:dateKey(),solved:0};progress.trainingDay.solved++;}progress.attempts++;if(solved){if(task.assisted||task.errors){progress.assisted++;progress.streak=0;}else{progress.solved++;progress.streak++;progress.best=Math.max(progress.best,progress.streak);}if(task.original.level==='daily')progress.daily=dateKey();activity('Puzzle solved · '+task.original.label);}else{progress.streak=0;saveProgress();}}
  function updatePracticeRating(t,solved){
    const original=t.original,key=epd(original.fen),clean=!!(solved&&!t.assisted&&!t.errors),history=Array.isArray(progress.ratedPuzzles)?progress.ratedPuzzles:[],missed=Array.isArray(progress.missedPuzzles)?progress.missedPuzzles:[];
    progress.missedPuzzles=missed.filter(x=>epd(x.fen)!==key);if(!clean)progress.missedPuzzles.unshift(original);progress.missedPuzzles=progress.missedPuzzles.slice(0,40);
    if(history.includes(key))return;progress.ratedPuzzles=[key,...history].slice(0,300);const rating=Number(progress.puzzleRating)||1000,difficulty={easy:650,medium:1100,hard:1700,daily:1450,game:1200}[original.level]||1000;
    const expected=1/(1+10**((difficulty-rating)/400)),delta=clean?Math.max(1,Math.round(28*(1-expected))):Math.min(-1,Math.round(-28*expected));progress.puzzleRating=clamp(rating+delta,100,3000);
  }
  listen('retry-missed','click',()=>{if(task?.kind==='puzzle'&&!task.finished)recordPuzzle(false);const p=progress.missedPuzzles?.[0];if(!p)return;setTrainingMode('puzzle');try{loadPuzzle(false,p);}catch{progress.missedPuzzles.shift();saveProgress();notify('That saved puzzle is no longer available.');}});
  /* Opening course: self-assessment, guided moves, shuffled recall, full replay. */
  function updateOpeningInfo(){
    const l=openingLines[+$('opening-select').value];if(!l)return;
    const side=$('opening-side').value,key=l[0]+'|'+side,record=progress.openingRecords?.[key];
    text('opening-info',l[2]+(record?' · '+(record.clean?'Completed unaided':'Previously completed'):''));
  }
  function openingAt(t,index){const g=new Chess();for(let i=0;i<index;i++)moveUci(g,t.moves[i]);return g;}
  function openingStageProgress(t){
    if(t.phase==='choice')return 0;
    if(t.phase==='lesson')return Math.round(30*t.index/t.moves.length);
    if(t.phase==='quiz')return 30+Math.round(35*(t.quizAt+(t.quizAnswered?1:0))/t.quizQueue.length);
    if(t.phase==='final')return 65+Math.round(35*t.finalCorrect/t.ownMoves);
    return 100;
  }
  function openingMoveLabel(t,i){return Math.floor(i/2)+1+(i%2?'… ':'. ')+t.sans[i];}
  const openingKeyIdeas={
    'Italian Game · Giuoco Piano':{4:'White develops the bishop to c4, where it eyes the f7 pawn.',6:'White plays c3 to support a future d4 pawn break.',8:'White challenges the central e5 pawn with d4.'},
    'Ruy Lopez · Morphy Defense':{4:'White places the bishop on b5, pressuring the c6 knight that protects e5.',5:'Black plays a6, asking the bishop to retreat or exchange.'},
    'Sicilian · Open Sicilian':{1:'Black plays c5, attacking d4 from the flank instead of matching White’s e-pawn.',4:'White plays d4 to open the center.',9:'Black plays a6 to discourage a knight on b5 and prepare potential queenside expansion.'},
    'Caro-Kann · Advance':{1:'Black plays c6 to support an advance to d5.',4:'White advances e5, gaining kingside space.',5:'Black develops the bishop outside the pawn chain before e6.',9:'Black challenges White’s center with c5.'},
    'Queen’s Gambit · Declined':{2:'White offers the c-pawn to put pressure on Black’s d5 pawn.',3:'Black supports d5 rather than taking the c-pawn.',6:'White pins the f6 knight to the queen.'},
    'French Defense · Advance':{4:'White closes the center with e5, gaining space.',5:'Black attacks d4, the base of White’s central pawn chain.',9:'Black’s queen joins the pressure on d4 and also eyes b2.'},
    'London System':{2:'White develops the dark-squared bishop before blocking its diagonal with e3.',4:'White plays e3 to reinforce the central setup and free the other bishop.'},
    'Scandinavian Defense':{1:'Black challenges e4 immediately with d5.',4:'White develops the knight while attacking the queen on d5.',5:'Black retreats the queen to a5, keeping it on an active diagonal.'},
    'Italian · Fried Liver setup':{4:'White’s bishop on c4 attacks f7.',6:'The knight joins the bishop in targeting f7.',7:'Black counters in the center with d5.',10:'White sacrifices the knight on f7 to fork Black’s queen and rook. The tactic depends on Black’s chosen replies.'},
    'King’s Indian Defense':{3:'Black prepares to develop the bishop on g7.',5:'Black’s bishop takes the long diagonal from g7.',9:'Black castles before trying to challenge White’s central pawns.'},
    'Vienna Gambit':{4:'White offers the f-pawn to challenge e5 and seek active play.',5:'Black strikes back in the center with d5.'},
    'Scotch Game':{4:'White plays d4, opening the center early rather than developing the bishop first.',6:'White recaptures in the center with an active knight.'},
    'English Opening':{0:'White uses the c-pawn to control d5 without occupying the center immediately.',4:'White prepares a fianchetto on g2.'},
    'Pirc Defense':{2:'White establishes a broad pawn center.',7:'Black develops the bishop on the long diagonal.',9:'Black castles to secure the king.'},
    'Caro-Kann · Classical':{5:'Black exchanges central pawns before developing the light-squared bishop.',7:'Black develops the bishop outside the pawn chain.',8:'White attacks that bishop with the knight.'},
    'Sicilian · Alapin':{2:'White plays c3 to prepare the d4 pawn break.',4:'White advances e5 and attacks the f6 knight.',6:'White builds the center with d4.'},
    'Petrov Defense':{3:'Black counterattacks White’s e4 pawn instead of defending e5.',5:'Black plays d6, attacking the knight on e5.',7:'Black recaptures material by taking e4.'},
    'Four Knights':{4:'White develops the second knight, increasing central control.',5:'Black mirrors the development with the f6 knight.'},
    'King’s Gambit · Accepted':{2:'White offers the f-pawn to challenge Black’s e5 pawn and open attacking possibilities.',3:'Black accepts the gambit and takes the f-pawn.',4:'White develops the knight, preparing further development and controlling important central squares.',5:'Black advances g5 to support the pawn on f4.',8:'White castles, prioritizing king placement and rook activity in this sharp line.'},
    'Evans Gambit':{6:'White offers b4, gaining time if Black’s bishop captures.',7:'Black accepts by capturing the b-pawn.',8:'White attacks the bishop with c3 and prepares d4.',10:'White puts another pawn in the center, using the time gained from the gambit.'},
    'Danish Gambit · Accepted':{2:'White offers d4 to open the center quickly.',4:'White offers another pawn with c3, aiming for rapid piece development.',6:'White develops the bishop to c4 rather than recapturing immediately, targeting f7.',8:'White recaptures on b2 with the other bishop, opening both long diagonals.'},
    'Smith–Morra Gambit':{4:'White offers c3 to open the c- and d-files and speed development.',6:'White recaptures with the knight, developing a piece while Black has an extra pawn.'},
    'Scotch Gambit':{6:'Instead of recapturing the d4 pawn, White develops the bishop to target f7.',8:'White castles, prioritizing development.'},
    'Queen’s Gambit · Accepted':{2:'White offers the c-pawn to challenge d5.',3:'Black accepts the offer.',8:'White recaptures the pawn while developing the bishop.'},
    'Budapest Gambit':{3:'Black offers the e-pawn to undermine White’s center.',5:'Black’s knight attacks the advanced pawn on e5.',9:'The bishop develops with check along the diagonal.'},
    'Benko Gambit':{5:'Black offers b5 to create queenside activity.',7:'Black offers the a-pawn as well, aiming to open the a- and b-files.',9:'Black recaptures on a6 with the bishop, developing along an open diagonal.'},
    'Blackmar–Diemer Gambit':{2:'White offers the e-pawn to open the center.',6:'White offers the f-pawn in exchange for development and open lines.',8:'White recaptures with the knight and develops a piece.'},
    'Albin Countergambit':{3:'Black counters the Queen’s Gambit by offering e5.',5:'Black advances the d-pawn into White’s position, gaining space.'}
  };
  function openingReason(t,i){
    const m=t.details[i];if(!m)return '';const idea=openingKeyIdeas[t.name]?.[i];if(idea)return idea;
    const who=sideName(m.color),name=pieceNames[m.piece]||'piece',square=m.to,center=['d4','e4','d5','e5'].includes(square),san=m.san;
    if(san.startsWith('O-O'))return who+' castles, bringing the king toward safety and the rook into play.';
    if(m.captured)return who+' captures the '+(pieceNames[m.captured]||'piece')+' on '+square+(san.includes('+')?', giving check.':'. Watch how the resulting position changes the available moves.');
    if(m.piece==='p')return who+' advances a pawn to '+square+(center?', occupying the center.':', changing the pawn structure and opening possibilities for the pieces.');
    if(m.piece==='n'&&['b1','g1','b8','g8'].includes(m.from))return who+' develops a knight to '+square+', preparing the next stage of the opening.';
    if(m.piece==='b'&&['g2','b2','g7','b7'].includes(square))return who+' develops the bishop onto the long diagonal.';
    if(m.piece==='b'||m.piece==='n')return who+' brings the '+name+' to '+square+', changing the squares it controls.';
    return who+' moves the '+name+' to '+square+(san.includes('+')?', giving check.':'. Note the new piece placement in this particular line.');
  }
  function startOpening(){
    if(task?.kind==='puzzle'&&!task.finished)recordPuzzle(false);
    clearBoardFeedback();const l=openingLines[+$('opening-select').value],side=$('opening-side').value;if(!l)return;
    const g=new Chess(),moves=[],sans=[],details=[];try{for(const san of l[1].split(' ')){const m=g.move(san);moves.push(uci(m));sans.push(m.san);details.push(m);}}catch(e){notify('This opening line is unavailable.');return;}
    task={kind:'opening',phase:'choice',game:new Chess(),moves,sans,details,side,index:0,finished:false,name:l[0],plan:l[2],ownMoves:details.filter(m=>m.color===side).length,skippedLesson:false,quizQueue:[],quizAt:0,quizAnswered:false,quizUnaided:0,quizErrors:0,quizHints:0,finalCorrect:0,finalErrors:0,finalHints:0};
    selectedSquare=null;setFlipped(side==='b');show('training-task',true);text('task-title',l[0]);text('task-feedback','Choose how you would like to practice this line.');drawTask();selectTools('Practice');
  }
  function coachTeach(){
    if(task?.kind!=='opening')return;
    clearBoardFeedback();const t=task;t.phase='lesson';t.skippedLesson=false;t.finished=false;t.index=0;t.game=new Chess();selectedSquare=null;text('task-feedback','Follow each move and its explanation.');drawTask();
  }
  function coachLessonStep(delta){
    const t=task;if(t?.kind!=='opening'||t.phase!=='lesson')return;
    if(delta>0&&t.index===t.moves.length){coachStartQuiz(false);return;}
    clearBoardFeedback();const next=Math.max(0,Math.min(t.moves.length,t.index+delta));if(next===t.index)return;
    if(next===t.index+1){const m=moveUci(t.game,t.moves[t.index]);moveSound(t.game,m);}else t.game=openingAt(t,next);
    t.index=next;selectedSquare=null;text('task-feedback',next===t.moves.length?'Line demonstrated. Now practice the positions in a shuffled order.':'Study the move shown before continuing.');drawTask();
  }
  function coachStartQuiz(skip){
    const t=task;if(t?.kind!=='opening')return;
    clearBoardFeedback();t.phase='quiz';t.skippedLesson=!!skip;t.finished=false;
    const own=t.details.map((m,i)=>m.color===t.side?i:-1).filter(i=>i>=0),q=own.slice();
    for(let i=q.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[q[i],q[j]]=[q[j],q[i]];}
    if(q.length>1&&q.every((n,i)=>n===own[i]))[q[0],q[q.length-1]]=[q[q.length-1],q[0]];
    t.quizQueue=q;t.quizAt=0;t.quizUnaided=0;t.quizErrors=0;t.quizHints=0;t.quizAnswered=false;coachLoadQuestion();
  }
  function coachLoadQuestion(){
    const t=task;clearBoardFeedback();t.phase='quiz';t.finished=false;t.index=t.quizQueue[t.quizAt];t.game=openingAt(t,t.index);t.quizAnswered=false;t.questionError=false;t.questionHint=false;selectedSquare=null;text('task-feedback','Find the next move from this opening.');drawTask();
  }
  function coachStartFinal(){
    const t=task;if(t?.kind!=='opening')return;
    clearBoardFeedback();t.phase='final';t.finished=false;t.index=0;t.game=new Chess();t.finalCorrect=0;t.finalErrors=0;t.finalHints=0;t.finalHintUsed=false;t.recorded=false;selectedSquare=null;text('task-feedback','Play the full line from memory. Hints are optional.');coachAdvanceOpponent();drawTask();
  }
  function coachAdvanceOpponent(){const t=task;while(t.index<t.moves.length&&t.game.turn()!==t.side){moveUci(t.game,t.moves[t.index]);t.index++;}}
  function coachNext(){
    const t=task;if(t?.kind!=='opening')return;
    if(t.phase==='lesson'){coachLessonStep(1);return;}
    if(t.phase==='quiz'&&t.quizAnswered){if(t.quizAt+1<t.quizQueue.length){t.quizAt++;coachLoadQuestion();}else coachStartFinal();}
  }
  function coachMistake(){
    const t=task;if(t?.kind!=='opening')return;
    if(t.phase==='quiz'&&!t.quizAnswered){t.quizErrors++;t.questionError=true;}else if(t.phase==='final')t.finalErrors++;
  }
  function coachHelp(){
    const t=task;if(t?.kind!=='opening')return;
    if(t.phase==='quiz'&&!t.quizAnswered&&!t.questionHint){t.questionHint=true;t.quizHints++;}
    else if(t.phase==='final'&&!t.finalHintUsed){t.finalHintUsed=true;t.finalHints++;}
  }
  function finishOpening(){
    const t=task;t.phase='complete';t.finished=true;
    const clean=!t.finalErrors&&!t.finalHints;
    if(!t.recorded){t.recorded=true;progress.openings++;const key=t.name+'|'+t.side,old=progress.openingRecords?.[key]||{};progress.openingRecords={...(progress.openingRecords||{}),[key]:{completed:(old.completed||0)+1,clean:!!old.clean||clean,last:Date.now()}};activity((clean?'Opening mastered · ':'Opening completed · ')+t.name);}
    text('task-feedback',clean?'Excellent! You completed the selected line without hints or incorrect moves.':'Course complete. Replay the final test to aim for a perfect unaided run.');updateOpeningInfo();
  }
  function coachMove(from,to,promotion){
    const t=task;if(!t||t.finished||!['quiz','final'].includes(t.phase)||t.quizAnswered&&t.phase==='quiz')return;
    const u=from+to+(promotion||'');
    if(u!==t.moves[t.index]){coachMistake();text('task-feedback','That is not the move in this selected line. Other legal moves may also be playable.');drawTask();boardFeedback('wrong','Not quite — try again.',from,to);sound('wrong');return;}
    moveUci(t.game,u);t.index++;sound('correct');
    if(t.phase==='quiz'){
      t.quizAnswered=true;if(!t.questionError&&!t.questionHint)t.quizUnaided++;
      text('task-feedback','Correct! '+openingReason(t,t.index-1));drawTask();boardFeedback('correct','Correct — next position when ready.',from,to);coachSync();return;
    }
    t.finalCorrect++;t.finalHintUsed=false;coachAdvanceOpponent();
    if(t.index===t.moves.length)finishOpening();else text('task-feedback','Correct. Continue the line from memory.');
    drawTask();boardFeedback('correct',t.finished?'Opening course complete!':'Correct — keep going.',from,to);coachSync();
  }
  function coachSync(){
    const t=task,op=t?.kind==='opening';show('coach-panel',op);if(!op){show('hint',true);show('reveal',true);show('restart-task',true);return;}
    const phase=t.phase,choice=phase==='choice',lesson=phase==='lesson',quiz=phase==='quiz',final=phase==='final',complete=phase==='complete',canAnswer=(quiz&&!t.quizAnswered)||final;
    show('coach-knowledge',choice);show('coach-detail',!choice);show('coach-lesson-nav',lesson);
    show('coach-score',quiz||final||complete);show('coach-actions',quiz||final||complete);
    show('coach-next',quiz&&t.quizAnswered);show('coach-review',quiz||final||complete);show('coach-retry-final',complete);
    show('hint',canAnswer);show('reveal',canAnswer);show('restart-task',true);text('restart-task','Restart course');
    show('next-task',false);show('skip-task',false);
    const stageNames=['learn','quiz','final'],completed={learn:!choice&&!lesson,quiz:final||complete,final:complete},active=lesson?'learn':quiz?'quiz':final?'final':null;
    for(const stage of stageNames){const el=$('coach-stage-'+stage);el.classList.toggle('active',stage===active);el.classList.toggle('done',!!completed[stage]&&!(stage==='learn'&&t.skippedLesson));el.classList.toggle('skipped',stage==='learn'&&t.skippedLesson);}
    const percent=openingStageProgress(t);$('coach-fill').style.width=percent+'%';$('coach-meter').setAttribute('aria-valuenow',String(percent));
    text('task-progress',choice?'Choose a path':lesson?'Learn · '+t.index+'/'+t.moves.length:quiz?'Quiz · '+(t.quizAt+1)+'/'+t.quizQueue.length:final?'Replay · '+t.finalCorrect+'/'+t.ownMoves:'Complete');
    text('task-instruction',sideName(t.side)+' repertoire · '+(choice?'Choose how to learn':lesson?'Follow the demonstration':quiz?'Recall the next move':final?'Play the full line unaided':'Review your results'));
    text('sub',choice?'Choose your learning path':lesson?'Guided demonstration':quiz&&t.quizAnswered?'Correct — next position':complete?'Course complete':sideName(t.game.turn())+' to move');
    text('board-hint',choice?'Select a learning path in the Practice tab.':lesson?'Follow the arrow. Use Next to demonstrate the move.':quiz&&t.quizAnswered?'Continue to the next shuffled position.':complete?'Replay your course or try another opening.':'Find the next move in the selected line.');
    show('coach-line',lesson||complete);
    if(lesson||complete)$('coach-line').innerHTML=t.sans.map((san,i)=>'<span class="coach-san'+(i===t.index&&lesson?' current':'')+(i<t.index?' done':'')+'">'+esc(openingMoveLabel(t,i))+'</span>').join('');
    if(lesson){text('coach-heading',t.index===t.moves.length?'You have seen the full line':'Next: '+openingMoveLabel(t,t.index));text('coach-explanation',t.index===t.moves.length?t.plan:openingReason(t,t.index)+' '+(t.index===0?t.plan:''));$('coach-prev').disabled=t.index===0;text('coach-step',t.index===t.moves.length?'Start move quiz →':'Play next move →');}
    if(quiz){text('coach-heading',t.quizAnswered?'Correct move found':'What comes next?');text('coach-explanation',t.quizAnswered?'The next question is taken from a different point in this selected repertoire.':'The board is set to a randomly ordered point in the line. Play the expected move as '+sideName(t.side)+'.');text('coach-next',t.quizAt+1===t.quizQueue.length?'Start final replay →':'Next position →');}
    if(final){text('coach-heading','Full-line memory test');text('coach-explanation','Play from the starting position. Your opponent follows the chosen line automatically. Try without hints.');}
    if(complete){text('coach-heading',!t.finalErrors&&!t.finalHints?'Perfect unaided replay':'Opening course completed');text('coach-explanation','Quiz: '+t.quizUnaided+'/'+t.quizQueue.length+' unaided first tries. Final: '+t.finalCorrect+'/'+t.ownMoves+' moves completed.');}
    if(quiz||final||complete){text('coach-score-label',quiz?'Unaided first tries':'Moves recalled');text('coach-score-value',quiz?t.quizUnaided+'/'+t.quizQueue.length:t.finalCorrect+'/'+t.ownMoves);text('coach-errors-value',quiz?t.quizErrors:t.finalErrors);text('coach-hints-value',quiz?t.quizHints:t.finalHints);}
    const boardNext=lesson||(quiz&&t.quizAnswered);show('board-next',boardNext);if(boardNext)text('board-next',lesson?(t.index===t.moves.length?'Start move quiz →':'Demonstrate next move →'):(t.quizAt+1===t.quizQueue.length?'Start final replay →':'Next position →'));
  }
  function setFlipped(value){flipped=value;els.flip.setAttribute('aria-pressed',String(value));$('evalbar').classList.toggle('inv',value);}
  function drawTask(arrow=null){const history=task.game.history({verbose:true}),last=history.at(-1);if(task.kind==='opening'&&task.phase==='lesson'&&!arrow)arrow=task.moves[task.index]||null;renderBoard(task.game.fen(),last,null,arrow,history.slice(-2));text('sub',task.finished?'Practice complete':sideName(task.game.turn())+' to move');text('board-hint',task.finished?'Restart or continue to the next puzzle.':'Tap a piece and then its destination square.');$('hint').disabled=task.finished;$('reveal').disabled=task.finished;coachSync();if(task.kind==='puzzle')text('restart-task','Retry');decorateBoard();}
  function handleTaskMove(from,to,promotion){if(!task||task.finished)return;if(task.kind==='opening'){coachMove(from,to,promotion);return;}const u=from+to+(promotion||''),expected=task.kind==='puzzle'?task.expected:task.moves[task.index];if(task.kind==='puzzle'?!task.answers.includes(u):u!==expected){if(task.kind==='puzzle'){task.errors++;if(task.original.level!=='daily'||progress.daily!==dateKey()){progress.streak=0;saveProgress();}}text('task-feedback',task.kind==='puzzle'?'Not the solution for this position. Try again.':'That is not the move in this repertoire line. Try again.');drawTask();boardFeedback('wrong','✕ Not quite — try again.',from,to);sound('wrong');return;}moveUci(task.game,u);sound('correct');if(task.kind==='puzzle'&&task.roots){const branches=task.roots[u],replies=Object.keys(branches),reply=replies[Math.floor(Math.random()*replies.length)];moveUci(task.game,reply);task.answers=branches[reply];task.expected=task.answers[0];task.roots=null;drawTask();boardFeedback('correct','✓ Correct! Now finish the mate.',from,to);text('task-feedback','Find the final checkmate.');return;}if(task.kind==='puzzle'){task.finished=true;if(!task.assisted&&!task.errors)solvedPuzzles++;recordPuzzle(true);text('task-feedback',task.assisted||task.errors?'Solved with assistance or retries.':'Correct! '+solvedPuzzles+' solved unaided this session.');const daily=task.original.level==='daily';show('next-task',!daily);text('next-task','Next puzzle');drawTask();boardFeedback('correct',daily?'✓ Daily challenge complete!':'✓ Correct! Solution found.',from,to);show('board-next',!daily);text('board-next','Next puzzle →');}}
  listen('puzzle-level','change',updatePuzzleInfo);
  listen('start-puzzles','click',startPuzzles);listen('start-opening','click',startOpening);
  listen('opening-select','change',updateOpeningInfo);listen('opening-side','change',updateOpeningInfo);listen('coach-yes','click',()=>coachStartQuiz(true));listen('coach-no','click',coachTeach);listen('coach-prev','click',()=>coachLessonStep(-1));listen('coach-step','click',()=>coachLessonStep(1));listen('coach-next','click',coachNext);listen('coach-review','click',coachTeach);listen('coach-retry-final','click',coachStartFinal);
  listen('hint','click',()=>{if(!task||task.finished||task.kind==='opening'&&!playableGame())return;if(task.kind==='opening')coachHelp();const u=task.kind==='puzzle'?task.expected:task.moves[task.index];task.assisted=true;selectedSquare=u.slice(0,2);text('task-feedback','Hint: move the piece on '+selectedSquare+'.');if(task.kind==='opening')coachSync();decorateBoard();});
  listen('reveal','click',()=>{if(!task||task.finished||task.kind==='opening'&&!playableGame())return;if(task.kind==='opening')coachHelp();const u=task.kind==='puzzle'?task.expected:task.moves[task.index];task.assisted=true;text('task-feedback','Recommended move: '+uciSan(task.game.fen(),u)+'. Play it to continue.');drawTask(u);});
  listen('next-task','click',()=>{if(task?.kind==='opening')coachNext();else{puzzleIndex++;loadPuzzle();}});
  listen('restart-task','click',()=>{if(trainingMode==='opening')startOpening();else {if(task&&!task.finished)recordPuzzle(false);loadPuzzle(true);}});
  listen('skip-task','click',()=>{if(!task||task.kind!=='puzzle')return;if(task.original.level==='daily'){notify('Choose another difficulty in Setup to leave the daily challenge.');return;}recordPuzzle(false);puzzleIndex++;loadPuzzle();});
  listen('practice-game','click',()=>{switchPage('training');setTrainingMode('puzzle');$('puzzle-level').value='game';updatePuzzleInfo();startPuzzles();});
  /* Local play: independent Stockfish worker; no interference with analysis. */
  let playState=null, botEngine=null, botEpoch=0, botPause=null;
  function selectTools(label){window.dispatchEvent(new CustomEvent('chessalytic:tab',{detail:label}));}
  function playHistory(){let v=safeRead(historyKey,[]);return Array.isArray(v)?v:[];}
  function persistPlay(){const s=playState;if(!s)return;safeWrite(activeKey,{pgn:s.game.pgn(),mode:s.mode,level:s.level,side:s.side,over:s.over,result:s.result,outcome:s.outcome,recorded:s.recorded,control:s.control,remaining:s.remaining,increment:s.increment,snapshots:s.snapshots});}
  function restorePlay(){try{let p=safeRead(activeKey,null);if(!p)return;let g=new Chess();g.loadPgn(p.pgn);playState={...p,game:g,busy:false,since:0,snapshots:p.snapshots||[],remaining:p.remaining||{w:0,b:0}};$('play-mode').value=p.mode;$('bot-level').value=String(p.level);$('play-side').value=p.side;$('play-time').value=p.control||'0+0';show('bot-settings',p.mode==='bot');}catch(e){playState=null;}}
  function finishPlay(result,outcome){const s=playState;if(!s||s.recorded)return;s.over=true;s.result=result;s.outcome=outcome;s.recorded=true;s.since=0;stopBot();s.game.setHeader('Result',outcome);let list=playHistory();list.unshift({id:Date.now().toString(36),date:Date.now(),label:s.mode==='bot'?'Computer · '+s.level:'Local game',result,outcome,pgn:s.game.pgn()});safeWrite(historyKey,list.slice(0,50));progress.games++;activity('Game finished · '+result);persistPlay();resultPopup('play',result,outcome,s.mode==='bot'?s.side:null);}
  function clockText(ms){if(ms==null)return '∞';let t=Math.max(0,Math.ceil(ms/1000));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');}
  function clockNow(s,c){return s.remaining[c]==null?null:Math.max(0,s.remaining[c]-(s.since&&s.game.turn()===c?Date.now()-s.since:0));}
  function updateClocks(){const s=playState;if(page!=='play'||!s){show('clock-top',false);show('clock-bottom',false);return;}const timed=s.remaining.w!=null;show('clock-top',true);show('clock-bottom',true);for(const [id,c] of [['clock-top',flipped?'w':'b'],['clock-bottom',flipped?'b':'w']]){const v=clockNow(s,c);renderIdentity($(id+'-name'),s.mode==='bot'&&c===s.side?accountData:null,s.mode==='bot'?(c===s.side?'You':s.busy&&!s.over&&s.game.turn()===c?'Computer · thinking…':'Computer'):sideName(c));text(id+'-time',timed?clockText(v):'—');captureSummary(id,s.game,c);lowTimeAlert('local-'+c,v,!s.over&&s.game.turn()===c&&(s.mode==='local'||s.side===c)&&!!s.since);$(id).classList.toggle('active',!s.over&&s.game.turn()===c&&!!s.since);$(id).classList.toggle('low',timed&&v<20000);}}
  function tickPlay(){const s=playState;if(!s||!s.since||s.over)return;const c=s.game.turn();if(clockNow(s,c)<=0){s.remaining[c]=0;s.since=0;const other=c==='w'?'b':'w';const opp=s.game.board().flat().filter(x=>x&&x.color===other&&x.type!=='k');const draw=!opp.length||s.game.isInsufficientMaterial();finishPlay(draw?'Draw on time · insufficient material':sideName(other)+' wins on time',draw?'1/2-1/2':other==='w'?'1-0':'0-1');if(page==='play')drawPlay();}updateClocks();}
  function pauseClock(){const s=playState;if(!s||!s.since)return;tickPlay();if(s.since){s.remaining[s.game.turn()]=clockNow(s,s.game.turn());s.since=0;}}
  function resumeClock(){const s=playState;if(s&&!s.over&&s.remaining.w!=null&&!s.since&&page==='play'&&!document.hidden)s.since=Date.now();}
  function beginPlayMove(){const s=playState;tickPlay();if(s.over)return false;pauseClock();if(s.over)return false;s.snapshots.push({...s.remaining});return true;}
  function endPlayMove(color){const s=playState;if(s.remaining[color]!=null)s.remaining[color]+=s.increment*1000;resumeClock();persistPlay();}
  setInterval(()=>{if(page==='play')tickPlay();},200);
  document.addEventListener('visibilitychange',()=>{if(page!=='play')return;if(document.hidden){pauseClock();stopBot();persistPlay();}else{resumeClock();drawPlayIf();maybeBot();}});
  window.addEventListener('pagehide',()=>{pauseClock();persistPlay();});
  function drawPlayIf(){if(playState)drawPlay();}

  // A human-paced reply, independent of the engine's search strength.
  // Untimed/rapid positions deserve more consideration than bullet moves.
  const BOT_PACE={
    '0+0':[2400,5600], '1+0':[320,850], '3+2':[750,1850],
    '5+0':[1000,2450], '10+0':[1900,4600], '15+10':[2500,5800], '30+0':[3200,7600]
  };
  function botClockBudget(s){
    const left=clockNow(s,s.game.turn());
    return left==null?Infinity:Math.max(0,Math.min(left*.28,left-140));
  }
  function botThinkDelay(s,legalCount,random=Math.random()){
    const [min,max]=BOT_PACE[s.control]||BOT_PACE['0+0'];
    // Use a little more time when there are many candidate moves. Even a
    // forced move has a short pause; avoid robotic constant-speed replies.
    const complexity=legalCount<=2?.72:legalCount<=8?.87:legalCount>=35?1.16:1;
    return Math.round(Math.min((min+(max-min)*random)*complexity,botClockBudget(s)));
  }
  function botStillThinking(s,token){
    return token===botEpoch&&s===playState&&!s.over&&s.busy&&page==='play'&&!document.hidden&&s.game.turn()!==s.side;
  }
  function waitForBotPace(ms){
    if(ms<=0)return Promise.resolve(true);
    return new Promise(resolve=>{
      const pause={resolve,timer:null};
      pause.timer=setTimeout(()=>{if(botPause===pause)botPause=null;resolve(true);},ms);
      botPause=pause;
    });
  }
  function stopBot(){
    botEpoch++;
    if(botPause){const pause=botPause;botPause=null;clearTimeout(pause.timer);pause.resolve(false);}
    if(botEngine){botEngine.w.terminate();botEngine=null;}
    if(playState)playState.busy=false;
  }
  function drawPlay(){const s=playState,g=s.game; if(g.isGameOver()&&!s.over){const winner=g.turn()==='w'?'b':'w';finishPlay(g.isCheckmate()?sideName(winner)+' wins by checkmate':'Draw',g.isCheckmate()?(winner==='w'?'1-0':'0-1'):'1/2-1/2');} const last=g.history({verbose:true}).at(-1);renderBoard(g.fen(),last,null,null);show('play-game',true);text('play-opponent',s.mode==='local'?'Local game':s.level+' · approximate');let status=s.result||(g.isCheckmate()?sideName(g.turn()==='w'?'b':'w')+' wins by checkmate':g.isDraw()?'Draw':s.busy?'Computer thinking…':sideName(g.turn())+' to move'+(g.isCheck()?' · Check':''));text('play-status',status);text('sub',status);text('board-hint',s.over?'Game complete. Review or start again.':s.busy?(s.remaining.w==null?'Waiting for the computer’s move.':'Your clock starts after the computer moves.'):'Select a piece, then its destination.');$('play-moves').textContent=g.history().map((m,i)=>(i%2===0?Math.floor(i/2)+1+'. ':'')+m).join(' ');show('play-rematch',s.over);$('play-undo').disabled=!last||s.over;$('play-resign').disabled=s.over;updateClocks();}
  function chooseBotMove(e,g,level){return new Promise((resolve,reject)=>{let timer;const done=(err,m)=>{clearTimeout(timer);e.listeners=e.listeners.filter(x=>x!==fn);err?reject(err):resolve(m);};const fn=(line,err)=>{if(err)done(Error(err));else if(line?.startsWith('bestmove '))done(null,line.split(' ')[1]);};e.listeners.push(fn);timer=setTimeout(()=>done(Error('Computer timed out')),30000);const skill=level>=3200?20:Math.max(0,Math.min(19,Math.round((level-800)/90)));e.send('setoption name Skill Level value '+skill);e.send('setoption name MultiPV value 1');e.send('position startpos'+(g.history({verbose:true}).length?' moves '+g.history({verbose:true}).map(uci).join(' '):''));e.send('go depth '+(level>=3200?15:level>=2000?11:8));});}
  async function maybeBot(){
    const s=playState;
    if(page!=='play'||!s||document.hidden||s.over||s.busy||s.mode!=='bot'||s.game.turn()===s.side)return;
    const moves=s.game.moves({verbose:true});if(!moves.length)return;
    const token=++botEpoch,started=performance.now(),target=botThinkDelay(s,moves.length);
    s.busy=true;show('play-retry',false);
    // Do not re-render the board just to change the status: let the player's
    // piece animation finish, then keep the position still while we think.
    text('play-status','Computer thinking…');text('sub','Computer thinking…');
    text('board-hint',s.remaining.w==null?'Waiting for the computer’s move.':'Your clock starts after the computer moves.');
    updateClocks();
    try{
      let u;
      if(s.level<=800&&Math.random()<(s.level===400?.75:.35)){
        u=uci(moves[Math.floor(Math.random()*moves.length)]);
      }else{
        if(!botEngine){botEngine=new Engine();await botEngine.init();}
        if(!botStillThinking(s,token))return;
        u=await chooseBotMove(botEngine,s.game,s.level);
      }
      if(!botStillThinking(s,token))return;
      // Search time counts as thinking time, rather than adding a full
      // delay afterwards. Keep the actual game clock running.
      const wait=Math.min(Math.max(0,target-(performance.now()-started)),botClockBudget(s));
      if(!(await waitForBotPace(wait))||!botStillThinking(s,token))return;
      if(!beginPlayMove())return;
      const m=moveUci(s.game,u);endPlayMove(m.color);s.busy=false;moveSound(s.game,m);drawPlay();
    }catch(e){
      if(!botStillThinking(s,token))return;
      stopBot();drawPlay();text('play-status','Computer unavailable. Retry or start a new game.');text('sub','Computer unavailable');show('play-retry',true);
    }
  }
  listen('play-mode','change',()=>show('bot-settings',$('play-mode').value==='bot'));
  listen('play-start','click',()=>{if(playState&&!playState.over&&playState.game.history().length&&!confirm('Replace the current game?'))return;closeResult();lowAlerts.clear();stopBot();const side=$('play-side').value,control=$('play-time').value,[min,inc]=control.split('+').map(Number),ms=min?min*60000:null;playState={game:new Chess(),mode:$('play-mode').value,level:+$('bot-level').value,side:side==='random'?(Math.random()<.5?'w':'b'):side,busy:false,over:false,result:'',control,remaining:{w:ms,b:ms},increment:inc,since:0,snapshots:[]};selectedSquare=null;show('play-retry',false);setFlipped(playState.mode==='bot'&&playState.side==='b');resumeClock();persistPlay();sound('start');drawPlay();selectTools('Game');maybeBot();});
  listen('play-rematch','click',()=>{if(!playState?.over)return;const old=playState;$('play-mode').value=old.mode;$('bot-level').value=String(old.level);$('play-side').value=old.side==='w'?'b':'w';$('play-time').value=old.control;$('play-start').click();});
  listen('play-undo','click',()=>{const s=playState;if(!s||s.over||!s.game.history().length)return;pauseClock();stopBot();s.game.undo();s.remaining=s.snapshots.pop()||s.remaining;if(s.mode==='bot'&&s.game.turn()!==s.side&&s.game.history().length){s.game.undo();s.remaining=s.snapshots.pop()||s.remaining;}selectedSquare=null;show('play-retry',false);resumeClock();persistPlay();drawPlay();maybeBot();});
  listen('play-resign','click',()=>{const s=playState;if(!s||s.over)return;const loser=s.mode==='bot'?s.side:s.game.turn();if(!confirm(sideName(loser)+' resigns?'))return;pauseClock();finishPlay(sideName(loser)+' resigned',loser==='w'?'0-1':'1-0');drawPlay();});
  listen('play-retry','click',()=>{if(playState&&!playState.over){show('play-retry',false);maybeBot();}});
  listen('play-export','click',()=>{if(playState)download('chessalytic-play.pgn',playState.game.pgn());});
  listen('play-review','click',()=>{if(!playState)return;const pgn=playState.game.pgn();switchPage('analysis');els.input.value=pgn;setImportOpen(true);selectTools('Import');showMsg('Game loaded. Select Analyze game.',true);});
  /* ---------- saved reviews / exports ---------- */
  function getSaved(){const data=safeRead(storageKey,[]);return Array.isArray(data)?data.filter(x=>x&&x.id&&(x.type==='pgn'||x.type==='fen')):[];}
  function saveReview(){if(running)return;if(!session&&!positionSession)return;const S=session||positionSession;let name=session?((S.headers.White&&S.headers.White!=='?'?S.headers.White:'White')+' vs '+(S.headers.Black&&S.headers.Black!=='?'?S.headers.Black:'Black')):'Custom position';let list=getSaved(),existing=list.find(x=>x.data.input===S.input&&x.data.depth===S.depth&&(x.data.engineVersion||'18')===(S.engineVersion||'18'));if(existing){notify('This review is already saved.');return;}list.unshift({id:Date.now().toString(36),name,type:session?'pgn':'fen',date:Date.now(),data:S});if(!safeWrite(storageKey,list)){notify('Could not save: browser storage may be full.');return;}notify('Review saved to your library.');}
  function renderLibrary(){renderPlayHistory();saved=getSaved();text('library-count',saved.length+' saved');const q=$('library-search').value.trim().toLowerCase();saved=saved.filter(x=>x.name.toLowerCase().includes(q));$('library-list').innerHTML=saved.length?saved.map(x=>'<div class="library-item"><button class="text-btn open-saved" data-open="'+esc(x.id)+'"><strong>'+esc(x.name)+'</strong><small>'+esc(new Date(x.date).toLocaleDateString())+' · SF '+esc(x.data.engineVersion||'18')+' · Depth '+esc(x.data.depth)+' · '+(x.type==='pgn'?x.data.moves.length+' half-moves':'Position')+'</small></button><button class="secondary" data-delete="'+esc(x.id)+'" aria-label="Delete '+esc(x.name)+'">Delete</button></div>').join(''):'<p class="empty-text">No saved reviews yet. Analyze a game or position, then select Save to library.</p>';}
  listen('library-list','click',e=>{const open=e.target.closest('[data-open]'),del=e.target.closest('[data-delete]');if(del){if(!confirm('Delete this saved review?'))return;const list=getSaved().filter(x=>x.id!==del.dataset.delete);if(!safeWrite(storageKey,list))notify('Could not update library.');renderLibrary();}if(open){const x=getSaved().find(x=>x.id===open.dataset.open);if(!x)return;try{if(x.type==='pgn'){session=x.data;positionSession=null;ply=0;buildReport();buildMoveList();switchPage('analysis');afterPgn();}else{positionSession=x.data;session=null;switchPage('analysis');els.report.innerHTML='<h2>Position evaluation</h2><div class="big">'+esc(evalLabel(positionSession.fen,positionSession.E))+'</div><p class="meta">Saved position · depth '+esc(positionSession.depth)+'</p>';show('report',false);afterFen();}els.input.value=x.data.input;els.depth.value=String(x.data.depth);notify('Saved review opened.');}catch(err){notify('This saved review could not be opened.');}}});
  listen('save-game','click',saveReview);listen('print-report','click',()=>window.print());
  function download(filename,value){let a=document.createElement('a');let url=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  listen('export-pgn','click',()=>{if(session)download('chessalytic-game.pgn',session.input);else if(positionSession)download('chessalytic-position.fen',positionSession.fen);});
  function closeMore(){$('more-toggle').setAttribute('aria-expanded','false');document.querySelector('.site-tabs').classList.remove('more-open');}
  listen('more-toggle','click',()=>{const nav=document.querySelector('.site-tabs'),open=nav.classList.toggle('more-open');$('more-toggle').setAttribute('aria-expanded',String(open));});
  document.addEventListener('click',e=>{if(!e.target.closest('.site-tabs'))closeMore();});
  listen('board-focus','click',()=>{const active=document.body.classList.toggle('focus-board');$('board-focus').setAttribute('aria-pressed',String(active));});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){clearPremove();document.body.classList.remove('focus-board');$('board-focus').setAttribute('aria-pressed','false');closeMore();}});
  listen('flip','click',()=>{if(page==='play')updateClocks();});
  listen('library-search','input',renderLibrary);
  function renderPlayHistory(){const list=playHistory();$('play-history').innerHTML=list.length?list.map(g=>'<div class="library-item"><button class="text-btn open-saved" data-game="'+esc(g.id)+'"><strong>'+esc(g.label)+'</strong><small>'+esc(g.result)+' · '+esc(new Date(g.date).toLocaleDateString())+'</small></button><button class="secondary" data-game-download="'+esc(g.id)+'">PGN</button></div>').join(''):'<p class="empty-text">Completed local and computer games appear here.</p>';}
  listen('play-history','click',e=>{const a=e.target.closest('[data-game]'),d=e.target.closest('[data-game-download]');let g=playHistory().find(x=>x.id===(a?.dataset.game||d?.dataset.gameDownload));if(!g)return;if(d)download('chessalytic-'+g.id+'.pgn',g.pgn);else{switchPage('analysis');els.input.value=g.pgn;setImportOpen(true);selectTools('Import');showMsg('Game loaded. Select Analyze game.',true);}});
  listen('export-annotated','click',()=>{if(!session)return;try{let g=new Chess(session.fens[0]);for(const [k,v] of Object.entries(session.headers||{}))if(typeof v==='string')g.setHeader(k,v);session.moves.forEach((m,i)=>{moveUci(g,uci(m));const r=session.res[i],best=session.E[i].lines[0]?.pv[0];g.setComment((RBY[r.key]?.label||'Reviewed')+'; evaluation '+evalLabel(session.fens[i+1],session.E[i+1])+(best?'; suggested '+uciSan(session.fens[i],best):'')+'.');});download('chessalytic-annotated.pgn',g.pgn());}catch(e){notify('Could not export annotated PGN.');}});
  listen('setting-theme','change',()=>{const mode=$('setting-theme').value;safeWrite('chessalytic.theme',mode);setThemeMode(mode);});
  for(const [id,key] of [['drag','drag'],['check','check'],['captures','captures'],['premove','premove'],['confirm','confirm'],['low-time','lowTime'],['resume-analysis','resumeAnalysis']])listen('setting-'+id,'change',()=>{prefs[key]=$('setting-'+id).checked;if(!prefs.premove||prefs.confirm)clearPremove();if(!prefs.resumeAnalysis){safeWrite(lastReviewKey,null);pendingReview=null;}applyPrefs();});
  for(const [id,k] of [['setting-board','board'],['setting-accent','accent'],['setting-legal','legal'],['setting-motion','motion'],['setting-volume','volume'],['setting-depth','depth']])listen(id,'change',()=>{const e=$(id);prefs[k]=k==='legal'||k==='motion'?e.checked:k==='volume'||k==='depth'?+e.value:e.value;applyPrefs();if(k==='depth')els.depth.value=String(prefs.depth);if(k==='volume')sound();});
  for(const id of ['setting-engine','analysis-engine'])listen(id,'change',()=>{if(running){applyPrefs();return;}prefs.engine=$(id).value==='19'?'19':'18';if(engine&&engine.version!==prefs.engine){engine.w.terminate();engine=null;}applyPrefs();});
  listen('setting-sound','change',()=>{soundEnabled=$('setting-sound').checked;safeWrite('chessalytic.sound',soundEnabled);updateSound();if(soundEnabled)sound();else window.ChessalyticSfx?.stop();});
  listen('reset-prefs','click',()=>{prefs={...defaultPrefs};clearPremove();document.documentElement.dataset.theme='dark';safeWrite('chessalytic.theme','dark');soundEnabled=true;safeWrite('chessalytic.sound',true);updateSound();textTheme();applyPrefs();els.depth.value=String(prefs.depth);renderSettings();notify('Preferences restored.');});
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
    if(!$('hub-analysis-board').children.length){
      const demo=new Chess();let last=null;
      for(const move of ['e4','e5','Nf3','Nc6','Bb5'])last=demo.move(move);
      hubDiagram('hub-analysis-board',demo,false,last);
    }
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
    const active=!!playState&&!playState.over;show('hub-resume',active);text('hub-online-title',onlineCred?'Resume online game':'Play online');text('hub-online-sub',onlineCred?'Reconnect to your saved player session.':'Find a rated opponent.');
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
  function hubOpening(start){switchPage('training');if(page!=='training')return;if(task?.kind==='puzzle'&&!task.finished)recordPuzzle(false);setTrainingMode('opening');$('opening-select').value=String(hubOpeningIndex());updateOpeningInfo();if(start)startOpening();else selectTools('Setup');}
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
  /* Online matchmaking and server-authoritative game state. */
  const onlineKey='chessalytic.online-session.v1';
  const onlineCodeRE=/^[A-HJ-NP-Z2-9]{10}$/;
  let onlineCred=safeRead(onlineKey,null),onlineState=null,onlineGame=null,onlineBusy=false,onlineConnected=false,onlineExpired=false,onlineTimer=null,onlinePollBusy=false,onlineEpoch=0,onlineReceivedAt=0,onlinePollDelay=1600;
  if(!onlineCred||!(onlineCred.ranked===true&&onlineCodeRE.test(onlineCred.code))&&(typeof onlineCred.token!=='string'||!(/^[0-9a-f]{64}$/.test(onlineCred.token))))onlineCred=null;
  const recordedOnline=new Set();
  function onlineStore(){if(onlineCred)safeWrite(onlineKey,onlineCred);else{try{localStorage.removeItem(onlineKey);}catch(e){safeWrite(onlineKey,null);}}}
  function onlineToken(){const bytes=crypto.getRandomValues(new Uint8Array(32));return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');}
  function onlineMessage(msg='',kind='info'){const el=$('online-service-message');text('online-service-message',msg);el.dataset.kind=kind;show('online-service-message',!!msg);}
  function onlineConnection(label,state){text('online-connection',label);$('online-connection').dataset.state=state;}
  async function onlineAPI(data){
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
    try{
      const r=await fetch('/api/online',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store',signal:controller.signal});let result;
      try{result=await r.json();}catch(e){return {ok:false,status:r.status,error:'Online server is not available on this deployment.'};}
      return {...result,status:r.status};
    }catch(e){return {ok:false,status:0,error:'Connection lost. Check your internet and reconnect.'};}finally{clearTimeout(timeout);}
  }
  /* Passwords are stretched on the device. The derived proof is transmitted over HTTPS;
     it is never stored locally or printed to logs. Authentication sessions are HttpOnly. */
  let accountData=null,accountBusy=false,accountLoaded=false,accountMode='create',accountPasswords=false,accountLoginMethod='password',accountSecurityOpen=false;
  const flairPieces={knight:'♞',king:'♚',queen:'♛',rook:'♜',bishop:'♝'};
  const flairColors=['lavender','gold','blue','rose','emerald','silver'];
  function renderIdentity(el,identity,fallback='Guest',suffix=''){
    const owner=identity?.role==='owner'&&identity.playerId===777,flair=identity?.flair||{};
    const color=flairColors.includes(flair.color)?flair.color:'lavender',piece=Object.hasOwn(flairPieces,flair.piece)?flair.piece:'knight',effect=['solid','gradient','glow'].includes(flair.effect)?flair.effect:'gradient';
    const name=identity?.username||fallback,signature=JSON.stringify([name,owner,color,piece,effect,suffix,identity?.playerId,identity?.ownerDisplayElo]);
    if(el.firstElementChild?.dataset.identitySignature===signature)return;
    const row=document.createElement('span');row.className='player-identity'+(owner?' owner-mark':'');row.dataset.identitySignature=signature;
    if(owner){row.dataset.color=color;row.dataset.effect=effect;}
    if(identity?.playerId)row.title=name+' · Player #'+identity.playerId+(owner?' · Site owner':'');
    const label=document.createElement('span');label.className='player-name';label.textContent=name;row.append(label);
    if(owner){const badge=document.createElement('span');badge.className='player-flair';badge.textContent=flairPieces[piece];badge.title='Chessalytic owner';badge.setAttribute('role','img');badge.setAttribute('aria-label','Chessalytic owner');row.append(badge);if(Number.isInteger(identity.ownerDisplayElo)){const elo=document.createElement('small');elo.className='owner-elo-mark';elo.textContent=identity.ownerDisplayElo+' Owner Elo';elo.title='Custom Owner Elo · not a competitive rating';row.append(elo);}}
    el.replaceChildren(row);if(suffix)el.append(document.createTextNode(suffix));
  }
  let ownerUnlocked=false,ownerBusy=false,ownerEpoch=0,ownerCursor=0,ownerNextCursor=null,ownerTimer=null,ownerTab='overview',ownerSelected=null,ownerSite=null,siteState=null;
  const isOwner=()=>accountLoaded&&accountData?.role==='owner'&&accountData.playerId===777;
  function ownerFab(){
    const old=$('owner-fab');
    if(!isOwner()){old?.remove();return;}
    if(!old){const b=document.createElement('button');b.type='button';b.className='owner-fab';b.id='owner-fab';b.textContent='♞';b.setAttribute('aria-label','Open owner panel');b.title='Owner panel';b.onclick=()=>switchPage(page==='owner'?'home':'owner');document.body.append(b);}
    const b=$('owner-fab');b.setAttribute('aria-label',page==='owner'?'Close owner panel':'Open owner panel');b.setAttribute('aria-pressed',String(page==='owner'));
  }
  function siteRender(status){
    if(!status)return;siteState=status;
    const n=status.announcement,message=n?.message||(!status.rankedOpen?'Ranked matchmaking is temporarily paused. Local games remain available.':'');
    show('site-announcement',!!message);text('site-announcement-message',message);$('site-announcement').dataset.tone=n?.tone||'warning';
    if(page==='online')rankRender();
  }
  let suspensionState=null,siteRequest=0;
  function suspensionRender(value){
    suspensionState=value&&(!value.until||value.until>Date.now())?value:null;
    const el=$('account-suspension-banner'),active=!!suspensionState;
    const reasons={fair_play:'Fair-play review',conduct:'Conduct review',other:'Other'};
    const detail=active?'Reason: '+(reasons[suspensionState.reason]||'Moderation')+' · '+(suspensionState.until?'Until '+new Date(suspensionState.until).toLocaleString():'Until restored'):'';
    if($('suspension-details').textContent!==detail)text('suspension-details',detail);
    show('account-suspension-banner',active);document.body.classList.toggle('has-suspension',active);
    document.body.style.setProperty('--suspension-height',active?el.offsetHeight+10+'px':'0px');
    if(page==='online')rankRender();
  }
  async function siteRefresh(){
    if(document.hidden||accountBusy)return;
    const seq=++siteRequest,r=await onlineAPI({action:'site_status'});
    if(r.ok&&seq===siteRequest&&!accountBusy){siteRender(r.site);suspensionRender(r.suspension);}
  }
  window.addEventListener('resize',()=>suspensionRender(suspensionState));
  function ownerNotice(message='',kind='info'){text('owner-status',message);$('owner-status').dataset.kind=kind;show('owner-status',!!message);}
  function ownerSwitchTab(tab){
    if(!['overview','players','site','activity','appearance','fun'].includes(tab))return;
    ownerTab=tab;
    for(const b of all('[data-owner-tab]')){const on=b.dataset.ownerTab===tab;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
    for(const el of all('[data-owner-view]'))el.hidden=el.dataset.ownerView!==tab||(el.id==='owner-player-detail'&&!ownerSelected);
    if(tab==='fun')ownerFunRender();
  }
  function ownerView(){
    const eligible=isOwner();
    show('owner-locked',eligible&&!ownerUnlocked);show('owner-dashboard',eligible&&ownerUnlocked);
    if(eligible)renderIdentity($('owner-heading'),accountData,'Owner');else $('owner-heading').replaceChildren();
    for(const id of ['owner-unlock-button','owner-save-style','owner-refresh','owner-next','owner-first','owner-overview-refresh','owner-activity-refresh','owner-lock','owner-suspend','owner-restore','owner-toggle-ranked','owner-publish','owner-clear-message'])$(id).disabled=ownerBusy;
    if(ownerUnlocked)ownerSwitchTab(ownerTab);
  }
  function ownerLeave(){
    clearTimeout(ownerTimer);ownerTimer=null;ownerEpoch++;ownerBusy=false;ownerUnlocked=false;ownerCursor=0;ownerNextCursor=null;ownerSelected=null;ownerSite=null;ownerTab='overview';
    $('owner-password').value='';$('owner-search').value='';$('owner-filter').value='all';$('owner-message').value='';
    for(const id of ['owner-players','owner-latest','owner-audit-list','owner-game-list','owner-selected-ratings','owner-selected-games','owner-selected-name','owner-selected-id','owner-selected-status','owner-live-message'])$(id).replaceChildren();
    for(const id of ['accounts','rated','active','password','new','recent','queued','suspended'])text('owner-stat-'+id,'—');
    show('owner-player-detail',false);ownerNotice('');ownerView();
  }
  function ownerPreview(){if(!isOwner())return;renderIdentity($('owner-preview'),{...accountData,flair:{color:$('owner-color').value,piece:$('owner-piece').value,effect:$('owner-effect').value}},'Owner');}
  function ownerStyleSync(){const f=accountData?.flair||{};$('owner-color').value=flairColors.includes(f.color)?f.color:'lavender';$('owner-piece').value=Object.hasOwn(flairPieces,f.piece)?f.piece:'knight';$('owner-effect').value=['solid','gradient','glow'].includes(f.effect)?f.effect:'gradient';ownerPreview();}
  function ownerDate(ms){return new Date(ms).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});}
  function ownerEmpty(el,msg){const p=document.createElement('p');p.className='meta';p.textContent=msg;el.append(p);}
  function ownerGameList(id,games){
    const list=$(id);list.replaceChildren();if(!games?.length){ownerEmpty(list,'No completed ranked games yet.');return;}
    for(const g of games){const row=document.createElement('div');row.className='owner-activity-row';const top=document.createElement('div');top.className='owner-game-top';const names=document.createElement('strong'),score=document.createElement('span'),meta=document.createElement('small');const white=document.createElement('span'),black=document.createElement('span');renderIdentity(white,g.white,'Deleted player');renderIdentity(black,g.black,'Deleted player');names.append(white,document.createTextNode(' vs '),black);score.textContent=g.outcome;top.append(names,score);const signed=n=>(n>=0?'+':'')+n;meta.textContent=g.category+' · '+ownerDate(g.createdAt)+' · White '+signed(g.white.delta)+' / Black '+signed(g.black.delta)+' Elo';row.append(top,meta);list.append(row);}
  }
  function ownerAudit(rows){
    const labels={appearance:'Appearance updated',suspend_ranked:'Ranked access suspended',restore_ranked:'Ranked access restored',pause_ranked:'Ranked play paused',resume_ranked:'Ranked play reopened',publish_announcement:'Announcement published',clear_announcement:'Announcement cleared'};
    const list=$('owner-audit-list');list.replaceChildren();if(!rows?.length){ownerEmpty(list,'No owner actions recorded yet.');return;}
    for(const event of rows){const row=document.createElement('div');row.className='owner-activity-row';const title=document.createElement('strong'),meta=document.createElement('small');title.textContent=(labels[event.action]||event.action)+(event.target_id?' · #'+event.target_id:'');meta.textContent=ownerDate(event.created_at)+' · '+event.detail;row.append(title,meta);list.append(row);}
  }
  function ownerSiteRender(site){
    ownerSite=site;siteRender(site);
    const open=site.rankedOpen;for(const id of ['owner-health-state','owner-ranked-state']){text(id,open?'Open':'Paused');$(id).dataset.state=open?'open':'closed';}
    text('owner-toggle-ranked',open?'Pause ranked play':'Reopen ranked play');$('owner-toggle-ranked').classList.toggle('owner-danger',open);
    const note=site.announcement;show('owner-live-message',!!note);text('owner-live-message',note?'Live announcement: '+note.message+(note.until?' · Until '+ownerDate(note.until):' · Until cleared'):'');
  }
  function ownerRenderData(data){
    for(const [id,key] of Object.entries({accounts:'accounts',rated:'ratedGames',active:'activeGames',password:'passwordAccounts',new:'newAccounts',recent:'recentGames',queued:'queued',suspended:'suspended'}))text('owner-stat-'+id,data.stats[key]??'—');
    const list=$('owner-players');list.replaceChildren();
    if(!data.players.length)ownerEmpty(list,'No matching players.');
    for(const player of data.players){
      const row=document.createElement('button');row.type='button';row.className='owner-player-row';row.onclick=()=>ownerPlayer(player.playerId);
      const left=document.createElement('div'),name=document.createElement('span'),details=document.createElement('small'),right=document.createElement('div'),score=document.createElement('strong'),status=document.createElement('small');
      renderIdentity(name,player,'Player');details.textContent='#'+player.playerId+' · '+player.games+' rated games';right.className='owner-row-end';score.textContent=player.rapid+' rapid';status.className='owner-status-pill'+(player.suspended?'':' normal');status.textContent=player.suspended?'Suspended':'View details →';right.append(score,status);left.append(name,details);row.append(left,right);list.append(row);
    }
    ownerNextCursor=data.nextCursor;show('owner-next',ownerNextCursor!=null);show('owner-first',ownerCursor>0);
    ownerGameList('owner-latest',(data.games||[]).slice(0,5));ownerGameList('owner-game-list',data.games);ownerAudit(data.audit);ownerSiteRender(data.site);
  }
  function ownerPlayerRender(player){
    ownerSelected=player;ownerSwitchTab('players');
    renderIdentity($('owner-selected-name'),player,'Player');text('owner-selected-id','#'+player.playerId+' · Joined '+new Date(player.createdAt).toLocaleDateString());
    text('owner-selected-status',player.suspended?'Suspended'+(player.suspensionUntil?' until '+ownerDate(player.suspensionUntil):' until restored'):'Active');$('owner-selected-status').dataset.state=player.suspended?'closed':'open';
    const grid=$('owner-selected-ratings');grid.replaceChildren();
    for(const r of player.ratings){const tile=document.createElement('div');tile.className='account-rating-tile';const label=document.createElement('div'),score=document.createElement('strong'),detail=document.createElement('small');label.className='account-rating-label';label.textContent=r.category;score.textContent=r.rating;detail.textContent=r.games+' games · '+r.wins+'W '+r.draws+'D '+r.losses+'L';tile.append(label,score,detail);grid.append(tile);}
    show('owner-moderation-form',player.playerId!==777);show('owner-restore',player.suspended);text('owner-suspend',player.suspended?'Update suspension':'Suspend ranked play');ownerGameList('owner-selected-games',player.games);show('owner-player-detail',true);
  }
  function ownerHandleError(res){
    if(res.locked){ownerLeave();ownerNotice('Owner access expired. Confirm your password again.');}
    else if(res.status===401||res.status===403){ownerLeave();accountRefresh();ownerNotice(res.error||'Owner access unavailable.','error');}
    else ownerNotice(res.error||'Owner panel unavailable. Try again.','error');
  }
  async function ownerLoad(cursor=0){
    if(ownerBusy||!isOwner()||page!=='owner')return;
    const epoch=ownerEpoch;ownerBusy=true;ownerView();const res=await onlineAPI({action:'account_owner_dashboard',search:$('owner-search').value.trim(),filter:$('owner-filter').value,cursor});
    if(epoch!==ownerEpoch||page!=='owner')return;ownerBusy=false;
    if(res.ok){const wasUnlocked=ownerUnlocked;ownerUnlocked=true;ownerCursor=cursor;if(!wasUnlocked)ownerStyleSync();ownerRenderData(res);clearTimeout(ownerTimer);ownerTimer=setTimeout(()=>{ownerLeave();ownerNotice('Owner access expired. Confirm your password again.');},Math.max(0,res.unlockUntil-Date.now()));ownerNotice('');}
    else if(res.locked){ownerUnlocked=false;ownerSelected=null;$('owner-players').replaceChildren();ownerNotice('');}else ownerHandleError(res);
    ownerView();
  }
  function ownerEnter(){if(!isOwner()){switchPage('home');return;}ownerView();ownerLoad(0);}
  async function ownerPlayer(id){
    if(ownerBusy||!ownerUnlocked||!isOwner())return;const epoch=ownerEpoch;ownerBusy=true;ownerView();
    const res=await onlineAPI({action:'account_owner_player',playerId:id});if(epoch!==ownerEpoch||page!=='owner')return;ownerBusy=false;
    if(res.ok){ownerPlayerRender(res.player);ownerNotice('');$('owner-player-detail').scrollIntoView({block:'nearest',behavior:'smooth'});}else ownerHandleError(res);ownerView();
  }
  async function ownerWrite(action,payload,message,refreshPlayer=false){
    if(ownerBusy||!ownerUnlocked||!isOwner())return;
    const epoch=ownerEpoch,selected=ownerSelected?.playerId;ownerBusy=true;ownerNotice('');ownerView();
    const res=await onlineAPI({action,...payload});if(epoch!==ownerEpoch||page!=='owner')return;ownerBusy=false;
    if(!res.ok){ownerHandleError(res);ownerView();return;}
    if(res.site)ownerSiteRender(res.site);await ownerLoad(ownerCursor);if(epoch!==ownerEpoch)return;
    if(refreshPlayer&&selected&&ownerUnlocked)await ownerPlayer(selected);if(epoch!==ownerEpoch)return;ownerNotice(message);notify(message);ownerView();
  }
  listen('owner-unlock-form','submit',async e=>{
    e.preventDefault();if(ownerBusy||!isOwner())return;
    const epoch=ownerEpoch,username=accountData.username,password=$('owner-password').value;ownerBusy=true;ownerNotice('');ownerView();
    let res;try{const params=await onlineAPI({action:'account_password_params',username});if(!params.ok||params.iterations!==600000)throw Error(params.error||'Could not prepare password check.');res=await onlineAPI({action:'account_owner_unlock',...await passwordProof(password,params.salt)});}catch(err){res={ok:false,error:err.message};}
    $('owner-password').value='';if(epoch!==ownerEpoch||page!=='owner')return;ownerBusy=false;ownerView();if(res.ok)ownerLoad(0);else ownerNotice(res.error||'Incorrect password.','error');
  });
  listen('owner-lock','click',async()=>{if(ownerBusy)return;ownerBusy=true;ownerView();const epoch=ownerEpoch,res=await onlineAPI({action:'account_owner_lock'});if(epoch!==ownerEpoch)return;ownerLeave();if(!res.ok)ownerNotice('Panel hidden locally, but server lock could not be confirmed.','error');});
  for(const b of all('[data-owner-tab]'))b.addEventListener('click',()=>ownerSwitchTab(b.dataset.ownerTab));
  for(const id of ['owner-color','owner-piece','owner-effect'])listen(id,'change',ownerPreview);
  listen('owner-style-form','submit',async e=>{
    e.preventDefault();if(ownerBusy||!ownerUnlocked||!isOwner())return;
    const epoch=ownerEpoch;ownerBusy=true;ownerView();const res=await onlineAPI({action:'account_owner_customize',color:$('owner-color').value,piece:$('owner-piece').value,effect:$('owner-effect').value});
    if(epoch!==ownerEpoch||page!=='owner')return;ownerBusy=false;
    if(res.ok){accountData=res.account;rankAccount=res.account;accountRender();renderIdentity($('owner-heading'),accountData,'Owner');ownerStyleSync();ownerNotice('Appearance saved.','info');notify('Owner appearance saved');}
    else ownerHandleError(res);ownerView();
  });
  listen('owner-search-form','submit',e=>{e.preventDefault();ownerLoad(0);});
  listen('owner-filter','change',()=>ownerLoad(0));
  listen('owner-refresh','click',()=>ownerLoad(ownerCursor));
  listen('owner-overview-refresh','click',()=>ownerLoad(0));
  listen('owner-activity-refresh','click',()=>ownerLoad(ownerCursor));
  listen('owner-first','click',()=>ownerLoad(0));
  listen('owner-next','click',()=>{if(ownerNextCursor!=null)ownerLoad(ownerNextCursor);});
  listen('owner-player-close','click',()=>{ownerSelected=null;show('owner-player-detail',false);});
  listen('owner-moderation-form','submit',e=>{e.preventDefault();if(!ownerSelected||ownerSelected.playerId===777)return;const period=$('owner-suspension-period').value,reason=$('owner-suspension-reason').value;if(confirm('Suspend new ranked games for '+ownerSelected.username+' (#'+ownerSelected.playerId+')? Ongoing games will continue.'))ownerWrite('account_owner_moderate',{mode:'suspend',playerId:ownerSelected.playerId,period,reason},'Ranked access suspended',true);});
  listen('owner-restore','click',()=>{if(ownerSelected&&confirm('Restore ranked access for '+ownerSelected.username+'?'))ownerWrite('account_owner_moderate',{mode:'restore',playerId:ownerSelected.playerId},'Ranked access restored',true);});
  listen('owner-toggle-ranked','click',()=>{if(!ownerSite)return;const open=!ownerSite.rankedOpen;if(confirm(open?'Reopen ranked matchmaking?':'Pause new ranked matchmaking for everyone? Current games will continue.'))ownerWrite('account_owner_ranked',{open},open?'Ranked matchmaking reopened':'Ranked matchmaking paused');});
  listen('owner-announcement-form','submit',e=>{e.preventDefault();const message=$('owner-message').value.trim();if(!message)return;if(confirm('Publish this message to all Chessalytic visitors?'))ownerWrite('account_owner_announcement',{message,tone:$('owner-message-tone').value,period:$('owner-message-period').value},'Announcement published');});
  listen('owner-clear-message','click',()=>{if(confirm('Remove the public announcement?')){ $('owner-message').value='';ownerWrite('account_owner_announcement',{message:''},'Announcement cleared');}});
  const accountCategories=[['bullet','Bullet','⚡'],['blitz','Blitz','♞'],['rapid','Rapid','◷'],['classical','Classical','♜']];
  const accountSecretIds=['account-create-password','account-create-confirm','account-login-password','account-key-input','account-migrate-password','account-migrate-confirm','account-security-current','account-security-recovery','account-security-password','account-security-confirm'];
  const asHex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
  function passwordCheck(password,confirmPassword){
    if(password.length<15||password.length>128)throw Error('Choose a password with 15–128 characters.');
    if(password!==confirmPassword)throw Error('The passwords do not match.');
    const normalized=password.toLowerCase().replace(/[^a-z0-9]/g,'');
    if(/^(password|qwerty|123456789|letmein|iloveyou|admin|chessalytic)+[0-9]*$/.test(normalized)||/^(.)\1{14,}$/.test(password))throw Error('Choose a less predictable password.');
  }
  async function passwordProof(password,salt=asHex(crypto.getRandomValues(new Uint8Array(16)))){
    if(!/^[0-9a-f]{32}$/.test(salt))throw Error('Invalid password parameters.');
    if(!globalThis.crypto?.subtle)throw Error('A secure browser connection is required.');
    const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),{name:'PBKDF2'},false,['deriveBits']);
    const saltBytes=new Uint8Array(salt.match(/../g).map(x=>parseInt(x,16)));
    const proof=asHex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:saltBytes,iterations:600000,hash:'SHA-256'},key,256));
    return {proof,salt};
  }
  function clearAccountSecrets(){for(const id of accountSecretIds)$(id).value='';}
  function accountNotice(message='',kind='info'){const el=$('account-status');text('account-status',message);el.dataset.kind=kind;show('account-status',!!message);}
  function accountModeSet(mode){accountMode=mode;accountLoginMethod='password';clearAccountSecrets();accountRender();accountNotice('');}
  function accountRender(){
    show('account-loading',!accountLoaded);show('account-auth',accountLoaded&&!accountData);
    show('account-profile',accountLoaded&&!!accountData);show('account-ratings',accountLoaded&&!!accountData);
    show('account-create-form',accountMode==='create');
    show('account-create-password-fields',true);show('account-password-unavailable',!accountPasswords);
    show('account-password-login-form',accountMode==='login'&&accountLoginMethod==='password');
    show('account-login-form',accountMode==='login'&&accountPasswords&&accountLoginMethod==='key');
    show('account-login-key-option',accountPasswords);
    for(const mode of ['create','login']){const b=$('account-'+mode+'-tab');b.classList.toggle('active',accountMode===mode);b.setAttribute('aria-pressed',String(accountMode===mode));}
    for(const id of ['account-create-submit','account-login-submit','account-password-login-submit','account-create-tab','account-login-tab','account-logout','account-username','account-login-username','account-migrate-username','account-security-submit','account-security-toggle',...accountSecretIds])$(id).disabled=accountBusy;
    for(const id of ['account-create-submit','account-login-submit','account-password-login-submit','account-create-password','account-create-confirm','account-login-password','account-key-input','account-migrate-password','account-migrate-confirm'])$(id).disabled=accountBusy||!accountPasswords;
    for(const id of ['account-create-password','account-create-confirm'])$(id).required=true;
    $('account-shortcut').classList.toggle('signed-in',!!accountData);
    show('header-identity',!!accountData);show('account-shortcut',!accountData);
    if(accountData){renderIdentity($('header-identity'),accountData,'Account');$('header-identity').title='Your account · #'+accountData.playerId;}
    ownerFab();if(page==='online')onlineFunRender();
    if(!isOwner()&&page==='owner')switchPage('home');
    $('account-shortcut').title=accountData?'Account · '+accountData.username:'Your chess account';
    show('account-security',accountLoaded&&!!accountData);
    show('account-security-form',accountPasswords&&!!accountData&&accountSecurityOpen);
    $('account-security-toggle').disabled=accountBusy||!accountPasswords;
    const hasPassword=!!accountData?.hasPassword;
    show('account-security-current-fields',hasPassword);show('account-security-legacy-fields',!!accountData&&!hasPassword);
    $('account-security-current').disabled=accountBusy||!hasPassword;$('account-security-current').required=hasPassword;
    $('account-security-recovery').disabled=accountBusy||hasPassword;$('account-security-recovery').required=!!accountData&&!hasPassword;
    if(!accountData)return;recordRatingSnapshot(accountData);renderAccountResults();
    text('account-security-status',accountData.hasPassword?'Username and password sign-in. No recovery keys or password resets.':accountPasswords?'Upgrade your old key-only account without changing your player ID or ratings.':'Password sign-in is temporarily unavailable.');
    text('account-security-toggle',accountData.hasPassword?'Change password':'Set password');
    renderIdentity($('account-display-name'),accountData,'Account');text('account-player-id',accountData.playerId?'#'+accountData.playerId:'—');text('account-since','Member since '+new Date(accountData.createdAt).toLocaleDateString(undefined,{month:'long',year:'numeric'}));
    text('account-total-games',accountData.ratings.reduce((n,r)=>n+r.games,0));
    const grid=$('account-rating-grid');grid.replaceChildren();
    for(const [kind,label,icon] of accountCategories){
      const r=accountData.ratings.find(x=>x.category===kind);if(!r)continue;
      const card=document.createElement('div');card.className='account-rating-tile';
      const top=document.createElement('div');top.className='account-rating-label';top.textContent=icon+'  '+label;
      const score=document.createElement('strong');score.textContent=r.rating;
      const details=document.createElement('small');details.textContent=r.games?r.games+' games · '+r.wins+'W '+r.draws+'D '+r.losses+'L':'Provisional · 0 rated games';
      card.append(top,score,details);grid.append(card);
    }
  }
  const ratingHistoryKey='chessalytic.rating-snapshots.v1';
  function recordRatingSnapshot(account){
    const allHistory=safeRead(ratingHistoryKey,{}),key=String(account.playerId),list=Array.isArray(allHistory[key])?allHistory[key]:[],ratings=Object.fromEntries(account.ratings.map(r=>[r.category,r.rating]));
    if(list.length&&JSON.stringify(list.at(-1).ratings)===JSON.stringify(ratings))return;
    allHistory[key]=[...list,{date:Date.now(),ratings}].slice(-80);const keys=Object.keys(allHistory);if(keys.length>8)delete allHistory[keys.find(k=>k!==key)];safeWrite(ratingHistoryKey,allHistory);
  }
  function renderAccountResults(){
    if(!accountData)return;const sums=accountData.ratings.reduce((s,r)=>[s[0]+r.wins,s[1]+r.draws,s[2]+r.losses],[0,0,0]),total=sums.reduce((a,b)=>a+b,0);
    $('account-wdl-bar').innerHTML=sums.map((n,i)=>'<i class="wdl-'+i+'" style="flex:'+n+'"></i>').join('');$('account-wdl-bar').hidden=!total;
    $('account-wdl-labels').innerHTML=['Wins','Draws','Losses'].map((x,i)=>'<span><b>'+sums[i]+'</b> '+x+'</span>').join('')+(total?'<span><b>'+Math.round(sums[0]/total*100)+'%</b> win rate</span>':'');
    const earned=[...(total?[['♟','First rated game']]:[]),...(sums[0]?[['♜','First rated win']]:[]),...(total>=10?[['♞','10 rated games']]:[]),...(sums[0]>=25?[['♛','25 rated wins']]:[]),...(accountData.ratings.some(r=>r.rating>=1500)?[['♚','1500 Elo']]:[])];show('account-achievements',!!earned.length);$('account-achievements-list').innerHTML=earned.map(([icon,label])=>'<span><i>'+icon+'</i>'+label+'</span>').join('');const cat=$('rating-history-category').value,allHistory=safeRead(ratingHistoryKey,{}),list=(allHistory[accountData.playerId]||[]).filter(x=>Number.isFinite(x.ratings?.[cat])).slice(-30),el=$('rating-history-chart');
    if(list.length<2){el.innerHTML='<p class="empty-text">Rating changes will appear after your next ranked games.</p>';return;}
    const vals=list.map(x=>x.ratings[cat]),min=Math.min(...vals)-12,max=Math.max(...vals)+12,points=vals.map((v,i)=>[14+i*292/(vals.length-1),76-(v-min)*62/(max-min)]),latest=vals.at(-1),delta=latest-vals[0];
    el.innerHTML='<div class="rating-history-current"><strong>'+latest+'</strong><span class="'+(delta>=0?'rating-up':'rating-down')+'">'+ratingSummary(delta)+'</span></div><svg class="rating-chart" viewBox="0 0 320 90" role="img" aria-label="Rating history, from '+vals[0]+' to '+latest+'"><path d="M14 76H306" stroke="var(--line)" fill="none"/><polyline points="'+points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="'+points.at(-1)[0]+'" cy="'+points.at(-1)[1]+'" r="4" fill="var(--accent)"/></svg>';
  }
  listen('rating-history-category','change',renderAccountResults);
  async function accountRequest(action,extra={}){
    if(accountBusy)return;
    accountBusy=true;siteRequest++;accountNotice('');accountRender();
    let res;
    try{const payload=typeof extra==='function'?await extra():extra;res=await onlineAPI({action,...payload});}
    catch(e){res={ok:false,error:e?.message||'Unable to prepare secure sign-in.'};}
    accountBusy=false;accountLoaded=true;
    if(res.ok){
      accountData=res.account||null;suspensionRender(accountData?.suspension);if(typeof res.passwordEnabled==='boolean')accountPasswords=res.passwordEnabled;if(res.site)siteRender(res.site);
      if(!accountData){accountSecurityOpen=false;funAuthUntil=0;funAuthChecked='';}
      if(['account_password_set','account_migrate'].includes(action)){accountSecurityOpen=false;funAuthUntil=0;funAuthChecked='';}accountNotice('');
    }else{if(action==='account_me'){accountData=null;if(res.status===401)suspensionRender(null);ownerFab();}accountNotice(res.error||'Could not connect to your account. Try again.','error');}
    clearAccountSecrets();accountRender();
    if(page==='owner')ownerEnter();
    if(res.ok&&action==='account_create')notify('Account created');
    if(res.ok&&action==='account_password_login')notify('Signed in');
    if(res.ok&&action==='account_password_set')notify('Password saved. Other sessions signed out.');
    if(res.ok&&action==='account_migrate')notify('Account upgraded. Sign in with your password from now on.');
    if(res.ok&&action==='account_logout')notify('Signed out');
  }
  function accountRefresh(){if(!accountBusy)accountRequest('account_me');}
  listen('account-create-tab','click',()=>accountModeSet('create'));
  listen('account-login-tab','click',()=>accountModeSet('login'));
  listen('account-create-form','submit',e=>{e.preventDefault();const username=$('account-username').value.trim(),password=$('account-create-password').value,confirmPassword=$('account-create-confirm').value;accountRequest('account_create',async()=>{if(!accountPasswords)throw Error('Registration is temporarily unavailable.');passwordCheck(password,confirmPassword);return {username,...await passwordProof(password)};});});
  listen('account-password-login-form','submit',e=>{e.preventDefault();const username=$('account-login-username').value.trim(),password=$('account-login-password').value;accountRequest('account_password_login',async()=>{const params=await onlineAPI({action:'account_password_params',username});if(!params.ok||params.iterations!==600000)throw Error(params.error||'Unable to prepare secure sign-in.');return {username,...await passwordProof(password,params.salt)};});});
  listen('account-login-key-option','click',()=>{accountLoginMethod='key';clearAccountSecrets();accountNotice('');accountRender();});
  listen('account-login-password-option','click',()=>{accountLoginMethod='password';clearAccountSecrets();accountNotice('');accountRender();});
  listen('account-login-form','submit',e=>{
    e.preventDefault();const username=$('account-migrate-username').value.trim(),key=$('account-key-input').value.trim(),password=$('account-migrate-password').value,confirmPassword=$('account-migrate-confirm').value;
    accountRequest('account_migrate',async()=>{passwordCheck(password,confirmPassword);return {username,key,...await passwordProof(password)};});
  });
  function toggleSecret(inputId,buttonId){const input=$(inputId),reveal=input.type==='password';input.type=reveal?'text':'password';text(buttonId,reveal?'Hide':'Show');$(buttonId).setAttribute('aria-label',reveal?'Hide secret':'Show secret');}
  listen('account-toggle-key','click',()=>toggleSecret('account-key-input','account-toggle-key'));
  listen('account-toggle-password','click',()=>toggleSecret('account-login-password','account-toggle-password'));
  listen('account-security-toggle','click',()=>{accountSecurityOpen=!accountSecurityOpen;clearAccountSecrets();accountRender();});
  listen('account-security-cancel','click',()=>{accountSecurityOpen=false;clearAccountSecrets();accountRender();});
  listen('account-security-form','submit',e=>{
    e.preventDefault();const account=accountData;if(!account)return;
    const current=$('account-security-current').value,key=$('account-security-recovery').value.trim(),password=$('account-security-password').value,confirmPassword=$('account-security-confirm').value;
    if(!account.hasPassword){accountRequest('account_migrate',async()=>{passwordCheck(password,confirmPassword);return {username:account.username,key,...await passwordProof(password)};});return;}
    accountRequest('account_password_set',async()=>{
      passwordCheck(password,confirmPassword);
      const params=await onlineAPI({action:'account_password_params',username:account.username});
      if(!params.ok||params.iterations!==600000)throw Error(params.error||'Unable to verify current password.');
      const old=await passwordProof(current,params.salt);
      return {currentProof:old.proof,currentSalt:old.salt,...await passwordProof(password)};
    });
  });
  listen('account-logout','click',()=>accountRequest('account_logout'));
  let rankAccount=null,rankQueue=null,rankBusy=false,rankLoaded=false,rankTimer=null,rankCancelOnLeave=false,rankRestrictionText='';
  const rankCategory=control=>({'1+0':'bullet','3+2':'blitz','5+0':'blitz','5+3':'blitz','10+0':'rapid','15+10':'rapid','30+0':'classical'})[control];
  function rankInfo(msg=''){text('ranked-info',msg);show('ranked-info',!!msg);}
  function rankRender(){
    show('ranked-loading',!rankLoaded);show('ranked-signin',rankLoaded&&!rankAccount&&!rankQueue);
    show('ranked-ready',rankLoaded&&!!rankAccount&&!rankQueue);show('ranked-searching',!!rankQueue);
    $('ranked-find').disabled=rankBusy||!!suspensionState||siteState?.rankedOpen===false;$('ranked-cancel').disabled=rankBusy;$('ranked-control').disabled=rankBusy;
    if(rankAccount)renderIdentity($('ranked-account-name'),rankAccount,'Player');
    const r=rankAccount?.ratings?.find(x=>x.category===rankCategory($('ranked-control').value));text('ranked-rating',r?r.rating:'—');
    if(rankQueue){const waited=Math.max(0,Math.floor((Date.now()-rankQueue.startedAt)/1000));text('ranked-elapsed',rankQueue.control+' · '+waited+'s elapsed');}
  }
  function rankClear(){clearTimeout(rankTimer);rankTimer=null;}
  function rankSchedule(){rankClear();if(page==='online'&&!document.hidden&&rankQueue&&!onlineCred)rankTimer=setTimeout(()=>rankRequest('rank_poll'),2400);}
  function rankAdopt(room){
    if(!room?.ranked||onlineCred&&!onlineCred.ranked)return;
    rankQueue=null;rankClear();onlineEpoch++;onlineCred={ranked:true,code:room.code,ready:true};onlineState=null;onlineGame=null;onlineBusy=false;onlinePollBusy=false;onlineExpired=false;onlineStore();onlineApply(room);onlineConnection('Connected','connected');onlineMessage('');onlineSchedule();selectTools('Game');
  }
  async function rankRequest(action,extra={}){
    if(rankBusy||onlineCred)return;
    rankBusy=true;rankRender();rankInfo('');const res=await onlineAPI({action,...extra});rankBusy=false;rankLoaded=true;
    if(onlineCred)return;
    if(res.ok){if(res.account)rankAccount=res.account;rankQueue=res.queue||null;if(res.restriction){rankRestrictionText=res.restriction;rankInfo(res.restriction);}else rankRestrictionText='';if(res.room)rankAdopt(res.room);else if(action==='rank_poll'&&!rankQueue)rankInfo('The search expired. Start a new search.');}
    else if(res.status===401){rankAccount=null;rankQueue=null;}
    else{rankInfo(res.error||'Could not connect to matchmaking.');if(res.restriction)rankRestrictionText=res.restriction;if(action!=='rank_poll'||res.restriction||res.status===403)rankQueue=null;}
    if(rankCancelOnLeave){rankCancelOnLeave=false;if(rankQueue&&!onlineCred&&action!=='rank_cancel'){rankRequest('rank_cancel');return;}}
    if(res.restriction)siteRefresh();rankRender();rankSchedule();
  }
  listen('ranked-control','change',rankRender);
  listen('ranked-find','click',()=>rankRequest('rank_join',{control:$('ranked-control').value}));
  listen('ranked-cancel','click',()=>rankRequest('rank_cancel'));
  function rankEnter(){if(!onlineCred)rankRequest('rank_resume');}
  function onlineClearTimer(){clearTimeout(onlineTimer);onlineTimer=null;}
  function onlineSchedule(delay){
    onlineClearTimer();if(page!=='online'||document.hidden||!onlineCred||onlineExpired||onlineState&&['ended','cancelled'].includes(onlineState.status))return;
    onlineTimer=setTimeout(onlinePoll,delay??(onlineState?.status==='active'?(onlineCred.ranked?1000:1600):2500));
  }
  function onlineRemain(c){const s=onlineState;if(!s)return null;const base=c==='w'?s.whiteMs:s.blackMs;if(base==null)return null;const since=s.status==='active'&&s.turn===c&&s.turnSince!=null?Math.max(0,s.serverNow-s.turnSince)+Math.max(0,performance.now()-onlineReceivedAt):0;return Math.max(0,base-since);}
  function onlineClocks(){
    if(page!=='online')return;const s=onlineState,visible=!!s&&['active','ended'].includes(s.status),timed=visible&&s.whiteMs!=null;show('clock-top',visible);show('clock-bottom',visible);if(!visible)return;
    for(const [id,c]of [['clock-top',flipped?'w':'b'],['clock-bottom',flipped?'b':'w']]){const value=onlineRemain(c);renderIdentity($(id+'-name'),s.players?.[c],sideName(c)+(c===s.side?' · You':s.ranked?' · Opponent':' · Friend'),(s.players?.[c]&&c===s.side?' · You':''));text(id+'-time',timed?clockText(value):'—');captureSummary(id,onlineGame,c);lowTimeAlert(s.code+'-'+c,value,s.status==='active'&&!s.paused&&s.side===c&&s.turn===c);$(id).classList.toggle('active',s.status==='active'&&!s.paused&&s.turn===c);$(id).classList.toggle('low',timed&&value<20000);}
  }
  function onlinePlayableGame(){return page==='online'&&onlineConnected&&!onlineBusy&&!onlineExpired&&onlineState?.status==='active'&&onlineState.funState!=='pending'&&onlineState.turn===onlineState.side&&(onlineRemain(onlineState.side)==null||onlineRemain(onlineState.side)>0)?onlineGame:null;}
  function onlineResultPGN(original=false){
    if(!onlineGame)return '';const s=onlineState;original=original||s.funState==='declined';const g=new Chess(original?START_FEN:s.startFen||undefined);
    for(const u of original?s.ratedMoves:s.moves)moveUci(g,u);
    g.setHeader('Event',original?'Chessalytic rated game':s.sandbox?'Chessalytic Fun continuation (unrated)':'Chessalytic online game');g.setHeader('White',s.players?.w?.username||'White');g.setHeader('Black',s.players?.b?.username||'Black');g.setHeader('Result',(original?s.ratedOutcome:s.outcome)||'*');return g.pgn();
  }
  function recordOnlineResult(){
    const s=onlineState;if(!s||!onlineGame)return;
    const list=playHistory();let changed=false;
    function save(id,label,result,outcome,pgn){if(list.some(x=>x.id===id)||recordedOnline.has(id))return;recordedOnline.add(id);changed=true;list.unshift({id,date:Date.now(),label,result,outcome,pgn});progress.games++;activity('Online game · '+result);}
    if(s.funState&&s.ratedOutcome&&s.ratingDelta!=null)save('online-'+s.code,'Ranked · '+s.control,'Owner conceded ranked game',s.ratedOutcome,onlineResultPGN(true));
    if(s.status==='ended'&&(!s.funState||s.funState==='accepted'))save('online-'+s.code+(s.funState?'-fun':''),(s.funState?'Fun · ':s.ranked?'Ranked · ':s.sandbox?'Sandbox · ':'Online · ')+s.control,s.result,s.outcome,onlineResultPGN());
    if(changed)safeWrite(historyKey,list.slice(0,50));
  }
  function onlineApply(room){
    if(!room||!onlineCodeRE.test(room.code)||!['w','b'].includes(room.side)||!Array.isArray(room.moves)||!Number.isInteger(room.version))return false;
    if(onlineState?.code===room.code&&(onlineState.version>room.version||onlineState.version===room.version&&onlineState.serverNow>room.serverNow))return true;
    const prior=onlineState,newRoom=!prior||prior.code!==room.code,moved=newRoom||prior.startFen!==room.startFen||prior.positionRev!==room.positionRev||prior.moves.join(' ')!==room.moves.join(' ');
    if(moved){try{const game=new Chess(room.startFen||undefined);for(const u of room.moves)moveUci(game,u);onlineGame=game;}catch(e){onlineMessage('The game could not be synchronized. Reconnect.','error');onlineConnected=false;return false;}selectedSquare=null;}
    onlineState=room;onlineReceivedAt=performance.now();onlineConnected=true;onlineExpired=false;onlinePollDelay=1600;
    if(onlineCred&&(!onlineCred.ready||onlineCred.code!==room.code)){onlineCred.code=room.code;onlineCred.ready=true;onlineStore();}
    if(newRoom&&page==='online')setFlipped(room.side==='b');
    if(moved&&!newRoom&&page==='online'&&room.moves.length>prior.moves.length){const last=onlineGame.history({verbose:true}).at(-1);moveSound(onlineGame,last);}
    recordOnlineResult();
    if(page==='online'&&prior?.code===room.code&&prior.status==='active'&&room.status==='ended'){clearPremove();resultPopup('online',room.result,room.outcome,room.side,room.funState?null:room.ratingDelta,room.newRating);}
    if(page==='online'&&room.status==='active'&&prior?.status!=='active'&&!room.funState)sound('start');
    if(page==='online'){onlineRender(moved||newRoom);if(room.status==='active'&&prior?.status!=='active')selectTools('Game');if(queuedPremove)queueMicrotask(tryPremove);}
    return true;
  }
  function syncMatchDialog(id,open){const d=$(id);if(!open){if(d.open)d.close();return;}if(!d.open){for(const id of ['promotion-dialog','move-confirm']){const other=$(id);if(other.open){other.returnValue='cancel';other.close();}}closeResult();d.showModal();sound('offer');}}
  function onlineRender(forceBoard=false){
    const cred=onlineCred,s=onlineState,hasRoom=!!cred,active=s?.status==='active',done=s?.status==='ended',waiting=s?.status==='waiting',cancelled=s?.status==='cancelled',pending=active&&s.funState==='pending';
    show('online-setup',!hasRoom);show('online-room',hasRoom);rankRender();show('online-game',!!(active||done));
    if(hasRoom){
      show('online-player-summary',!!s);
      if(s){renderIdentity($('online-white-name'),s.players?.w,s.side==='w'?'You':'Opponent',s.players?.w&&s.side==='w'?' · You':'');renderIdentity($('online-black-name'),s.players?.b,s.side==='b'?'You':waiting?'Waiting':'Opponent',s.players?.b&&s.side==='b'?' · You':'');}
      const ranked=!!(s?.ranked||cred.ranked);
      show('ranked-match-summary',ranked);text('ranked-game-tag',s?.funState==='accepted'?'Unrated continuation':s?.funState?'Rated result recorded':'Ranked game');
      if(ranked){if(s)renderIdentity($('ranked-opponent-rating'),s.players?.[s.side==='w'?'b':'w'],'Opponent',' · '+s.opponentRating+' rated Elo');else text('ranked-opponent-rating','Reconnecting match');text('ranked-match-rating',s?.ratingDelta!=null?'Your rated Elo: '+s.newRating+' ('+(s.ratingDelta>=0?'+':'')+s.ratingDelta+')':s?'Your rated Elo: '+s.myRating:'');}
      text('online-room-color',s?'You · '+sideName(s.side):'Player session saved');text('online-room-time',s?(s.control==='0+0'?'Untimed':s.control):'Awaiting server');
      text('online-room-status',onlineExpired?'This game is unavailable. Close it to find another.':waiting?'This is a legacy waiting game. Cancel it to search for an opponent.':active?(pending?'Rated game finished · awaiting Fun consent':s.paused?'Clocks paused':'Connected · game clock continues while away'):done?s.result:cancelled?'Game cancelled':'Reconnecting to your game…');
      $('online-reconnect').disabled=onlineBusy;show('online-cancel',!!(waiting&&s.isHost));$('online-cancel').disabled=onlineBusy||!onlineConnected;
      show('online-forget',!!(cancelled||onlineExpired||!s||!onlineConnected||waiting&&!s?.ranked));$('online-forget').disabled=onlineBusy;
    }
    const sandbox=!!s?.sandbox&&s.funState!=='declined';
    show('sandbox-game-notice',sandbox&&!pending);if(sandbox)text('sandbox-game-action',(s.paused?'Clocks paused · ':'')+(s.lastAction||'Unrated game'));
    const invite=!!(pending&&!s.funOwner&&page==='online'&&!document.hidden&&!onlineExpired);
    const draw=!!(active&&!pending&&s.drawOffer&&s.drawOffer!==s.side&&page==='online'&&!document.hidden&&!onlineExpired);
    show('fun-owner-waiting',!!(pending&&s.funOwner));$('fun-owner-cancel').disabled=onlineBusy||!onlineConnected;
    if(invite){
      text('fun-invite-text','Your opponent conceded the rated game. Your win and rating change are recorded. Continue the same board in unrated Fun mode with owner-controlled positions and clocks, or end the game. You can leave at any time.');
      show('fun-invite-rating',s.ratingDelta!=null);if(s.ratingDelta!=null)text('fun-invite-rating',(s.ratingDelta>=0?'+':'')+s.ratingDelta+' Elo · '+s.newRating+' rated Elo');
      $('fun-accept').disabled=onlineBusy||!onlineConnected;$('fun-decline').disabled=onlineBusy||!onlineConnected;
      show('fun-invite-reconnect',!onlineConnected);$('fun-invite-reconnect').disabled=onlineBusy;
      const err=!onlineConnected?'Connection interrupted. Reconnect to answer.':'';text('fun-invite-error',err);show('fun-invite-error',!!err);
    }
    show('draw-reconnect',!onlineConnected);$('draw-reconnect').disabled=onlineBusy;
    syncMatchDialog('fun-invitation',invite);syncMatchDialog('online-draw-panel',draw);
    show('ranked-rating-result',!!(s?.ranked&&s.ratingDelta!=null));if(s?.ranked&&s.ratingDelta!=null){text('ranked-result-label',s.funState?'Official rated result · '+(s.funOwner?'Loss':'Win'):'Rating change');text('ranked-rating-result-value',s.newRating+' Elo · '+(s.ratingDelta>=0?'+':'')+s.ratingDelta);}
    if(active||done){
      text('online-your-side','You · '+sideName(s.side));
      const mine=active&&!pending&&s.turn===s.side,status=done?s.result:pending?'Rated result recorded · awaiting decision':!onlineConnected?'Connection interrupted — reconnecting':onlineBusy?'Synchronizing…':mine?'Your turn'+(onlineGame?.isCheck()?' · Check':''):'Waiting for '+sideName(s.turn);
      if($('online-turn').textContent!==status)text('online-turn',status);$('online-turn').dataset.state=done?'done':mine&&onlineConnected?'mine':'other';
      const startParts=(s.startFen||START_FEN).split(' '),startPly=(Number(startParts[5])-1)*2+(startParts[1]==='b'?1:0);const movesText=onlineGame?.history().map((m,i)=>{const ply=startPly+i;return (ply%2===0?Math.floor(ply/2)+1+'. ':i===0?Math.floor(ply/2)+1+'... ':'')+m;}).join(' ')||'No moves yet';if($('online-moves').textContent!==movesText)text('online-moves',movesText);

      $('online-offer-draw').disabled=!active||pending||onlineBusy||!onlineConnected||!!s.drawOffer;$('online-offer-draw').textContent=s.drawOffer===s.side?'Draw offered':'Offer draw';
      for(const id of ['online-resign','online-accept-draw','online-decline-draw'])$(id).disabled=!active||pending||onlineBusy||!onlineConnected;
      $('online-resign').textContent=s.funState==='accepted'?'Leave Fun game':'Resign';$('online-export').disabled=!done;$('online-review').disabled=!done;show('online-finish',!!done);
    }
    onlineFunRender();
    if(page==='online'){
      const fen=onlineGame?.fen()||START_FEN;
      if(forceBoard||lastRenderPage!=='online'||lastRender?.[0]!==fen){const h=onlineGame?.history({verbose:true})||[];renderBoard(fen,h.at(-1)||null,null,null,h.slice(-2));}
      if(active||done){const v=$('online-turn').textContent;if($('sub').textContent!==v)text('sub',v);}else text('sub',waiting?'Legacy waiting game':cancelled?'Game cancelled':hasRoom?'Connecting to game':'Find a rated opponent');
      text('board-hint',active?(pending?'The official rated game has ended. Decide whether to continue.':sandbox?'Fun game · '+(s.paused?'Clocks paused':'Unrated'):'Tap a piece on your turn. Online clocks do not pause.'):'Choose a time control to start matchmaking.');
      onlineClocks();decorateBoard();
    }
  }
  function onlineHandleResult(res,action){
    if(res.room){onlineConnected=true;if(!onlineApply(res.room)){onlineConnected=false;onlineConnection('Sync error','offline');return false;}}
    if(res.ok){onlineConnected=true;onlineConnection('Connected','connected');onlineMessage('');return true;}
    if(!res.ok&&(action.startsWith('sandbox_')||action==='fun_offer'))funNotice(res.error||'Fun action failed.','error');
    if(res.locked){funAuthUntil=0;funNotice(res.error,'error');onlineFunRender();return false;}
    if(res.status===401||res.status===403||res.status===410){onlineExpired=true;onlineConnection('Unavailable','offline');onlineMessage(res.error,'error');}
    else if(!res.status||res.status>=500){onlineConnected=false;onlineConnection('Disconnected','offline');onlineMessage(res.error,'error');onlinePollDelay=Math.min(12000,onlinePollDelay*2);}
    else{onlineConnection(onlineConnected?'Connected':'Not joined',onlineConnected?'connected':'connecting');onlineMessage(res.error||'Unable to complete the request.','error');}
    if(page==='online')onlineRender();
    return false;
  }
  async function onlineHealth(){
    const epoch=onlineEpoch;onlineConnection('Connecting','connecting');const res=await onlineAPI({action:'health'});if(epoch!==onlineEpoch||onlineCred||page!=='online')return;
    if(res.ok){onlineConnected=true;onlineConnection('Ready','connected');onlineMessage('');}else{onlineConnected=false;onlineConnection('Unavailable','offline');onlineMessage(res.error,'error');}
    onlineRender();
  }
  async function onlineDo(action,extra={}){
    if(onlineBusy||!onlineCred)return false;
    const epoch=onlineEpoch,cred=onlineCred;onlineBusy=true;onlineClearTimer();onlineRender();
    const res=await onlineAPI({action,ranked:!!cred.ranked,token:cred.token,code:cred.code,version:onlineState?.version,...extra});
    if(epoch!==onlineEpoch)return false;
    onlineBusy=false;
    
    const ok=onlineHandleResult(res,action);if(page==='online')onlineRender();
    if(!ok&&!cred.ready&&res.status>=400&&res.status<500&&!res.room){
      // An explicit rejected create/join never occupied a seat. Allow trying another code.
      onlineCred=null;onlineState=null;onlineGame=null;onlineExpired=false;onlineStore();if(page==='online')onlineRender(true);
    }
    onlineSchedule(onlineConnected?undefined:onlinePollDelay);return ok;
  }
  async function onlinePoll(){
    if(page!=='online'||document.hidden||onlineExpired||!onlineCred)return;
    if(onlineBusy||onlinePollBusy){onlineSchedule(500);return;}
    if(!onlineCred.ready){await onlineReconnect();return;}
    const epoch=onlineEpoch,cred=onlineCred;onlinePollBusy=true;
    const res=await onlineAPI({action:'state',ranked:!!cred.ranked,token:cred.token,code:cred.code});
    if(epoch!==onlineEpoch)return;onlinePollBusy=false;
    // A slower poll must not replace a newer action response.
    if(res.ok&&res.room&&onlineState&&res.room.version<onlineState.version){onlineSchedule();return;}
    if(!onlineBusy){onlineHandleResult(res,'state');if(page==='online')onlineRender();}
    onlineSchedule(onlineConnected?undefined:onlinePollDelay);
  }
  function onlineReconnect(){
    if(!onlineCred){onlineHealth();rankEnter();return;}
    onlineExpired=false;onlineConnection('Connecting','connecting');const c=onlineCred;
    if(c.ready)return onlineDo('state');
    if(c.action==='create')return onlineDo('create',{control:c.control,side:c.side,sandbox:!!c.sandbox});
    return onlineDo('join',{sandboxConsent:!!c.sandboxConsent});
  }
  function onlineEnter(){
    if(onlineState)setFlipped(onlineState.side==='b');else setFlipped(false);
    onlineRender(true);if(onlineCred){if(onlineExpired&&!onlineCred.ranked)onlineConnection('Unavailable','offline');else onlineReconnect();}else{onlineHealth();rankEnter();}
  }
  function onlineLeave(){clearPremove();syncMatchDialog('fun-invitation',false);syncMatchDialog('online-draw-panel',false);$('fun-password').value='';funNotice('');onlineClearTimer();rankClear();if(!onlineCred&&(rankQueue||rankBusy)){if(rankBusy)rankCancelOnLeave=true;else rankRequest('rank_cancel');}}
  const funPresets={start:START_FEN,rook:'8/5pk1/6p1/8/3R4/6P1/5PK1/8 w - - 0 1',queen:'8/5pk1/6p1/8/3Q4/6P1/5PK1/8 b - - 0 1',opening:'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',knights:'4k3/ppp2ppp/2n2n2/8/8/2N2N2/PPP2PPP/4K3 w - - 0 1',pawns:'8/pp4kp/8/8/8/8/PP4KP/8 w - - 0 1'};
  let funAuthUntil=0,funAuthChecked='',funAuthBusy=false;
  function funNotice(msg='',kind='info'){text('fun-game-notice',msg);$('fun-game-notice').dataset.kind=kind;show('fun-game-notice',!!msg);}
  function ownerFunRender(){if(!isOwner())return;const input=$('owner-display-elo'),value=accountData?.ownerDisplayElo??'';if(input.dataset.saved!==String(value)){input.value=value;input.dataset.saved=String(value);}for(const id of ['owner-display-save','owner-display-reset'])$(id).disabled=ownerBusy;}
  async function saveOwnerElo(rating){
    if(!isOwner()||!ownerUnlocked||ownerBusy)return;
    const epoch=ownerEpoch;ownerBusy=true;ownerView();const res=await onlineAPI({action:'account_owner_display_elo',rating});
    if(epoch!==ownerEpoch||page!=='owner')return;ownerBusy=false;
    if(res.ok){accountData=res.account;rankAccount=res.account;accountRender();ownerNotice(rating===null?'Owner Elo reset.':'Owner Elo saved to the server.');ownerFunRender();}
    else ownerHandleError(res);ownerView();
  }
  listen('owner-display-save','click',()=>{const n=$('owner-display-elo').valueAsNumber;if(Number.isInteger(n)&&n>=100&&n<=9999)saveOwnerElo(n);else ownerNotice('Enter an Elo from 100 to 9999.','error');});
  listen('owner-display-reset','click',()=>saveOwnerElo(null));
  function onlineFunRender(){
    const s=onlineState,eligible=!!(isOwner()&&s?.ranked&&s.status==='active'&&onlineCred?.ranked&&(!s.funState||s.funOwner));
    show('online-fun-card',eligible);if(!eligible)return;
    const ready=funAuthUntil>Date.now(),busy=onlineBusy||funAuthBusy,editable=ready&&s.funState==='accepted';
    text('fun-mode-tag',s.funState==='pending'?'Awaiting consent':s.funState==='accepted'?'Unrated':'Rated');
    show('fun-unlock-form',!ready&&!s.funState||!ready&&s.funState==='accepted');
    show('fun-concede-box',ready&&!s.funState);show('fun-awaiting',s.funState==='pending');show('fun-modifiers',editable);
    $('fun-unlock-button').disabled=busy;$('fun-concede').disabled=busy||!onlineConnected;$('fun-cancel-offer').disabled=busy||!onlineConnected;
    if(editable){text('fun-white-time',clockText(onlineRemain('w')));text('fun-black-time',clockText(onlineRemain('b')));text('fun-pause',s.paused?'Resume clocks':'Pause clocks');for(const el of all('#fun-modifiers button'))el.disabled=busy||!onlineConnected;$('fun-undo').disabled=busy||!s.moves.length;}
    if(funAuthChecked!==s.code&&!funAuthBusy){funAuthChecked=s.code;funAuthBusy=true;onlineAPI({action:'account_owner_fun_status'}).then(r=>{funAuthBusy=false;if(r.ok)funAuthUntil=r.unlockUntil;onlineFunRender();});}
  }
  listen('fun-unlock-form','submit',async e=>{
    e.preventDefault();if(!isOwner()||funAuthBusy)return;
    funAuthBusy=true;const pw=$('fun-password').value;funNotice('');onlineFunRender();
    let res;try{const params=await onlineAPI({action:'account_password_params',username:accountData.username});if(!params.ok||params.iterations!==600000)throw Error(params.error||'Password check unavailable');res=await onlineAPI({action:'account_owner_unlock',...await passwordProof(pw,params.salt)});if(res.ok)res=await onlineAPI({action:'account_owner_fun_status'});}catch(e){res={ok:false,error:e.message};}
    $('fun-password').value='';funAuthBusy=false;if(res.ok){funAuthUntil=res.unlockUntil;funNotice('Fun controls unlocked.');}else funNotice(res.error||'Could not unlock.','error');onlineFunRender();
  });
  async function funAction(action,payload={}){
    if(!isOwner()||onlineBusy||!onlineCred?.ranked||onlineState?.status!=='active')return;
    funNotice('');const ok=await onlineDo(action,payload);
    if(ok)funNotice(onlineState?.lastAction||'Updated');onlineFunRender();
  }
  listen('fun-concede','click',()=>{if(confirm('Concede this rated game? Your opponent gets the rated win, and can accept or decline an unrated continuation.'))funAction('fun_offer');});
  for(const id of ['fun-invitation','online-draw-panel'])listen(id,'cancel',e=>e.preventDefault());
  listen('fun-invite-reconnect','click',onlineReconnect);listen('draw-reconnect','click',onlineReconnect);listen('fun-owner-cancel','click',()=>onlineDo('fun_decline'));
  listen('fun-accept','click',()=>onlineDo('fun_accept'));listen('fun-decline','click',()=>onlineDo('fun_decline'));listen('fun-cancel-offer','click',()=>onlineDo('fun_decline'));
  listen('fun-preset','change',()=>show('fun-fen',$('fun-preset').value==='custom'));
  listen('fun-position-apply','click',()=>{const key=$('fun-preset').value,choices=['rook','queen','opening','knights','pawns'];const fen=key==='custom'?$('fun-fen').value.trim():key==='random'?funPresets[choices[Math.floor(Math.random()*choices.length)]]:funPresets[key];if(fen&&confirm('Replace the board and clear the moves for both players?'))funAction('sandbox_position',{fen});});
  for(const b of all('[data-fun-side]'))b.addEventListener('click',()=>funAction('sandbox_time',{side:b.dataset.funSide,delta:Number(b.dataset.funDelta)}));
  listen('fun-pause','click',()=>funAction('sandbox_pause'));
  listen('fun-reset','click',()=>funAction('sandbox_reset_clocks'));
  listen('fun-swap','click',()=>funAction('sandbox_swap_clocks'));
  listen('fun-undo','click',()=>funAction('sandbox_undo'));
  setInterval(()=>{if(page==='online'&&!$('online-fun-card').hidden)onlineFunRender();},1000);
  function onlineInvite(){switchPage('online');onlineMessage('Private room invitations have been retired. Find an opponent through matchmaking.');}
  function onlineForget(){
    funNotice('');$('fun-password').value='';funAuthChecked='';    if(onlineState?.status==='active'&&onlineCred?.ranked){notify('Resign or finish your ranked game first.');return;}
    if(onlineState?.status==='active'&&!confirm('Close this game on this device? The game and clock continue, and you may not be able to reconnect.'))return;
    if(onlineCred&&!onlineCred.ready&&!confirm('Close this saved connection attempt?'))return;
    clearPremove();onlineClearTimer();onlineEpoch++;onlineCred=null;onlineState=null;onlineGame=null;onlineExpired=false;onlineBusy=false;onlinePollBusy=false;onlineConnected=false;onlineStore();selectedSquare=null;onlineMessage('');onlineRender(true);selectTools('Game');onlineHealth();rankEnter();
  }
  async function onlineMove(from,to,promotion){if(!onlinePlayableGame())return;selectedSquare=null;await onlineDo('move',{from,to,promotion:promotion||null});}
  listen('online-reconnect','click',onlineReconnect);listen('online-cancel','click',()=>onlineDo('cancel'));
  listen('online-forget','click',onlineForget);listen('online-finish','click',onlineForget);
  listen('online-resign','click',()=>{if(onlineState?.status==='active'&&confirm('Resign this online game?'))onlineDo('resign');});
  listen('online-offer-draw','click',()=>onlineDo('offer_draw'));
  listen('online-accept-draw','click',()=>onlineDo('accept_draw'));listen('online-decline-draw','click',()=>onlineDo('decline_draw'));
  listen('online-export','click',()=>{if(onlineState?.status==='ended')download('chessalytic-online-'+onlineState.code+'.pgn',onlineResultPGN());});
  listen('online-review','click',()=>{if(onlineState?.status==='ended'){const pgn=onlineResultPGN();switchPage('analysis');if(page==='analysis'){els.input.value=pgn;setImportOpen(true);selectTools('Import');showMsg('Online game loaded. Select Analyze game.',true);}}});
  setInterval(()=>{if(page==='online'){onlineClocks();tryPremove();if(onlinePlayableGame()===null&&!canPremove()&&selectedSquare){selectedSquare=null;decorateBoard();}}},200);
  document.addEventListener('visibilitychange',()=>{if(page!=='online')return;if(document.hidden)onlineLeave();else onlineReconnect();});
  listen('flip','click',()=>{if(page==='online')onlineClocks();});
  applyPrefs();els.depth.value=String(prefs.depth);updateStats();restorePlay();
  /* Replace initial render with the complete workspace. */
  buildPalette();
  renderBoard(START_FEN,null,null,null);setBar(50);text('eval-text','–');updateBoardControls();
  const initialHash=location.hash.slice(1);
  if(initialHash.startsWith('analysis?fen=')){pendingReview=null;try{const fen=decodeURIComponent(initialHash.slice(13));assertPosition(fen);switchPage('analysis');els.input.value=fen;draftFen=fen;renderBoard(fen,null,null,null);text('sub','Shared position');showMsg('Shared position loaded. Select Analyze game.',true);}catch(e){switchPage('analysis');showMsg('Shared position is invalid.');}}else if(initialHash.startsWith('online?room='))onlineInvite(initialHash.slice(12));else switchPage(initialHash||'home');
  if(page!=='account'&&page!=='owner')accountRefresh();
  setInterval(siteRefresh,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){siteRefresh();if(accountData&&!ownerBusy&&page!=='owner')accountRefresh();}});

})();
