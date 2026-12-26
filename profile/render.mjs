import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
const dataPath = path.join(__dirname, 'data', 'github.json');
const cardsDir = path.join(__dirname, 'cards');
fs.mkdirSync(cardsDir, { recursive: true });

// Load font buffer once
const fontPath = path.join(
  rootDir,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-400-normal.woff2'
);
const fontBuffer = fs.readFileSync(fontPath);

// Palettes
const PALETTES = {
  red: {
    light: {
      card: '#FBF3EC',
      border: '#EAD3CC',
      text: '#1E0B0C',
      muted: '#7A5E5A',
      squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    },
    dark: {
      card: '#140A0B',
      border: '#2E1A1C',
      text: '#FBF3EC',
      muted: '#A98F8B',
      squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    },
  },
  blue: {
    light: {
      card: '#F2F7FC',
      border: '#CEDCEB',
      text: '#0E1B2A',
      muted: '#53687E',
      squares: ['#E1ECF6', '#B6D4F2', '#6BA6E8', '#2563EB', '#1E3A8A'],
    },
    dark: {
      card: '#0A0F18',
      border: '#1D2B3E',
      text: '#F2F7FC',
      muted: '#8CA3BA',
      squares: ['#101A28', '#123159', '#1D4ED8', '#3B82F6', '#60A5FA'],
    },
  },
};

const themeName = PALETTES[config.theme] ? config.theme : 'red';
const theme = PALETTES[themeName];

// Load GitHub data or sample data
let ghData = null;
let isSample = false;
if (fs.existsSync(dataPath)) {
  ghData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
} else {
  isSample = true;
  ghData = buildSampleData();
}

function buildSampleData() {
  const weeks = [];
  const start = new Date('2025-12-28T00:00:00Z');
  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start.getTime() + (w * 7 + d) * 86400000);
      const seed = (w * 7 + d) * 2654435761;
      const r = ((seed >>> 0) % 100) / 100;
      let count = 0;
      let level = 'NONE';
      if (w >= 18 && w <= 22 && d < 6) {
        count = 4 + (d % 5);
        level = 'THIRD_QUARTILE';
      } else if (r > 0.78) {
        count = 8;
        level = 'FOURTH_QUARTILE';
      } else if (r > 0.58) {
        count = 4;
        level = 'THIRD_QUARTILE';
      } else if (r > 0.38) {
        count = 2;
        level = 'SECOND_QUARTILE';
      } else if (r > 0.22) {
        count = 1;
        level = 'FIRST_QUARTILE';
      }
      contributionDays.push({
        date: dt.toISOString().slice(0, 10),
        contributionCount: count,
        contributionLevel: level,
      });
    }
    weeks.push({ contributionDays });
  }
  return {
    username: config.username,
    followers: 42,
    stats: {
      commits: 486,
      prs: 28,
      issues: 19,
      stars: 64,
      repos: 24,
    },
    calendar: {
      totalContributions: 742,
      weeks,
    },
    languages: [
      { name: 'Python', color: '#3572A5', size: 54000 },
      { name: 'Jupyter Notebook', color: '#DA5B0B', size: 22000 },
      { name: 'C', color: '#555555', size: 10000 },
      { name: 'SQL', color: '#e38c00', size: 8000 },
      { name: 'HTML', color: '#e34c26', size: 6000 },
    ],
    repos: [],
  };
}

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function embedFont(text) {
  const uniqueChars = Array.from(new Set((text + ' 0123456789.-•→()').split(''))).join('');
  const subset = await subsetFont(fontBuffer, uniqueChars, { targetFormat: 'woff2' });
  return subset.toString('base64');
}

function wrapSvg(width, height, fontB64, css, body, title) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <defs>
    <style>
      @font-face {
        font-family: 'JetBrains Mono';
        src: url(data:font/woff2;base64,${fontB64}) format('woff2');
        font-weight: 400;
        font-style: normal;
      }
      text {
        font-family: 'JetBrains Mono', monospace;
      }
      ${css}
      @media (prefers-reduced-motion: reduce) {
        *, *::before, *::after {
          animation: none !important;
          transition: none !important;
        }
      }
    </style>
  </defs>
  ${body}
