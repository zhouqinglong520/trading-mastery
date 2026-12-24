const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 更新 ASKING 学习笔记
content = content.replace(
  /("id": "youzi-ASKING-学习笔记"[\s\S]*?"displayTitle": ")[^"]*(",[\s\S]*?"excerpt": ")[^"]*(",[\s\S]*?"hasContent": true,[\s\S]*?"date": ")[^"]*(")/,
  '$1ASKING心法 - 深化版学习笔记$2只做超强势股的追涨和守株待兔、龙头三要素、情绪五阶段、仓位矩阵、三级止损$32026-12-25 12:00:00 +0800$4'
);

// 更新 ASKING mindmap
content = content.replace(
  /("id": "youzi-ASKING-mindmap"[\s\S]*?"displayTitle": ")[^"]*(",[\s\S]*?"excerpt": ")[^"]*(",[\s\S]*?"hasContent": true,[\s\S]*?"date": ")[^"]*(")/,
  '$1ASKING心法 - 深化版思维导图$2交互式markmap思维导图：龙头战法、情绪周期、仓位管理、止损体系$32026-12-25 12:00:00 +0800$4'
);

// 更新 ASKING 深度研读报告
content = content.replace(
  /("id": "youzi-ASKING-深度研读报告"[\s\S]*?"displayTitle": ")[^"]*(",[\s\S]*?"excerpt": ")[^"]*(",[\s\S]*?"hasContent": true,[\s\S]*?"date": ")[^"]*(")/,
  '$1ASKING心法 - 深化版深度研读报告$29章完整体系：哲学根基、情绪周期模型、龙头战法、仓位矩阵、三级止损、实战案例、检查清单$32026-12-25 12:00:00 +0800$4'
);

fs.writeFileSync('docs/data/site-data.js', content, 'utf8');
console.log('site-data.js updated for ASKING');
