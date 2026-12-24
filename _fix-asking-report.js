const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');
const id = '"id": "youzi-ASKING-深度研读报告"';
const idx = content.indexOf(id);
if (idx >= 0) {
  const blockEnd = content.indexOf('},', idx);
  let block = content.substring(idx, blockEnd);
  block = block.replace(/"date": "[^"]*"/, '"date": "2026-12-25 12:00:00 +0800"');
  block = block.replace(/"displayTitle": "[^"]*"/, '"displayTitle": "ASKING心法 - 深化版深度研读报告"');
  content = content.substring(0, idx) + block + content.substring(blockEnd);
  fs.writeFileSync('docs/data/site-data.js', content, 'utf8');
  console.log('深度研读报告 fixed');
} else {
  console.log('NOT FOUND');
}
