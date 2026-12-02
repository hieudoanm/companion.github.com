import { describe, expect, it } from 'vitest';

import { badgeMeta, pickRun, stateFromRun, workflowRunsUrl } from './ci';
import type { WorkflowRun } from './ci';

describe('stateFromRun', () => {
  it('maps completed runs by conclusion', () => {
    expect(stateFromRun({ status: 'completed', conclusion: 'success' })).toBe(
      'passing'
    );
    expect(stateFromRun({ status: 'completed', conclusion: 'failure' })).toBe(
      'failing'
    );
    expect(stateFromRun({ status: 'completed', conclusion: 'timed_out' })).toBe(
      'failing'
    );
    expect(stateFromRun({ status: 'completed', conclusion: 'cancelled' })).toBe(
      'neutral'
    );
    expect(stateFromRun({ status: 'completed', conclusion: 'skipped' })).toBe(
      'neutral'
    );
  });

  it('maps in-progress runs to running', () => {
    expect(stateFromRun({ status: 'in_progress', conclusion: null })).toBe(
      'running'
    );
    expect(stateFromRun({ status: 'queued' })).toBe('running');
    expect(stateFromRun({ status: 'waiting' })).toBe('running');
  });

  it('maps missing and odd runs', () => {
    expect(stateFromRun(null)).toBe('none');
    expect(stateFromRun(undefined)).toBe('none');
    expect(stateFromRun({})).toBe('unknown');
    expect(stateFromRun({ status: 'completed', conclusion: 'brand_new' })).toBe(
      'unknown'
    );
  });
});

describe('pickRun', () => {
  const runs: WorkflowRun[] = [
    { status: 'completed', conclusion: 'success', head_branch: 'feature' },
    { status: 'completed', conclusion: 'failure', head_branch: 'master' },
    { status: 'completed', conclusion: 'success', head_branch: 'master' },
  ];

  it('prefers the run on the displayed branch', () => {
    expect(pickRun(runs, 'master')).toBe(runs[1]);
    expect(pickRun(runs, 'feature')).toBe(runs[0]);
  });

  it('falls back to the newest run', () => {
    expect(pickRun(runs)).toBe(runs[0]);
    expect(pickRun(runs, 'no-such-branch')).toBe(runs[0]);
    expect(pickRun([], 'master')).toBeNull();
  });
});

describe('badgeMeta', () => {
  it('has a label and color for every state', () => {
    for (const state of [
      'passing',
      'failing',
      'running',
      'neutral',
      'none',
      'unknown',
    ] as const) {
      const meta = badgeMeta(state);
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.color).toMatch(/^#/);
    }
  });
});

describe('workflowRunsUrl', () => {
  it('targets the actions runs endpoint', () => {
    expect(workflowRunsUrl({ owner: 'o', name: 'r' })).toBe(
      'https://api.github.com/repos/o/r/actions/runs?per_page=10'
    );
  });
});
