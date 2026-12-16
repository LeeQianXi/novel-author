import type { ChapterInsights } from '../../app/types/studio'

const insights: ChapterInsights = {
  contextItems: [
    {
      level: 'L0',
      title: '世界规则 · 潮汐律',
      detail: '雾夜潮位超过七尺时旧航线显形；灯灭者不得返港。',
      reason: '硬约束，始终注入'
    },
    {
      level: 'L1',
      title: '卷目标 · 第一卷 雾上来客',
      detail: '让沈知微确认兄长失踪并非意外。',
      reason: '当前卷级目标'
    },
    {
      level: 'L2',
      title: '章目标 · 第三章 北栈桥的来信',
      detail: '一封字迹与兄长相同的信，把沈知微引向旧码头。',
      reason: '本章 patch 草案'
    },
    {
      level: 'L2',
      title: '剧情线 frontier · 主线',
      detail: '下一步：确认来信与灯塔密约的关系。',
      reason: '活跃主线，存在未满足义务'
    },
    {
      level: 'L3',
      title: '场景 · 灯下卷宗',
      detail: '陆照与沈知微在灯下翻检卷宗。',
      reason: '与当前场景直接相关'
    },
    {
      level: 'L4',
      title: '断言 · 名册缺页',
      detail: '十年前北栈桥失踪者名册中，三年前那一页被整齐裁去。',
      reason: '高维检索命中，按意图投影召回'
    },
    {
      level: 'summary',
      title: '最近章节摘要 · 第二章',
      detail: '陆照带来旧卷宗，渡灯名册缺页，守塔人的签名浮出水面。',
      reason: '衔接上一正典修订'
    }
  ],
  assertions: [
    { text: '沈知微收到一封字迹与沈听澜相同的信', state: 'asserted', color: 'primary', evidence: '第三章 · 第 1 段' },
    { text: '信背面出现灯塔密约的三道横线记号', state: 'asserted', color: 'primary', evidence: '第三章 · 第 3 段' },
    { text: '陆照不在住处，茶还是温的', state: 'optional', color: 'neutral', evidence: '第三章 · 第 4 段' },
    { text: '沈知微决定独自前往旧码头', state: 'proposed', color: 'warning', evidence: '渲染时新增' }
  ],
  issues: [
    {
      severity: 'warning',
      color: 'warning',
      title: '知情边界需要复核',
      detail: '顾青崖在第三章尚未正式出场，读者不应提前获得其身份信息。',
      ref: '第三章 · 第 3 段'
    },
    {
      severity: 'suggestion',
      color: 'info',
      title: '锚点可精简',
      detail: '当前上下文包含 L3 场景「灯下卷宗」，与本章主场景「北栈桥」关联较弱。',
      ref: '上下文清单'
    },
    {
      severity: 'pass',
      color: 'success',
      title: '必选锚点全部满足',
      detail: '2 个必选锚点与 1 条未满足义务均已覆盖。',
      ref: '校验器'
    }
  ]
}

export default defineEventHandler(() => insights)
