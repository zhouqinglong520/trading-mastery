/**
 * markmap-batch-gen.js
 * 批量将 .mm 源文件转换为 markmap HTML
 * 支持两种格式：
 *   1. FreeMind XML 格式（<node TEXT="...">）— docs/viz/*.mm
 *   2. Markdown 标题格式（# / ## / ###）— docs/游资心法/{name}/思维导图.mm
 */
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, 'docs', 'mindmaps');

// ---------- HTML 模板 ----------
function buildHtml(title, markdownContent) {
  // 转义 </script> 防止提前闭合
  const safe = markdownContent.replace(/<\/script>/gi, '<\\/script>');
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title} - 思维导图</title>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
  background: #f5f7fa;
  overflow: hidden;
}
.header {
  background: linear-gradient(135deg, #a01a1a 0%, #a07820 100%);
  color: white;
  padding: 14px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 2px 12px rgba(0,0,0,0.15);
  position: relative;
  z-index: 10;
}
.header h1 { font-size: 18px; font-weight: 600; }
.header .back-btn {
  color: rgba(255,255,255,0.9);
  text-decoration: none;
  font-size: 13px;
  padding: 6px 16px;
  border: 1px solid rgba(255,255,255,0.4);
  border-radius: 20px;
  transition: all 0.2s;
}
.header .back-btn:hover { background: rgba(255,255,255,0.15); border-color: white; }
.markmap {
  width: 100%;
  height: calc(100vh - 52px);
  background: #fafbfc;
}
.markmap > svg { width: 100%; height: 100%; }
</style>
</head>
<body>
<div class="header">
  <h1>🧠 ${title}</h1>
</div>

<div class="markmap">
<script type="text/template">
${safe}
</script>
</div>

<script src="https://cdn.jsdelivr.net/npm/markmap-autoloader@0.16"></script>
</body>
</html>
`;
}

// ---------- 格式1: FreeMind XML → Markdown ----------
function xmlToMarkdown(xml) {
  const lines = [];
  const stack = [];
  let rootFound = false;

  const tokenRegex = /<node\s+TEXT="([^"]*)"[^>]*>|<\/node>/g;
  let m;
  while ((m = tokenRegex.exec(xml)) !== null) {
    if (m[1] !== undefined) {
      const text = m[1]
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/\*\*/g, '').trim();
      if (!text) { stack.push(''); continue; }

      const level = stack.length;
      stack.push(text);

      // 判断文本类型
      const isChapter = /^第\d+章/.test(text) || /^附录/.test(text);
      const isSection = /^\d+\.\d+\s/.test(text) || /^学习概览/.test(text);

      if (!rootFound) {
        lines.push(`# ${text}`);
        rootFound = true;
      } else if (isChapter) {
        lines.push(`## ${text}`);
      } else if (isSection) {
        lines.push(`### ${text}`);
      } else if (level <= 2) {
        lines.push(`## ${text}`);
      } else {
        // 三级及更深 → 统一为单层列表项（不嵌套）
        lines.push(`- ${text}`);
      }
    } else {
      stack.pop();
    }
  }
  return lines.length > 0 ? lines.join('\n') : null;
}

// ---------- 格式2: Markdown 标题（直接用，去掉代码块包裹）----------
function mdToMarkdown(content) {
  // 去掉 ``` 代码块包裹（新格式有些用 ``` 包起来了）
  let c = content.trim();
  // 如果是 ``` 开头，去掉首尾的 ```
  if (c.startsWith('```')) {
    c = c.replace(/^```[^\n]*\n/, '').replace(/\n```\s*$/, '');
  }
  return c;
}

// ---------- 主流程 ----------
const sources = [];

// 1. docs/游资心法/{name}/思维导图.mm（新格式 Markdown）
const youziDir = path.join(__dirname, 'docs', '游资心法');
if (fs.existsSync(youziDir)) {
  for (const trader of fs.readdirSync(youziDir)) {
    const mmPath = path.join(youziDir, trader, '思维导图.mm');
    if (fs.existsSync(mmPath)) {
      sources.push({
        trader,
        mmPath,
        format: 'md',
        outName: `mindmap-${trader}-markmap.html`
      });
    }
  }
}

// 2. docs/viz/*.mm（老格式 FreeMind XML）
const vizDir = path.join(__dirname, 'docs', 'viz');
if (fs.existsSync(vizDir)) {
  for (const f of fs.readdirSync(vizDir)) {
    if (!f.endsWith('.mm')) continue;
    // 跳过已被 docs/游资心法 覆盖的（避免重复）
    const traderName = f.replace('心法_思维导图.mm', '');
    const youziPath = path.join(youziDir, traderName, '思维导图.mm');
    if (fs.existsSync(youziPath)) continue; // 已被新版覆盖
    sources.push({
      trader: traderName,
      mmPath: path.join(vizDir, f),
      format: 'xml',
      outName: `mindmap-${traderName}-markmap.html`
    });
  }
}

console.log(`共发现 ${sources.length} 个 .mm 源文件：`);
sources.forEach(s => console.log(`  [${s.format}] ${s.trader} → ${s.outName}`));

// 确保输出目录存在
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

let okCount = 0, failCount = 0;
for (const s of sources) {
  try {
    const raw = fs.readFileSync(s.mmPath, 'utf8');
    let md;
    if (s.format === 'xml') {
      md = xmlToMarkdown(raw);
    } else {
      md = mdToMarkdown(raw);
    }
    if (!md || md.length < 10) throw new Error('转换结果为空');
    const html = buildHtml(`${s.trader}心法`, md);
    const outPath = path.join(OUT_DIR, s.outName);
    fs.writeFileSync(outPath, html, 'utf8');
    console.log(`✅ ${s.outName} (${html.length} chars)`);
    okCount++;
  } catch (e) {
    console.log(`❌ ${s.trader}: ${e.message}`);
    failCount++;
  }
}

console.log(`\n完成：成功 ${okCount}，失败 ${failCount}`);