</svg>
`;
}

// 5x7 Pixel Font for ANISH (and fallback)
const PIXEL_FONT = {
  A: [
    '01110',
    '10001',
    '10001',
    '11111',
    '10001',
    '10001',
    '10001',
  ],
  N: [
    '10001',
    '11001',
    '10101',
    '10011',
    '10001',
    '10001',
    '10001',
  ],
  I: [
    '11111',
    '00100',
    '00100',
    '00100',
    '00100',
    '00100',
    '11111',
  ],
  S: [
    '01111',
    '10000',
    '10000',
    '01110',
    '00001',
    '00001',
    '11110',
  ],
  H: [
    '10001',
    '10001',
    '10001',
    '11111',
    '10001',
    '10001',
    '10001',
  ],
};

// Interpolate 7 shades from 5-stop squares array
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  );
}
function getSevenShades(squares) {
  const stops = squares.map(hexToRgb);
  const out = [];
  for (let i = 0; i < 7; i++) {
    const t = (i / 6) * (stops.length - 1);
    const idx = Math.floor(t);
    const frac = t - idx;
    const c1 = stops[idx];
    const c2 = stops[Math.min(idx + 1, stops.length - 1)];
    out.push(
      rgbToHex(
        c1[0] + (c2[0] - c1[0]) * frac,
        c1[1] + (c2[1] - c1[1]) * frac,
        c1[2] + (c2[2] - c1[2]) * frac
      )
    );
  }
  return out;
}

async function loadAvatarGrid() {
  const candidates = [
    path.join(__dirname, 'avatar (2).png'),
    path.join(__dirname, 'avatar(2).png'),
    path.join(rootDir, config.avatar),
    path.join(__dirname, 'avatar.png'),
    path.join(__dirname, 'avatar.jpg'),
    path.join(__dirname, 'avatar.jpeg'),
  ];
  const avatarFile = candidates.find((p) => fs.existsSync(p));
  const img = sharp(avatarFile).ensureAlpha();
  const meta = await img.metadata();
  const size = Math.floor(Math.min(meta.width, meta.height) * 0.72);
  const left = Math.max(0, Math.floor((meta.width - size) / 2));
  const top = Math.max(0, Math.floor(meta.height * 0.05));
  const { data } = await img
    .extract({ left, top, width: size, height: size })
    .resize(40, 40, { fit: 'cover' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Return 40x40 array of luminance (0..255) or null if transparent
  const grid = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      const idx = (y * 40 + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (a < 128) {
        row.push(null);
      } else {
        row.push(Math.round(0.299 * r + 0.587 * g + 0.114 * b));
      }
    }
    grid.push(row);
  }
  return grid;
}

// Icon resolver
function getIconSvg(name, color) {
  const map = {
    Python: 'siPython',
    C: 'siC',
    NumPy: 'siNumpy',
    Pandas: 'siPandas',
    'Scikit-Learn': 'siScikitlearn',
    FastAPI: 'siFastapi',
    Flask: 'siFlask',
    Git: 'siGit',
    GitHub: 'siGithub',
    Jupyter: 'siJupyter',
    Kaggle: 'siKaggle',
    MySQL: 'siMysql',
  };
  const key = map[name];
  if (key && simpleIcons[key]) {
    return `<path d="${simpleIcons[key].path}" fill="${color}"/>`;
  }
  // Custom crisp line icons for SQL, Matplotlib, VS Code, LinkedIn, Email
  switch (name) {
    case 'SQL':
      return `<ellipse cx="12" cy="6" rx="7" ry="3" fill="none" stroke="${color}" stroke-width="1.8"/>
              <path d="M5 6v12c0 1.66 3.13 3 7 3s7-1.34 7-3V6" fill="none" stroke="${color}" stroke-width="1.8"/>
              <path d="M5 12c0 1.66 3.13 3 7 3s7-1.34 7-3" fill="none" stroke="${color}" stroke-width="1.8"/>`;
    case 'Matplotlib':
      return `<path d="M4 19h16M6 16l4-5 4 3 5-7" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
              <circle cx="6" cy="16" r="1.4" fill="${color}"/><circle cx="10" cy="11" r="1.4" fill="${color}"/><circle cx="14" cy="14" r="1.4" fill="${color}"/><circle cx="19" cy="7" r="1.4" fill="${color}"/>`;
    case 'VS Code':
      return `<path d="M16.5 3.5L7 12l9.5 8.5L20 19V5l-3.5-1.5zM7 12L4 9.5v5L7 12z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>`;
    case 'LinkedIn':
      return `<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="${color}" stroke-width="1.8"/>
              <path d="M8 11v6M8 7.5v.5M12 17v-6m0 2c0-1.5 1-2.5 2.5-2.5S17 11.5 17 13v4" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`;
    case 'Email':
      return `<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="${color}" stroke-width="1.8"/>
              <path d="M3 7l9 6 9-6" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>`;
    default:
      return `<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="${color}" stroke-width="1.8"/>`;
  }
}

