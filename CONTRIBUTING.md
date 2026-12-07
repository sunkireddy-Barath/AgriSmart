# Contributing

## Workflow

1. Branch from an up-to-date `main`: `feature/<short-name>` or `fix/<short-name>`.
2. Keep each commit to one change. Start the message with what it does, in the imperative
   ("Add farm editing", not "added stuff").
3. Push the branch and open a pull request into `main`. Merge after CI passes.
4. Do not push directly to `main` or force-push shared branches. A push to `main` deploys the
   admin dashboard and, when `mobile/` changed, publishes a new Android APK.

## Never commit

* Secrets: `.env` files, API keys, database URLs, tokens. Add new settings to `.env.example`
  with an empty value.
* Generated files: virtualenvs, `node_modules`, build output, `*.egg-info`.
* Model weights and datasets (see [`ml/README.md`](ml/README.md)).

A secret that reached GitHub is compromised even after it is deleted. Revoke it at the provider.

## Checks

| Part | Commands |
|---|---|
| `backend/` | `ruff check app` and `pytest` |
| `mobile/` | `npm run typecheck`, `npm run lint`, `npx expo export --platform web` |
| `admin/` | `npm run lint` and `npm run build` |
| `ml/` | `pytest tests` (not run in CI; it needs PyTorch) |

Every user-facing string must exist in all 11 languages.
