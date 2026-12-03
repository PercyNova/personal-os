# Initial personal context seed

This is the first-pass context compiled from the owner's prior conversations on 3 December 2026. It is deliberately a working profile, not a psychological assessment or a complete biography.

## How to interpret this file

- **Observed context** means the owner has previously described the fact, preference, project or constraint.
- **Working interpretation** means a recurring theme inferred from those conversations. It must remain unverified until the owner agrees.
- The import script creates identity attributes as `source=ai` and `verification_status=unverified`. The AI coach does not treat these as confirmed facts. The owner can review, edit, confirm or reject them in the Identity Centre.
- No goals, habits, assessments, medical details, body measurements, diagnoses, or personal values are created automatically.
- No information is sent to an external AI provider by this import.

## Professional context

The owner has described:
- A diploma-level Information Technology background.
- Work in pharmaceutical manufacturing, spanning maintenance systems administration and QA/IT support.
- Practical exposure to Syspro ERP, Syspro MOM and Fiix CMMS, with limited administrative permissions and hands-on operational use.
- Experience supporting maintenance records, quality processes, data integrity, workflow improvements and practical automation.
- Interest in maintenance systems, ERP/business systems, application support, technical administration and process optimisation.
- A preference for practical technical and systems work over executive-management career paths or a university-first route.
- A job-search preference for Gauteng opportunities, particularly around Midrand, while relying on public transport and not currently having a driver's licence. Recent salary discussions used a target range of R12,000–R16,000; this is time-sensitive and should be reconfirmed before being used for applications.

## Working and learning preferences

Recurring preferences:
- Explain complex work in clear, sequential steps.
- Provide complete, practical instructions that can be followed on a Windows/PowerShell environment.
- Prefer building usable systems and automations over abstract planning.
- Keep explanations direct and specific; do not assume advanced knowledge where the user has said they are still learning.
- Preserve user control: AI may analyse and propose, but must not silently create commitments or change personal records.

## Projects and areas of interest

The owner has discussed building or maintaining:
- **Personal OS** — a private personal-development system that brings together identity, life dimensions, goals, habits, reflection and evidence-based coaching.
- **AURA-YP** — a local, privacy-conscious pharmaceutical regulatory and SOP assistant focused on SAHPRA and related regulatory material.
- **Personal Radio** — an Audius-based personal radio experience using listening history and an adaptive AI presenter.
- **Show-Shelf** — a personal television/show tracking and display application.
- **Project Finance Tracker** — a project finance and approval workflow application.

These are known project interests from prior conversations. Their current status and priority should be confirmed in the application rather than assumed.

## Working interpretations to review

These are useful hypotheses, not established personality traits:
- The owner appears motivated by autonomy, competence, practical usefulness and building systems that reduce repetitive work.
- Privacy, local control and careful handling of personal or regulated data appear important.
- The owner seems to prefer sustainable progress and systems that can evolve over time rather than short-lived intensity.
- A recurring development theme is translating broad ambitions or messy problems into clear structures, decisions and manageable next steps.

## Personal awareness and emotional history

The following dated reflections were reconstructed from prior conversations. They are stored as historical journal entries, not as diagnoses, fixed personality traits, or verbatim transcripts.

### 24 September 2026 — Self-awareness and action

The owner reflected that self-awareness alone does not change the situation a person remains in. After opening up about personal matters over the previous month or two, they noticed they were still in the same place. Their metaphor was: "I realized that I am in a burning house and I just carried on sitting there." The reflection concerned the gap between recognizing a problem and taking action to address it.

### 24 September 2026 — Discipline rather than motivation

The owner wanted to approach change through discipline rather than waiting for motivation, becoming accustomed to doing what is needed to achieve goals. They also wanted a short, visible reminder of this intention.

### 24 September 2026 — Self-image and confidence

Earlier conversation context records dissatisfaction with appearance and discomfort with body image. The owner described their confidence as feeling "fake" and expressed wanting to care for their body and develop confidence that feels genuine. No measurements, weight figures, or medical details are included in this import. This summary is reconstructed and should be reviewed.

### 5 November 2026 — Loneliness and difficult days

The owner described using a 90-day paper tracker to mark days affected by loneliness or a "blue day." Their reminder was that "one day doesn’t matter." They said they allow themselves to feel it for around ten minutes and then carry on, and that talking and listening can make loneliness feel less heavy. This records the strategy they described; it should not be interpreted as a rule that difficult emotions must be suppressed.

### 5 November 2026 — Supporting a friend

The owner discussed checking in with a friend near the end of the day by asking what they enjoyed or what made them happy. They wanted the question to feel warm and intimate.

### Data handling for these reflections

- Imported as dated journal entries, not confirmed identity attributes.
- Clearly marked as reconstructed from earlier conversation context; they are not full transcripts.
- Exact phrases are preserved only where the prior conversation record supplied them.
- Journal entries have ai_processing_allowed set to false by default.
- The owner can edit or delete the entries. They should be reviewed before being treated as a complete emotional history.

## Deliberately not pre-filled

The seed does not create:
- Numeric life-dimension scores or assessments.
- Goals, habits, routines or deadlines.
- A current or desired identity statement in the owner's voice.
- Medical or other sensitive health details.
- Personal values as confirmed facts.
- Project statuses, priorities or completion estimates.

These require the owner's own confirmation.

## Import

From the backend directory, run:

```powershell
python -m uv run python -m app.seed_personal_context
```

The import is idempotent: matching seed attributes are not duplicated. It targets the configured owner account (`FIRST_SUPERUSER`) and does not change credentials.
