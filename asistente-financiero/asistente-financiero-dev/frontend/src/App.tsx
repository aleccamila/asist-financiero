import { useState } from 'react';
import { Home } from './components/Home';
import { WizardForm } from './components/WizardForm';
import { Dashboard } from './components/Dashboard';
import { Scenarios } from './components/Scenarios';
import { Toaster } from './components/ui/sonner';

export type WizardData = {
  // Perfil Básico
  financialKnowledge: string;
  rut: string;
  name: string;
  age: string;
  occupation: string;

  // Ingresos
  monthlyIncome: number;
  additionalIncome: number;

  // Gastos
  housing: number;
  utilities: number;
  food: number;
  transportation: number;
  insurance: number;
  otherExpenses: number;

  // Deudas
  hasDebts: boolean;
  debtTotalAmount: number;
  debtMonthlyPayment: number;

  // Meta de Ahorro
  monthlySavingsGoal: number;

  // Tipo de Proyección
  projectionType: string;
};

// Nuevo tipo para guardar la respuesta del backend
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
    status: 'sin_meta' | 'cumple' | 'no_cumple';
    message: string;
  };
}

export type View = 'home' | 'wizard' | 'dashboard' | 'scenarios';

function App() {
  const [currentView, setCurrentView] = useState<View>('home');

  // Data del usuario (wizard)
  const [wizardData, setWizardData] = useState<WizardData | null>(null);

  // Diagnóstico generado por el backend
  const [diagnostico, setDiagnostico] = useState<DiagnosticoResponse | null>(null);

  // Iniciar wizard
  const handleStartWizard = () => {
    setCurrentView('wizard');
  };

  // Wizard completo → guardar datos y diagnóstico
  const handleWizardComplete = (data: WizardData, backendDiag: DiagnosticoResponse) => {
    setWizardData(data);
    setDiagnostico(backendDiag);
    setCurrentView('dashboard');
  };

  // Navegación entre vistas
  const handleNavigate = (view: View) => {
    setCurrentView(view);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      
      {currentView === 'home' && <Home onStart={handleStartWizard} />}

      {currentView === 'wizard' && (
        <WizardForm
          onComplete={handleWizardComplete}
          onBack={() => setCurrentView('home')}
        />
      )}

      {currentView === 'dashboard' && wizardData && (
        <Dashboard
          data={wizardData}
          onNavigate={handleNavigate}
        />
      )}

      {currentView === 'scenarios' && wizardData && diagnostico && (
        <Scenarios
          data={wizardData}
          diagnostico={diagnostico}
          onNavigate={handleNavigate}
        />
      )}

      <Toaster />
    </div>
  );
}

export default App;
