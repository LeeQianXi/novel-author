/** 跨层共享的文本处理工具。 */

/** 统计正文字数（去除所有空白后的字符数）。 */
export function countWords(text: string): number {
  return text.replace(/\s+/g, '').length
}
