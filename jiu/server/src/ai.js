'use strict';
const crypto = require('crypto');
const dbmod = require('./db');

const KNOWLEDGE = [
  {
    id: 'kb-cpr', title: '成人心肺复苏', icon: '🫀', category: '基础急救', severity: 'critical',
    keywords: ['没有呼吸', '无呼吸', '倒地', '昏迷', '心脏骤停', '心肺复苏', 'cpr', '无反应', '不省人事'],
    summary: '患者无反应且无正常呼吸时，应立即拨打 120 并开始胸外按压。',
    steps: [
      '确认现场安全，拍打双肩并大声呼唤，判断意识。',
      '观察胸廓起伏 5–10 秒，判断是否无正常呼吸。',
      '立即拨打 120，请人取 AED，并开始胸外按压。',
      '双手交叠置于两乳头连线中点，垂直下压 5–6 厘米，频率 100–120 次/分。',
      '每 30 次按压配合 2 次人工呼吸，持续到救援到达或患者恢复呼吸。'
    ],
    warning: '不要给无意识患者喂水或药物；如现场不安全，先转移到安全区域。'
  },
  {
    id: 'kb-choke', title: '气道异物梗阻', icon: '🫁', category: '意外伤害', severity: 'critical',
    keywords: ['噎住', '卡住', '异物', '窒息', '不能说话', '呼吸困难', '呛'],
    summary: '患者无法说话、咳嗽无力或面色发绀时，立即进行背部拍击与腹部冲击。',
    steps: [
      '鼓励仍能咳嗽的患者用力咳嗽。',
      '让患者身体前倾，用手掌根部在其两肩胛骨之间拍击 5 次。',
      '无效时站到患者身后，双手环抱其腰部，快速向内向上冲击 5 次。',
      '交替进行背部拍击与腹部冲击，直到异物排出。',
      '患者失去意识时立即拨打 120 并开始心肺复苏。'
    ],
    warning: '一岁以下婴儿禁止腹部冲击，应采用背部拍击与胸部按压。'
  },
  {
    id: 'kb-bleed', title: '外伤大出血', icon: '🩸', category: '意外伤害', severity: 'critical',
    keywords: ['出血', '流血', '割伤', '伤口', '止血', '血止不住'],
    summary: '直接压迫是最有效的止血方法，四肢大出血可使用止血带。',
    steps: [
      '做好防护，避免直接接触血液。',
      '用无菌敷料或干净布料持续压迫伤口 5–10 分钟。',
      '出血不止时在敷料上叠加加压包扎，不要反复揭开。',
      '四肢大出血可使用止血带，并记录使用时间。',
      '尽快送医，注意观察伤者面色与意识。'
    ],
    warning: '不要使用铁丝、绳索直接勒紧皮肤；止血带需记录时间并尽快就医。'
  },
  {
    id: 'kb-burn', title: '烧烫伤处理', icon: '🔥', category: '意外伤害', severity: 'warning',
    keywords: ['烫伤', '烧伤', '开水', '火', '起泡', '灼伤'],
    summary: '尽快用流动冷水冲洗伤处 15–20 分钟，不要涂抹牙膏或酱油。',
    steps: [
      '迅速脱离热源，用流动冷水持续冲洗 15–20 分钟。',
      '小心去除伤处附近衣物与饰品，粘连处不要强行撕扯。',
      '用干净敷料或保鲜膜覆盖创面。',
      '不要挑破水泡，不要涂抹牙膏、酱油等。',
      '大面积、面部或呼吸道烧伤立即拨打 120。'
    ],
    warning: '不要使用冰块直接冰敷，以免造成冻伤。'
  },
  {
    id: 'kb-fracture', title: '骨折与扭伤', icon: '🦴', category: '意外伤害', severity: 'warning',
    keywords: ['骨折', '扭伤', '摔伤', '骨头', '不能动', '肿胀'],
    summary: '怀疑骨折时先固定再搬运，固定范围需超过上下两个关节。',
    steps: [
      '不要随意搬动伤肢，先进行固定。',
      '用木板、硬纸板等固定，范围超过骨折上下两个关节。',
      '固定处垫软物，松紧以能插入一指为宜。',
      '扭伤后 48 小时内休息、冰敷、加压、抬高。',
      '开放性骨折用干净敷料覆盖伤口并立即拨打 120。'
    ],
    warning: '不要尝试自行复位骨折，以免加重血管神经损伤。'
  },
  {
    id: 'kb-faint', title: '晕厥与低血糖', icon: '😵', category: '内科急症', severity: 'warning',
    keywords: ['晕倒', '头晕', '低血糖', '冒冷汗', '心慌', '眼前发黑'],
    summary: '意识清醒的低血糖患者可补充含糖食物；意识不清时立即呼叫 120。',
    steps: [
      '让患者平卧并抬高双腿，保持环境通风。',
      '意识清醒且能吞咽时，给予糖水、糖果等含糖食物。',
      '松解衣领，观察呼吸与意识变化。',
      '意识不清或无法吞咽时，不要喂食，立即拨打 120。',
      '持续监测呼吸，必要时开始心肺复苏。'
    ],
    warning: '糖尿病患者出现意识障碍时不要强行喂糖，需专业评估。'
  },
  {
    id: 'kb-stroke', title: '脑卒中识别', icon: '🧠', category: '内科急症', severity: 'critical',
    keywords: ['中风', '卒中', '嘴歪', '说话不清', '半边', '肢体无力', '面瘫'],
    summary: '出现口角歪斜、手臂无力、言语不清任一症状，立即拨打 120。',
    steps: [
      '让患者保持安静，平卧或侧卧，头部略高。',
      '记录症状出现的时间，这对溶栓治疗非常关键。',
      '不要给患者进食、喝水或服用降压药。',
      '解开衣领，保持呼吸道通畅。',
      '立即拨打 120，尽快送往有卒中救治能力的医院。'
    ],
    warning: '脑卒中救治争分夺秒，不要等待症状自行缓解。'
  },
  {
    id: 'kb-seizure', title: '癫痫发作', icon: '⚡', category: '内科急症', severity: 'warning',
    keywords: ['抽搐', '癫痫', '口吐白沫', '翻白眼', '抽风'],
    summary: '保护患者免受二次伤害，不要强行按压肢体或往嘴里塞东西。',
    steps: [
      '移开周围尖锐、坚硬物品，给患者留出空间。',
      '在患者头下垫软物，解开衣领。',
      '将患者侧卧，防止呕吐物误吸。',
      '记录发作持续时间，不要强行按压肢体。',
      '发作超过 5 分钟或反复发作时立即拨打 120。'
    ],
    warning: '不要往患者口中塞入任何物品，也不要强行喂水。'
  },
  {
    id: 'kb-allergy', title: '严重过敏反应', icon: '⚠️', category: '内科急症', severity: 'critical',
    keywords: ['过敏', '皮疹', '荨麻疹', '喉咙肿', '呼吸困难', '休克', '蜂蜇'],
    summary: '出现呼吸困难、喉头水肿或血压下降时，立即拨打 120。',
    steps: [
      '立即脱离过敏原，如蜂蜇后刮除毒刺。',
      '让患者平卧，抬高双腿，保持呼吸道通畅。',
      '如患者随身携带肾上腺素自动注射笔，按其说明使用。',
      '密切观察呼吸与意识，出现呼吸停止立即心肺复苏。',
      '立即拨打 120，说明过敏原与症状变化。'
    ],
    warning: '严重过敏反应可能在数分钟内恶化，不要等待观察。'
  },
  {
    id: 'kb-drown', title: '溺水急救', icon: '🌊', category: '意外伤害', severity: 'critical',
    keywords: ['溺水', '落水', '呛水', '水里'],
    summary: '先确保自身安全，将溺水者救上岸后立即检查呼吸并开始心肺复苏。',
    steps: [
      '优先呼救并使用救生圈、长杆等工具，避免盲目下水。',
      '将患者救上岸后，检查意识与呼吸。',
      '无呼吸时立即清理口鼻异物并开始心肺复苏。',
      '不要进行倒挂控水，以免延误抢救。',
      '拨打 120，注意保暖并持续复苏直到救援到达。'
    ],
    warning: '施救者安全第一，未经训练不要单独下水救援。'
  },
  {
    id: 'kb-poison', title: '中毒与误服', icon: '☠️', category: '意外伤害', severity: 'critical',
    keywords: ['中毒', '误服', '农药', '煤气', '一氧化碳', '吃药'],
    summary: '迅速脱离中毒环境，保留毒物包装，立即拨打 120。',
    steps: [
      '煤气或一氧化碳中毒时，立即开窗通风并转移到空气新鲜处。',
      '皮肤接触毒物时，脱去污染衣物并用大量清水冲洗。',
      '保留毒物包装或呕吐物样本，供医生判断。',
      '意识不清时不要催吐，保持侧卧防止误吸。',
      '立即拨打 120，说明毒物名称与接触时间。'
    ],
    warning: '进入煤气泄漏现场前先确保通风，避免使用明火与电器开关。'
  },
  {
    id: 'kb-general', title: '通用急救原则', icon: '➕', category: '急救常识', severity: 'info',
    keywords: ['急救', '怎么办', '受伤', '不舒服'],
    summary: '先确保现场安全，判断意识与呼吸，必要时拨打 120。',
    steps: [
      '确认现场环境安全，做好自我防护。',
      '判断患者意识、呼吸与出血情况。',
      '紧急情况立即拨打 120，并说明位置与伤情。',
      '根据伤情采取止血、固定、心肺复苏等措施。',
      '持续观察并等待专业救援到达。'
    ],
    warning: '本助手仅提供初步处置参考，不能替代 120 与专业医疗救治。'
  }
];

