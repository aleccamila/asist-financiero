import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Alert, AlertDescription } from './ui/alert';
import { WizardData, View } from '../App';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, LineChart, Line, CartesianGrid } from 'recharts';
import { TrendingUp, TrendingDown, DollarSign, AlertCircle, Lightbulb, ArrowRight, BarChart3, User, Shield } from 'lucide-react';
import { Badge } from './ui/badge';
import { AIConsultant } from './AIConsultant';

interface DashboardProps {
  data: WizardData;
  onNavigate: (view: View) => void;
}

export function Dashboard({ data, onNavigate }: DashboardProps) {
  const totalIncome = data.monthlyIncome + data.additionalIncome;
  const totalExpenses = 
    data.housing + 
    data.utilities + 
    data.food +
    data.transportation + 
    data.insurance + 
    data.otherExpenses + 
    (data.hasDebts ? data.debtMonthlyPayment : 0);
  
  const balance = totalIncome - totalExpenses;
  const savingsCapacity = balance > 0 ? balance : 0;
  const savingsRate = totalIncome > 0 ? (savingsCapacity / totalIncome) * 100 : 0;
  
  // Métricas financieras clave
  const liquidityIndex = totalExpenses > 0 ? totalIncome / totalExpenses : 0;
  const debtToIncomeRatio = data.hasDebts && totalIncome > 0 ? (data.debtMonthlyPayment / totalIncome) * 100 : 0;
  const housingRatio = totalIncome > 0 ? (data.housing / totalIncome) * 100 : 0;

  const expenseBreakdown = [
    { name: 'Vivienda', value: data.housing, color: '#0d9488' },
    { name: 'Servicios', value: data.utilities, color: '#14b8a6' },
    { name: 'Alimentación', value: data.food, color: '#2dd4bf' },
    { name: 'Transporte', value: data.transportation, color: '#5eead4' },
    { name: 'Seguros', value: data.insurance, color: '#2563eb' },
    { name: 'Otros', value: data.otherExpenses, color: '#3b82f6' },
  ];

  if (data.hasDebts && data.debtMonthlyPayment > 0) {
    expenseBreakdown.push({ name: 'Deudas', value: data.debtMonthlyPayment, color: '#ef4444' });
  }

  const incomeVsExpenses = [
    {
      category: 'Mes Actual',
      Ingresos: totalIncome,
      Gastos: totalExpenses,
      'Ahorro Actual': savingsCapacity,
      'Meta de Ahorro': data.monthlySavingsGoal,
    },
  ];

  // Proyección de deuda a corto y largo plazo
  const debtProjection = [];
  if (data.hasDebts && data.debtMonthlyPayment > 0) {
    let remainingDebt = data.debtTotalAmount;
    for (let month = 0; month <= 24; month++) {
      debtProjection.push({
        month,
        deuda: Math.max(0, remainingDebt)
      });
      remainingDebt -= data.debtMonthlyPayment;
    }
  }

  const getLLMGuidance = () => {
    const insights = [];
    
    // Evaluación de Liquidez (HU-009)
    insights.push({
      type: liquidityIndex >= 1.5 ? 'success' : liquidityIndex >= 1.2 ? 'info' : liquidityIndex >= 1.0 ? 'warning' : 'alert',
      title: 'Índice de Liquidez',
      text: `Tu Índice de Liquidez Actual es de: ${liquidityIndex.toFixed(2)}. ${
        liquidityIndex >= 1.5 
          ? 'Excelente. Tus ingresos superan ampliamente tus gastos, lo que te da una gran capacidad financiera.' 
          : liquidityIndex >= 1.2 
          ? 'Bueno. Tienes un margen saludable entre ingresos y gastos.' 
          : liquidityIndex >= 1.0 
          ? 'Justo. Estás cubriendo tus gastos pero con poco margen de maniobra.' 
          : 'Crítico. Tus gastos igualan o superan tus ingresos. Necesitas ajustes urgentes.'
      }`,
    });

    // Evaluación de Ahorro
    const savingsGoalAchievable = savingsCapacity >= data.monthlySavingsGoal;
    if (data.monthlySavingsGoal > 0) {
      insights.push({
        type: savingsGoalAchievable ? 'success' : 'warning',
        title: 'Meta de Ahorro',
        text: savingsGoalAchievable 
          ? `¡Felicitaciones! Puedes alcanzar tu meta de ahorro de $${data.monthlySavingsGoal.toLocaleString()} mensuales. Tu capacidad actual es de $${savingsCapacity.toFixed(0)}. Te recomendamos automatizar este ahorro al inicio de cada mes.`
          : `Tu meta de ahorro de $${data.monthlySavingsGoal.toLocaleString()} mensuales supera tu capacidad actual de $${savingsCapacity.toFixed(0)}. Para alcanzarla, necesitas reducir gastos en $${(data.monthlySavingsGoal - savingsCapacity).toFixed(0)} o aumentar tus ingresos.`,
      });
    }

    // Evaluación de Deudas (Corto y Largo Plazo)
    if (data.hasDebts && data.debtTotalAmount > 0) {
      const monthsToPayOff = Math.ceil(data.debtTotalAmount / data.debtMonthlyPayment);
      const yearsToPayOff = (monthsToPayOff / 12).toFixed(1);
      
      insights.push({
        type: debtToIncomeRatio > 40 ? 'alert' : debtToIncomeRatio > 30 ? 'warning' : 'info',
        title: 'Análisis de Deuda',
        text: `Debes un total de $${data.debtTotalAmount.toLocaleString()} y pagas $${data.debtMonthlyPayment.toLocaleString()} mensuales (${debtToIncomeRatio.toFixed(1)}% de tus ingresos). A este ritmo, estarás libre de deudas en aproximadamente ${monthsToPayOff} meses (${yearsToPayOff} años). ${
          debtToIncomeRatio > 40 
            ? 'Tu nivel de endeudamiento es muy alto. Prioriza el pago de deudas antes que el ahorro.' 
            : debtToIncomeRatio > 30 
            ? 'Tu nivel de endeudamiento es alto pero manejable. Considera aumentar el pago mensual si es posible.' 
            : 'Tu nivel de endeudamiento está en un rango saludable. Mantén estos pagos constantes.'
        }`,
      });
    }

    // Evaluación de Gastos en Vivienda
    if (housingRatio > 35) {
      insights.push({
        type: 'warning',
        title: 'Gasto en Vivienda',
        text: `Tu gasto en vivienda representa el ${housingRatio.toFixed(1)}% de tus ingresos, superando el 30% recomendado. Este es uno de los gastos más difíciles de reducir, pero considera opciones a mediano plazo como mudarte a una vivienda más económica o buscar un compañero de cuarto.`,
      });
    }

    // Recomendaciones según nivel de conocimiento (HU-010: Lenguaje Simple según Ley FinTec)
    const knowledgeLevel = parseInt(data.financialKnowledge);
    if (knowledgeLevel === 1) {
      insights.push({
        type: 'info',
        title: 'Recomendación Personalizada',
        text: 'Como estás comenzando, te sugerimos crear un presupuesto simple: anota todos tus gastos durante un mes, identifica gastos innecesarios y establece una meta de ahorro pequeña pero constante. Recuerda: ahorrar aunque sea $10,000 al mes es mejor que no ahorrar nada.',
      });
    } else if (knowledgeLevel === 2) {
      insights.push({
        type: 'info',
        title: 'Recomendación Personalizada',
        text: 'Con tu nivel de conocimiento, puedes implementar la regla 50/30/20: destina 50% de tus ingresos a necesidades, 30% a gustos y 20% a ahorro e inversión. También considera diversificar tus ahorros entre un fondo de emergencia y metas a mediano plazo.',
      });
    } else {
      insights.push({
        type: 'info',
        title: 'Recomendación Personalizada',
        text: 'Dado tu nivel avanzado, te sugerimos optimizar tu estrategia: considera instrumentos de inversión de acuerdo a tu perfil de riesgo, maximiza aportes a cuentas de ahorro con beneficios tributarios, y evalúa consolidar deudas para obtener mejores tasas de interés.',
      });
    }

    return insights;
  };

  const guidance = getLLMGuidance();

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header with User Info */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-blue-600 rounded-xl flex items-center justify-center">
                <User className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-teal-900">Hola, {data.name.split(' ')[0]}</h1>
                <p className="text-slate-600">RUT: {data.rut} | {data.age} años | {data.occupation}</p>
              </div>
            </div>
            <Badge className="bg-teal-100 text-teal-900">
              {data.financialKnowledge === '1' && 'Nivel: Principiante'}
              {data.financialKnowledge === '2' && 'Nivel: Intermedio'}
              {data.financialKnowledge === '3' && 'Nivel: Avanzado'}
            </Badge>
          </div>
          <Button
            onClick={() => onNavigate('scenarios')}
            className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white"
          >
            <BarChart3 className="w-4 h-4 mr-2" />
            Ver Proyecciones Comparativas
          </Button>
        </div>

        {/* Key Metrics - HU-009 */}
        <div className="grid md:grid-cols-4 gap-4">
          <Card className="border-teal-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle>Ingresos Totales</CardTitle>
              <DollarSign className="h-5 w-5 text-teal-600" />
            </CardHeader>
            <CardContent>
              <div className="text-teal-900">${totalIncome.toLocaleString()}</div>
              <p className="text-slate-600 mt-1">
                Mensuales netos
              </p>
            </CardContent>
          </Card>

          <Card className="border-blue-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle>Gastos Totales</CardTitle>
              <TrendingDown className="h-5 w-5 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-blue-900">${totalExpenses.toLocaleString()}</div>
              <p className="text-slate-600 mt-1">
                {((totalExpenses / totalIncome) * 100).toFixed(1)}% de ingresos
              </p>
            </CardContent>
          </Card>

          <Card className={`border-${liquidityIndex >= 1.2 ? 'green' : liquidityIndex >= 1.0 ? 'amber' : 'red'}-100`}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle>Índice de Liquidez</CardTitle>
              <Shield className={`h-5 w-5 text-${liquidityIndex >= 1.2 ? 'green' : liquidityIndex >= 1.0 ? 'amber' : 'red'}-600`} />
            </CardHeader>
            <CardContent>
              <div className={`text-${liquidityIndex >= 1.2 ? 'green' : liquidityIndex >= 1.0 ? 'amber' : 'red'}-900`}>
                {liquidityIndex.toFixed(2)}
              </div>
              <p className="text-slate-600 mt-1">
                {liquidityIndex >= 1.2 ? 'Saludable' : liquidityIndex >= 1.0 ? 'Justo' : 'Crítico'}
              </p>
            </CardContent>
          </Card>

          <Card className={`border-${balance >= data.monthlySavingsGoal ? 'green' : balance > 0 ? 'amber' : 'red'}-100`}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle>Capacidad de Ahorro</CardTitle>
              {balance >= data.monthlySavingsGoal ? (
                <TrendingUp className="h-5 w-5 text-green-600" />
              ) : balance > 0 ? (
                <AlertCircle className="h-5 w-5 text-amber-600" />
              ) : (
                <AlertCircle className="h-5 w-5 text-red-600" />
              )}
            </CardHeader>
            <CardContent>
              <div className={`text-${balance >= data.monthlySavingsGoal ? 'green' : balance > 0 ? 'amber' : 'red'}-900`}>
                ${Math.abs(savingsCapacity).toLocaleString()}
              </div>
              <p className="text-slate-600 mt-1">
                Meta: ${data.monthlySavingsGoal.toLocaleString()}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid md:grid-cols-2 gap-6">
          <Card className="border-teal-100">
            <CardHeader>
              <CardTitle className="text-teal-900">Distribución de Gastos</CardTitle>
              <CardDescription>¿En qué se va tu dinero?</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown.filter(item => item.value > 0)}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {expenseBreakdown.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="border-blue-100">
            <CardHeader>
              <CardTitle className="text-blue-900">Ingresos vs Gastos vs Ahorro</CardTitle>
              <CardDescription>Tu balance financiero mensual</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={incomeVsExpenses}>
                    <XAxis dataKey="category" />
                    <YAxis />
                    <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                    <Legend />
                    <Bar dataKey="Ingresos" fill="#0d9488" />
                    <Bar dataKey="Gastos" fill="#3b82f6" />
                    <Bar dataKey="Ahorro Actual" fill="#10b981" />
                    <Bar dataKey="Meta de Ahorro" fill="#8b5cf6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Debt Projection */}
        {data.hasDebts && debtProjection.length > 0 && (
          <Card className="border-red-100">
            <CardHeader>
              <CardTitle className="text-red-900">Proyección de Deuda a 24 Meses</CardTitle>
              <CardDescription>
                Saldo pendiente: ${data.debtTotalAmount.toLocaleString()} | 
                Pago mensual: ${data.debtMonthlyPayment.toLocaleString()}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={debtProjection}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" label={{ value: 'Meses', position: 'insideBottom', offset: -5 }} />
                    <YAxis tickFormatter={(value) => `$${(value/1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                    <Line type="monotone" dataKey="deuda" stroke="#ef4444" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {/* LLM Guidance Module - HU-008, HU-010, HU-011 */}
        <Card className="border-purple-100 bg-gradient-to-br from-purple-50 to-blue-50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-blue-500 rounded-xl flex items-center justify-center">
                  <Lightbulb className="w-5 h-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-purple-900">Asesoría Personalizada</CardTitle>
                  <CardDescription>Recomendaciones generadas con IA</CardDescription>
                </div>
              </div>
              <Badge className="bg-green-100 text-green-900">
                ✓ Verificado: Lenguaje Simple
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {guidance.map((insight, index) => (
              <Alert
                key={index}
                className={
                  insight.type === 'success'
                    ? 'border-green-200 bg-green-50'
                    : insight.type === 'warning'
                    ? 'border-amber-200 bg-amber-50'
                    : insight.type === 'alert'
                    ? 'border-red-200 bg-red-50'
                    : 'border-blue-200 bg-blue-50'
                }
              >
                {insight.type === 'success' && <TrendingUp className="h-5 w-5 text-green-600" />}
                {insight.type === 'warning' && <AlertCircle className="h-5 w-5 text-amber-600" />}
                {insight.type === 'alert' && <AlertCircle className="h-5 w-5 text-red-600" />}
                {insight.type === 'info' && <Lightbulb className="h-5 w-5 text-blue-600" />}
                <AlertDescription
                  className={
                    insight.type === 'success'
                      ? 'text-green-900 ml-2'
                      : insight.type === 'warning'
                      ? 'text-amber-900 ml-2'
                      : insight.type === 'alert'
                      ? 'text-red-900 ml-2'
                      : 'text-blue-900 ml-2'
                  }
                >
                  <strong>{insight.title}:</strong> {insight.text}
                </AlertDescription>
              </Alert>
            ))}
          </CardContent>
        </Card>

        {/* AI Consultant */}
        <AIConsultant data={data} />

        {/* Action Button */}
        <Card className="border-teal-100">
          <CardContent className="pt-6 flex justify-between items-center">
            <div>
              <h3 className="text-teal-900">¿Quieres ver proyecciones comparativas?</h3>
              <p className="text-slate-600">
                Compara escenarios optimistas, realistas y pesimistas para planificar mejor
              </p>
            </div>
            <Button
              onClick={() => onNavigate('scenarios')}
              className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white"
            >
              Ver Escenarios
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </CardContent>
        </Card>
        
        {/* Navigation */} 
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => onNavigate('home')}
            className="border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Volver al Inicio
          </Button>
        </div>
      </div>
    </div>
  );
}
