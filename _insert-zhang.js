const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 找到 articles 数组
const articlesIdx = content.indexOf('"articles"');
const arrayStart = content.indexOf('[', articlesIdx);
const firstBrace = content.indexOf('{', arrayStart);

const newArticle = `{
      "id": "youzi-章盟主-精学笔记",
      "category": "youzi-xinfa",
      "subcategory": "youzi-章盟主",
      "displayTitle": "章盟主心法 - 精学笔记：狙击系统",
      "date": "2026-12-28 12:00:00 +0800",
      "excerpt": "基于16个PDF标题的完整知识体系：认知层+思维层+估值层+三种狙击点（高射炮/加农炮/迫击炮）。",
      "hasContent": true,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "精学笔记",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/游资心法/章盟主/精学笔记-狙击系统.md"
    },
    `;

content = content.substring(0, firstBrace) + newArticle + content.substring(firstBrace);
fs.writeFileSync('docs/data/site-data.js', content, 'utf8');

// 验证
global.window = {};
try {
  eval(content);
  const ids = window.siteData.articles.map(a => a.id);
  console.log('Total:', ids.length);
  console.log('章盟主精学:', ids.includes('youzi-章盟主-精学笔记') ? '✅' : '❌');
} catch(e) { console.log('BROKEN: ' + e.message); }
