export const design = {
  color: {
    background: '#f4f6f2', surface: '#ffffff', ink: '#182b22', muted: '#50645a',
    line: '#dce5de', primary: '#225b43', primaryHover: '#164532', tint: '#e6f0e8',
    rail: '#17382d', railText: '#edf6ee', railMuted: '#abc7b7', railSelected: '#2a5141',
    citrus: '#d8e797', amber: '#795116', amberSurface: '#fff2d6',
    danger: '#9f302e', dangerSurface: '#fcebe8', white: '#fff',
  },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, page: 40 },
  radius: { field: 7, panel: 12, badge: 20 },
  font: { small: 12, body: 14, label: 15, heading: 22, title: 32 },
  shadow: { browser: '0 12px 32px #18392b14', opacity: 0.12, radius: 12, elevation: 3 },
  size: { control: 44, rail: 248, compactRail: 76, desktop: 880, content: 1240 },
} as const;
