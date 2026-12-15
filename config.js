/**
 * 《宇宙星历 · 生日星海》专属配置区
 * 修改下方字段即可快速定制给不同朋友
 */
export const CONFIG = {
  // 朋友名字或昵称
  friendName: '陈思雨',

  // 出生日期（格式：YYYY-MM-DD，用于自动计算公转圈数、地球漫游天数与绕日里程）
  birthDate: '2007-12-16',

  // 第三幕粒子拼字短文案（建议 2~4 个字符，例如 '19'、'23' 或 'HBD'）
  morphText: '19',

  // 6 颗专属祝福星辰（无照片，纯文字与星图色值）
  stars: [
    {
      id: 0,
      title: '财运星',
      tag: 'WEALTH · 金运满格',
      icon: '✦',
      color: 0xf6d38d,
      blessing: '祝你新的一岁钱包鼓鼓，想买的不用看价格，暴富路上永远不堵车。'
    },
    {
      id: 1,
      title: '松弛星',
      tag: 'EASE · 远离内耗',
      icon: '☾',
      color: 0xa98bff,
      blessing: '愿你每天都能睡到自然醒，把烦心事丢给风，怎么舒服怎么来。'
    },
    {
      id: 2,
      title: '干饭星',
      tag: 'FEAST · 味蕾狂欢',
      icon: '✧',
      color: 0xffb38a,
      blessing: '祝你永远有绝佳好胃口，狂吃不胖，偶遇的每一家小店都不踩雷。'
    },
    {
      id: 3,
      title: '暴富星',
      tag: 'FORTUNE · 惊喜连连',
      icon: '◈',
      color: 0xffe082,
      blessing: '愿你的努力都有丰厚回响，副业开花、奖金翻倍，底气越来越足。'
    },
    {
      id: 4,
      title: '自由星',
      tag: 'FREEDOM · 奔赴山海',
      icon: '❖',
      color: 0x6dd5ff,
      blessing: '去想去的地方，见想见的人，永远保持热忱和说走就走的勇气。'
    },
    {
      id: 5,
      title: '锦鲤星',
      tag: 'LUCKY · 心想事成',
      icon: '✶',
      color: 0x84f5d2,
      blessing: '水逆统统退散，抽奖逢抽必中，所有微小的期待都能恰好实现。'
    }
  ],

  // 8 个随机抽取的新岁好运关键词（用于第五幕星际生日登机牌）
  luckyKeywords: [
    { word: '万事胜意', note: '所求皆如愿，所行皆坦途' },
    { word: '顺风顺水', note: '风会站在你这边，推你去往更亮的远方' },
    { word: '自带锦鲤', note: '微小确幸接踵而至，好运常伴左右' },
    { word: '暴富自由', note: '账户常盈余，热爱皆可买单' },
    { word: '自在松弛', note: '不必赶路，按自己的节奏从容发光' },
    { word: '闪耀如初', note: '眼里有星河，心底永藏赤诚与热烈' },
    { word: '逢考必过', note: '每一次全力以赴，都换来高光答卷' },
    { word: '岁岁欢愉', note: '人间烟火常暖，日日皆有好心情' }
  ],

  // 终极祝福短文
  finalLetter:
    '亲爱的陈思雨：\n' +
    '恭喜你顺利完成绕太阳的第 19 圈星际航行。\n' +
    '愿这片专属星海替你存下此刻的闪耀——新的一岁，祝你钱包鼓鼓、胃口绝佳、远离内耗，永远拥有奔赴热爱的自由与底气。19 岁生日快乐，万事皆胜意！'
};

/**
 * 根据出生日期自动计算宇宙星历数据
 * @param {string} birthDateStr YYYY-MM-DD
 * @returns {{ orbits: number, days: number, distanceBillionKm: number, year: number, dateLabel: string }}
 */
export function computeCosmicStats(birthDateStr = CONFIG.birthDate) {
  const [y, m, d] = birthDateStr.split('-').map(Number);
  const birth = new Date(y, (m || 1) - 1, d || 1);
  const now = new Date();

  const msPerDay = 86400000;
  const days = Math.max(1, Math.floor((now.getTime() - birth.getTime()) / msPerDay));

  // 计算公转序数（若生日就在今天或次日，向上取整至即将开启的新一岁）
  let orbits = now.getFullYear() - birth.getFullYear();
  const thisYearBday = new Date(now.getFullYear(), birth.getMonth(), birth.getDate());
  const daysToBday = Math.ceil((thisYearBday.getTime() - now.getTime()) / msPerDay);
  if (daysToBday > 7) {
    orbits = Math.max(1, orbits - 1);
  }

  // 地球公转平均线速度约 29.78 km/s ≈ 257.3 万公里/天 ≈ 0.02573 亿公里/天
  const distanceBillionKm = Math.round(days * 0.02573);

  const pad = (n) => String(n).padStart(2, '0');
  const dateLabel = `${now.getFullYear()}.${pad(birth.getMonth() + 1)}.${pad(birth.getDate())}`;

  return {
    orbits,
    days,
    distanceBillionKm,
    year: now.getFullYear(),
    dateLabel
  };
}
