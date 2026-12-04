import { describe, expect, it } from 'vitest';

import {
  computeStats,
  type RepoContributionNode,
  type WrappedResponse,
} from '../wrapped';

const day = (date: string, contributionCount: number) => ({
  contributionCount,
  date,
});

const repoEntry = (
  name: string,
  stars: number,
  contributions: number
): RepoContributionNode => ({
  repository: { nameWithOwner: name, stargazerCount: stars },
  contributions: { totalCount: contributions },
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
        restrictedContributionsCount: 0,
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
          ],
        },
        totalCommitContributions: 10,
        totalPullRequestContributions: 5,
        totalIssueContributions: 3,
        totalPullRequestReviewContributions: 2,
        commitContributionsByRepository: [repoEntry('o/r', 99, 8)],
        pullRequestContributionsByRepository: [repoEntry('o/r', 99, 5), repoEntry('o/r2', 5, 4)],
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
              ],
            },
          },
        ],
      },
      ...overrides?.viewer,
    },
  },
});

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
  });

  it('builds top repos and language shares', () => {
    const stats = computeStats(raw());
    expect(stats.topRepos[0].name).toBe('o/r');
    expect(stats.topRepos[0].total).toBe(16);
    expect(stats.languages[0]).toEqual({ name: 'TypeScript', bytes: 800 });
  });

  it('assigns badges from thresholds', () => {
    const stats = computeStats(raw());
    // 300 contributions → Weekly Regular; reviews 2, no streak → no others
    expect(stats.badges).toContain('Weekly Regular');
    expect(stats.badges).not.toContain('Streak Keeper');
  });

  it('throws on an empty response', () => {
    expect(() => computeStats({})).toThrow();
  });
});
