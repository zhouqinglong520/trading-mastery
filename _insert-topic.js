const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 在 articles 数组开头插入新文章
const insertAt = content.indexOf('articles: [');
const insertPos = content.indexOf('\n    {', insertAt);

const newArticle = `
    {
      "id": "topic-情绪周期-横向研究",
      "category": "youzi-xinfa",
      "subcategory": "youzi-专题研究",
      "displayTitle": "情绪周期专题 - 8位游资横向对比研究",
      "date": "2026-12-26 10:00:00 +0800",
      "excerpt": "横向对比92科比、乔帮主、孤独牛背、明王、徐翔、瑞鹤仙、凡倍无名、万法归宗对情绪周期的不同理解。每次重读都会有新发现。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "专题研究",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/_专题研究/情绪周期-横向研究报告.md"
    },`;

content = content.substring(0, insertPos) + newArticle + content.substring(insertPos);
fs.writeFileSync('docs/data/site-data.js', content, 'utf8');

// 验证
global.window = {};
try { eval(content); console.log('OK! Articles: ' + window.siteData.articles.length); } catch(e) { console.log('BROKEN: ' + e.message); }
