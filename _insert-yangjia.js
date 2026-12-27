const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 找到 articles 数组
const articlesIdx = content.indexOf('"articles"');
const arrayStart = content.indexOf('[', articlesIdx);
const firstBrace = content.indexOf('{', arrayStart);

const newArticles = `{
      "id": "youzi-炒股养家-学习笔记",
      "category": "youzi-xinfa",
      "subcategory": "youzi-炒股养家",
      "displayTitle": "炒股养家心法 - 学习笔记（62页干货精读）",
      "date": "2026-12-28 13:00:00 +0800",
      "excerpt": "基于62页干货合集55404字真实原文：信念二字+热点判断+操作四步法+风控体系。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "学习笔记",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/炒股养家/学习笔记.md"
    },
    {
      "id": "youzi-炒股养家-深度研读报告",
      "category": "youzi-xinfa",
      "subcategory": "youzi-炒股养家",
      "displayTitle": "炒股养家心法 - 深度研读报告（62页干货精读）",
      "date": "2026-12-28 13:00:00 +0800",
      "excerpt": "基于62页干货合集55404字真实原文：8章完整体系，含资金积累速度对比、常见错误、实战检查清单。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "深度研读报告",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/炒股养家/深度研读报告.md"
    },
    `;

content = content.substring(0, firstBrace) + newArticles + content.substring(firstBrace);
fs.writeFileSync('docs/data/site-data.js', content, 'utf8');

// 验证
global.window = {};
try {
  eval(content);
  const ids = window.siteData.articles.map(a => a.id);
  console.log('Total:', ids.length);
  console.log('炒股养家学习笔记:', ids.includes('youzi-炒股养家-学习笔记') ? '✅' : '❌');
  console.log('炒股养家深度研读:', ids.includes('youzi-炒股养家-深度研读报告') ? '✅' : '❌');
} catch(e) { console.log('BROKEN: ' + e.message); }
