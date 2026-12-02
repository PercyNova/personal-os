# Personal OS — Product Requirements

Version 1.0 · 2 December 2026 · Private, single-user, web-first

## 1. Executive summary

Personal OS is a private personal development platform that helps one individual
understand, manage and deliberately evolve their life. It combines identity
management, eight life dimensions, goals, habits, journaling, projects, periodic
reviews, analytics and an AI coach.

The operating model is hybrid:

1. The individual defines ambitions, values and boundaries.
2. The system analyses recorded evidence and identifies gaps.
3. It proposes interventions with traceable evidence.
4. The individual accepts, modifies or rejects each proposal.
5. The system monitors implementation and evaluates outcomes.

**The individual retains ultimate authority.** The AI never changes goals,
commitments or the personal profile on its own.

## 2. Vision and objectives

**Vision** — an intelligent personal ecosystem for continuous self-discovery and
deliberate identity evolution.

**Mission** — bridge who you are, who you want to become, and the behaviour that
closes the gap.

| ID | Objective | Expected result |
| --- | --- | --- |
| OBJ-01 | Establish self-awareness | Structured personal baseline |
| OBJ-02 | Define desired identity | Documented direction |
| OBJ-03 | Support holistic development | Eight interconnected dimensions |
| OBJ-04 | Improve execution | Goals, habits, projects |
| OBJ-05 | Provide intelligent coaching | Context-aware recommendations |
| OBJ-06 | Measure development | Evidence-based history |
| OBJ-07 | Encourage accountability | Behavioural discrepancies surfaced |
| OBJ-08 | Preserve history | Long-term development record |

### Non-objectives

Not a social network, public leaderboard, quote app, medical or diagnostic tool,
a replacement for qualified professionals, an autonomous decision-maker, or a
game that rewards activity without progress.

## 3. Operating principles

1. Evidence over assumptions.
2. Self-awareness before optimisation.
3. Consistency over perfection.
4. Long-term sustainability over short-term intensity.
5. Accountability without humiliation.
6. Personal direction over social comparison.
7. Adaptability over rigid routines.
8. User authority over AI authority.

## 4. Functional scope

| Module | Priority | MVP |
| --- | --- | --- |
| Personal Identity Centre | Critical | Yes |
| Life Dimensions | Critical | Yes |
| Goals & Milestones | Critical | Yes |
| Habit & Routine Engine | High | Yes |
| Daily Journal | High | Yes |
| AI Growth Companion | Critical | Foundational |
| Progress Intelligence | High | Foundational |
| Life Projects | High | Basic |
| Personal Knowledge Centre | Medium | Later |
| Review & Evolution Centre | High | Basic |

### 4.1 Identity Centre

Profile, current identity statement, desired identity statement, emerging
observations, values, strengths, weaknesses, skills, interests, ambitions,
boundaries, limiting behaviours and identity history.

Each attribute records description, category, date established, source (user or
AI), confidence, supporting evidence and status (active, archived, superseded).
AI interpretations are never presented as established fact without confirmation.

### 4.2 Life Dimensions

Physical, Intellectual, Psychological, Professional, Financial, Social, Lifestyle
and Purpose. Each supports customisable subcategories, baseline assessments,
development objectives, habits, goals, projects, history, evidence and
recommendations. Dimensions are configured independently.

### 4.3 Goals and milestones

Fields: title, description, dimension, status, priority, start and target dates,
measurement method, baseline, target, current value, milestones, supporting
habits, related projects, completion evidence.

Statuses: `draft → planned → active → paused → completed / cancelled`.
Types: quantitative, qualitative, behavioural, capability, identity.

An overdue goal is a decision point — stay relevant, adjust, or recommit — not an
automatic failure. Completion requires written evidence.

### 4.4 Habits and routines

Daily, weekly and custom weekday schedules. Frequency targets, completion,
partial completion, skips with a reason, streaks, historical adherence,
effectiveness notes, dimension and goal links.

**Consistency, not streak worship.** A missed occurrence does not erase previous
progress, and a legitimate skip is excluded from the denominator rather than
counted as a failure.

### 4.5 Journal

Entry types: daily reflection, free writing, emotional check-in, achievement,
challenge, decision, idea, lesson. Optional prompts cover what happened, what was
accomplished, what challenged you, what you learned, where behaviour contradicted
intentions, what to change, and gratitude.

Entries are editable and deletable by the owner. AI may read an entry only when
the entry and the settings both allow it.

### 4.6 AI Growth Companion

Capabilities: personal analysis, gap analysis, coaching, planning,
prioritisation, pattern recognition, review, adaptation.

Every recommendation contains: observation, supporting evidence, interpretation,
recommended action, expected outcome, evaluation period.

The AI labels observations, hypotheses and confirmed facts separately and must
not fabricate activities, assessments or measurements.

### 4.7 Progress intelligence

Tracks goal completion, habit consistency, competency development, assessment
change, project completion, milestones, behavioural trends and per-dimension
progress. Compares week over week, month over month, baseline to current.
Multiple indicators; no single universal "growth score".

### 4.8 Life projects

Larger ambitions containing objectives, milestones, tasks, linked goals,
supporting habits, resources, deadlines and progress history.

### 4.9 Personal knowledge centre

Books, courses, notes, research, insights, lessons, skills and references.
Deferred beyond the MVP.

### 4.10 Review and evolution centre

