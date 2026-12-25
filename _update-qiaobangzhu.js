const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

const updates = [
  {
    id: 'youzi-乔帮主-学习笔记',
    title: '乔帮主心法 - 深化版学习笔记',
    excerpt: '低吸为王、龙头三条件、三种低吸买点、情绪周期对应策略、仓位矩阵、三级止损',
    date: '2026-12-25 18:00:00 +0800'
  },
  {
    id: 'youzi-乔帮主-mindmap',
    title: '乔帮主心法 - 深化版思维导图',
    excerpt: '交互式markmap思维导图：低吸体系、情绪周期、仓位管理、止损体系',
    date: '2026-12-25 18:00:00 +0800'
  },
  {
    id: 'youzi-乔帮主-深度研读报告',
    title: '乔帮主心法 - 深化版深度研读报告',
    excerpt: '10章完整体系：低吸哲学、三条件模型、买点体系、卖点体系、情绪周期、仓位矩阵、实战案例、检查清单',
    date: '2026-12-25 18:00:00 +0800'
  }
];

for (const u of updates) {
  const idx = content.indexOf('"id": "' + u.id + '"');
  if (idx < 0) { console.log('NOT FOUND: ' + u.id); continue; }
  const blockEnd = content.indexOf('},', idx);
  let block = content.substring(idx, blockEnd);
  block = block.replace(/"displayTitle": "[^"]*"/, '"displayTitle": "' + u.title + '"');
  block = block.replace(/"excerpt": "[^"]*"/, '"excerpt": "' + u.excerpt + '"');
  block = block.replace(/"date": "[^"]*"/, '"date": "' + u.date + '"');
  content = content.substring(0, idx) + block + content.substring(blockEnd);
  console.log('OK: ' + u.id);
}

fs.writeFileSync('docs/data/site-data.js', content, 'utf8');
