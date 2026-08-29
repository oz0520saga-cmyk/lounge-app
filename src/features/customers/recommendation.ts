import { addDays, differenceInCalendarDays } from 'date-fns';

export interface VisitRecommendation {
  dueDate: Date;
  daysUntilDue: number;
  isOverdue: boolean;
}

// 直近の施術日 + メニューの推奨サイクル日数 から次回来店の目安を計算する。
// サイクル日数が未設定のメニューは提案対象外（null を返す）。
export function computeNextVisitRecommendation(
  lastTreatmentDate: string | Date,
  recommendedCycleDays: number | null | undefined
): VisitRecommendation | null {
  if (!recommendedCycleDays) return null;
  const dueDate = addDays(new Date(lastTreatmentDate), recommendedCycleDays);
  const daysUntilDue = differenceInCalendarDays(dueDate, new Date());
  return { dueDate, daysUntilDue, isOverdue: daysUntilDue <= 0 };
}
