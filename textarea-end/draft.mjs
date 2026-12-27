// ASCII so the byte count and the number of UTF-16 code units agree.
export const last = 'Final reading: 51 cm.';
export const journal = Array.from({length:480}, (_, i) =>
  `Visit ${String(i + 1).padStart(4, '0')}: The inlet is clear. Gauge reads ${47 + i % 9} cm.`).join('\n') +
  '\n\nEnd of survey\n' + last;

export function draft(kib = 256, single = false) {
  const rows = [];
  for (let i = 1; i <= kib * 20; i++)
    rows.push(`Visit ${String(i).padStart(4, '0')}: Check the gauge by the footbridge. Water level: ${47 + i % 9} cm.`);
  return rows.join(single ? ' ' : '\n').slice(0, kib * 1024 - last.length - 1) +
    (single ? ' ' : '\n') + last;
}
