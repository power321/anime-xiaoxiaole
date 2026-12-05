(function (global) {
  'use strict';

  const XM = (global.XingMeng = global.XingMeng || {});

  XM.ANIMALS = [
    {
      id: 0,
      key: 'fox',
      name: '草莓小狐',
      color: '#ff5c7c',
      bg: 'linear-gradient(155deg, #fff1f4 0%, #ffd3de 100%)',
      border: '#ff8da5',
      shadow: 'rgba(255, 92, 124, 0.35)',
      img: 'assets/tile_fox.png',
    },
    {
      id: 1,
      key: 'chick',
      name: '柠檬小鸡',
      color: '#f59e0b',
      bg: 'linear-gradient(155deg, #fffdf0 0%, #fef08a 100%)',
      border: '#fbbf24',
      shadow: 'rgba(245, 158, 11, 0.35)',
      img: 'assets/tile_chick.png',
    },
    {
      id: 2,
      key: 'frog',
      name: '抹茶小蛙',
      color: '#22c55e',
      bg: 'linear-gradient(155deg, #f0fdf4 0%, #bbf7d0 100%)',
      border: '#4ade80',
      shadow: 'rgba(34, 197, 94, 0.35)',
      img: 'assets/tile_frog.png',
    },
    {
      id: 3,
      key: 'penguin',
      name: '蓝莓企鹅',
      color: '#0ea5e9',
      bg: 'linear-gradient(155deg, #f0f9ff 0%, #bae6fd 100%)',
      border: '#38bdf8',
      shadow: 'rgba(14, 165, 233, 0.35)',
      img: 'assets/tile_penguin.png',
    },
    {
      id: 4,
      key: 'bunny',
      name: '葡萄小兔',
      color: '#a855f7',
      bg: 'linear-gradient(155deg, #faf5ff 0%, #e9d5ff 100%)',
      border: '#c084fc',
      shadow: 'rgba(168, 85, 247, 0.35)',
      img: 'assets/tile_bunny.png',
    },
    {
      id: 5,
      key: 'bear',
      name: '可可小熊',
      color: '#b45309',
      bg: 'linear-gradient(155deg, #fffbeb 0%, #fde68a 100%)',
      border: '#d97706',
      shadow: 'rgba(180, 83, 9, 0.32)',
      img: 'assets/tile_bear.png',
    },
  ];

  XM.RAINBOW_IMG = 'assets/tile_rainbow_star.png';
  XM.MASCOT_IMG = 'assets/mascot_girl.png';

  // Helper to build layout / ice matrices cleanly
  function rectMask(rows, cols, holes) {
    const m = Array.from({ length: rows }, () => Array(cols).fill(1));
    (holes || []).forEach(([r, c]) => {
      if (m[r] && m[r][c] !== undefined) m[r][c] = 0;
    });
    return m;
  }

  function makeIce(rows, cols, coords) {
    const m = Array.from({ length: rows }, () => Array(cols).fill(0));
    (coords || []).forEach(([r, c, hp]) => {
      if (m[r] && m[r][c] !== undefined) m[r][c] = hp || 1;
    });
    return m;
  }

  function boxCoords(r1, r2, c1, c2, hp) {
    const out = [];
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        out.push([r, c, hp || 1]);
      }
    }
    return out;
  }

  XM.LEVELS = [
    {
      id: 1,
      title: '阳光草地',
      subtitle: '新手冒险第一站',
      rows: 7,
      cols: 7,
      animalCount: 4,
      moves: 18,
      starScores: [1200, 2400, 3800],
      goals: [{ type: 'score', target: 1200 }],
      mask: rectMask(7, 7),
      ice: makeIce(7, 7, []),
      presetSpecials: [],
      tip: '滑动或点击交换相邻小动物，3个连成一线即可消除！4连能变出炫酷光束哦～',
    },
    {
      id: 2,
      title: '果园派对',
      subtitle: '收集小动物伙伴',
      rows: 7,
      cols: 7,
      animalCount: 5,
      moves: 22,
      starScores: [2000, 3600, 5200],
      goals: [
        { type: 'animal', animalId: 0, target: 15 },
        { type: 'animal', animalId: 2, target: 15 },
      ],
      mask: rectMask(7, 7),
      ice: makeIce(7, 7, []),
      presetSpecials: [],
      tip: '看看上方的目标吧！多找 L 形和 T 形消除，可以合成超强魔法炸弹！',
    },
    {
      id: 3,
      title: '薄冰初融',
      subtitle: '融化晶莹小冰块',
      rows: 8,
      cols: 8,
      animalCount: 5,
      moves: 24,
      starScores: [2800, 4600, 6500],
      goals: [{ type: 'ice', target: 12 }],
      mask: rectMask(8, 8),
      ice: makeIce(8, 8, boxCoords(2, 5, 2, 4, 1)),
      presetSpecials: [],
      tip: '在带冰块的格子上完成消除，就能敲碎晶莹的薄冰啦！',
    },
    {
      id: 4,
      title: '云端花海',
      subtitle: '双目标趣味挑战',
      rows: 8,
      cols: 8,
      animalCount: 5,
      moves: 25,
      starScores: [3500, 5600, 7800],
      goals: [
        { type: 'ice', target: 16 },
        { type: 'animal', animalId: 3, target: 18 },
      ],
      mask: rectMask(8, 8),
      ice: makeIce(8, 8, boxCoords(2, 5, 2, 5, 1)),
      presetSpecials: [],
      tip: '把两个特效方块挨在一起互相交换，能触发超级合体大招哦！',
    },
    {
      id: 5,
      title: '彩虹魔法夜',
      subtitle: '6位伙伴齐登场',
      rows: 8,
      cols: 8,
      animalCount: 6,
      moves: 24,
      starScores: [4500, 7200, 10500],
      goals: [{ type: 'score', target: 4500 }],
      mask: rectMask(8, 8),
      ice: makeIce(8, 8, []),
      presetSpecials: [{ r: 3, c: 3, special: 'rainbow' }],
      tip: '可可小熊加入啦！试试把中间的【彩虹星灵】和旁边的小动物交换吧！',
    },
    {
      id: 6,
      title: '星光冰湖',
      subtitle: '挑战双层厚冰',
      rows: 8,
      cols: 8,
      animalCount: 6,
      moves: 28,
      starScores: [4600, 7200, 10000],
      goals: [{ type: 'ice', target: 20 }],
      mask: rectMask(8, 8),
      ice: makeIce(8, 8, [
        ...boxCoords(2, 5, 1, 6, 1).filter(([r, c]) => !(r >= 3 && r <= 4 && c >= 3 && c <= 4) && !(c === 1 && (r === 2 || r === 5)) && !(c === 6 && (r === 2 || r === 5))),
        [3, 3, 2],
        [3, 4, 2],
        [4, 3, 2],
        [4, 4, 2],
      ]),
      presetSpecials: [],
      tip: '亮闪闪的深蓝色冰块有两层，需要消除两次才能完全融化！',
    },
    {
      id: 7,
      title: '甜心小铺',
      subtitle: '三色甜品收集',
      rows: 8,
      cols: 8,
      animalCount: 6,
      moves: 28,
      starScores: [5000, 7800, 11000],
      goals: [
        { type: 'animal', animalId: 1, target: 20 },
        { type: 'animal', animalId: 4, target: 20 },
        { type: 'animal', animalId: 5, target: 16 },
      ],
      mask: rectMask(8, 8),
      ice: makeIce(8, 8, []),
      presetSpecials: [{ r: 4, c: 4, special: 'bomb' }],
      tip: '从棋盘下方开始消除，更容易引发连锁反应，分数涨得飞快！',
    },
    {
      id: 8,
      title: '风车山谷',
      subtitle: '创意造型棋盘',
      rows: 8,
      cols: 8,
      animalCount: 6,
      moves: 28,
      starScores: [5500, 8600, 12000],
      goals: [
        { type: 'ice', target: 20 },
        { type: 'animal', animalId: 0, target: 18 },
      ],
      mask: rectMask(8, 8, [
        [0, 0], [0, 7], [7, 0], [7, 7],
      ]),
      ice: makeIce(8, 8, [
        [1, 3, 1], [1, 4, 1],
        [2, 2, 1], [2, 3, 1], [2, 4, 1], [2, 5, 1],
        [3, 1, 1], [3, 2, 1], [3, 3, 2], [3, 4, 2], [3, 5, 1], [3, 6, 1],
        [4, 1, 1], [4, 2, 1], [4, 3, 2], [4, 4, 2], [4, 5, 1], [4, 6, 1],
        [5, 3, 1], [5, 4, 1],
      ]),
      presetSpecials: [],
      tip: '菱形冰块阵来袭！活用光束特效可以一口气破掉一整排冰块哦！',
    },
    {
      id: 9,
      title: '魔法学院',
      subtitle: '特效合体大演练',
      rows: 8,
      cols: 8,
      animalCount: 6,
      moves: 30,
      starScores: [6500, 9800, 13800],
      goals: [{ type: 'ice', target: 24 }],
      mask: rectMask(8, 8, [
        [0, 0], [0, 1], [1, 0],
        [0, 6], [0, 7], [1, 7],
        [6, 0], [7, 0], [7, 1],
        [6, 7], [7, 6], [7, 7],
      ]),
      ice: makeIce(8, 8, [
        ...boxCoords(2, 5, 2, 5, 1),
        [3, 3, 2], [3, 4, 2], [4, 3, 2], [4, 4, 2],
        [1, 3, 1], [1, 4, 1], [6, 3, 1], [6, 4, 1],
        [3, 1, 1], [4, 1, 1], [3, 6, 1], [4, 6, 1],
      ]),
      presetSpecials: [
        { r: 3, c: 2, special: 'row' },
        { r: 4, c: 5, special: 'col' },
      ],
      tip: '遇到难啃的角落冰块时，别忘了下方免费的【魔法小锤】道具哦！',
    },
    {
      id: 10,
      title: '星梦大冒险',
      subtitle: '终极王冠挑战',
      rows: 8,
      cols: 8,
      animalCount: 6,
      moves: 32,
      starScores: [8000, 12500, 17500],
      goals: [
        { type: 'ice', target: 26 },
        { type: 'animal', animalId: 0, target: 20 },
        { type: 'animal', animalId: 3, target: 20 },
      ],
      mask: rectMask(8, 8, [
        [0, 0], [0, 7], [7, 0], [7, 7],
      ]),
      ice: makeIce(8, 8, [
        [1, 2, 1], [1, 3, 1], [1, 4, 1], [1, 5, 1],
        [2, 1, 1], [2, 2, 1], [2, 3, 2], [2, 4, 2], [2, 5, 1], [2, 6, 1],
        [3, 1, 1], [3, 2, 2], [3, 3, 2], [3, 4, 2], [3, 5, 2], [3, 6, 1],
        [4, 1, 1], [4, 2, 2], [4, 3, 2], [4, 4, 2], [4, 5, 2], [4, 6, 1],
        [5, 2, 1], [5, 3, 1], [5, 4, 1], [5, 5, 1],
      ]),
      presetSpecials: [
        { r: 3, c: 3, special: 'rainbow' },
        { r: 3, c: 4, special: 'bomb' },
      ],
      tip: '终极关卡！开局把相邻的【彩虹星灵】和【魔法炸弹】交换，看满屏奇迹绽放吧！',
    },
  ];

  // Auto-sync ice targets to exact count of cells with ice > 0 so no level is impossible
  XM.LEVELS.forEach((lvl) => {
    let iceCount = 0;
    for (let r = 0; r < lvl.rows; r++) {
      for (let c = 0; c < lvl.cols; c++) {
        if (lvl.mask[r][c] && lvl.ice[r][c] > 0) iceCount++;
      }
    }
    lvl.goals.forEach((g) => {
      if (g.type === 'ice') g.target = iceCount;
    });
  });

  XM.ENDLESS_LEVEL = {
    id: 0,
    isEndless: true,
    title: '无尽云端乐园',
    subtitle: '轻松无限畅玩，没有步数限制',
    rows: 8,
    cols: 8,
    animalCount: 5,
    moves: 9999,
    starScores: [3000, 8000, 15000],
    goals: [{ type: 'endless' }],
    mask: rectMask(8, 8),
    ice: makeIce(8, 8, []),
    presetSpecials: [{ r: 3, c: 3, special: 'rainbow' }],
    tip: '这里没有步数限制，尽情享受连消和合成特效的快乐吧！',
  };

  XM.MASCOT_LINES = {
    welcome: [
      '欢迎来到星梦消消乐！选一关开始冒险吧～',
      '小动物们都在等你一起玩呢！',
    ],
    good: [
      '太棒啦！继续保持哦～',
      '漂亮的一消！小星星送给你！',
      '真聪明，一眼就发现啦！',
    ],
    combo: [
      '哇塞！超级连消，太厉害了！',
      '停不下来啦！天才小达人！',
      '绝妙神操作，全场欢呼！',
    ],
    special: [
      '合成魔法特效啦！快点引爆它！',
      '哇！闪闪发光的特效方块诞生了！',
    ],
    rainbow: [
      '传说中的彩虹星灵！快和旁边交换吧！',
      '五星大招出现！准备迎接满屏魔法！',
    ],
    lowMoves: [
      '还剩几步啦，加油冲刺一下！',
      '别着急，也可以用下面的免费小道具哦～',
    ],
    shuffle: [
      '没有可消的啦，星梦魔法帮你重新排阵！',
    ],
    win: [
      '耶！！闯关成功，你真是消消乐小天才！',
    ],
    lose: [
      '差一点点就成功啦！我们再来挑战一次吧～',
    ],
  };
})(window);
