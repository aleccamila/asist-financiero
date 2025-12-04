export interface WizardData {
  financialKnowledge: string;
  rut: string;
  name: string;
  age: string;
  occupation: string;

  monthlyIncome: number;
  additionalIncome: number;

  housing: number;
  utilities: number;
  food: number;
  transportation: number;
  insurance: number;
  otherExpenses: number;

  hasDebts: boolean;
  debtTotalAmount: number;
  debtMonthlyPayment: number;

  monthlySavingsGoal: number;
  projectionType: string;
}

export interface ScenarioPoint {
  month: number;
  ahorro: number;
  deuda: number;
}

export interface DiagnosticoResponse {
  totals: {
    totalIncome: number;
    totalExpenses: number;
    baseBalance: number;
    baseSavings: number;
  };
  scenarios: {
    base: ScenarioPoint[];
    optimistic: ScenarioPoint[];
    pessimistic: ScenarioPoint[];
  };
  savingsGoalEvaluation: {
    status: "sin_meta" | "cumple" | "no_cumple";
    message: string;
  };
}
