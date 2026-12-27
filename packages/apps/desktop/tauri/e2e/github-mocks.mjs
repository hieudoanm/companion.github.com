/**
 * GitHub API mocks for deterministic desktop-app e2e runs and screenshots.
 *
 * Install with `await installGitHubMocks(page)` before navigating. The data
 * covers repository CI states, grouped pull requests, grouped issues, active
 * Actions runs, workflow artifacts, releases, Wrapped contribution/statistics
 * shape, and token validation without network access or a real GitHub token.
 */

const now = Date.now();
const isoDaysAgo = (days, hour = 12) => {
  const d = new Date(now - days * 86_400_000);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
};

const ci = (state) => ({
  target: { statusCheckRollup: { state } },
});
const repo = (
  nameWithOwner,
  stars,
  forks,
  issues,
  pullRequests,
  state,
  isPrivate = false,
  homepageUrl = null
) => ({
  nameWithOwner,
  url: `https://github.com/${nameWithOwner}`,
  homepageUrl,
  isPrivate,
  stargazerCount: stars,
  forkCount: forks,
  issues: { totalCount: issues },
  pullRequests: { totalCount: pullRequests },
  defaultBranchRef: ci(state),
});

const REPOS = [
  repo(
    'hieudoanm/companion.github.com',
    128,
    14,
    4,
    2,
    'SUCCESS',
    false,
    'https://hieudoanm.github.io/companion.github.com/'
  ),
  repo(
    'hieudoanm/obrian',
    96,
    9,
    7,
    1,
    'PENDING',
    false,
    'https://hieudoanm.github.io/obrian/'
  ),
  repo('hieudoanm/open.deck', 73, 8, 3, 0, 'SUCCESS'),
  repo('hieudoanm/companion.duolingo.com', 51, 5, 2, 1, 'FAILURE'),
  repo('hieudoanm/companion.chess.com', 34, 4, 1, 0, 'SUCCESS'),
  repo('hieudoanm/devtools', 22, 3, 5, 3, 'EXPECTED', true),
  repo('hieudoanm/dotfiles', 18, 2, 0, 0, null),
  repo('hieudoanm/experiments', 6, 1, 1, 1, 'ERROR', true),
];

const pull = (number, title, repoName, branch, state, options = {}) => ({
  number,
  title,
  url: `https://github.com/${repoName}/pull/${number}`,
  isDraft: options.draft ?? false,
  mergeable: options.mergeable ?? 'MERGEABLE',
  reviewDecision: options.reviewDecision ?? 'APPROVED',
  updatedAt: isoDaysAgo(options.days ?? 1),
  author: { login: options.author ?? 'hieudoanm' },
  repository: { nameWithOwner: repoName },
  headRefName: branch,
  baseRefName: 'master',
  commits: {
    nodes: [{ commit: { statusCheckRollup: state ? { state } : null } }],
  },
});

const PULLS = [
  pull(
    58,
    'feat: migrate apps into the desktop shell',
    'hieudoanm/companion.github.com',
    'feature/desktop-apps',
    'SUCCESS'
  ),
  pull(
    61,
    'test: enforce coverage thresholds in CI',
    'hieudoanm/companion.github.com',
    'feature/desktop-apps',
    'PENDING'
  ),
  pull(
    144,
    'fix: preserve context when opening repository links',
    'hieudoanm/open.deck',
    'fix/link-context',
    'SUCCESS',
    { days: 2 }
  ),
  pull(
    87,
    'chore: refresh preprocessing pipeline controls',
    'hieudoanm/obrian',
    'chore/pipeline-controls',
    'FAILURE',
    { days: 3, author: 'contributor' }
  ),
  pull(
    23,
    'feat: prototype offline dictionary sync',
    'hieudoanm/companion.duolingo.com',
    'feature/offline-sync',
    null,
    { draft: true, mergeable: 'UNKNOWN', days: 4 }
  ),
];

const issue = (number, title, repoName, labels, comments, options = {}) => ({
  number,
  title,
  url: `https://github.com/${repoName}/issues/${number}`,
  state: 'OPEN',
  updatedAt: isoDaysAgo(options.days ?? 1),
  author: { login: options.author ?? 'hieudoanm' },
  repository: { nameWithOwner: repoName },
  comments: { totalCount: comments },
  labels: {
    nodes: labels.map(([name, color]) => ({ name, color })),
  },
});

