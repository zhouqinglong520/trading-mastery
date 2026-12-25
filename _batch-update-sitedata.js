const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

const traders = [
  { name: '92科比', title: '92科比心法 - 深化版学习笔记', excerpt: '大道无形、情绪周期四阶段、高低切模式、首板高手', date: '2026-12-25 20:00:00 +0800' },
  { name: '丁一熊', title: '丁一熊心法 - 深化版学习笔记', excerpt: '牛熊交替自然规律、调整意味着节制、熊市基调、空仓哲学', date: '2026-12-25 20:00:00 +0800' },
  { name: '万法归宗', title: '万法归宗心法 - 深化版学习笔记', excerpt: '市场永远是对的、不预测只跟随、顺势而为、截断亏损', date: '2026-12-25 20:00:00 +0800' },
  { name: '令胡冲', title: '令胡冲心法 - 深化版学习笔记', excerpt: '实盘问答整理、从错误中成长、每天复盘、建立交易系统', date: '2026-12-25 20:00:00 +0800' },
  { name: '凡倍无名', title: '凡倍无名心法 - 深化版学习笔记', excerpt: '超短百科全书、综合艺术、情绪周期、龙头战法、止损生命线', date: '2026-12-25 20:00:00 +0800' },
  { name: '孤独牛背', title: '孤独牛背心法 - 深化版学习笔记', excerpt: '控制回撤、回撤是最大敌人、严格止损、仓位管理', date: '2026-12-25 20:00:00 +0800' },
  { name: '小鳄鱼', title: '小鳄鱼心法 - 深化版学习笔记', excerpt: '90后游资代表、2011年入市、2015年资产过亿、超短核心', date: '2026-12-25 20:00:00 +0800' },
  { name: '徐翔', title: '徐翔心法 - 深化版学习笔记', excerpt: '涨停板敢死队总舵主、17岁3万入市、资产40亿、投机心性', date: '2026-12-25 20:00:00 +0800' },
  { name: '明王', title: '明王心法 - 深化版学习笔记', excerpt: '熊市生存之道、游资点评、游牧民族比喻、保持独立个性', date: '2026-12-25 20:00:00 +0800' },
  { name: '浓汤野人', title: '浓汤野人心法 - 深化版学习笔记', excerpt: '600万到28亿棉花之战、期货传奇、趋势跟踪、仓位管理', date: '2026-12-25 20:00:00 +0800' },
  { name: '瑞鹤仙', title: '瑞鹤仙心法 - 深化版学习笔记', excerpt: '干货合集、潜伏艺术、深度研究市场、耐心等待机会', date: '2026-12-25 20:00:00 +0800' },
  { name: '艾琳', title: '艾琳心法 - 深化版学习笔记', excerpt: '抓住大波段、系统交易、股指期货、日内单边行情', date: '2026-12-25 20:00:00 +0800' },
  { name: '著名刺客', title: '著名刺客心法 - 深化版学习笔记', excerpt: '新生代游资、500万到800万、快准狠、止损生命线', date: '2026-12-25 20:00:00 +0800' },
  { name: '龙飞虎', title: '龙飞虎心法 - 深化版学习笔记', excerpt: '50万到800万传奇、动态仓位管理、孤独投机生涯', date: '2026-12-25 20:00:00 +0800' }
];

// 能正确匹配转义字符串的正则：匹配 "key": "value"，value 中允许 \" 和 \\
function replaceField(content, id, field, newValue) {
  // 找到 id 所在位置
  const idIdx = content.indexOf('"id": "' + id + '"');
  if (idIdx < 0) return content;
  // 从 id 开始向后找到下一个 "id": 或 ] 作为块结束
  let blockEnd = content.indexOf('\n    },', idIdx);
  if (blockEnd < 0) blockEnd = content.length;
  let block = content.substring(idIdx, blockEnd);
  // 用转义字符串正则替换
  const re = new RegExp('"' + field + '": "((?:[^"\\\\]|\\\\.)*)"', 'g');
  block = block.replace(re, '"' + field + '": "' + newValue.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"');
  return content.substring(0, idIdx) + block + content.substring(blockEnd);
}

for (const t of traders) {
  // 学习笔记
  content = replaceField(content, 'youzi-' + t.name + '-学习笔记', 'displayTitle', t.title);
  content = replaceField(content, 'youzi-' + t.name + '-学习笔记', 'excerpt', t.excerpt);
  content = replaceField(content, 'youzi-' + t.name + '-学习笔记', 'date', t.date);
  // mindmap
  content = replaceField(content, 'youzi-' + t.name + '-mindmap', 'displayTitle', t.name + '心法 - 深化版思维导图');
  content = replaceField(content, 'youzi-' + t.name + '-mindmap', 'excerpt', '交互式markmap思维导图');
  content = replaceField(content, 'youzi-' + t.name + '-mindmap', 'date', t.date);
  // 深度研读报告
  content = replaceField(content, 'youzi-' + t.name + '-深度研读报告', 'displayTitle', t.name + '心法 - 深化版深度研读报告');
  content = replaceField(content, 'youzi-' + t.name + '-深度研读报告', 'date', t.date);
  console.log('OK: ' + t.name);
}

fs.writeFileSync('docs/data/site-data.js', content, 'utf8');
