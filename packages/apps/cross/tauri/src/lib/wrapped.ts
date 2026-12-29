'use client';

import { ghGraphqlCached } from '@/lib/github';

// ---------------------------------------------------------------------------
// Query — one GraphQL round-trip pulls the whole year: contribution calendar,
// per-type contribution totals, top contributed repos, and language bytes.
// ---------------------------------------------------------------------------

const WRAPPED_QUERY = `query {
  viewer {
    login
    name
    avatarUrl
    followers { totalCount }
    following { totalCount }
    gists(first: 1) { totalCount }
    repositories(first: 1, ownerAffiliations: OWNER) { totalCount }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays { contributionCount date }
        }
      }
      contributionYears
      hasAnyRestrictedContributions
      restrictedContributionsCount
      totalRepositoriesWithContributedCommits
      totalRepositoriesWithContributedPullRequests
      totalRepositoriesWithContributedIssues
      totalRepositoriesWithContributedPullRequestReviews
      totalRepositoryContributions
      repositoryContributions(first: 10, orderBy: { direction: DESC }) {
        nodes { occurredAt repository { nameWithOwner } }
      }
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      commitContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner stargazerCount }
        contributions { totalCount }
      }
      pullRequestContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner stargazerCount }
        contributions { totalCount }
      }
      issueContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner stargazerCount }
        contributions { totalCount }
      }
      pullRequestReviewContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner stargazerCount }
        contributions { totalCount }
      }
    }
    pullRequests(first: 100, states: [MERGED]) { totalCount }
    issues(states: [CLOSED]) { totalCount }
    recentRepos: repositories(
      first: 60
      orderBy: { field: PUSHED_AT, direction: DESC }
      ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
    ) {
      nodes {
        languages(first: 10) { edges { size node { name } } }
      }
    }
  }
}`;

// ---------------------------------------------------------------------------
// Raw response types
// ---------------------------------------------------------------------------

interface ContributionDayRaw {
  contributionCount: number;
  date: string;
}

export interface RepoContributionNode {
  repository: { nameWithOwner: string; stargazerCount: number } | null;
  contributions: { totalCount: number } | null;
}

type RepoContributionList = (RepoContributionNode | null)[];

export interface WrappedResponse {
  data?: {
    viewer: {
      login: string;
      name?: string | null;
      avatarUrl: string;
      followers: { totalCount: number };
      following: { totalCount: number };
      gists: { totalCount: number };
      repositories: { totalCount: number };
      contributionsCollection: {
        contributionCalendar: {
          totalContributions: number;
          weeks: { contributionDays: ContributionDayRaw[] }[];
        };
        contributionYears: number[];
        hasAnyRestrictedContributions: boolean;
        restrictedContributionsCount: number;
        totalRepositoriesWithContributedCommits: number;
        totalRepositoriesWithContributedPullRequests: number;
        totalRepositoriesWithContributedIssues: number;
        totalRepositoriesWithContributedPullRequestReviews: number;
        totalRepositoryContributions: number;
        repositoryContributions: {
          nodes: ({
            occurredAt: string;
            repository: { nameWithOwner: string } | null;
          } | null)[];
        };
        totalCommitContributions: number;
        totalPullRequestContributions: number;
        totalIssueContributions: number;
        totalPullRequestReviewContributions: number;
        commitContributionsByRepository: RepoContributionList;
        pullRequestContributionsByRepository: RepoContributionList;
        issueContributionsByRepository: RepoContributionList;
        pullRequestReviewContributionsByRepository: RepoContributionList;
      };
      pullRequests: { totalCount: number };
      issues: { totalCount: number };
      recentRepos: {
        nodes: ({
          languages: {
            edges: { size: number; node: { name: string } | null }[];
          };
        } | null)[];
      };
    };
  };
  errors?: { message: string }[];
}

// ---------------------------------------------------------------------------
// Computed stats
// ---------------------------------------------------------------------------

export interface WrappedDay {
  date: string;
  count: number;
}

export interface WrappedRepo {
  name: string;
  stars: number;
  commits: number;
  prs: number;
  issues: number;
  reviews: number;
  total: number;
}

export interface CreatedRepo {
  name: string;
  date: string;
}

