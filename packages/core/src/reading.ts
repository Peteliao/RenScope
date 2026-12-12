/**
 * M6 离线参考批语：interpretPan(pan, question?)。
 *
 * 约束（务必保持）：
 *   - 纯只读派生视图：只读取 Pan，绝不写回 PanResult、绝不改动 Pan.hash；
 *     RulePack.version 仍为 1.2.0，历史快照打开后自动拥有批语。
 *   - 文案为平实白话的原创改写（融汇九宗门、扩展课体、十二天将临宫、局法、应期），
 *     不复制任何现代出版书籍正文；不做「大吉/大凶」绝对宿命断语。
 *   - 纯函数：不依赖 Date.now()、不依赖 DOM、同输入必同输出。
 */

import {
  DI_ZHI,
  GAN_WUXING,
  JI_GONG,
  TIAN_GAN,
  XING_MAP,
  YI_MA,
  ZHI_WUXING,
  ZI_XING_SET,
  chongZhi,
  getChangSheng,
  heZhi,
  poZhi,
} from './constants.js';
import { getWangXiang, isKe, isSheng } from './relations.js';
import { invLookUp } from './sike.js';
import type { DiZhi, Pan, TianJiangName, WangXiang } from './types.js';

export interface ReadingEntry {
  title: string;
  body: string;
}

export interface PanReading {
  /** 一句话总括（宗门主调 + 动静特征） */
  headline: string;
  /** 宗门发用机理 + 命中扩展课体的含义 */
  zongMenAndKeTi: ReadingEntry[];
  /** 三传逐段详批 + 连贯脉络 */
  sanChuanFlow: ReadingEntry[];
  /** 日干支主客关系 + 盘面结构局法（只输出实际命中项） */
  zhuKeAndPatterns: ReadingEntry[];
  /** 应期线索 + 占问关键词导航 */
  yingQiAndFocus: ReadingEntry[];
  /** 固定参考声明 */
  disclaimer: string;
  /** 便于一键复制的整段纯文本 */
  text: string;
}

const Z = DI_ZHI;
const G = TIAN_GAN;

const JI_JIANG: readonly TianJiangName[] = ['贵人', '六合', '青龙', '太常', '太阴', '天后'];
const XIONG_JIANG: readonly TianJiangName[] = ['螣蛇', '朱雀', '勾陈', '白虎', '玄武'];

const isJiJiang = (j: TianJiangName): boolean => JI_JIANG.includes(j);

const DISCLAIMER =
  '以上内容为依据传统大六壬象意规则与当前口径自动生成的结构化参考，非确定性吉凶定论，不构成医疗、法律、投资或人生重大决策建议；复杂问题可复制 Prompt 结合具体事由做多维推敲。';

/* ------------------------------------------------------------------ *
 * 九宗门主调
 * ------------------------------------------------------------------ */

interface ZongMenReading {
  name: string;
  body: string;
  gist: string;
  motion: 'static' | 'dynamic' | 'steady' | 'mixed';
}