const SIMULATIONS = [
  {
    id: 'sim-cardiac', title: '地铁站内心脏骤停', icon: '🚇', difficulty: '进阶', minutes: 5,
    summary: '早高峰地铁站，一名中年男子突然倒地，周围人群围观。你需要快速判断并组织现场救援。',
    steps: [
      { situation: '男子倒地无反应，胸口没有明显起伏，周围乘客惊慌围观。', options: [
        { text: '拍打双肩并大声呼唤，同时观察呼吸 5–10 秒', verdict: 'good', feedback: '正确。先判断意识与呼吸，是启动急救链的第一步。' },
        { text: '立即扶他坐起来并喂水', verdict: 'risky', feedback: '错误。无反应患者不能喂水或强行坐起，可能造成误吸。' },
        { text: '先拍照发朋友圈求助', verdict: 'risky', feedback: '错误。应立即判断并呼救，延误每一秒都会降低生存率。' }
      ] },
      { situation: '确认患者无反应、无正常呼吸，现场有 AED 标志但距离约 50 米。', options: [
        { text: '指定一名乘客取 AED，自己立即开始胸外按压并让另一人拨打 120', verdict: 'good', feedback: '正确。分工呼救、取 AED 与开始按压可以同时进行。' },
        { text: '自己跑去取 AED，让围观者看着患者', verdict: 'partial', feedback: '不理想。应指定他人取 AED，自己留在患者身边立即按压。' },
        { text: '等待救护车到达再处理', verdict: 'risky', feedback: '错误。心脏骤停后每延迟 1 分钟，生存率下降约 10%。' }
      ] },
      { situation: '你已开始按压，AED 送到。', options: [
        { text: '打开 AED，按语音提示贴电极片，分析心律时所有人离开患者', verdict: 'good', feedback: '正确。AED 越早使用越好，分析时必须确保无人接触患者。' },
        { text: '继续按压，不使用 AED', verdict: 'partial', feedback: '不理想。AED 可显著提高存活率，应尽快使用。' },
        { text: '把电极片贴在潮湿的衣服上', verdict: 'risky', feedback: '错误。需擦干胸部皮肤并按要求贴电极片。' }
      ] },
      { situation: 'AED 提示建议电击，你确认无人接触患者。', options: [
        { text: '按下放电键，随后立即继续心肺复苏', verdict: 'good', feedback: '正确。电击后应立即恢复按压，不要等待观察。' },
        { text: '反复按放电键多次', verdict: 'risky', feedback: '错误。应按 AED 语音提示操作，不可连续放电。' },
        { text: '电击后停止急救等待患者自行恢复', verdict: 'risky', feedback: '错误。电击后仍需持续心肺复苏直到专业救援到达。' }
      ] }
    ],
    debrief: [
      '心脏骤停的黄金抢救时间是 4 分钟，立即按压与尽早使用 AED 最关键。',
      '现场应明确分工：一人按压、一人呼救、一人取 AED。',
      'AED 分析心律和放电时，必须确保所有人离开患者。'
    ]
  },
  {
    id: 'sim-choke', title: '餐厅异物卡喉', icon: '🍽️', difficulty: '基础', minutes: 4,
    summary: '餐厅里一位老人突然捂住喉咙，面色发红，无法说话。',
    steps: [
      { situation: '老人无法说话、咳嗽无力，面色逐渐发绀。', options: [
        { text: '立即让老人身体前倾，拍击背部 5 次', verdict: 'good', feedback: '正确。无法发声提示完全梗阻，应立即背部拍击。' },
        { text: '让老人大量喝水冲下去', verdict: 'risky', feedback: '错误。完全梗阻时喂水会加重窒息。' },
        { text: '等待老人自己咳出来', verdict: 'risky', feedback: '错误。完全梗阻无法自行缓解，需立即施救。' }
      ] },
      { situation: '背部拍击 5 次后异物仍未排出，老人开始站立不稳。', options: [
        { text: '立即实施腹部冲击（海姆立克法）5 次，与背部拍击交替', verdict: 'good', feedback: '正确。背部拍击无效时应进行腹部冲击。' },
        { text: '让老人躺下并开始心肺复苏', verdict: 'partial', feedback: '老人仍有意识时优先解除梗阻，意识丧失后再开始心肺复苏。' },
        { text: '用手指盲目掏喉咙', verdict: 'risky', feedback: '错误。盲目掏取可能将异物推得更深。' }
      ] },
      { situation: '异物成功排出，老人仍感胸闷、声音嘶哑。', options: [
        { text: '安抚老人并建议尽快就医检查', verdict: 'good', feedback: '正确。即使异物排出，也应就医排除损伤与残留。' },
        { text: '确认没事后让老人继续用餐', verdict: 'partial', feedback: '不理想。应观察并建议就医，避免遗漏并发症。' },
        { text: '让老人再喝一大口水', verdict: 'risky', feedback: '错误。可能再次引发呛咳或窒息。' }
      ] }
    ],
    debrief: [
      '完全梗阻的识别要点：无法说话、咳嗽无力、面色发绀。',
      '背部拍击与腹部冲击交替进行，婴儿禁用腹部冲击。',
      '异物排出后仍建议就医评估。'
    ]
  },
  {
    id: 'sim-bleed', title: '厨房切割大出血', icon: '🔪', difficulty: '基础', minutes: 4,
    summary: '家庭厨房中，一名成年人被碎玻璃割伤前臂，伤口出血较多。',
    steps: [
      { situation: '伤者前臂有一条较深伤口，血液持续流出，意识清醒。', options: [
        { text: '戴手套或用干净塑料袋隔离后，直接压迫伤口止血', verdict: 'good', feedback: '正确。直接压迫是最有效的止血方法，同时做好防护。' },
        { text: '用自来水长时间冲洗伤口', verdict: 'partial', feedback: '可简单冲洗，但大出血时应优先压迫止血。' },
        { text: '在伤口上撒面粉或药粉', verdict: 'risky', feedback: '错误。不明物质会污染伤口，增加感染与清创难度。' }
      ] },
      { situation: '直接压迫 10 分钟后仍在渗血，敷料已被浸透。', options: [
        { text: '不揭开原敷料，直接叠加新敷料继续加压包扎', verdict: 'good', feedback: '正确。反复揭开会破坏血凝块，应叠加加压。' },
        { text: '揭开敷料查看伤口', verdict: 'risky', feedback: '错误。频繁揭开会再次出血。' },
        { text: '立即用止血带绑住上臂并每 2 分钟松开', verdict: 'partial', feedback: '前臂出血先加压包扎；止血带仅在四肢大出血且加压无效时使用，并记录时间。' }
      ] },
      { situation: '出血基本控制，伤者面色略苍白。', options: [
        { text: '抬高伤肢、保暖并尽快送医', verdict: 'good', feedback: '正确。抬高伤肢有助于减少出血，并应尽快就医。' },
        { text: '让伤者站起来走动', verdict: 'risky', feedback: '错误。可能导致头晕跌倒，加重伤情。' },
        { text: '松开包扎检查是否还出血', verdict: 'partial', feedback: '不必要。无大量渗出时不要频繁松解包扎。' }
      ] }
    ],
    debrief: [
      '直接压迫是最重要、最有效的现场止血方法。',
      '敷料浸透时应叠加而不是揭开。',
      '止血带只在四肢大出血且其他方法无效时使用，并记录时间。'
    ]
  },
  {
    id: 'sim-stroke', title: '家中老人突发中风', icon: '🏠', difficulty: '进阶', minutes: 5,
    summary: '晚饭后，家中老人突然说话含糊、嘴角歪斜。',
    steps: [
      { situation: '老人说话不清，一侧嘴角下垂，右手握力明显下降。', options: [
        { text: '记录症状出现时间，立即拨打 120，让老人安静侧卧', verdict: 'good', feedback: '正确。卒中救治时间窗非常关键，应尽快呼叫急救。' },
        { text: '给老人服用降压药', verdict: 'risky', feedback: '错误。不要自行给药，可能加重病情或干扰治疗。' },
        { text: '让老人先睡一觉观察', verdict: 'risky', feedback: '错误。卒中症状不会因休息自行缓解，延误治疗后果严重。' }
      ] },
      { situation: '等待救护车时，老人出现呕吐。', options: [
        { text: '将老人头偏向一侧，清理口腔分泌物，保持呼吸道通畅', verdict: 'good', feedback: '正确。侧卧可防止呕吐物误吸。' },
        { text: '让老人仰卧并喂水', verdict: 'risky', feedback: '错误。可能造成误吸与窒息。' },
        { text: '扶老人坐起来活动手脚', verdict: 'risky', feedback: '错误。应保持安静，避免跌倒与病情加重。' }
      ] },
      { situation: '救护车到达，家属想自行开车送医。', options: [
        { text: '配合急救人员，说明症状出现时间与既往病史', verdict: 'good', feedback: '正确。急救转运可在途中监护与提前联系卒中中心。' },
        { text: '坚持自行开车，认为更快', verdict: 'partial', feedback: '不推荐。急救车可进行院前处置并直达卒中中心。' },
        { text: '喂老人吃阿司匹林再走', verdict: 'risky', feedback: '错误。未明确出血性卒中前不要自行用药。' }
      ] }
    ],
    debrief: [
      '卒中识别口诀：看脸、查手臂、听语言。',
      '记录发病时间是决定溶栓治疗方案的关键信息。',
      '保持侧卧、防止误吸，尽快由急救车转运。'
    ]
  },
  {
    id: 'sim-burn', title: '儿童开水烫伤', icon: '🧒', difficulty: '基础', minutes: 4,
    summary: '一名儿童打翻热水杯，前臂与手腕被烫伤并哭闹。',
    steps: [
      { situation: '孩子前臂皮肤发红并出现小水泡，仍在哭闹。', options: [
        { text: '立即用流动冷水冲洗伤处 15–20 分钟，并安抚孩子', verdict: 'good', feedback: '正确。尽快冷水冲洗可减轻组织损伤与疼痛。' },
        { text: '涂抹牙膏或酱油', verdict: 'risky', feedback: '错误。会污染创面、影响医生判断并增加感染风险。' },
        { text: '挑破水泡后包扎', verdict: 'risky', feedback: '错误。挑破水泡会增加感染风险。' }
      ] },
      { situation: '冲洗后孩子仍疼痛，水泡完整，范围约手掌大小。', options: [
        { text: '用干净敷料或保鲜膜覆盖创面，尽快就医', verdict: 'good', feedback: '正确。覆盖保护创面并尽快就医评估。' },
        { text: '用冰块直接敷在伤口上', verdict: 'risky', feedback: '错误。冰块可能导致冻伤，加重损伤。' },
        { text: '涂上酒精消毒', verdict: 'risky', feedback: '错误。酒精会刺激创面并加重疼痛。' }
      ] },
      { situation: '就医途中孩子口渴并说冷。', options: [
        { text: '注意保暖，少量多次给予温水', verdict: 'good', feedback: '正确。大面积烫伤需注意保暖与补液。' },
        { text: '给孩子喝冰水降温', verdict: 'partial', feedback: '不推荐。冰水可能刺激胃肠道，应以温水为宜。' },
        { text: '让孩子忍着不喝水', verdict: 'partial', feedback: '少量温水通常可以，但若有呕吐或意识变化应停止喂水。' }
      ] }
    ],
    debrief: [
      '烧烫伤现场最重要的处理是尽快、持续冷水冲洗。',
      '不要涂抹牙膏、酱油、酒精等，不要挑破水泡。',
      '面积较大、面部或呼吸道烫伤需立即就医。'
    ]
  }
];