export interface WrappedStats {
  login: string;
  name: string | null;
  avatarUrl: string;
  followers: number;
  following: number;
  gists: number;
  repoCount: number;
  yearsActive: number;
  restrictedContributions: number;
  totalContributions: number;
  activeDays: number;
  days: WrappedDay[];
  weeks: WrappedDay[][];
  bestDay: WrappedDay | null;
  longestStreak: number;
  currentStreak: number;
  commits: number;
  pullRequests: number;
  issues: number;
  reviews: number;
  mergedPrs: number;
  closedIssues: number;
  contributedRepoCount: number;
  reposWithCommits: number;
  reposWithPrs: number;
  reposWithIssues: number;
  reposWithReviews: number;
  reposCreated: number;
  createdRepos: CreatedRepo[];
  topRepos: WrappedRepo[];
  languages: { name: string; bytes: number }[];
  bestMonth: { label: string; count: number } | null;
  weekdayCounts: number[];
  avgPerActiveDay: number;
  badges: string[];
}

const DAY_MS = 86_400_000;

const dayDiff = (a: string, b: string) =>
  Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS
  );

/** Consecutive-day streaks over a sorted day list. */
const streaks = (days: WrappedDay[]) => {
  let longest = 0;
  let run = 0;
  let prev = '';
  for (const d of days) {
    run =
      d.count > 0 && prev && dayDiff(prev, d.date) === 1
        ? run + 1
        : d.count > 0
          ? 1
          : 0;
    if (d.count > 0 && run > longest) longest = run;
    prev = d.date;
  }
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count === 0) break;
    current++;
  }
  return { longest, current };
};

const GITHUB_LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  Rust: '#dea584',
  Go: '#00ADD8',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
  'C++': '#f34b7d',
  C: '#555555',
  Java: '#b07219',
  Kotlin: '#A97BFF',
  Swift: '#F05138',
  Ruby: '#701516',
  PHP: '#4F5D95',
  Vue: '#41b883',
  Dart: '#00B4AB',
  Lua: '#000080',
  Zig: '#ec915c',
};

export const langColor = (name: string) =>
  GITHUB_LANG_COLORS[name] ?? '#8b949e';

const computeBadges = (s: {
  totalContributions: number;
  longestStreak: number;
  languages: { bytes: number }[];
  pullRequests: number;
  reviews: number;
  weekendShare: number;
}): string[] => {
  const badges: string[] = [];
  if (s.totalContributions >= 2000) badges.push('Unstoppable');
  else if (s.totalContributions >= 1000) badges.push('Power Contributor');
  else if (s.totalContributions >= 365) badges.push('Daily Driver');
  else if (s.totalContributions >= 52) badges.push('Weekly Regular');
  if (s.longestStreak >= 30) badges.push('Streak Keeper');
  const totalBytes = s.languages.reduce((a, l) => a + l.bytes, 0);
  if (totalBytes > 0 && s.languages[0].bytes / totalBytes < 0.4)
    badges.push('Polyglot');
  if (s.pullRequests >= 50) badges.push('PR Machine');
  if (s.reviews >= 25) badges.push('Reviewer');
  if (s.weekendShare > 0.35) badges.push('Weekend Warrior');
  return badges.slice(0, 4);
};