const ZONG_MEN_BANK: Record<string, ZongMenReading> = {
  '贼克-重审': {
    name: '重审（下贼上）',
    body: '局势由下方、内部或近身处先起变动而向上牵动（下克上）。往往意味着事情先从细节、基层或既成事实引发，推进时宜多方核查实情、反复审度后再落锤。',
    gist: '内起牵动、宜先审后动',
    motion: 'mixed',
  },
  '贼克-元首': {
    name: '元首（上克下）',
    body: '局势由上方、外部规则或大环境主导压制而下（上克下）。脉络通常比较明确，顺应大势和既定规则去推进会更省力，不宜逆势硬顶。',
    gist: '大势主导、顺势省力',
    motion: 'steady',
  },
  '比用-知一': {
    name: '知一（比用）',
    body: '表面看同时存在多个牵制点或备选路径，但其中只有一条与日主阴阳同气、最能呼应。此刻最忌三心二意、四处撒网，认准最贴合自身的一条主线专心推进即可。',
    gist: '多路并存、认准主线',
    motion: 'mixed',
  },
  '涉害-深浅': {
    name: '涉害（计深浅）',
    body: '多方力量互相牵扯、旗鼓相当，必须历经层层筛选与考验才能浮出头绪。过程通常带有反复折腾、沟通成本高或周期偏长的特点，宜逐段梳理、以耐心换清晰。',
    gist: '层层牵制、以静制动',
    motion: 'mixed',
  },
  '涉害-见机': {
    name: '涉害·见机',
    body: '涉害之中临四孟（寅申巳亥）者胜出，主事在初萌阶段、变数尚在前头，早动手、早布局更容易占到先机。',
    gist: '事在初萌、宜早占先',
    motion: 'dynamic',
  },
  '涉害-察微': {
    name: '涉害·察微',
    body: '涉害之中临四仲（子午卯酉）者胜出，主事在中间波折处见分晓，宜细察苗头、在过程中微调应对。',
    gist: '波折在中、宜细察',
    motion: 'mixed',
  },
  '涉害-缀瑕': {
    name: '涉害·缀瑕',
    body: '涉害并列而以干上神裁定（阳日从阳），主先暴露瑕疵、先有缺口，再借主线之力补缀成事，宜先暴露问题、后集中修补。',
    gist: '先瑕后补、阳动主导',
    motion: 'mixed',
  },
  '涉害-复等': {
    name: '涉害·复等',
    body: '涉害势均力敌，依主客常理裁定：阳重主动方、阴重环境方。并无绝对优劣，关键看当事者愿不愿意主动破局。',
    gist: '势均力敌、看主客之意',
    motion: 'mixed',
  },
  '伏吟-不虞': {
    name: '伏吟·不虞',
    body: '天地盘静止同位，本主停滞、拖延、守旧或原地徘徊；而逢有克之「不虞」，尚存意外契机可打破僵局，宜整理内务、按部就班，同时留意突如其来的小变量。',
    gist: '静中藏变、按部就班',
    motion: 'static',
  },
  '伏吟-自任': {
    name: '伏吟·自任',
    body: '伏吟无克而属阳日自任，主宜自身主动牵引突破：局面虽静，但主动权仍在自己手里，动则需自己先迈步。',
    gist: '静局自决、主动破局',
    motion: 'static',
  },
  '伏吟-自信': {
    name: '伏吟·自信',
    body: '伏吟无克而属阴日自信，主宜依托既定环境顺从稳进：此时守成、就地优化，比另起炉灶更稳。',
    gist: '静局守成、就地优化',
    motion: 'static',
  },
  '伏吟-杜传': {
    name: '伏吟·杜传',
    body: '伏吟而三传尽刑、取冲为末，即「杜传」：僵持到极限后，终须借外部冲击强行转折。宜先接受旧路已尽，再等冲开的那一刻顺势转向。',
    gist: '僵持极限、借冲转折',
    motion: 'static',
  },
  '返吟-无依': {
    name: '返吟·无依',
    body: '天地盘对冲相激，主来回折腾、动荡反复、去而复返或中途生变；若属有克之「无依」，前冲后突之间多有拉扯消耗，大决定宜留余地、切忌孤注一掷。',
    gist: '反复拉扯、留有余地',
    motion: 'dynamic',
  },
  '返吟-八专': {
    name: '返吟·八专',
    body: '返吟又逢干支同位，内外焦距重合且对冲激荡，主高度聚焦又反复横跳，宜盯紧一条线、减少切换。',
    gist: '聚焦激荡、少切多守',
    motion: 'dynamic',
  },
  '返吟-井栏射': {
    name: '返吟·井栏射',
    body: '返吟无克而归「井栏射」，多依赖跑动、迁移或外地外缘消息来触发转机；静守难动，动而有信则通。',
    gist: '动中求通、外缘触发',
    motion: 'dynamic',
  },
  八专: {
    name: '八专',
    body: '干支同位、内外焦距重合，事情绕不开自身这一环。无克时阳日主自身顺势推进、容易一厢情愿；阴日主退步内省、纠结反复。若成「独足」，则高度聚焦甚至偏于固执停滞，要么极度专一、要么原地卡死。',
    gist: '绕不开自身、易偏执',
    motion: 'mixed',
  },
  '遥克-蒿矢': {
    name: '遥克·蒿矢',
    body: '四课贴身并无直接冲突，但外部或远方仍有力量在暗中牵制、消耗日主（远处克我）。虽不如近战急迫，仍要防备外围风声、远程阻力或隐性成本。',
    gist: '外缘暗耗、防隐性成本',
    motion: 'mixed',
  },
  '遥克-弹射': {
    name: '遥克·弹射',
    body: '四课本身平静，而日主主动向外试探发力（日去克远）。好比拉弓放箭、有向外开拓的意愿，但距离较远，需防力道分散、事倍功半或预期落空。',
    gist: '向外试探、防力散',
    motion: 'dynamic',
  },
  '昴星-虎视转蓬': {
    name: '昴星·虎视',
    body: '四课俱全却表面无克，实则暗含威势与审视之意，如同猛虎伏卧伺机。表面平稳下暗流涌动，宜保持定力、先观察局势与对方动作，不宜率先轻举妄动。',
    gist: '外平内蓄、先观后动',
    motion: 'mixed',
  },
  '昴星-冬蛇掩目': {
    name: '昴星·冬蛇掩目',
    body: '局势表面波澜不惊，实则关键线索隐晦、真意有所遮掩。事态容易卡在信息不透明或彼此回避试探上，宜暗中调查核实，切忌在糊涂状态下急着拍板。',
    gist: '线索隐晦、先查后断',
    motion: 'static',
  },
  别责: {
    name: '别责',
    body: '四课不全、缺少现成的直接抓手，正路一时不易走通。必须借助外部搭桥、贵人转介或旁系资源（合神/三合之力）方能撬动；同时中末二传归一，提醒后期容易收拢回原点或出现原地重复，宜见好就收。',
    gist: '借力搭桥、见好就收',
    motion: 'mixed',
  },
};

function zongMenReading(zongMen: string): ZongMenReading {
  return (
    ZONG_MEN_BANK[zongMen] ?? {
      name: zongMen,
      body: `本盘宗门为「${zongMen}」，按传统发用规则取初传而成，宜结合四课上下关系与三传走势综合体会。`,
      gist: '按宗门规则发用',
      motion: 'mixed',
    }
  );
}

/* ------------------------------------------------------------------ *
 * 扩展课体释义（覆盖 keti.ts 已实现课格）
 * ------------------------------------------------------------------ */

