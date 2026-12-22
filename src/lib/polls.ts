export type PollOptionVotes = {
  percent?: number | null;
  votes?: number | null;
};

function toCount(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

/** Usa `percent` do backend; se ausente, calcula a partir das contagens. Total 0 → 0%. */
export function pollOptionPercent(option: PollOptionVotes, options: PollOptionVotes[]): number {
  if (option.percent != null && Number.isFinite(option.percent)) {
    return Math.max(0, Math.min(100, option.percent));
  }
  const total = options.reduce((sum, item) => sum + toCount(item.votes), 0);
  if (total <= 0) return 0;
  return Math.round((toCount(option.votes) / total) * 100);
}
