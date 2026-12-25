const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

async function extractPdf(pdfPath, outPath) {
  const buf = fs.readFileSync(pdfPath);
  const parser = new PDFParse({ data: buf });
  const result = await parser.getText();
  fs.writeFileSync(outPath, result.text, 'utf8');
  console.log('PDF: ' + pdfPath);
  console.log('Chars: ' + result.text.length);
  console.log('Output: ' + outPath);
  console.log('=== First 3000 chars ===');
  console.log(result.text.substring(0, 3000));
}

const pdf = 'docs/原始资料/游资原始心法/乔帮主/乔帮主最全精华合集.pdf';
const out = 'docs/游资心法/乔帮主/_原文提取.txt';

extractPdf(pdf, out).catch(e => console.error('ERROR: ' + e.message));
