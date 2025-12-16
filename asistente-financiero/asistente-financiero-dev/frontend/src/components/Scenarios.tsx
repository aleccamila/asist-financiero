import { useEffect, useMemo, useState } from 'react';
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

// Historial desde backend (projection_scenarios)
interface ProjectionHistoryItem {
  id: number;
  date: string; // ISO
  scenario: 'optimistic' | 'realistic' | 'pessimistic';
  name?: string | null;
  description?: string | null;
  horizonMonths?: number | null;
  input_payload?: Record<string, any>;
  output_projection?: Record<string, any>;
}

interface ProjectionHistoryResponse {
  items: ProjectionHistoryItem[];
  has_more: boolean;
  next_cursor: number | null;
}

interface ScenariosProps {
  data: WizardData;
  diagnostico: DiagnosticoResponse;
  onNavigate: (view: View) => void;
}

//const API_BASE = (import.meta as any).env?.VITE_API_BASE_URL ?? 'http://localhost:8000';
const API_BASE = import.meta.env.VITE_API_URL ?? "";

export function Scenarios({ data, diagnostico, onNavigate }: ScenariosProps) {
  const [showHistory, setShowHistory] = useState(false);

  const [projectionHistory, setProjectionHistory] = useState<ProjectionHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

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

  const scenarioLabel = (s: ProjectionHistoryItem['scenario']) =>
    s === 'optimistic' ? 'Optimista' : s === 'realistic' ? 'Realista' : 'Pesimista';

  // RUT (se usa para buscar el historial)
  const rut = (data as any)?.rut as string | undefined;

  async function loadProjectionHistory() {
    if (!rut) {
      setHistoryError('No hay RUT disponible en el frontend para cargar el historial.');
      return;
    }

    setLoadingHistory(true);
    setHistoryError(null);

    try {
      // OJO: tu backend expone /by-rut/... (según tu curl), NO /users/by-rut/...
      /*
      const url = `${API_BASE}/by-rut/${encodeURIComponent(
        rut,
      )}/projection-scenarios?limit=50&include_payload=true`;
      */
      const url = `${API_BASE}/api/by-rut/${encodeURIComponent(
        rut,
      )}/projection-scenarios?limit=50&include_payload=true`;
      const res = await fetch(url, {
        headers: { accept: 'application/json' },
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}. ${text ? `Body: ${text.slice(0, 200)}...` : ''}`);
      }

      const json = (await res.json()) as ProjectionHistoryResponse;
      setProjectionHistory(json.items);
    } catch (e: any) {
      setHistoryError(e?.message ?? 'Error al cargar historial');
    } finally {
      setLoadingHistory(false);
    }
  }

  // Helper para evitar índices fuera de rango
  const getPoint = (arr: ScenarioPoint[], index: number): ScenarioPoint => {
    if (!arr || arr.length === 0) return { month: index, ahorro: 0, deuda: 0 };
    const safeIndex = Math.min(index, arr.length - 1);
    return arr[safeIndex];
  };

  const horizonMonths = 36;
  const optimistic36 = getPoint(optimisticScenario, horizonMonths);
  const realistic36 = getPoint(baseScenario, horizonMonths);
  const pessimistic36 = getPoint(pessimisticScenario, horizonMonths);

  // Datos combinados para gráfico de ahorro
  const combinedData = useMemo(
    () =>
      baseScenario.map((basePoint, index) => ({
        month: basePoint.month,
        Optimista: optimisticScenario[index]?.ahorro ?? 0,
        Realista: basePoint.ahorro,
        Pesimista: pessimisticScenario[index]?.ahorro ?? 0,
      })),
    [baseScenario, optimisticScenario, pessimisticScenario],
  );

  // Datos combinados para gráfico de deuda
  const combinedDebtData = useMemo(
    () =>
      (data as any).hasDebts && baseScenario.length > 0
        ? baseScenario.map((basePoint, index) => ({
            month: basePoint.month,
            'Optimista (pago +15%)': optimisticScenario[index]?.deuda ?? 0,
            Realista: basePoint.deuda,
            Pesimista: pessimisticScenario[index]?.deuda ?? 0,
          }))
        : [],
    [data, baseScenario, optimisticScenario, pessimisticScenario],
  );

  // Tabla comparativa (6, 12, 24, 36 meses)
  const comparisonData = useMemo(
    () =>
      [6, 12, 24, 36].map(period => ({
        period: `${period} meses`,
        optimistic: getPoint(optimisticScenario, period).ahorro,
        realistic: getPoint(baseScenario, period).ahorro,
        pessimistic: getPoint(pessimisticScenario, period).ahorro,
      })),
    [optimisticScenario, baseScenario, pessimisticScenario],
  );

  // Si abre historial, carga una vez
  useEffect(() => {
    if (showHistory && projectionHistory.length === 0 && !loadingHistory && !historyError) {
      loadProjectionHistory();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHistory]);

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
            onClick={() => {
              const next = !showHistory;
              setShowHistory(next);
              if (next && projectionHistory.length === 0 && !loadingHistory) loadProjectionHistory();
            }}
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
              {rut ? (
                <div className="mb-4 text-sm text-slate-600">
                  Buscando por RUT: <span className="font-medium text-slate-800">{rut}</span>
                </div>
              ) : (
                <Alert className="border-amber-200 bg-amber-50 mb-4">
                  <AlertCircle className="h-5 w-5 text-amber-600" />
                  <AlertDescription className="text-amber-900 ml-2">
                    No se encontró <strong>rut</strong> en el frontend. No se puede cargar historial.
                  </AlertDescription>
                </Alert>
              )}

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
                  {loadingHistory && (
                    <TableRow>
                      <TableCell colSpan={4}>Cargando historial…</TableCell>
                    </TableRow>
                  )}

                  {historyError && !loadingHistory && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-red-700">
                        No se pudo cargar el historial: {historyError}
                      </TableCell>
                    </TableRow>
                  )}

                  {!loadingHistory && !historyError && projectionHistory.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4}>Aún no hay proyecciones guardadas.</TableCell>
                    </TableRow>
                  )}

                  {!loadingHistory &&
                    !historyError &&
                    projectionHistory.map(item => {
                      const label = scenarioLabel(item.scenario);
                      // toma goal desde input_payload si viene, si no usa monthlySavingsGoal
                      const goal =
                        (item.input_payload?.monthlySavingsGoal as number | undefined) ??
                        item.monthlySavingsGoal ??
                        0;

                      return (
                        <TableRow key={item.id}>
                          <TableCell>{new Date(item.date).toLocaleDateString()}</TableCell>

                          <TableCell>
                            <Badge
                              className={
                                label === 'Optimista'
                                  ? 'bg-green-100 text-green-900'
                                  : label === 'Realista'
                                  ? 'bg-teal-100 text-teal-900'
                                  : 'bg-amber-100 text-amber-900'
                              }
                            >
                              {label}
                            </Badge>
                          </TableCell>

                          <TableCell>${Math.round(goal).toLocaleString()}</TableCell>

                          <TableCell>
                            <Badge className="bg-blue-100 text-blue-900">Guardado</Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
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
                    <TableCell className="text-green-900">{formatCurrency(row.optimistic)}</TableCell>
                    <TableCell className="text-teal-900">{formatCurrency(row.realistic)}</TableCell>
                    <TableCell className="text-amber-900">{formatCurrency(row.pessimistic)}</TableCell>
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
                  <XAxis dataKey="month" label={{ value: 'Meses', position: 'insideBottom', offset: -5 }} />
                  <YAxis
                    label={{ value: 'Ahorro Acumulado ($)', angle: -90, position: 'insideLeft' }}
                    tickFormatter={formatCurrency}
                  />
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                  <Legend />
                  <Line type="monotone" dataKey="Optimista" stroke="#10b981" strokeWidth={3} dot={false} />
                  <Line type="monotone" dataKey="Realista" stroke="#0d9488" strokeWidth={3} dot={false} />
                  <Line type="monotone" dataKey="Pesimista" stroke="#f59e0b" strokeWidth={3} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Gráfico de Deuda */}
        {(data as any).hasDebts && combinedDebtData.length > 0 && (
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
                    <XAxis dataKey="month" label={{ value: 'Meses', position: 'insideBottom', offset: -5 }} />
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
                    <Line type="monotone" dataKey="Realista" stroke="#ef4444" strokeWidth={3} dot={false} />
                    <Line type="monotone" dataKey="Pesimista" stroke="#f59e0b" strokeWidth={3} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tabs de explicación por escenario */}
        <Tabs defaultValue={(data as any).projectionType || 'realistic'} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="optimistic" className="data-[state=active]:bg-green-100 data-[state=active]:text-green-900">
              Optimista
            </TabsTrigger>
            <TabsTrigger value="realistic" className="data-[state=active]:bg-teal-100 data-[state=active]:text-teal-900">
              Realista
            </TabsTrigger>
            <TabsTrigger value="pessimistic" className="data-[state=active]:bg-amber-100 data-[state=active]:text-amber-900">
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
                <CardDescription className="text-green-800">¿Qué pasaría si las cosas mejoran?</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-green-900">Variables Aplicadas:</h3>
                  <ul className="list-disc list-inside space-y-1 text-green-800 bg-white p-4 rounded-lg border border-green-200">
                    <li>Aumento de ingresos: +{(optimisticFactors.incomeIncrease * 100).toFixed(0)}%</li>
                    <li>Reducción de gastos variables: -{(optimisticFactors.expenseReduction * 100).toFixed(0)}%</li>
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
                    <strong>{formatCurrency(optimistic36.ahorro)}</strong> en 36 meses.
                    {((data as any).hasDebts as boolean) &&
                      ` Tu deuda se reduciría a ${formatCurrency(optimistic36.deuda)} gracias al pago acelerado.`}
                    <br />
                    <br />
                    <strong>Cómo lograrlo:</strong> busca aumentar ingresos y optimizar gastos manteniendo un presupuesto.
                  </AlertDescription>
                </Alert>

                {(data as any).monthlySavingsGoal > 0 &&
                  optimistic36.ahorro >= (data as any).monthlySavingsGoal * horizonMonths && (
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
                <CardDescription className="text-teal-800">Tu situación actual proyectada</CardDescription>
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
                    Con tu situación actual, podrías ahorrar {formatCurrency(realistic36.ahorro)} en 36 meses.
                    {((data as any).hasDebts as boolean) &&
                      ` Al final de 3 años, tu deuda se reduciría a ${formatCurrency(realistic36.deuda)}.`}
                    <br />
                    <br />
                    <strong>Este es el escenario más probable</strong> si mantienes ingresos y gastos estables.
                    {baseSavings < (data as any).monthlySavingsGoal && (
                      <>
                        <br />
                        <br />
                        <strong>Nota:</strong> Para alcanzar tu meta de ahorro mensual, necesitarás ajustar ingresos o gastos.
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
                <CardDescription className="text-amber-800">Prepárate para imprevistos</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <h3 className="text-amber-900">Variables Aplicadas:</h3>
                  <ul className="list-disc list-inside space-y-1 text-amber-800 bg-white p-4 rounded-lg border border-amber-200">
                    <li>Aumento de gastos imprevistos: {(pessimisticFactors.expenseIncrease * 100).toFixed(0)}%</li>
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
                    Con gastos adicionales imprevistos, podrías ahorrar {formatCurrency(pessimistic36.ahorro)} en 36 meses.
                    {((data as any).hasDebts as boolean) &&
                      ` Tu deuda seguiría siendo de ${formatCurrency(pessimistic36.deuda)}.`}
                    <br />
                    <br />
                    <strong>Recomendación:</strong> construye un fondo de emergencia de ~3 meses de gastos (aprox.{' '}
                    {formatCurrency(totalExpenses * 3)}).
                  </AlertDescription>
                </Alert>

                {pessimistic36.ahorro < (data as any).monthlySavingsGoal * 12 && (
                  <Alert className="border-red-200 bg-red-50">
                    <AlertCircle className="h-5 w-5 text-red-600" />
                    <AlertDescription className="text-red-900 ml-2">
                      En este escenario, no alcanzarías tu meta de ahorro al primer año. Es crucial construir un colchón financiero.
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Recomendaciones finales */}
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
        {/* Feedback / Encuesta */}
        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="text-slate-900">¿Nos ayudas con tu feedback?</CardTitle>
            <CardDescription>
              Es una encuesta corta (1–2 min). Tu respuesta ayuda a mejorar el prototipo.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="text-sm text-slate-600">
              Al abrir la encuesta, se abrirá en una nueva pestaña y podrás volver aquí sin perder tu avance.
            </div>

            <a
              href="https://forms.gle/scKaK6qozY9Txw3s7"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0"
            >
              <Button className="bg-indigo-600 hover:bg-indigo-700 text-white">
                📝 Responder encuesta
              </Button>
            </a>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
