let LIGHT = {
  bg: '#FAF8FB',
  surface: '#FFFFFF',
  surfaceAlt: '#F3EFF5',
  ink: '#1D1A22',
  muted: '#696273',
  line: '#E6E0EC',
};

let DARK = {
  bg: '#121017',
  surface: '#1B1823',
  surfaceAlt: '#252130',
  ink: '#F6F3FA',
  muted: '#A9A1B8',
  line: '#2E293B',
};

let ACCENTS = {
  pink: {
    accent: '#EA7BA4', accentDark: '#D2618D',
    softLight: '#FFF1F6', softDark: 'rgba(234,123,164,0.18)',
    gradA: '#B5527E', gradB: '#7A2F52', glow: 'rgba(255,205,225,0.35)',
  },
  blue: {
    accent: '#3678D6', accentDark: '#255CAE',
    softLight: '#E6F0FD', softDark: 'rgba(54,120,214,0.20)',
    gradA: '#1B3D6E', gradB: '#102444', glow: 'rgba(114,173,255,0.26)',
  },
  green: {
    accent: '#2C8A62', accentDark: '#1F6B4B',
    softLight: '#E4F5ED', softDark: 'rgba(44,138,98,0.20)',
    gradA: '#1D4E3A', gradB: '#102D21', glow: 'rgba(168,190,150,0.30)',
  },
  purple: {
    accent: '#8247D8', accentDark: '#652FB5',
    softLight: '#EFE7FD', softDark: 'rgba(130,71,216,0.22)',
    gradA: '#432175', gradB: '#241142', glow: 'rgba(182,135,255,0.28)',
  },
};

function build(a) {
  let shared = { accent: a.accent, accentDark: a.accentDark, gradA: a.gradA, gradB: a.gradB, glow: a.glow };
  return {
    light: { ...LIGHT, ...shared, accentSoft: a.softLight },
    dark: { ...DARK, ...shared, accentSoft: a.softDark },
  };
}

export let PALETTES = {
  green: build(ACCENTS.green),
  blue: build(ACCENTS.blue),
  pink: build(ACCENTS.pink),
  purple: build(ACCENTS.purple),
};

export let PALETTE_KEYS = ['green', 'blue', 'pink', 'purple'];
export let BACKGROUNDS = ['default', 'gradient', 'glow', 'veil'];