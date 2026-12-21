import type { WrappedStats } from '@/lib/wrapped';

export const day = (date: string, count = 0) => ({ date, count });

export const makeStats = (
  overrides: Partial<WrappedStats> = {}
): WrappedStats => {
  const days = [
    day('2025-01-05', 2),
    day('2025-01-06', 4),
    day('2025-01-07', 0),
    day('2025-01-08', 8),
  ];
  return {
    login: 'octocat',
    name: 'Octo Cat',
    avatarUrl: 'https://avatars.example/octocat.png',
    followers: 42,
    following: 12,
    gists: 3,
    repoCount: 7,
    yearsActive: 5,
    restrictedContributions: 11,
    totalContributions: 1234,
    activeDays: 3,
    days,
    weeks: [days],
    bestDay: day('2025-01-08', 8),
    longestStreak: 2,
    currentStreak: 1,
    commits: 700,
    pullRequests: 120,
    issues: 90,
    reviews: 60,
    mergedPrs: 100,
    closedIssues: 80,
    contributedRepoCount: 6,
    reposWithCommits: 5,
    reposWithPrs: 4,
    reposWithIssues: 3,
    reposWithReviews: 2,
    reposCreated: 2,
    createdRepos: [
      { name: 'octocat/one', date: '2025-02-03T00:00:00Z' },
      { name: 'octocat/two', date: '2025-03-04T00:00:00Z' },
    ],
    topRepos: [
      {
        name: 'octocat/project',
        stars: 99,
        commits: 20,
        prs: 3,
        issues: 2,
        reviews: 1,
        total: 26,
      },
      {
        name: 'octocat/empty',
        stars: 4,
        commits: 0,
        prs: 0,
        issues: 0,
        reviews: 0,
        total: 1,
      },
    ],
    languages: [
      { name: 'TypeScript', bytes: 800_000 },
      { name: 'Rust', bytes: 150_000 },
      { name: 'UnknownLang', bytes: 50_000 },
    ],
    bestMonth: { label: 'January 2025', count: 20 },
    weekdayCounts: [2, 4, 0, 8, 1, 0, 3],
    avgPerActiveDay: 5,
    badges: ['Power Contributor', 'Reviewer'],
    ...overrides,
  };
};

export const flushPromises = () =>
  new Promise<void>((resolve) => setTimeout(resolve, 0));
