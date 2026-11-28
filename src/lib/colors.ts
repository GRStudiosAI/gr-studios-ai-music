
export const tailwindColors: Record<string, string> = {
  'purple-600': '#9333ea',
  'purple-500': '#a855f7',
  'purple-400': '#c084fc',
  'cyan-400': '#22d3ee',
  'cyan-500': '#06b6d4',
  'cyan-600': '#0891b2',
  'blue-500': '#3b82f6',
  'blue-600': '#2563eb',
  'red-500': '#ef4444',
  'slate-900': '#0f172a',
  'slate-950': '#020617',
  'amber-400': '#fbbf24',
  'amber-500': '#f59e0b',
  'amber-600': '#d97706',
};

export function getHexColor(twName: string, fallback: string): string {
  return tailwindColors[twName] || fallback;
}

export function hexToRgb(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return '147, 51, 234'; // Default to purple-600 RGB
  return `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`;
}
