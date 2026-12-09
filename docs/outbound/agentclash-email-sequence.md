# AgentClash outbound sequence (Notion export, sections 12-14)

Source: Notion "AgentClash customer-acquisition playbook" (https://app.notion.com/p/3ceacb50cc5f800d8972c2b2528ee150), last edited 2026-09-06. Adapted from sections 12-14.

# 12. Cold-email system

## Writing rules

- Keep most initial messages below approximately 100 words.
- Use three or four short paragraphs at most.
- Mention one product action.
- State one plausible risk.
- Offer one concrete artifact or experiment.
- Ask one easy question.
- Do not explain the entire platform.
- Do not write “hope you’re doing well.”
- Do not write “game-changing,” “revolutionary,” or “all-in-one.”
- Do not use fake personal details.
- Do not “bump” messages without adding information.

## Merge fields

| Field | When required | What to enter |
| --- | --- | --- |
| `{{firstName}}` | Where used | Prospect’s first name |
| `{{companyName}}` | Where used | Prospect’s company name |
| `{{agent}}` | Where used | Verified agent or product name |
| `{{action}}` | Where used | Verified action as a verb phrase that fits after “to” |
| `{{recentChange}}` | Where used | Verified launch, update, or post as a short noun phrase that names the company or agent |
| `{{workflow}}` | Where used | Short, verified description of the task the agent performs |
| `{{senderName}}` | Every cold email | Sender’s real name |
| `{{senderTitle}}` | Every cold email | Sender’s title at AgentClash |
| `{{postalAddress}}` | Every cold email | Verified business mailing address |

Map these tokens to the actual Instantly fields and check a rendered sample before sending. Hold any touch with a blank or unverified field.

## Subject lines

Send follow-ups as replies in the Day 1 thread. Use the listed subject only if you need to start a new thread. Let the mail client add any reply prefix when threading.

- release checks for {{agent}}
- {{workflow}} regressions
- a release check for one failure
- before the next model or tool change
- {{agent}} release criteria
- testing {{workflow}}
- baseline vs candidate
- 10 cases for {{workflow}}

## Sequence 1: Founder or CEO

### Day 1

Subject: release checks for {{agent}}

> {{firstName}} — {{companyName}} is asking its agent to {{action}}.
>
> Once that changes weekly, the risk is not only a bad run. It is shipping the same failure again after a model, prompt, or tool update.
>
> AgentClash helps teams turn real cases into repeatable release checks. Worth sending a ten-case outline for {{workflow}}?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 4

Subject: three cases to test

> I could sketch three ways {{workflow}} might fail and put them in a one-page eval map.
>
> Want me to send it?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 8

Subject: comparing two agent builds

> One useful test may be comparing your current setup and a candidate under the same tools and time budget, then measuring completion, cost, latency, and recovery.
>
> Should I base the outline on {{workflow}}?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 13

Subject: who owns release checks?

> You may already have tracing. The narrower gap I’m testing is whether a known failure can become a permanent release check instead of another dashboard event.
>
> Is that owned by you or someone in engineering?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 20

Subject: before a model migration

> I’ll close this out.
>
> If a model migration, major agent release, or enterprise review becomes active, we can turn one escaped failure into a regression pack in a fixed two-week sprint.
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

## Sequence 2: CTO or VP Engineering

### Day 1

Subject: {{agent}} release gate

> Noticed {{recentChange}}.
>
> When an agent changes frequently, traces explain a bad run but do not answer the release question: did this build become worse on real tasks?
>
> AgentClash compares a baseline with a candidate on shared cases and provides replay evidence. A configured gate can fail CI when the result breaches your release criteria.
>
> Open to a one-page eval design for {{workflow}}?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 4

Subject: what the gate should check

> For {{workflow}}, I would initially gate on:
>
> - successful completion,
> - required tool evidence,
> - maximum cost/latency, and
> - recovery after a tool error.
>
> Useful if I draft a ten-case outline?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 8

Subject: where to start the eval

> I’d start the eval design with a callable entry point, starting state, permitted tools, and success criteria. We’d check whether your setup is supported before planning a run.
>
> Is {{workflow}} the right boundary to evaluate?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 13

Subject: maintaining the release gate

> Building the domain tests internally makes sense. The build-versus-buy question is whether your team also wants to maintain isolated execution, comparable replays, artifacts, scoring orchestration, and CI plumbing.
>
> Is that already standardized internally?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 20

Subject: before the next rollout

> Closing the loop. The next useful time to revisit is usually before a model migration, large customer rollout, or when a production failure needs to become a permanent test.
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

## Sequence 3: Head of AI or ML

### Day 1

Subject: baseline vs candidate for {{agent}}

> {{firstName}} — I saw {{recentChange}}.
>
> A model leaderboard will not show whether the candidate chooses the right tools, recovers from a tool error, and finishes within the current cost limit.
>
> We can compare the two configurations on the same cases and inspect the replay evidence. Should I send a ten-case experiment outline?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 4

Subject: an eval scorecard

> Three axes I would avoid collapsing into one score for {{agent}}:
>
> - task completion,
> - tool strategy/recovery,
> - cost and latency.
>
> Would you like me to draft a scorecard?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 8

Subject: cases for the first eval

> A practical first dataset is usually known failures plus a few high-value happy paths—not hundreds of synthetic prompts.
>
> Do you currently promote production failures into your offline evaluation set?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 13

Subject: testing for a known regression

> The strongest signal is whether an intentionally introduced regression is caught before release. That can make a two-week POC objectively pass or fail.
>
> Is there one recent failure you would use for that test?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 20

Subject: after a model or tool change

> I’ll stop here. If you revisit your evaluation stack around a model or tool change, the offer remains one workflow, two configurations, and a pre-agreed release decision.
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

## Sequence 4: Technical champion

### Day 1

Subject: three cases for {{workflow}}

> I saw that {{agent}} is built to {{action}}. I could sketch three cases around its tool behavior.
>
> AgentClash can run those cases as a challenge pack so you can inspect replay evidence and promote reviewed failures into a regression suite.
>
> Want me to draft a YAML outline?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 4

Subject: what goes into one case

> I could draft one case with a starting state, an expected result, and a relevant limit.
>
> Want me to send a draft?
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 8

Subject: checking the state after a tool call

> Are you evaluating final answers only, or also the tool path and generated artifacts?
>
> I ask because {{workflow}} can look correct in the response while leaving the underlying state wrong.
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 13

Subject: a case from a known failure

> I can also turn one existing failure trace into a proposed permanent regression case. Redacted data is fine.
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

### Day 20

Subject: after the next tool change

> Closing this thread. I’ll keep the challenge-pack idea for the next major model or tool change.
>
> {{senderName}}, {{senderTitle}} at AgentClash
>
> {{postalAddress}}
>
> Reply “opt out” and I’ll stop emailing you.

Before proposing a run or a CI gate, confirm runtime compatibility, agreed test conditions, gate configuration, and replay retention for the prospect’s plan.

## Why the sequence works

| Touch | Purpose |
| --- | --- |
| Day 1 | Shows evidence, forms a relevant risk hypothesis, and offers a small next step |
| Day 4 | Adds prospect-specific value instead of “checking in” |
| Day 8 | Introduces a concrete experiment and technical credibility |
| Day 13 | Addresses ownership or build-versus-buy |
| Day 20 | Ends respectfully and identifies real future triggers |

## Sending volume and timing

Recommended initial operating range:

- 20–35 new emails per day.
- 10–20 follow-ups per day.
- 100–150 new contacts per week.
- Four follow-ups over roughly 20 days.
- Switch to LinkedIn after the first or second email.
- Recycle a qualified but inactive account after 60–90 days or when a new trigger appears.
- Stop immediately after an opt-out, negative request, or clear disqualification.

Predictable Revenue’s current field guide places personalized outbound around 25–75 activities daily, depending on depth, which is consistent with this lower-volume technical motion. ([Predictable Revenue](https://predictablerevenue.com/field-guide/?utm_source=chatgpt.com))

## Deliverability basics

Before launch, confirm the sending mailbox and domain, the postal address, and who monitors replies and suppresses contacts who opt out.

- Use a real person and real company identity.
- Configure SPF, DKIM, and DMARC.
- Verify addresses before sending.
- Use accurate subjects and sender details.
- Include a legitimate postal address where required.
- Provide a straightforward opt-out.
- Honor opt-outs promptly.
- Keep lists narrow and relevant.
- Pause if bounces exceed approximately 3%.
- Avoid immediately sending high volume from a new mailbox.
- Do not use misleading reply-chain subjects.
- Do not obsess over open rate; delivered, replied, positive, and meeting metrics are more useful.

Google recommends SPF, DKIM, and DMARC authentication; Yahoo also requires authentication and alignment for bulk senders. The US FTC requires accurate commercial email details, a valid postal address, a functional opt-out, and honoring opt-outs within ten business days. UK ICO guidance distinguishes corporate subscribers under PECR but still requires transparent identity and an opt-out, while personal-data processing remains subject to data-protection obligations. This is operational guidance, not legal advice. ([Google Workspace Help](https://knowledge.workspace.google.com/admin/security/set-up-spf?utm_source=chatgpt.com))

---

# 13. LinkedIn and multichannel sequence

## Connection request

> Your {{recentChange}} caught my attention. I work on real-task release checks for tool-using agents. Curious how your team decides one build is safer than the previous one.

## After acceptance

> Thanks, {{firstName}}. I could sketch three ways {{workflow}} might fail. Want me to send them here?

## DM without pitching immediately

> Have you found final-outcome checks sufficient, or do you also evaluate the tool path and intermediate state? We keep seeing agents reach a plausible answer while leaving the environment wrong.

## Replying to a post

Bad:

> Great post! AgentClash can help.

Good:

> The recovery point is interesting. Do you rerun the same failed workflow after each model or tool change, or is the evaluation currently based mainly on production traces?

## No-reply follow-up

> I may have guessed the ownership incorrectly. Who owns release criteria for {{agent}}: the AI platform team, the product team, or engineering?

## Approaching a founder

> The business-level question I’m trying to answer is whether {{companyName}} can increase agent shipping velocity without repeatedly reintroducing customer-facing failures. Would a ten-case outline for {{workflow}} be useful?

## Approaching a technical employee

> I could draft a challenge case around a tool failure in {{workflow}}. Would a draft with a starting state and pass condition be useful?

## Asking for the right person

> I may have the ownership wrong. Who owns evals and release criteria for {{agent}}—AI platform, applied AI, or the product engineering team?

## Recommended multichannel cadence

| Day | Action |
| --- | --- |
| -2 to 0 | Follow relevant person and engage with one genuinely relevant post |
| 1 | Initial email |
| 2 | Connection request |
| 4 | Email with three failure hypotheses |
| 6 | LinkedIn DM if connected |
| 8 | Email with scorecard or challenge-pack outline |
| 13 | Ownership/build-versus-buy email |
| 14–16 | Contact a second stakeholder with a different angle |
| 20 | Close-loop email |
| 60–90 | Recycle only with a new trigger |

Do not send identical messages to multiple people at the same account.

---

# 14. Discovery, demo, POC, and closing

## Positive-reply response

Pause the automated sequence on any reply. Handle interested and wrong-person replies individually, stop outreach on declines and opt-outs, and keep out-of-office replies paused for review.

If the promised artifact is ready, include it in the reply and name it as you did in the original offer.

> Thanks. Here’s the draft outline I mentioned.
>
> Happy to talk it through if that would help.

If you need context to prepare it, offer to send it in the thread and ask only for the missing detail. For example, when the task is unclear:

> Thanks. I can draft the outline and send it here. What action should the case cover?

If they ask for a call, offer current times with an explicit time zone.

## Discovery-call structure

### First 3 minutes

- Confirm the workflow and reason for the call.
- State that the goal is to decide whether a small evaluation project is justified.
- Do not deliver a ten-minute company presentation.

### Questions to ask

1. What real task does the agent complete?
2. What tools, systems, files, or APIs can it access?
3. How frequently do you change models, prompts, tools, or orchestration?
4. What was the last important failure?
5. How was that failure found?
6. Could your current evaluation suite reproduce it?
7. What evidence do you currently require before release?
8. Are you comparing configurations against a frozen baseline?
9. Do you evaluate only final output, or also tool behavior and environment state?
10. How many engineering hours are spent reproducing and diagnosing failures?
11. What happens commercially or operationally when the agent is wrong?
12. Is there an upcoming model migration, launch, enterprise review, or customer rollout?
13. Who owns the release decision?
14. Who would integrate and maintain the evaluation?
15. What security or data restrictions apply?
16. What would a successful two-week POC need to prove?

## Quantifying pain

Use:

```txt
Monthly engineering cost =
failures per month
× average engineers involved
× average hours per failure
× loaded hourly cost
```

Then add, where credible:

- Delayed releases.
- Model or API waste.
- Customer support/recovery.
- Lost deals.
- Incident cost.
- Security exposure.
- Reputation risk.

Do not fabricate a “10x ROI.” Use their numbers.

## Do not ask

- “Tell me about your business.”
- “What keeps you awake at night?”
- “What is your budget?” in the first five minutes.
- Long feature-wishlist questions.
- Questions answered on the homepage.
- Questions that assume the problem exists.

## Qualification after discovery

A real opportunity needs:

- One action-taking workflow.
- A meaningful failure or release concern.
- Frequent enough changes.
- Ten or more repeatable cases.
- A technical owner.
- A decision owner.
- A near-term trigger.
- Agreement on what the POC must prove.

## Demo order

1. Show their proposed task or a close equivalent.
2. Run or display the existing baseline.
3. Run the candidate configuration.
4. Show where the runs diverged in the recorded replay evidence.
5. Show artifacts and environment state.
6. Show the scorecard.
7. Review the failure and show how to promote it into a regression test.
8. Show the CI release gate.
9. Only then show administration, security, model support, or pricing.

## What not to show

- Every supported model.
- Every scorer.
- Generic dashboard tour.
- Unrelated workloads.
- Full company roadmap.
- Features that do not connect to the discovered pain.
- A 45-minute prepared presentation.

## POC structure

- Duration: 14 calendar days.
- Scope: one agent workflow.
- Test set: 10–20 cases.
- Configurations: existing baseline plus one candidate.
- Technical owner: one named person.
- Economic owner: one named person.
- Midpoint review: around day 5–7.
- Decision review: scheduled before work starts.
- Commercial next step: agreed before work starts.

### Success criteria

Choose three to five:

- Reproduce at least one known failure.
- Catch one intentionally introduced regression.
- Produce replay evidence engineers can act on.
- Evaluate the required artifacts or environment state.
- Compare completion, cost, and latency consistently.
- Execute inside the agreed security boundary.
- Run as part of CI within an acceptable time and cost.
- Convert failed production behavior into a reusable case.

## Closing questions

- “Did the POC prove the success criteria we agreed?”
- “What remains technically unresolved?”
- “Who else must approve rollout?”
- “What would prevent you from putting this into the release process?”
- “Which workflow should be added second?”
- “Is the correct next step Team, Enterprise, or no decision?”

## Objection handling

### “We’ll think about it”

> What specifically remains uncertain: technical fit, priority, security, price, or internal ownership?

Then agree on a decision date or close the opportunity.

### “We can build it ourselves”

> You should own the cases, scoring rules, and release policy. Which parts do you want your team to continue owning: execution isolation, replay, comparison, evaluator orchestration, artifact collection, and CI integration?

### “Not a priority”

> Understood. What event would make it a priority: a model migration, production failure, major launch, or enterprise review?

Record that trigger and stop following up without one.

### “Too expensive”

> Which part is out of proportion to the value: the sprint, ongoing usage, integration, or scope?

Reduce scope or change terms. Do not immediately discount.

### Creating urgency

Use only real urgency:

- Upcoming model deprecation.
- Planned launch.
- Enterprise customer review.
- Known production incident.
- Upcoming security assessment.
- Rapid engineering hiring.
- New agent or integration release.

Do not use fake scarcity.

---

