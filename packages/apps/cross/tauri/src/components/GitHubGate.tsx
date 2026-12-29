'use client';

import {
  type FC,
  type FormEvent,
  type ReactNode,
  useState,
  useSyncExternalStore,
} from 'react';
import { LuRefreshCw } from 'react-icons/lu';
import {
  getToken,
  setToken,
  subscribeToken,
  validateToken,
} from '@/lib/github';

const getServerSnapshot = () => null;

/**
 * Blocks the dashboard until a GitHub token is stored in localStorage.
 * The modal cannot be dismissed — it overlays everything.
 */
const GitHubGate: FC<{ children: ReactNode }> = ({ children }) => {
  const token = useSyncExternalStore(
    subscribeToken,
    getToken,
    getServerSnapshot
  );
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim() || busy) return;
    setBusy(true);
    setError('');
    const err = await validateToken(value);
    if (err) {
      setError(err);
      setBusy(false);
      return;
    }
    setToken(value);
    setBusy(false);
  };

  if (token) return <>{children}</>;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <form
        onSubmit={submit}
        className="card border-base-300 bg-base-100 w-full max-w-sm border shadow-xl">
        <div className="card-body gap-3">
          <div className="flex items-center justify-between">
            <h2 className="card-title text-base">GitHub token required</h2>
            <button
              type="button"
              className="btn btn-ghost btn-square btn-xs"
              onClick={() => window.location.reload()}
              title="Refresh"
              aria-label="Refresh">
              <LuRefreshCw className="h-4 w-4" />
            </button>
          </div>
          <p className="text-base-content/70 text-sm">
            The dashboard and Wrapped read your GitHub data from the API. Paste
            a personal access token — it is stored only in this browser&apos;s
            localStorage and sent directly to api.github.com.
          </p>
          <p className="text-base-content/50 text-xs">
            Needs <code>repo</code> scope for private repos, squash-merging PRs,
            closing issues, deleting artifacts, and managing releases.
            Fine-grained tokens need Actions read/write for artifacts and
            Contents read/write for releases.
          </p>
          <input
            type="password"
            className="input input-bordered input-sm w-full font-mono"
            placeholder="ghp_… / github_pat_…"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
            autoComplete="off"
          />
          {error && <p className="text-error text-xs">{error}</p>}
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={busy || !value.trim()}>
            {busy ? 'Checking…' : 'Save token'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default GitHubGate;
