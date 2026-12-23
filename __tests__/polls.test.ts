import { normalizePoll, pollOptionPercent } from '../src/lib/polls';

describe('porcentagem das barras de enquete', () => {
  it('usa percent quando o backend envia o valor', () => {
    expect(pollOptionPercent({ percent: 40, votes: 1 }, [{ votes: 1 }, { votes: 9 }])).toBe(40);
  });

  it('calcula a porcentagem pelas contagens quando percent está ausente', () => {
    const options = [{ votes: 1 }, { votes: 3 }];
    expect(pollOptionPercent(options[0]!, options)).toBe(25);
    expect(pollOptionPercent(options[1]!, options)).toBe(75);
  });

  it('trata total 0 sem dividir por zero', () => {
    const options = [{ votes: 0 }, { votes: 0 }];
    expect(pollOptionPercent(options[0]!, options)).toBe(0);
    expect(pollOptionPercent({ votes: null }, [{ votes: null }, {}])).toBe(0);
  });

  it('normaliza vote_count, total_votes e percent', () => {
    const poll = normalizePoll({
      total_votes: 4,
      options: [
        { vote_count: 1 },
        { vote_count: 3 },
      ],
    });
    expect(poll.total_votes).toBe(4);
    expect(poll.options[0]?.percent).toBe(25);
    expect(poll.options[1]?.percent).toBe(75);
    expect(pollOptionPercent({ vote_count: 1 }, [{ vote_count: 1 }, { vote_count: 3 }], 4)).toBe(25);
  });
});
