const fs = require('fs');
let content = fs.readFileSync('docs/data/site-data.js', 'utf8');

// 找到 articles 数组
const articlesIdx = content.indexOf('"articles"');
const arrayStart = content.indexOf('[', articlesIdx);
const firstBrace = content.indexOf('{', arrayStart);

// 章盟主16个PDF + 万狮虎1个DOCX
const newArticles = `{
      "id": "raw-章盟主-00前言",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 00前言：认知市场现状.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之前言",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/00前言：认知市场现状.pdf"
    },
    {
      "id": "raw-章盟主-01认知层次",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 01、一个高级的认知层次.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之认知层次",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/01、一个高级的认知层次.pdf"
    },
    {
      "id": "raw-章盟主-02核心思维",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 02、狙击系统的核心思维.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之核心思维",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/02、狙击系统的核心思维.pdf"
    },
    {
      "id": "raw-章盟主-03大资金思维",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 03、大资金的核心思维.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之大资金思维",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/03、大资金的核心思维.pdf"
    },
    {
      "id": "raw-章盟主-04全局思维",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 04、全局思维的研究.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之全局思维",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/04、全局思维的研究.pdf"
    },
    {
      "id": "raw-章盟主-05价值投资谎言",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 05、解析价值投资一个巨大谎言.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之价值投资谎言",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/05、解析价值投资一个巨大谎言.pdf"
    },
    {
      "id": "raw-章盟主-06狙击命门",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 06、狙击价值投资的命门.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之狙击命门",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/06、狙击价值投资的命门.pdf"
    },
    {
      "id": "raw-章盟主-07估值法",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 07、机构常用的价值估值法.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之估值法",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/07、机构常用的价值估值法.pdf"
    },
    {
      "id": "raw-章盟主-08相对估值",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 08、相对估值法.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之相对估值",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/08、相对估值法.pdf"
    },
    {
      "id": "raw-章盟主-09重兵狙击点",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 09、大资金的重兵狙击点.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之重兵狙击点",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/09、大资金的重兵狙击点.pdf"
    },
    {
      "id": "raw-章盟主-10三个狙击点",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 10、三个关键的狙击点.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之三个狙击点",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/10、三个关键的狙击点.pdf"
    },
    {
      "id": "raw-章盟主-11高射炮",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 11、第一个高射炮狙击点：买入即爆发.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之高射炮狙击点",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/11、第一个高射炮狙击点：买入即爆发_03.pdf"
    },
    {
      "id": "raw-章盟主-12加农炮",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 12、第二个加农炮狙击点：买入即转势.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之加农炮狙击点",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/12、第二个加农炮狙击点：买入即转势.pdf"
    },
    {
      "id": "raw-章盟主-13迫击炮",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 13、迫击炮狙击点：买入即轮动.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之迫击炮狙击点",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/13、迫击炮狙击点：买入即轮动.pdf"
    },
    {
      "id": "raw-章盟主-14狙击法总结",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 14、狙击法总结.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之狙击法总结",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/14、狙击法总结.pdf"
    },
    {
      "id": "raw-章盟主-15总集版",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "章盟主 - 15、操盘手趋势入门狙击法（总集版）.pdf",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "章盟主操盘手趋势入门狙击法 16文档之总集版",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": true,
      "isHtml": false,
      "isAudio": false,
      "docType": "PDF",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/章盟主/15、操盘手趋势入门狙击法（总集版）.pdf"
    },
    {
      "id": "raw-万狮虎-养家心法",
      "category": "yuan-shi-zi-liao",
      "subcategory": "yuan-shi-游资原始心法",
      "displayTitle": "万狮虎 - 养家心法1-15期.docx",
      "date": "2026-12-28 15:00:00 +0800",
      "excerpt": "万狮虎养家心法解读1-15期完整文档",
      "hasContent": false,
      "isMindmap": false,
      "isPdf": false,
      "isHtml": false,
      "isAudio": false,
      "docType": "DOCX",
      "downloadUrl": "https://zhouqinglong520.github.io/trading-mastery/docs/原始资料/游资原始心法/万狮虎/养家心法1-15期.docx"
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
  console.log('章盟主00:', ids.includes('raw-章盟主-00前言') ? '✅' : '❌');
  console.log('万狮虎:', ids.includes('raw-万狮虎-养家心法') ? '✅' : '❌');
} catch(e) { console.log('BROKEN: ' + e.message); }
