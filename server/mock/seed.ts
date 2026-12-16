import type {
  Approval,
  CanonNode,
  Chapter,
  Level,
  ModelInfo,
  NodeType,
  NodeTypeField,
  Project,
  Provider,
  RoleBinding,
  StudioState,
  Task,
  ValidationRule,
  Volume
} from '../../app/types/studio'
import { EMBEDDING_ROLE } from '../../app/types/enums'
import { SORT_ORDER_STEP } from '../../app/utils/sortOrder'

const chapterContent = {
  wg1: `雾是在后半夜漫上码头的。

沈知微提着灯站在北栈桥尽头，听见潮水一下一下推着木桩，像有人在很远的地方敲门。三年前，哥哥沈听澜也是在这样的雾里失踪的。那时他只留下一句话：“别沿着旧航线走。”

可雾港的规矩是，渡灯人不能离开灯。灯在，人就在；灯灭，人也就不必回来了。

她把灯举高了些。昏黄的光晕里，浮出一截被潮水送到脚边的缆绳，绳结是渡灯人独有的双环扣。缆绳的另一端没入雾中，绷得很直，像有人在那头轻轻扯了一下。`,
  wg2: `陆照把卷宗摊在灯下时，纸页已经被潮气浸得发软。

“北栈桥过去十年失踪过十一个人。”他说，“名册里都有名字，只有三年前那一页，被人整整齐齐地裁掉了。”

沈知微用指尖抚过装订线。裁口很新，可纸页边缘的霉斑又分明是旧的。

“你哥哥的名字，原本写在那一页上。”陆照压低声音，“还有守塔人顾青崖的签名。”

灯焰晃了一下。她忽然想起，哥哥失踪前一夜，曾问过她一个问题：“如果灯灭了，海还会认得回家的路吗？”`,
  wg3: `信是在清晨从门缝里塞进来的。没有邮戳，没有落款，信封上的字迹却和沈听澜一模一样。

只有一句话：“明日雾起，去旧码头，别带灯。”

沈知微把信翻过来。背面用铅笔描着一座塔的轮廓，塔身画了三道横线——那是灯塔密约里才有的记号。

她去找陆照，屋门虚掩着，桌上留着一碗没喝完的茶。茶还是温的。`,
  wg4: `守塔人把半张航海图铺在石台上，海风从窗孔灌进来，图纸的一角不停地抖。

“这不是航路图。”沈知微说。

“是航线自己长出来的样子。”顾青崖答，“每隔十三年，雾潮会把它翻出来一次。上一次，你父亲在上面画了一条线；再上一次，是我。”

图纸背面写满了名字，有些她认得，有些名字旁边只剩一个墨点。

“灯不是用来照路的。”老人看着她，“灯是用来告诉海，谁还没有回来。”`,
  sh1: `阿遥第一次见到那封信的时候，信封上什么也没写。

没有地址，没有收信人，只有一角被雨水泡开的墨迹，像一朵开败的花。可山里的老人说，这样的信，邮差必须送。

“送到哪里？”她问。

“信自己知道。”老人把油灯往她手里一塞，“它认得路。”`,
  qr1: `林见是在第七个清晨发现异常的。

录音笔里，前六天的内容一字不差地重复着同一段街道噪音：早点摊的油锅、七点零四分的洒水车、楼上孩子练琴时总按错的第三个音。

只有第七天多了一段。

那是一声很轻的敲门声，敲了三下，停了两秒，又敲了三下。他住的地方，根本没有门铃。`,
  qr2: `回响只保留一天，这是林见试过无数次才确认的规则。

每天早上七点，录音笔里的内容会被新的声音覆盖，像潮水抹平沙滩。可现在，第七天的录音里出现了前六天没有的东西。

他把音量调到最大。敲门声之后，有一个很轻的呼吸声，就在麦克风旁边。

那是他自己的呼吸。`,
  qr3: `“如果明天不会来，你今天想留下什么？”

林见在纸上写下这个问题时，窗外刚好响起七点零四分的洒水车声。他忽然意识到，自己已经记不起兄长的脸了。

录音笔的指示灯闪了一下，像在回答他。`
}

const nodeField = (
  key: string,
  label: string,
  type: NodeTypeField['type'],
  required = false,
  extra: Partial<NodeTypeField> = {}
): NodeTypeField => ({ key, label, type, required, ...extra })

