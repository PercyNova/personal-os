import { Navigate, Route, Routes } from "react-router-dom"

import { AppShell } from "@/components/layout/app-shell"
import { ProtectedRoute } from "@/features/auth/protected-route"
import { LoginPage } from "@/features/auth/login-page"
import { DashboardPage } from "@/features/dashboard/dashboard-page"
import { OnboardingPage } from "@/features/onboarding/onboarding-page"
import { IdentityPage } from "@/features/identity/identity-page"
import { DimensionsPage } from "@/features/dimensions/dimensions-page"
import { GoalsPage } from "@/features/goals/goals-page"
import { HabitsPage } from "@/features/habits/habits-page"
import { FoodPage } from "@/features/food/food-page"
import { FitnessPage } from "@/features/fitness/fitness-page"
import { HealthOverviewPage } from "@/features/health/health-overview-page"
import { JournalPage } from "@/features/journal/journal-page"
import { CheckInsPage } from "@/features/check-ins/check-ins-page"
import { CoachPage } from "@/features/coach/coach-page"
import { ProgressPage } from "@/features/analytics/progress-page"
import { ProjectsPage } from "@/features/projects/projects-page"
import { ReviewsPage } from "@/features/reviews/reviews-page"
import { SettingsPage } from "@/features/settings/settings-page"
import { FinanceAccountsPage, FinanceOverviewPage, FinanceTransactionsPage } from "@/features/finance/finance-page"
import { FinanceRecurringPage } from "@/features/finance/recurring-payments-page"
import { FinanceBudgetsPage } from "@/features/finance/finance-budgets-page"

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="/identity" element={<IdentityPage />} />
          <Route path="/dimensions" element={<DimensionsPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/habits" element={<HabitsPage />} />
          <Route path="/health" element={<HealthOverviewPage />} />
          <Route path="/finance" element={<FinanceOverviewPage />} />
          <Route path="/finance/transactions" element={<FinanceTransactionsPage />} />
          <Route path="/finance/accounts" element={<FinanceAccountsPage />} />
          <Route path="/finance/recurring" element={<FinanceRecurringPage />} />
          <Route path="/finance/budgets" element={<FinanceBudgetsPage />} />
          <Route path="/health/fitness" element={<FitnessPage />} />
          <Route path="/health/food" element={<FoodPage />} />
          <Route path="/fitness" element={<Navigate to="/health/fitness" replace />} />
          <Route path="/food" element={<Navigate to="/health/food" replace />} />
          <Route path="/journal" element={<JournalPage />} />
          <Route path="/check-ins" element={<CheckInsPage />} />
          <Route path="/coach" element={<CoachPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