// 1. HEADER CARD (1280x420)
async function renderHeader(mode, avatarGrid) {
  const p = theme[mode];
  const shades = getSevenShades(p.squares);
  const w = 1280;
  const h = 420;

  let rects = '';
  // Avatar 40x40 on left: x=36, y=30, cell=9 (7px + 2px gap) -> 360x360
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const lum = avatarGrid[y][x];
      // Transparent pixels -> empty square; face -> smooth 6 shades (1..6)
      let shadeIdx = 0;
      if (lum !== null) {
        const norm = lum / 255; // 0 (darkest) .. 1 (lightest)
        const mapped = Math.min(6, Math.max(1, Math.round(norm * 5) + 1));
        shadeIdx = mode === 'light' ? 7 - mapped : mapped;
      }
      const delay = ((x + y) * 0.025).toFixed(2);
      rects += `<rect class="sq" style="animation-delay:${delay}s" x="${36 + x * 9}" y="${30 + y * 9}" width="7.2" height="7.2" rx="1.5" fill="${shades[shadeIdx]}"/>`;
    }
  }

  // Right: 5x7 pixel font for ANISH on a 35x11 contribution grid
  const name = config.name.toUpperCase();
  const cols = 35;
  const rows = 11;
  const gridX = 436;
  const gridY = 56;
  const step = 22;

  // Map which cells belong to the name
  const nameCells = new Set();
  let cursorX = 3;
  for (const ch of name) {
    const glyph = PIXEL_FONT[ch];
    if (glyph) {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (glyph[r][c] === '1') {
            nameCells.add(`${cursorX + c},${2 + r}`);
          }
        }
      }
      cursorX += 6;
    }
  }

  let nameGrid = '';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const isName = nameCells.has(`${x},${y}`);
      const seed = (x * 31 + y * 17) % 5;
      const baseColor = p.squares[seed === 0 ? 0 : 1];
      const cx = gridX + x * step;
      const cy = gridY + y * step;
      if (isName) {
        const delay = (x * 0.04).toFixed(2);
        nameGrid += `<rect class="name-sq" style="animation-delay:${delay}s" x="${cx}" y="${cy}" width="18" height="18" rx="3" fill="${p.squares[4]}"/>`;
      } else {
        nameGrid += `<rect x="${cx}" y="${cy}" width="18" height="18" rx="3" fill="${baseColor}" opacity="0.45"/>`;
      }
    }
  }

  const textStr = `${config.role} ${config.location} @${config.username}`;
  const fontB64 = await embedFont(textStr);

  const css = `
    .sq { animation: pop 12s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
    .name-sq { animation: namePop 12s ease-in-out infinite; }
    @keyframes pop {
      0%, 100% { opacity: 1; transform: scale(1); }
      5% { opacity: 0.15; transform: scale(0.6); }
      22%, 88% { opacity: 1; transform: scale(1); }
      95% { opacity: 0.15; transform: scale(0.6); }
    }
    @keyframes namePop {
      0%, 100% { opacity: 1; fill: ${p.squares[4]}; }
      6% { opacity: 0.25; fill: ${p.squares[1]}; }
      24%, 86% { opacity: 1; fill: ${p.squares[4]}; }
      55% { opacity: 1; fill: ${p.squares[3]}; }
      94% { opacity: 0.25; fill: ${p.squares[1]}; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    ${rects}
    ${nameGrid}
    <text x="${gridX}" y="335" font-size="20" fill="${p.text}">${esc(config.role)}</text>
    <text x="${gridX}" y="370" font-size="16" fill="${p.muted}">${esc(config.location)}  •  @${esc(config.username)}</text>
  `;

  return wrapSvg(w, h, fontB64, css, body, `${config.name} - ${config.role}`);
}

