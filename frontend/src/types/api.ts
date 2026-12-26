export interface Page<T> {
  data: T[]
  count: number
}

export interface User {
  id: string
  email: string
  full_name: string | null
  is_active: boolean
  is_superuser: boolean
  created_at: string
}

export interface Profile {
  id: string
  display_name: string | null
  timezone: string
  current_identity_statement: string | null
  desired_identity_statement: string | null
  onboarding_step: number
  onboarding_completed_at: string | null
  created_at: string
  updated_at: string
}

export interface LifeDimension {
  id: string
  code: string
  name: string
  description: string
  default_categories: string[]
  position: number
}

export interface Assessment {
  id: string
  dimension_id: string
  category_id: string | null
  assessment_type: string
  score: number | null
  unit: string | null
  qualitative_notes: string | null
  period_start: string | null
  period_end: string | null
  source: string
  status: string
  superseded_by_id: string | null
  supersede_reason: string | null
  created_at: string
}

export interface IdentityAttribute {
  id: string
  category: string
  statement: string
  description: string | null
  source: string
  confidence: number | null
  verification_status: string
  status: string
  evidence: string | null
  established_at: string | null
  superseded_by_id: string | null
  created_at: string
}

export interface PersonalValue {
  id: string
  name: string
  description: string | null
  priority: number
  status: string
  created_at: string
}

export interface Goal {
  id: string
  title: string
  description: string | null
  dimension_id: string | null
  goal_type: string
  status: string
  priority: number
  start_date: string | null
  target_date: string | null
  measurement_method: string | null
  baseline_value: number | null
  target_value: number | null
  current_value: number | null
  completion_evidence: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
}

export interface Milestone {
  id: string
  goal_id: string
  title: string
  description: string | null
  status: string
  due_date: string | null
  completed_at: string | null
  position: number
}

export interface GoalDetail extends Goal {
  milestones: Milestone[]
}

export interface HabitStats {
  habit_id: string
  window_start: string
  window_end: string
  expected: number
  completed: number
  partial: number
  skipped: number
  missed: number
  adherence_percent: number
  current_streak: number
  longest_streak: number
}

export interface Habit {
  id: string
  title: string
  description: string | null
  dimension_id: string | null
  schedule_type: string
  target_frequency: number
  period: string
  days_of_week: number[] | null
  start_date: string | null
  end_date: string | null
  is_active: boolean
  reminder_time: string | null
  created_at: string
}

export interface HabitWithStats extends Habit {
  stats: HabitStats | null
  today_status: string | null
}

export interface HabitLog {
  id: string
  habit_id: string
  log_date: string
  status: string
  value: number | null
  note: string | null
  skip_reason: string | null
  created_at: string
}

export interface JournalEntry {
  id: string
  entry_date: string
  entry_type: string
  title: string | null
  content: string
  mood: number | null
  prompt_responses: Record<string, unknown> | null
  ai_processing_allowed: boolean
  dimension_ids: string[]
  created_at: string
  updated_at: string
}

export interface ProjectTask {
  id: string
  project_id: string
  title: string
  description: string | null
  status: string
  due_date: string | null
  completed_at: string | null
  position: number
}

export interface Project {
  id: string
  title: string
  description: string | null
  status: string
  start_date: string | null
  target_date: string | null
  resources: string | null
  completed_at: string | null
  created_at: string
  goal_ids: string[]
  task_count: number
  tasks_done: number
}

export interface ProjectDetail extends Project {
  tasks: ProjectTask[]
}

export interface Recommendation {
  id: string
  interaction_id: string | null
  dimension_id: string | null
  goal_id: string | null
  observation: string
  evidence: string
  evidence_refs: EvidenceRef[]
  interpretation: string
  recommended_action: string
  expected_outcome: string
  evaluation_period_days: number
  status: string
  decided_at: string | null
  decision_note: string | null
  evaluated_at: string | null
  evaluation_outcome: string | null
  created_at: string
}

export interface EvidenceRef {
  entity_type: string
  entity_id: string
  occurred_on: string | null
  summary: string
}

export interface DimensionScore {
  dimension_id: string
  code: string
  name: string
  latest_score: number | null
  previous_score: number | null
  delta: number | null
  active_goals: number
  active_habits: number
  adherence_7d: number | null
}

export interface DashboardSummary {
  as_of: string
  active_goals: number
  pending_recommendations: number
  journal_logged_today: boolean
  habits_due_today: number
  habits_completed_today: number
  consistency_7d: number
  dimensions: DimensionScore[]
  upcoming_milestones: Milestone[]
  focus_goals: Goal[]
}

export interface TrendPoint {
  period_start: string
  expected: number
  completed: number
  adherence_percent: number
}

export interface ProgressReport {
  period_start: string
  period_end: string
  habit_trend: TrendPoint[]
  goals_completed: number
  goals_active: number
  journal_entries: number
  recommendations_accepted: number
  recommendations_evaluated: number
  dimension_changes: DimensionScore[]
}

