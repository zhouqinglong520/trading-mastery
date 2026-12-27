const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 找到 articles 数组
const articlesIdx = content.indexOf('"articles"');
const arrayStart = content.indexOf('[', articlesIdx);
const firstBrace = content.indexOf('{', arrayStart);

const newArticles = `{
      "id": "youzi-炒股养家-精度1简版",
      "category": "youzi-xinfa",
      "subcategory": "youzi-炒股养家",
      "displayTitle": "炒股养家 - 精度1简版（1页速读）",
      "date": "2026-12-28 14:00:00 +0800",
      "excerpt": "极简摘要：核心三句话+操作四步+热点分类+风控+资金积累速度。1分钟读完。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "精度1简版",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/炒股养家/精度1-简版-干货合集.md"
    },
    {
      "id": "youzi-炒股养家-精度2中版",
      "category": "youzi-xinfa",
      "subcategory": "youzi-炒股养家",
      "displayTitle": "炒股养家 - 精度2中版（5页精读）",
      "date": "2026-12-28 14:00:00 +0800",
      "excerpt": "核心要点展开：信念与心态+热点判断体系+操作四步法+风控体系+资金积累速度对比。5分钟读完。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "精度2中版",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/炒股养家/精度2-中版-干货合集.md"
    },
    {
      "id": "youzi-炒股养家-精度3深版",
      "category": "youzi-xinfa",
      "subcategory": "youzi-炒股养家",
      "displayTitle": "炒股养家 - 精度3深版（完整精读+AI解读）",
      "date": "2026-12-28 14:00:00 +0800",
      "excerpt": "完整精读+AI独家解读：10章体系，含实战检查清单、跨游资对比、常见错误深度分析。15分钟读完。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "精度3深版",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/炒股养家/精度3-深版-干货合集.md"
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
  console.log('简版:', ids.includes('youzi-炒股养家-精度1简版') ? '✅' : '❌');
  console.log('中版:', ids.includes('youzi-炒股养家-精度2中版') ? '✅' : '❌');
  console.log('深版:', ids.includes('youzi-炒股养家-精度3深版') ? '✅' : '❌');
} catch(e) { console.log('BROKEN: ' + e.message); }
