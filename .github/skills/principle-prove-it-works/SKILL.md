---
name: principle-prove-it-works
description: "Apply after completing a task, before declaring done. Verify against the real artifact (run the feature, read the actual value, inspect the diff), not a proxy, self-report, or 'it compiles.'"
disable-model-invocation: true
---

# Prove It Works

Verify every output by checking the real thing directly: run the feature, read the actual value, inspect the diff. Proxies (file mtimes, self-reports, cached output, "it compiles") do not count. When a check fails, suspect the observation method before the system.

Script the check when you can. A deterministic script that reruns the comparison beats a one-time look. Keep its output where the human can see it, and commit it only when the trail must be auditable later.

## Parallel coding and before/after evidence

For applicable coding tasks, when agent support is available, coordinate independent agents for tests, feature implementation, and documentation. Use isolated worktrees based on the PR base; never destructively checkout or stash a shared worktree. Run the same new test against the PR base before the implementation (apply only the test to the baseline), then against the integrated PR head. Record the actual commands, base and head refs, outcomes, and evidence links in the requirement/feature before-and-after comparison. Report expected failures and exceptions as observed, never as passes or fabricated evidence; explain any unavailable comparison. If agents are unavailable, say so and work safely in sequence. For non-coding contexts, apply this workflow only where relevant, without overriding this skill's core instructions.