const KETI_BANK: Record<string, string> = {
  三奇: '课传暗得天干三奇吉气相助，纵使格局看似紧张，也往往能出现意外转机或柳暗花明，适合积极疏通化解。',
  六仪: '旬首仪仗护持，象征体制、规范或既有保障尚在，按规矩办事容易得到支撑，有化煞护身之力。',
  玄胎: '三传皆临四孟或得生发之气，主事情处于萌芽、酝酿、孕育或转化初期，看似未定型却藏着新变化，旧局将变新局。',
  连珠: '三传一色或顺序紧连推进，主事态一步接一步展开：顺行主节节递进，逆行主渐次回撤或旧事回溯。',
  联茹: '三传中有两支相连，主节奏连续而略有重复，宜按部就班、防原地打转。',
  间传: '三传隔位递进，主节奏跳跃、阶段性推进，适合分阶段推进与中途复盘。',
  '全局（曲直）': '课传汇聚成木局（曲直），利生长开拓与仁厚合作，防优柔拖延。',
  '全局（炎上）': '课传汇聚成火局（炎上），利宣传文书与名声推广，防急躁冒进。',
  '全局（从革）': '课传汇聚成金局（从革），利决断改革与清除冗余，防刚硬折损。',
  '全局（润下）': '课传汇聚成水局（润下），利流通智慧与暗中运作，防飘忽无根。',
  '全局（稼穑）': '课传汇聚成土局（稼穑），利稳重积淀、田土基建与守约，防迟缓固执。',
  铸印: '如印信重铸，主权责落实、签约盖章、资质审批或地位确立，利于求职、考核、公文落定；若印遭冲破空亡则防手续生变。',
  斫轮: '木金交接成器，主有实质性动作、出行迁动或通过打磨修整而成事，但金过旺克木则防劳累受伤或中途拆改。',
  斩关: '冲开闭塞关隘，利于突破封锁、逃脱困局、辞旧迎新或破格提拔；但不利求安稳守旧，防出行奔波过急。',
  闭口: '旬首乘旬尾或内外闭塞，主音信不通、沟通卡壳、款项阻滞或核心真相被捂住；问联络合作需多留备份与主动催办。',
  九丑: '特定干支逢阴神阻隔或吉神隐退之局，多主暗中不顺、名声损折、情绪隐忍或细节反复，宜低调谨慎、忌张扬冒进。',
  游子: '门户动荡奔波，主在外漂泊、频繁走动、心思难定或人不在本位，利于外勤开拓，不利宅家守静。',
  三交: '四仲相交杂汇，主多方人际交错、是非纷纭或暗中来往复杂，处理人事合作须分清界限、忌含糊纠缠。',
  乱首: '下反克上或尊卑颠倒之象，主主次失序、内部不服从或先起内讧，此时先理顺上下权责比盲目推进更重要。',
  赘婿: '客反居主位、依托他门而行，主自己往往处于被动寄人篱下、借人篱落或依附他人条件的处境，求事需看对方脸色。',
  芜淫: '主客交车相合而三课有克，外和内有摩擦，问感情合伙须防表面和气、暗中各自计较。',
  解离: '主客互克、关系疏离或合作各怀心思，问感情与合伙尤须防猜忌拆伙，多沟通减摩擦。',
  孤寡: '四时孤寡煞气入传，主孤立无援、各自行动或情感冷清，适合独立钻研自处，求合力共事则助力不足。',
  轩盖: '车马华盖聚集，主荣显出行、体面风光、职务提升或公开场合得体，求名求职颇具气色。',
  龙战: '卯酉冲战于门户，主变革冲击、意见激烈交锋或居所岗位摇摆不定，动荡中才见分晓。',
  '天网（罗网）': '天地盘自缠或囚系重重，主手脚受限、计划被规则琐事兜住、难展拳脚，此时宜缩减战线、切忌盲动碰壁。',
  '盘珠（回还）': '课传循环往复、首尾呼应，主事情兜兜转转终有回响，或旧人旧事重新回到视野。',
  天恩: '时太发用而合日辰，主得时令与外部照应，遇事多有人情与机缘可用。',
  龙德: '太岁与月将同位、贵人发用，主得名分与贵气之助，利于正道求名求位。',
  官爵: '驿马魁罡发用、岁月年命入课，主职位、名分或官方认可的机会在酝酿，宜按程序推进。',
  富贵: '贵人旺相、日干与年干相生，主资源与外缘配合度较高，利光明正大推进正事。',
  荣华: '贵人旺相、禄马发用乘吉将，主实惠与体面兼具，可积极经营。',
  德庆: '天德月德入课而用神居其一，主暗中得制度、德望或正道缓冲，凶象有解。',
  合欢: '千上遁干与日干相合，主和合之事有门路，宜借沟通促成交。',
  和美: '四课多对上下相合，主关系融洽、易撮合，问合伙婚姻较顺。',
  引从: '初传引日干或日支，主事由自身或宅舍牵出，主线与己身紧密相关。',
  亨通: '三传递相生，主事态由浅入深、资源渐次接力，越往后越顺畅。',
  繁昌: '用神为年支或年命之位，主与求测人切身相关，宜从自身条件切入。',
  三光: '用神与日辰同位、旺相乘吉将，主天时地利人和皆较齐，宜积极推进。',
  三阳: '日支与用神俱旺相，主整体气机向阳、外缘给力，宜乘势而为。',
  度厄: '三课上下相克而贼克并存，主多线压力交替出现，宜分清轻重缓急逐一化解。',
  无禄: '上神克下而尊者施压，主自身筹码偏弱、易受牵制，宜先补底气再谈推进。',
  绝嗣: '下贼乎上，主由下而上顶出变化，基层或细节先动，宜先稳住基本盘。',
  侵害: '日辰两逢六害，主暗损、误会或背后掣肘，宜多核对少猜疑。',
  刑伤: '四课三传见刑，主内部摩擦、程序反复或自我拧巴，宜先顺关系再谈事。',
  二烦: '月建与日支俱加四仲，主琐碎反复、心绪易躁，宜拆分任务、减少内耗。',
  天祸: '四立日而用为绝神，主旧力已尽、青黄不接，宜守成待变、不宜强推。',
  天狱: '用神为日干墓死之囚，主闭塞拖滞、受制难展，宜收缩战线、静待解缚。',
  魄化: '用神死囚而乘白虎，主压力与损耗叠加，宜防急躁硬拼、注意身心负荷。',
  三阴: '贵人逆布、用神死囚乘玄虎，主暗处牵制偏重，宜低调行事、核查隐患。',
  死奇: '月临天罡而用为死地，主气势衰微、成事费力，宜求稳不求快。',
  殃咎: '三传有克日干者，主外部压力或阻力压身，宜备好应对与缓冲。',
  励德: '贵人立二八门而在日辰前后，主有调解转圜之人事可借，宜主动沟通。',
  鬼墓: '日辰鬼作墓，主旧账旧事牵扯、压力沉积，宜清理旧结再启新局。',
  淫: '天后乘卯酉，主情感暧昧、私密牵扯或信息不透明，问私事须防口舌。',
  冲破: '用神冲日支或干上神，主以冲为动、以破为变，宜顺势调整而非硬扛。',
  灾厄: '用为丧门吊客，主情绪低落或外部杂扰，宜稳住节奏、避免连锁失误。',
  独足: '三传归一、高度聚焦，主极度专一或原地卡死，宜明确取舍、防钻牛角尖。',
  无亲: '返吟无克、内外皆无凭依，主自立自强、少靠外援，宜靠自身跑动破局。',
  不虞: '伏吟有克之突变，主静局忽生变量，宜留意意外契机。',
  杜传: '伏吟尽刑取冲，主僵持到极限后由外部冲击转折，宜接受旧路已尽、顺势转向。',
  自任: '伏吟阳日无克，主自身主动牵引破局。',
  自信: '伏吟阴日无克，主依托既定环境稳进。',
  井栏射: '返吟无克，主借跑动、迁移或外缘消息触发转机。',
  虎视转蓬: '昴星阳日，主外平内蓄、审视待机，宜先观后动。',
  冬蛇掩目: '昴星阴日，主线索隐晦、真意遮掩，宜先查后断。',
  重审: '下贼上，内起牵动、宜先审后动。',
  元首: '上克下，大势主导、顺势省力。',
  知一: '比用而取与日干同气者，多路并存、认准主线。',
  涉害: '多方牵制、计深浅取胜，宜耐心逐段梳理。',
  缀瑕: '涉害并列而以干上神裁定，先瑕后补。',
  复等: '涉害势均，依主客常理裁定。',
  见机: '涉害临四孟者胜，事在初萌、宜早争先。',
  察微: '涉害临四仲者胜，波折在中、宜细察微调。',
  八专: '干支同位、焦距重合，事绕不开自身。',
  蒿矢: '远处克我，外缘暗耗、防隐性成本。',
  弹射: '日去克远，向外试探、防力散落空。',
  别责: '四课不全、借力搭桥，中末归一宜见好就收。',
  返吟: '天地对冲、反复激荡，宜留余地、防孤注一掷。',
};