const nodeTypeSeeds: Omit<NodeType, 'id' | 'projectId' | 'sortOrder' | 'meta'>[] = [
  {
    type: 'character',
    name: '人物',
    description: '故事中的人物及其当前状态。',
    icon: 'i-lucide-user-round',
    color: 'info',
    fields: [
      nodeField('appearance', '外貌', 'text'),
      nodeField('personality', '性格', 'text'),
      nodeField('goal', '目标', 'text'),
      nodeField('alive', '存活', 'boolean', false, { default: true }),
      nodeField('location', '当前位置', 'string')
    ]
  },
  {
    type: 'worldview',
    name: '世界观',
    description: '世界规则、限制与主题。',
    icon: 'i-lucide-globe-2',
    color: 'primary',
    fields: [
      nodeField('rule', '规则 / 设定', 'text', true),
      nodeField('scope', '适用范围', 'string'),
      nodeField('exception', '例外', 'text')
    ]
  },
  {
    type: 'scene',
    name: '场景',
    description: '一个可被写进章节的具体场景。',
    icon: 'i-lucide-layers',
    color: 'info',
    fields: [
      nodeField('time', '时间', 'string'),
      nodeField('place', '地点', 'string'),
      nodeField('goal', '场景目标', 'text')
    ]
  },
  {
    type: 'event',
    name: '事件',
    description: '在故事中发生过的事件。',
    icon: 'i-lucide-zap',
    color: 'warning',
    fields: [
      nodeField('time', '时间', 'string'),
      nodeField('place', '地点', 'string'),
      nodeField('result', '结果', 'text')
    ]
  },
  {
    type: 'backstory',
    name: '背景故事',
    description: '发生在主线之前、影响主线的内容。',
    icon: 'i-lucide-book-open',
    color: 'neutral',
    fields: [
      nodeField('period', '时期', 'string'),
      nodeField('content', '内容', 'text', true)
    ]
  },
  {
    type: 'quest',
    name: '任务',
    description: '人物需要完成的目标或委托。',
    icon: 'i-lucide-target',
    color: 'warning',
    fields: [
      nodeField('status', '状态', 'enum', true, { options: ['未开始', '进行中', '已完成'], default: '未开始' }),
      nodeField('assignee', '接取人', 'string'),
      nodeField('objective', '目标', 'text')
    ]
  },
  {
    type: 'skill',
    name: '技能',
    description: '人物掌握的能力或技艺。',
    icon: 'i-lucide-sparkles',
    color: 'success',
    fields: [
      nodeField('owner', '掌握者', 'string'),
      nodeField('mastery', '熟练度', 'enum', false, { options: ['入门', '熟练', '精通'], default: '入门' }),
      nodeField('limit', '限制', 'text')
    ]
  },
  {
    type: 'location',
    name: '地点',
    description: '故事中的地点、区域或路线。',
    icon: 'i-lucide-map-pin',
    color: 'success',
    fields: [
      nodeField('region', '所属区域', 'string'),
      nodeField('access', '通行', 'string'),
      nodeField('status', '状态', 'string')
    ]
  },
  {
    type: 'map',
    name: '地图',
    description: '作为节点保存的地图信息。',
    icon: 'i-lucide-map',
    color: 'success',
    fields: [
      nodeField('scope', '范围', 'string'),
      nodeField('layers', '图层', 'string'),
      nodeField('note', '说明', 'text')
    ]
  }
]

const levelSeeds: Record<string, { level: number, name: string, description: string | null }[]> = {
  wugang: [
    { level: 0, name: '细节层', description: '影响局部场景与细节的设定。' },
    { level: 1, name: '主要层', description: '影响多章的主要设定。' },
    { level: 2, name: '基础层', description: '影响全书的基础设定。' }
  ],
  shanhai: [
    { level: 0, name: '细节层', description: null },
    { level: 1, name: '主要层', description: null }
  ],
  qiri: [
    { level: 0, name: '细节层', description: null },
    { level: 1, name: '主要层', description: null }
  ]
}

export const DEFAULT_NODE_TYPE_SLUGS = ['character', 'worldview', 'scene', 'event'] as const

export function makeNodeTypes(projectId: string, slugs?: readonly string[]): NodeType[] {
  const seeds = slugs
    ? nodeTypeSeeds.filter(seed => slugs.includes(seed.type))
    : nodeTypeSeeds
  return seeds.map((seed, index) => ({
    id: `${projectId}-type-${seed.type}`,
    projectId,
    ...seed,
    fields: seed.fields.map(field => ({
      ...field,
      options: field.options ? [...field.options] : undefined
    })),
    sortOrder: (index + 1) * SORT_ORDER_STEP,
    meta: {}
  }))
}

export function makeLevels(projectId: string): Level[] {
  const seeds = levelSeeds[projectId] ?? [
    { level: 0, name: '细节层', description: null },
    { level: 1, name: '主要层', description: null }
  ]
  return seeds.map(seed => ({
    id: `${projectId}-level-${seed.level}`,
    projectId,
    name: seed.name,
    description: seed.description,
    level: seed.level
  }))
}

export function makeVolumes(
  projectId: string,
  seeds: Array<{ title: string, description?: string | null, status?: Volume['status'] }>
): Volume[] {
  return seeds.map((seed, index) => ({
    id: `${projectId}-volume-${index + 1}`,
    title: seed.title,
    description: seed.description ?? null,
    status: seed.status ?? 'planned',
    sortOrder: (index + 1) * SORT_ORDER_STEP
  }))
}

export const roleSeed: Omit<RoleBinding, 'id' | 'projectId'>[] = [
  { role: 'lead_editor', primary: 'claude-sonnet-4', backup: 'gpt-4.1', output: '锚点、大纲或 patch 提议', permission: '不改正文' },
  { role: 'author', primary: 'gpt-4.1', backup: 'qwen3:32b', output: '章节草稿', permission: '只写草稿' },
  { role: 'continuity_reviewer', primary: 'claude-sonnet-4', backup: 'gpt-4.1', output: '带证据的 issue 列表', permission: '只读' },
  { role: 'state_extractor', primary: 'gpt-4.1-mini', backup: 'qwen3:32b', output: '状态 / 关系 change 提议', permission: '只提议' },
  { role: 'style_editor', primary: 'qwen3:32b', backup: 'gpt-4.1', output: '修订稿', permission: '只写草稿 / 修订稿' },
  { role: EMBEDDING_ROLE, primary: 'BAAI/bge-m3', backup: 'BAAI/bge-m3', output: '文本向量', permission: '只读' },
  { role: 'worldbuilding_manager', primary: 'claude-sonnet-4', backup: 'gpt-4.1', output: '世界观节点与关系维护', permission: '只写设定草稿' }
]