// 2. ABOUT CARD (1280x280)
async function renderAbout(mode) {
  const p = theme[mode];
  const w = 1280;
  const h = 280;
  const commits = config.about;

  let allText = 'git log --graph --oneline (HEAD -> main) ';
  let rowsSvg = '';
  const startY = 82;
  const rowH = 48;

  commits.forEach((c, i) => {
    const hash = crypto.createHash('sha1').update(c.message).digest('hex').slice(0, 7);
    const y = startY + i * rowH;
    const isHead = i === 0;
    const headTag = isHead ? ' (HEAD -> main)' : '';
    allText += `${hash}${headTag} ${c.message} ${c.date} `;
    const delay = (i * 0.35).toFixed(2);
    rowsSvg += `
      <g class="commit" style="animation-delay:${delay}s">
        <rect x="44" y="${y - 12}" width="14" height="14" rx="3" fill="${isHead ? p.squares[4] : p.squares[3]}"/>
        <text x="74" y="${y}" font-size="14" fill="${p.squares[3]}">${hash}</text>
        ${isHead ? `<text x="144" y="${y}" font-size="14" fill="${p.squares[4]}">(HEAD -&gt; main)</text>` : ''}
        <text x="${isHead ? 286 : 144}" y="${y}" font-size="14" fill="${p.text}">${esc(c.message)}</text>
        <text x="${w - 36}" y="${y}" font-size="13" fill="${p.muted}" text-anchor="end">${esc(c.date)}</text>
      </g>
    `;
  });

  const fontB64 = await embedFont(allText);
  const css = `
    .branch { stroke-dasharray: 200; animation: drawLine 12s ease-in-out infinite; }
    .commit { animation: fadeSlide 12s ease-in-out infinite; }
    @keyframes drawLine {
      0%, 100% { stroke-dashoffset: 0; }
      5% { stroke-dashoffset: 200; }
      28%, 88% { stroke-dashoffset: 0; }
      95% { stroke-dashoffset: 200; }
    }
    @keyframes fadeSlide {
      0%, 100% { opacity: 1; transform: translateX(0); }
      5% { opacity: 0; transform: translateX(-8px); }
      25%, 88% { opacity: 1; transform: translateX(0); }
      95% { opacity: 0; transform: translateX(-8px); }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <text x="36" y="40" font-size="16" fill="${p.muted}">$ git log --graph --oneline</text>
    <line class="branch" x1="51" y1="76" x2="51" y2="${startY + (commits.length - 1) * rowH - 5}" stroke="${p.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${rowsSvg}
  `;

  return wrapSvg(w, h, fontB64, css, body, 'About Me - Git Log');
}

// 3. STACK CARD (1280x300)
async function renderStack(mode) {
  const p = theme[mode];
  const w = 1280;
  const h = 300;
  const tools = config.stack;
  let allText = 'TECH STACK ' + tools.join(' ');
  const fontB64 = await embedFont(allText);

  const cols = 8;
  const tileW = 138;
  const tileH = 92;
  const gap = 14;
  const startX = 36;
  const startY = 66;

  let tilesSvg = '';
  tools.forEach((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (tileW + gap);
    const y = startY + row * (tileH + gap);
    const delay = (i * 0.1).toFixed(2);
    const icon = getIconSvg(tool, p.squares[4]);
    tilesSvg += `
      <g class="tile" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1.5"/>
        <svg x="${x + tileW / 2 - 14}" y="${y + 16}" width="28" height="28" viewBox="0 0 24 24">${icon}</svg>
        <text x="${x + tileW / 2}" y="${y + 72}" font-size="13" fill="${p.text}" text-anchor="middle">${esc(tool)}</text>
      </g>
    `;
  });

  const css = `
    .tile { animation: tilePop 12s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
    @keyframes tilePop {
      0%, 100% { opacity: 1; transform: scale(1); }
      5% { opacity: 0; transform: scale(0.75); }
      22%, 88% { opacity: 1; transform: scale(1); }
      95% { opacity: 0; transform: scale(0.75); }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <text x="36" y="42" font-size="16" fill="${p.muted}">TECH STACK</text>
    ${tilesSvg}
  `;

  return wrapSvg(w, h, fontB64, css, body, 'Tech Stack');
}