const ISSUES = [
  issue(
    72,
    'Desktop shell should support issue triage',
    'hieudoanm/companion.github.com',
    [
      ['enhancement', 'a2eeef'],
      ['desktop', '0969da'],
    ],
    6
  ),
  issue(
    73,
    'Remember issue filters between sessions',
    'hieudoanm/companion.github.com',
    [['enhancement', 'a2eeef']],
    2,
    { days: 2 }
  ),
  issue(
    118,
    'Open repository links preserve referrer context',
    'hieudoanm/open.deck',
    [['bug', 'd73a4a']],
    4,
    { days: 3 }
  ),
  issue(
    91,
    'Batch export occasionally skips accented filenames',
    'hieudoanm/obrian',
    [
      ['bug', 'd73a4a'],
      ['help wanted', '008672'],
    ],
    9,
    { days: 4, author: 'contributor' }
  ),
];

const workflowRun = (
  id,
  repoName,
  name,
  title,
  status,
  branch,
  event,
  days,
  attempt = 1
) => ({
  id,
  name,
  display_title: title,
  status,
  html_url: `https://github.com/${repoName}/actions/runs/${id}`,
  created_at: isoDaysAgo(days, 8),
  head_branch: branch,
  event,
  run_attempt: attempt,
});

const RUNS_BY_REPO = {
  'hieudoanm/companion.github.com': [
    workflowRun(
      91001,
      'hieudoanm/companion.github.com',
      'CI / Desktop',
      'feat: migrate GitHub apps',
      'in_progress',
      'master',
      'push',
      0
    ),
    workflowRun(
      91002,
      'hieudoanm/companion.github.com',
      'CI / Browser Extensions',
      'chore: dependency updates',
      'queued',
      'renovate/next',
      'pull_request',
      0
    ),
  ],
  'hieudoanm/obrian': [
    workflowRun(
      82001,
      'hieudoanm/obrian',
      'Qt tests',
      'test: harden batch outputs',
      'in_progress',
      'feature/batch-contract',
      'pull_request',
      0,
      2
    ),
  ],
  'hieudoanm/open.deck': [
    workflowRun(
      73001,
      'hieudoanm/open.deck',
      'Release dry run',
      'chore: validate packaging',
      'queued',
      'master',
      'workflow_dispatch',
      1
    ),
  ],
};

const JOBS_BY_RUN = {
  91001: ['macos-latest', 'ubuntu-latest', 'ubuntu-latest'],
  91002: ['ubuntu-latest'],
  82001: ['macos-latest', 'macos-latest', 'ubuntu-latest'],
  73001: ['ubuntu-latest'],
};

const artifact = (
  id,
  repoName,
  name,
  sizeInBytes,
  runId,
  branch,
  options = {}
) => ({
  id,
  name,
  size_in_bytes: sizeInBytes,
  url: `https://api.github.com/repos/${repoName}/actions/artifacts/${id}`,
  archive_download_url: `https://api.github.com/repos/${repoName}/actions/artifacts/${id}/zip`,
  expired: options.expired ?? false,
  created_at: isoDaysAgo(options.createdDays ?? 1, 9),
  expires_at: options.expired
    ? isoDaysAgo(1, 9)
    : new Date(now + (options.expiresInDays ?? 28) * 86_400_000).toISOString(),
  updated_at: isoDaysAgo(options.createdDays ?? 1, 9),
  digest: `sha256:${id}`,
  workflow_run: { id: runId, head_branch: branch, head_sha: `sha-${runId}` },
});

const ARTIFACTS_BY_REPO = {
  'hieudoanm/companion.github.com': [
    artifact(
      91001001,
      'hieudoanm/companion.github.com',
      'coverage-report',
      1_572_864,
      91001,
      'master'
    ),
    artifact(
      91001002,
      'hieudoanm/companion.github.com',
      'desktop-smoke-video',
      10_485_760,
      91002,
      'renovate/next',
      { expired: true, createdDays: 21 }
    ),
  ],
  'hieudoanm/obrian': [
    artifact(
      82001001,
      'hieudoanm/obrian',
      'qt-test-results',
      262_144,
      82001,
      'feature/batch-contract',
      { expiresInDays: 17 }
    ),
  ],
};

const release = (id, repoName, tagName, name, options = {}) => ({
  id,
  tag_name: tagName,
  name,
  draft: options.draft ?? false,
  prerelease: options.prerelease ?? false,
  html_url: `https://github.com/${repoName}/releases/tag/${tagName}`,
  target_commitish: options.target ?? 'master',
  created_at: isoDaysAgo(options.createdDays ?? 8, 10),
  published_at:
    options.publishedAt === null
      ? null
      : isoDaysAgo(options.publishedDays ?? 7, 10),
  author: { login: options.author ?? 'hieudoanm' },
  assets: options.assets ?? [
    {
      name: `${tagName}-desktop.zip`,
      size: 4_718_592,
      download_count: 128,
      browser_download_url: `https://github.com/${repoName}/releases/download/${tagName}/desktop.zip`,
    },
    {
      name: 'checksums.txt',
      size: 2_048,
      download_count: 96,
      browser_download_url: `https://github.com/${repoName}/releases/download/${tagName}/checksums.txt`,
    },
  ],
});

