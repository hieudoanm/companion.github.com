#!/usr/bin/env python3
"""Mock GitHub API for e2e captures — canned data only, no api.github.com.

Serves the REST + GraphQL surface the Rune app consumes:
  - POST /graphql            -> viewer repositories / PR+issue search / Wrapped
  - GET  /user               -> login for token validation
  - GET  /user/repos         -> repo list for the Actions sweep
  - GET  /repos/{o}/{r}/actions/runs[/{id}/jobs] -> canned workflow runs
  - PUT  /repos/{o}/{r}/pulls/{n}/merge         -> merged ack
  - PATCH /repos/{o}/{r}/issues/{n}              -> closed ack

Run by e2e/capture.py; stdlib only.
"""

import argparse
import json
import random
import re
from datetime import date, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LOGIN = "mockdev"
REPOS = [
    {"nameWithOwner": "mockdev/open-sandbox", "url": "https://github.com/mockdev/open-sandbox",
     "homepageUrl": "https://sandbox.example.com", "isPrivate": False,
     "stargazerCount": 42, "forkCount": 7, "issues": {"totalCount": 3},
     "pullRequests": {"totalCount": 2}, "statusCheckRollup": {"state": "SUCCESS"}},
    {"nameWithOwner": "mockdev/notes", "url": "https://github.com/mockdev/notes",
     "homepageUrl": None, "isPrivate": True,
     "stargazerCount": 1, "forkCount": 0, "issues": {"totalCount": 0},
     "pullRequests": {"totalCount": 0}, "statusCheckRollup": {"state": "PENDING"}},
    {"nameWithOwner": "mockdev/api-playground", "url": "https://github.com/mockdev/api-playground",
     "homepageUrl": None, "isPrivate": False,
     "stargazerCount": 18, "forkCount": 4, "issues": {"totalCount": 1},
     "pullRequests": {"totalCount": 1}, "statusCheckRollup": {"state": "FAILURE"}},
    {"nameWithOwner": "mockdev/dotfiles", "url": "https://github.com/mockdev/dotfiles",
     "homepageUrl": None, "isPrivate": False,
     "stargazerCount": 9, "forkCount": 2, "issues": {"totalCount": 0},
     "pullRequests": {"totalCount": 0}, "statusCheckRollup": {"state": "SUCCESS"}},
]

PULLS = [
    {"number": 57, "title": "Add dark-mode toggle to dashboard", "url": "https://github.com/mockdev/open-sandbox/pull/57",
     "isDraft": False, "mergeable": "MERGEABLE", "reviewDecision": "APPROVED",
     "updatedAt": "2026-02-10T09:30:00Z", "author": {"login": "mockdev"},
     "repository": {"nameWithOwner": "mockdev/open-sandbox"},
     "headRefName": "feat/dark-mode", "baseRefName": "main",
     "statusCheckRollup": {"state": "SUCCESS"}},
    {"number": 23, "title": "Fix pagination off-by-one in search", "url": "https://github.com/mockdev/api-playground/pull/23",
     "isDraft": True, "mergeable": "UNKNOWN", "reviewDecision": None,
     "updatedAt": "2026-02-08T15:12:00Z", "author": {"login": "mockdev"},
     "repository": {"nameWithOwner": "mockdev/api-playground"},
     "headRefName": "fix/pagination", "baseRefName": "main",
     "statusCheckRollup": {"state": "PENDING"}},
    {"number": 12, "title": "Bump dependencies and fix audit warnings", "url": "https://github.com/mockdev/dotfiles/pull/12",
     "isDraft": False, "mergeable": "MERGEABLE", "reviewDecision": "REVIEW_REQUIRED",
     "updatedAt": "2026-02-05T11:45:00Z", "author": {"login": "mockdev"},
     "repository": {"nameWithOwner": "mockdev/dotfiles"},
     "headRefName": "chore/bumps", "baseRefName": "main",
     "statusCheckRollup": {"state": "FAILURE"}},
]


