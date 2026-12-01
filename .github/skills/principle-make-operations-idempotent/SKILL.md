---
name: principle-make-operations-idempotent
description: "Apply when designing commands, lifecycle steps, or processing loops that run amid crashes, restarts, and retries. Converge to the same end state regardless of partial prior runs."
disable-model-invocation: true
---

# Make Operations Idempotent

Design every state-changing operation to converge to the correct state however many times it runs and wherever the previous run stopped.

Derive each step from the state that exists, not from what the previous run meant to do. Read the current state, compare it to the goal, and apply only the difference.

Anything a run leaves behind (a lock, a temporary file, a half-written record, a claimed job) must be recognizable as stale by the next run, by evidence that holds wherever the previous run could have stopped. Write to a temporary path and rename it into place.

The test: what happens if this runs twice? What if the previous run crashed at every possible point? If the answer depends on what was left behind, add a reconciliation step.

## Parallel coding and before/after evidence

For applicable coding tasks, when agent support is available, coordinate independent agents for tests, feature implementation, and documentation. Use isolated worktrees based on the PR base; never destructively checkout or stash a shared worktree. Run the same new test against the PR base before the implementation (apply only the test to the baseline), then against the integrated PR head. Record the actual commands, base and head refs, outcomes, and evidence links in the requirement/feature before-and-after comparison. Report expected failures and exceptions as observed, never as passes or fabricated evidence; explain any unavailable comparison. If agents are unavailable, say so and work safely in sequence. For non-coding contexts, apply this workflow only where relevant, without overriding this skill's core instructions.