const RELEASES_BY_REPO = {
  'hieudoanm/companion.github.com': [
    release(
      9100001,
      'hieudoanm/companion.github.com',
      'v1.2.0',
      'GitHub Companion v1.2',
      { createdDays: 8, publishedDays: 7 }
    ),
    release(
      9100002,
      'hieudoanm/companion.github.com',
      'v1.3.0-beta',
      'GitHub Companion v1.3 beta',
      {
        prerelease: true,
        target: 'release/1.3',
        createdDays: 2,
        publishedDays: 1,
        assets: [
          {
            name: 'github-companion-beta.dmg',
            size: 5_242_880,
            download_count: 18,
            browser_download_url:
              'https://github.com/hieudoanm/companion.github.com/releases/download/v1.3.0-beta/github-companion-beta.dmg',
          },
        ],
      }
    ),
  ],
  'hieudoanm/obrian': [
    release(
      8200001,
      'hieudoanm/obrian',
      'v0.9.0-rc.1',
      'Obrian release candidate',
      {
        draft: true,
        prerelease: true,
        publishedAt: null,
        author: 'contributor',
        assets: [],
      }
    ),
  ],
  'hieudoanm/open.deck': [
    release(7300001, 'hieudoanm/open.deck', 'v2.1.0', 'Open Deck v2.1', {
      createdDays: 21,
      publishedDays: 20,
      assets: [
        {
          name: 'open-deck-macos.zip',
          size: 10_485_760,
          download_count: 240,
          browser_download_url:
            'https://github.com/hieudoanm/open.deck/releases/download/v2.1.0/open-deck-macos.zip',
        },
      ],
    }),
  ],
};

const pseudo = (n) => {
  const x = Math.sin(n * 999.37) * 10_000;
  return x - Math.floor(x);
};

const contributionDays = () => {
  const days = [];
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  for (let offset = 370; offset >= 0; offset--) {
    const date = new Date(end.getTime() - offset * 86_400_000);
    const i = 370 - offset;
    let count = Math.floor(pseudo(i) * 7);
    if (i % 11 === 0 || i % 17 === 0) count = 0;
    if (i >= 150 && i <= 185) count = Math.max(count, 2 + (i % 5));
    if (offset < 9) count = 2 + ((i * 3) % 8);
    if (i === 214) count = 24;
    if ([0, 6].includes(date.getUTCDay()) && count > 0) count += 2;
    days.push({
      date: date.toISOString().slice(0, 10),
      contributionCount: count,
    });
  }
  return days;
};

const chunks = (arr, size) => {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

const repoContribution = (name, stars, commits, prs, issues, reviews) => ({
  name,
  stars,
  commits,
  prs,
  issues,
  reviews,
});

const TOP_REPO_TOTALS = [
  repoContribution('hieudoanm/companion.github.com', 128, 186, 42, 18, 31),
  repoContribution('hieudoanm/obrian', 96, 148, 26, 14, 19),
  repoContribution('hieudoanm/open.deck', 73, 117, 22, 11, 15),
  repoContribution('hieudoanm/companion.duolingo.com', 51, 91, 18, 8, 9),
  repoContribution('hieudoanm/devtools', 22, 66, 13, 7, 11),
];

const contributionRepoList = (key) =>
  TOP_REPO_TOTALS.map((r) => ({
    repository: { nameWithOwner: r.name, stargazerCount: r.stars },
    contributions: { totalCount: r[key] },
  }));

const wrappedMock = () => {
  const days = contributionDays();
  const total = days.reduce((sum, d) => sum + d.contributionCount, 0);
  return {
    data: {
      viewer: {
        login: 'hieudoanm',
        name: 'Hieu Doan',
        avatarUrl: '/logo.svg',
        followers: { totalCount: 342 },
        following: { totalCount: 351 },
        gists: { totalCount: 28 },
        repositories: { totalCount: 47 },
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: total,
            weeks: chunks(days, 7).map((contributionDays) => ({
              contributionDays,
            })),
          },
          contributionYears: [2026, 2025, 2024, 2023, 2022, 2021],
          hasAnyRestrictedContributions: true,
          restrictedContributionsCount: 214,
          totalRepositoriesWithContributedCommits: 18,
          totalRepositoriesWithContributedPullRequests: 14,
          totalRepositoriesWithContributedIssues: 12,
          totalRepositoriesWithContributedPullRequestReviews: 10,
          totalRepositoryContributions: 9,
          repositoryContributions: {
            nodes: [
              {
                occurredAt: isoDaysAgo(32),
                repository: { nameWithOwner: 'hieudoanm/companion.github.com' },
              },
              {
                occurredAt: isoDaysAgo(76),
                repository: { nameWithOwner: 'hieudoanm/obrian' },
              },
              {
                occurredAt: isoDaysAgo(121),
                repository: { nameWithOwner: 'hieudoanm/open.deck' },
              },
              {
                occurredAt: isoDaysAgo(190),
                repository: { nameWithOwner: 'hieudoanm/devtools' },
              },
            ],
          },
          totalCommitContributions: 912,
          totalPullRequestContributions: 148,
          totalIssueContributions: 96,
          totalPullRequestReviewContributions: 117,
          commitContributionsByRepository: contributionRepoList('commits'),
          pullRequestContributionsByRepository: contributionRepoList('prs'),
          issueContributionsByRepository: contributionRepoList('issues'),
          pullRequestReviewContributionsByRepository:
            contributionRepoList('reviews'),
        },
        pullRequests: { totalCount: 131 },
        issues: { totalCount: 82 },
        recentRepos: {
          nodes: [
            {
              languages: {
                edges: [
                  { size: 520_000, node: { name: 'TypeScript' } },
                  { size: 180_000, node: { name: 'Rust' } },
                  { size: 85_000, node: { name: 'CSS' } },
                ],
              },
            },
            {
              languages: {
                edges: [
                  { size: 410_000, node: { name: 'Python' } },
                  { size: 220_000, node: { name: 'TypeScript' } },
                  { size: 96_000, node: { name: 'Shell' } },
                ],
              },
            },
            {
              languages: {
                edges: [
                  { size: 260_000, node: { name: 'Rust' } },
                  { size: 120_000, node: { name: 'Swift' } },
                  { size: 64_000, node: { name: 'Kotlin' } },
                ],
              },
            },
          ],
        },
      },
    },
  };
};

