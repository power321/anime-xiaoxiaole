(function (global) {
  'use strict';

  const XM = (global.XingMeng = global.XingMeng || {});
  const STORAGE_KEY = 'xingmeng_xiaoxiaole_v1';

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

  class GameApp {
    constructor() {
      this.progress = this.loadProgress();
      this.engine = null;
      this.particles = null;
      this.tileEls = new Map();
      this.iceEls = new Map();
      this.selected = null;
      this.busy = false;
      this.hammerArmed = false;
      this.props = { hammer: 2, shuffle: 2, moves: 1 };
      this.hintTimer = null;
      this.hintedCoords = [];
      this.dragState = null;
      this.sessionToken = 0;

      this.cacheDom();
      this.particles = new XM.ParticleSystem(this.dom.fxCanvas);
      this.initPetals();
      this.buildGuideAnimals();
      this.bindEvents();
      this.renderMap();
      this.startEyeCareTimer();
    }

    cacheDom() {
      const $ = (id) => document.getElementById(id);
      this.dom = {
        screenMap: $('screen-map'),
        screenGame: $('screen-game'),
        mapMascotBubble: $('map-mascot-bubble'),
        currentLevelNum: $('current-level-num'),
        totalStars: $('total-stars'),
        endlessBest: $('endless-best'),
        btnPlayCurrent: $('btn-play-current'),
        btnPlayEndless: $('btn-play-endless'),
        btnOpenGuideMap: $('btn-open-guide-map'),
        btnOpenGuideGame: $('btn-open-guide-game'),
        btnUnlockAll: $('btn-unlock-all'),
        levelGrid: $('level-grid'),

        btnBackMap: $('btn-back-map'),
        btnRestartLevel: $('btn-restart-level'),
        hudLevelTitle: $('hud-level-title'),
        movesBadge: $('moves-badge'),
        hudMoves: $('hud-moves'),
        hudScore: $('hud-score'),
        starBarFill: $('star-bar-fill'),
        starMarkers: $('star-markers'),
        hudStarHint: $('hud-star-hint'),
        hudGoals: $('hud-goals'),
        hudMascotImg: $('hud-mascot-img'),
        hudMascotText: $('hud-mascot-text'),

        boardFrame: $('board-frame'),
        boardStage: $('board-stage'),
        boardSlots: $('board-slots'),
        boardIce: $('board-ice'),
        boardTiles: $('board-tiles'),
        fxCanvas: $('fx-canvas'),
        floatLayer: $('float-layer'),
        hammerBanner: $('hammer-banner'),

        propHammer: $('prop-hammer'),
        propShuffle: $('prop-shuffle'),
        propMoves: $('prop-moves'),
        propHint: $('prop-hint'),
        propHammerCount: $('prop-hammer-count'),
        propShuffleCount: $('prop-shuffle-count'),
        propMovesCount: $('prop-moves-count'),

        modalResult: $('modal-result'),
        resultTitle: $('result-title'),
        resultStars: $('result-stars'),
        resultScore: $('result-score'),
        resultDesc: $('result-desc'),
        resultActions: $('result-actions'),

        modalGuide: $('modal-guide'),
        guideAnimals: $('guide-animals'),
        btnCloseGuide: $('btn-close-guide'),
        btnGuideOk: $('btn-guide-ok'),

        eyecareToast: $('eyecare-toast'),
        btnDismissEyecare: $('btn-dismiss-eyecare'),
      };
    }

    loadProgress() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            unlockedLevel: Math.max(1, Math.min(XM.LEVELS.length, parsed.unlockedLevel || 1)),
            stars: parsed.stars || {},
            endlessBest: parsed.endlessBest || 0,
            unlockAll: Boolean(parsed.unlockAll),
          };
        }
      } catch (e) {
        // Ignore storage restrictions
      }
      return { unlockedLevel: 1, stars: {}, endlessBest: 0, unlockAll: false };
    }

    saveProgress() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (e) {
        // Ignore storage errors
      }
    }

    initPetals() {
      const layer = document.getElementById('petals-layer');
      if (!layer) return;
      for (let i = 0; i < 14; i++) {
        const p = document.createElement('div');
        p.className = 'petal';
        p.style.left = `${Math.random() * 100}%`;
        p.style.animationDuration = `${9 + Math.random() * 10}s`;
        p.style.animationDelay = `${-Math.random() * 14}s`;
        p.style.transform = `scale(${0.65 + Math.random() * 0.7})`;
        layer.appendChild(p);
      }
    }

    buildGuideAnimals() {
      this.dom.guideAnimals.innerHTML = '';
      XM.ANIMALS.forEach((a) => {
        const div = document.createElement('div');
        div.className = 'guide-animal-pill';
        div.innerHTML = `<img src="${a.img}" alt="${a.name}" /><span>${a.name}</span>`;
        this.dom.guideAnimals.appendChild(div);
      });
    }

    startEyeCareTimer() {
      setInterval(() => {
        if (this.dom.screenGame.classList.contains('screen-active')) {
          this.dom.eyecareToast.hidden = false;
        }
      }, 15 * 60 * 1000);
    }

    bindEvents() {
      this.dom.btnPlayCurrent.addEventListener('click', () => {
        XM.audio.playButton();
        this.startLevel(XM.LEVELS[this.progress.unlockedLevel - 1]);
      });

      this.dom.btnPlayEndless.addEventListener('click', () => {
        XM.audio.playButton();
        this.startLevel(XM.ENDLESS_LEVEL);
      });

      this.dom.btnUnlockAll.addEventListener('click', () => {
        XM.audio.playButton();
        this.progress.unlockAll = !this.progress.unlockAll;
        this.saveProgress();
        this.renderMap();
      });

      this.dom.btnBackMap.addEventListener('click', () => {
        XM.audio.playButton();
        this.goToMap();
      });

      this.dom.btnRestartLevel.addEventListener('click', () => {
        XM.audio.playButton();
        if (this.engine) this.startLevel(this.engine.level);
      });

      const openGuide = () => {
        XM.audio.playButton();
        this.dom.modalGuide.hidden = false;
      };
      const closeGuide = () => {
        XM.audio.playButton();
        this.dom.modalGuide.hidden = true;
      };
      this.dom.btnOpenGuideMap.addEventListener('click', openGuide);
      this.dom.btnOpenGuideGame.addEventListener('click', openGuide);
      this.dom.btnCloseGuide.addEventListener('click', closeGuide);
      this.dom.btnGuideOk.addEventListener('click', closeGuide);
      this.dom.modalGuide.addEventListener('click', (e) => {
        if (e.target === this.dom.modalGuide) closeGuide();
      });

      this.dom.btnDismissEyecare.addEventListener('click', () => {
        this.dom.eyecareToast.hidden = true;
      });

      // Audio buttons (multiple instances across map & game)
      document.querySelectorAll('.btn-mute-toggle').forEach((btn) => {
        btn.addEventListener('click', () => {
          XM.audio.toggleMute();
          this.syncAudioButtons();
        });
      });
      document.querySelectorAll('.btn-bgm-toggle').forEach((btn) => {
        btn.addEventListener('click', () => {
          XM.audio.toggleBgm();
          this.syncAudioButtons();
        });
      });

      // Props
      this.dom.propHammer.addEventListener('click', () => this.toggleHammer());
      this.dom.propShuffle.addEventListener('click', () => this.triggerShuffleProp());
      this.dom.propMoves.addEventListener('click', () => this.triggerExtraMovesProp());
      this.dom.propHint.addEventListener('click', () => {
        XM.audio.playButton();
        this.showHintNow();
      });

      // Board pointer interaction (both tap-to-swap AND smooth drag/swipe!)
      this.dom.boardTiles.addEventListener('pointerdown', (e) => this.onBoardPointerDown(e));
      window.addEventListener('pointermove', (e) => this.onBoardPointerMove(e));
      window.addEventListener('pointerup', (e) => this.onBoardPointerUp(e));
      window.addEventListener('pointercancel', () => { this.dragState = null; });

      window.addEventListener('resize', () => {
        if (this.engine && this.dom.screenGame.classList.contains('screen-active')) {
          this.particles.resize();
          this.layoutBoardGeometry();
        }
      });
    }

    syncAudioButtons() {
      const muted = XM.audio.muted;
      const bgm = XM.audio.bgmEnabled && !muted;
      document.querySelectorAll('.btn-mute-toggle').forEach((btn) => {
        const isMap = btn.closest('#screen-map');
        btn.textContent = isMap ? (muted ? '🔇 音效：关' : '🔊 音效：开') : (muted ? '🔇' : '🔊');
      });
      document.querySelectorAll('.btn-bgm-toggle').forEach((btn) => {
        const isMap = btn.closest('#screen-map');
        btn.textContent = isMap ? (bgm ? '🎵 音乐：开' : '🎵 音乐：关') : (bgm ? '🎵开' : '🎵');
      });
    }

    /* ================= MAP SCREEN ================= */
    goToMap() {
      this.sessionToken++;
      this.clearHint();
      this.hammerArmed = false;
      this.dom.modalResult.hidden = true;
      this.dom.screenGame.classList.remove('screen-active');
      this.dom.screenMap.classList.add('screen-active');
      this.renderMap();
    }

    renderMap() {
      let totalStars = 0;
      Object.values(this.progress.stars).forEach((s) => { totalStars += s; });
      this.dom.totalStars.textContent = String(totalStars);
      this.dom.endlessBest.textContent = String(this.progress.endlessBest);
      this.dom.currentLevelNum.textContent = String(this.progress.unlockedLevel);
      this.dom.mapMascotBubble.textContent = pickRandom(XM.MASCOT_LINES.welcome);

      this.dom.btnUnlockAll.textContent = this.progress.unlockAll ? '🔓 自由选关：开' : '🔓 自由选关：关';
      this.dom.btnUnlockAll.classList.toggle('active', this.progress.unlockAll);

      this.dom.levelGrid.innerHTML = '';
      XM.LEVELS.forEach((lvl) => {
        const earned = this.progress.stars[lvl.id] || 0;
        const unlocked = this.progress.unlockAll || lvl.id <= this.progress.unlockedLevel;
        const isCurrent = lvl.id === this.progress.unlockedLevel;

        const btn = document.createElement('button');
        btn.className = 'level-node';
        if (!unlocked) btn.classList.add('locked');
        else if (isCurrent) btn.classList.add('current');
        else if (earned > 0) btn.classList.add('cleared');

        const starsHtml = [1, 2, 3]
          .map((n) => `<span class="${earned >= n ? 'lit' : ''}">★</span>`)
          .join('');

        btn.innerHTML = `
          ${isCurrent ? '<span class="level-tag-now">推荐</span>' : ''}
          <div class="level-num-circle">${unlocked ? lvl.id : '🔒'}</div>
          <div class="level-node-title">${lvl.title}</div>
          <div class="level-node-stars">${starsHtml}</div>
        `;

        if (unlocked) {
          btn.addEventListener('click', () => {
            XM.audio.playButton();
            this.startLevel(lvl);
          });
        }
        this.dom.levelGrid.appendChild(btn);
      });

      this.syncAudioButtons();
    }

    /* ================= LEVEL START & RENDER ================= */
    startLevel(levelConfig) {
      this.sessionToken++;
      this.clearHint();
      this.selected = null;
      this.busy = false;
      this.hammerArmed = false;
      this.dragState = null;
      this.dom.modalResult.hidden = true;
      this.dom.hammerBanner.hidden = true;
      this.dom.boardStage.classList.remove('hammer-cursor');
      this.dom.propHammer.classList.remove('armed');

      this.props = { hammer: 2, shuffle: 2, moves: levelConfig.isEndless ? 0 : 1 };
      this.engine = new XM.Match3Engine(levelConfig);

      this.dom.screenMap.classList.remove('screen-active');
      this.dom.screenGame.classList.add('screen-active');

      this.dom.hudLevelTitle.textContent = levelConfig.isEndless
        ? '☁️ 无尽云端乐园'
        : `第 ${levelConfig.id} 关 · ${levelConfig.title}`;

      this.dom.propMoves.style.display = levelConfig.isEndless ? 'none' : '';
      this.setMascotSpeech(levelConfig.tip, true);

      // Render static slots, ice layer, and initial tiles
      this.particles.clear();
      this.particles.resize();
      this.renderBoardFresh();
      this.updateHud();
      this.updatePropsUi();
      this.syncAudioButtons();
      this.scheduleHint();
    }

    getCellMetrics() {
      const stageW = this.dom.boardStage.clientWidth || 480;
      const stageH = this.dom.boardStage.clientHeight || 480;
      const cellW = stageW / this.engine.cols;
      const cellH = stageH / this.engine.rows;
      return { cellW, cellH, stageW, stageH };
    }

    cellCenter(r, c) {
      const { cellW, cellH } = this.getCellMetrics();
      return { x: (c + 0.5) * cellW, y: (r + 0.5) * cellH };
    }

    renderBoardFresh() {
      this.dom.boardSlots.innerHTML = '';
      this.dom.boardIce.innerHTML = '';
      this.dom.boardTiles.innerHTML = '';
      this.dom.floatLayer.innerHTML = '';
      this.tileEls.clear();
      this.iceEls.clear();

      const { cellW, cellH } = this.getCellMetrics();

      for (let r = 0; r < this.engine.rows; r++) {
        for (let c = 0; c < this.engine.cols; c++) {
          if (!this.engine.isActive(r, c)) continue;

          // Slot background
          const slot = document.createElement('div');
          slot.className = 'grid-slot' + ((r + c) % 2 === 1 ? ' alt' : '');
          slot.dataset.r = r;
          slot.dataset.c = c;
          slot.style.width = `${cellW}px`;
          slot.style.height = `${cellH}px`;
          slot.style.transform = `translate3d(${c * cellW}px, ${r * cellH}px, 0)`;
          slot.innerHTML = '<div class="grid-slot-inner"></div>';
          this.dom.boardSlots.appendChild(slot);

          // Ice overlay if any
          if (this.engine.ice[r][c] > 0) {
            this.createIceEl(r, c, this.engine.ice[r][c], cellW, cellH);
          }

          // Tile element
          const tile = this.engine.grid[r][c];
          if (tile) {
            const el = this.createTileEl(tile, cellW, cellH);
            this.dom.boardTiles.appendChild(el);
            this.tileEls.set(tile.uid, el);
          }
        }
      }
    }

    layoutBoardGeometry() {
      const { cellW, cellH } = this.getCellMetrics();
      this.dom.boardSlots.querySelectorAll('.grid-slot').forEach((slot) => {
        const r = Number(slot.dataset.r);
        const c = Number(slot.dataset.c);
        slot.style.width = `${cellW}px`;
        slot.style.height = `${cellH}px`;
        slot.style.transform = `translate3d(${c * cellW}px, ${r * cellH}px, 0)`;
      });
      this.iceEls.forEach((el, key) => {
        const [r, c] = key.split(',').map(Number);
        el.style.width = `${cellW}px`;
        el.style.height = `${cellH}px`;
        el.style.transform = `translate3d(${c * cellW}px, ${r * cellH}px, 0)`;
      });
      for (let r = 0; r < this.engine.rows; r++) {
        for (let c = 0; c < this.engine.cols; c++) {
          const tile = this.engine.grid[r][c];
          if (!tile) continue;
          const el = this.tileEls.get(tile.uid);
          if (el) {
            el.style.width = `${cellW}px`;
            el.style.height = `${cellH}px`;
            el.style.transform = `translate3d(${c * cellW}px, ${r * cellH}px, 0)`;
          }
        }
      }
    }

    createIceEl(r, c, hp, cellW, cellH) {
      const el = document.createElement('div');
      el.className = `ice-cell ice-${hp}`;
      el.style.width = `${cellW}px`;
      el.style.height = `${cellH}px`;
      el.style.transform = `translate3d(${c * cellW}px, ${r * cellH}px, 0)`;
      el.innerHTML = '<div class="ice-box"></div>';
      this.dom.boardIce.appendChild(el);
      this.iceEls.set(`${r},${c}`, el);
    }

    createTileEl(tile, cellW, cellH, overrideYRow = null) {
      const el = document.createElement('div');
      el.className = 'tile';
      el.dataset.uid = String(tile.uid);
      el.style.width = `${cellW}px`;
      el.style.height = `${cellH}px`;
      const yRow = overrideYRow !== null ? overrideYRow : tile.r;
      el.style.transform = `translate3d(${tile.c * cellW}px, ${yRow * cellH}px, 0)`;

      this.applyTileVisuals(el, tile);
      return el;
    }

    applyTileVisuals(el, tile) {
      el.classList.remove('special-row', 'special-col', 'special-bomb', 'special-rainbow');
      const isRainbow = tile.special === 'rainbow';
      const animal = isRainbow ? null : XM.ANIMALS[tile.animalId];

      if (animal) {
        el.style.setProperty('--tile-bg', animal.bg);
        el.style.setProperty('--tile-border', animal.border);
        el.style.setProperty('--tile-shadow', animal.shadow);
        el.style.setProperty('--tile-color', animal.color);
      }

      let badgeHtml = '';
      if (tile.special === 'row') {
        el.classList.add('special-row');
        badgeHtml = '<span class="special-badge">◀▶</span>';
      } else if (tile.special === 'col') {
        el.classList.add('special-col');
        badgeHtml = '<span class="special-badge">▲▼</span>';
      } else if (tile.special === 'bomb') {
        el.classList.add('special-bomb');
        badgeHtml = '<span class="special-badge">💥</span>';
      } else if (isRainbow) {
        el.classList.add('special-rainbow');
        badgeHtml = '<span class="special-badge">★</span>';
      }

      const imgSrc = isRainbow ? XM.RAINBOW_IMG : animal.img;
      const alt = isRainbow ? '彩虹星灵' : animal.name;
      el.innerHTML = `
        <div class="tile-card">
          <img class="tile-img" src="${imgSrc}" alt="${alt}" draggable="false" />
          ${badgeHtml}
        </div>
      `;
    }

    syncTilePositions(animate = true) {
      const { cellW, cellH } = this.getCellMetrics();
      for (let r = 0; r < this.engine.rows; r++) {
        for (let c = 0; c < this.engine.cols; c++) {
          const tile = this.engine.grid[r][c];
          if (!tile) continue;
          const el = this.tileEls.get(tile.uid);
          if (!el) continue;
          if (!animate) el.classList.add('no-trans');
          el.style.transform = `translate3d(${c * cellW}px, ${r * cellH}px, 0)`;
          if (!animate) {
            void el.offsetWidth;
            el.classList.remove('no-trans');
          }
        }
      }
    }

    /* ================= HUD & MASCOT ================= */
    updateHud() {
      const eng = this.engine;
      if (!eng) return;

      // Moves
      if (eng.level.isEndless) {
        this.dom.hudMoves.textContent = '∞';
        this.dom.movesBadge.classList.remove('low-moves');
      } else {
        this.dom.hudMoves.textContent = String(Math.max(0, eng.movesLeft));
        this.dom.movesBadge.classList.toggle('low-moves', eng.movesLeft <= 5 && eng.movesLeft > 0);
      }

      // Score & Stars bar
      this.dom.hudScore.textContent = String(eng.score);
      const [s1, s2, s3] = eng.level.starScores;
      const pct = Math.min(100, Math.round((eng.score / s3) * 100));
      this.dom.starBarFill.style.width = `${pct}%`;

      const marks = this.dom.starMarkers.querySelectorAll('.star-mark');
      marks[0].classList.toggle('earned', eng.score >= s1);
      marks[1].classList.toggle('earned', eng.score >= s2);
      marks[2].classList.toggle('earned', eng.score >= s3);

      if (eng.score < s1) this.dom.hudStarHint.textContent = `1星目标 ${s1}`;
      else if (eng.score < s2) this.dom.hudStarHint.textContent = `2星目标 ${s2}`;
      else if (eng.score < s3) this.dom.hudStarHint.textContent = `3星目标 ${s3}`;
      else this.dom.hudStarHint.textContent = '🌟 已达成满星评价！';

      // Save endless high score live
      if (eng.level.isEndless && eng.score > this.progress.endlessBest) {
        this.progress.endlessBest = eng.score;
        this.saveProgress();
      }

      // Goals list
      const goals = eng.getGoalProgress();
      this.dom.hudGoals.innerHTML = '';
      goals.forEach((g) => {
        const chip = document.createElement('div');
        chip.className = 'goal-chip' + (g.done ? ' done' : '');
        if (g.type === 'animal') {
          const animal = XM.ANIMALS[g.animalId];
          const remain = Math.max(0, g.target - g.current);
          chip.innerHTML = `
            <img class="goal-chip-icon" src="${animal.img}" alt="${animal.name}" />
            <div class="goal-chip-meta">
              <span class="goal-chip-name">${animal.name}</span>
              <span class="goal-chip-num">${g.done ? '✓ 完成' : `还差 ${remain}`}</span>
            </div>
          `;
        } else if (g.type === 'ice') {
          const remain = Math.max(0, g.target - g.current);
          chip.innerHTML = `
            <div class="goal-ice-badge">❄️</div>
            <div class="goal-chip-meta">
              <span class="goal-chip-name">消除冰块</span>
              <span class="goal-chip-num">${g.done ? '✓ 完成' : `还剩 ${remain}`}</span>
            </div>
          `;
        } else if (g.type === 'score') {
          chip.innerHTML = `
            <div class="goal-star-badge">⭐</div>
            <div class="goal-chip-meta">
              <span class="goal-chip-name">目标分数</span>
              <span class="goal-chip-num">${g.done ? '✓ 达成' : `${g.current} / ${g.target}`}</span>
            </div>
          `;
        } else {
          chip.innerHTML = `
            <div class="goal-star-badge">☁️</div>
            <div class="goal-chip-meta">
              <span class="goal-chip-name">历史最高分</span>
              <span class="goal-chip-num">${this.progress.endlessBest}</span>
            </div>
          `;
        }
        this.dom.hudGoals.appendChild(chip);
      });
    }

    updatePropsUi() {
      this.dom.propHammerCount.textContent = String(this.props.hammer);
      this.dom.propShuffleCount.textContent = String(this.props.shuffle);
      this.dom.propMovesCount.textContent = String(this.props.moves);
      this.dom.propHammer.disabled = this.props.hammer <= 0;
      this.dom.propShuffle.disabled = this.props.shuffle <= 0;
      this.dom.propMoves.disabled = this.props.moves <= 0;
    }

    setMascotSpeech(text, bounce = false) {
      this.dom.hudMascotText.textContent = text;
      if (bounce) {
        this.dom.hudMascotImg.classList.remove('cheer');
        void this.dom.hudMascotImg.offsetWidth;
        this.dom.hudMascotImg.classList.add('cheer');
      }
    }

    /* ================= INPUT (TAP + DRAG SWIPE) ================= */
    findTileCoordsByUid(uid) {
      for (let r = 0; r < this.engine.rows; r++) {
        for (let c = 0; c < this.engine.cols; c++) {
          const t = this.engine.grid[r][c];
          if (t && t.uid === uid) return { r, c };
        }
      }
      return null;
    }

    onBoardPointerDown(e) {
      if (this.busy || !this.engine) return;
      const tileEl = e.target.closest('.tile');
      if (!tileEl) return;
      const uid = Number(tileEl.dataset.uid);
      const pos = this.findTileCoordsByUid(uid);
      if (!pos) return;

      XM.audio.ensureContext();
      this.clearHint();

      if (this.hammerArmed) {
        this.executeHammer(pos.r, pos.c);
        return;
      }

      this.dragState = {
        r: pos.r,
        c: pos.c,
        startX: e.clientX,
        startY: e.clientY,
        swapped: false,
      };
    }

    onBoardPointerMove(e) {
      if (!this.dragState || this.dragState.swapped || this.busy) return;
      const dx = e.clientX - this.dragState.startX;
      const dy = e.clientY - this.dragState.startY;
      const { cellW } = this.getCellMetrics();
      const threshold = Math.max(18, cellW * 0.28);

      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

      let nr = this.dragState.r;
      let nc = this.dragState.c;
      if (Math.abs(dx) >= Math.abs(dy)) {
        nc += dx > 0 ? 1 : -1;
      } else {
        nr += dy > 0 ? 1 : -1;
      }

      this.dragState.swapped = true;
      if (this.engine.isActive(nr, nc) && this.engine.grid[nr][nc]) {
        this.setSelected(null);
        this.attemptSwap(this.dragState.r, this.dragState.c, nr, nc);
      }
    }

    onBoardPointerUp() {
      if (!this.dragState) return;
      const { r, c, swapped } = this.dragState;
      this.dragState = null;
      if (swapped || this.busy) return;

      // Treat as click / tap
      if (!this.selected) {
        XM.audio.playSelect();
        this.setSelected({ r, c });
        return;
      }

      if (this.selected.r === r && this.selected.c === c) {
        this.setSelected(null);
        return;
      }

      if (this.engine.areAdjacent(this.selected, { r, c })) {
        const from = this.selected;
        this.setSelected(null);
        this.attemptSwap(from.r, from.c, r, c);
      } else {
        XM.audio.playSelect();
        this.setSelected({ r, c });
      }
    }

    setSelected(pos) {
      this.dom.boardTiles.querySelectorAll('.tile.selected').forEach((el) => el.classList.remove('selected'));
      this.selected = pos;
      if (pos) {
        const tile = this.engine.grid[pos.r][pos.c];
        const el = tile && this.tileEls.get(tile.uid);
        if (el) el.classList.add('selected');
      }
    }

    /* ================= SWAP & CASCADE FLOW ================= */
    async attemptSwap(r1, c1, r2, c2) {
      if (this.busy) return;
      const token = this.sessionToken;
      this.busy = true;
      this.clearHint();

      const t1 = this.engine.grid[r1][c1];
      const t2 = this.engine.grid[r2][c2];
      if (!t1 || !t2) {
        this.busy = false;
        return;
      }

      XM.audio.playSwap();
      this.engine.swapInGrid(r1, c1, r2, c2);
      this.syncTilePositions(true);
      await sleep(225);
      if (token !== this.sessionToken) return;

      const specialCombo = this.engine.isSpecialSwap(t1, t2);
      const matches = specialCombo ? [] : this.engine.findMatches([{ r: r1, c: c1 }, { r: r2, c: c2 }]);

      if (!specialCombo && matches.length === 0) {
        // Invalid swap — bounce gently back without spending a move!
        XM.audio.playInvalid();
        this.engine.swapInGrid(r1, c1, r2, c2);
        this.syncTilePositions(true);
        await sleep(220);
        if (token !== this.sessionToken) return;
        this.busy = false;
        this.scheduleHint();
        return;
      }

      // Valid move! Deduct 1 move (unless endless)
      if (!this.engine.level.isEndless) {
        this.engine.movesLeft = Math.max(0, this.engine.movesLeft - 1);
      }
      this.engine.combo = 0;
      this.updateHud();

      if (specialCombo) {
        const plan = this.engine.buildSpecialSwapStep(r1, c1, r2, c2);
        if (plan) {
          this.engine.combo = 1;
          // Show any rainbow-transformed specials briefly before detonation
          if (plan.transforms && plan.transforms.length) {
            plan.transforms.forEach((tr) => {
              const tile = this.engine.grid[tr.r][tr.c];
              const el = tile && this.tileEls.get(tile.uid);
              if (tile && el) {
                this.applyTileVisuals(el, tile);
                el.classList.add('special-birth');
              }
            });
            XM.audio.playRainbow();
            this.spawnComboBanner(plan.comboLabel);
            await sleep(340);
            if (token !== this.sessionToken) return;
          } else {
            this.spawnComboBanner(plan.comboLabel);
          }

          const stepRes = this.engine.applyClearStep(plan.toClear, [], plan.vfx, 1, plan.bonusPoints);
          await this.playClearEffects(stepRes, 1, token);
          if (token !== this.sessionToken) return;
          await this.runGravityAnimation(token);
          if (token !== this.sessionToken) return;
        }
        await this.runCascadeLoop([], token);
      } else {
        await this.runCascadeLoop([{ r: r1, c: c1 }, { r: r2, c: c2 }], token);
      }

      if (token !== this.sessionToken) return;
      await this.checkPostTurnState(token);
    }

    async runCascadeLoop(initialMovedCells, token) {
      let moved = initialMovedCells;
      while (true) {
        if (token !== this.sessionToken) return;
        const groups = this.engine.findMatches(moved);
        if (groups.length === 0) break;
        moved = [];
        this.engine.combo++;
        const combo = this.engine.combo;

        const stepRes = this.engine.resolveMatches(groups, combo);
        await this.playClearEffects(stepRes, combo, token);
        if (token !== this.sessionToken) return;
        await this.runGravityAnimation(token);
      }
    }

    async playClearEffects(stepRes, combo, token) {
      // Sound effects
      XM.audio.playMatch(combo);
      if (stepRes.spawned.length > 0) XM.audio.playSpecialCreate();
      if (stepRes.iceHits.length > 0) XM.audio.playIceBreak();

      let bigShake = false;
      // Trigger Canvas VFX for specials
      stepRes.vfx.forEach((fx) => {
        if (fx.type === 'laser-row') {
          XM.audio.playLaser();
          const pt = this.cellCenter(fx.r, fx.c);
          this.particles.spawnLaser('row', pt.x, pt.y, fx.color);
          bigShake = true;
        } else if (fx.type === 'laser-col') {
          XM.audio.playLaser();
          const pt = this.cellCenter(fx.r, fx.c);
          this.particles.spawnLaser('col', pt.x, pt.y, fx.color);
          bigShake = true;
        } else if (fx.type === 'bomb') {
          XM.audio.playBomb();
          const pt = this.cellCenter(fx.r, fx.c);
          const { cellW } = this.getCellMetrics();
          this.particles.spawnShockwave(pt.x, pt.y, (fx.radius || 1.5) * cellW * 1.15, fx.color);
          bigShake = true;
        } else if (fx.type === 'rainbow-zap') {
          XM.audio.playRainbow();
          const from = this.cellCenter(fx.fromR, fx.fromC);
          const targetPts = fx.targets.map((t) => this.cellCenter(t.r, t.c));
          this.particles.spawnRainbowZaps(from.x, from.y, targetPts, fx.color);
          bigShake = true;
        } else if (fx.type === 'mega-rainbow') {
          XM.audio.playRainbow();
          XM.audio.playBomb();
          const pt = this.cellCenter(fx.r, fx.c);
          this.particles.spawnShockwave(pt.x, pt.y, 320, '#ff5c8a');
          this.particles.spawnConfetti(45);
          bigShake = true;
        } else if (fx.type === 'hammer') {
          XM.audio.playBomb();
          const pt = this.cellCenter(fx.r, fx.c);
          this.particles.spawnShockwave(pt.x, pt.y, 70, '#fbbf24');
        }
      });

      if (bigShake) {
        this.dom.boardFrame.classList.remove('shake');
        void this.dom.boardFrame.offsetWidth;
        this.dom.boardFrame.classList.add('shake');
      }

      // Pop-out animations & particles for cleared tiles
      let sumX = 0;
      let sumY = 0;
      stepRes.cleared.forEach((item) => {
        const pt = this.cellCenter(item.r, item.c);
        sumX += pt.x;
        sumY += pt.y;
        const color = item.animalId >= 0 ? XM.ANIMALS[item.animalId].color : '#fde047';
        this.particles.spawnBurst(pt.x, pt.y, color, 8, 'star');
        const el = this.tileEls.get(item.uid);
        if (el) el.classList.add('clearing');
      });

      // Update ice tiles visually
      stepRes.iceHits.forEach((hit) => {
        const key = `${hit.r},${hit.c}`;
        const el = this.iceEls.get(key);
        const pt = this.cellCenter(hit.r, hit.c);
        this.particles.spawnIceShards(pt.x, pt.y);
        if (el) {
          if (hit.remaining <= 0) {
            el.remove();
            this.iceEls.delete(key);
          } else {
            el.className = `ice-cell ice-${hit.remaining}`;
          }
        }
      });

      // Floating score text
      if (stepRes.gainedScore > 0) {
        const cx = stepRes.cleared.length ? sumX / stepRes.cleared.length : this.dom.boardStage.clientWidth / 2;
        const cy = stepRes.cleared.length ? sumY / stepRes.cleared.length : this.dom.boardStage.clientHeight / 2;
        this.spawnFloatScore(cx, cy, `+${stepRes.gainedScore}`);
      }

      // Combo praise banner + mascot lines
      if (combo === 2) {
        this.spawnComboBanner('✨ 连消 x2 · 真棒！');
        this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.good), true);
      } else if (combo === 3) {
        this.spawnComboBanner('🌟 连消 x3 · 超级棒！');
        this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.combo), true);
      } else if (combo === 4) {
        this.spawnComboBanner('🔥 连消 x4 · 神操作！');
        this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.combo), true);
      } else if (combo >= 5) {
        this.spawnComboBanner(`🌈 连消 x${combo} · 天才小达人！`);
        this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.combo), true);
      } else if (stepRes.spawned.some((s) => s.special === 'rainbow')) {
        this.spawnComboBanner('🌈 彩虹星灵诞生！');
        this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.rainbow), true);
      } else if (stepRes.spawned.length > 0) {
        this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.special), true);
      }

      this.updateHud();
      await sleep(235);
      if (token !== this.sessionToken) return;

      // Remove cleared DOM elements
      stepRes.cleared.forEach((item) => {
        const el = this.tileEls.get(item.uid);
        if (el) {
          el.remove();
          this.tileEls.delete(item.uid);
        }
      });

      // Create / replace newly forged special tiles
      const { cellW, cellH } = this.getCellMetrics();
      stepRes.spawned.forEach((sp) => {
        const newTile = this.engine.grid[sp.r][sp.c];
        if (!newTile) return;
        // Remove any old element occupying same cell if still lingering
        for (const [uid, el] of this.tileEls.entries()) {
          if (uid !== newTile.uid && !this.findTileCoordsByUid(uid)) {
            el.remove();
            this.tileEls.delete(uid);
          }
        }
        const el = this.createTileEl(newTile, cellW, cellH);
        el.classList.add('special-birth');
        this.dom.boardTiles.appendChild(el);
        this.tileEls.set(newTile.uid, el);
      });
    }

    async runGravityAnimation(token) {
      const movements = this.engine.applyGravityAndRefill();
      if (movements.length === 0) return;

      const { cellW, cellH } = this.getCellMetrics();
      const newEls = [];

      movements.forEach((m) => {
        if (m.isNew) {
          const tile = this.engine.grid[m.toR][m.c];
          if (!tile) return;
          const el = this.createTileEl(tile, cellW, cellH, m.fromR - 0.3);
          el.classList.add('no-trans');
          this.dom.boardTiles.appendChild(el);
          this.tileEls.set(tile.uid, el);
          newEls.push({ el, tile });
        }
      });

      // Force layout before animating new tiles downward
      if (newEls.length > 0) {
        void this.dom.boardTiles.offsetWidth;
        newEls.forEach(({ el }) => el.classList.remove('no-trans'));
      }

      this.syncTilePositions(true);
      await sleep(245);
      if (token !== this.sessionToken) return;
    }

    async checkPostTurnState(token) {
      if (token !== this.sessionToken) return;

      // 1. Check Victory!
      if (this.engine.isLevelWon()) {
        await this.runVictoryBonusTime(token);
        if (token !== this.sessionToken) return;
        this.showVictoryModal();
        return;
      }

      // 2. Check Out of Moves
      if (!this.engine.level.isEndless && this.engine.movesLeft <= 0) {
        this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.lose), true);
        XM.audio.playLose();
        this.showFailModal();
        return;
      }

      // Low moves friendly nudge
      if (!this.engine.level.isEndless && this.engine.movesLeft === 5) {
        this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.lowMoves), true);
      }

      // 3. Deadlock auto-shuffle check
      if (this.engine.findBestHint() === null) {
        this.spawnComboBanner('✨ 魔法自动洗牌！');
        this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.shuffle), true);
        XM.audio.playRainbow();
        await sleep(500);
        if (token !== this.sessionToken) return;
        this.engine.shuffleBoard();
        this.syncTilePositions(true);
        await sleep(300);
      }

      this.busy = false;
      this.scheduleHint();
    }

    async runVictoryBonusTime(token) {
      this.setMascotSpeech('🎉 目标达成！进入剩余步数奖励时刻！', true);
      this.spawnComboBanner('🎉 过关奖励时刻！');
      await sleep(550);
      if (token !== this.sessionToken) return;

      // Detonate up to 5 leftover moves as festive specials for classic Anipop satisfaction!
      const leftover = this.engine.movesLeft;
      const toDetonate = Math.min(5, leftover);
      const fastBonusMoves = Math.max(0, leftover - toDetonate);

      if (fastBonusMoves > 0) {
        this.engine.score += fastBonusMoves * 250;
        this.engine.movesLeft -= fastBonusMoves;
        this.updateHud();
      }

      for (let i = 0; i < toDetonate; i++) {
        if (token !== this.sessionToken) return;
        this.engine.movesLeft = Math.max(0, this.engine.movesLeft - 1);
        // Pick a random active tile
        const candidates = [];
        for (let r = 0; r < this.engine.rows; r++) {
          for (let c = 0; c < this.engine.cols; c++) {
            const t = this.engine.grid[r][c];
            if (t && !t.special) candidates.push(t);
          }
        }
        if (candidates.length) {
          const picked = pickRandom(candidates);
          picked.special = i % 3 === 0 ? 'bomb' : (i % 2 === 0 ? 'row' : 'col');
          const el = this.tileEls.get(picked.uid);
          if (el) {
            this.applyTileVisuals(el, picked);
            el.classList.add('special-birth');
          }
          const toClear = new Map();
          toClear.set(`${picked.r},${picked.c}`, { r: picked.r, c: picked.c });
          const vfx = [];
          this.engine._expandSpecialQueue(toClear, vfx, new Set());
          const stepRes = this.engine.applyClearStep(toClear, [], vfx, 2, 180);
          await this.playClearEffects(stepRes, 2, token);
          if (token !== this.sessionToken) return;
          await this.runGravityAnimation(token);
        } else {
          this.engine.score += 250;
          this.updateHud();
        }
      }
      await this.runCascadeLoop([], token);
    }

    /* ================= PROPS & HINTS ================= */
    toggleHammer() {
      if (this.busy || this.props.hammer <= 0) return;
      XM.audio.playButton();
      this.hammerArmed = !this.hammerArmed;
      this.dom.propHammer.classList.toggle('armed', this.hammerArmed);
      this.dom.boardStage.classList.toggle('hammer-cursor', this.hammerArmed);
      this.dom.hammerBanner.hidden = !this.hammerArmed;
      if (this.hammerArmed) {
        this.setSelected(null);
        this.setMascotSpeech('点一下任意小动物，用魔法小锤把它敲碎吧！', true);
      }
    }

    async executeHammer(r, c) {
      if (this.busy || this.props.hammer <= 0) return;
      const token = this.sessionToken;
      this.busy = true;
      this.hammerArmed = false;
      this.dom.propHammer.classList.remove('armed');
      this.dom.boardStage.classList.remove('hammer-cursor');
      this.dom.hammerBanner.hidden = true;

      this.props.hammer--;
      this.updatePropsUi();

      const stepRes = this.engine.useHammer(r, c);
      if (stepRes) {
        await this.playClearEffects(stepRes, 1, token);
        if (token !== this.sessionToken) return;
        await this.runGravityAnimation(token);
        if (token !== this.sessionToken) return;
        await this.runCascadeLoop([], token);
      }
      if (token !== this.sessionToken) return;
      await this.checkPostTurnState(token);
    }

    async triggerShuffleProp() {
      if (this.busy || this.props.shuffle <= 0) return;
      const token = this.sessionToken;
      this.busy = true;
      this.clearHint();
      this.setSelected(null);
      this.props.shuffle--;
      this.updatePropsUi();

      XM.audio.playRainbow();
      this.spawnComboBanner('🌪️ 旋风魔法洗牌！');
      this.setMascotSpeech('呼呼～小动物们换好新位置啦！', true);
      this.engine.shuffleBoard();
      this.syncTilePositions(true);
      await sleep(320);
      if (token !== this.sessionToken) return;
      this.busy = false;
      this.scheduleHint();
    }

    triggerExtraMovesProp() {
      if (this.busy || this.props.moves <= 0 || this.engine.level.isEndless) return;
      this.props.moves--;
      this.engine.movesLeft += 5;
      XM.audio.playSpecialCreate();
      this.spawnComboBanner('💖 魔法充能 +5 步！');
      this.setMascotSpeech('能量满满！多获得 5 步，冲呀！', true);
      this.updateHud();
      this.updatePropsUi();
    }

    clearHint() {
      if (this.hintTimer) {
        clearTimeout(this.hintTimer);
        this.hintTimer = null;
      }
      this.hintedCoords = [];
      this.dom.boardTiles.querySelectorAll('.tile.hint').forEach((el) => el.classList.remove('hint'));
    }

    scheduleHint() {
      this.clearHint();
      this.hintTimer = setTimeout(() => {
        if (!this.busy && this.engine) this.showHintNow();
      }, 4500);
    }

    showHintNow() {
      if (this.busy || !this.engine) return;
      this.clearHint();
      const hint = this.engine.findBestHint();
      if (!hint) return;
      [hint.a, hint.b].forEach((pt) => {
        const tile = this.engine.grid[pt.r][pt.c];
        const el = tile && this.tileEls.get(tile.uid);
        if (el) el.classList.add('hint');
      });
    }

    /* ================= FLOATING POPUPS ================= */
    spawnFloatScore(x, y, text) {
      const el = document.createElement('div');
      el.className = 'float-score';
      el.textContent = text;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      this.dom.floatLayer.appendChild(el);
      setTimeout(() => el.remove(), 880);
    }

    spawnComboBanner(text) {
      const el = document.createElement('div');
      el.className = 'combo-banner';
      el.textContent = text;
      this.dom.floatLayer.appendChild(el);
      setTimeout(() => el.remove(), 1100);
    }

    /* ================= RESULT MODALS ================= */
    showVictoryModal() {
      const lvl = this.engine.level;
      const stars = this.engine.getStarsEarned();

      // Update saved progress
      const prevStars = this.progress.stars[lvl.id] || 0;
      if (stars > prevStars) this.progress.stars[lvl.id] = stars;
      if (lvl.id >= this.progress.unlockedLevel && lvl.id < XM.LEVELS.length) {
        this.progress.unlockedLevel = lvl.id + 1;
      }
      this.saveProgress();

      XM.audio.playWin();
      this.particles.spawnConfetti(85);
      this.setMascotSpeech(pickRandom(XM.MASCOT_LINES.win), true);

      this.dom.resultTitle.textContent = lvl.id === XM.LEVELS.length
        ? '👑 恭喜通关全部冒险！'
        : `🎉 第 ${lvl.id} 关闯关成功！`;
      this.dom.resultScore.textContent = String(this.engine.score);
      this.dom.resultDesc.textContent = stars === 3
        ? '哇塞！完美三星通关，你是超级消除小天才！'
        : stars === 2
          ? '太棒啦！拿到两颗闪亮金星，继续冲刺吧！'
          : '好厉害！成功过关啦，下次挑战三颗星吧！';

      const starEls = this.dom.resultStars.querySelectorAll('.r-star');
      starEls.forEach((s) => s.classList.remove('lit'));
      starEls.forEach((s, idx) => {
        if (idx < stars) {
          setTimeout(() => s.classList.add('lit'), 220 + idx * 240);
        }
      });

      this.dom.resultActions.innerHTML = '';
      if (lvl.id < XM.LEVELS.length) {
        const nextBtn = document.createElement('button');
        nextBtn.className = 'candy-btn candy-btn-pink';
        nextBtn.textContent = `▶ 挑战第 ${lvl.id + 1} 关`;
        nextBtn.addEventListener('click', () => {
          XM.audio.playButton();
          this.startLevel(XM.LEVELS[lvl.id]);
        });
        this.dom.resultActions.appendChild(nextBtn);
      }

      const replayBtn = document.createElement('button');
      replayBtn.className = 'candy-btn candy-btn-amber';
      replayBtn.textContent = '🔄 再玩一次';
      replayBtn.addEventListener('click', () => {
        XM.audio.playButton();
        this.startLevel(lvl);
      });
      this.dom.resultActions.appendChild(replayBtn);

      const mapBtn = document.createElement('button');
      mapBtn.className = 'candy-btn candy-btn-white';
      mapBtn.textContent = '🏠 返回地图';
      mapBtn.addEventListener('click', () => {
        XM.audio.playButton();
        this.goToMap();
      });
      this.dom.resultActions.appendChild(mapBtn);

      this.dom.modalResult.hidden = false;
    }

    showFailModal() {
      const lvl = this.engine.level;
      this.dom.resultTitle.textContent = '💪 差一点点就成功啦！';
      this.dom.resultScore.textContent = String(this.engine.score);
      this.dom.resultDesc.textContent = '没关系，小动物们为你加油，要不要再试一次？';

      this.dom.resultStars.querySelectorAll('.r-star').forEach((s) => s.classList.remove('lit'));
      this.dom.resultActions.innerHTML = '';

      if (this.props.moves > 0) {
        const rescueBtn = document.createElement('button');
        rescueBtn.className = 'candy-btn candy-btn-green';
        rescueBtn.textContent = '💖 免费加 5 步继续玩！';
        rescueBtn.addEventListener('click', () => {
          XM.audio.playSpecialCreate();
          this.dom.modalResult.hidden = true;
          this.props.moves--;
          this.engine.movesLeft += 5;
          this.updateHud();
          this.updatePropsUi();
          this.spawnComboBanner('💖 免费续命 +5 步！');
          this.busy = false;
          this.scheduleHint();
        });
        this.dom.resultActions.appendChild(rescueBtn);
      }

      const retryBtn = document.createElement('button');
      retryBtn.className = 'candy-btn candy-btn-pink';
      retryBtn.textContent = '🔄 重新挑战';
      retryBtn.addEventListener('click', () => {
        XM.audio.playButton();
        this.startLevel(lvl);
      });
      this.dom.resultActions.appendChild(retryBtn);

      const mapBtn = document.createElement('button');
      mapBtn.className = 'candy-btn candy-btn-white';
      mapBtn.textContent = '🏠 返回地图';
      mapBtn.addEventListener('click', () => {
        XM.audio.playButton();
        this.goToMap();
      });
      this.dom.resultActions.appendChild(mapBtn);

      this.dom.modalResult.hidden = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    XM.app = new GameApp();
  });
})(window);
