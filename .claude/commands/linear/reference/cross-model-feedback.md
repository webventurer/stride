# Cross-model feedback loop

> **What this is**: the optional second opinion `/linear:plan-work` runs in its step 11, only when the user explicitly requested cross-model feedback in the same invocation.

After drafting the issue, **Claude presents the draft** with its own assessment — what's strong, what could be better, any concerns about scope or feasibility. Then run the three-voice feedback loop (Claude → ChatGPT → Claude → User):

**Round N:**

1. **Send to ChatGPT** — send the current draft (including Claude's assessment) to ChatGPT. The helper defaults to OpenRouter's `~openai/gpt-latest` alias; override with `-m <other-model>` only when a different reviewer voice is wanted.

```bash
uv run .claude/tools/openrouter_cli.py "<full draft text + Claude assessment>" -s "You are reviewing a Linear issue draft and a first review from Claude. Give specific, actionable feedback on the reader's half (what it serves, today, the problem, the change, an example), what we'll do, and expected outcome. Point out gaps, assumptions, or scope creep. Agree or disagree with the first review. Be direct."
```

2. **Show ChatGPT's feedback** — display the full ChatGPT response as text output so the user can read it. Do not summarise or collapse it — the user needs to see the raw feedback before Claude responds. Use a heading like "**ChatGPT's feedback (round N):**" followed by the complete response text.

3. **Claude responds** — after the user has seen ChatGPT's feedback, review it against the draft. Incorporate points that strengthen the issue, push back on points that don't fit or expand scope unnecessarily. Explain your reasoning for each decision. Present the updated draft.

4. **User decides** — ask: **"Send to ChatGPT again or save the issue on Linear?"**
   - If **again** — repeat from step 1 with the revised draft
   - If **save** — go back to step 11 of `/linear:plan-work`, which says what happens next