const RUNS = new Map();

function localMatch(question) {
  const q = String(question || '').toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const kb of KNOWLEDGE) {
    let score = 0;
    for (const k of kb.keywords) {
      if (q.includes(String(k).toLowerCase())) score += k.length >= 3 ? 2 : 1;
    }
    if (score > bestScore) { bestScore = score; best = kb; }
  }
  return best || KNOWLEDGE[KNOWLEDGE.length - 1];
}

function toReply(kb, source, aiEnabled) {
  return {
    title: kb.title,
    category: kb.category,
    severity: kb.severity,
    summary: kb.summary,
    steps: kb.steps || [],
    warning: kb.warning || '',
    suggestions: KNOWLEDGE.filter((k) => k.id !== kb.id).slice(0, 4).map((k) => ({ id: k.id, title: k.title, icon: k.icon })),
    source: source || 'local',
    aiEnabled: !!aiEnabled
  };
}

async function getAiConfig() {
  const cfg = await dbmod.getSetting('ai', {});
  return {
    provider: cfg.provider || 'deepseek',
    baseUrl: cfg.baseUrl || process.env.AI_BASE_URL || 'https://api.deepseek.com',
    model: cfg.model || process.env.AI_MODEL || 'deepseek-chat',
    apiKey: cfg.apiKey || process.env.DEEPSEEK_API_KEY || ''
  };
}