export function createStudioSeed(): StudioState {
  const projects: Project[] = [
    {
      id: 'wugang',
      title: '雾港纪事',
      genre: 'eastern_mystery',
      premise: '每逢大雾，雾港便有人失踪。渡灯人少女沈知微循着一条废弃航线，寻找三年前消失在雾里的兄长。',
      status: 'serializing',
      cover: 'amber',
      targetWords: 300000,
      wordCount: 86420,
      chapterCount: 5,
      updatedAt: '2 小时前',
      volumes: makeVolumes('wugang', [
        {
          title: '雾上来客',
          description: '雾港失踪案的开端，沈知微第一次沿着旧航线寻找兄长。',
          status: 'writing'
        },
        {
          title: '潮下之城',
          description: '旧航线指向潮下旧城，失踪案与旧码头的关系逐渐浮现。',
          status: 'planned'
        }
      ])
    },
    {
      id: 'shanhai',
      title: '山海邮差',
      genre: 'road_fantasy',
      premise: '一个送不出信的邮差，沿着只存在于旧地图上的山路，替亡者把最后一封信送到收信人手里。',
      status: 'draft',
      cover: 'jade',
      targetWords: 180000,
      wordCount: 8600,
      chapterCount: 2,
      updatedAt: '昨天',
      volumes: makeVolumes('shanhai', [
        {
          title: '无地址的信',
          description: '一封没有地址的信，让邮差走上旧地图里的山路。',
          status: 'writing'
        }
      ])
    },
    {
      id: 'qiri',
      title: '七日回响',
      genre: 'mystery',
      premise: '城市每天清晨都会重置一次记忆，只有录音师林见保留了七天的回响。',
      status: 'completed',
      cover: 'indigo',
      targetWords: 60000,
      wordCount: 58740,
      chapterCount: 3,
      updatedAt: '3 天前',
      volumes: makeVolumes('qiri', [
        {
          title: '第七个清晨',
          description: '记忆每天重置，林见在第七天留下声音证据。',
          status: 'completed'
        }
      ])
    }
  ]

  const chapters: Omit<Chapter, 'sortOrder'>[] = [
    {
      id: 'wg-ch1',
      projectId: 'wugang',
      volume: '雾上来客',
      title: '第一章 潮声里的名字',
      status: 'canon',
      words: 3240,
      updatedAt: '2 小时前',
      summary: '沈知微在北栈桥守灯，潮水送来一截双环扣缆绳。',
      content: chapterContent.wg1
    },
    {
      id: 'wg-ch2',
      projectId: 'wugang',
      volume: '雾上来客',
      title: '第二章 灯下无影',
      status: 'canon',
      words: 3680,
      updatedAt: '昨天',
      summary: '陆照带来失踪案旧卷宗，两人发现渡灯名册缺了一页。',
      content: chapterContent.wg2
    },
    {
      id: 'wg-ch3',
      projectId: 'wugang',
      volume: '雾上来客',
      title: '第三章 北栈桥的来信',
      status: 'draft',
      words: 1460,
      updatedAt: '18 分钟前',
      summary: '一封没有寄信人的信，指向旧码头与守塔人。',
      content: chapterContent.wg3
    },
    {
      id: 'wg-ch4',
      projectId: 'wugang',
      volume: '潮下之城',
      title: '第四章 未寄出的航线',
      status: 'review',
      words: 2180,
      updatedAt: '昨晚',
      summary: '守塔人交出半张旧航海图，旧航线的真相初现。',
      content: chapterContent.wg4
    },
    {
      id: 'wg-ch5',
      projectId: 'wugang',
      volume: '潮下之城',
      title: '第五章 雾中摆渡人',
      status: 'planned',
      words: 0,
      updatedAt: '—',
      summary: '尚未规划。',
      content: ''
    },
    {
      id: 'sh-ch1',
      projectId: 'shanhai',
      volume: '无地址的信',
      title: '第一章 第一封无地址的信',
      status: 'draft',
      words: 980,
      updatedAt: '昨天',
      summary: '阿遥在山神庙接到一封没有地址的信。',
      content: chapterContent.sh1
    },
    {
      id: 'sh-ch2',
      projectId: 'shanhai',
      volume: '无地址的信',
      title: '第二章 收信人不存在',
      status: 'planned',
      words: 0,
      updatedAt: '—',
      summary: '尚未规划。',
      content: ''
    },
    {
      id: 'qr-ch1',
      projectId: 'qiri',
      volume: '第七个清晨',
      title: '第一章 第七个清晨',
      status: 'canon',
      words: 2890,
      updatedAt: '3 天前',
      summary: '林见在第七天的录音里听到了一段敲门声。',
      content: chapterContent.qr1
    },
    {
      id: 'qr-ch2',
      projectId: 'qiri',
      volume: '第七个清晨',
      title: '第二章 回响的缺口',
      status: 'canon',
      words: 2610,
      updatedAt: '3 天前',
      summary: '回响只保留一天，敲门声却来自未来。',
      content: chapterContent.qr2
    },
    {
      id: 'qr-ch3',
      projectId: 'qiri',
      volume: '第七个清晨',
      title: '第三章 明日不再来',
      status: 'canon',
      words: 2410,
      updatedAt: '3 天前',
      summary: '林见决定在记忆重置前留下些什么。',
      content: chapterContent.qr3
    }
  ]

  const nodeTypes: NodeType[] = ['wugang', 'shanhai', 'qiri'].flatMap(projectId => makeNodeTypes(projectId))
  const levels: Level[] = ['wugang', 'shanhai', 'qiri'].flatMap(projectId => makeLevels(projectId))

  const nodes: CanonNode[] = [
    {
      id: 'wg-shen',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-character',
      levelId: 'wugang-level-2',
      name: '沈知微',
      description: '雾港最后一位年轻渡灯人，替亡父守着北栈桥的灯。',
      data: {
        appearance: '身形清瘦，左眉有一道浅疤',
        personality: '克制、固执，习惯先听完再开口',
        goal: '找到兄长沈听澜，弄清旧航线真相',
        alive: true,
        location: '北栈桥'
      },
      meta: {}
    },
    {
      id: 'wg-lu',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-character',
      levelId: 'wugang-level-1',
      name: '陆照',
      description: '前船行账房，因一笔旧账留在雾港，熟悉每一条暗渠。',
      data: {
        appearance: '深色长衫，袖口总沾着灯灰',
        personality: '谨慎，习惯把信息说一半藏一半',
        goal: '查清船行旧账与失踪案的关系',
        alive: true,
        location: '旧码头'
      },
      meta: {}
    },
    {
      id: 'wg-gu',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-character',
      levelId: 'wugang-level-0',
      name: '顾青崖',
      description: '残灯灯塔的守塔人，灯塔密约的立约者之一。',
      data: {
        appearance: '高瘦，右手常年戴着一枚铜环',
        personality: '沉默寡言，说话像在念旧信',
        goal: '在雾潮到来前完成最后一轮旧航线维护',
        alive: true,
        location: '残灯灯塔'
      },
      meta: {}
    },
    {
      id: 'wg-tide',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-worldview',
      levelId: 'wugang-level-2',
      name: '潮汐律',
      description: '雾夜潮位超过七尺时旧航线显形；灯灭者不得返港。',
      data: {
        rule: '雾夜潮位超过七尺时旧航线显形；灯灭者不得返港。',
        scope: '全书',
        exception: '守塔人可熄灭自己的灯'
      },
      meta: {}
    },
    {
      id: 'wg-theme',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-worldview',
      levelId: 'wugang-level-2',
      name: '归乡与代偿',
      description: '书中人物都在用失去的东西，换取一次回头。',
      data: {
        rule: '人物都在用失去的东西，换取一次回头。',
        scope: '全书'
      },
      meta: {}
    },
    {
      id: 'wg-quest-brother',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-quest',
      levelId: 'wugang-level-1',
      name: '找回沈听澜',
      description: '在雾夜旧航线上寻找三年前失踪的兄长。',
      data: {
        status: '进行中',
        assignee: '沈知微',
        objective: '在雾夜旧航线上寻找三年前失踪的兄长。'
      },
      meta: {}
    },
    {
      id: 'wg-skill-lamp',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-skill',
      levelId: 'wugang-level-1',
      name: '渡灯术',
      description: '以渡灯在雾中标记归途，潮位足够时最稳定。',
      data: {
        owner: '沈知微',
        mastery: '入门',
        limit: '灯灭即失效'
      },
      meta: {}
    },
    {
      id: 'wg-wugang',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-location',
      levelId: 'wugang-level-2',
      name: '雾港',
      description: '海雾终年不散的港城，上城依山，下码头临海。',
      data: {
        region: '北境海域',
        access: '夜间封航',
        status: '海雾终年不散'
      },
      meta: {}
    },
    {
      id: 'wg-bridge',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-location',
      levelId: 'wugang-level-1',
      name: '北栈桥',
      description: '渡灯人守灯的栈桥，旧航线在此显形。',
      data: {
        region: '雾港',
        access: '雾夜开放',
        status: '渡灯人守灯'
      },
      meta: {}
    },
    {
      id: 'wg-oldpier',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-location',
      levelId: 'wugang-level-1',
      name: '旧码头',
      description: '废弃多年的旧码头，雾夜里仍有船靠岸。',
      data: {
        region: '雾港',
        access: '废弃但可用',
        status: '雾夜里仍有船靠岸'
      },
      meta: {}
    },
    {
      id: 'wg-lighthouse',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-location',
      levelId: 'wugang-level-0',
      name: '残灯灯塔',
      description: '建在礁石上的灯塔，守塔人顾青崖的居所。',
      data: {
        region: '雾港外海',
        access: '需乘船',
        status: '有人守塔'
      },
      meta: {}
    },
    {
      id: 'wg-under',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-location',
      levelId: 'wugang-level-1',
      name: '潮下城',
      description: '退潮时露出入口的海下旧城，旧航线的终点。',
      data: {
        region: '雾港外海',
        access: '雾夜 · 潮位七尺',
        status: '退潮时露出入口'
      },
      meta: {}
    },
    {
      id: 'wg-oldroute',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-location',
      levelId: 'wugang-level-1',
      name: '旧航线',
      description: '从北栈桥出发、通往潮下城的旧航道。',
      data: {
        region: '雾港外海',
        access: '雾夜 · 潮位七尺',
        status: '只在雾夜显形'
      },
      meta: {}
    },
    {
      id: 'wg-scene-oldpier',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-scene',
      levelId: 'wugang-level-0',
      name: '旧码头夜渡',
      description: '沈知微在雾夜前往旧码头赴约。',
      data: {
        time: '第三日雾夜',
        place: '旧码头',
        goal: '接住来自旧码头的信'
      },
      meta: {}
    },
    {
      id: 'wg-event-sinking',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-event',
      levelId: 'wugang-level-1',
      name: '雾夜沉船',
      description: '三年前的雾夜，沈听澜在旧航线上失踪。',
      data: {
        time: '三年前雾夜',
        place: '北栈桥外海',
        result: '沈听澜失踪'
      },
      meta: {}
    },
    {
      id: 'wg-backstory-tide',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-backstory',
      levelId: 'wugang-level-2',
      name: '雾港大潮',
      description: '十三年前的大潮之后，守塔人与船行立下灯塔密约。',
      data: {
        period: '十三年前',
        content: '大潮之后，守塔人与船行每隔十三年共同维护旧航线。'
      },
      meta: {}
    },
    {
      id: 'wg-map',
      projectId: 'wugang',
      nodeTypeId: 'wugang-type-map',
      levelId: 'wugang-level-2',
      name: '雾港总图',
      description: '雾港上城、码头与外海的行政区划图，记录主要地点与旧航线。',
      data: {
        scope: '雾港及外海',
        layers: '底图、行政区、旧航线',
        note: '北栈桥到潮下城的旧航线只在雾夜显形。'
      },
      meta: {}
    },
    {
      id: 'sh-aya',
      projectId: 'shanhai',
      nodeTypeId: 'shanhai-type-character',
      levelId: 'shanhai-level-1',
      name: '阿遥',
      description: '被师父留在山下的年轻邮差，送不出一封没有地址的信就不肯回头。',
      data: {
        appearance: '灰扑扑的旧邮差服，背一只磨白的邮包',
        personality: '执拗，认路不认人',
        goal: '把第一封无地址的信亲手送到',
        alive: true,
        location: '无妄山'
      },
      meta: {}
    },
    {
      id: 'sh-oldman',
      projectId: 'shanhai',
      nodeTypeId: 'shanhai-type-character',
      levelId: 'shanhai-level-1',
      name: '老邮差',
      description: '阿遥的师父，三十年前送过一封同样的信。',
      data: {
        appearance: '背驼得厉害，走路却比年轻人稳',
        personality: '沉默寡言，喜欢用山路比喻',
        goal: '让阿遥完成自己当年没送完的信',
        alive: true,
        location: '山神庙'
      },
      meta: {}
    },
    {
      id: 'sh-rule',
      projectId: 'shanhai',
      nodeTypeId: 'shanhai-type-worldview',
      levelId: 'shanhai-level-1',
      name: '信必亲送',
      description: '无论收信人是否还在，信必须由邮差亲手交到对方手里。',
      data: {
        rule: '无论收信人是否还在，信必须由邮差亲手交到对方手里。',
        scope: '所有邮差',
        exception: '无人签收时可带回山神庙'
      },
      meta: {}
    },
    {
      id: 'sh-quest-letter',
      projectId: 'shanhai',
      nodeTypeId: 'shanhai-type-quest',
      levelId: 'shanhai-level-0',
      name: '送达无地址的信',
      description: '把第一封没有地址的信送到收信人手里。',
      data: {
        status: '进行中',
        assignee: '阿遥',
        objective: '把第一封没有地址的信送到收信人手里。'
      },
      meta: {}
    },
    {
      id: 'sh-skill-path',
      projectId: 'shanhai',
      nodeTypeId: 'shanhai-type-skill',
      levelId: 'shanhai-level-0',
      name: '认路',
      description: '只凭旧地图和山势就能辨认同一条山路。',
      data: {
        owner: '阿遥',
        mastery: '入门',
        limit: '只认得旧地图上的路'
      },
      meta: {}
    },
    {
      id: 'sh-shan',
      projectId: 'shanhai',
      nodeTypeId: 'shanhai-type-location',
      levelId: 'shanhai-level-1',
      name: '无妄山',
      description: '西南群山中的孤山，旧地图上只有一条上山的路。',
      data: {
        region: '西南群山',
        access: '仅山路',
        status: '旧地图上只有一条上山的路'
      },
      meta: {}
    },
    {
      id: 'sh-temple',
      projectId: 'shanhai',
      nodeTypeId: 'shanhai-type-location',
      levelId: 'shanhai-level-0',
      name: '山神庙',
      description: '山腰的废弃小庙，供桌上常年点着一盏油灯。',
      data: {
        region: '无妄山',
        access: '山路步行两小时',
        status: '废弃但有人守'
      },
      meta: {}
    },
    {
      id: 'sh-scene-temple',
      projectId: 'shanhai',
      nodeTypeId: 'shanhai-type-scene',
      levelId: 'shanhai-level-0',
      name: '山神庙避雨',
      description: '阿遥在山神庙里接过第一封无地址的信。',
      data: {
        time: '雨夜',
        place: '山神庙',
        goal: '接下第一封无地址的信'
      },
      meta: {}
    },
    {
      id: 'sh-map',
      projectId: 'shanhai',
      nodeTypeId: 'shanhai-type-map',
      levelId: 'shanhai-level-1',
      name: '无妄山旧图',
      description: '阿遥师父留下的旧地图，只画了上山的那条路。',
      data: {
        scope: '无妄山及周边山路',
        layers: '底图、山路',
        note: '只有一条上山的路。'
      },
      meta: {}
    },
    {
      id: 'qr-lin',
      projectId: 'qiri',
      nodeTypeId: 'qiri-type-character',
      levelId: 'qiri-level-1',
      name: '林见',
      description: '独居的录音师，发现城市的记忆每天都会被重置。',
      data: {
        appearance: '黑眼圈很深，总戴着耳机',
        personality: '安静、执拗，习惯把声音录下来',
        goal: '在记忆重置前留下证据',
        alive: true,
        location: '望江路旧公寓'
      },
      meta: {}
    },
    {
      id: 'qr-rule',
      projectId: 'qiri',
      nodeTypeId: 'qiri-type-worldview',
      levelId: 'qiri-level-1',
      name: '七日回响',
      description: '城市每日重置一次记忆，录音设备只能回溯上一日。',
      data: {
        rule: '城市每日重置一次记忆，录音设备只能回溯上一日。',
        scope: '全书',
        exception: '未知'
      },
      meta: {}
    },
    {
      id: 'qr-quest-evidence',
      projectId: 'qiri',
      nodeTypeId: 'qiri-type-quest',
      levelId: 'qiri-level-0',
      name: '留下不被重置的证据',
      description: '在记忆重置前，把第七天的回响保存下来。',
      data: {
        status: '进行中',
        assignee: '林见',
        objective: '把第七天的回响保存下来。'
      },
      meta: {}
    },
    {
      id: 'qr-skill-echo',
      projectId: 'qiri',
      nodeTypeId: 'qiri-type-skill',
      levelId: 'qiri-level-0',
      name: '回响辨听',
      description: '能从重复的街道噪音里分辨出不属于当天的那一段。',
      data: {
        owner: '林见',
        mastery: '熟练',
        limit: '只能辨认上一日'
      },
      meta: {}
    },
    {
      id: 'qr-city',
      projectId: 'qiri',
      nodeTypeId: 'qiri-type-location',
      levelId: 'qiri-level-0',
      name: '望江路',
      description: '林见居住的旧街区，七点零四分总有洒水车经过。',
      data: {
        region: '旧街区',
        access: '步行',
        status: '七点零四分的洒水车'
      },
      meta: {}
    },
    {
      id: 'qr-event-echo',
      projectId: 'qiri',
      nodeTypeId: 'qiri-type-event',
      levelId: 'qiri-level-0',
      name: '第七天的敲门声',
      description: '第七天的录音里多了一段不属于过去的敲门声。',
      data: {
        time: '第七个清晨',
        place: '望江路旧公寓',
        result: '录音里出现敲门声'
      },
      meta: {}
    },
    {
      id: 'qr-backstory-recorder',
      projectId: 'qiri',
      nodeTypeId: 'qiri-type-backstory',
      levelId: 'qiri-level-1',
      name: '兄长的录音笔',
      description: '录音笔是兄长的遗物，也是唯一能保留上一日回响的载体。',
      data: {
        period: '数年前',
        content: '兄长留下的一支旧式录音笔。'
      },
      meta: {}
    },
    {
      id: 'qr-map',
      projectId: 'qiri',
      nodeTypeId: 'qiri-type-map',
      levelId: 'qiri-level-0',
      name: '望江路街区图',
      description: '望江路及周边街区的示意图。',
      data: {
        scope: '望江路及周边',
        layers: '底图、街区',
        note: '七点零四分洒水车经过的路线。'
      },
      meta: {}
    }
  ]

  const approvals: Approval[] = [
    {
      id: 'ap-1',
      projectId: 'wugang',
      kind: 'setting_change',
      title: '人物位置：沈知微 → 旧码头',
      description: '状态抽取认为第二章后沈知微已抵达旧码头，但正文只写了“她去找陆照”。',
      source: '状态抽取 · 第二章',
      risk: 'medium',
      evidence: '第三章：「她去找陆照，屋门虚掩着……」',
      diff: [
        { label: '当前位置', value: '北栈桥 → 旧码头' },
        { label: '证据', value: '第三章 · 第 2 段' }
      ],
      status: 'pending',
      createdAt: '18 分钟前'
    },
    {
      id: 'ap-2',
      projectId: 'wugang',
      kind: 'chapter_submit',
      title: '第三章 北栈桥的来信',
      description: '草稿已完成校验，等待确认后提交为正典修订。',
      source: '章节工作流 · 第三章',
      risk: 'medium',
      evidence: '新增 4 条断言、1 条人物状态，必选锚点全部满足。',
      diff: [
        { label: '新增断言', value: '4 条' },
        { label: '人物状态', value: '1 条' },
        { label: '未满足义务', value: '0 条' }
      ],
      status: 'pending',
      createdAt: '1 小时前'
    },
    {
      id: 'ap-3',
      projectId: 'wugang',
      kind: 'new_node',
      title: '新增节点：潮下城（地点）',
      description: '第四章的航海图引出退潮时才会显露的海下旧城。',
      source: '设定同步 · 第四章',
      risk: 'low',
      evidence: '第四章：「是航线自己长出来的样子。」',
      diff: [
        { label: '类型', value: '地点' },
        { label: '作用域', value: '全书' },
        { label: '显露条件', value: '雾夜 · 潮位七尺' }
      ],
      status: 'pending',
      createdAt: '2 小时前'
    },
    {
      id: 'ap-4',
      projectId: 'shanhai',
      kind: 'chapter_submit',
      title: '第一章 第一封无地址的信',
      description: '草稿已生成，等待确认首章的世界观钩子与角色出场。',
      source: '章节工作流 · 第一章',
      risk: 'low',
      evidence: '新增 3 条断言，包含规则「信必亲送」。',
      diff: [
        { label: '新增断言', value: '3 条' },
        { label: '人物状态', value: '1 条' },
        { label: '未满足义务', value: '1 条' }
      ],
      status: 'pending',
      createdAt: '昨天'
    },
    {
      id: 'ap-5',
      projectId: 'wugang',
      kind: 'setting_change',
      title: '新增地点：旧码头',
      description: '第一章已批准的正典修订附带新增地点。',
      source: '人工审批 · 第一章',
      risk: 'low',
      evidence: '第一章：北栈桥尽头与旧航线。',
      diff: [
        { label: '类型', value: '地点' },
        { label: '版本', value: 'v2' }
      ],
      status: 'approved',
      createdAt: '昨天'
    }
  ]

  const tasks: Task[] = [
    {
      id: 'tk-1',
      projectId: 'wugang',
      title: '第三章 正文起草',
      role: 'author',
      model: 'gpt-4.1',
      status: 'running',
      progress: 68,
      updatedAt: '运行中 · 2 分钟',
      summary: '按章 patch 与上下文清单渲染正文，保留强制断言。'
    },
    {
      id: 'tk-2',
      projectId: 'wugang',
      title: '第二章 连续性审校',
      role: 'continuity_reviewer',
      model: 'claude-sonnet-4',
      status: 'blocked',
      updatedAt: '等待人工裁决',
      summary: '名册缺页与角色认知边界冲突，需要作者确认。'
    },
    {
      id: 'tk-3',
      projectId: 'wugang',
      title: '第二章 状态抽取',
      role: 'state_extractor',
      model: 'gpt-4.1-mini',
      status: 'queued',
      updatedAt: '排队中',
      summary: '从第二章提取人物位置、关系与证据。'
    },
    {
      id: 'tk-4',
      projectId: 'wugang',
      title: '第四章 锚点规划',
      role: 'lead_editor',
      model: 'claude-sonnet-4',
      status: 'done',
      updatedAt: '1 小时前',
      summary: '生成 6 个必选锚点与 3 个可选锚点。'
    },
    {
      id: 'tk-5',
      projectId: 'wugang',
      title: '第一章 语言润色',
      role: 'style_editor',
      model: 'qwen3:32b',
      status: 'done',
      updatedAt: '昨天',
      summary: '统一对白节奏与叙述视角。'
    },
    {
      id: 'tk-6',
      projectId: 'shanhai',
      title: '第一章 正文起草',
      role: 'author',
      model: 'gpt-4.1',
      status: 'queued',
      updatedAt: '排队中',
      summary: '按第一章大纲生成初稿。'
    },
    {
      id: 'tk-7',
      projectId: 'shanhai',
      title: '世界观同步',
      role: 'worldbuilding_manager',
      model: 'claude-sonnet-4',
      status: 'done',
      updatedAt: '昨天',
      summary: '补齐无妄山与山神庙的地理关系。'
    },
    {
      id: 'tk-8',
      projectId: 'qiri',
      title: '卷末复盘',
      role: 'continuity_reviewer',
      model: 'claude-sonnet-4',
      status: 'done',
      updatedAt: '3 天前',
      summary: '检查七日周期与回响规则的边界一致性。'
    }
  ]

  const providers: Provider[] = [
    {
      id: 'openai',
      name: 'OpenAI 兼容',
      protocol: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      status: 'unconfigured',
      keyHint: '—',
      hasKey: false,
      modelCount: 2,
      lastSync: '—'
    },
    {
      id: 'anthropic',
      name: 'Anthropic',
      protocol: 'anthropic',
      baseUrl: 'https://api.anthropic.com',
      status: 'unconfigured',
      keyHint: '—',
      hasKey: false,
      modelCount: 1,
      lastSync: '—'
    },
    {
      id: 'ollama',
      name: 'Ollama（本地）',
      protocol: 'ollama',
      baseUrl: 'http://127.0.0.1:11434',
      status: 'configured',
      keyHint: '无需密钥',
      hasKey: false,
      modelCount: 1,
      lastSync: '—'
    },
    {
      id: 'openrouter',
      name: 'OpenRouter',
      protocol: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      status: 'unconfigured',
      keyHint: '—',
      hasKey: false,
      modelCount: 0,
      lastSync: '—'
    },
    {
      id: 'bge-api',
      name: 'BGE-M3 API',
      protocol: 'openai',
      baseUrl: 'https://api.siliconflow.cn/v1',
      status: 'unconfigured',
      keyHint: '—',
      hasKey: false,
      modelCount: 1,
      lastSync: '—'
    }
  ]

  const models: ModelInfo[] = [
    {
      id: 'gpt-4.1',
      name: 'GPT-4.1',
      provider: 'OpenAI 兼容',
      providerId: 'openai',
      contextWindow: '1M',
      maxOutput: '32k',
      caps: ['流式', '结构化输出', '工具', '视觉'],
      price: '$2 / $8 每百万 token'
    },
    {
      id: 'gpt-4.1-mini',
      name: 'GPT-4.1 mini',
      provider: 'OpenAI 兼容',
      providerId: 'openai',
      contextWindow: '1M',
      maxOutput: '32k',
      caps: ['流式', '结构化输出', '工具'],
      price: '$0.4 / $1.6 每百万 token'
    },
    {
      id: 'claude-sonnet-4',
      name: 'Claude Sonnet 4',
      provider: 'Anthropic',
      providerId: 'anthropic',
      contextWindow: '200k',
      maxOutput: '64k',
      caps: ['流式', '结构化输出', '工具', '视觉'],
      price: '$3 / $15 每百万 token'
    },
    {
      id: 'qwen3:32b',
      name: 'Qwen3 32B',
      provider: 'Ollama（本地）',
      providerId: 'ollama',
      contextWindow: '128k',
      maxOutput: '16k',
      caps: ['流式', '结构化输出', '工具'],
      price: '本地运行'
    },
    {
      id: 'BAAI/bge-m3',
      name: 'bge-m3',
      provider: 'BGE-M3 API',
      providerId: 'bge-api',
      contextWindow: '8k',
      maxOutput: '—',
      caps: ['Embedding'],
      price: '—'
    }
  ]

  const roleBindings: RoleBinding[]
    = ['wugang', 'shanhai', 'qiri'].flatMap(projectId =>
      roleSeed.map((seed, index) => ({
        id: `rb-${projectId}-${index + 1}`,
        projectId,
        ...seed
      }))
    )

  const stressProject = projects.find(project => project.id === 'wugang')
  if (stressProject) {
    const stressVolume: Volume = {
      id: 'wugang-volume-stress',
      title: '千章测试',
      description: '1000 章压力测试数据，用于验证章节分页、虚拟渲染和缓存。',
      status: 'writing',
      sortOrder: (stressProject.volumes.length + 1) * SORT_ORDER_STEP
    }
    stressProject.volumes.push(stressVolume)
    stressProject.chapterCount += 1000
    for (let index = 1; index <= 1000; index += 1) {
      chapters.push({
        id: `wg-stress-${String(index).padStart(4, '0')}`,
        projectId: 'wugang',
        volume: stressVolume.title,
        title: `千章测试 ${String(index).padStart(4, '0')}`,
        status: index % 20 === 0 ? 'review' : index % 11 === 0 ? 'planned' : 'draft',
        words: 0,
        updatedAt: index === 1000 ? '刚刚' : '1 小时前',
        summary: `第 ${index} 个千章测试章节，用于验证章节列表的分页、虚拟渲染和缓存。`,
        content: ''
      })
    }
  }

  const chapterSortCounters = new Map<string, number>()
  const orderedChapters: Chapter[] = chapters.map((chapter) => {
    const key = `${chapter.projectId}:${chapter.volume}`
    const sortIndex = (chapterSortCounters.get(key) ?? 0) + 1
    chapterSortCounters.set(key, sortIndex)
    return {
      ...chapter,
      sortOrder: sortIndex * SORT_ORDER_STEP
    }
  })

  // 高频统计缓存：服务层维护，种子数据也统一按章节汇总。
  for (const project of projects) {
    const projectChapters = orderedChapters.filter(chapter => chapter.projectId === project.id)
    project.chapterCount = projectChapters.length
    project.wordCount = projectChapters.reduce((total, chapter) => total + chapter.words, 0)
  }

  const validationRules: ValidationRule[] = projects.flatMap(project => [
    {
      id: `vr-${project.id}-world`,
      projectId: project.id,
      name: '世界规则一致性',
      description: '检查 AI 审批时，正文是否违反已登记的世界规则。',
      instruction: '检查本章正文是否违反已登记的世界规则。若发现冲突，请引用对应规则名称、正文证据和冲突点；没有冲突时明确说明通过。',
      severity: 'blocker',
      enabled: true,
      updatedAt: '1 小时前'
    },
    {
      id: `vr-${project.id}-knowledge`,
      projectId: project.id,
      name: '人物知情边界',
      description: '防止人物提前知道尚未通过剧情获得的信息。',
      instruction: '检查人物是否使用了前文尚未通过可见事件、对话或物品获得的信息。指出人物、信息内容、当前章节位置，并给出前文依据。',
      severity: 'warning',
      enabled: true,
      updatedAt: '1 小时前'
    },
    {
      id: `vr-${project.id}-continuity`,
      projectId: project.id,
      name: '前文连续性',
      description: '检查章节与前文的时间、地点和人物状态是否衔接。',
      instruction: '检查本章与前文在时间、地点、人物状态和已发生事件上的矛盾。只报告有证据的冲突，并引用前文章节与正文位置。',
      severity: 'warning',
      enabled: true,
      updatedAt: '1 小时前'
    },
    {
      id: `vr-${project.id}-style`,
      projectId: project.id,
      name: '冗长与重复',
      description: '给 AI 审批的风格类建议规则。',
      instruction: '检查正文中重复解释、信息堆叠或拖慢节奏的段落，给出可以删改的具体句子或段落，不要重写整章。',
      severity: 'suggestion',
      enabled: true,
      updatedAt: '1 小时前'
    }
  ])

  return {
    projects,
    chapters: orderedChapters,
    chapterRelations: [],
    validationRules,
    nodes,
    nodeTypes,
    levels,
    approvals,
    tasks,
    providers,
    providerCredentials: [],
    models,
    roleBindings,
    embeddings: []
  }
}
