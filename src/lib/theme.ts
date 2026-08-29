export const theme = {
  colors: {
    primary: '#d17a9c',
    primaryDark: '#b85d80',
    background: '#fff',
    surface: '#faf7f8',
    border: '#e5dde1',
    text: '#2b2b2b',
    textMuted: '#767676',
    danger: '#c0392b',
    success: '#2e8b57',
    warning: '#c9860a',
  },
  spacing: (n: number) => n * 4,
};

export function formatYen(amount: number): string {
  return `¥${amount.toLocaleString('ja-JP')}`;
}
