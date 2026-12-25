(() => {
  const FG = (window.FarmGame = window.FarmGame || {});

  const TILE = 16;
  const MAP_W = 34;
  const MAP_H = 22;

  // Warm hue-shifted anime palette (no pure black outlines!)
  const PAL = {
    outline: '#432b24',
    outlineSoft: '#634135',
    grass1: '#7fd16b',
    grass2: '#73c761',
    grass3: '#8edd76',
    grassShade: '#54a65a',
    grassDark: '#3f8a4c',
    dirtLight: '#ecc995',
    dirtMid: '#dcb07a',
    dirtEdge: '#c5925f',
    soilDry1: '#be8553',
    soilDry2: '#a66d40',
    soilWet1: '#744835',
    soilWet2: '#5c3728',
    water1: '#5bbbe2',
    water2: '#46a3cf',
    waterFoam: '#d9f6ff',
    waterDeep: '#378bb6',
    woodLight: '#c99362',
    woodMid: '#a06a42',
    woodDark: '#6e432b',
    cream: '#fbf1df',
    creamShade: '#e4d1b5',
    roofRed: '#df6b5b',
    roofRedDark: '#b84b40',
    roofRedLight: '#f3927d',
    roofBlue: '#639ec9',
    roofBlueDark: '#4478a1',
    roofBlueLight: '#8ec1e6',
    stoneLight: '#cfd5dc',
    stoneMid: '#9fa8b5',
    stoneDark: '#6f7787',
    gold: '#ffd659',
    goldDark: '#d69725',
  };

  // Crop definitions (gentle rules: never wither!)
  const CROPS = {
    radish: {
      id: 'radish',
      name: '小萝卜',
      seedName: '萝卜种子',
      seedPrice: 15,
      sellPrice: 32,
      growDays: 2,
      regrowDays: 0,
      maxHarvests: 1,
      edibleEnergy: 22,
      hayBonus: 0,
      desc: '2天成熟，新手破冰最快；可吃回体力 +22。',
    },
    wheat: {
      id: 'wheat',
      name: '黄金小麦',
      seedName: '小麦种子',
      seedPrice: 20,
      sellPrice: 42,
      growDays: 3,
      regrowDays: 0,
      maxHarvests: 1,
      edibleEnergy: 12,
      hayBonus: 2,
      desc: '3天成熟，收获附赠 2 份干草！也是小鸡最爱零食。',
      chickenSnack: true,
    },
    carrot: {
      id: 'carrot',
      name: '脆甜胡萝卜',
      seedName: '胡萝卜种子',
      seedPrice: 30,
      sellPrice: 68,
      growDays: 3,
      regrowDays: 0,
      maxHarvests: 1,
      edibleEnergy: 28,
      hayBonus: 0,
      desc: '3天成熟，小牛超爱零食！手喂大幅提升亲密与心情。',
      cowSnack: true,
    },
    tomato: {
      id: 'tomato',
      name: '多汁番茄',
      seedName: '番茄种子',
      seedPrice: 45,
      sellPrice: 48,
      growDays: 4,
      regrowDays: 2,
      maxHarvests: 3,
      edibleEnergy: 30,
      hayBonus: 0,
      desc: '4天首熟，之后每2天再生（共收3次），超省力。',
    },
    sunflower: {
      id: 'sunflower',
      name: '晴风太阳花',
      seedName: '太阳花种子',
      seedPrice: 65,
      sellPrice: 155,
      growDays: 5,
      regrowDays: 0,
      maxHarvests: 1,
      edibleEnergy: 0,
      hayBonus: 0,
      desc: '5天盛放，高价观赏花；喂小鸡会惊喜不断。',
      chickenSnack: true,
    },
  };

  // Product / Item metadata
  const ITEMS = {
    egg: { id: 'egg', name: '新鲜鸡蛋', sellPrice: 38, edibleEnergy: 25, desc: '小鸡每天清晨下的暖暖鸡蛋。' },
    golden_egg: { id: 'golden_egg', name: '金蛋', sellPrice: 120, edibleEnergy: 45, desc: '开心满心的小鸡偶尔产出的闪亮金蛋！' },
    milk: { id: 'milk', name: '鲜牛奶', sellPrice: 95, edibleEnergy: 38, desc: '温热香甜的牧场牛奶，可恢复体力或高价出售。' },
    golden_milk: { id: 'golden_milk', name: '特浓金奶', sellPrice: 210, edibleEnergy: 60, desc: '极高亲密小牛产出的奶香浓郁特等牛奶。' },
    fertilizer: { id: 'fertilizer', name: '有机肥', sellPrice: 10, desc: '动物掉落的天然肥料，撒到耕地催熟并升星！' },
    hay: { id: 'hay', name: '干草', sellPrice: 4, desc: '动物们的日常口粮，割野草或种小麦免费获得。' },
  };

  // Add crop products to ITEMS for unified bag/shipping handling
  for (const crop of Object.values(CROPS)) {
    ITEMS[crop.id] = {
      id: crop.id,
      name: crop.name,
      sellPrice: crop.sellPrice,
      edibleEnergy: crop.edibleEnergy,
      desc: crop.desc,
      isCrop: true,
      chickenSnack: !!crop.chickenSnack,
      cowSnack: !!crop.cowSnack,
    };
  }

  const QUALITY_MULT = [1.0, 1.3, 1.7];
  const QUALITY_LABEL = ['', '★', '★★'];
  const QUALITY_NAME = ['普通', '银星', '金星'];

  const ANIMALS = {
    chicken: {
      id: 'chicken',
      name: '小鸡',
      price: 120,
      growDays: 3,
      feedNeed: 1,
      product: 'egg',
      goldenProduct: 'golden_egg',
      fertEveryDays: 3,
      variants: [
        { id: 'white', label: '奶油白', weight: 50, body: '#fff8ec', shade: '#e5d4be', wing: '#f2e4d0' },
        { id: 'cream', label: '浅杏黄', weight: 35, body: '#ffdfa0', shade: '#e2b26d', wing: '#f5cb7d' },
        { id: 'caramel', label: '焦糖棕', weight: 15, body: '#d38a57', shade: '#9e5d38', wing: '#be7545' },
      ],
      defaultNames: ['团子', '布丁', '豆花', '栗子', '糯米', '年糕', '芝麻', '蛋卷'],
    },
    cow: {
      id: 'cow',
      name: '小牛',
      price: 380,
      growDays: 4,
      feedNeed: 2,
      product: 'milk',
      goldenProduct: 'golden_milk',
      fertEveryDays: 2,
      variants: [
        { id: 'holstein', label: '黑白荷斯坦', weight: 55, body: '#fff9f0', spot: '#4e3c38', shade: '#e0d1c3' },
        { id: 'milktea', label: '奶茶花斑', weight: 35, body: '#fff3e2', spot: '#c08253', shade: '#e2cdb5' },
        { id: 'strawberry', label: '草莓粉奶', weight: 10, body: '#ffe3e9', spot: '#ef96ad', shade: '#e5bcc7' },
      ],
      defaultNames: ['哞哞', '奶昔', '可可', '旺仔', '桃桃', '棉花'],
    },
  };

  const SEASONS = [
    { id: 'spring', name: '春', tint: 'rgba(255, 224, 232, 0.04)', grassShift: 0 },
    { id: 'summer', name: '夏', tint: 'rgba(255, 244, 180, 0.05)', grassShift: 1 },
    { id: 'autumn', name: '秋', tint: 'rgba(255, 190, 128, 0.11)', grassShift: 2 },
  ];

  const WEATHERS = {
    sunny: { id: 'sunny', name: '晴朗', chance: 0.65 },
    breeze: { id: 'breeze', name: '微风', chance: 0.20 },
    rain: { id: 'rain', name: '小雨', chance: 0.15 },
  };

  const GOALS = [
    { id: 'harvest_crop', title: '第一次丰收', desc: '收获任意 1 株成熟作物', reward: 40 },
    { id: 'pet_chicken', title: '摸摸小伙伴', desc: '抚摸任意 1 只小鸡或小牛', reward: 30 },
    { id: 'pick_egg', title: '暖暖鲜鸡蛋', desc: '捡到第 1 颗鸡蛋', reward: 50 },
    { id: 'ship_item', title: '第一笔进账', desc: '使用出货箱卖出任意农产品', reward: 60 },
    { id: 'adopt_cow', title: '迎来第一头小牛', desc: '在小卖部领养 1 头小牛', reward: 120 },
    { id: 'milk_cow', title: '牧场早安鲜奶', desc: '亲手挤到第 1 瓶牛奶', reward: 100 },
    { id: 'gold_quality', title: '星级牧场主', desc: '获得 1 份金星品质作物或蛋奶', reward: 150 },
    { id: 'full_farm', title: '热闹小牧场', desc: '同时拥有 ≥3 只小鸡和 ≥2 头小牛', reward: 300 },
  ];

  const SHOP_SUPPLIES = [
    { id: 'hay_pack', name: '干草补给 ×5', price: 35, desc: '立刻增加 5 份干草库存，雨天喂养无忧。', icon: 'hay' },
    { id: 'fert_pack', name: '有机肥 ×3', price: 65, desc: '催熟作物并提升星级品质。', icon: 'fertilizer' },
    { id: 'copper_can', name: '铜水壶升级', price: 320, desc: '容量 16 → 32，浇水一次覆盖 3 格！', icon: 'watering_can', unique: true },
    { id: 'coop_upgrade', name: '扩建鸡舍', price: 450, desc: '小鸡居住上限从 4 只提升至 8 只。', icon: 'chicken_white', unique: true },
    { id: 'barn_upgrade', name: '扩建牛棚', price: 650, desc: '小牛居住上限从 3 头提升至 6 头。', icon: 'cow_holstein', unique: true },
  ];

  const SHOP_DECORS = [
    { id: 'flower_bed', name: '小花坛', price: 40, desc: '会自动摆在农场小径旁，吸引更多蝴蝶。', icon: 'decor_flower' },
    { id: 'lantern', name: '暖光庭院灯', price: 60, desc: '夜晚自动亮起柔和暖光，陪萤火虫闪耀。', icon: 'decor_lantern' },
    { id: 'hay_bale', name: '圆滚干草垛', price: 50, desc: '装饰牧场角落，很有动画电影里的田园感。', icon: 'decor_haybale' },
  ];

  // Key map coordinates
  const BUILDINGS = {
    house: { x: 2, y: 2, w: 6, h: 4, doorX: 5, doorY: 6 },
    well: { x: 9, y: 4, w: 2, h: 2 },
    shipping: { x: 8, y: 7, w: 2, h: 1 },
    shop: { x: 25, y: 15, w: 4, h: 3, frontX: 26, frontY: 18 },
    coop: { x: 20, y: 2, w: 5, h: 3, doorX: 22, doorY: 5 },
    barn: { x: 26, y: 2, w: 6, h: 4, doorX: 29, doorY: 6 },
  };

  // Arable farm plot bounds
  const FARM_PLOT = { x: 3, y: 9, w: 12, h: 8 };
  // Pasture / animal roaming zone
  const PASTURE = { x: 19, y: 6, w: 13, h: 7 };

  FG.CONST = {
    TILE,
    MAP_W,
    MAP_H,
    PAL,
    CROPS,
    ITEMS,
    QUALITY_MULT,
    QUALITY_LABEL,
    QUALITY_NAME,
    ANIMALS,
    SEASONS,
    WEATHERS,
    GOALS,
    SHOP_SUPPLIES,
    SHOP_DECORS,
    BUILDINGS,
    FARM_PLOT,
    PASTURE,
    SAVE_KEY: 'sunny_pixel_farm_save_v1',
  };
})();
