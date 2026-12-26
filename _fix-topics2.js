const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 找到 "articles" 数组的位置
const articlesIdx = content.indexOf('"articles"');
if (articlesIdx < 0) { console.log('NOT FOUND articles'); process.exit(1); }

// 找到数组开始 [
const arrayStart = content.indexOf('[', articlesIdx);
// 找到数组第一个 {
const firstBrace = content.indexOf('{', arrayStart);

const newArticles = `{
      "id": "topic-龙头战法-横向研究",
      "category": "youzi-xinfa",
      "subcategory": "youzi-专题研究",
      "displayTitle": "龙头战法专题 - 10位游资横向对比研究",
      "date": "2026-12-26 11:00:00 +0800",
      "excerpt": "横向对比92科比、乔帮主、孤独牛背、小鳄鱼、徐翔、凡倍无名、瑞鹤仙、明王、著名刺客、龙飞虎对龙头战法的不同理解。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "专题研究",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/_专题研究/龙头战法-横向研究报告.md"
    },
    {
      "id": "topic-情绪周期-横向研究",
      "category": "youzi-xinfa",
      "subcategory": "youzi-专题研究",
      "displayTitle": "情绪周期专题 - 8位游资横向对比研究",
      "date": "2026-12-26 10:00:00 +0800",
      "excerpt": "横向对比92科比、乔帮主、孤独牛背、明王、徐翔、瑞鹤仙、凡倍无名、万法归宗对情绪周期的不同理解。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "专题研究",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/_专题研究/情绪周期-横向研究报告.md"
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
  console.log('龙头战法:', ids.includes('topic-龙头战法-横向研究') ? '✅' : '❌');
  console.log('情绪周期:', ids.includes('topic-情绪周期-横向研究') ? '✅' : '❌');
} catch(e) { console.log('BROKEN: ' + e.message); }
