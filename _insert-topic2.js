const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 在 articles 数组开头插入新文章
const insertAt = content.indexOf('articles: [');
const insertPos = content.indexOf('\n    {', insertAt);

const newArticle = `
    {
      "id": "topic-龙头战法-横向研究",
      "category": "youzi-xinfa",
      "subcategory": "youzi-专题研究",
      "displayTitle": "龙头战法专题 - 10位游资横向对比研究",
      "date": "2026-12-26 11:00:00 +0800",
      "excerpt": "横向对比92科比、乔帮主、孤独牛背、小鳄鱼、徐翔、凡倍无名、瑞鹤仙、明王、著名刺客、龙飞虎对龙头战法的不同理解。每次重读都会有新发现。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "专题研究",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/_专题研究/龙头战法-横向研究报告.md"
    },`;

content = content.substring(0, insertPos) + newArticle + content.substring(insertPos);
fs.writeFileSync('docs/data/site-data.js', content, 'utf8');

// 验证
global.window = {};
try { eval(content); console.log('OK! Articles: ' + window.siteData.articles.length); } catch(e) { console.log('BROKEN: ' + e.message); }
