from datetime import date

from sqlmodel import Session, select

from app.models import Goal, User
from app.models.enums import GoalStatus
from app.services import analytics


def generate(
    session: Session, user: User, period_type: str, start: date, end: date
) -> tuple[str, list[dict]]:
    """Deterministic review built from recorded data. No model involvement, so
    a review is always available even when AI is disabled."""
    report = analytics.progress_report(session, user, start, end)
    findings: list[dict] = []

    for point in report["habit_trend"]:
        if point["expected"] >= 3 and point["adherence_percent"] < 60:
            findings.append(
                {
                    "severity": "attention",
                    "area": "habits",
                    "finding": (
                        f"Consistency was {point['adherence_percent']}% in the week "
                        f"starting {point['period_start']} "
                        f"({point['completed']}/{point['expected']} occurrences)."
                    ),
                    "suggested_action": (
                        "Check whether the schedule matches the week you actually "
                        "lived, then reduce frequency or move the trigger."
                    ),
                }
            )

    overdue = session.exec(
        select(Goal).where(
            Goal.user_id == user.id,
            Goal.status.in_((GoalStatus.PLANNED, GoalStatus.ACTIVE)),
            Goal.target_date.is_not(None),
            Goal.target_date < end,
        )
    ).all()
    for goal in overdue:
        findings.append(
            {
                "severity": "attention",
                "area": "goals",
                "finding": (
                    f"Goal '{goal.title}' passed its target date "
                    f"({goal.target_date}) while still {goal.status}."
                ),
                "suggested_action": (
                    "Decide explicitly: recommit with a new date, narrow the scope, "
                    "or cancel it. An overdue goal is not automatically a failure."
                ),
            }
        )

    for dimension in report["dimension_changes"]:
        if dimension["delta"] is not None and dimension["delta"] <= -1:
            findings.append(
                {
                    "severity": "attention",
                    "area": dimension["code"],
                    "finding": (
                        f"{dimension['name']} assessment fell by "
                        f"{abs(dimension['delta'])} points."
                    ),
                    "suggested_action": (
                        "Review what changed in this dimension before setting a new "
                        "target."
                    ),
                }
            )

    if report["goals_completed"]:
        findings.append(
            {
                "severity": "positive",
                "area": "goals",
                "finding": f"{report['goals_completed']} goal(s) completed.",
                "suggested_action": "Record the evidence that made completion real.",
            }
        )
    if report["journal_entries"] == 0:
        findings.append(
            {
                "severity": "attention",
                "area": "journal",
                "finding": "No journal entries were recorded in this period.",
                "suggested_action": (
                    "A short daily note is enough to keep the qualitative record "
                    "from disappearing."
                ),
            }
        )
    if report["recommendations_accepted"] and not report["recommendations_evaluated"]:
        findings.append(
            {
                "severity": "attention",
                "area": "coach",
                "finding": "Accepted recommendations have not been evaluated yet.",
                "suggested_action": "Evaluate at least one against its stated outcome.",
            }
        )

    trend = report["habit_trend"]
    average = (
        round(
            sum(point["adherence_percent"] for point in trend) / len(trend), 1
        )
        if trend
        else 0.0
    )
    summary = (
        f"{period_type.capitalize()} review for {start} to {end}: "
        f"average habit consistency {average}%, "
        f"{report['goals_active']} active goal(s), "
        f"{report['goals_completed']} completed, "
        f"{report['journal_entries']} journal entr"
        f"{'y' if report['journal_entries'] == 1 else 'ies'}, "
        f"{report['recommendations_accepted']} accepted recommendation(s)."
    )
    return summary, findings