async function status() {
  const cfg = await getAiConfig();
  return { enabled: !!cfg.apiKey, provider: cfg.provider, model: cfg.model };
}

async function callModel(cfg, messages) {
  const base = String(cfg.baseUrl || '').replace(/\/+$/, '');
  const url = /\/v1$/.test(base) ? base + '/chat/completions' : base + '/v1/chat/completions';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.apiKey },
      body: JSON.stringify({ model: cfg.model, messages, temperature: 0.3, max_tokens: 900 }),
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error('AI HTTP ' + res.status);
    const data = await res.json();
    const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!text) throw new Error('AI 返回为空');
    return text;
  } finally { clearTimeout(timer); }
}

function extractJson(text) {
  const s = String(text || '').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(s.slice(start, end + 1)); } catch (e) { return null; }
}

async function ask(question, history) {
  const cfg = await getAiConfig();
  if (!cfg.apiKey) {
    const kb = localMatch(question);
    return toReply(kb, 'local', false);
  }
  try {
    const system = '你是「救在身边」平台的急救辅助助手，面向普通居民提供急救初步处置建议。' +
      '请严格输出 JSON，不要输出 markdown。字段：title(标题), category(类别), severity(good|partial|risky 之外的 critical|warning|info), ' +
      'summary(一句话总述), steps(字符串数组，3-6 条具体可执行步骤), warning(注意事项，可为空字符串)。' +
      '必须强调紧急情况拨打 120，不能替代专业医疗救治。不要给出药物剂量。';
    const messages = [{ role: 'system', content: system }];
    (history || []).slice(-6).forEach((h) => {
      if (h && h.text) messages.push({ role: h.role === 'user' ? 'user' : 'assistant', content: String(h.text).slice(0, 800) });
    });
    messages.push({ role: 'user', content: String(question || '').slice(0, 1500) });
    const text = await callModel(cfg, messages);
    const j = extractJson(text);
    if (!j) throw new Error('AI 输出无法解析');
    const base = localMatch(question);
    const reply = {
      title: j.title || base.title,
      category: j.category || base.category,
      severity: ['critical', 'warning', 'info'].includes(j.severity) ? j.severity : base.severity,
      summary: j.summary || base.summary,
      steps: Array.isArray(j.steps) && j.steps.length ? j.steps.slice(0, 8).map(String) : base.steps,
      warning: j.warning || base.warning,
      suggestions: KNOWLEDGE.filter((k) => k.id !== base.id).slice(0, 4).map((k) => ({ id: k.id, title: k.title, icon: k.icon })),
      source: 'ai',
      aiEnabled: true
    };
    return reply;
  } catch (e) {
    console.warn('[ai] 调用失败，降级本地知识库：', e.message);
    return toReply(localMatch(question), 'local', false);
  }
}

