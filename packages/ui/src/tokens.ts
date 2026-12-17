export const design = {
  school: {
    ink: '#142959', blue: '#1499e2', navy: '#1962a2', pink: '#ed4593', action: '#b32365',
    violet: '#8455e7', green: '#05ad85', orange: '#f78425', surface: '#fcfbff',
    peach: '#fff0fa', lilac: '#e8defb', sky: '#dce9fc', background: '#f4f2fc',
    gradient: ['#fcf4fc', '#f5f7ff', '#eaf4ff'],
    banner: ['#ffedf9', '#ebeefc', '#ffdef1'],
  },
  color: {
    background: '#f7f8ff', surface: '#ffffff', ink: '#17234b', muted: '#4d5a78',
    line: '#dfe4f4', primary: '#245da3', primaryHover: '#194a84', tint: '#e6f3ff',
    rail: '#eef1ff', railText: '#202e60', railMuted: '#46598a', railSelected: '#dce6ff',
    sky: '#e4f4ff', skyInk: '#145f99', rose: '#fce7f2', roseInk: '#963257',
    lilac: '#eee8ff', lilacInk: '#574198', peach: '#fff0e2', peachInk: '#824624',
    amber: '#795116', amberSurface: '#fff2d6',
    danger: '#9f304b', dangerSurface: '#fcebf0', white: '#fff',
  },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, page: 40 },
  radius: { field: 10, panel: 18, badge: 20 },
  font: { small: 12, body: 14, label: 15, heading: 22, title: 32 },
  shadow: { browser: '0 8px 24px #27376b12', opacity: 0.08, radius: 12, elevation: 2 },
  size: { control: 44, rail: 248, compactRail: 76, desktop: 880, content: 1240 },
} as const;

export const featureAccents = [
  { background: design.color.sky, foreground: design.color.skyInk },
  { background: design.color.lilac, foreground: design.color.lilacInk },
  { background: design.color.rose, foreground: design.color.roseInk },
  { background: design.color.peach, foreground: design.color.peachInk },
] as const;
