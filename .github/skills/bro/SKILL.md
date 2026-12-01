---
name: bro
description: Restate the last message in plain human language, with no jargon.
disable-model-invocation: true
---

Restate your last message. Stop using jargon and speak coherently. State it more simply and concisely, like one human talking to another.

## Parallel coding and before/after evidence

For applicable coding tasks, when agent support is available, coordinate independent agents for tests, feature implementation, and documentation. Use isolated worktrees based on the PR base; never destructively checkout or stash a shared worktree. Run the same new test against the PR base before the implementation (apply only the test to the baseline), then against the integrated PR head. Record the actual commands, base and head refs, outcomes, and evidence links in the requirement/feature before-and-after comparison. Report expected failures and exceptions as observed, never as passes or fabricated evidence; explain any unavailable comparison. If agents are unavailable, say so and work safely in sequence. For non-coding contexts, apply this workflow only where relevant, without overriding this skill's core instructions.