Daily check-in summaries, weekly accountability reports, monthly reviews,
quarterly reassessments and annual evolution reports. Reviews produce actionable
findings, not summaries.

## 5. Navigation

Overview · Identity Centre · Life Dimensions · Goals · Habits · Journal · Growth
Companion · Progress · Life Projects · Reviews · Settings & Privacy.

## 6. Dashboard

Personal overview (priorities, active goals, upcoming milestones, today's
commitments, pending proposals), development overview (eight dimensions and
recent change), daily execution (today's habits, reflections, incomplete
commitments), intelligence insights, and quick actions. Configurable; it must not
force every module onto one screen.

## 7. Onboarding

Progressive, resumable, eight steps: introduction, values, dimension baseline,
current identity, desired identity, challenges, first goal, coaching calibration.
Each step persists, so the user can stop and return.

## 8. Recommendation workflow

```
proposed → accepted → scheduled → in_progress → evaluated
             ↘ rejected / deferred / cancelled / expired
```

The AI never converts a proposal into a commitment without approval. Rejection
requires a reason so the system learns what does not fit.

Example:

* **Observation** — Three weekly learning commitments were missed.
* **Evidence** — No completion records for the scheduled study habit.
* **Interpretation** — The schedule may be unrealistic or competing.
* **Recommendation** — Reduce frequency temporarily and attach it to an anchor.
* **Evaluation** — Review consistency after two weeks.

## 9. Visual design

Minimal, premium, analytical, calm but purposeful. Graphite and charcoal
backgrounds, restrained accent colour, strong typographic hierarchy, clear data
visualisation, accessible contrast, desktop-first with responsive mobile support.
No gamified reward effects.

## 10. Privacy and security requirements

1. Authentication required for every session.
2. No public registration.
3. Modern password hashing (Argon2).
4. HTTPS for remote access.
5. Secure session handling.
6. Protection against common web vulnerabilities.
7. Database access restricted to the application.
8. Secrets excluded from source control.
9. Automated backups.
10. User-controlled export and deletion.

AI processing modes: local model, authorised provider, disabled. Cloud processing
must disclose what is transmitted; journal content is excluded by default.

Data ownership: no advertising, no monetisation, no public profiles, no training
on personal data without consent, full export, deletion covering derived data.
Design with South Africa's POPIA in mind.

## 11. Non-functional requirements

| Category | Requirement |
| --- | --- |
| Performance | Standard API reads under 500 ms p95 locally |
| Reliability | Transactions preserve integrity |
| Availability | Graceful handling of AI outages |
| Scalability | Future mobile and multi-user expansion |
| Maintainability | Modular codebase, documented interfaces |
| Accessibility | Keyboard navigation, readable contrast |
| Portability | Docker deployment |
| Backup | Automated backup and tested restoration |
| Auditability | Traceable changes to important records |
| Privacy | Strict access control and data minimisation |

## 12. Acceptance criteria

| ID | Criterion | Status |
| --- | --- | --- |
| AC-01 | User can authenticate securely | Met |
| AC-02 | User can complete and resume onboarding | Met |
| AC-03 | All eight dimensions are available | Met |
| AC-04 | User can establish and revise identity attributes | Met |
| AC-05 | User can create and track goals | Met |
| AC-06 | User can create habits and record completion | Met |
| AC-07 | User can create and retrieve journal entries | Met |
| AC-08 | User can manage personal projects | Met |
| AC-09 | AI can retrieve relevant authorised context | Met — context builder and preview endpoint |
| AC-10 | AI recommendations contain traceable evidence | Met — references validated against records |
| AC-11 | User must approve recommendations before commitments | Met — enforced state machine |
| AC-12 | Historical development records are retained correctly | Met — supersede instead of overwrite, audit trail |
| AC-13 | User can generate weekly and monthly reviews | Met — deterministic, no AI required |
| AC-14 | User can export personal data | Met — JSON export with audit trail |
| AC-15 | Backup and restoration verified | Operational task — see docs/SECURITY.md |
| AC-16 | Works on desktop and mobile browsers | Met — responsive shell |

## 13. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Excessive scope | Delayed MVP | Phase-based delivery |
| AI hallucinations | Wrong assessments | Evidence validation; unknown references discarded |
| Low engagement | Incomplete records | Low-friction daily check-in |
| Over-reliance on scores | Misleading progress | Multiple measurement types |
| Data exposure | Privacy breach | Private deployment, no registration |
| Provider dependency | Outage | Provider-independent adapter, AI optional |
| Excessive notifications | Disengagement | Configurable preferences |
| History corruption | Lost record | Supersede instead of overwrite, audit events, backups |

## 14. Future expansion

Mobile application, calendar and wearable integration, financial and learning
integrations, knowledge graph, voice coaching, document analysis, long-term
trend analysis, optional multi-user deployment.

A later capability: compare stated ambitions with how time and energy are
actually allocated, and show where lifestyle works against ambition.

## 15. Governance

1. Requirements documented before major features.
2. Every module has a defined purpose.
3. Every entity has an explicit owner.
4. AI output is distinguishable from confirmed information.
5. Schema changes use migrations.
6. Features have acceptance criteria.
7. Historical records are never silently overwritten.
8. Privacy is not traded for convenience.
9. The application works without AI.
10. New features must serve the methodology.

## 16. Success

Success is not task volume or app opens. It is whether the system helps the
individual make better decisions, build meaningful capabilities, and live closer
to their chosen identity.
