import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ghGraphqlCached } from '@/lib/github';
import {
  computeStats,
  fetchWrappedStats,
  langColor,
  type RepoContributionNode,
  type WrappedResponse,
} from '../wrapped';

vi.mock('@/lib/github', () => ({
  ghGraphqlCached: vi.fn(),
}));

const ghGraphqlCachedMock = vi.mocked(ghGraphqlCached);

const day = (date: string, contributionCount: number) => ({
  contributionCount,
  date,
});

const repoEntry = (
  name: string,
  stars: number,
  contributions: number | null
): RepoContributionNode => ({
  repository: { nameWithOwner: name, stargazerCount: stars },
  contributions: contributions == null ? null : { totalCount: contributions },
});

const raw = (overrides?: {
  days?: { contributionCount: number; date: string }[];
  viewer?: Record<string, unknown>;
}): WrappedResponse => ({
  data: {
    viewer: {
      login: 'octocat',
      name: 'Octo Cat',
      avatarUrl: 'https://avatars.example/ocat.png',
      followers: { totalCount: 42 },
      following: { totalCount: 10 },
      gists: { totalCount: 3 },
      repositories: { totalCount: 7 },
      contributionsCollection: {
        contributionCalendar: {
          totalContributions: 300,
          weeks: [{ contributionDays: overrides?.days ?? [] }],
        },
        contributionYears: [2023, 2024, 2025],
        hasAnyRestrictedContributions: false,
        restrictedContributionsCount: 99,
        totalRepositoriesWithContributedCommits: 6,
        totalRepositoriesWithContributedPullRequests: 4,
        totalRepositoriesWithContributedIssues: 2,
        totalRepositoriesWithContributedPullRequestReviews: 3,
        totalRepositoryContributions: 2,
        repositoryContributions: {
          nodes: [
            {
              occurredAt: '2025-06-01T00:00:00Z',
              repository: { nameWithOwner: 'o/newrepo' },
            },
            null,
            { occurredAt: '2025-06-02T00:00:00Z', repository: null },
          ],
        },
        totalCommitContributions: 10,
        totalPullRequestContributions: 5,
        totalIssueContributions: 3,
        totalPullRequestReviewContributions: 2,
        commitContributionsByRepository: [
          repoEntry('o/r', 99, 8),
          null,
          { repository: null, contributions: { totalCount: 100 } },
        ],
        pullRequestContributionsByRepository: [
          repoEntry('o/r', 99, 5),
          repoEntry('o/r2', 5, 4),
          repoEntry('o/null-count', 0, null),
        ],
        issueContributionsByRepository: [repoEntry('o/r', 99, 3)],
        pullRequestReviewContributionsByRepository: [repoEntry('o/r2', 5, 2)],
      },
      pullRequests: { totalCount: 30 },
      issues: { totalCount: 8 },
      recentRepos: {
        nodes: [
          {
            languages: {
              edges: [
                { size: 800, node: { name: 'TypeScript' } },
                { size: 200, node: { name: 'CSS' } },
                { size: 200, node: { name: 'TypeScript' } },
                { size: 999, node: null },
              ],
            },
          },
          null,
        ],
      },
      ...overrides?.viewer,
    },
  },
});

const mutate = <T>(value: T, fn: (value: T) => void): T => {
  fn(value);
  return value;
};

const collection = (value: WrappedResponse) => {
  const viewer = value.data?.viewer;
  if (!viewer) throw new Error('missing fixture viewer');
  return viewer.contributionsCollection;
};

