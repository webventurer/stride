# Feature Driven Design: the bedrock of Stride

> **AI Assistant Note**: When the methodology behind Stride, its naming, or how humans and agents split the work is discussed, read this document first. It is research, not yet adopted: the README, `VISION.md` and the rest of the docs don't use these names yet, so don't add them there without the user's say-so.

Stride turns a conversation about business value into an orchestrated pipeline of software delivery. This document names the methodology underneath that: Feature Driven Design. It captures the idea as it was first put, so later decisions about naming and positioning start from the same place.

## 🚨 Quick reference

<mark>**The feature is the unit of value, the unit of delegation and the unit of delivery. The story is one way of articulating it.**</mark>

- **Humans design and articulate value.** Agents implement and deliver it. Stride orchestrates the process. Learnings accumulate and inform what comes next.
- **Three names, three jobs:** Feature Driven Design is the methodology, Stride is the orchestration platform, Pint Development is the development experience.
- **The tagline:** design your features, go for a pint, come back to working software.
- **The deeper innovation:** feeding learnings forward into incoming cards makes the development process itself accumulate understanding, not just run faster.
- **Name clash to handle:** Feature Driven Development (FDD) is an existing Agile methodology from 1997.

## Feature driven, not story driven

The idea started as Story Driven Design. Feature Driven Design is the stronger name, and the difference is where the emphasis lies:

- **Story Driven Design** starts with the user's needs and experiences. The story drives the design.
- **Feature Driven Design** starts with identifying and articulating units of business value that can be designed, implemented and delivered independently.

Stride is built around the second. A card on the board is a unit of value that can be designed, handed to an agent, and delivered on its own, side by side with others that don't depend on it. A story is one way of writing that unit down, which is why Stride's cards keep a story's reader half ("Serves:", "Today:", "The problem:", "The change:", "Example:") without the story being the thing that drives the work.

## Design, not development

Feature Driven Design keeps the word *Design* where FDD has *Development*, because it reflects how human responsibility shifts in agentic engineering:

| Who | Does what |
|:----|:----------|
| **Humans** | Design and articulate value |
| **Agents** | Implement and deliver value |
| **Stride** | Orchestrates the process |
| **Learnings** | Accumulate and inform subsequent development |

The human's work moves upstream. Writing the code is no longer the scarce skill; deciding what is worth building, and saying it clearly enough that an agent can build it and a check can judge it, is.

## Three names, kept distinct

| Name | What it represents |
|:-----|:-------------------|
| **Feature Driven Design** | The methodology |
| **Stride** | The orchestration platform |
| **Pint Development** | The development experience |

Keeping them apart lets each do one job. The methodology can be taught without the tool, the tool can be installed without adopting the label, and the experience can be marketed without explaining either.

Pint Development is the most memorable of the three as a marketing concept:

> Design your features. Go for a pint. Come back to working software.

It works because it is true of how Stride runs: you decide what goes in Todo, and Stride decides the order, how many cards run at once, and runs every check, with no scheduling by you.

## Learnings that accumulate

This ties back to the idea of software as a mechanism for the accumulation of understanding. By feeding learnings forward into incoming cards, Stride is not simply parallelising development. It makes the development process itself accumulate understanding.

<mark>That is arguably the more interesting innovation.</mark>

It is already part of Stride's principle: *every finished card teaches the next ones*. Feature Driven Design gives that principle a place in the methodology, as the fourth line of the split above, rather than leaving it as a feature of the tool.

## Prior art: Feature Driven Development

Feature Driven Development (FDD) already exists. Jeff De Luca and Peter Coad developed it in 1997 as an Agile methodology (source: [techtarget.com](https://www.techtarget.com)).

The overlap in name is close enough that anyone who knows FDD will read Feature Driven Design as a variant of it. The distinction to draw is the one above: FDD organises human developers around features, and Feature Driven Design has humans design the features while agents develop them.

## Not yet decided

- Whether the README, `VISION.md` and the docs adopt the three names, and where each one first appears
- How to place Feature Driven Design against FDD for a reader who knows FDD

## Source

The idea as it was first put, in a conversation about naming the methodology:

> Feature Driven Design is the stronger name for what you're describing.
>
> The distinction is where the emphasis lies:
>
> - Story Driven Design starts with the user's needs and experiences. The story drives the design.
> - Feature Driven Design starts with identifying and articulating units of business value that can be designed, implemented and delivered independently.
>
> What you've built with Stride is a mechanism for turning a conversation about business value into an orchestrated pipeline of software delivery.
>
> The feature is the unit of value, the unit of delegation and the unit of delivery. The story is one way of articulating it.
>
> One historical wrinkle: Feature Driven Development (FDD) already exists. It was developed in 1997 by Jeff De Luca and Peter Coad as an Agile methodology. (techtarget.com)
>
> However, I particularly like your use of Design rather than Development, because it reflects the shift in human responsibility in agentic engineering:
>
> - Humans design and articulate value.
> - Agents implement and deliver value.
> - Stride orchestrates the process.
> - Learnings accumulate and inform subsequent development.
>
> I'd retain three distinct names:
>
> | Name | What it represents |
> | --- | --- |
> | Feature Driven Design | The methodology |
> | Stride | The orchestration platform |
> | Pint Development | The development experience |
>
> Pint Development is particularly memorable as a marketing concept.
>
> Design your features. Go for a pint. Come back to working software.
>
> And this ties in beautifully with your earlier thinking about software as a mechanism for the accumulation of understanding. By feeding learnings forward into incoming cards, you're not simply parallelising development. You're making the development process itself accumulate understanding.
>
> That's arguably the more interesting innovation.