// 4. STATS CARD (630x320)
async function renderStats(mode) {
  const p = theme[mode];
  const w = 630;
  const h = 320;
  const s = ghData.stats;
  const items = [
    { label: 'Commits', val: s.commits },
    { label: 'PRs', val: s.prs },
    { label: 'Issues', val: s.issues },
    { label: 'Stars', val: s.stars },
    { label: 'Repos', val: s.repos },
  ];

  let allText = 'GITHUB STATS Sample data ' + items.map((i) => `${i.label} ${i.val}`).join(' ');
  const fontB64 = await embedFont(allText);

  const maxBlocks = 10;
  const colW = 104;
  const startX = 55;
  const baseY = 260;

  let towers = '';
  items.forEach((item, idx) => {
    const x = startX + idx * colW;
    const blocks = item.val <= 0 ? 1 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(item.val + 1) * 3.5)));
    for (let b = 0; b < blocks; b++) {
      const by = baseY - (b + 1) * 18;
      const shade = p.squares[Math.min(4, Math.floor((b / maxBlocks) * 4) + 1)];
      const delay = (idx * 0.15 + b * 0.05).toFixed(2);
      towers += `<rect class="blk" style="animation-delay:${delay}s" x="${x}" y="${by}" width="52" height="14" rx="3" fill="${shade}"/>`;
    }
    const topY = baseY - blocks * 18 - 10;
    towers += `
      <text x="${x + 26}" y="${topY}" font-size="15" fill="${p.text}" text-anchor="middle">${item.val}</text>
      <text x="${x + 26}" y="288" font-size="13" fill="${p.muted}" text-anchor="middle">${item.label}</text>
    `;
  });

  const css = `
    .blk { animation: dropIn 11s ease-in-out infinite; }
    @keyframes dropIn {
      0%, 100% { opacity: 1; transform: translateY(0); }
      5% { opacity: 0; transform: translateY(-18px); }
      22%, 88% { opacity: 1; transform: translateY(0); }
      95% { opacity: 0; transform: translateY(-18px); }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <text x="32" y="40" font-size="16" fill="${p.muted}">GITHUB STATS</text>
    ${isSample ? `<text x="${w - 32}" y="40" font-size="12" fill="${p.muted}" text-anchor="end">Sample data</text>` : ''}
    ${towers}
  `;

  return wrapSvg(w, h, fontB64, css, body, 'GitHub Stats');
}

// 5. LANGUAGES CARD (630x320)
async function renderLanguages(mode) {
  const p = theme[mode];
  const w = 630;
  const h = 320;
  const langs = ghData.languages.slice(0, 5);
  const total = langs.reduce((sum, l) => sum + l.size, 0) || 1;
  const percents = langs.map((l) => Math.max(1, Math.round((l.size / total) * 100)));
  // Adjust sum to 100
  const diff = 100 - percents.reduce((a, b) => a + b, 0);
  if (percents.length > 0) percents[0] += diff;

  let allText = 'LANGUAGES Sample data ' + langs.map((l, i) => `${l.name} ${percents[i]}%`).join(' ');
  const fontB64 = await embedFont(allText);

  // 10x10 grid on left
  let gridSvg = '';
  let cellIdx = 0;
  for (let lIdx = 0; lIdx < langs.length; lIdx++) {
    const color = p.squares[Math.min(4, 4 - lIdx)];
    for (let c = 0; c < percents[lIdx]; c++) {
      const gx = cellIdx % 10;
      const gy = Math.floor(cellIdx / 10);
      const delay = (cellIdx * 0.015).toFixed(2);
      gridSvg += `<rect class="lang-sq" style="animation-delay:${delay}s" x="${32 + gx * 22}" y="${66 + gy * 22}" width="18" height="18" rx="3" fill="${color}"/>`;
      cellIdx++;
    }
  }

  let legendSvg = '';
  langs.forEach((l, i) => {
    const color = p.squares[Math.min(4, 4 - i)];
    const y = 90 + i * 40;
    legendSvg += `
      <rect x="286" y="${y - 12}" width="14" height="14" rx="3" fill="${color}"/>
      <text x="312" y="${y}" font-size="14" fill="${p.text}">${esc(l.name)}</text>
      <text x="${w - 32}" y="${y}" font-size="14" fill="${p.muted}" text-anchor="end">${percents[i]}%</text>
    `;
  });

  const css = `
    .lang-sq { animation: fillSq 11s ease-in-out infinite; }
    @keyframes fillSq {
      0%, 100% { opacity: 1; }
      5% { opacity: 0.15; }
      25%, 88% { opacity: 1; }
      95% { opacity: 0.15; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <text x="32" y="40" font-size="16" fill="${p.muted}">LANGUAGES</text>
    ${isSample ? `<text x="${w - 32}" y="40" font-size="12" fill="${p.muted}" text-anchor="end">Sample data</text>` : ''}
    ${gridSvg}
    ${legendSvg}
  `;

  return wrapSvg(w, h, fontB64, css, body, 'Languages');
}

