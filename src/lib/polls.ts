export type PollOptionVotes = {
  percent?: number | null;
  votes?: number | null;
  vote_count?: number | null;
};

export type PollLike = {
  options?: PollOptionVotes[] | null;
  total_votes?: number | null;
};

function toCount(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

export function pollOptionVoteCount(option: PollOptionVotes): number {
  if (option.vote_count != null && Number.isFinite(option.vote_count)) {
    return toCount(option.vote_count);
  }
  return toCount(option.votes);
}

export function pollTotalVotes(options: PollOptionVotes[], totalVotes?: number | null): number {
  if (typeof totalVotes === 'number' && Number.isFinite(totalVotes) && totalVotes >= 0) {
    return totalVotes;
  }
  return options.reduce((sum, item) => sum + pollOptionVoteCount(item), 0);
}

/** Usa `percent` do backend; se ausente, calcula por `vote_count`/`votes` e `total_votes`. Total 0 → 0%. */
export function pollOptionPercent(
  option: PollOptionVotes,
  options: PollOptionVotes[],
  totalVotes?: number | null,
): number {
  if (option.percent != null && Number.isFinite(option.percent)) {
    return Math.max(0, Math.min(100, option.percent));
  }
  const total = pollTotalVotes(options, totalVotes);
  if (total <= 0) return 0;
  return Math.round((pollOptionVoteCount(option) / total) * 100);
}

export function normalizePollOption<T extends PollOptionVotes>(option: T): T & { votes: number; vote_count: number } {
  const count = pollOptionVoteCount(option);
  return {
    ...option,
    votes: count,
    vote_count: count,
  };
}

export function normalizePoll<T extends PollLike>(poll: T): T & { options: (PollOptionVotes & { votes: number; vote_count: number; percent: number })[]; total_votes: number } {
  const options = (poll.options ?? []).map((option) => normalizePollOption(option));
  const total = pollTotalVotes(options, poll.total_votes);
  return {
    ...poll,
    total_votes: total,
    options: options.map((option) => ({
      ...option,
      percent: pollOptionPercent(option, options, total),
    })),
  };
}