export const computeStats = (raw: WrappedResponse): WrappedStats => {
  const v = raw.data?.viewer;
  if (!v) throw new Error(raw.errors?.[0]?.message ?? 'Empty GitHub response');

  const cc = v.contributionsCollection.contributionCalendar;
  const days: WrappedDay[] = cc.weeks
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const bestDay = days.reduce<WrappedDay | null>(
    (best, d) => (!best || d.count > best.count ? d : best),
    null
  );
  const { longest, current } = streaks(days);

  const coll = v.contributionsCollection;
  const commits = coll.totalCommitContributions;
  const pullRequests = coll.totalPullRequestContributions;
  const issues = coll.totalIssueContributions;
  const reviews = coll.totalPullRequestReviewContributions;

  // Merge the four per-type repo lists into one row per repository.
  const repoMap = new Map<string, WrappedRepo>();
  const addRepos = (
    list: RepoContributionList,
    key: 'commits' | 'prs' | 'issues' | 'reviews'
  ) => {
    for (const n of list) {
      if (!n?.repository) continue;
      const name = n.repository.nameWithOwner;
      const count = n.contributions?.totalCount ?? 0;
      const r = repoMap.get(name) ?? {
        name,
        stars: n.repository.stargazerCount,
        commits: 0,
        prs: 0,
        issues: 0,
        reviews: 0,
        total: 0,
      };
      r[key] += count;
      r.total += count;
      repoMap.set(name, r);
    }
  };
  addRepos(coll.commitContributionsByRepository, 'commits');
  addRepos(coll.pullRequestContributionsByRepository, 'prs');
  addRepos(coll.issueContributionsByRepository, 'issues');
  addRepos(coll.pullRequestReviewContributionsByRepository, 'reviews');
  const topRepos = [...repoMap.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  const langBytes = new Map<string, number>();
  for (const repo of v.recentRepos.nodes ?? []) {
    for (const e of repo?.languages.edges ?? []) {
      if (!e.node) continue;
      langBytes.set(e.node.name, (langBytes.get(e.node.name) ?? 0) + e.size);
    }
  }
  const languages = [...langBytes.entries()]
    .map(([name, bytes]) => ({ name, bytes }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 8);

  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0]; // Sun..Sat
  const monthCounts = new Map<string, number>();
  let weekend = 0;
  let activeTotal = 0;
  for (const d of days) {
    if (d.count === 0) continue;
    activeTotal += d.count;
    const dt = new Date(`${d.date}T00:00:00Z`);
    weekdayCounts[dt.getUTCDay()] += d.count;
    const monthKey = `${dt.getUTCFullYear()}-${dt.getUTCMonth()}`;
    monthCounts.set(monthKey, (monthCounts.get(monthKey) ?? 0) + d.count);
    if (dt.getUTCDay() === 0 || dt.getUTCDay() === 6) weekend += d.count;
  }
  const weekendShare = activeTotal > 0 ? weekend / activeTotal : 0;

  let bestMonth: WrappedStats['bestMonth'] = null;
  for (const [key, count] of monthCounts) {
    if (!bestMonth || count > bestMonth.count) {
      const [y, m] = key.split('-').map(Number);
      bestMonth = {
        label: new Date(Date.UTC(y, m, 1)).toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }),
        count,
      };
    }
  }

  const createdRepos: CreatedRepo[] = (coll.repositoryContributions.nodes ?? [])
    .map((n) =>
      n?.repository
        ? { name: n.repository.nameWithOwner, date: n.occurredAt }
        : null
    )
    .filter((r): r is CreatedRepo => r !== null);

  const activeDayCount = days.filter((d) => d.count > 0).length;

  // Chunk sorted days into ~7-day columns for the heatmap.
  const weeks: WrappedDay[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  const base = {
    login: v.login,
    name: v.name ?? null,
    avatarUrl: v.avatarUrl,
    followers: v.followers.totalCount,
    following: v.following.totalCount,
    gists: v.gists.totalCount,
    repoCount: v.repositories.totalCount,
    yearsActive: coll.contributionYears.length,
    restrictedContributions: coll.hasAnyRestrictedContributions
      ? coll.restrictedContributionsCount
      : 0,
    totalContributions: cc.totalContributions,
    activeDays: days.filter((d) => d.count > 0).length,
    days,
    weeks,
    bestDay,
    longestStreak: longest,
    currentStreak: current,
    commits,
    pullRequests,
    issues,
    reviews,
    mergedPrs: v.pullRequests.totalCount,
    closedIssues: v.issues.totalCount,
    contributedRepoCount: repoMap.size,
    reposWithCommits: coll.totalRepositoriesWithContributedCommits,
    reposWithPrs: coll.totalRepositoriesWithContributedPullRequests,
    reposWithIssues: coll.totalRepositoriesWithContributedIssues,
    reposWithReviews: coll.totalRepositoriesWithContributedPullRequestReviews,
    reposCreated: coll.totalRepositoryContributions,
    createdRepos,
    topRepos,
    languages,
    bestMonth,
    weekdayCounts,
    avgPerActiveDay:
      activeDayCount > 0 ? Math.round(activeTotal / activeDayCount) : 0,
  };
  return {
    ...base,
    badges: computeBadges({
      ...base,
      weekendShare,
      languages,
    }),
  };
};

export const fetchWrappedStats = async (): Promise<WrappedStats> => {
  const raw = await ghGraphqlCached<WrappedResponse>('wrapped', WRAPPED_QUERY);
  return computeStats(raw);
};
