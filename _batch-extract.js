const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

async function extractAll() {
  const traders = [
    { name: '92科比', pdf: 'docs/原始资料/游资原始心法/92科比/92科比_新生代首板高手.pdf' },
    { name: '丁一熊', pdf: 'docs/原始资料/游资原始心法/丁一熊/丁一熊_长者的智慧.pdf' },
    { name: '万法归宗', pdf: 'docs/原始资料/游资原始心法/万法归宗/万法归宗_市场永远是对的.pdf' },
    { name: '令胡冲', pdf: 'docs/原始资料/游资原始心法/令胡冲/令胡冲-实盘贴-问答整理.pdf' },
    { name: '凡倍无名', pdf: 'docs/原始资料/游资原始心法/凡倍无名/10金币【凡倍无名】超短作手凡倍无名-超短百科全书 PDF电子书146页.pdf' },
    { name: '孤独牛背', pdf: 'docs/原始资料/游资原始心法/孤独牛背/孤独牛背【超短梦想系列之控制回撤篇】.pdf' },
    { name: '小鳄鱼', pdf: 'docs/原始资料/游资原始心法/小鳄鱼/小鳄鱼_超短线的核心.pdf' },
    { name: '徐翔', pdf: 'docs/原始资料/游资原始心法/徐翔/我在泽熙学到的七堂课_徐翔_投机的心性.pdf' },
    { name: '明王', pdf: 'docs/原始资料/游资原始心法/明王/明王心法_熊市生存之道.pdf' },
    { name: '浓汤野人', pdf: 'docs/原始资料/游资原始心法/浓汤野人/浓汤野人_600万到28亿棉花之战.pdf' },
    { name: '瑞鹤仙', pdf: 'docs/原始资料/游资原始心法/瑞鹤仙/淘县大师传之--瑞鹤仙干货合集 PDF文章.pdf' },
    { name: '艾琳', pdf: 'docs/原始资料/游资原始心法/艾琳/艾琳心法_抓住大波段的奥秘.pdf' },
    { name: '著名刺客', pdf: 'docs/原始资料/游资原始心法/著名刺客/著名刺客语录.pdf' },
    { name: '龙飞虎', pdf: 'docs/原始资料/游资原始心法/龙飞虎/龙飞虎_动态仓位管理.pdf' }
  ];

  for (const t of traders) {
    try {
      const dir = 'docs/游资心法/' + t.name;
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const outPath = dir + '/_原文提取.txt';
      if (fs.existsSync(outPath)) { console.log('SKIP: ' + t.name); continue; }
      const buf = fs.readFileSync(t.pdf);
      const parser = new PDFParse({ data: buf });
      const result = await parser.getText();
      fs.writeFileSync(outPath, result.text, 'utf8');
      console.log('OK: ' + t.name + ' (' + result.text.length + ' chars)');
    } catch(e) {
      console.log('FAIL: ' + t.name + ' - ' + e.message);
    }
  }
}

extractAll();
