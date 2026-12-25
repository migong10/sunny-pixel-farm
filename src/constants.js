(() => {
  const FG = (window.FarmGame = window.FarmGame || {});

  const TILE = 16;
  const MAP_W = 34;
  const MAP_H = 22;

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

  // 4 Original Town Characters
  const CHARACTERS = {
    maiya: { id: 'maiya', name: '麦芽', role: '面包坊学徒', color: '#ff9682' },
    oak: { id: 'oak', name: '老橡木', role: '退伍风车匠', color: '#d4a16a' },
    suzuran: { id: 'suzuran', name: '铃兰', role: '溪边花艺邮差', color: '#8acbf0' },
    captain: { id: 'captain', name: '团长', role: '橘猫旅商', color: '#f5b25b' },
  };

  // 7 Deterministic Wind Pages (《晴风四季风物谱》)
  const WIND_PAGES = [
    { id: 'page_1', num: 1, title: '露水嫩芽页', hint: '收获 3 种不同作物后发现' },
    { id: 'page_2', num: 2, title: '麦香烘烤页', hint: '完成 3 张麦芽的小食订单' },
    { id: 'page_3', num: 3, title: '咕咕早安页', hint: '在暖暖孵化窝成功孵出 1 只小鸡' },
    { id: 'page_4', num: 4, title: '哞哞星奶页', hint: '拥有亲密 ≥3 心的小牛并挤到牛奶' },
    { id: 'page_5', num: 5, title: '溪畔漂流页', hint: '在小溪木桥边垂钓/捞瓶累计 3 次' },
    { id: 'page_6', num: 6, title: '彩虹堆肥页', hint: '收获 2 次金星作物（可用有机肥催星）' },
    { id: 'page_7', num: 7, title: '晴风合奏页', hint: '在周末集市卖出累计 ≥260G 且同时拥有鸡和牛' },
  ];

  // Story Chapters (concise 3–4 anime lines each, unlocking real world changes!)
  const CHAPTERS = {
    prologue: {
      id: 'prologue',
      title: '序章 · 风车下的第一阵风',
      lines: [
        { speaker: 'maiya', text: '欢迎来到晴风小牧场！三年前梅雨季后，老风车卡住了，7 张《风物谱》也被吹散啦。' },
        { speaker: 'maiya', text: '不过别担心，小炉子还暖着，团子和布丁也一直在等你呢。' },
        { speaker: 'oak', text: '哼，只要你们把牧场热热闹闹养起来，我这把老骨头随时帮你们修风车扇叶！' },
      ],
    },
    ch1: {
      id: 'ch1',
      title: '第一章 · 苏醒的第一缕风',
      perk: '大风车开始缓缓晃动！解锁自由「布置模式」(F)',
      lines: [
        { speaker: 'oak', text: '哎呀，订单的麦香飘到半山腰了！看来你不是三分钟热度的小家伙。' },
        { speaker: 'oak', text: '喏，这张「自由布置图纸」拿去吧，洒水器和小花坛想摆哪儿就摆哪儿，随时也能收回来。' },
        { speaker: 'maiya', text: '风车叶子刚才好像轻轻动了一下呢！继续收集风物谱吧～' },
      ],
    },
    ch2: {
      id: 'ch2',
      title: '第二章 · 咕咕与哞哞的约定',
      perk: '解锁「小牛暖草窝」（免费孕育小牛犊）！',
      lines: [
        { speaker: 'suzuran', text: '听见咯，牧场里又多了「哞～」的声音，像极了小时候大家在干草垛上喝热牛奶的日子。' },
        { speaker: 'oak', text: '我连夜在牛棚边搭了个「小牛暖草窝」，成年牛够两头时放块小饼干就能迎来小牛犊！' },
        { speaker: 'captain', text: '喵呜！每逢第 7、14、21 天我会推着小摊车来桥头开「晴风周末集市」，记得带好甜品来喵！' },
      ],
    },
    ch3: {
      id: 'ch3',
      title: '第三章 · 溪水带回的信笺',
      perk: '料理自用「暖心 Buff」时间 ×1.5！',
      lines: [
        { speaker: 'suzuran', text: '我把飘来的玻璃瓶全拼起来啦——旧点心师说，风车缺的不是风，是全镇人的笑声与暖香。' },
        { speaker: 'maiya', text: '原来如此！那我们做的每一块面包和布丁，真的能把晴风叫回来呀！' },
      ],
    },
    ch4: {
      id: 'ch4',
      title: '第四章 · 麦香与星光甜点',
      perk: '大风车即将完全重启！再集齐 7 张残页即可举办茶话会！',
      lines: [
        { speaker: 'maiya', text: '天哪……这口晴风布丁，就是师傅当年烤的那种会发光的味道！！' },
        { speaker: 'oak', text: '好好好！老头子我这就把最后一片风车翼钉稳，等着办一场全镇茶话会！' },
      ],
    },
    finale: {
      id: 'finale',
      title: '终章 · 晴风丰收茶话会',
      perk: '大风车永久欢快转动！解锁「晴风荣誉金冠」与无限自由季！',
      lines: [
        { speaker: 'oak', text: '呼啦啦——转起来啦！三年没听过这么精神的风声了！' },
        { speaker: 'suzuran', text: '花瓣都跟着麦香飞起来了呢，谢谢你把温柔带回晴风镇。' },
        { speaker: 'captain', text: '干杯喵！以后牧场永远属于你，想装修、想收集全毛色还是逛集市都随心所欲吧～' },
      ],
    },
  };

  // 5 Creek Drift Bottle Letters (warm anime mini stories!)
  const BOTTLES = [
    { id: 'b1', title: '三年前的雨天纸条', text: '「今天雨下得好大，风车停了。我把草莓酱配方藏进晴风罐里，等下一个晴天的人打开。」' },
    { id: 'b2', title: '旧点心师的备忘', text: '「鸡蛋要挑会跟着人跑的小鸡下的，牛奶要挤带星光的——点心吃的其实是心意。」' },
    { id: 'b3', title: '橘猫的潦草涂鸦', text: '「喵！桥头风景最好，下次带两条小鱼干来，我用稀有彩蛋跟你换！」' },
    { id: 'b4', title: '铃兰的干花书签', text: '「秋天的太阳花晒干夹在书页里，来年春天还会闻到阳光的味道。」' },
    { id: 'b5', title: '写给未来牧场主', text: '「如果你捡到这封信，说明晴风又吹起来了。祝你每天都被毛茸茸的小家伙包围。」' },
  ];

  // 6 Crops
  const CROPS = {
    radish: { id: 'radish', name: '小萝卜', shortName: '小萝卜', seedPrice: 15, sellPrice: 32, growDays: 2, regrowDays: 0, maxHarvests: 1, hayBonus: 0, desc: '2天成熟，破冰最快；也可炼彩虹生长露。' },
    wheat: { id: 'wheat', name: '黄金小麦', shortName: '小麦', seedPrice: 20, sellPrice: 40, growDays: 3, regrowDays: 0, maxHarvests: 1, hayBonus: 2, chickenSnack: true, desc: '附赠2份干草！烤面包与吐司核心原料。' },
    carrot: { id: 'carrot', name: '脆甜胡萝卜', shortName: '胡萝卜', seedPrice: 28, sellPrice: 65, growDays: 3, regrowDays: 0, maxHarvests: 1, hayBonus: 0, cowSnack: true, desc: '小牛最爱零食，还能做心情小饼干。' },
    tomato: { id: 'tomato', name: '多汁番茄', shortName: '番茄', seedPrice: 42, sellPrice: 46, growDays: 4, regrowDays: 2, maxHarvests: 3, hayBonus: 0, desc: '4天首熟，每2天再生（共3次）。' },
    strawberry: { id: 'strawberry', name: '甜心草莓', shortName: '草莓', seedPrice: 55, sellPrice: 88, growDays: 4, regrowDays: 2, maxHarvests: 2, hayBonus: 0, desc: '粉甜浆果，与牛奶摇出草莓奶昔！' },
    sunflower: { id: 'sunflower', name: '晴风太阳花', shortName: '太阳花', seedPrice: 65, sellPrice: 148, growDays: 5, regrowDays: 0, maxHarvests: 1, hayBonus: 0, chickenSnack: true, desc: '招牌「晴风布丁」灵魂配料！' },
  };

  // All items (including buff info for dishes!)
  const ITEMS = {
    egg: { id: 'egg', name: '新鲜鸡蛋', sellPrice: 38, category: 'produce', desc: '可放孵化窝孵小鸡，或做太阳蛋吐司。' },
    golden_egg: { id: 'golden_egg', name: '金蛋', sellPrice: 120, category: 'produce', aliasOf: 'egg', desc: '可替代普通鸡蛋做料理/交单（1.5× 收益！）。' },
    milk: { id: 'milk', name: '鲜牛奶', sellPrice: 92, category: 'produce', desc: '制作奶酪、草莓奶昔、布丁核心原料。' },
    golden_milk: { id: 'golden_milk', name: '云朵星奶', sellPrice: 205, category: 'produce', aliasOf: 'milk', desc: '可替代普通牛奶做料理/交单（1.5× 收益！）。' },
    hay: { id: 'hay', name: '干草', sellPrice: 4, category: 'supply', desc: '喂食动物与堆肥原料。' },
    fertilizer: { id: 'fertilizer', name: '有机肥', sellPrice: 12, category: 'supply', desc: '撒到耕地催熟并升金星，也可进堆肥桶！' },
    fish: { id: 'fish', name: '小溪金鱼', sellPrice: 55, category: 'creek', desc: '小溪木桥边钓上的亮晶晶小金鱼。' },
    shell: { id: 'shell', name: '彩虹河贝', sellPrice: 75, category: 'creek', desc: '泛着柔光的溪边贝壳，团长超喜欢！' },
    // Dishes with real self-use Buffs!
    bread: { id: 'bread', name: '香烤小面包', sellPrice: 108, category: 'dish', buff: { kind: 'speed', name: '轻快脚步', dur: 60 }, desc: '品尝得「轻快脚步」移速+25%（60s）。' },
    egg_toast: { id: 'egg_toast', name: '太阳蛋吐司', sellPrice: 132, category: 'dish', buff: { kind: 'speed', name: '元气冲刺', dur: 90 }, desc: '品尝得「元气冲刺」移速+25%（90s）。' },
    cheese: { id: 'cheese', name: '醇香奶酪', sellPrice: 175, category: 'dish', buff: { kind: 'bond', name: '牧场好人缘', dur: 180 }, desc: '品尝得「牧场好人缘」抚摸亲密额外+6。' },
    berry_shake: { id: 'berry_shake', name: '草莓奶昔', sellPrice: 285, category: 'dish', buff: { kind: 'bond', name: '甜甜万人迷', dur: 240 }, desc: '品尝得「甜甜万人迷」抚摸亲密额外+8。' },
    pudding: { id: 'pudding', name: '晴风布丁', sellPrice: 440, category: 'dish', buff: { kind: 'luck', name: '阳光幸运', dur: 300 }, desc: '品尝得「阳光幸运」采收/垂钓双倍概率↑！' },
    growth_dew: { id: 'growth_dew', name: '彩虹生长露', sellPrice: 25, category: 'magic', desc: '滴在作物上立刻长 +1 阶段！' },
    happy_cookie: { id: 'happy_cookie', name: '心情小饼干', sellPrice: 30, category: 'magic', desc: '喂动物亲密+25心情拉满，也能用于小牛暖草窝！' },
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

  const STATIONS = {
    skillet: { id: 'skillet', name: '暖心小炉', x: 11, y: 11, desc: '面包、太阳蛋吐司、晴风布丁' },
    churn: { id: 'churn', name: '奶油摇桶', x: 13, y: 11, desc: '醇香奶酪、粉粉草莓奶昔' },
    compost: { id: 'compost', name: '奇趣堆肥', x: 15, y: 11, desc: '有机肥/干草 → 彩虹生长露 & 小饼干' },
  };

  const RECIPES = [
    { id: 'bread', station: 'skillet', output: 'bread', outCount: 1, duration: 10, inputs: { wheat: 2 }, unlockLevel: 1 },
    { id: 'egg_toast', station: 'skillet', output: 'egg_toast', outCount: 1, duration: 12, inputs: { egg: 1, wheat: 1 }, unlockLevel: 1 },
    { id: 'pudding', station: 'skillet', output: 'pudding', outCount: 1, duration: 18, inputs: { egg: 1, milk: 1, sunflower: 1 }, unlockLevel: 2 },
    { id: 'cheese', station: 'churn', output: 'cheese', outCount: 1, duration: 14, inputs: { milk: 1 }, unlockLevel: 1 },
    { id: 'berry_shake', station: 'churn', output: 'berry_shake', outCount: 1, duration: 16, inputs: { milk: 1, strawberry: 1 }, unlockLevel: 2 },
    { id: 'growth_dew_fert', station: 'compost', output: 'growth_dew', outCount: 1, duration: 7, inputs: { fertilizer: 1, hay: 1 }, unlockLevel: 1 },
    { id: 'growth_dew', station: 'compost', output: 'growth_dew', outCount: 1, duration: 8, inputs: { hay: 2, radish: 1 }, unlockLevel: 1 },
    { id: 'happy_cookie', station: 'compost', output: 'happy_cookie', outCount: 2, duration: 9, inputs: { wheat: 1, carrot: 1 }, unlockLevel: 1 },
  ];

  const PERSONALITIES = {
    clingy: { id: 'clingy', name: '粘人精', badge: 'pink', desc: '喜欢追着你跑，每天抚摸亲密额外 +4' },
    foodie: { id: 'foodie', name: '吃货王', badge: 'gold', desc: '吃饱时 30% 概率产出双份！' },
    curious: { id: 'curious', name: '好奇宝宝', badge: 'blue', desc: '闲逛时偶尔刨出金币或种子惊喜' },
    singer: { id: 'singer', name: '爱唱歌', badge: 'green', desc: '冒音符安抚周围伙伴一起加心情' },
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

  const FARM_LEVELS = [
    { level: 1, badges: 0, title: '初春小农', perk: '解锁基础作物、小鸡领养与 3 座小工坊' },
    { level: 2, badges: 3, title: '暖风牧场主', perk: '解锁「草莓奶昔」「晴风布丁」& 额外鸡牛位 +1' },
    { level: 3, badges: 7, title: '治愈烘焙家', perk: '订单金币 +15%，料理 Buff 更强' },
    { level: 4, badges: 13, title: '星光庄园主', perk: '动物成长翻倍，稀有毛色孵化概率翻倍！' },
    { level: 5, badges: 22, title: '晴风传奇', perk: '牧场全能荣誉达成，畅玩晴风自由季！' },
  ];

  // Dynamic unlock-aware order templates (NO impossible milk/cheese on Day 1!)
  const ORDER_TEMPLATES = [
    { minLv: 1, req: [], customer: '麦芽 · 晨光面包', items: { radish: 2 }, gold: 88, badges: 1, bonusSeed: 'wheat' },
    { minLv: 1, req: [], customer: '麦芽 · 小麦袋子', items: { wheat: 2 }, gold: 108, badges: 1, bonusSeed: 'carrot' },
    { minLv: 1, req: [], customer: '云朵早餐车', items: { egg: 1, radish: 1 }, gold: 102, badges: 1, bonusSeed: 'radish' },
    { minLv: 1, req: [], customer: '森林野餐队', items: { bread: 1 }, gold: 148, badges: 1, bonusSeed: 'tomato' },
    { minLv: 1, req: [], customer: '早安咖啡馆', items: { egg_toast: 1 }, gold: 188, badges: 2, bonusSeed: 'strawberry' },
    { minLv: 1, req: [], customer: '牧场小邮差', items: { carrot: 2 }, gold: 168, badges: 1, bonusSeed: 'wheat' },
    { minLv: 1, req: ['fish'], customer: '团长 · 桥头野餐', items: { fish: 1, bread: 1 }, gold: 178, badges: 1, bonusSeed: 'strawberry' },
    { minLv: 1, req: ['adultCow'], customer: '山谷奶糖屋', items: { milk: 1, wheat: 1 }, gold: 198, badges: 2, bonusSeed: 'strawberry' },
    { minLv: 1, req: ['adultCow'], customer: '晴空茶话会', items: { cheese: 1 }, gold: 248, badges: 2, bonusSeed: 'sunflower' },
    { minLv: 2, req: ['adultCow'], customer: '蜜桃甜品铺', items: { berry_shake: 1 }, gold: 395, badges: 3, bonusSeed: 'sunflower' },
    { minLv: 2, req: [], customer: '铃兰 · 花田茶礼', items: { sunflower: 1, tomato: 1 }, gold: 268, badges: 2, bonusSeed: 'strawberry' },
    { minLv: 2, req: ['adultCow'], customer: '星夜观景台', items: { pudding: 1 }, gold: 620, badges: 4, bonusSeed: 'sunflower' },
  ];

  const SHOP_SUPPLIES = [
    { id: 'sprinkler_item', name: '竹筒洒水器', price: 110, desc: '放在耕作区，每天清晨自动浇湿 3×3 九宫格（可随时收回）。', icon: 'sprinkler' },
    { id: 'hay_pack', name: '干草补给 ×6', price: 32, desc: '补充 6 份干草，喂养与堆肥两用。', icon: 'hay' },
    { id: 'fert_pack', name: '有机肥 ×3', price: 36, desc: '撒到耕地催熟并保底升星！', icon: 'fertilizer' },
    { id: 'dew_pack', name: '彩虹生长露', price: 48, desc: '立刻催熟任意作物 +1 阶段。', icon: 'growth_dew' },
    { id: 'cookie_pack', name: '心情小饼干 ×2', price: 45, desc: '喂动物心情拉满，也能放进小牛暖草窝孕育小牛犊！', icon: 'happy_cookie' },
    { id: 'coop_upgrade', name: '扩建鸡舍', price: 420, desc: '小鸡上限 +4 只。', icon: 'chicken_white', unique: true },
    { id: 'barn_upgrade', name: '扩建牛棚', price: 620, desc: '小牛上限 +3 头。', icon: 'cow_holstein', unique: true },
  ];

  const SHOP_DECORS = [
    { id: 'flower_bed', name: '小花坛', price: 40, desc: '购入后进入背包，用「布置」自由摆放！', icon: 'decor_flower' },
    { id: 'lantern', name: '暖光庭院灯', price: 60, desc: '夜晚自动亮起暖光。', icon: 'decor_lantern' },
    { id: 'hay_bale', name: '圆滚干草垛', price: 50, desc: '田园电影感干草垛。', icon: 'decor_haybale' },
    { id: 'picnic_mat', name: '野餐格子垫', price: 85, desc: '红白野餐布，和朋友来场草坪茶话会。', icon: 'decor_picnic' },
    { id: 'bench', name: '原木小长椅', price: 95, desc: '小溪边赏风景必备长椅。', icon: 'decor_bench' },
    { id: 'sakura_pot', name: '樱花小盆栽', price: 120, desc: '粉嘟嘟的春日限定盆景！', icon: 'decor_sakura' },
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
    sunny: { id: 'sunny', name: '晴朗', chance: 0.62 },
    breeze: { id: 'breeze', name: '微风', chance: 0.22 },
    rain: { id: 'rain', name: '小雨', chance: 0.16 },
  };

  // Key map coordinates (with towering Windmill, Egg Basket, Calf Nest, Creek Fishing!)
  const BUILDINGS = {
    house: { x: 2, y: 2, w: 6, h: 4, doorX: 5, doorY: 6 },
    orderBoard: { x: 9, y: 5, w: 2, h: 1 },
    windmill: { x: 13, y: 2, w: 4, h: 3 },
    coop: { x: 20, y: 2, w: 5, h: 3, doorX: 22, doorY: 5 },
    barn: { x: 26, y: 2, w: 6, h: 4, doorX: 29, doorY: 6 },
    incubator: { x: 20, y: 5, w: 1, h: 1 },
    eggBasket: { x: 24, y: 5, w: 1, h: 1 },
    calfNest: { x: 26, y: 6, w: 2, h: 1 },
    bell: { x: 18, y: 7, w: 1, h: 1 },
    shop: { x: 25, y: 15, w: 4, h: 3, frontX: 26, frontY: 18 },
    marketCart: { x: 19, y: 15, w: 3, h: 2 }, // Active on Weekend Market days (day % 7 === 0)!
  };

  const FARM_PLOT = { x: 2, y: 9, w: 8, h: 8 };
  const PASTURE = { x: 19, y: 6, w: 13, h: 7 };

  FG.CONST = {
    TILE, MAP_W, MAP_H, PAL,
    CHARACTERS, WIND_PAGES, CHAPTERS, BOTTLES,
    CROPS, ITEMS, STATIONS, RECIPES, PERSONALITIES, ANIMALS,
    FARM_LEVELS, ORDER_TEMPLATES, SHOP_SUPPLIES, SHOP_DECORS,
    QUALITY_MULT, QUALITY_LABEL, QUALITY_NAME, SEASONS, WEATHERS,
    BUILDINGS, FARM_PLOT, PASTURE,
    SAVE_KEY: 'sunny_pixel_farm_save_v3',
  };
})();
