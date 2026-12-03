// one-off: draws the Android widget picker preview (the gradient card)
const sharp = require('sharp');
const path = require('path');

const W = 900;
const H = 600;
const out = path.join(__dirname, '../../mobile/assets/widget-preview.png');

const svg = `
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#432175"/>
      <stop offset="1" stop-color="#241142"/>
    </linearGradient>
    <clipPath id="r"><rect width="${W}" height="${H}" rx="56" ry="56"/></clipPath>
  </defs>
  <g clip-path="url(#r)">
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    <circle cx="${W - 120}" cy="60" r="300" fill="#B687FF" fill-opacity="0.28"/>
    <text x="64" y="110" font-family="Helvetica, Arial, sans-serif" font-size="30" font-weight="700" letter-spacing="5" fill="#ffffff" fill-opacity="0.85">DAILY GEM</text>
    <text font-family="Georgia, 'Times New Roman', serif" font-size="58" fill="#ffffff">
      <tspan x="64" y="250">Your peace is a priority,</tspan>
      <tspan x="64" y="330">not a luxury.</tspan>
    </text>
    <text x="64" y="520" font-family="Helvetica, Arial, sans-serif" font-size="32" font-weight="600" fill="#ffffff" fill-opacity="0.86">— Coco Love</text>
  </g>
</svg>`;

sharp(Buffer.from(svg)).png().toFile(out).then(() => console.log('wrote', out));