// 6. STREAK CARD (1280x260)
async function renderStreak(mode) {
  const p = theme[mode];
  const w = 1280;
  const h = 260;
  const weeks = ghData.calendar.weeks || [];

  // Flatten days to compute longest & current streak
  const days = [];
  for (const wk of weeks) {
    for (const d of wk.contributionDays) {
      days.push(d);
    }
  }

  let bestLen = 0;
  let bestStart = 0;
  let bestEnd = 0;
  let curLen = 0;
  let curStart = 0;

  days.forEach((d, idx) => {
    if (d.contributionCount > 0) {
      if (curLen === 0) curStart = idx;
      curLen++;
      if (curLen > bestLen) {
        bestLen = curLen;
        bestStart = curStart;
        bestEnd = idx;
      }
    } else {
      curLen = 0;
    }
  });

  // Current streak from end
  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) currentStreak++;
    else if (i < days.length - 1) break;
  }

  const bestRange =
    bestLen > 0 ? `${days[bestStart].date} → ${days[bestEnd].date}` : 'N/A';

  let allText = `CONTRIBUTION STREAK Total ${ghData.calendar.totalContributions} Current ${currentStreak} Longest ${bestLen} ${bestRange} Sample data`;
  const fontB64 = await embedFont(allText);

  const levelToIdx = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4,
  };

  let graphSvg = '';
  let flatIdx = 0;
  weeks.forEach((wk, wx) => {
    wk.contributionDays.forEach((d, dx) => {
      const inBest = bestLen > 0 && flatIdx >= bestStart && flatIdx <= bestEnd;
      const shade = p.squares[levelToIdx[d.contributionLevel] ?? 0];
      const cx = 36 + wx * 16;
      const cy = 72 + dx * 16;
      if (inBest) {
        const delay = ((flatIdx - bestStart) * 0.05).toFixed(2);
        graphSvg += `<rect class="streak-sq" style="animation-delay:${delay}s" x="${cx}" y="${cy}" width="13" height="13" rx="2.5" fill="${p.squares[4]}"/>`;
      } else {
        graphSvg += `<rect x="${cx}" y="${cy}" width="13" height="13" rx="2.5" fill="${shade}"/>`;
      }
      flatIdx++;
    });
  });

  const css = `
    .streak-sq { animation: streakLit 12s ease-in-out infinite; }
    @keyframes streakLit {
      0%, 100% { fill: ${p.squares[4]}; opacity: 1; }
      5% { fill: ${p.squares[1]}; opacity: 0.5; }
      25%, 88% { fill: ${p.squares[4]}; opacity: 1; }
      95% { fill: ${p.squares[1]}; opacity: 0.5; }
    }
  `;

  const statsX = 920;
  const body = `
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <text x="36" y="42" font-size="16" fill="${p.muted}">CONTRIBUTION STREAK</text>
    ${isSample ? `<text x="${w - 36}" y="42" font-size="12" fill="${p.muted}" text-anchor="end">Sample data</text>` : ''}
    ${graphSvg}
    <text x="${statsX}" y="86" font-size="14" fill="${p.muted}">Total Contributions</text>
    <text x="${statsX}" y="114" font-size="24" fill="${p.text}">${ghData.calendar.totalContributions}</text>
    <text x="${statsX}" y="152" font-size="14" fill="${p.muted}">Current Streak</text>
    <text x="${statsX}" y="178" font-size="20" fill="${p.text}">${currentStreak} days</text>
    <text x="${statsX}" y="214" font-size="14" fill="${p.muted}">Longest Streak (${bestRange})</text>
    <text x="${statsX}" y="238" font-size="20" fill="${p.squares[4]}">${bestLen} days</text>
  `;

  return wrapSvg(w, h, fontB64, css, body, 'Contribution Streak');
}

