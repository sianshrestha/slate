# ADR-0019: Git workflow: feature branches and pull requests into `main`, Conventional Commits

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The course assesses visible concepts of software development. The repository history is part of
that evidence.

## Decision

Work happens on feature branches (`feat/*`, `chore/*`, `test/*`, …) that are merged into `main`
through pull requests. Commit messages follow Conventional Commits. Pull request descriptions explain
_why_. CI runs on every pull request. History is never squashed away.

## Consequences

- Each step of the project is visible and explained in the history.
- Commit messages are checked automatically (commitlint in a Git hook).
