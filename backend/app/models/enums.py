from enum import StrEnum


class GoalStatus(StrEnum):
    DRAFT = "draft"
    PLANNED = "planned"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class GoalType(StrEnum):
    QUANTITATIVE = "quantitative"
    QUALITATIVE = "qualitative"
    BEHAVIOURAL = "behavioural"
    CAPABILITY = "capability"
    IDENTITY = "identity"


class MilestoneStatus(StrEnum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class ScheduleType(StrEnum):
    DAILY = "daily"
    WEEKLY = "weekly"
    CUSTOM = "custom"


class HabitLogStatus(StrEnum):
    COMPLETED = "completed"
    PARTIAL = "partial"
    SKIPPED = "skipped"
    MISSED = "missed"


class EntryType(StrEnum):
    DAILY_REFLECTION = "daily_reflection"
    FREE_WRITING = "free_writing"
    EMOTIONAL_CHECKIN = "emotional_checkin"
    ACHIEVEMENT = "achievement"
    CHALLENGE = "challenge"
    DECISION = "decision"
    IDEA = "idea"
    LESSON = "lesson"
    MONTHLY_REFLECTION = "monthly_reflection"


class ProjectStatus(StrEnum):
    PLANNED = "planned"
    ACTIVE = "active"
    PAUSED = "paused"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class TaskStatus(StrEnum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    DONE = "done"
    CANCELLED = "cancelled"


class ResourceType(StrEnum):
    BOOK = "book"
    COURSE = "course"
    ARTICLE = "article"
    VIDEO = "video"
    PODCAST = "podcast"
    OTHER = "other"


class ResourceStatus(StrEnum):
    PLANNED = "planned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    ARCHIVED = "archived"


class AttributeCategory(StrEnum):
    VALUE = "value"
    STRENGTH = "strength"
    WEAKNESS = "weakness"
    SKILL = "skill"
    INTEREST = "interest"
    AMBITION = "ambition"
    BOUNDARY = "boundary"
    LIMITING_BEHAVIOUR = "limiting_behaviour"
    EMERGING = "emerging"


class AttributeSource(StrEnum):
    USER = "user"
    AI = "ai"


class VerificationStatus(StrEnum):
    UNVERIFIED = "unverified"
    CONFIRMED = "confirmed"
    REJECTED = "rejected"


class RecordStatus(StrEnum):
    ACTIVE = "active"
    ARCHIVED = "archived"
    SUPERSEDED = "superseded"


class RecommendationStatus(StrEnum):
    PROPOSED = "proposed"
    ACCEPTED = "accepted"
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    EVALUATED = "evaluated"
    REJECTED = "rejected"
    DEFERRED = "deferred"
    CANCELLED = "cancelled"
    EXPIRED = "expired"


class ReviewPeriod(StrEnum):
    DAILY = "daily"
    WEEKLY = "weekly"
    MONTHLY = "monthly"
    QUARTERLY = "quarterly"
    ANNUAL = "annual"


class AssessmentType(StrEnum):
    NUMERIC = "numeric"
    BINARY = "binary"
    FREQUENCY = "frequency"
    DURATION = "duration"
    MILESTONE = "milestone"
    QUALITATIVE = "qualitative"
    COMPETENCY = "competency"


class AIMode(StrEnum):
    DISABLED = "disabled"
    LOCAL = "local"
    PRIVATE_CLOUD = "private_cloud"