// 7. PROJECTS HEADING & 4 PROJECT CARDS
async function renderProjectsHeading(mode) {
  const p = theme[mode];
  const w = 1280;
  const h = 72;
  const fontB64 = await embedFont('FEATURED PROJECTS');
  const body = `
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <rect x="28" y="27" width="18" height="18" rx="4" fill="${p.squares[4]}"/>
    <text x="58" y="42" font-size="18" fill="${p.text}">FEATURED PROJECTS</text>
  `;
  return wrapSvg(w, h, fontB64, '', body, 'Featured Projects');
}

function wrapLines(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars) {
      lines.push(cur.trim());
      cur = w;
    } else {
      cur += ' ' + w;
    }
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}

async function renderProjectCard(mode, proj, idx) {
  const p = theme[mode];
  const w = 630;
  const h = 200;
  const lines = wrapLines(proj.description, 56);
  const allText = `${proj.name} ${proj.description} ${proj.language} ${proj.tags.join(' ')}`;
  const fontB64 = await embedFont(allText);

  let descSvg = '';
  lines.slice(0, 3).forEach((ln, i) => {
    descSvg += `<text x="32" y="${84 + i * 22}" font-size="14" fill="${p.muted}">${esc(ln)}</text>`;
  });

  let tagsSvg = '';
  let tx = 140;
  proj.tags.forEach((tag, ti) => {
    const tw = tag.length * 9 + 18;
    const delay = (idx * 0.2 + ti * 0.1).toFixed(2);
    tagsSvg += `
      <g class="tag" style="animation-delay:${delay}s">
        <rect x="${tx}" y="150" width="${tw}" height="26" rx="6" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>
        <text x="${tx + tw / 2}" y="168" font-size="12" fill="${p.text}" text-anchor="middle">${esc(tag)}</text>
      </g>
    `;
    tx += tw + 10;
  });

  const css = `
    .tag { animation: tagPop 12s ease-in-out infinite; }
    @keyframes tagPop {
      0%, 100% { opacity: 1; }
      5% { opacity: 0.2; }
      22%, 88% { opacity: 1; }
      95% { opacity: 0.2; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <rect x="32" y="28" width="14" height="14" rx="3" fill="${p.squares[4]}"/>
    <text x="56" y="41" font-size="18" fill="${p.text}">${esc(proj.name)}</text>
    ${descSvg}
    <circle cx="39" cy="163" r="6" fill="${p.squares[3]}"/>
    <text x="54" y="168" font-size="13" fill="${p.text}">${esc(proj.language)}</text>
    ${tagsSvg}
  `;

  return wrapSvg(w, h, fontB64, css, body, proj.name);
}

// 8. LINK BUTTONS (300x90)
async function renderLinkCard(mode, link, idx) {
  const p = theme[mode];
  const w = 300;
  const h = 90;
  const fontB64 = await embedFont(link.label);
  const icon = getIconSvg(link.label, p.squares[4]);
  const delay = (idx * 0.15).toFixed(2);

  const css = `
    .btn { animation: btnPulse 12s ease-in-out infinite; }
    @keyframes btnPulse {
      0%, 100% { opacity: 1; }
      5% { opacity: 0.3; }
      20%, 88% { opacity: 1; }
      95% { opacity: 0.3; }
    }
  `;

  const body = `
    <g class="btn" style="animation-delay:${delay}s">
      <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="12" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
      <svg x="32" y="29" width="32" height="32" viewBox="0 0 24 24">${icon}</svg>
      <text x="82" y="52" font-size="20" fill="${p.text}">${esc(link.label)}</text>
    </g>
  `;

  return wrapSvg(w, h, fontB64, css, body, link.label);
}