/* ------------------------------------------------------------------ *
 * 三传与天将词库
 * ------------------------------------------------------------------ */

const LIU_QIN_TEXT: Record<string, string> = {
  父母: '代表文书契约、证件资质、长辈领导、学业规划、庇护或辛苦操心。',
  子孙: '代表生机、办法与创意、晚辈下属、散心解忧；若问考公升职、制度审批，则约束力偏松。',
  妻财: '代表资金利益、报酬资源、实际收益、日常物用或婚恋对象。',
  官鬼: '代表公职名分、规则考核、外部压力、是非牵扯或病患忧虑；乘吉将旺相偏名分权责，乘凶将休囚或克身则防压力与突发。',
  兄弟: '代表同辈伙伴、竞争对手、沟通奔走、分摊或钱财耗散。',
};

const TIAN_JIANG_TEXT: Record<TianJiangName, { tone: string; body: string }> = {
  贵人: { tone: '吉', body: '主重要人物提携、公门照拂、财禄诏信与体面机遇；顺行主施恩顺利，逆行主过程多周折。' },
  螣蛇: { tone: '凶', body: '主虚惊怪异、反复纠缠、梦寐忧疑、文火虚耗或突发惊吓；旺相逢喜亦主变动生机，带刑克则防意外与急躁。' },
  朱雀: { tone: '中性偏动', body: '主信息传递、文书合同、考试发言、宣传口才；旺相吉格利于考学传信，失时带冲克则防口舌争吵、消息误传或火烛琐烦。' },
  六合: { tone: '吉', body: '主合作谈判、媒妁婚恋、签约合伙、私下交易与聚拢；若问防盗保密或断绝关系，则反主隐匿不清或牵扯难分。' },
  勾陈: { tone: '凶滞', body: '主土地房产、纠纷对峙、旧事缠绕、拖沓僵持或公务执掌；公职印绶得之反助执权稳固，常人遇之多抓挠纠结。' },
  青龙: { tone: '第一吉神', body: '主财帛进益、升迁喜庆、婚姻嘉美、生机舒展与贵气；忌受刑冲克害或落空。' },
  天空: { tone: '凶虚', body: '主空话虚诺、计划落空、巧言掩饰或中介虚耗；作谋划创意尚可，作实利承诺则需核实落定。' },
  白虎: { tone: '凶烈', body: '主威严刚烈、急事奔波、道路阻险、损耗病痛或硬性变故；居旺相正道亦主果断威权，带刑破冲克则防急病伤灾与破损。' },
  太常: { tone: '吉', body: '主衣食丰足、宴席庆贺、印信礼俗、日常安稳与文职服务收益，偏温和吉利。' },
  玄武: { tone: '凶暗', body: '主暗中流动、隐瞒失窃、资金暗耗、暧昧不明或私下谋划，遇之尤需核对账目与人言虚实。' },
  太阴: { tone: '半吉', body: '主阴柔暗助、女性贵人、精细藏纳、财物珍宝或私密安排；旺相主温和帮衬，带刑克则防阴私猜疑。' },
  天后: { tone: '吉', body: '主温柔护佑、暗中照应、家室安宁、产育阴柔之喜；与桃花同见则防情感私隐纠葛。' },
};

const WANG_XIANG_TEXT: Record<WangXiang, string> = {
  旺: '气势正盛，此事正处风口或当下发生，推进力足。',
  相: '蓄势待发，气机正往未来延伸，后劲较好。',
  休: '余气犹存但力度平缓，多带过去延续或休息观望之意。',
  囚: '受当令五行牵制，精力难展、易受规则或外界卡顿。',
  死: '气力衰微，成事难度大或能量不足，除非得吉将生助。',
};

