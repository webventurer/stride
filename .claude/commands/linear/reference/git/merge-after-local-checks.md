# Merge after local validation

In both modes, passing local checks, build and tests for the code being merged satisfy Stride's validation gate. Reuse a passing run from the current task when the relevant files have not changed. Once the command's review, approval and Vision steps are complete, merge without waiting for CI. Do not poll or watch CI to decide when to merge; it runs in the background. Report local validation and CI status separately, and surface any CI failure encountered.

Repository-enforced branch protection and required reviews still apply. If GitHub blocks the merge on a required check, report that blocker; do not bypass protection. This rule adds no CI-wait setting and applies to both interactive and unattended delivery.
