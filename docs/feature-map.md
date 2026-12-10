# Feature map: workshop-ts-confident-deploy-and-secret

> Starter map. Keep this file aligned with user-visible behavior and verification paths; update the affected rows in every PR.

## Project purpose

A hands-on workshop to learn confident deployment and secret management for Azure Container Apps using TypeScript.

## Feature areas

| Area | Implementation | Verification |
| --- | --- | --- |
| `src/` | Top-level source area; map behavior-specific entry points here. | Add the relevant test or verification path when documenting a behavior.; `.github/workflows/` |

## Change notes

- For each behavior changed by a PR, update the relevant feature-area row and link its test or verification entry point.
- If a new user-visible behavior is added, add a row before merging.

<!-- pr-review-canvas-review-step -->
## PR Review Canvas

| Capability | Implementation | Verification |
| --- | --- | --- |
| PR review guidance | `.github/skills/pr-review-canvas/SKILL.md` | Review GitHub CI status and validate linked test output, test script, implementation, feature map, and frontend video when applicable. |

## PR comparison and parallel workflow

- The PR evidence gate requires a requirement-level before/after comparison with actual test results and evidence links.
- Installed skills include parallel coding and isolated baseline/head testing guidance.

## AI code review policy

- One AI review per PR, in parallel with CI; GitHub Copilot or an external AI reviewer (CodeRabbit, Gemini Code Assist, Codex, Claude) satisfies it; 2nd+ reviews are skipped for minor commits and CI pushes. Source: `.github/skills/pr-review-canvas/SKILL.md`, section "AI code review policy".