ISSUES = [
    {"number": 41, "title": "Add issue triage actions to desktop", "url": "https://github.com/mockdev/open-sandbox/issues/41",
     "state": "OPEN", "updatedAt": "2026-02-11T10:20:00Z", "author": {"login": "mockdev"},
     "repository": {"nameWithOwner": "mockdev/open-sandbox"},
     "comments": {"totalCount": 5},
     "labels": {"nodes": [{"name": "enhancement", "color": "a2eeef"}, {"name": "desktop", "color": "0969da"}]}},
    {"number": 18, "title": "Search pagination drops the final repository", "url": "https://github.com/mockdev/api-playground/issues/18",
     "state": "OPEN", "updatedAt": "2026-02-09T14:30:00Z", "author": {"login": "mockdev"},
     "repository": {"nameWithOwner": "mockdev/api-playground"},
     "comments": {"totalCount": 2},
     "labels": {"nodes": [{"name": "bug", "color": "d73a4a"}]}},
    {"number": 9, "title": "Document token scopes for local dashboards", "url": "https://github.com/mockdev/dotfiles/issues/9",
     "state": "OPEN", "updatedAt": "2026-02-07T12:00:00Z", "author": {"login": "contributor"},
     "repository": {"nameWithOwner": "mockdev/dotfiles"},
     "comments": {"totalCount": 1},
     "labels": {"nodes": [{"name": "documentation", "color": "0075ca"}]}},
]



def contribution_calendar(weeks: int = 40):
    """Deterministic pseudo-random contribution days ending yesterday."""
    rng = random.Random(20260214)
    days = []
    today = date.today() - timedelta(days=1)
    for i in range(weeks * 7 - 1, -1, -1):
        d = today - timedelta(days=i)
        count = rng.choice([0, 0, 0, 1, 1, 2, 3, 4, 6, 8]) if d.weekday() < 5 else rng.choice([0, 0, 1, 2])
        days.append({"contributionCount": count, "date": d.isoformat(), "weekday": d.weekday()})
    return days


def wrapped_data():
    days = contribution_calendar()
    week_rows = [days[i:i + 7] for i in range(0, len(days), 7)]
    repo_contrib = lambda name, stars, commits, prs, issues, reviews: {
        "repository": {"nameWithOwner": name, "stargazerCount": stars},
        "contributions": {"totalCount": commits + prs + issues + reviews},
    }
    return {"data": {"viewer": {
        "login": LOGIN, "name": "Mock Developer", "avatarUrl": "",
        "followers": {"totalCount": 128}, "following": {"totalCount": 64},
        "gists": {"totalCount": 6},
        "repositories": {"totalCount": 12},
        "pullRequests": {"totalCount": 31},
        "issues": {"totalCount": 14},
        "contributionsCollection": {
            "contributionCalendar": {
                "totalContributions": sum(d["contributionCount"] for d in days),
                "weeks": [{"contributionDays": w} for w in week_rows],
            },
            "contributionYears": [2024, 2025, 2026],
            "hasAnyRestrictedContributions": False,
            "restrictedContributionsCount": 0,
            "totalRepositoriesWithContributedCommits": 8,
            "totalRepositoriesWithContributedPullRequests": 6,
            "totalRepositoriesWithContributedIssues": 4,
            "totalRepositoriesWithContributedPullRequestReviews": 3,
            "totalRepositoryContributions": 45,
            "repositoryContributions": {"nodes": [
                {"occurredAt": "2026-02-13T10:00:00Z", "repository": {"nameWithOwner": "mockdev/open-sandbox"}},
                {"occurredAt": "2026-02-12T10:00:00Z", "repository": {"nameWithOwner": "mockdev/api-playground"}},
            ]},
            "totalCommitContributions": 187,
            "totalPullRequestContributions": 46,
            "totalIssueContributions": 22,
            "totalPullRequestReviewContributions": 15,
            "commitContributionsByRepository": [repo_contrib("mockdev/open-sandbox", 42, 60, 0, 0, 0),
                                                repo_contrib("mockdev/api-playground", 18, 40, 0, 0, 0)],
            "pullRequestContributionsByRepository": [repo_contrib("mockdev/open-sandbox", 42, 0, 25, 0, 0),
                                                     repo_contrib("mockdev/api-playground", 18, 0, 15, 0, 0)],
            "issueContributionsByRepository": [repo_contrib("mockdev/open-sandbox", 42, 0, 0, 12, 0)],
            "pullRequestReviewContributionsByRepository": [repo_contrib("mockdev/api-playground", 18, 0, 0, 0, 10)],
        },
        "recentRepos": {"nodes": [
            {"languages": {"edges": [
                {"size": 62_000, "node": {"name": "Rust"}},
                {"size": 25_000, "node": {"name": "TypeScript"}},
                {"size": 13_000, "node": {"name": "Shell"}},
            ]}},
            {"languages": {"edges": [
                {"size": 80_000, "node": {"name": "Python"}},
                {"size": 20_000, "node": {"name": "Dockerfile"}},
            ]}},
        ]},
    }}}


