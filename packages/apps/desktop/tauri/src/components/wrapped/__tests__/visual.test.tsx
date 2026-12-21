import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Activity from '@/components/wrapped/Activity';
import Heatmap from '@/components/wrapped/Heatmap';
import RepoLists from '@/components/wrapped/RepoLists';
import { buildSlides } from '@/components/wrapped/story/slides';
import {
  StoryBig,
  StoryFooter,
  StoryFrame,
  StoryKicker,
  StoryLabel,
  StoryStat,
} from '@/components/wrapped/story/frame';
import { day, makeStats } from '../../../../tests/helpers';

describe('Activity', () => {
  it('renders contribution mix, rhythm, and weekday chart', () => {
    render(<Activity stats={makeStats()} />);
    expect(screen.getByText('What you contributed')).toBeInTheDocument();
    expect(screen.getByText('Your rhythm')).toBeInTheDocument();
    expect(screen.getByText('January 2025')).toBeInTheDocument();
    expect(screen.getByText(/Averaged/)).toHaveTextContent(
      'Averaged 5 contributions per active day across 3 active days.'
    );
    expect(screen.getByTitle('W — 8 contributions')).toBeInTheDocument();
  });

  it('omits the contribution mix and shows empty rhythm states when totals are zero', () => {
    render(
      <Activity
        stats={makeStats({
          commits: 0,
          pullRequests: 0,
          issues: 0,
          reviews: 0,
          bestMonth: null,
          weekdayCounts: [0, 0, 0, 0, 0, 0, 0],
          avgPerActiveDay: 0,
          activeDays: 0,
        })}
      />
    );
    expect(screen.queryByText('What you contributed')).not.toBeInTheDocument();
    expect(screen.getByText('no activity')).toBeInTheDocument();
  });
});

describe('Heatmap', () => {
  it('renders every intensity level with dates and singular/plural labels', () => {
    const days = [
      day('2025-01-01', 0),
      day('2025-01-02', 1),
      day('2025-01-03', 4),
      day('2025-01-04', 8),
      day('2025-01-05', 15),
    ];
    const { container } = render(<Heatmap weeks={[days]} />);
    expect(screen.getByTitle('Jan 1, 2025 — 0 contributions')).toHaveClass(
      'bg-base-300/40'
    );
    expect(screen.getByTitle('Jan 2, 2025 — 1 contribution')).toHaveClass(
      'bg-primary/25'
    );
    expect(screen.getByTitle('Jan 3, 2025 — 4 contributions')).toHaveClass(
      'bg-primary/50'
    );
    expect(screen.getByTitle('Jan 4, 2025 — 8 contributions')).toHaveClass(
      'bg-primary/75'
    );
    expect(screen.getByTitle('Jan 5, 2025 — 15 contributions')).toHaveClass(
      'bg-primary'
    );
    expect(
      container.querySelectorAll('.h-2\\.5.w-2\\.5').length
    ).toBeGreaterThanOrEqual(10);
  });
});

describe('RepoLists', () => {
  it('renders top repository details, languages, and created repositories', () => {
    render(<RepoLists stats={makeStats()} />);
    expect(screen.getByText('octocat/project')).toBeInTheDocument();
    expect(
      screen.getByText('20 commits · 3 PRs · 2 issues · 1 reviews')
    ).toBeInTheDocument();
    expect(screen.getByText('contributions')).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(screen.getByText('Rust')).toBeInTheDocument();
    expect(screen.getByText('octocat/one')).toBeInTheDocument();
    expect(screen.getByText('2 in the last 12 months')).toBeInTheDocument();
  });

  it('renders empty repositories and no language bar', () => {
    render(
      <RepoLists
        stats={makeStats({ topRepos: [], languages: [], createdRepos: [] })}
      />
    );
    expect(screen.getByText('No repo contributions.')).toBeInTheDocument();
    expect(screen.queryByText('TypeScript')).not.toBeInTheDocument();
    expect(
      screen.getByText('No repositories created in this period.')
    ).toBeInTheDocument();
  });
});

describe('story frame primitives', () => {
  it('renders frame typography, stats, defaults, and footer', () => {
    render(
      <StoryFrame>
        <StoryKicker>Kicker</StoryKicker>
        <StoryBig>Big</StoryBig>
        <StoryLabel>Label</StoryLabel>
        <StoryStat label="Metric" value="42" />
        <StoryStat label="Accent" value="7" accent="#fff000" />
        <StoryFooter index={0} count={7} />
      </StoryFrame>
    );
    expect(screen.getByText('Kicker')).toBeInTheDocument();
    expect(screen.getByText('Big')).toBeInTheDocument();
    expect(screen.getByText('github.com/wrapped')).toBeInTheDocument();
    expect(screen.getByText('1 / 7')).toBeInTheDocument();
  });
});

describe('buildSlides', () => {
  it('builds and renders all seven populated slides', () => {
    const stats = makeStats({
      languages: [
        { name: 'TypeScript', bytes: 2_500_000_000 },
        { name: 'Rust', bytes: 800_000 },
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
          name: 'octocat/second',
          stars: 10,
          commits: 4,
          prs: 1,
          issues: 0,
          reviews: 0,
          total: 5,
        },
        {
          name: 'octocat/third',
          stars: 1,
          commits: 1,
          prs: 0,
          issues: 0,
          reviews: 0,
          total: 1,
        },
      ],
    });
    render(<>{buildSlides(stats)}</>);
    expect(screen.getAllByText('GitHub Wrapped')).toHaveLength(1);
    expect(screen.getByText('1,234')).toBeInTheDocument();
    expect(screen.getByText(/Peak day was/)).toBeInTheDocument();
    expect(screen.getByText('1. octocat/project')).toBeInTheDocument();
    expect(screen.getByText('2.5 GB')).toBeInTheDocument();
    expect(screen.getByText('Most-written language:')).toBeInTheDocument();
    expect(screen.getByText('January 2025')).toBeInTheDocument();
    expect(screen.getByText('Power Contributor')).toBeInTheDocument();
    expect(screen.getAllByText(/\/ 7$/)).toHaveLength(7);
  });

  it('renders empty-data branches for repos, languages, best day, and badges', () => {
    const empty = makeStats({
      name: null,
      bestDay: null,
      topRepos: [],
      languages: [],
      badges: [],
      bestMonth: null,
      weeks: [
        [
          day('2025-01-01', 0),
          day('2025-01-02', 3),
          day('2025-01-03', 2),
          day('2025-01-04', 1),
        ],
      ],
      weekdayCounts: [0, 0, 0, 0, 0, 0, 0],
    });
    render(<>{buildSlides(empty)}</>);
    expect(screen.getAllByText('@octocat').length).toBeGreaterThan(0);
    expect(screen.getByText('No repository data.')).toBeInTheDocument();
    expect(screen.getByText('No language data.')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.queryByText('Power Contributor')).not.toBeInTheDocument();
  });
});
