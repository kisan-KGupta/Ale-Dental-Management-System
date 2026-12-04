export const expenseCategories = [
  "Dental supplies",
  "External laboratory",
  "Payroll",
  "Rent and utilities",
  "Equipment and repairs",
  "Office and administration",
  "Other",
] as const;
export type ExpenseRow = {
  id: string;
  branchId: string;
  date: string;
  category: string;
  description: string;
  amountPaisa: string;
  paidBy: string | null;
};
