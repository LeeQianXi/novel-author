import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type {
  Approval,
  CanonNode,
  Chapter,
  CoverKey,
  ModelInfo,
  NodeType,
  Project,
  Provider,
  RoleBinding,
  SemanticColor,
  Task
} from '~/types/studio'
import { countWords } from '~/utils/studio'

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

const roleSeed: Omit<RoleBinding, 'id' | 'projectId'>[] = [
  { role: '规划 / 主编', primary: 'claude-sonnet-4', backup: 'gpt-4.1', output: '锚点、大纲或 patch 提议', permission: '不改正文' },
  { role: '作者', primary: 'gpt-4.1', backup: 'qwen3:32b', output: '章节草稿', permission: '只写草稿' },
  { role: '连续性审校', primary: 'claude-sonnet-4', backup: 'gpt-4.1', output: '带证据的 issue 列表', permission: '只读' },
  { role: '状态抽取', primary: 'gpt-4.1-mini', backup: 'qwen3:32b', output: '状态 / 关系 change 提议', permission: '只提议' },
  { role: '风格编辑', primary: 'qwen3:32b', backup: 'gpt-4.1', output: '修订稿', permission: '只写草稿 / 修订稿' }
]

export const useStudioStore = defineStore('studio', () => {
  const projects = ref<Project[]>([
    {
      id: 'wugang',
      title: '雾港纪事',
      genre: '东方悬疑',
      premise: '每逢大雾，雾港便有人失踪。渡灯人少女沈知微循着一条废弃航线，寻找三年前消失在雾里的兄长。',
      status: '连载中',
      cover: 'amber',
      targetWords: 300000,
      wordCount: 86420,
      updatedAt: '2 小时前',
      volumes: ['第一卷 雾上来客', '第二卷 潮下之城']
    },
    {
      id: 'shanhai',
      title: '山海邮差',
      genre: '公路奇幻',
      premise: '一个送不出信的邮差，沿着只存在于旧地图上的山路，替亡者把最后一封信送到收信人手里。',
      status: '筹备中',
      cover: 'jade',
      targetWords: 180000,
      wordCount: 8600,
      updatedAt: '昨天',
      volumes: ['第一卷 无地址的信']
    },
    {
      id: 'qiri',
      title: '七日回响',
      genre: '悬疑推理',
      premise: '城市每天清晨都会重置一次记忆，只有录音师林见保留了七天的回响。',
      status: '已完结',
      cover: 'indigo',
      targetWords: 60000,
      wordCount: 58740,
      updatedAt: '3 天前',
      volumes: ['第一卷 第七个清晨']
    }
  ])

  const chapters = ref<Chapter[]>([
    {
      id: 'wg-ch1',
      projectId: 'wugang',
      volume: '第一卷 雾上来客',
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
      volume: '第一卷 雾上来客',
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
      volume: '第一卷 雾上来客',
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
      volume: '第二卷 潮下之城',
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
      volume: '第二卷 潮下之城',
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
      volume: '第一卷 无地址的信',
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
      volume: '第一卷 无地址的信',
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
      volume: '第一卷 第七个清晨',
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
      volume: '第一卷 第七个清晨',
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
      volume: '第一卷 第七个清晨',
      title: '第三章 明日不再来',
      status: 'canon',
      words: 2410,
      updatedAt: '3 天前',
      summary: '林见决定在记忆重置前留下些什么。',
      content: chapterContent.qr3
    }
  ])

  const nodeTypes = ref<NodeType[]>([
    { id: 'character', name: '人物', color: 'info', icon: 'i-lucide-user-round' },
    { id: 'worldview', name: '世界观', color: 'primary', icon: 'i-lucide-globe-2' },
    { id: 'scene', name: '场景', color: 'info', icon: 'i-lucide-layers' },
    { id: 'event', name: '事件', color: 'warning', icon: 'i-lucide-zap' },
    { id: 'backstory', name: '背景故事', color: 'neutral', icon: 'i-lucide-book-open' },
    { id: 'map', name: '地图', color: 'success', icon: 'i-lucide-map' },
    { id: 'quest', name: '任务', color: 'warning', icon: 'i-lucide-target' },
    { id: 'skill', name: '技能', color: 'success', icon: 'i-lucide-sparkles' },
    { id: 'location', name: '地点', color: 'success', icon: 'i-lucide-map-pin' },
    { id: 'route', name: '路线', color: 'success', icon: 'i-lucide-route' },
    { id: 'organization', name: '组织', color: 'secondary', icon: 'i-lucide-building-2' },
    { id: 'item', name: '物品', color: 'neutral', icon: 'i-lucide-package' },
    { id: 'plotline', name: '剧情线', color: 'secondary', icon: 'i-lucide-route' }
  ])

  const nodes = ref<CanonNode[]>([
    {
      id: 'wg-shen',
      projectId: 'wugang',
      typeId: 'character',
      name: '沈知微',
      scope: '全书',
      status: '正典',
      version: 5,
      summary: '雾港最后一位年轻渡灯人，替亡父守着北栈桥的灯。',
      staticFields: [
        { label: '外貌', value: '身形清瘦，左眉有一道浅疤' },
        { label: '性格', value: '克制、固执，习惯先听完再开口' },
        { label: '目标', value: '找到兄长沈听澜，弄清旧航线真相' },
        { label: '口吻', value: '句子短，少用感叹，常以潮水作比' }
      ],
      stateFields: [
        { label: '当前位置', value: '北栈桥' },
        { label: '生死', value: '存活' },
        { label: '持有物', value: '双环扣缆绳、渡灯' },
        { label: '知情边界', value: '不知沈听澜可能仍然活着' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'wg-bridge', edgeClass: 'mesh' },
        { type: 'member_of', label: '属于', targetId: 'wg-ferry', edgeClass: 'mesh' },
        { type: 'ally_of', label: '同盟', targetId: 'wg-lu', edgeClass: 'mesh' },
        { type: 'holds', label: '持有', targetId: 'wg-lamp', edgeClass: 'mesh' },
        { type: 'has_skill', label: '掌握', targetId: 'wg-skill-lamp', edgeClass: 'mesh' },
        { type: 'accepted_quest', label: '接取任务', targetId: 'wg-quest-brother', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 潮声里的名字', quote: '沈知微提着灯站在北栈桥尽头。' },
        { chapterTitle: '第二章 灯下无影', quote: '她忽然想起，哥哥失踪前一夜，曾问过她一个问题。' }
      ]
    },
    {
      id: 'wg-lu',
      projectId: 'wugang',
      typeId: 'character',
      name: '陆照',
      scope: '第一卷',
      status: '正典',
      version: 3,
      summary: '前船行账房，因一笔旧账留在雾港，熟悉每一条暗渠。',
      staticFields: [
        { label: '性格', value: '谨慎，习惯把信息说一半藏一半' },
        { label: '目标', value: '查清船行旧账与失踪案的关系' },
        { label: '口吻', value: '爱用反问，说话前先清嗓子' }
      ],
      stateFields: [
        { label: '当前位置', value: '旧码头' },
        { label: '生死', value: '存活' },
        { label: '持有物', value: '旧卷宗' },
        { label: '知情边界', value: '知道名册缺页，不知道守塔人身份' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'wg-oldpier', edgeClass: 'mesh' },
        { type: 'ally_of', label: '同盟', targetId: 'wg-shen', edgeClass: 'mesh' },
        { type: 'supports', label: '协助', targetId: 'wg-quest-brother', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第二章 灯下无影', quote: '“北栈桥过去十年失踪过十一个人。”他说。' }
      ]
    },
    {
      id: 'wg-gu',
      projectId: 'wugang',
      typeId: 'character',
      name: '顾青崖',
      scope: '第二卷',
      status: '提议',
      version: 1,
      summary: '残灯灯塔的守塔人，灯塔密约的立约者之一。',
      staticFields: [
        { label: '外貌', value: '高瘦，右手常年戴着一枚铜环' },
        { label: '目标', value: '在雾潮到来前完成最后一轮旧航线维护' },
        { label: '口吻', value: '嗓音低哑，喜欢用海和灯作比喻' }
      ],
      stateFields: [
        { label: '当前位置', value: '残灯灯塔' },
        { label: '生死', value: '存活' },
        { label: '知情边界', value: '知晓旧航线全部走向' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'wg-lighthouse', edgeClass: 'mesh' },
        { type: 'signatory_of', label: '立约者', targetId: 'wg-line-light', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第四章 未寄出的航线', quote: '“灯不是用来照路的。”老人看着她。' }
      ]
    },
    {
      id: 'wg-wugang',
      projectId: 'wugang',
      typeId: 'location',
      name: '雾港',
      scope: '全书',
      status: '正典',
      version: 8,
      summary: '海雾终年不散的港城，上城依山，下码头临海，退潮时才会露出潮下城的入口。',
      stateFields: [
        { label: '所属区域', value: '北境海域' },
        { label: '地形', value: '海湾与盐沼' },
        { label: '通行', value: '夜间封航' }
      ],
      relations: [
        { type: 'contains', label: '包含', targetId: 'wg-bridge', edgeClass: 'mesh' },
        { type: 'contains', label: '包含', targetId: 'wg-oldpier', edgeClass: 'mesh' },
        { type: 'contains', label: '包含', targetId: 'wg-lighthouse', edgeClass: 'mesh' },
        { type: 'contains', label: '包含', targetId: 'wg-under', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 潮声里的名字', quote: '雾是在后半夜漫上码头的。' }
      ]
    },
    {
      id: 'wg-bridge',
      projectId: 'wugang',
      typeId: 'location',
      name: '北栈桥',
      scope: '第一卷',
      status: '正典',
      version: 4,
      summary: '渡灯人守灯的栈桥，旧航线在此显形。',
      stateFields: [
        { label: '所属区域', value: '雾港' },
        { label: '通行', value: '雾夜开放' },
        { label: '标志物', value: '渡灯' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'wg-wugang', edgeClass: 'mesh' },
        { type: 'is_start_of', label: '航线起点', targetId: 'wg-oldroute', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 潮声里的名字', quote: '沈知微提着灯站在北栈桥尽头。' }
      ]
    },
    {
      id: 'wg-oldpier',
      projectId: 'wugang',
      typeId: 'location',
      name: '旧码头',
      scope: '第一卷',
      status: '正典',
      version: 2,
      summary: '废弃多年的旧码头，雾夜里仍有船靠岸。',
      stateFields: [
        { label: '所属区域', value: '雾港' },
        { label: '状态', value: '废弃但可用' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'wg-wugang', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第三章 北栈桥的来信', quote: '“明日雾起，去旧码头，别带灯。”' }
      ]
    },
    {
      id: 'wg-lighthouse',
      projectId: 'wugang',
      typeId: 'location',
      name: '残灯灯塔',
      scope: '第二卷',
      status: '正典',
      version: 3,
      summary: '建在礁石上的灯塔，守塔人顾青崖的居所。',
      stateFields: [
        { label: '所属区域', value: '雾港外海' },
        { label: '通行', value: '需乘船' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'wg-wugang', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第三章 北栈桥的来信', quote: '背面用铅笔描着一座塔的轮廓。' }
      ]
    },
    {
      id: 'wg-under',
      projectId: 'wugang',
      typeId: 'location',
      name: '潮下城',
      scope: '全书',
      status: '提议',
      version: 1,
      summary: '退潮时露出入口的海下旧城，旧航线的终点。',
      stateFields: [
        { label: '范围', value: '雾港外海' },
        { label: '显露条件', value: '雾夜 · 潮位七尺' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'wg-wugang', edgeClass: 'mesh' },
        { type: 'is_end_of', label: '航线终点', targetId: 'wg-oldroute', edgeClass: 'mesh' }
      ],
      evidence: []
    },
    {
      id: 'wg-oldroute',
      projectId: 'wugang',
      typeId: 'route',
      name: '旧航线',
      scope: '全书',
      status: '正典',
      version: 2,
      summary: '从北栈桥出发、通往潮下城的旧航线，只在雾夜显形。',
      stateFields: [
        { label: '起点', value: '北栈桥' },
        { label: '终点', value: '潮下城' },
        { label: '通航条件', value: '雾夜 · 潮位七尺' }
      ],
      relations: [
        { type: 'starts_at', label: '起点', targetId: 'wg-bridge', edgeClass: 'mesh' },
        { type: 'ends_at', label: '终点', targetId: 'wg-under', edgeClass: 'mesh' },
        { type: 'constrained_by', label: '受限于', targetId: 'wg-tide', edgeClass: 'skip' }
      ],
      evidence: [
        { chapterTitle: '第一章 潮声里的名字', quote: '“别沿着旧航线走。”' }
      ]
    },
    {
      id: 'wg-map',
      projectId: 'wugang',
      typeId: 'map',
      name: '雾港总图',
      scope: '全书',
      status: '正典',
      version: 1,
      summary: '雾港上城、码头与外海的行政区划图，记录主要地点与旧航线。',
      stateFields: [
        { label: '范围', value: '雾港及外海' },
        { label: '图层', value: '底图、行政区、航线' },
        { label: '关联地点', value: '北栈桥、旧码头、残灯灯塔、潮下城' }
      ],
      relations: [
        { type: 'depicts', label: '描绘', targetId: 'wg-wugang', edgeClass: 'mesh' },
        { type: 'depicts', label: '描绘', targetId: 'wg-bridge', edgeClass: 'mesh' },
        { type: 'depicts', label: '描绘', targetId: 'wg-oldpier', edgeClass: 'mesh' },
        { type: 'depicts', label: '描绘', targetId: 'wg-lighthouse', edgeClass: 'mesh' },
        { type: 'depicts', label: '描绘', targetId: 'wg-under', edgeClass: 'mesh' },
        { type: 'depicts', label: '描绘', targetId: 'wg-oldroute', edgeClass: 'mesh' }
      ],
      evidence: []
    },
    {
      id: 'wg-ferry',
      projectId: 'wugang',
      typeId: 'organization',
      name: '渡灯人',
      scope: '全书',
      status: '正典',
      version: 4,
      summary: '世代守灯引渡的港城行会，成员不得离开自己的灯。',
      stateFields: [
        { label: '据点', value: '北栈桥' },
        { label: '信条', value: '灯在，人就在' },
        { label: '成员', value: '沈知微、沈听澜（失踪）' }
      ],
      relations: [
        { type: 'based_at', label: '据点', targetId: 'wg-bridge', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 潮声里的名字', quote: '可雾港的规矩是，渡灯人不能离开灯。' }
      ]
    },
    {
      id: 'wg-lamp',
      projectId: 'wugang',
      typeId: 'item',
      name: '渡灯',
      scope: '第一卷',
      status: '正典',
      version: 2,
      summary: '以鲸脂与冷光砂制成的灯，是旧航线的信物。',
      stateFields: [
        { label: '持有者', value: '沈知微' },
        { label: '用途', value: '在雾中标记归途' },
        { label: '禁忌', value: '灯灭者不得返港' }
      ],
      relations: [
        { type: 'held_by', label: '持有者', targetId: 'wg-shen', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 潮声里的名字', quote: '她把灯举高了些。' }
      ]
    },
    {
      id: 'wg-tide',
      projectId: 'wugang',
      typeId: 'worldview',
      name: '潮汐律',
      scope: '全书',
      status: '正典',
      version: 6,
      summary: '雾夜潮位超过七尺时旧航线显形；灯灭者不得返港。',
      stateFields: [
        { label: '触发条件', value: '雾夜 · 潮位七尺' },
        { label: '例外', value: '守塔人可熄灭自己的灯' }
      ],
      relations: [
        { type: 'constrains', label: '约束', targetId: 'wg-oldroute', edgeClass: 'skip' },
        { type: 'constrains', label: '约束', targetId: 'wg-under', edgeClass: 'skip' }
      ],
      evidence: [
        { chapterTitle: '第四章 未寄出的航线', quote: '“每隔十三年，雾潮会把它翻出来一次。”' }
      ]
    },
    {
      id: 'wg-theme',
      projectId: 'wugang',
      typeId: 'worldview',
      name: '归乡与代偿',
      scope: '全书',
      status: '正典',
      version: 2,
      summary: '书中人物都在用失去的东西，换取一次回头。',
      stateFields: [
        { label: '关键词', value: '归乡、代偿、记忆' }
      ],
      relations: [
        { type: 'constrains', label: '贯穿', targetId: 'wg-line-main', edgeClass: 'skip' }
      ],
      evidence: []
    },
    {
      id: 'wg-line-main',
      projectId: 'wugang',
      typeId: 'plotline',
      name: '主线 · 沉在雾里的名字',
      scope: '全书',
      status: '正典',
      version: 6,
      summary: '沈知微寻找兄长下落，逐步发现渡灯人世代隐瞒的航路。',
      frontier: {
        latest: '收到一封字迹与兄长相同的信',
        next: '确认来信与灯塔密约的关系',
        obligations: ['解释三年前名册被裁去的一页', '让沈知微在旧码头与一名知情者接触']
      },
      relations: [
        { type: 'reveals', label: '逐步揭示', targetId: 'wg-line-light', edgeClass: 'skip' },
        { type: 'tracks', label: '推进', targetId: 'wg-quest-brother', edgeClass: 'skip' }
      ],
      evidence: [
        { chapterTitle: '第一章 潮声里的名字', quote: '三年前，哥哥沈听澜也是在这样的雾里失踪的。', revision: 8 }
      ]
    },
    {
      id: 'wg-line-light',
      projectId: 'wugang',
      typeId: 'plotline',
      name: '灯塔密约',
      scope: '第一卷',
      status: '正典',
      version: 2,
      summary: '守塔人与船行每隔十三年共同维护旧航线，代价从不写入任何名册。',
      frontier: {
        latest: '守塔人交出半张航海图',
        next: '揭示旧航线尽头的潮下城',
        obligations: ['解释灯灭者不得返港', '回收守塔人签名']
      },
      relations: [
        { type: 'constrained_by', label: '受约束于', targetId: 'wg-tide', edgeClass: 'skip' },
        { type: 'foreshadows', label: '预示', targetId: 'wg-under', edgeClass: 'skip' }
      ],
      evidence: [
        { chapterTitle: '第四章 未寄出的航线', quote: '每隔十三年，雾潮会把它翻出来一次。', revision: 9 }
      ]
    },
    {
      id: 'wg-quest-brother',
      projectId: 'wugang',
      typeId: 'quest',
      name: '任务 · 找回沈听澜',
      scope: '第一卷',
      status: '正典',
      version: 2,
      summary: '在雾夜旧航线上寻找三年前失踪的兄长。',
      stateFields: [
        { label: '状态', value: '进行中' },
        { label: '接取人', value: '沈知微' },
        { label: '下一目标', value: '去旧码头赴约' }
      ],
      relations: [
        { type: 'assigned_to', label: '接取人', targetId: 'wg-shen', edgeClass: 'mesh' },
        { type: 'requires_location', label: '目标地点', targetId: 'wg-oldpier', edgeClass: 'mesh' },
        { type: 'related_to', label: '相关剧情线', targetId: 'wg-line-main', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第三章 北栈桥的来信', quote: '“明日雾起，去旧码头，别带灯。”' }
      ]
    },
    {
      id: 'wg-skill-lamp',
      projectId: 'wugang',
      typeId: 'skill',
      name: '技能 · 渡灯术',
      scope: '第一卷',
      status: '正典',
      version: 1,
      summary: '以渡灯在雾中标记归途，潮位足够时最稳定。',
      stateFields: [
        { label: '掌握者', value: '沈知微' },
        { label: '熟练度', value: '入门' },
        { label: '限制', value: '灯灭即失效' }
      ],
      relations: [
        { type: 'mastered_by', label: '掌握者', targetId: 'wg-shen', edgeClass: 'mesh' },
        { type: 'requires_item', label: '需要物品', targetId: 'wg-lamp', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 潮声里的名字', quote: '可雾港的规矩是，渡灯人不能离开灯。' }
      ]
    },
    {
      id: 'sh-aya',
      projectId: 'shanhai',
      typeId: 'character',
      name: '阿遥',
      scope: '全书',
      status: '正典',
      version: 2,
      summary: '被师父留在山下的年轻邮差，送不出一封没有地址的信就不肯回头。',
      staticFields: [
        { label: '性格', value: '执拗，认路不认人' },
        { label: '目标', value: '把第一封无地址的信亲手送到' }
      ],
      stateFields: [
        { label: '当前位置', value: '无妄山' },
        { label: '生死', value: '存活' },
        { label: '知情边界', value: '不知道信是谁写的' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'sh-shan', edgeClass: 'mesh' },
        { type: 'apprentice_of', label: '徒弟', targetId: 'sh-oldman', edgeClass: 'mesh' },
        { type: 'accepted_quest', label: '接取任务', targetId: 'sh-quest-letter', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第一封无地址的信', quote: '“送到哪里？”她问。' }
      ]
    },
    {
      id: 'sh-oldman',
      projectId: 'shanhai',
      typeId: 'character',
      name: '老邮差',
      scope: '第一卷',
      status: '正典',
      version: 1,
      summary: '阿遥的师父，三十年前送过一封同样的信，回来后再没提过收信人的名字。',
      stateFields: [
        { label: '当前位置', value: '山神庙' },
        { label: '生死', value: '存活' },
        { label: '知情边界', value: '知道信的去处却不言明' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'sh-temple', edgeClass: 'mesh' },
        { type: 'mentor_of', label: '师父', targetId: 'sh-aya', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第一封无地址的信', quote: '可山里的老人说，这样的信，邮差必须送。' }
      ]
    },
    {
      id: 'sh-shan',
      projectId: 'shanhai',
      typeId: 'location',
      name: '无妄山',
      scope: '全书',
      status: '正典',
      version: 3,
      summary: '西南群山中的孤山，旧地图上只有一条上山的路。',
      stateFields: [
        { label: '所属区域', value: '西南群山' },
        { label: '通行', value: '仅山路' }
      ],
      relations: [
        { type: 'contains', label: '包含', targetId: 'sh-temple', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第一封无地址的信', quote: '沿着只存在于旧地图上的山路。' }
      ]
    },
    {
      id: 'sh-temple',
      projectId: 'shanhai',
      typeId: 'location',
      name: '山神庙',
      scope: '第一卷',
      status: '正典',
      version: 1,
      summary: '山腰的废弃小庙，供桌上常年点着一盏油灯。',
      stateFields: [
        { label: '所属区域', value: '无妄山' },
        { label: '状态', value: '废弃但有人守' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'sh-shan', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第一封无地址的信', quote: '“信自己知道。”老人把油灯往她手里一塞。' }
      ]
    },
    {
      id: 'sh-letter',
      projectId: 'shanhai',
      typeId: 'item',
      name: '无地址的信',
      scope: '第一卷',
      status: '正典',
      version: 1,
      summary: '一封没有地址、没有收信人的信，信封一角有被雨水泡开的墨迹。',
      stateFields: [
        { label: '持有者', value: '阿遥' },
        { label: '收信人', value: '未知' },
        { label: '特殊', value: '信自己认得路' }
      ],
      relations: [
        { type: 'held_by', label: '持有者', targetId: 'sh-aya', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第一封无地址的信', quote: '信封上什么也没写。' }
      ]
    },
    {
      id: 'sh-rule',
      projectId: 'shanhai',
      typeId: 'worldview',
      name: '信必亲送',
      scope: '全书',
      status: '正典',
      version: 1,
      summary: '无论收信人是否还在，信必须由邮差亲手交到对方手里。',
      stateFields: [
        { label: '适用范围', value: '所有邮差' },
        { label: '例外', value: '无人签收时可带回山神庙' }
      ],
      relations: [
        { type: 'constrains', label: '约束', targetId: 'sh-quest-letter', edgeClass: 'skip' }
      ],
      evidence: [
        { chapterTitle: '第一章 第一封无地址的信', quote: '可山里的老人说，这样的信，邮差必须送。' }
      ]
    },
    {
      id: 'sh-quest-letter',
      projectId: 'shanhai',
      typeId: 'quest',
      name: '任务 · 送达无地址的信',
      scope: '第一卷',
      status: '正典',
      version: 1,
      summary: '把第一封没有地址的信送到收信人手里。',
      stateFields: [
        { label: '状态', value: '进行中' },
        { label: '接取人', value: '阿遥' },
        { label: '收信人', value: '未知' }
      ],
      relations: [
        { type: 'assigned_to', label: '接取人', targetId: 'sh-aya', edgeClass: 'mesh' },
        { type: 'requires_item', label: '任务物品', targetId: 'sh-letter', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第一封无地址的信', quote: '“信自己知道。”老人把油灯往她手里一塞。' }
      ]
    },
    {
      id: 'sh-skill-path',
      projectId: 'shanhai',
      typeId: 'skill',
      name: '技能 · 认路',
      scope: '全书',
      status: '正典',
      version: 1,
      summary: '只凭旧地图和山势就能辨认同一条山路。',
      stateFields: [
        { label: '掌握者', value: '阿遥' },
        { label: '来源', value: '师父所授' },
        { label: '限制', value: '只认得旧地图上的路' }
      ],
      relations: [
        { type: 'mastered_by', label: '掌握者', targetId: 'sh-aya', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第一封无地址的信', quote: '沿着只存在于旧地图上的山路。' }
      ]
    },
    {
      id: 'sh-line-main',
      projectId: 'shanhai',
      typeId: 'plotline',
      name: '山海邮路',
      scope: '全书',
      status: '正典',
      version: 1,
      summary: '阿遥沿着旧地图上的山路，把一封封无地址的信送到它们该去的地方。',
      frontier: {
        latest: '接到第一封无地址的信',
        next: '找到信中收信人的线索',
        obligations: ['不能拆开信件', '每封信必须亲手送达']
      },
      relations: [
        { type: 'tracks', label: '推进', targetId: 'sh-quest-letter', edgeClass: 'skip' },
        { type: 'constrained_by', label: '受约束于', targetId: 'sh-rule', edgeClass: 'skip' }
      ],
      evidence: []
    },
    {
      id: 'qr-lin',
      projectId: 'qiri',
      typeId: 'character',
      name: '林见',
      scope: '全书',
      status: '正典',
      version: 3,
      summary: '独居的录音师，发现城市的记忆每天都会被重置。',
      staticFields: [
        { label: '职业', value: '录音师' },
        { label: '目标', value: '在记忆重置前留下证据' }
      ],
      stateFields: [
        { label: '当前位置', value: '望江路旧公寓' },
        { label: '生死', value: '存活' },
        { label: '知情边界', value: '知道记忆每日重置，不知道回响能保存多久' }
      ],
      relations: [
        { type: 'located_in', label: '位于', targetId: 'qr-city', edgeClass: 'mesh' },
        { type: 'holds', label: '持有', targetId: 'qr-recorder', edgeClass: 'mesh' },
        { type: 'has_skill', label: '掌握', targetId: 'qr-skill-echo', edgeClass: 'mesh' },
        { type: 'accepted_quest', label: '接取任务', targetId: 'qr-quest-evidence', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第七个清晨', quote: '林见是在第七个清晨发现异常的。' }
      ]
    },
    {
      id: 'qr-city',
      projectId: 'qiri',
      typeId: 'location',
      name: '望江路',
      scope: '第一卷',
      status: '正典',
      version: 2,
      summary: '林见居住的旧街区，七点零四分总有洒水车经过。',
      stateFields: [
        { label: '街区', value: '望江路' },
        { label: '标志', value: '七点零四分的洒水车' }
      ],
      relations: [],
      evidence: [
        { chapterTitle: '第一章 第七个清晨', quote: '七点零四分的洒水车。' }
      ]
    },
    {
      id: 'qr-recorder',
      projectId: 'qiri',
      typeId: 'item',
      name: '旧式录音笔',
      scope: '第一卷',
      status: '正典',
      version: 1,
      summary: '兄长留下的录音笔，是唯一能保留上一日回响的载体。',
      stateFields: [
        { label: '持有者', value: '林见' },
        { label: '来源', value: '兄长遗物' },
        { label: '作用', value: '保留上一日回响' }
      ],
      relations: [
        { type: 'held_by', label: '持有者', targetId: 'qr-lin', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第七个清晨', quote: '录音笔里，前六天的内容一字不差地重复着同一段街道噪音。' }
      ]
    },
    {
      id: 'qr-rule',
      projectId: 'qiri',
      typeId: 'worldview',
      name: '七日回响',
      scope: '全书',
      status: '正典',
      version: 2,
      summary: '城市每日重置一次记忆，录音设备只能回溯上一日。',
      stateFields: [
        { label: '周期', value: '每七日' },
        { label: '载体', value: '录音设备' },
        { label: '限制', value: '只能回溯上一日' }
      ],
      relations: [
        { type: 'constrains', label: '约束', targetId: 'qr-quest-evidence', edgeClass: 'skip' }
      ],
      evidence: [
        { chapterTitle: '第二章 回响的缺口', quote: '回响只保留一天，这是林见试过无数次才确认的规则。' }
      ]
    },
    {
      id: 'qr-quest-evidence',
      projectId: 'qiri',
      typeId: 'quest',
      name: '任务 · 留下不被重置的证据',
      scope: '第一卷',
      status: '正典',
      version: 1,
      summary: '在记忆重置前，把第七天的回响保存下来。',
      stateFields: [
        { label: '状态', value: '进行中' },
        { label: '接取人', value: '林见' },
        { label: '阻力', value: '记忆每日重置' }
      ],
      relations: [
        { type: 'assigned_to', label: '接取人', targetId: 'qr-lin', edgeClass: 'mesh' },
        { type: 'related_to', label: '相关物品', targetId: 'qr-recorder', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第二章 回响的缺口', quote: '他把音量调到最大。' }
      ]
    },
    {
      id: 'qr-skill-echo',
      projectId: 'qiri',
      typeId: 'skill',
      name: '技能 · 回响辨听',
      scope: '第一卷',
      status: '正典',
      version: 1,
      summary: '能从重复的街道噪音里分辨出不属于当天的那一段。',
      stateFields: [
        { label: '掌握者', value: '林见' },
        { label: '来源', value: '长期录音训练' },
        { label: '限制', value: '只能辨认上一日' }
      ],
      relations: [
        { type: 'mastered_by', label: '掌握者', targetId: 'qr-lin', edgeClass: 'mesh' }
      ],
      evidence: [
        { chapterTitle: '第一章 第七个清晨', quote: '只有第七天多了一段。' }
      ]
    },
    {
      id: 'qr-line-main',
      projectId: 'qiri',
      typeId: 'plotline',
      name: '七日循环',
      scope: '全书',
      status: '正典',
      version: 1,
      summary: '林见在不断重置的记忆里追踪来自未来的回响。',
      frontier: {
        latest: '第七天的录音出现敲门声',
        next: '确认敲门声的来源',
        obligations: ['解释回响为何多出一天', '交代兄长录音笔的来历']
      },
      relations: [
        { type: 'tracks', label: '推进', targetId: 'qr-quest-evidence', edgeClass: 'skip' },
        { type: 'constrained_by', label: '受约束于', targetId: 'qr-rule', edgeClass: 'skip' }
      ],
      evidence: []
    }
  ])

  const approvals = ref<Approval[]>([
    {
      id: 'ap-1',
      projectId: 'wugang',
      kind: '设定变更',
      title: '人物位置：沈知微 → 旧码头',
      description: '状态抽取认为第二章后沈知微已抵达旧码头，但正文只写了“她去找陆照”。',
      source: '状态抽取 · 第二章',
      risk: '中',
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
      kind: '章节提交',
      title: '第三章 北栈桥的来信',
      description: '草稿已完成校验，等待确认后提交为正典修订。',
      source: '章节工作流 · 第三章',
      risk: '中',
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
      kind: '新节点',
      title: '新增节点：潮下城（地点）',
      description: '第四章的航海图引出退潮时才会显露的海下旧城。',
      source: '设定同步 · 第四章',
      risk: '低',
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
      kind: '章节提交',
      title: '第一章 第一封无地址的信',
      description: '草稿已生成，等待确认首章的世界观钩子与角色出场。',
      source: '章节工作流 · 第一章',
      risk: '低',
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
      kind: '设定变更',
      title: '新增地点：旧码头',
      description: '第一章已批准的正典修订附带新增地点。',
      source: '人工审批 · 第一章',
      risk: '低',
      evidence: '第一章：北栈桥尽头与旧航线。',
      diff: [
        { label: '类型', value: '地点' },
        { label: '版本', value: 'v2' }
      ],
      status: 'approved',
      createdAt: '昨天'
    }
  ])

  const tasks = ref<Task[]>([
    {
      id: 'tk-1',
      projectId: 'wugang',
      title: '第三章 正文起草',
      role: '作者',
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
      role: '连续性审校',
      model: 'claude-sonnet-4',
      status: 'blocked',
      updatedAt: '等待人工裁决',
      summary: '名册缺页与角色认知边界冲突，需要作者确认。'
    },
    {
      id: 'tk-3',
      projectId: 'wugang',
      title: '第二章 状态抽取',
      role: '状态抽取',
      model: 'gpt-4.1-mini',
      status: 'queued',
      updatedAt: '排队中',
      summary: '从第二章提取人物位置、关系与证据。'
    },
    {
      id: 'tk-4',
      projectId: 'wugang',
      title: '第四章 锚点规划',
      role: '规划 / 主编',
      model: 'claude-sonnet-4',
      status: 'done',
      updatedAt: '1 小时前',
      summary: '生成 6 个必选锚点与 3 个可选锚点。'
    },
    {
      id: 'tk-5',
      projectId: 'wugang',
      title: '第一章 语言润色',
      role: '风格编辑',
      model: 'qwen3:32b',
      status: 'done',
      updatedAt: '昨天',
      summary: '统一对白节奏与叙述视角。'
    },
    {
      id: 'tk-6',
      projectId: 'shanhai',
      title: '第一章 正文起草',
      role: '作者',
      model: 'gpt-4.1',
      status: 'queued',
      updatedAt: '排队中',
      summary: '按第一章大纲生成初稿。'
    },
    {
      id: 'tk-7',
      projectId: 'shanhai',
      title: '世界观同步',
      role: '设定 / 节点管理',
      model: 'claude-sonnet-4',
      status: 'done',
      updatedAt: '昨天',
      summary: '补齐无妄山与山神庙的地理关系。'
    },
    {
      id: 'tk-8',
      projectId: 'qiri',
      title: '卷末复盘',
      role: '连续性审校',
      model: 'claude-sonnet-4',
      status: 'done',
      updatedAt: '3 天前',
      summary: '检查七日周期与回响规则的边界一致性。'
    }
  ])

  const providers = ref<Provider[]>([
    {
      id: 'openai',
      name: 'OpenAI 兼容',
      baseUrl: 'https://api.openai.com/v1',
      status: '已配置',
      keyHint: 'sk-••••7f2a',
      modelCount: 2,
      lastSync: '12 分钟前'
    },
    {
      id: 'anthropic',
      name: 'Anthropic',
      baseUrl: 'https://api.anthropic.com',
      status: '已配置',
      keyHint: 'sk-ant-••••91c',
      modelCount: 1,
      lastSync: '1 小时前'
    },
    {
      id: 'ollama',
      name: 'Ollama（本地）',
      baseUrl: 'http://127.0.0.1:11434',
      status: '已连接',
      keyHint: '无需密钥',
      modelCount: 2,
      lastSync: '刚刚'
    },
    {
      id: 'openrouter',
      name: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      status: '未配置',
      keyHint: '—',
      modelCount: 0,
      lastSync: '—'
    }
  ])

  const models = ref<ModelInfo[]>([
    {
      id: 'gpt-4.1',
      name: 'GPT-4.1',
      provider: 'OpenAI 兼容',
      contextWindow: '1M',
      maxOutput: '32k',
      caps: ['流式', '结构化输出', '工具', '视觉'],
      price: '$2 / $8 每百万 token'
    },
    {
      id: 'gpt-4.1-mini',
      name: 'GPT-4.1 mini',
      provider: 'OpenAI 兼容',
      contextWindow: '1M',
      maxOutput: '32k',
      caps: ['流式', '结构化输出', '工具'],
      price: '$0.4 / $1.6 每百万 token'
    },
    {
      id: 'claude-sonnet-4',
      name: 'Claude Sonnet 4',
      provider: 'Anthropic',
      contextWindow: '200k',
      maxOutput: '64k',
      caps: ['流式', '结构化输出', '工具', '视觉'],
      price: '$3 / $15 每百万 token'
    },
    {
      id: 'qwen3:32b',
      name: 'Qwen3 32B',
      provider: 'Ollama（本地）',
      contextWindow: '128k',
      maxOutput: '16k',
      caps: ['流式', '结构化输出', '工具'],
      price: '本地运行'
    },
    {
      id: 'bge-m3',
      name: 'bge-m3',
      provider: 'Ollama（本地）',
      contextWindow: '8k',
      maxOutput: '—',
      caps: ['Embedding'],
      price: '本地运行'
    }
  ])

  const roleBindings = ref<RoleBinding[]>(
    ['wugang', 'shanhai', 'qiri'].flatMap(projectId =>
      roleSeed.map((seed, index) => ({
        id: `rb-${projectId}-${index + 1}`,
        projectId,
        ...seed
      }))
    )
  )

  const pendingApprovals = computed(() => approvals.value.filter(a => a.status === 'pending'))
  const runningTasks = computed(() => tasks.value.filter(t => t.status === 'running'))

  function getProject(id: string) {
    return projects.value.find(p => p.id === id)
  }

  function chaptersOf(projectId: string) {
    return chapters.value.filter(c => c.projectId === projectId)
  }

  function nodesOf(projectId: string) {
    return nodes.value.filter(n => n.projectId === projectId)
  }

  function approvalsOf(projectId: string) {
    return approvals.value.filter(a => a.projectId === projectId)
  }

  function tasksOf(projectId: string) {
    return tasks.value.filter(t => t.projectId === projectId)
  }

  function bindingsOf(projectId: string) {
    return roleBindings.value.filter(b => b.projectId === projectId)
  }

  function pendingApprovalCount(projectId: string) {
    return approvals.value.filter(a => a.projectId === projectId && a.status === 'pending').length
  }

  function nodeById(id: string) {
    return nodes.value.find(n => n.id === id)
  }

  function nodeTypeById(id: string) {
    return nodeTypes.value.find(type => type.id === id)
  }

  function createProject(input: { title: string, genre: string, premise: string, targetWords: number }): Project {
    const covers: CoverKey[] = ['amber', 'jade', 'indigo', 'rose']
    const project: Project = {
      id: `p-${Date.now()}`,
      title: input.title.trim(),
      genre: input.genre,
      premise: input.premise.trim(),
      status: '筹备中',
      cover: covers[projects.value.length % covers.length] ?? 'amber',
      targetWords: input.targetWords,
      wordCount: 0,
      updatedAt: '刚刚',
      volumes: ['第一卷 未命名']
    }
    projects.value.unshift(project)
    roleSeed.forEach((seed, index) => {
      roleBindings.value.push({
        id: `rb-${project.id}-${index + 1}`,
        projectId: project.id,
        ...seed
      })
    })
    return project
  }

  function addChapter(projectId: string): Chapter {
    const project = getProject(projectId)
    const chapter: Chapter = {
      id: `ch-${Date.now()}`,
      projectId,
      volume: project?.volumes[project.volumes.length - 1] ?? '未命名卷',
      title: '未命名章节',
      status: 'draft',
      words: 0,
      updatedAt: '刚刚',
      summary: '尚未填写摘要',
      content: ''
    }
    chapters.value.push(chapter)
    if (project) {
      project.updatedAt = '刚刚'
    }
    return chapter
  }

  function updateChapterContent(chapterId: string, content: string) {
    const chapter = chapters.value.find(c => c.id === chapterId)
    if (!chapter) {
      return
    }
    chapter.content = content
    chapter.words = countWords(content)
    chapter.updatedAt = '刚刚'
  }

  function updateChapterTitle(chapterId: string, title: string) {
    const chapter = chapters.value.find(c => c.id === chapterId)
    if (!chapter) {
      return
    }
    chapter.title = title
    chapter.updatedAt = '刚刚'
  }

  function submitChapter(chapterId: string) {
    const chapter = chapters.value.find(c => c.id === chapterId)
    if (!chapter) {
      return
    }
    chapter.status = 'review'
    chapter.updatedAt = '刚刚'
  }

  function decideApproval(id: string, decision: 'approved' | 'rejected') {
    const approval = approvals.value.find(a => a.id === id)
    if (!approval || approval.status !== 'pending') {
      return
    }
    approval.status = decision
  }

  function updateRoleBinding(id: string, patch: Partial<Pick<RoleBinding, 'primary' | 'backup'>>) {
    const binding = roleBindings.value.find(b => b.id === id)
    if (!binding) {
      return
    }
    Object.assign(binding, patch)
  }

  function addNodeType(input: { name: string, color: SemanticColor, icon?: string }): NodeType {
    const nodeType: NodeType = {
      id: `type-${Date.now()}`,
      name: input.name.trim(),
      color: input.color,
      icon: input.icon ?? 'i-lucide-shapes'
    }
    nodeTypes.value.push(nodeType)
    return nodeType
  }

  function removeNodeType(typeId: string) {
    if (nodes.value.some(node => node.typeId === typeId)) {
      return false
    }
    const index = nodeTypes.value.findIndex(type => type.id === typeId)
    if (index === -1) {
      return false
    }
    nodeTypes.value.splice(index, 1)
    return true
  }

  function updateNodeType(typeId: string, patch: Partial<Pick<NodeType, 'name' | 'color' | 'icon'>>) {
    const nodeType = nodeTypes.value.find(type => type.id === typeId)
    if (!nodeType) {
      return false
    }
    Object.assign(nodeType, patch)
    return true
  }

  function addNode(input: { projectId: string, typeId: string, name: string, scope?: string, summary?: string }): CanonNode {
    const node: CanonNode = {
      id: `node-${Date.now()}`,
      projectId: input.projectId,
      typeId: input.typeId,
      name: input.name.trim(),
      scope: input.scope?.trim() || '未指定',
      status: '正典',
      version: 1,
      summary: input.summary?.trim() || '尚未填写摘要。',
      staticFields: [],
      stateFields: [],
      relations: [],
      evidence: []
    }
    nodes.value.push(node)
    return node
  }

  function removeNode(nodeId: string) {
    const index = nodes.value.findIndex(node => node.id === nodeId)
    if (index === -1) {
      return
    }
    nodes.value.splice(index, 1)
    for (const node of nodes.value) {
      node.relations = node.relations.filter(relation => relation.targetId !== nodeId)
    }
  }

  return {
    projects,
    chapters,
    nodes,
    nodeTypes,
    approvals,
    tasks,
    providers,
    models,
    roleBindings,
    pendingApprovals,
    runningTasks,
    getProject,
    chaptersOf,
    nodesOf,
    approvalsOf,
    tasksOf,
    bindingsOf,
    pendingApprovalCount,
    nodeById,
    nodeTypeById,
    createProject,
    addChapter,
    updateChapterContent,
    updateChapterTitle,
    submitChapter,
    decideApproval,
    updateRoleBinding,
    addNodeType,
    removeNodeType,
    updateNodeType,
    addNode,
    removeNode
  }
})