function listScenarios() {
  return KNOWLEDGE.map((k) => ({ id: k.id, title: k.title, icon: k.icon }));
}

function listSimulations() {
  return SIMULATIONS.map((s) => ({
    id: s.id, title: s.title, icon: s.icon, difficulty: s.difficulty,
    minutes: s.minutes, summary: s.summary
  }));
}

function scenarioById(id) {
  return SIMULATIONS.find((s) => s.id === id) || null;
}

function turnView(scenario, step) {
  const item = scenario.steps[step];
  if (!item) {
    return { situation: '演练结束', options: [], done: true, score: 0, debrief: scenario.debrief };
  }
  return { situation: item.situation, options: item.options.map((o) => o.text), done: false, step };
}

function startSimulation(id) {
  const scenario = scenarioById(id);
  if (!scenario) return null;
  const runId = 'run_' + crypto.randomBytes(8).toString('hex');
  RUNS.set(runId, { scenarioId: id, step: 0, score: 0 });
  return { runId, turn: turnView(scenario, 0) };
}

function simulationTurn(id, runId, action) {
  const scenario = scenarioById(id);
  const run = RUNS.get(runId);
  if (!scenario || !run || run.scenarioId !== id) return null;
  const step = scenario.steps[run.step];
  if (!step) return { turn: { situation: '演练结束', options: [], done: true, score: run.score, debrief: scenario.debrief } };
  let chosen = step.options.find((o) => o.text === action);
  if (!chosen) {
    const idx = Number(action);
    if (Number.isInteger(idx)) chosen = step.options[idx];
  }
  if (!chosen) chosen = step.options[step.options.length - 1];
  run.score += chosen.verdict === 'good' ? 25 : chosen.verdict === 'partial' ? 15 : 5;
  const feedback = { verdict: chosen.verdict, text: chosen.feedback };
  run.step += 1;
  const nextStep = scenario.steps[run.step];
  if (!nextStep) {
    RUNS.delete(runId);
    return { turn: { situation: '演练结束', options: [], done: true, score: Math.min(100, run.score), feedback, debrief: scenario.debrief } };
  }
  return { turn: { situation: nextStep.situation, options: nextStep.options.map((o) => o.text), done: false, feedback, step: run.step } };
}

module.exports = {
  KNOWLEDGE, SIMULATIONS, getAiConfig, status, ask,
  listScenarios, listSimulations, startSimulation, simulationTurn
};