def repos_data():
    nodes = []
    for r in REPOS:
        node = dict(r)
        node["defaultBranchRef"] = {"target": {"statusCheckRollup": r.pop("statusCheckRollup")}}
        nodes.append(node)
    return {"data": {"viewer": {"repositories": {"nodes": nodes}}}}


def pulls_data(body):
    return {"data": {
        "viewer": {"login": LOGIN},
        "search": {
            "issueCount": len(PULLS),
            "pageInfo": {"hasNextPage": False, "endCursor": None},
            "nodes": [
                {k: v for k, v in p.items()} | {
                    "commits": {"nodes": [{"commit": {"statusCheckRollup": p.pop("statusCheckRollup")}}]},
                }
                for p in [dict(p) for p in PULLS]
            ],
        },
    }}


def issues_data(body):
    return {"data": {
        "viewer": {"login": LOGIN},
        "search": {
            "issueCount": len(ISSUES),
            "pageInfo": {"hasNextPage": False, "endCursor": None},
            "nodes": ISSUES,
        },
    }}


def graphql_response(body):
    query = (body.get("query") or "")
    if "contributionsCollection" in query:
        return wrapped_data()
    if "search(query" in query:
        return issues_data(body) if "... on Issue" in query else pulls_data(body)
    if "repositories" in query:
        return repos_data()
    return {"data": {}}


class Handler(BaseHTTPRequestHandler):
    def _json(self, payload, status=200):
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):  # noqa: N802
        path = self.path.split("?")[0].rstrip("/") or "/"
        if path == "/user":
            self._json({"login": LOGIN, "id": 1, "name": "Mock Developer"})
        elif path == "/user/repos":
            self._json([{"full_name": r["nameWithOwner"]} for r in REPOS])
        elif re.fullmatch(r"/repos/[^/]+/[^/]+/actions/runs/\d+/jobs", path):
            self._json({"jobs": [{"labels": ["macos-latest", "ubuntu-latest"]}]})
        elif re.fullmatch(r"/repos/[^/]+/[^/]+/actions/runs", path):
            repo = path.split("/")[2]
            self._json({"workflow_runs": [
                {"id": 101, "name": "CI", "display_title": "Run CI on push",
                 "status": "in_progress", "html_url": f"https://github.com/mockdev/{repo}/actions/runs/101",
                 "created_at": "2026-02-14T08:00:00Z", "head_branch": "main",
                 "event": "push", "run_attempt": 1},
                {"id": 102, "name": "Release", "display_title": "Tag v1.2.0",
                 "status": "queued", "html_url": f"https://github.com/mockdev/{repo}/actions/runs/102",
                 "created_at": "2026-02-14T07:30:00Z", "head_branch": "main",
                 "event": "push", "run_attempt": 1},
            ]})
        else:
            self._json({"message": "Not Found"}, 404)

    def do_POST(self):  # noqa: N802
        length = int(self.headers.get("content-length") or 0)
        body = json.loads(self.rfile.read(length) or b"{}")
        if self.path.split("?")[0].rstrip("/") == "/graphql":
            self._json(graphql_response(body))
        else:
            self._json({})

    def do_PATCH(self):  # noqa: N802
        length = int(self.headers.get("content-length") or 0)
        body = json.loads(self.rfile.read(length) or b"{}")
        self._json({"state": "closed", "state_reason": body.get("state_reason", "completed")})

    def do_PUT(self):  # noqa: N802
        length = int(self.headers.get("content-length") or 0)
        self.rfile.read(length)
        self._json({"merged": True, "message": "Pull Request successfully merged",
                    "sha": "0123456789abcdef0123456789abcdef01234567"})

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=47832)
    args = ap.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"mock github api on http://127.0.0.1:{args.port}")
    server.serve_forever()