const json = (route, body, status = 200) =>
  route.fulfill({
    status,
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify(body),
  });

export const installGitHubMocks = async (page) => {
  await page.route('https://api.github.com/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;

    if (request.method() === 'POST' && path === '/graphql') {
      const body = request.postData() ?? '';
      if (body.includes('contributionsCollection'))
        return json(route, wrappedMock());
      if (body.includes('search(query: $q')) {
        const isIssueSearch = body.includes('... on Issue');
        return json(route, {
          data: {
            viewer: { login: 'hieudoanm' },
            search: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: isIssueSearch ? ISSUES : PULLS,
            },
          },
        });
      }
      if (body.includes('repositories(first: 100')) {
        return json(route, {
          data: { viewer: { repositories: { nodes: REPOS } } },
        });
      }
      return json(
        route,
        { errors: [{ message: 'Unmocked GraphQL query' }] },
        500
      );
    }

    if (path === '/user') return json(route, { login: 'hieudoanm' });
    if (path === '/user/repos') {
      return json(
        route,
        Object.keys(RUNS_BY_REPO).map((full_name) => ({
          full_name,
          private: false,
        }))
      );
    }
    if (path === '/search/issues') {
      const q = url.searchParams.get('q') ?? '';
      return json(route, {
        total_count: q.includes('is:issue') ? ISSUES.length : PULLS.length,
      });
    }
    if (request.method() === 'PATCH' && path.includes('/issues/')) {
      const body = JSON.parse(request.postData() ?? '{}');
      return json(route, {
        state: 'closed',
        state_reason: body.state_reason ?? 'completed',
      });
    }
    if (
      request.method() === 'DELETE' &&
      (/^\/repos\/[^/]+\/[^/]+\/actions\/artifacts\/\d+$/.test(path) ||
        /^\/repos\/[^/]+\/[^/]+\/releases\/\d+$/.test(path))
    ) {
      return route.fulfill({ status: 204, body: '' });
    }
    const artifactMatch = path.match(
      /^\/repos\/([^/]+\/[^/]+)\/actions\/artifacts$/
    );
    if (artifactMatch) {
      const artifacts = ARTIFACTS_BY_REPO[artifactMatch[1]] ?? [];
      return json(route, {
        total_count: artifacts.length,
        artifacts,
      });
    }
    const releaseMatch = path.match(/^\/repos\/([^/]+\/[^/]+)\/releases$/);
    if (releaseMatch) {
      return json(route, RELEASES_BY_REPO[releaseMatch[1]] ?? []);
    }
    if (path.includes('/actions/runs/') && path.endsWith('/jobs')) {
      const id = Number(path.split('/actions/runs/')[1].split('/')[0]);
      return json(route, {
        jobs: (JOBS_BY_RUN[id] ?? ['ubuntu-latest']).map((labels) => ({
          labels: [labels],
        })),
      });
    }
    const runMatch = path.match(/^\/repos\/([^/]+\/[^/]+)\/actions\/runs$/);
    if (runMatch) {
      return json(route, { workflow_runs: RUNS_BY_REPO[runMatch[1]] ?? [] });
    }
    return json(route, { message: `Unmocked GitHub API path: ${path}` }, 404);
  });
};
