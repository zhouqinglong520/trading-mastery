const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');
const lines = content.split('\n');

// 找到乔帮主深度研读报告的行
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('youzi-乔帮主-深度研读报告')) {
    // 向后找到 excerpt 行
    for (let j = i; j < Math.min(i + 20, lines.length); j++) {
      if (lines[j].includes('"excerpt"')) {
        // 替换为正确的行
        lines[j] = '      "excerpt": "10章完整体系：低吸哲学、三条件模型、买点体系、卖点体系、情绪周期、仓位矩阵、实战案例、检查清单",';
        console.log('Fixed line ' + (j+1));
        break;
      }
    }
    break;
  }
}

fs.writeFileSync('docs/data/site-data.js', lines.join('\n'), 'utf8');

// 验证语法
try {
  eval(fs.readFileSync('docs/data/site-data.js', 'utf8'));
  console.log('SYNTAX OK!');
} catch(e) {
  console.log('STILL BROKEN: ' + e.message);
}
