(function (global) {
  'use strict';

  const XM = (global.XingMeng = global.XingMeng || {});

  let nextTileUid = 1;

  class Match3Engine {
    constructor(levelConfig) {
      this.level = levelConfig;
      this.rows = levelConfig.rows;
      this.cols = levelConfig.cols;
      this.animalCount = levelConfig.animalCount;
      this.mask = levelConfig.mask.map((row) => row.slice());
      this.ice = levelConfig.ice.map((row) => row.slice());
      this.grid = [];
      this.score = 0;
      this.movesLeft = levelConfig.moves;
      this.combo = 0;
      this.collectedAnimals = {};
      this.iceCleared = 0;
      this.totalIce = 0;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.mask[r][c] && this.ice[r][c] > 0) this.totalIce++;
        }
      }
      this.initBoard();
    }

    createTile(r, c, animalId, special = null) {
      return {
        uid: nextTileUid++,
        r,
        c,
        animalId: special === 'rainbow' ? -1 : animalId,
        special,
        spawnOffset: 0,
      };
    }

    isActive(r, c) {
      return r >= 0 && r < this.rows && c >= 0 && c < this.cols && this.mask[r][c] === 1;
    }

    randomAnimal() {
      return Math.floor(Math.random() * this.animalCount);
    }

    initBoard() {
      for (let attempt = 0; attempt < 40; attempt++) {
        this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            if (!this.isActive(r, c)) continue;
            const forbidden = new Set();
            // Avoid horizontal 3-in-a-row
            if (c >= 2 && this.grid[r][c - 1] && this.grid[r][c - 2] &&
                this.grid[r][c - 1].animalId === this.grid[r][c - 2].animalId) {
              forbidden.add(this.grid[r][c - 1].animalId);
            }
            // Avoid vertical 3-in-a-row
            if (r >= 2 && this.grid[r - 1][c] && this.grid[r - 2][c] &&
                this.grid[r - 1][c].animalId === this.grid[r - 2][c].animalId) {
              forbidden.add(this.grid[r - 1][c].animalId);
            }
            const choices = [];
            for (let a = 0; a < this.animalCount; a++) {
              if (!forbidden.has(a)) choices.push(a);
            }
            const chosen = choices.length ? choices[Math.floor(Math.random() * choices.length)] : this.randomAnimal();
            this.grid[r][c] = this.createTile(r, c, chosen, null);
          }
        }

        // Apply preset specials for fun curated levels
        (this.level.presetSpecials || []).forEach((ps) => {
          if (this.isActive(ps.r, ps.c) && this.grid[ps.r][ps.c]) {
            this.grid[ps.r][ps.c].special = ps.special;
            if (ps.special === 'rainbow') {
              this.grid[ps.r][ps.c].animalId = -1;
            }
          }
        });

        if (this.findMatches().length === 0 && this.findBestHint() !== null) {
          return;
        }
      }
    }

    areAdjacent(a, b) {
      return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
    }

    swapInGrid(r1, c1, r2, c2) {
      const t1 = this.grid[r1][c1];
      const t2 = this.grid[r2][c2];
      this.grid[r1][c1] = t2;
      this.grid[r2][c2] = t1;
      if (t1) { t1.r = r2; t1.c = c2; }
      if (t2) { t2.r = r1; t2.c = c1; }
    }

    isSpecialSwap(t1, t2) {
      if (!t1 || !t2) return false;
      if (t1.special === 'rainbow' || t2.special === 'rainbow') return true;
      if (t1.special && t2.special) return true;
      return false;
    }

    /**
     * Find all horizontal & vertical runs >= 3, merge intersecting runs of same animalId,
     * and compute special tile creation rules.
     */
    findMatches(movedCells = []) {
      const horizRuns = [];
      const vertRuns = [];

      // Horizontal runs
      for (let r = 0; r < this.rows; r++) {
        let c = 0;
        while (c < this.cols) {
          const t = this.grid[r][c];
          if (!t || t.animalId < 0) { c++; continue; }
          let end = c + 1;
          while (end < this.cols && this.grid[r][end] && this.grid[r][end].animalId === t.animalId) {
            end++;
          }
          if (end - c >= 3) {
            const cells = [];
            for (let k = c; k < end; k++) cells.push({ r, c: k });
            horizRuns.push({ animalId: t.animalId, orientation: 'h', length: end - c, cells });
          }
          c = end;
        }
      }

      // Vertical runs
      for (let c = 0; c < this.cols; c++) {
        let r = 0;
        while (r < this.rows) {
          const t = this.grid[r][c];
          if (!t || t.animalId < 0) { r++; continue; }
          let end = r + 1;
          while (end < this.rows && this.grid[end][c] && this.grid[end][c].animalId === t.animalId) {
            end++;
          }
          if (end - r >= 3) {
            const cells = [];
            for (let k = r; k < end; k++) cells.push({ r: k, c });
            vertRuns.push({ animalId: t.animalId, orientation: 'v', length: end - r, cells });
          }
          r = end;
        }
      }

      const allRuns = [...horizRuns, ...vertRuns];
      if (allRuns.length === 0) return [];

      // Union-find to merge runs sharing a cell with the same animalId
      const parent = allRuns.map((_, i) => i);
      const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      const union = (a, b) => { parent[find(a)] = find(b); };

      const cellOwner = new Map();
      allRuns.forEach((run, idx) => {
        run.cells.forEach(({ r, c }) => {
          const key = `${r},${c}`;
          if (cellOwner.has(key)) {
            const otherIdx = cellOwner.get(key);
            if (allRuns[otherIdx].animalId === run.animalId) {
              union(idx, otherIdx);
            }
          } else {
            cellOwner.set(key, idx);
          }
        });
      });

      const buckets = new Map();
      allRuns.forEach((run, idx) => {
        const root = find(idx);
        if (!buckets.has(root)) buckets.set(root, []);
        buckets.get(root).push(run);
      });

      const groups = [];
      buckets.forEach((runs) => {
        const animalId = runs[0].animalId;
        const cellMap = new Map();
        let maxH = 0;
        let maxV = 0;
        let hasH = false;
        let hasV = false;
        let intersectionCell = null;

        const counts = new Map();
        runs.forEach((run) => {
          if (run.orientation === 'h') { hasH = true; maxH = Math.max(maxH, run.length); }
          if (run.orientation === 'v') { hasV = true; maxV = Math.max(maxV, run.length); }
          run.cells.forEach((pt) => {
            const key = `${pt.r},${pt.c}`;
            cellMap.set(key, pt);
            counts.set(key, (counts.get(key) || 0) + 1);
            if (counts.get(key) >= 2) intersectionCell = pt;
          });
        });

        const cells = Array.from(cellMap.values());
        let createSpecial = null;
        if (maxH >= 5 || maxV >= 5) {
          createSpecial = 'rainbow';
        } else if (hasH && hasV) {
          createSpecial = 'bomb';
        } else if (maxH === 4) {
          createSpecial = 'row';
        } else if (maxV === 4) {
          createSpecial = 'col';
        }

        // Choose spawn anchor: prefer the tile the user just moved
        let anchor = null;
        if (createSpecial) {
          for (const mc of movedCells) {
            if (cellMap.has(`${mc.r},${mc.c}`)) {
              anchor = { r: mc.r, c: mc.c };
              break;
            }
          }
          if (!anchor) {
            anchor = intersectionCell || cells[Math.floor(cells.length / 2)];
          }
        }

        groups.push({ animalId, cells, createSpecial, anchor });
      });

      return groups;
    }

    /**
     * Resolve a Special + Special or Rainbow + Any swap into a clear plan + VFX list.
     */
    buildSpecialSwapStep(r1, c1, r2, c2) {
      const t1 = this.grid[r1][c1];
      const t2 = this.grid[r2][c2];
      const toClear = new Map();
      const vfx = [];
      const addCell = (r, c) => {
        if (this.isActive(r, c) && this.grid[r][c]) {
          toClear.set(`${r},${c}`, { r, c });
        }
      };

      const s1 = t1.special;
      const s2 = t2.special;
      const isStripe = (s) => s === 'row' || s === 'col';

      // Case 1: Rainbow + Rainbow => Full board clear!
      if (s1 === 'rainbow' && s2 === 'rainbow') {
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) addCell(r, c);
        }
        vfx.push({ type: 'mega-rainbow', r: r2, c: c2 });
        return { toClear, vfx, comboLabel: '彩虹全屏大爆炸！', bonusPoints: 1500, transforms: [] };
      }

      // Case 2: Rainbow + something
      if (s1 === 'rainbow' || s2 === 'rainbow') {
        const rb = s1 === 'rainbow' ? t1 : t2;
        const other = s1 === 'rainbow' ? t2 : t1;
        const targetAnimal = other.animalId;
        const targets = [];

        addCell(rb.r, rb.c);
        addCell(other.r, other.c);
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const tile = this.grid[r][c];
            if (tile && tile.animalId === targetAnimal) {
              targets.push({ r, c });
              addCell(r, c);
            }
          }
        }

        const transforms = [];
        let comboLabel = '彩虹星灵魔法！';
        let bonusPoints = 600;
        if (isStripe(other.special)) {
          comboLabel = '彩虹光束风暴！';
          bonusPoints = 1100;
          targets.forEach((pt, idx) => {
            const tile = this.grid[pt.r][pt.c];
            if (tile) {
              tile.special = idx % 2 === 0 ? 'row' : 'col';
              transforms.push({ r: pt.r, c: pt.c, special: tile.special });
            }
          });
        } else if (other.special === 'bomb') {
          comboLabel = '彩虹炸弹连环爆！';
          bonusPoints = 1200;
          targets.forEach((pt) => {
            const tile = this.grid[pt.r][pt.c];
            if (tile) {
              tile.special = 'bomb';
              transforms.push({ r: pt.r, c: pt.c, special: 'bomb' });
            }
          });
        }

        vfx.push({
          type: 'rainbow-zap',
          fromR: rb.r,
          fromC: rb.c,
          color: targetAnimal >= 0 ? XM.ANIMALS[targetAnimal].color : '#facc15',
          targets,
        });

        // Expand any specials on affected targets (including newly transformed ones!)
        this._expandSpecialQueue(toClear, vfx, new Set([`${rb.r},${rb.c}`]));
        return { toClear, vfx, comboLabel, bonusPoints, transforms };
      }

      // Case 3: Stripe + Stripe => Cross beam!
      if (isStripe(s1) && isStripe(s2)) {
        addCell(r1, c1);
        addCell(r2, c2);
        for (let c = 0; c < this.cols; c++) addCell(r2, c);
        for (let r = 0; r < this.rows; r++) addCell(r, c2);
        vfx.push({ type: 'laser-row', r: r2, c: c2, color: '#38bdf8' });
        vfx.push({ type: 'laser-col', r: r2, c: c2, color: '#ff5c7c' });
        this._expandSpecialQueue(toClear, vfx, new Set([`${r1},${c1}`, `${r2},${c2}`]));
        return { toClear, vfx, comboLabel: '十字光束大消除！', bonusPoints: 500, transforms: [] };
      }

      // Case 4: Stripe + Bomb => Giant 3-row & 3-col mega cross!
      if ((isStripe(s1) && s2 === 'bomb') || (s1 === 'bomb' && isStripe(s2))) {
        addCell(r1, c1);
        addCell(r2, c2);
        for (let dr = -1; dr <= 1; dr++) {
          if (r2 + dr >= 0 && r2 + dr < this.rows) {
            for (let c = 0; c < this.cols; c++) addCell(r2 + dr, c);
            vfx.push({ type: 'laser-row', r: r2 + dr, c: c2, color: '#fbbf24' });
          }
        }
        for (let dc = -1; dc <= 1; dc++) {
          if (c2 + dc >= 0 && c2 + dc < this.cols) {
            for (let r = 0; r < this.rows; r++) addCell(r, c2 + dc);
            vfx.push({ type: 'laser-col', r: r2, c: c2 + dc, color: '#a855f7' });
          }
        }
        vfx.push({ type: 'bomb', r: r2, c: c2, radius: 2, color: '#f59e0b' });
        this._expandSpecialQueue(toClear, vfx, new Set([`${r1},${c1}`, `${r2},${c2}`]));
        return { toClear, vfx, comboLabel: '超级三倍巨型光束！', bonusPoints: 800, transforms: [] };
      }

      // Case 5: Bomb + Bomb => Mega 5x5 explosion!
      if (s1 === 'bomb' && s2 === 'bomb') {
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            addCell(r2 + dr, c2 + dc);
          }
        }
        vfx.push({ type: 'bomb', r: r2, c: c2, radius: 2.6, color: '#ff5c7c' });
        this._expandSpecialQueue(toClear, vfx, new Set([`${r1},${c1}`, `${r2},${c2}`]));
        return { toClear, vfx, comboLabel: '超级魔法核爆！', bonusPoints: 750, transforms: [] };
      }

      return null;
    }

    /**
     * Chain-trigger any special tiles inside `toClear`.
     */
    _expandSpecialQueue(toClear, vfx, alreadyTriggered = new Set()) {
      const queue = Array.from(toClear.values());
      let head = 0;
      const addCell = (r, c) => {
        if (!this.isActive(r, c) || !this.grid[r][c]) return;
        const key = `${r},${c}`;
        if (!toClear.has(key)) {
          const pt = { r, c };
          toClear.set(key, pt);
          queue.push(pt);
        }
      };

      while (head < queue.length) {
        const pt = queue[head++];
        const key = `${pt.r},${pt.c}`;
        if (alreadyTriggered.has(key)) continue;
        const tile = this.grid[pt.r][pt.c];
        if (!tile || !tile.special) continue;
        alreadyTriggered.add(key);

        const color = tile.animalId >= 0 ? XM.ANIMALS[tile.animalId].color : '#facc15';
        if (tile.special === 'row') {
          vfx.push({ type: 'laser-row', r: pt.r, c: pt.c, color });
          for (let c = 0; c < this.cols; c++) addCell(pt.r, c);
        } else if (tile.special === 'col') {
          vfx.push({ type: 'laser-col', r: pt.r, c: pt.c, color });
          for (let r = 0; r < this.rows; r++) addCell(r, pt.c);
        } else if (tile.special === 'bomb') {
          vfx.push({ type: 'bomb', r: pt.r, c: pt.c, radius: 1.5, color });
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              addCell(pt.r + dr, pt.c + dc);
            }
          }
        } else if (tile.special === 'rainbow') {
          // Pick most common animal on board
          const freq = new Array(this.animalCount).fill(0);
          for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
              const t = this.grid[r][c];
              if (t && t.animalId >= 0) freq[t.animalId]++;
            }
          }
          let bestAnimal = 0;
          for (let a = 1; a < freq.length; a++) {
            if (freq[a] > freq[bestAnimal]) bestAnimal = a;
          }
          const targets = [];
          for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
              const t = this.grid[r][c];
              if (t && t.animalId === bestAnimal) {
                targets.push({ r, c });
                addCell(r, c);
              }
            }
          }
          vfx.push({
            type: 'rainbow-zap',
            fromR: pt.r,
            fromC: pt.c,
            color: XM.ANIMALS[bestAnimal].color,
            targets,
          });
        }
      }
    }

    /**
     * Resolve current match groups into cleared cells, spawned specials, score, ice hits, and VFX.
     */
    resolveMatches(groups, comboIndex) {
      const toClear = new Map();
      const spawned = [];
      const spawnedKeySet = new Set();
      const vfx = [];

      groups.forEach((g) => {
        g.cells.forEach((pt) => toClear.set(`${pt.r},${pt.c}`, pt));
        if (g.createSpecial && g.anchor) {
          const aKey = `${g.anchor.r},${g.anchor.c}`;
          if (!spawnedKeySet.has(aKey)) {
            spawnedKeySet.add(aKey);
            spawned.push({
              r: g.anchor.r,
              c: g.anchor.c,
              animalId: g.createSpecial === 'rainbow' ? -1 : g.animalId,
              special: g.createSpecial,
            });
          }
        }
      });

      // Trigger existing specials inside matched cells
      this._expandSpecialQueue(toClear, vfx, new Set());

      // Actually apply clear + spawn + score + ice damage
      return this.applyClearStep(toClear, spawned, vfx, comboIndex, 0);
    }

    applyClearStep(toClearMap, spawnedList, vfxList, comboIndex, bonusPoints = 0) {
      const spawnedKeys = new Map();
      spawnedList.forEach((sp) => spawnedKeys.set(`${sp.r},${sp.c}`, sp));

      const clearedDetails = [];
      const iceHits = [];
      let basePoints = 0;

      toClearMap.forEach((pt, key) => {
        const tile = this.grid[pt.r][pt.c];
        if (!tile) return;

        // Track animal collection & score
        if (tile.animalId >= 0) {
          this.collectedAnimals[tile.animalId] = (this.collectedAnimals[tile.animalId] || 0) + 1;
        }
        basePoints += tile.special ? 120 : 60;

        // Hit ice under cell
        if (this.ice[pt.r][pt.c] > 0) {
          this.ice[pt.r][pt.c]--;
          basePoints += 90;
          const broken = this.ice[pt.r][pt.c] === 0;
          if (broken) this.iceCleared++;
          iceHits.push({ r: pt.r, c: pt.c, remaining: this.ice[pt.r][pt.c], broken });
        }

        if (spawnedKeys.has(key)) {
          // Replace tile in-place with newly forged special!
          const sp = spawnedKeys.get(key);
          const newTile = this.createTile(pt.r, pt.c, sp.animalId, sp.special);
          this.grid[pt.r][pt.c] = newTile;
        } else {
          clearedDetails.push({
            r: pt.r,
            c: pt.c,
            uid: tile.uid,
            animalId: tile.animalId,
            special: tile.special,
          });
          this.grid[pt.r][pt.c] = null;
        }
      });

      const comboMultiplier = 1 + (Math.max(1, comboIndex) - 1) * 0.45;
      const gainedScore = Math.round(basePoints * comboMultiplier + bonusPoints);
      this.score += gainedScore;

      return {
        cleared: clearedDetails,
        spawned: spawnedList,
        iceHits,
        vfx: vfxList,
        gainedScore,
      };
    }

    /**
     * Hammer prop: smash one tile directly (and crack 1 layer of ice if present).
     */
    useHammer(r, c) {
      if (!this.isActive(r, c) || !this.grid[r][c]) return null;
      const toClear = new Map();
      toClear.set(`${r},${c}`, { r, c });
      const vfx = [{ type: 'hammer', r, c, color: '#fbbf24' }];
      this._expandSpecialQueue(toClear, vfx, new Set());
      return this.applyClearStep(toClear, [], vfx, 1, 50);
    }

    /**
     * Drop tiles downward into empty active cells, and refill empty slots from above.
     */
    applyGravityAndRefill() {
      const movements = [];
      for (let c = 0; c < this.cols; c++) {
        // Collect existing tiles bottom-to-top
        const activeRows = [];
        for (let r = this.rows - 1; r >= 0; r--) {
          if (this.isActive(r, c)) activeRows.push(r);
        }

        const existing = [];
        for (const r of activeRows) {
          if (this.grid[r][c]) {
            existing.push(this.grid[r][c]);
            this.grid[r][c] = null;
          }
        }

        let idx = 0;
        let spawnDepth = 0;
        for (const targetR of activeRows) {
          if (idx < existing.length) {
            const tile = existing[idx++];
            const fromR = tile.r;
            tile.r = targetR;
            tile.c = c;
            tile.spawnOffset = 0;
            this.grid[targetR][c] = tile;
            if (fromR !== targetR) {
              movements.push({ uid: tile.uid, fromR, toR: targetR, c });
            }
          } else {
            spawnDepth++;
            const newTile = this.createTile(targetR, c, this.randomAnimal(), null);
            newTile.spawnOffset = spawnDepth;
            this.grid[targetR][c] = newTile;
            movements.push({ uid: newTile.uid, fromR: -spawnDepth, toR: targetR, c, isNew: true });
          }
        }
      }
      return movements;
    }

    /**
     * Find the highest-value valid move on the board (for Hint & Deadlock check).
     */
    findBestHint() {
      let best = null;
      let bestPriority = -1;

      const dirs = [[0, 1], [1, 0]];
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t1 = this.grid[r][c];
          if (!t1) continue;
          for (const [dr, dc] of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (!this.isActive(nr, nc)) continue;
            const t2 = this.grid[nr][nc];
            if (!t2) continue;

            if (this.isSpecialSwap(t1, t2)) {
              const prio = (t1.special === 'rainbow' || t2.special === 'rainbow') ? 100 : 80;
              if (prio > bestPriority) {
                bestPriority = prio;
                best = { a: { r, c }, b: { r: nr, c: nc } };
              }
              continue;
            }

            if (t1.animalId === t2.animalId) continue;
            this.swapInGrid(r, c, nr, nc);
            const matches = this.findMatches([{ r, c }, { r: nr, c: nc }]);
            this.swapInGrid(r, c, nr, nc);

            if (matches.length > 0) {
              let prio = 10;
              matches.forEach((m) => {
                prio += m.cells.length * 4;
                if (m.createSpecial === 'rainbow') prio += 60;
                else if (m.createSpecial === 'bomb') prio += 40;
                else if (m.createSpecial) prio += 25;
              });
              if (prio > bestPriority) {
                bestPriority = prio;
                best = { a: { r, c }, b: { r: nr, c: nc } };
              }
            }
          }
        }
      }
      return best;
    }

    /**
     * Shuffle normal tiles in-place until no pre-matches and at least one valid move exists.
     */
    shuffleBoard() {
      const slots = [];
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          if (t && t.special !== 'rainbow') {
            slots.push({ r, c, tile: t });
          }
        }
      }
      if (slots.length < 3) return false;

      for (let attempt = 0; attempt < 50; attempt++) {
        // Fisher-Yates shuffle on animalId (keep specials on their tiles or shuffle tiles cleanly)
        const tiles = slots.map((s) => s.tile);
        for (let i = tiles.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = tiles[i];
          tiles[i] = tiles[j];
          tiles[j] = tmp;
        }
        slots.forEach((s, i) => {
          const tile = tiles[i];
          tile.r = s.r;
          tile.c = s.c;
          this.grid[s.r][s.c] = tile;
        });

        if (this.findMatches().length === 0 && this.findBestHint() !== null) {
          return true;
        }
      }

      // Fallback: guarantee one clean 3-match setup without immediate match
      for (let i = 0; i < slots.length; i++) {
        slots[i].tile.animalId = (slots[i].r * 2 + slots[i].c) % this.animalCount;
      }
      if (slots.length >= 4 && this.isActive(0, 0) && this.isActive(0, 1) && this.isActive(0, 2) && this.isActive(1, 2)) {
        this.grid[0][0].animalId = 0;
        this.grid[0][1].animalId = 0;
        this.grid[0][2].animalId = 1;
        this.grid[1][2].animalId = 0;
      }
      return true;
    }

    getGoalProgress() {
      return this.level.goals.map((g) => {
        if (g.type === 'score') {
          return { ...g, current: this.score, done: this.score >= g.target };
        }
        if (g.type === 'ice') {
          return { ...g, current: this.iceCleared, target: this.totalIce, done: this.iceCleared >= this.totalIce };
        }
        if (g.type === 'animal') {
          const cur = this.collectedAnimals[g.animalId] || 0;
          return { ...g, current: cur, done: cur >= g.target };
        }
        return { ...g, current: this.score, done: false };
      });
    }

    isLevelWon() {
      if (this.level.isEndless) return false;
      const goals = this.getGoalProgress();
      return goals.length > 0 && goals.every((g) => g.done);
    }

    getStarsEarned() {
      const [s1, s2, s3] = this.level.starScores;
      if (this.score >= s3) return 3;
      if (this.score >= s2) return 2;
      if (this.score >= s1 || this.isLevelWon()) return 1;
      return 0;
    }
  }

  XM.Match3Engine = Match3Engine;
})(window);
