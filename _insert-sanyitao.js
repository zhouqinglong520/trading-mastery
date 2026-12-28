const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 找到 articles 数组
const articlesIdx = content.indexOf('"articles"');
const arrayStart = content.indexOf('[', articlesIdx);
const firstBrace = content.indexOf('{', arrayStart);

const newArticles = `{
      "id": "youzi-炒股养家-学习笔记-等一线游资",
      "category": "youzi-xinfa",
      "subcategory": "youzi-炒股养家",
      "displayTitle": "炒股养家等一线游资 - 学习笔记（83页干货精读）",
      "date": "2026-12-28 16:00:00 +0800",
      "excerpt": "基于83页干货合集140165字真实原文：龙飞虎仓位管理+炒股养家赚钱效应+职业炒手资金流向+龙头战法精髓。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "学习笔记",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/炒股养家/学习笔记-等一线游资.md"
    },
    {
      "id": "youzi-炒股养家-思维导图-等一线游资",
      "category": "youzi-xinfa",
      "subcategory": "youzi-炒股养家",
      "displayTitle": "炒股养家等一线游资 - 思维导图（83页干货精读）",
      "date": "2026-12-28 16:00:00 +0800",
      "excerpt": "基于83页干货合集140165字真实原文的思维导图：龙飞虎仓位管理+炒股养家赚钱效应+职业炒手资金流向。",
      "hasContent": true,
      "isMindmap": true,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "思维导图",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/炒股养家/思维导图-等一线游资.mm"
    },
    {
      "id": "youzi-炒股养家-深度研读报告-等一线游资",
      "category": "youzi-xinfa",
      "subcategory": "youzi-炒股养家",
      "displayTitle": "炒股养家等一线游资 - 深度研读报告（83页干货精读）",
      "date": "2026-12-28 16:00:00 +0800",
      "excerpt": "基于83页干货合集140165字真实原文：10章完整体系，含三位游资对比、实战检查清单、AI独家解读。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "深度研读报告",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/炒股养家/深度研读报告-等一线游资.md"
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
  console.log('学习笔记:', ids.includes('youzi-炒股养家-学习笔记-等一线游资') ? '✅' : '❌');
  console.log('思维导图:', ids.includes('youzi-炒股养家-思维导图-等一线游资') ? '✅' : '❌');
  console.log('深度研读:', ids.includes('youzi-炒股养家-深度研读报告-等一线游资') ? '✅' : '❌');
} catch(e) { console.log('BROKEN: ' + e.message); }