export interface Review {
  id: string
  period_type: string
  period_start: string
  period_end: string
  summary: string
  findings: ReviewFinding[]
  status: string
  created_at: string
}

export interface ReviewFinding {
  severity: string
  area: string
  finding: string
  suggested_action: string
}

export interface UserSettings {
  ai_mode: string
  ai_model: string | null
  allow_journal_ai: boolean
  allow_ai_analysis: boolean
  notification_preferences: Record<string, unknown>
  hidden_pages: string[]
  theme: string
  week_starts_on: number
}

export interface ContextPreview {
  ai_mode: string
  includes_journal: boolean
  dimension_count: number
  active_goal_count: number
  habit_count: number
  journal_entry_count: number
  recommendation_count: number
  generated_at: string
}

export interface CoachRunResult {
  interaction_id: string | null
  provider: string
  model: string
  ai_mode: string
  available: boolean
  message: string
  recommendations: Recommendation[]
}

export interface Exercise {
  slug: string
  name: string
  category: string
  equipment: string
  muscle_group: string
  difficulty: string
  alternatives: string[]
}

export interface WorkoutSet {
  id: string
  exercise_slug: string
  exercise_name: string
  set_number: number
  reps: number | null
  weight_kg: number
  rpe: number | null
  distance_km: number | null
  duration_seconds: number | null
  set_type: string
  superset_id: string | null
  exercise_notes: string | null
}

export interface WorkoutSession {
  id: string
  title: string
  performed_at: string
  duration_minutes: number | null
  notes: string | null
  source: string
  external_id: string | null
  sets: WorkoutSet[]
  total_volume_kg: number
  created_at: string
}

export interface HevyImportSet {
  exercise_slug: string
  exercise_name: string
  set_number: number
  reps: number | null
  weight_kg: number
  rpe: number | null
  distance_km: number | null
  duration_seconds: number | null
  set_type: string
  superset_id: string | null
  exercise_notes: string | null
}

export interface HevyImportSession {
  external_id: string
  title: string
  performed_at: string
  duration_minutes: number | null
  notes: string | null
  sets: HevyImportSet[]
}

export interface HevyImportResult {
  imported_count: number
  duplicate_count: number
}

export interface HealthProfile {
  height_cm: number | null
  goal_weight_kg: number | null
}

export interface HealthMetric {
  id: string
  metric_type: string
  value: number
  unit: string
  recorded_at: string
  notes: string | null
}

export interface HealthOverview {
  profile: HealthProfile
  latest_weight: HealthMetric | null
  weight_history: HealthMetric[]
  latest_sleep: HealthMetric | null
  average_sleep_7d: number | null
  average_resting_heart_rate_7d: number | null
  last_workout: {
    title: string
    performed_at: string
    duration_minutes: number | null
  } | null
}


export interface FinanceAccount {
  id: string; name: string; account_type: string; institution: string | null; currency: string;
  opening_balance: string; current_balance: string; credit_limit: string | null; available_credit: string | null;
  savings_goal: string | null; target_amount: string | null; target_date: string | null; card_gradient: string;
  notes: string | null; is_archived: boolean; created_at: string;
  savings_plan?: SavingsPlan | null;
}
export interface SavingsPlan {
  label: string; target: string | null; monthly: string; months: Record<string, string>; recorded?: string[];
}
export interface FinanceTransaction {
  id: string; account_id: string; account_name: string; destination_account_id: string | null;
  destination_account_name: string | null; transaction_type: string; amount: string; category: string;
  merchant: string | null; description: string | null; occurred_at: string; notes: string | null; recurring_payment_id: string | null; created_at: string;
}
export interface FinanceOverview {
  currency: string; month_income: string; month_spending: string; month_net: string; total_assets: string;
  total_debt: string; net_worth: string; account_count: number; transaction_count_month: number;
  spending_by_category: { category: string; amount: string }[];
}

export interface FinanceRecurringPayment {
  id: string
  account_id: string
  account_name: string
  name: string
  amount: string
  category: string
  merchant: string | null
  description: string | null
  start_date: string
  next_due_date: string
  end_date: string | null
  term_months: number | null
  occurrences_created: number
  status: "active" | "paused" | "cancelled" | "completed"
  created_at: string
}

export interface FinanceRecurringCategoryTotal {
  category: string
  amount: string
}

export interface FinanceRecurringSummary {
  active_count: number
  monthly_commitment: string
  due_this_month: string
  paused_count: number
  spending_by_category: FinanceRecurringCategoryTotal[]
}

export interface FinanceBudget {
  id: string
  category: string
  month_start: string
  amount: string
  rollover_enabled: boolean
  spent: string
  rollover_amount: string
  available: string
  remaining: string
  created_at: string | null
}

export interface FinanceBudgetSummary {
  month_start: string
  total_budget: string
  total_spent: string
  total_available: string
  total_remaining: string
  budgets: FinanceBudget[]
}