/** 天将临宫加成（按天盘支所临地盘宫） */
function linGongHint(jiang: TianJiangName, palace: DiZhi): string | null {
  const is = (zs: number[]): boolean => zs.includes(palace);
  if (jiang === '贵人') {
    if (palace === 11) return '贵人临亥为登天门之象，求谋易得门路。';
    if (is([4, 10])) return '贵人临辰戌为入狱之象，规则受阻、托人难得力。';
    if (is([0, 1])) return '贵人临子丑有解息升堂之象，可从容就绪。';
  }
  if (jiang === '青龙') {
    if (is([2, 11])) return '青龙临寅亥，游江乘云、生机舒展。';
    if (palace === 6) return '青龙临午，火旺泄木，付出劳心多而实惠打折。';
    if (palace === 9) return '青龙临酉，伏陆受制，才干一时难展。';
  }
  if (jiang === '朱雀') {
    if (is([5, 6])) return '朱雀临巳午，消息来得快且利于文书表达。';
    if (is([11, 0])) return '朱雀临亥子，入水受制，消息迟缓或发声不畅。';
    if (is([4, 10])) return '朱雀临辰戌，投网易招公文烦扰。';
  }
  if (jiang === '白虎') {
    if (is([2, 8])) return '白虎临寅申，动象极强，主道路出行急速或突发威势。';
    if (is([10, 11])) return '白虎临戌亥，威势落空或受限，凶意有所牵制。';
  }
  if (jiang === '玄武' && is([11, 0])) return '玄武临亥子，隐匿较深；若得火力照临，隐情有被揭露或失物有线索之机。';
  if (jiang === '勾陈') {
    if (palace === 5) return '勾陈临巳，带印绶意象，偏利于职务与凭证办理。';
    if (palace === 10) return '勾陈临戌，羁绊加重、琐事拖累。';
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * 主函数
 * ------------------------------------------------------------------ */

const HE_DE = ['天德', '月德', '日德', '支德'];

const isXingPair = (a: DiZhi, b: DiZhi): boolean =>
  a === b ? ZI_XING_SET.has(a) : XING_MAP[a] === b || XING_MAP[b] === a;

export function interpretPan(pan: Pan, question?: string): PanReading {
  const r = pan.result;
  const { dayGZ, yueJian } = pan.input.core;
  const gan = dayGZ.gan;
  const zhi = dayGZ.zhi;
  const ganWx = GAN_WUXING[gan]!;
  const zhiWx = ZHI_WUXING[zhi]!;
  const [chu0, chu1, chu2] = r.sanChuan;
  const zong = zongMenReading(r.zongMen);
  const kong = r.kongWang;
  const inKong = (z: DiZhi): boolean => kong.includes(z);

  const palaceOf = (tz: DiZhi): DiZhi | undefined =>
    r.gongWei.find((g) => g.tianZhi === tz)?.diZhi;
  const jiangOf = (tz: DiZhi): TianJiangName | undefined =>
    r.gongWei.find((g) => g.tianZhi === tz)?.tianJiang;

  const wangOf = (z: DiZhi): WangXiang | null =>
    yueJian === undefined
      ? null
      : getWangXiang(ZHI_WUXING[z]!, yueJian, pan.rulepack.params.wangXiangMode);

  const chuanWx = r.sanChuan.map((c) => c.wuXing);
  const shengForward = isSheng(chuanWx[0]!, chuanWx[1]!) && isSheng(chuanWx[1]!, chuanWx[2]!);
  const keForward = isKe(chuanWx[0]!, chuanWx[1]!) && isKe(chuanWx[1]!, chuanWx[2]!);
  const backSheng = isSheng(chuanWx[2]!, chuanWx[0]!);

  /* ---- 1. 总括 ---- */
  const motionText = r.isFuYin
    ? '天地盘伏吟，主静守、拖延或原地徘徊'
    : r.isFanYin
      ? '天地盘返吟，主动荡、反复或去而复来'
      : shengForward
        ? '三传递生，事态由浅入深、越走越顺'
        : keForward
          ? '三传递克，节点摩擦偏多、宜逐段疏通'
          : '三传平进，节奏介于顺逆之间';
  const headline = `${zong.name}：${zong.gist}；${motionText}。`;

  /* ---- 2. 宗门与课体 ---- */
  const zongMenAndKeTi: ReadingEntry[] = [{ title: zong.name, body: zong.body }];
  const seen = new Set<string>();
  for (const name of r.keTi) {
    if (seen.has(name)) continue;
    const text = KETI_BANK[name];
    if (!text) continue;
    if (r.zongMen.includes(name)) continue;
    seen.add(name);
    zongMenAndKeTi.push({ title: name, body: text });
  }

  /* ---- 3. 三传走势 ---- */
  const sanChuanFlow: ReadingEntry[] = [];
  const stage = ['初传（发端）', '中传（移易）', '末传（归计）'] as const;
  r.sanChuan.forEach((c, i) => {
    const parts: string[] = [];
    parts.push(`得${Z[c.zhi]}（${c.wuXing}）乘${c.tianJiang}，属${c.liuQin}。`);
    if (c.wangXiang) parts.push(WANG_XIANG_TEXT[c.wangXiang]);
    else parts.push('因未设定节令月建，旺相略。');
    if (c.isKong) {
      parts.push(
        '该传落入旬空：表面有象而实质条件未足、承诺易落空或时机尚差火候，往往需等到后续出空填实方能见真章（若为凶神落空反主灾减）。',
      );
    }
    parts.push(LIU_QIN_TEXT[c.liuQin] ?? '');
    const j = TIAN_JIANG_TEXT[c.tianJiang];
    parts.push(`${c.tianJiang}（${j.tone}）：${j.body}`);
    const pal = palaceOf(c.zhi);
    if (pal !== undefined) {
      const hint = linGongHint(c.tianJiang, pal);
      if (hint) parts.push(hint);
    }
    sanChuanFlow.push({ title: stage[i]!, body: parts.join('') });
  });

  {
    const tail: string[] = [];
    if (shengForward) tail.push('三传递生顺流：由浅入深、资源渐次接力，越往后越顺畅。');
    else if (keForward) tail.push('三传递克阻滞：层层牵制、节点摩擦多，需逐段疏通。');
    else tail.push('三传生克相间：脉络有顺有逆，宜抓关键节点逐一处理。');
    if (backSheng) tail.push('末生初为回头相生：事情绕行一圈后仍回到起点或带来回馈。');
    if (chu0.zhi === chu2.zhi) tail.push('初末同支：首尾呼应、易在原地收束。');
    if (chu2.isKong) tail.push('末传落空：收尾尚留悬念，宜防虎头蛇尾。');
    if (chu2.zhi === zhi) tail.push('末传归本家（日支）：事最终落回自身或宅舍。');
    sanChuanFlow.push({ title: '连贯脉络', body: tail.join('') });
  }

  /* ---- 4. 主客与局法 ---- */
  const patterns: ReadingEntry[] = [];
  const add = (title: string, body: string): void => {
    patterns.push({ title, body });
  };

  // 4.1 日干支主客生克
  if (isSheng(zhiWx, ganWx)) add('主客关系：外助于我', `${Z[zhi]}（${zhiWx}）生日干${G[gan]}（${ganWx}），主外部或合作方对己有生扶，宜借势接助。`);
  else if (isSheng(ganWx, zhiWx)) add('主客关系：我方投入', `日干${G[gan]}生${Z[zhi]}，主我方主动付出、投入资源，回报需假以时日。`);
  else if (isKe(zhiWx, ganWx)) add('主客关系：外界施压', `${Z[zhi]}克日干${G[gan]}，主外部条件或对方力量对我形成制约，宜先化解再推进。`);
  else if (isKe(ganWx, zhiWx)) add('主客关系：我占主动', `日干${G[gan]}克${Z[zhi]}，主我方能掌控节奏、占据主动，但克制过度亦易耗损。`);
  else add('主客关系：比肩同气', `日干与日支同属${ganWx}，主平等并行、亦主分争，宜划清权责。`);

  {
    const jg = JI_GONG[gan]!;
    if (chongZhi(jg) === zhi) patterns.push({ title: '主客暗冲', body: '日干寄宫与日支相冲，主主客关系自带暗冲或立场对立，沟通宜就事论事、避免升级。' });
    else if (heZhi(jg) === zhi) patterns.push({ title: '主客相合', body: '日干寄宫与日支六合，主主客之间有天然撮合之力，宜借合促成。' });
    else if (isXingPair(jg, zhi)) patterns.push({ title: '主客相刑', body: '日干寄宫与日支相刑，主内耗、程序反复或彼此别扭，宜先把关系理顺。' });
  }

  // 4.2 干上神与支上神
  {
    const u1 = r.siKe[0]!.upperZhi;
    const u3 = r.siKe[2]!.upperZhi;
    if (heZhi(u1) === u3) add('上下相合', `干上神${Z[u1]}与支上神${Z[u3]}六合，彼此容易撮合协商、易成和合之事。`);
    else if (chongZhi(u1) === u3) add('上下相冲', `干上神${Z[u1]}与支上神${Z[u3]}相冲，主客观念冲突、意见容易谈崩，宜留缓冲。`);
  }

  // 4.3 贵人登天门 / 入狱
  {
    const guiPalace = invLookUp(r.guiRenZhi, r.tianPanOffset);
    if (guiPalace === 11) add('贵人登天门', `贵人（天盘${Z[r.guiRenZhi]}）临地盘亥为登天门，求谋易得门路、贵人得力。`);
    else if (guiPalace === 4 || guiPalace === 10)
      add('贵人入狱', `贵人临地盘${Z[guiPalace]}为入狱，规则受阻、托人难得力，宜另寻可行路径。`);
  }

  // 4.4 天乙顺逆
  add(
    r.isJiangClockwise ? '天乙顺行' : '天乙逆行',
    r.isJiangClockwise ? '十二天将顺治，整体节奏相对顺畅、推进阻力较小。' : '十二天将逆治，过程多曲折、常先难后易，宜耐心分步。',
  );

  // 4.5 干支落空
  {
    const u1 = r.siKe[0]!.upperZhi;
    const u3 = r.siKe[2]!.upperZhi;
    if (inKong(u1)) add('干上空亡', `干上神${Z[u1]}落旬空，我方筹码或承诺一时未实，宜先落实条件再表态。`);
    if (inKong(zhi) || inKong(u3)) add('支方空亡', `日支或支上神${Z[u3]}落旬空，对方或目标条件尚未落实，宜核查后再定。`);
  }

  // 4.6 三传空
  {
    const all = r.sanChuan.every((c) => c.isKong);
    const ends = chu0.isKong && chu2.isKong;
    if (all) add('三传皆空', '三传俱落旬空，声势大于实质，核查落地条件为第一要务，宜待出空之后再图。');
    else if (ends) add('初末双空', '初末两传俱空，起步与收尾皆虚，中段纵有动作也需防头尾不接。');
  }

  // 4.7 日干墓入课传
  {
    const allZhis = [...r.siKe.map((k) => k.upperZhi), ...r.sanChuan.map((c) => c.zhi)];
    const muZhis = allZhis.filter((z) => getChangSheng(gan, z) === '墓');
    if (muZhis.length > 0) {
      const extra: string[] = [];
      if (muZhis.some((z) => allZhis.includes(chongZhi(z)))) extra.push('墓库逢冲，反有开启转机。');
      if (muZhis.some((z) => allZhis.includes(heZhi(z)))) extra.push('墓逢合住，更显滞重。');
      add('日干墓神入课传', `见日干${G[gan]}之墓${muZhis.map((z) => Z[z]).join('、')}入课传，主闭塞蒙蔽、拖延停滞或旧账牵扯。${extra.join('')}`);
    }
  }

  // 4.8 日禄
  {
    const lu = r.sanChuan.find((c) => getChangSheng(gan, c.zhi) === '临官');
    if (lu) {
      if (lu.isKong || (XIONG_JIANG.includes(lu.tianJiang) && (lu.wangXiang === '囚' || lu.wangXiang === '死'))) {
        add('日禄松动', `日禄${Z[lu.zhi]}入传但落空或乘凶将受制，原本稳当的资源或把握度有所松动，宜防暗耗。`);
      } else {
        add('日禄入传', `日禄${Z[lu.zhi]}入传（${lu.tianJiang}），收益与把握度偏稳，可积极把握。`);
      }
    }
  }

  // 4.9 底气：长生/帝旺 vs 死/绝/病
  {
    const points: DiZhi[] = [r.siKe[0]!.upperZhi, chu0.zhi];
    const strong = points.some((z) => ['长生', '帝旺'].includes(getChangSheng(gan, z)));
    const weak = points.some((z) => ['死', '绝', '病'].includes(getChangSheng(gan, z)));
    if (strong) add('自身底气足', `干上或初传逢日干长生帝旺之地，问事人底气与续航力较足，可承压推进。`);
    else if (weak) add('自身底气弱', `干上或初传逢日干死绝病之地，问事人精力或抗压偏弱，宜减负、分步走。`);
  }

  // 4.10 驿马
  {
    const ma = YI_MA[zhi]!;
    const allZhis = [...r.siKe.map((k) => k.upperZhi), ...r.sanChuan.map((c) => c.zhi)];
    if (allZhis.includes(ma)) {
      add(
        inKong(ma) ? '驿马落空' : '驿马入课',
        inKong(ma)
          ? `驿马${Z[ma]}入课但落空，主动念有余而行动受阻、易跑空。`
          : `驿马${Z[ma]}入课传，主奔波、出行、岗位或地址变动，消息也会加快。`,
      );
    }
  }

  // 4.11 四德
  if (r.shenSha && r.shenSha.counts.month + r.shenSha.counts.gan + r.shenSha.counts.zhi > 0) {
    const allZhis = [...r.sanChuan.map((c) => c.zhi), r.siKe[0]!.upperZhi, r.siKe[2]!.upperZhi];
    const hitZhi: DiZhi[] = [];
    for (const z of allZhis) {
      const pal = palaceOf(z);
      if (pal === undefined) continue;
      const names = r.shenSha.palaces[pal]?.names ?? [];
      if (names.some((n) => HE_DE.includes(n)) && !hitZhi.includes(z)) hitZhi.push(z);
    }
    if (hitZhi.length > 0) {
      const weak = hitZhi.some((z) => inKong(z));
      add(
        '四德临课',
        `天德/月德/日德/支德见于${hitZhi.map((z) => Z[z]).join('、')}，主暗中得制度、德望或正道助力，能一定程度缓冲凶象${weak ? '（但落空则力减）' : ''}。`,
      );
    }
  }

  // 4.12 官鬼乘凶将克日
  {
    const gui = r.sanChuan.filter((c) => c.liuQin === '官鬼');
    const fierce = gui.find((c) => XIONG_JIANG.includes(c.tianJiang));
    if (fierce) {
      const remedy =
        r.sanChuan.some((c) => c.liuQin === '子孙') ||
        (r.shenSha !== undefined &&
          r.sanChuan.some((c) => {
            const pal = palaceOf(c.zhi);
            const names = pal === undefined ? [] : (r.shenSha?.palaces[pal]?.names ?? []);
            return names.some((n) => HE_DE.includes(n));
          }));
      add(
        '官鬼乘凶',
        `三传见官鬼乘${fierce.tianJiang}，宜防范压力、文书疏漏、情绪焦虑或外在阻扰${remedy ? '；所幸课中有制化救应，不至于一味僵死' : ''}。`,
      );
    }
  }

  // 4.13 玄武/天空
  {
    const points = [
      ...r.sanChuan.map((c) => c.tianJiang),
      jiangOf(r.siKe[0]!.upperZhi),
      jiangOf(r.siKe[2]!.upperZhi),
    ];
    if (points.includes('天空')) add('天空入课', '重点核验书面条款、口头承诺与中介环节，避免信息不对称吃亏。');
    if (points.includes('玄武')) add('玄武入课', '重点核对账目细节与资金流向，防隐情、失窃或暗耗。');
  }

  // 4.14 刑
  {
    const zs = r.sanChuan.map((c) => c.zhi);
    const pairXing = zs.some((a, i) => zs.some((b, j) => i < j && isXingPair(a, b)));
    const ziXing = zs.some((z) => ZI_XING_SET.has(z));
    if (pairXing || ziXing) add('三传带刑', '防内部摩擦、自己跟自己拧巴或程序反复，宜先顺关系再推进。');
  }

  // 4.15 破
  {
    const po = poZhi(zhi);
    const chuanZhis = r.sanChuan.map((c) => c.zhi);
    if (chuanZhis.includes(po)) {
      add('日破入传', `日支之破${Z[po]}入传，原定安排易生拆改、破费或中途重来；若本就要结束旧事拆解僵局，反助推完成。`);
    }
  }

  // 4.16 六合/三合汇聚
  {
    const zs = r.sanChuan.map((c) => c.zhi);
    const hePair = zs.some((a, i) => zs.some((b, j) => i < j && heZhi(a) === b));
    const sanHe =
      [[11, 3, 7], [2, 6, 10], [5, 9, 1], [8, 0, 4]].some((g) => g.every((z) => zs.includes(z as DiZhi)));
    if (sanHe) add('三合汇聚', '三传成三合局，主联手聚拢、合作易成或事情成团推进；问脱身止损则防缠绕难分。');
    else if (hePair) add('六合相扣', '三传见六合相扣，主撮合、成交、情感黏合；问切割脱身则须防拖泥带水。');
  }

  // 4.17 年命联动
  {
    const nm = pan.result.nianMing;
    if (nm && (nm.benMing !== undefined || nm.xingNian !== undefined)) {
      const targets: DiZhi[] = [];
      if (nm.benMing !== undefined) targets.push(nm.benMing);
      if (nm.xingNian !== undefined) targets.push(nm.xingNian.zhi);
      const chuanZhis = r.sanChuan.map((c) => c.zhi);
      const inChuan = targets.find((z) => chuanZhis.includes(z));
      if (inChuan !== undefined) {
        add('年命入传', `本命或行年${Z[inChuan]}进入三传，事与求测人切身相关，宜从自身条件与立场切入。`);
      } else {
        const close = targets.find((z) => chuanZhis.some((c) => heZhi(c) === z || chongZhi(c) === z));
        if (close !== undefined) add('年命联动', `本命或行年${Z[close]}与三传相合或相冲，主个人状态与事态相互牵动，宜同步调整心态与动作。`);
      }
    }
  }

  const zhuKeAndPatterns = patterns;

  /* ---- 5. 应期与聚焦 ---- */
  const yingQiAndFocus: ReadingEntry[] = [];
  yingQiAndFocus.push({
    title: '成事参考',
    body: `初传${Z[chu0.zhi]}所合之支为${Z[heZhi(chu0.zhi)]}，可留意其值日、逢合或被引动的时间节点。`,
  });
  yingQiAndFocus.push({
    title: '变数参考',
    body: `末传${Z[chu2.zhi]}所冲之支为${Z[chongZhi(chu2.zhi)]}，主变化或转折多在此支被引动之时。`,
  });
  if (chu0.isKong || chu1.isKong || chu2.isKong) {
    yingQiAndFocus.push({
      title: '空亡待实',
      body: `旬空在${Z[kong[0]]}、${Z[kong[1]]}，宜关注其被填实或冲实的节点，空亡之事彼时方见真章。`,
    });
  }
  {
    let level: string;
    if (chu0.wangXiang === '旺') level = '初传旺相，多应近期当下。';
    else if (chu0.wangXiang === '相') level = '初传得相气，多应稍后一段时间。';
    else if (chu0.wangXiang === '休') level = '初传休气，偏旧事延续或应期稍缓。';
    else if (chu0.wangXiang === '囚') level = '初传受制，推进需等阻碍松动。';
    else if (chu0.wangXiang === '死') level = '初传死气，成事费力、应期偏远。';
    else level = '未设节令月建，旺相层次从略。';
    yingQiAndFocus.push({ title: '层次参考', body: level });
  }

  const q = (question ?? '').trim();
  if (q !== '') {
    const has = (words: string[]): boolean => words.some((w) => q.includes(w));
    const focuses: string[] = [];
    if (has(['财', '钱', '生意', '投资', '交易', '买卖', '收益', '赚', '合同款']))
      focuses.push('财富经营类：重点对照妻财、青龙/太常、日禄，以及玄武/天空的防欺条目。');
    if (has(['考', '学', '工作', '升职', '审批', '官司', '诉讼', '求职', '面试', '职位', '调动', '考试', '体制']))
      focuses.push('事业制度类：重点对照官鬼、父母、朱雀/贵人/勾陈、铸印，以及伏吟返吟的动静特征。');
    if (has(['婚', '恋', '感情', '复合', '对象', '结婚', '恋爱', '分手', '缘分', '相亲']))
      focuses.push('情感关系类：重点对照干支主客生合冲、六合/太阴/天后、妻财/官鬼，以及芜淫、解离、孤寡。');
    if (has(['病', '医', '健康', '出行', '寻物', '失物', '走失', '看病', '手术', '身体']))
      focuses.push('健康出行类：重点对照白虎/螣蛇/鬼墓、子孙（医药解忧）、驿马，以及玄武的动静线索。');
    if (focuses.length === 0)
      focuses.push('事由未匹配到专门类目：可先看宗门主调与三传走势，再结合干支主客与命局条目标定重点。');
    yingQiAndFocus.push({ title: '占问聚焦', body: `${focuses.join(' ')}` });
  }

  /* ---- 6. 组装 ---- */
  const textLines: string[] = [];
  textLines.push('观壬 · RenScope 离线参考批语');
  textLines.push(`盘面哈希：${pan.hash}（快照只读，本批语不改变盘面与哈希）`);
  textLines.push('');
  textLines.push(`【总括】${headline}`);
  textLines.push('');
  textLines.push('【宗门与课体】');
  for (const e of zongMenAndKeTi) textLines.push(`- ${e.title}：${e.body}`);
  textLines.push('');
  textLines.push('【三传走势】');
  for (const e of sanChuanFlow) textLines.push(`- ${e.title}：${e.body}`);
  textLines.push('');
  textLines.push('【主客与局法】');
  if (zhuKeAndPatterns.length === 0) textLines.push('- 未见特别局法，以宗门与三传为主。');
  for (const e of zhuKeAndPatterns) textLines.push(`- ${e.title}：${e.body}`);
  textLines.push('');
  textLines.push('【应期与切入点】');
  for (const e of yingQiAndFocus) textLines.push(`- ${e.title}：${e.body}`);
  textLines.push('');
  textLines.push(`【参考声明】${DISCLAIMER}`);

  return {
    headline,
    zongMenAndKeTi,
    sanChuanFlow,
    zhuKeAndPatterns,
    yingQiAndFocus,
    disclaimer: DISCLAIMER,
    text: textLines.join('\n'),
  };
}
