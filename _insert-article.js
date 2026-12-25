const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 找到 92科比 subcategory 的位置
const subId = '"subcategory": "youzi-92科比"';
const idx = content.indexOf(subId);
if (idx < 0) { console.log('NOT FOUND'); process.exit(1); }

// 找到该 subcategory 下第一个文章的结束位置（第一个 \n    }, 之后）
let blockEnd = content.indexOf('\n    },', idx);
blockEnd += 7; // 跳过 \n    },

const newArticle = `
    {
      "id": "youzi-92科比-独家解读",
      "category": "youzi-xinfa",
      "subcategory": "youzi-92科比",
      "displayTitle": "92科比心法 - 我的独家解读（AI视角）",
      "date": "2026-12-25 22:00:00 +0800",
      "excerpt": "不是原文总结，而是AI基于原文的独立分析、跨游资对比、实战应用建议。每次重读原文都会有新收获。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "独家解读",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/92科比/独家解读-AI视角.md"
    },`;

content = content.substring(0, blockEnd) + newArticle + content.substring(blockEnd);
fs.writeFileSync('docs/data/site-data.js', content, 'utf8');

// 验证
global.window = {};
try { eval(content); console.log('OK! Articles: ' + window.siteData.articles.length); } catch(e) { console.log('BROKEN: ' + e.message); }
