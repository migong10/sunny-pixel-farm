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

  // 6 signature crops (no withering! distinct ecosystem roles)
  const CROPS = {
    radish: {
      id: 'radish',
      name: '小萝卜',
      shortName: '小萝卜',
      seedPrice: 15,
      sellPrice: 32,
      growDays: 2,
      regrowDays: 0,
      maxHarvests: 1,
      hayBonus: 0,
      desc: '2天成熟，新手首选；也可拿去炼成彩虹生长露。',
    },
    wheat: {
      id: 'wheat',
      name: '黄金小麦',
      shortName: '小麦',
      seedPrice: 20,
      sellPrice: 40,
      growDays: 3,
      regrowDays: 0,
      maxHarvests: 1,
      hayBonus: 2,
      chickenSnack: true,
      desc: '收获附赠2份干草！烤面包、太阳蛋吐司核心原料。',
    },
    carrot: {
      id: 'carrot',
      name: '脆甜胡萝卜',
      shortName: '胡萝卜',
      seedPrice: 28,
      sellPrice: 65,
      growDays: 3,
      regrowDays: 0,
      maxHarvests: 1,
      hayBonus: 0,
      cowSnack: true,
      desc: '小牛最爱零食，还能做心情小饼干。',
    },
    tomato: {
      id: 'tomato',
      name: '多汁番茄',
      shortName: '番茄',
      seedPrice: 42,
      sellPrice: 46,
      growDays: 4,
      regrowDays: 2,
      maxHarvests: 3,
      hayBonus: 0,
      desc: '4天首熟，每2天再生（共3次），订单常客。',
    },
    strawberry: {
      id: 'strawberry',
      name: '甜心草莓',
      shortName: '草莓',
      seedPrice: 55,
      sellPrice: 88,
      growDays: 4,
      regrowDays: 2,
      maxHarvests: 2,
      hayBonus: 0,
      desc: '高颜值浆果！与牛奶一起摇成草莓奶昔超赚钱。',
    },
    sunflower: {
      id: 'sunflower',
      name: '晴风太阳花',
      shortName: '太阳花',
      seedPrice: 65,
      sellPrice: 148,
      growDays: 5,
      regrowDays: 0,
      maxHarvests: 1,
      hayBonus: 0,
      chickenSnack: true,
      desc: '阳光代表花，制作顶级「晴风布丁」的灵魂配料！',
    },
  };

  // All tradable / craftable items
  const ITEMS = {
    egg: { id: 'egg', name: '新鲜鸡蛋', sellPrice: 38, category: 'produce', desc: '小鸡每天清晨下的暖暖鸡蛋，也可放孵化窝孵小鸡！' },
    golden_egg: { id: 'golden_egg', name: '金蛋', sellPrice: 120, category: 'produce', desc: '高亲密小鸡产出的闪亮金蛋。' },
    milk: { id: 'milk', name: '鲜牛奶', sellPrice: 92, category: 'produce', desc: '温热香甜的鲜牛奶，做奶昔和奶酪的宝藏。' },
    golden_milk: { id: 'golden_milk', name: '云朵星奶', sellPrice: 205, category: 'produce', desc: '满心小牛散发光环时产出的梦幻牛奶！' },
    hay: { id: 'hay', name: '干草', sellPrice: 4, category: 'supply', desc: '割野草或收小麦获得，用于喂食与堆肥。' },
    fertilizer: { id: 'fertilizer', name: '有机肥', sellPrice: 12, category: 'supply', desc: '动物掉落的天然养料，撒地升星。' },
    // Workshop dishes & magic goods
    bread: { id: 'bread', name: '香烤小面包', sellPrice: 108, category: 'dish', desc: '麦香松软的刚出炉小面包。' },
    egg_toast: { id: 'egg_toast', name: '太阳蛋吐司', sellPrice: 132, category: 'dish', desc: '早餐店爆款！酥脆吐司配流心煎蛋。' },
    cheese: { id: 'cheese', name: '醇香奶酪', sellPrice: 175, category: 'dish', desc: '奶油摇桶慢慢凝结出的金黄奶酪块。' },
    berry_shake: { id: 'berry_shake', name: '草莓奶昔', sellPrice: 285, category: 'dish', desc: '粉嘟嘟的动画感甜品，订单超高价！' },
    pudding: { id: 'pudding', name: '晴风布丁', sellPrice: 440, category: 'dish', desc: '招牌五星甜品，蛋香奶香与阳光花香完美融合。' },
    growth_dew: { id: 'growth_dew', name: '彩虹生长露', sellPrice: 25, category: 'magic', desc: '浇在任意未成熟作物上，立刻催熟 +1 阶段！' },
    happy_cookie: { id: 'happy_cookie', name: '心情小饼干', sellPrice: 30, category: 'magic', desc: '喂给任意小鸡或小牛，亲密 +25、心情立刻拉满！' },
  };

  for (const crop of Object.values(CROPS)) {
    ITEMS[crop.id] = {
      id: crop.id,
      name: crop.name,
      sellPrice: crop.sellPrice,
      category: 'crop',
      desc: crop.desc,
      isCrop: true,
      chickenSnack: !!crop.chickenSnack,
      cowSnack: !!crop.cowSnack,
    };
  }

  // 3 Animated Workshop Stations (real-time production in seconds!)
  const STATIONS = {
    skillet: { id: 'skillet', name: '暖心小炉', x: 11, y: 11, desc: '煎蛋吐司、烤面包、晴风布丁' },
    churn: { id: 'churn', name: '奶油摇桶', x: 13, y: 11, desc: '醇香奶酪、粉粉草莓奶昔' },
    compost: { id: 'compost', name: '奇趣堆肥', x: 15, y: 11, desc: '彩虹生长露、心情小饼干' },
  };

  const RECIPES = [
    { id: 'bread', station: 'skillet', output: 'bread', outCount: 1, duration: 10, inputs: { wheat: 2 }, unlockLevel: 1, desc: '2份小麦 → 松软香烤小面包' },
    { id: 'egg_toast', station: 'skillet', output: 'egg_toast', outCount: 1, duration: 12, inputs: { egg: 1, wheat: 1 }, unlockLevel: 1, desc: '鸡蛋 + 小麦 → 太阳蛋吐司' },
    { id: 'pudding', station: 'skillet', output: 'pudding', outCount: 1, duration: 18, inputs: { egg: 1, milk: 1, sunflower: 1 }, unlockLevel: 2, desc: '鸡蛋 + 牛奶 + 太阳花 → 招牌布丁' },
    { id: 'cheese', station: 'churn', output: 'cheese', outCount: 1, duration: 14, inputs: { milk: 1 }, unlockLevel: 1, desc: '1瓶牛奶 → 金黄醇香奶酪' },
    { id: 'berry_shake', station: 'churn', output: 'berry_shake', outCount: 1, duration: 16, inputs: { milk: 1, strawberry: 1 }, unlockLevel: 2, desc: '牛奶 + 草莓 → 草莓奶昔' },
    { id: 'growth_dew', station: 'compost', output: 'growth_dew', outCount: 1, duration: 8, inputs: { hay: 2, radish: 1 }, unlockLevel: 1, desc: '2干草 + 小萝卜 → 彩虹生长露' },
    { id: 'happy_cookie', station: 'compost', output: 'happy_cookie', outCount: 2, duration: 9, inputs: { wheat: 1, carrot: 1 }, unlockLevel: 1, desc: '小麦 + 胡萝卜 → 心情小饼干 ×2' },
  ];

  // Animal personalities (distinct animation & gameplay effects!)
  const PERSONALITIES = {
    clingy: { id: 'clingy', name: '粘人精', badge: 'pink', desc: '喜欢追着你跑，每天抚摸亲密额外 +4' },
    foodie: { id: 'foodie', name: '吃货王', badge: 'gold', desc: '吃饱饱时 30% 概率产出双份！' },
    curious: { id: 'curious', name: '好奇宝宝', badge: 'blue', desc: '闲逛时偶尔刨出种子或金币惊喜' },
    singer: { id: 'singer', name: '爱唱歌', badge: 'green', desc: '会哼小歌，给周围伙伴一起加心情' },
  };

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
        { id: 'white', label: '奶油白', weight: 45, body: '#fff8ec', shade: '#e5d4be', wing: '#f2e4d0' },
        { id: 'cream', label: '浅杏黄', weight: 35, body: '#ffdfa0', shade: '#e2b26d', wing: '#f5cb7d' },
        { id: 'caramel', label: '焦糖棕', weight: 20, body: '#d38a57', shade: '#9e5d38', wing: '#be7545' },
      ],
      defaultNames: ['团子', '布丁', '豆花', '栗子', '糯米', '年糕', '芝麻', '蛋卷'],
    },
    cow: {
      id: 'cow',
      name: '小牛',
      price: 360,
      growDays: 4,
      feedNeed: 2,
      product: 'milk',
      goldenProduct: 'golden_milk',
      fertEveryDays: 2,
      variants: [
        { id: 'holstein', label: '黑白荷斯坦', weight: 52, body: '#fff9f0', spot: '#4e3c38', shade: '#e0d1c3' },
        { id: 'milktea', label: '奶茶花斑', weight: 34, body: '#fff3e2', spot: '#c08253', shade: '#e2cdb5' },
        { id: 'strawberry', label: '草莓粉奶', weight: 14, body: '#ffe3e9', spot: '#ef96ad', shade: '#e5bcc7' },
      ],
      defaultNames: ['哞哞', '奶昔', '可可', '旺仔', '桃桃', '棉花'],
    },
  };

  // Farm reputation levels unlocked by 晴风徽章!
  const FARM_LEVELS = [
    { level: 1, badges: 0, title: '初春小农', perk: '解锁基础作物、小鸡领养与 3 座小工坊' },
    { level: 2, badges: 3, title: '暖风牧场主', perk: '解锁「草莓奶昔」「晴风布丁」配方 & 额外鸡牛位 +1' },
    { level: 3, badges: 7, title: '治愈烘焙家', perk: '订单金币额外 +15%，解锁「热闹集市」光环' },
    { level: 4, badges: 13, title: '星光庄园主', perk: '所有动物成长速度加快，稀有毛色孵化概率翻倍！' },
    { level: 5, badges: 22, title: '晴风传奇', perk: '获得「晴风小牧场荣誉金冠」，自由打造理想田园！' },
  ];

  // Dynamic cute visitor orders (instant delivery!)
  const ORDER_TEMPLATES = [
    { minLv: 1, customer: '晨光面包师', items: { radish: 2 }, gold: 85, badges: 1, bonusSeed: 'wheat' },
    { minLv: 1, customer: '小镇绘本家', items: { wheat: 2 }, gold: 105, badges: 1, bonusSeed: 'carrot' },
    { minLv: 1, customer: '云朵早餐车', items: { egg: 1, radish: 1 }, gold: 98, badges: 1, bonusSeed: 'radish' },
    { minLv: 1, customer: '森林野餐队', items: { bread: 1 }, gold: 145, badges: 1, bonusSeed: 'tomato' },
    { minLv: 1, customer: '早安咖啡馆', items: { egg_toast: 1 }, gold: 185, badges: 2, bonusSeed: 'strawberry' },
    { minLv: 1, customer: '牧场小邮差', items: { carrot: 2 }, gold: 165, badges: 1, bonusSeed: 'wheat' },
    { minLv: 1, customer: '山谷奶糖屋', items: { milk: 1, wheat: 1 }, gold: 195, badges: 2, bonusSeed: 'strawberry' },
    { minLv: 1, customer: '晴空茶话会', items: { cheese: 1 }, gold: 245, badges: 2, bonusSeed: 'sunflower' },
    { minLv: 2, customer: '蜜桃甜品铺', items: { berry_shake: 1 }, gold: 390, badges: 3, bonusSeed: 'sunflower' },
    { minLv: 2, customer: '花田杂货铺', items: { sunflower: 1, tomato: 1 }, gold: 265, badges: 2, bonusSeed: 'strawberry' },
    { minLv: 2, customer: '星夜观景台', items: { pudding: 1 }, gold: 610, badges: 4, bonusSeed: 'sunflower' },
  ];

  const QUALITY_MULT = [1.0, 1.3, 1.7];
  const QUALITY_LABEL = ['', '★', '★★'];
  const QUALITY_NAME = ['普通', '银星', '金星'];

  const SEASONS = [
    { id: 'spring', name: '春', tint: 'rgba(255, 224, 232, 0.04)' },
    { id: 'summer', name: '夏', tint: 'rgba(255, 244, 180, 0.05)' },
    { id: 'autumn', name: '秋', tint: 'rgba(255, 190, 128, 0.11)' },
  ];

  const WEATHERS = {
    sunny: { id: 'sunny', name: '晴朗', chance: 0.65 },
    breeze: { id: 'breeze', name: '微风', chance: 0.20 },
    rain: { id: 'rain', name: '小雨', chance: 0.15 },
  };

  const SHOP_SUPPLIES = [
    { id: 'sprinkler_item', name: '竹筒洒水器', price: 110, desc: '放在耕地里，每天清晨自动浇湿周围 3×3 九宫格！', icon: 'sprinkler' },
    { id: 'hay_pack', name: '干草补给 ×6', price: 32, desc: '补充 6 份干草，也可用来堆肥。', icon: 'hay' },
    { id: 'dew_pack', name: '彩虹生长露', price: 48, desc: '立刻催熟任意作物 +1 阶段，急单神器！', icon: 'growth_dew' },
    { id: 'cookie_pack', name: '心情小饼干 ×2', price: 45, desc: '喂小鸡小牛立刻拉满心情，提升双倍与金星产出。', icon: 'happy_cookie' },
    { id: 'coop_upgrade', name: '扩建鸡舍', price: 420, desc: '小鸡上限 +4 只，打造咕咕大合唱。', icon: 'chicken_white', unique: true },
    { id: 'barn_upgrade', name: '扩建牛棚', price: 620, desc: '小牛上限 +3 头，奶香满溢牧场！', icon: 'cow_holstein', unique: true },
  ];

  const SHOP_DECORS = [
    { id: 'flower_bed', name: '小花坛', price: 40, desc: '摆在小径旁，吸引更多蝴蝶与萤火虫。', icon: 'decor_flower' },
    { id: 'lantern', name: '暖光庭院灯', price: 60, desc: '夜晚自动亮起柔和暖光。', icon: 'decor_lantern' },
    { id: 'hay_bale', name: '圆滚干草垛', price: 50, desc: '牧场电影感布景必备。', icon: 'decor_haybale' },
  ];

  // Key map coordinates (reimagined as a living animated workshop farm!)
  const BUILDINGS = {
    house: { x: 2, y: 2, w: 6, h: 4, doorX: 5, doorY: 6 },
    orderBoard: { x: 9, y: 5, w: 2, h: 1 },
    incubator: { x: 20, y: 5, w: 1, h: 1 },
    bell: { x: 18, y: 7, w: 1, h: 1 },
    coop: { x: 20, y: 2, w: 5, h: 3, doorX: 22, doorY: 5 },
    barn: { x: 26, y: 2, w: 6, h: 4, doorX: 29, doorY: 6 },
    shop: { x: 25, y: 15, w: 4, h: 3, frontX: 26, frontY: 18 },
  };

  // Arable farm plot (left half, cozy & spacious)
  const FARM_PLOT = { x: 2, y: 9, w: 8, h: 8 };
  // Workshop courtyard sits right beside the farm plot (x=11..13, y=12..14)
  const PASTURE = { x: 19, y: 6, w: 13, h: 7 };

  FG.CONST = {
    TILE,
    MAP_W,
    MAP_H,
    PAL,
    CROPS,
    ITEMS,
    STATIONS,
    RECIPES,
    PERSONALITIES,
    ANIMALS,
    FARM_LEVELS,
    ORDER_TEMPLATES,
    QUALITY_MULT,
    QUALITY_LABEL,
    QUALITY_NAME,
    SEASONS,
    WEATHERS,
    SHOP_SUPPLIES,
    SHOP_DECORS,
    BUILDINGS,
    FARM_PLOT,
    PASTURE,
    SAVE_KEY: 'sunny_pixel_farm_save_v2',
  };
})();