describe('computeStats', () => {
  it('aggregates calendar, streaks, and per-type totals', () => {
    const stats = computeStats(
      raw({
        days: [
          day('2025-01-01', 3),
          day('2025-01-02', 0),
          day('2025-01-03', 5),
          day('2025-01-04', 2),
        ],
      })
    );
    expect(stats.login).toBe('octocat');
    expect(stats.totalContributions).toBe(300);
    expect(stats.activeDays).toBe(3);
    expect(stats.bestDay).toEqual({ date: '2025-01-03', count: 5 });
    expect(stats.longestStreak).toBe(2);
    expect(stats.currentStreak).toBe(2);
    expect(stats.commits).toBe(10);
    expect(stats.pullRequests).toBe(5);
    expect(stats.issues).toBe(3);
    expect(stats.reviews).toBe(2);
    expect(stats.mergedPrs).toBe(30);
    expect(stats.closedIssues).toBe(8);
  });

  it('sorts days and chunks them into week columns', () => {
    const stats = computeStats(
      raw({
        days: [
          day('2025-01-09', 1),
          day('2025-01-01', 1),
          day('2025-01-02', 1),
          day('2025-01-03', 1),
          day('2025-01-04', 1),
          day('2025-01-05', 1),
          day('2025-01-06', 1),
          day('2025-01-07', 1),
        ],
      })
    );
    expect(stats.days[0].date).toBe('2025-01-01');
    expect(stats.weeks).toHaveLength(2);
    expect(stats.weeks[0]).toHaveLength(7);
    expect(stats.longestStreak).toBe(7);
    expect(stats.currentStreak).toBe(8);
  });

  it('builds merged top repositories while ignoring malformed rows', () => {
    const stats = computeStats(raw());
    expect(stats.topRepos[0]).toMatchObject({
      name: 'o/r',
      stars: 99,
      commits: 8,
      prs: 5,
      issues: 3,
      total: 16,
    });
    expect(stats.topRepos[1]).toMatchObject({
      name: 'o/r2',
      prs: 4,
      reviews: 2,
    });
    expect(stats.topRepos.map((r) => r.name)).toContain('o/null-count');
    expect(stats.contributedRepoCount).toBe(3);
  });

  it('aggregates duplicate languages and skips null nodes', () => {
    const stats = computeStats(raw());
    expect(stats.languages[0]).toEqual({ name: 'TypeScript', bytes: 1000 });
    expect(stats.languages[1]).toEqual({ name: 'CSS', bytes: 200 });
  });

  it('computes month, weekday, active-day average, and weekend badge data', () => {
    const stats = computeStats(
      raw({
        days: [
          day('2025-01-04', 20), // Saturday
          day('2025-01-05', 20), // Sunday
          day('2025-01-06', 5),
          day('2025-02-06', 10),
        ],
      })
    );
    expect(stats.bestMonth).toMatchObject({ label: 'January 2025', count: 45 });
    expect(stats.weekdayCounts[6]).toBe(20);
    expect(stats.weekdayCounts[0]).toBe(20);
    expect(stats.weekdayCounts[1]).toBe(5);
    expect(stats.weekdayCounts[4]).toBe(10);
    expect(stats.avgPerActiveDay).toBe(14);
    expect(stats.badges).toContain('Weekend Warrior');
  });

  it('handles empty activity without NaN averages or a best month', () => {
    const stats = computeStats(
      mutate(
        raw({ days: [day('2025-01-01', 0), day('2025-01-02', 0)] }),
        (r) => {
          collection(r).contributionCalendar.totalContributions = 0;
        }
      )
    );
    expect(stats.activeDays).toBe(0);
    expect(stats.bestDay).toEqual({ date: '2025-01-01', count: 0 });
    expect(stats.longestStreak).toBe(0);
    expect(stats.currentStreak).toBe(0);
    expect(stats.bestMonth).toBeNull();
    expect(stats.avgPerActiveDay).toBe(0);
    expect(stats.badges).toEqual([]);
  });

  it.each([
    [2000, 'Unstoppable'],
    [1000, 'Power Contributor'],
    [365, 'Daily Driver'],
    [52, 'Weekly Regular'],
    [51, undefined],
  ])(
    'maps %i total contributions to contribution badge %s',
    (total, expected) => {
      const response = mutate(raw(), (r) => {
        collection(r).contributionCalendar.totalContributions = total;
      });
      const badges = computeStats(response).badges;
      if (expected) expect(badges).toContain(expected);
      else {
        expect(badges).not.toContain('Unstoppable');
        expect(badges).not.toContain('Power Contributor');
        expect(badges).not.toContain('Daily Driver');
        expect(badges).not.toContain('Weekly Regular');
      }
    }
  );

  it('caps badges at four when every threshold is satisfied', () => {
    const response = mutate(
      raw({
        days: Array.from({ length: 31 }, (_, i) =>
          day(`2025-01-${String(i + 1).padStart(2, '0')}`, 2)
        ),
      }),
      (r) => {
        const viewer = r.data!.viewer;
        const c = collection(r);
        c.contributionCalendar.totalContributions = 2500;
        c.totalPullRequestContributions = 50;
        c.totalPullRequestReviewContributions = 25;
        viewer.recentRepos.nodes = [
          {
            languages: {
              edges: [
                { size: 25, node: { name: 'TypeScript' } },
                { size: 35, node: { name: 'Rust' } },
                { size: 39, node: { name: 'Go' } },
              ],
            },
          },
        ];
      }
    );
    const badges = computeStats(response).badges;
    expect(badges).toHaveLength(4);
    expect(badges).toEqual([
      'Unstoppable',
      'Streak Keeper',
      'Polyglot',
      'PR Machine',
    ]);
  });

  it('does not award Polyglot when language bytes are empty or dominated by one language', () => {
    const emptyLanguages = mutate(raw(), (r) => {
      r.data!.viewer.recentRepos.nodes = [];
    });
    expect(computeStats(emptyLanguages).badges).not.toContain('Polyglot');

    const dominant = mutate(raw(), (r) => {
      r.data!.viewer.recentRepos.nodes = [
        {
          languages: {
            edges: [
              { size: 900, node: { name: 'TypeScript' } },
              { size: 100, node: { name: 'CSS' } },
            ],
          },
        },
      ];
    });
    expect(computeStats(dominant).badges).not.toContain('Polyglot');
  });

  it('filters malformed created repositories and exposes restricted counts only when present', () => {
    const unrestricted = computeStats(raw());
    expect(unrestricted.createdRepos).toEqual([
      { name: 'o/newrepo', date: '2025-06-01T00:00:00Z' },
    ]);
    expect(unrestricted.restrictedContributions).toBe(0);

    const restricted = computeStats(
      mutate(raw(), (r) => {
        collection(r).hasAnyRestrictedContributions = true;
      })
    );
    expect(restricted.restrictedContributions).toBe(99);
  });

  it('preserves a missing display name as null', () => {
    const stats = computeStats(raw({ viewer: { name: null } }));
    expect(stats.name).toBeNull();
  });

  it('throws API error messages and a fallback for empty responses', () => {
    expect(() => computeStats({ errors: [{ message: 'bad token' }] })).toThrow(
      'bad token'
    );
    expect(() => computeStats({})).toThrow('Empty GitHub response');
  });
});

describe('fetchWrappedStats', () => {
  beforeEach(() => ghGraphqlCachedMock.mockReset());

  it('fetches the GraphQL payload and computes stats', async () => {
    ghGraphqlCachedMock.mockResolvedValue(raw());
    const stats = await fetchWrappedStats();
    expect(stats.login).toBe('octocat');
    expect(ghGraphqlCachedMock).toHaveBeenCalledWith(
      'wrapped',
      expect.stringContaining('contributionsCollection')
    );
  });
});

describe('langColor', () => {
  it('uses GitHub colors and a neutral fallback', () => {
    expect(langColor('TypeScript')).toBe('#3178c6');
    expect(langColor('Zig')).toBe('#ec915c');
    expect(langColor('MadeUpLang')).toBe('#8b949e');
  });
});
