---
name: principle-model-the-domain
description: "Apply when writing stateful logic, or when code branches a lot or repeats a shape assumption across files."
disable-model-invocation: true
---

# Model the Domain

Encode the domain in a data structure instead of scattering it across conditionals. The right structure makes invalid states unrepresentable and deletes branches.

Reach for a state machine instead of scattered booleans or phase checks, a typed model instead of loose parameters, a map, registry, or discriminated union instead of branching spread across files, a reducer instead of ad hoc mutations, and an index, queue, or normalized collection where the access pattern calls for it.

Do not force it. Keep boring code when the shape is clear, local, and unlikely to grow, and distrust an abstraction that adds indirection without removing branches or invalid states.

The sign that you skipped this: a feature that grows an if/else chain by one more branch, or a second boolean that must stay in sync with the first.

## Parallel coding and before/after evidence

For applicable coding tasks, when agent support is available, coordinate independent agents for tests, feature implementation, and documentation. Use isolated worktrees based on the PR base; never destructively checkout or stash a shared worktree. Run the same new test against the PR base before the implementation (apply only the test to the baseline), then against the integrated PR head. Record the actual commands, base and head refs, outcomes, and evidence links in the requirement/feature before-and-after comparison. Report expected failures and exceptions as observed, never as passes or fabricated evidence; explain any unavailable comparison. If agents are unavailable, say so and work safely in sequence. For non-coding contexts, apply this workflow only where relevant, without overriding this skill's core instructions.