// 9. FOOTER CARD (1280x110)
async function renderFooter(mode) {
  const p = theme[mode];
  const w = 1280;
  const h = 110;
  const fontB64 = await embedFont('$ git push origin main Everything up-to-date');

  let barSvg = '';
  for (let i = 0; i < 24; i++) {
    const delay = (i * 0.06).toFixed(2);
    barSvg += `<rect class="bar-sq" style="animation-delay:${delay}s" x="${320 + i * 20}" y="46" width="15" height="15" rx="3" fill="${p.squares[Math.min(4, Math.floor(i / 5) + 1)]}"/>`;
  }

  const css = `
    .bar-sq { animation: barFill 10s ease-in-out infinite; }
    @keyframes barFill {
      0%, 100% { opacity: 1; }
      5% { opacity: 0.15; }
      30%, 88% { opacity: 1; }
      95% { opacity: 0.15; }
    }
  `;

  const body = `
    <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="14" fill="${p.card}" stroke="${p.border}" stroke-width="2"/>
    <text x="36" y="60" font-size="16" fill="${p.text}">$ git push origin main</text>
    ${barSvg}
    <text x="${w - 36}" y="60" font-size="16" fill="${p.squares[4]}" text-anchor="end">Everything up-to-date</text>
  `;

  return wrapSvg(w, h, fontB64, css, body, 'Git Push Footer');
}

function pictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
  <img alt="${esc(alt)}" src="profile/cards/${name}-light.svg" width="${width}" />
</picture>`;
}

async function main() {
  const avatarGrid = await loadAvatarGrid();

  for (const mode of ['light', 'dark']) {
    fs.writeFileSync(path.join(cardsDir, `header-${mode}.svg`), await renderHeader(mode, avatarGrid));
    fs.writeFileSync(path.join(cardsDir, `about-${mode}.svg`), await renderAbout(mode));
    fs.writeFileSync(path.join(cardsDir, `stack-${mode}.svg`), await renderStack(mode));
    fs.writeFileSync(path.join(cardsDir, `stats-${mode}.svg`), await renderStats(mode));
    fs.writeFileSync(path.join(cardsDir, `languages-${mode}.svg`), await renderLanguages(mode));
    fs.writeFileSync(path.join(cardsDir, `streak-${mode}.svg`), await renderStreak(mode));
    fs.writeFileSync(path.join(cardsDir, `projects-heading-${mode}.svg`), await renderProjectsHeading(mode));

    for (let i = 0; i < config.projects.length; i++) {
      fs.writeFileSync(
        path.join(cardsDir, `project-${i + 1}-${mode}.svg`),
        await renderProjectCard(mode, config.projects[i], i)
      );
    }
    for (let i = 0; i < config.links.length; i++) {
      fs.writeFileSync(
        path.join(cardsDir, `link-${i + 1}-${mode}.svg`),
        await renderLinkCard(mode, config.links[i], i)
      );
    }
    fs.writeFileSync(path.join(cardsDir, `footer-${mode}.svg`), await renderFooter(mode));
  }

  // Write README.md
  const readme = `<div align="center">

${pictureTag('header', `${config.name} - ${config.role}`, '100%')}

${pictureTag('about', 'About Me - Git Log', '100%')}

${pictureTag('stack', 'Tech Stack', '100%')}

${pictureTag('stats', 'GitHub Stats', '49%')}
${pictureTag('languages', 'Languages', '49%')}

${pictureTag('streak', 'Contribution Streak', '100%')}

${pictureTag('projects-heading', 'Featured Projects', '100%')}

<a href="${config.projects[0].url}">
${pictureTag('project-1', config.projects[0].name, '49%')}
</a>
<a href="${config.projects[1].url}">
${pictureTag('project-2', config.projects[1].name, '49%')}
</a>

<a href="${config.projects[2].url}">
${pictureTag('project-3', config.projects[2].name, '49%')}
</a>
<a href="${config.projects[3].url}">
${pictureTag('project-4', config.projects[3].name, '49%')}
</a>

${config.links
      .map((l, i) => `<a href="${l.url}">\n${pictureTag(`link-${i + 1}`, l.label, '23%')}\n</a>`)
      .join('\n')}

${pictureTag('footer', 'Git Push Footer', '100%')}

</div>
`;

  fs.writeFileSync(path.join(rootDir, 'README.md'), readme);
  console.log(`Rendered all SVG cards (${themeName} theme) and updated README.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
