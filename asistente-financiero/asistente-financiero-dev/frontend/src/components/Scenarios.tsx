import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Alert, AlertDescription } from './ui/alert';
import { WizardData, View } from '../App';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle,
  Lightbulb,
  ArrowLeft,
  History,
  CheckCircle2,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Badge } from './ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';

// Tipos que refleja lo que devuelve el backend en /analisis/diagnostico
interface ScenarioPoint {
  month: number;
  ahorro: number;
  deuda: number;
}

interface DiagnosticoResponse {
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

interface ScenariosProps {
  data: WizardData;
  diagnostico: DiagnosticoResponse;
  onNavigate: (view: View) => void;
}

export function Scenarios({ data, diagnostico, onNavigate }: ScenariosProps) {
  const [showHistory, setShowHistory] = useState(false);

  // Datos que vienen ahora del backend
  const { totals, scenarios } = diagnostico;
  const baseScenario = scenarios.base;
  const optimisticScenario = scenarios.optimistic;
  const pessimisticScenario = scenarios.pessimistic;

  const baseSavings = totals.baseSavings;
  const totalExpenses = totals.totalExpenses;

  const optimisticFactors = {
    incomeIncrease: 0.1,
    expenseReduction: 0.1,
    description: 'Aumento de ingresos del 10% y reducción de gastos variables del 10%',
  };

  const pessimisticFactors = {
    expenseIncrease: 0.15,
    description: 'Aumento de gastos imprevistos del 15%',
  };

  const formatCurrency = (value: number) => `$${value.toLocaleString()}`;

  // Helper para evitar índices fuera de rango
  const getPoint = (arr: ScenarioPoint[], index: number): ScenarioPoint => {
    if (!arr || arr.length === 0) {
      return { month: index, ahorro: 0, deuda: 0 };
    }
    const safeIndex = Math.min(index, arr.length - 1);
    return arr[safeIndex];
  };

  const horizonMonths = 36;
  const optimistic36 = getPoint(optimisticScenario, horizonMonths);
  const realistic36 = getPoint(baseScenario, horizonMonths);
  const pessimistic36 = getPoint(pessimisticScenario, horizonMonths);

  // Datos combinados para gráfico de ahorro
  const combinedData = baseScenario.map((basePoint, index) => ({
    month: basePoint.month,
    Optimista: optimisticScenario[index]?.ahorro ?? 0,
    Realista: basePoint.ahorro,
    Pesimista: pessimisticScenario[index]?.ahorro ?? 0,
  }));

  // Datos combinados para gráfico de deuda
  const combinedDebtData =
    data.hasDebts && baseScenario.length > 0
      ? baseScenario.map((basePoint, index) => ({
          month: basePoint.month,
          'Optimista (pago +15%)': optimisticScenario[index]?.deuda ?? 0,
          Realista: basePoint.deuda,
          Pesimista: pessimisticScenario[index]?.deuda ?? 0,
        }))
      : [];

  // Tabla comparativa (6, 12, 24, 36 meses)
  const comparisonData = [6, 12, 24, 36].map(period => ({
    period: `${period} meses`,
    optimistic: getPoint(optimisticScenario, period).ahorro,
    realistic: getPoint(baseScenario, period).ahorro,
    pessimistic: getPoint(pessimisticScenario, period).ahorro,
  }));

  // Historial simulado
  const evaluationHistory = [
    {
      date: '02 Nov 2025',
      scenario:
        data.projectionType === 'optimistic'
          ? 'Optimista'
          : data.projectionType === 'realistic'
          ? 'Realista'
          : 'Pesimista',
      savingsGoal: data.monthlySavingsGoal,
      status: 'Actual',
    },
  ];

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              onClick={() => onNavigate('dashboard')}
              className="border-teal-200 text-teal-700 hover:bg-teal-50"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Volver
            </Button>
            <div>
              <h1 className="text-teal-900">Planificación y Escenarios</h1>
              <p className="text-slate-600">Proyección a 36 meses en diferentes contextos</p>
            </div>
          </div>
          <Button
            variant="outline"
            onClick={() => setShowHistory(!showHistory)}
            className="border-purple-200 text-purple-700 hover:bg-purple-50"
          >
            <History className="w-4 h-4 mr-2" />
            {showHistory ? 'Ocultar' : 'Ver'} Historial
          </Button>
        </div>

        {/* Historial */}
        {showHistory && (
          <Card className="border-purple-100">
            <CardHeader>
              <CardTitle className="text-purple-900">Historial de Evaluaciones</CardTitle>
              <CardDescription>Registro de todas tus proyecciones guardadas</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Escenario Seleccionado</TableHead>
                    <TableHead>Meta de Ahorro Mensual</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {evaluationHistory.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>{item.date}</TableCell>
                      <TableCell>
                        <Badge
                          className={
                            item.scenario === 'Optimista'
                              ? 'bg-green-100 text-green-900'
                              : item.scenario === 'Realista'
                              ? 'bg-teal-100 text-teal-900'
                              : 'bg-amber-100 text-amber-900'
                          }
                        >
                          {item.scenario}
                        </Badge>
                      </TableCell>
                      <TableCell>${item.savingsGoal.toLocaleString()}</TableCell>
                      <TableCell>
                        <Badge className="bg-blue-100 text-blue-900">{item.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Tabla comparativa */}
        <Card className="border-teal-100">
          <CardHeader>
            <CardTitle className="text-teal-900">Comparación de Escenarios - Ahorro Proyectado</CardTitle>
            <CardDescription>Cuánto podrías ahorrar en cada escenario</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Período</TableHead>
                  <TableHead className="text-green-700">Optimista</TableHead>
                  <TableHead className="text-teal-700">Realista</TableHead>
                  <TableHead className="text-amber-700">Pesimista</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {comparisonData.map((row, index) => (
                  <TableRow key={index}>
                    <TableCell>{row.period}</TableCell>
                    <TableCell className="text-green-900">
                      {formatCurrency(row.optimistic)}
                    </TableCell>
                    <TableCell className="text-teal-900">
                      {formatCurrency(row.realistic)}
                    </TableCell>
                    <TableCell className="text-amber-900">
                      {formatCurrency(row.pessimistic)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Gráfico principal - Ahorro */}
        <Card className="border-teal-100">
          <CardHeader>
            <CardTitle className="text-teal-900">Proyección de Ahorro a 36 Meses</CardTitle>
            <CardDescription>Compara cómo cambiaría tu ahorro en tres escenarios diferentes</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={combinedData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="month"
                    label={{ value: 'Meses', position: 'insideBottom', offset: -5 }}
                  />
                  <YAxis
                    label={{ value: 'Ahorro Acumulado ($)', angle: -90, position: 'insideLeft' }}
                    tickFormatter={formatCurrency}
                  />
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="Optimista"
                    stroke="#10b981"
                    strokeWidth={3}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="Realista"
                    stroke="#0d9488"
                    strokeWidth={3}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="Pesimista"
                    stroke="#f59e0b"
                    strokeWidth={3}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Gráfico de Deuda */}
        {data.hasDebts && combinedDebtData.length > 0 && (
          <Card className="border-red-100">
            <CardHeader>
              <CardTitle className="text-red-900">Proyección de Deuda a 36 Meses</CardTitle>
              <CardDescription>Cómo evoluciona tu deuda en cada escenario</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={combinedDebtData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="month"
                      label={{ value: 'Meses', position: 'insideBottom', offset: -5 }}
                    />
                    <YAxis
                      label={{ value: 'Deuda Pendiente ($)', angle: -90, position: 'insideLeft' }}
                      tickFormatter={formatCurrency}
                    />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="Optimista (pago +15%)"
                      stroke="#10b981"
                      strokeWidth={3}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="Realista"
                      stroke="#ef4444"
                      strokeWidth={3}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="Pesimista"
                      stroke="#f59e0b"
                      strokeWidth={3}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabs de explicación por escenario (UI intacta, datos desde BE) */}
        <Tabs defaultValue={data.projectionType || 'realistic'} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger
              value="optimistic"
              className="data-[state=active]:bg-green-100 data-[state=active]:text-green-900"
            >
              Optimista
            </TabsTrigger>
            <TabsTrigger
              value="realistic"
              className="data-[state=active]:bg-teal-100 data-[state=active]:text-teal-900"
            >
              Realista
            </TabsTrigger>
            <TabsTrigger
              value="pessimistic"
              className="data-[state=active]:bg-amber-100 data-[state=active]:text-amber-900"
            >
              Pesimista
            </TabsTrigger>
          </TabsList>

          {/* Optimista */}
          <TabsContent value="optimistic" className="space-y-4 mt-6">
            <Card className="border-green-200 bg-green-50">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-6 h-6 text-green-600" />
                  <CardTitle className="text-green-900">Escenario Optimista</CardTitle>
                </div>
                <CardDescription className="text-green-800">
                  ¿Qué pasaría si las cosas mejoran?
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-green-900">Variables Aplicadas:</h3>
                  <ul className="list-disc list-inside space-y-1 text-green-800 bg-white p-4 rounded-lg border border-green-200">
                    <li>Aumento de ingresos: +{(optimisticFactors.incomeIncrease * 100).toFixed(0)}%</li>
                    <li>
                      Reducción de gastos variables: -
                      {(optimisticFactors.expenseReduction * 100).toFixed(0)}%
                    </li>
                    <li>Incremento en pago de deudas: +15%</li>
                    <li>Sin emergencias financieras importantes</li>
                  </ul>
                </div>

                <Alert className="border-green-300 bg-white">
                  <Lightbulb className="h-5 w-5 text-green-600" />
                  <AlertDescription className="text-green-900 ml-2">
                    <strong>Implicaciones del Escenario Optimista:</strong>
                    <br />
                    En este escenario favorable, podrías ahorrar aproximadamente{' '}
                    <strong>{formatCurrency(optimistic36.ahorro)}</strong> en 36 meses. Esto
                    representa un ahorro de{' '}
                    <strong>
                      {formatCurrency(
                        optimistic36.ahorro / (baseScenario.length > 0 ? baseScenario.length : 1),
                      )}
                    </strong>{' '}
                    mensuales en promedio.
                    {data.hasDebts &&
                      ` Tu deuda se reduciría a ${formatCurrency(
                        optimistic36.deuda,
                      )} gracias al pago acelerado.`}
                    <br />
                    <br />
                    <strong>Cómo lograrlo:</strong> Busca oportunidades de aumentar ingresos
                    (ascenso, trabajo freelance), optimiza gastos comparando precios en servicios
                    básicos, y mantén un presupuesto estricto para evitar gastos innecesarios.
                  </AlertDescription>
                </Alert>

                {data.monthlySavingsGoal > 0 &&
                  optimistic36.ahorro >= data.monthlySavingsGoal * horizonMonths && (
                    <Alert className="border-green-300 bg-green-100">
                      <CheckCircle2 className="h-5 w-5 text-green-600" />
                      <AlertDescription className="text-green-900 ml-2">
                        ¡Excelente! En este escenario alcanzarías y superarías tu meta de ahorro.
                      </AlertDescription>
                    </Alert>
                  )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Realista */}
          <TabsContent value="realistic" className="space-y-4 mt-6">
            <Card className="border-teal-200 bg-teal-50">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Minus className="w-6 h-6 text-teal-600" />
                  <CardTitle className="text-teal-900">Escenario Realista (Base)</CardTitle>
                </div>
                <CardDescription className="text-teal-800">
                  Tu situación actual proyectada
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-teal-900">Variables Aplicadas:</h3>
                  <ul className="list-disc list-inside space-y-1 text-teal-800 bg-white p-4 rounded-lg border border-teal-200">
                    <li>Ingresos se mantienen estables</li>
                    <li>Gastos permanecen constantes</li>
                    <li>Pago de deudas según plan actual</li>
                    <li>Continúas con tus hábitos financieros actuales</li>
                  </ul>
                </div>

                <Alert className="border-teal-300 bg-white">
                  <Lightbulb className="h-5 w-5 text-teal-600" />
                  <AlertDescription className="text-teal-900 ml-2">
                    <strong>Implicaciones del Escenario Realista:</strong>
                    <br />
                    Con tu situación actual, podrías ahorrar{' '}
                    {formatCurrency(realistic36.ahorro)} en 36 meses, lo que representa{' '}
                    <strong>{formatCurrency(baseSavings)}</strong> mensuales.
                    {data.hasDebts &&
                      ` Al final de 3 años, tu deuda se reduciría a ${formatCurrency(
                        realistic36.deuda,
                      )}.`}
                    <br />
                    <br />
                    <strong>Este es el escenario más probable</strong> si mantienes tus patrones
                    actuales de ingresos y gastos sin cambios significativos. Es la base más
                    confiable para tu planificación financiera.
                    {baseSavings < data.monthlySavingsGoal && (
                      <>
                        <br />
                        <br />
                        <strong>Nota:</strong> Para alcanzar tu meta de ahorro de{' '}
                        {formatCurrency(data.monthlySavingsGoal)} mensuales, necesitarás hacer
                        ajustes en tus ingresos o gastos.
                      </>
                    )}
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Pesimista */}
          <TabsContent value="pessimistic" className="space-y-4 mt-6">
            <Card className="border-amber-200 bg-amber-50">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <TrendingDown className="w-6 h-6 text-amber-600" />
                  <CardTitle className="text-amber-900">Escenario Pesimista</CardTitle>
                </div>
                <CardDescription className="text-amber-800">
                  Prepárate para imprevistos
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-amber-900">Variables Aplicadas:</h3>
                  <ul className="list-disc list-inside space-y-1 text-amber-800 bg-white p-4 rounded-lg border border-amber-200">
                    <li>
                      Aumento de gastos imprevistos:{' '}
                      {(pessimisticFactors.expenseIncrease * 100).toFixed(0)}%
                    </li>
                    <li>Ingresos se mantienen constantes</li>
                    <li>Emergencias médicas, reparaciones del hogar, etc.</li>
                    <li>Sin cambios en deudas o compromisos fijos</li>
                  </ul>
                </div>

                <Alert className="border-amber-300 bg-white">
                  <AlertCircle className="h-5 w-5 text-amber-600" />
                  <AlertDescription className="text-amber-900 ml-2">
                    <strong>Implicaciones del Escenario Pesimista:</strong>
                    <br />
                    Con gastos adicionales imprevistos, podrías ahorrar{' '}
                    {formatCurrency(pessimistic36.ahorro)} en 36 meses, significativamente menos
                    que en el escenario base.
                    {data.hasDebts &&
                      ` Tu deuda seguiría siendo de ${formatCurrency(pessimistic36.deuda)}.`}
                    <br />
                    <br />
                    <strong>Por qué es importante:</strong> Este escenario muestra la importancia de
                    tener un fondo de emergencia. Los gastos imprevistos son inevitables
                    (reparaciones del auto, problemas de salud, desperfectos en el hogar).
                    <br />
                    <br />
                    <strong>Recomendación:</strong> Destina al menos 3 meses de gastos básicos
                    (aproximadamente {formatCurrency(totalExpenses * 3)}) a un fondo de emergencia
                    antes de enfocarte en otras metas de ahorro.
                  </AlertDescription>
                </Alert>

                {pessimistic36.ahorro < data.monthlySavingsGoal * 12 && (
                  <Alert className="border-red-200 bg-red-50">
                    <AlertCircle className="h-5 w-5 text-red-600" />
                    <AlertDescription className="text-red-900 ml-2">
                      En este escenario, no alcanzarías tu meta de ahorro al primer año. Es crucial
                      construir un colchón financiero para protegerte.
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Recomendaciones finales (sin cambios, solo UI) */}
        <Card className="border-purple-100 bg-gradient-to-br from-purple-50 to-blue-50">
          <CardHeader>
            <CardTitle className="text-purple-900">Pasos Concretos para Mejorar tu Situación</CardTitle>
            <CardDescription>Acciones que puedes tomar hoy mismo</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-lg border border-purple-200">
                <h3 className="text-purple-900 mb-3">Para Aumentar Ingresos:</h3>
                <ul className="space-y-2 text-slate-700">
                  <li className="flex items-start gap-2">
                    <span className="text-purple-600 mt-1">•</span>
                    <span>Desarrollar nuevas habilidades o certificaciones en tu área</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-purple-600 mt-1">•</span>
                    <span>Buscar oportunidades de trabajo freelance o proyectos independientes</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-purple-600 mt-1">•</span>
                    <span>Negociar un aumento basado en tus logros y el mercado</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-purple-600 mt-1">•</span>
                    <span>Explorar fuentes de ingreso pasivo (rentas, inversiones)</span>
                  </li>
                </ul>
              </div>
              <div className="bg-white p-4 rounded-lg border border-blue-200">
                <h3 className="text-blue-900 mb-3">Para Reducir Gastos:</h3>
                <ul className="space-y-2 text-slate-700">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 mt-1">•</span>
                    <span>Revisar y cancelar suscripciones que no utilizas regularmente</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 mt-1">•</span>
                    <span>Comparar precios en seguros y servicios básicos anualmente</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 mt-1">•</span>
                    <span>Planificar comidas semanalmente y reducir gastos en restaurantes</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600 mt-1">•</span>
                    <span>Usar transporte público o compartir viajes cuando sea posible</span>
                  </li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
