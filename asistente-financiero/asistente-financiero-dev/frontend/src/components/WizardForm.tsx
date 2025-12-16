import { useState } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Progress } from './ui/progress';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Alert, AlertDescription } from './ui/alert';
import { WizardData } from '../App';
import { ChevronLeft, ChevronRight, CheckCircle2, XCircle, Info } from 'lucide-react';
import { toast } from 'sonner@2.0.3';

const TOTAL_STEPS = 7;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

// Tipos de respuesta del backend para el diagnóstico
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

interface WizardFormProps {
  // ahora también entrega el diagnóstico generado por el backend
  onComplete: (data: WizardData, diagnostico: DiagnosticoResponse) => void;
  onBack: () => void;
}

export function WizardForm({ onComplete, onBack }: WizardFormProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState<WizardData>({
    financialKnowledge: '',
    rut: '',
    name: '',
    age: '',
    occupation: '',
    monthlyIncome: 0,
    additionalIncome: 0,
    housing: 0,
    utilities: 0,
    food: 0,
    transportation: 0,
    insurance: 0,
    otherExpenses: 0,
    hasDebts: false,
    debtTotalAmount: 0,
    debtMonthlyPayment: 0,
    monthlySavingsGoal: 0,
    projectionType: '',
  });

  const updateFormData = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const validateRUT = (rut: string): boolean => {
    const rutPattern = /^[0-9]{7,8}-[0-9Kk]$/;
    return rutPattern.test(rut);
  };

  const validateStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};

    switch (step) {
      case 1:
        if (!formData.financialKnowledge) {
          newErrors.financialKnowledge = 'Por favor selecciona tu nivel de conocimiento';
        }
        break;
      case 2:
        if (!formData.rut) {
          newErrors.rut = 'Por favor ingresa tu RUT';
        } else if (!validateRUT(formData.rut)) {
          newErrors.rut = 'El formato del RUT debe ser: 12345678-9';
        }
        if (!formData.name || formData.name.trim().length < 3) {
          newErrors.name = 'Por favor ingresa tu nombre completo';
        }
        if (!formData.age) {
          newErrors.age = 'Por favor selecciona tu rango de edad';
        }
        if (!formData.occupation || formData.occupation.trim().length < 2) {
          newErrors.occupation = 'Por favor ingresa tu ocupación';
        }
        break;
      case 3:
        if (formData.monthlyIncome <= 0) {
          newErrors.monthlyIncome = 'El ingreso mensual debe ser mayor a cero';
        }
        if (formData.additionalIncome < 0) {
          newErrors.additionalIncome = 'El monto no puede ser negativo';
        }
        break;
      case 4:
        if (formData.housing < 0) newErrors.housing = 'El monto no puede ser negativo';
        if (formData.utilities < 0) newErrors.utilities = 'El monto no puede ser negativo';
        if (formData.food < 0) newErrors.food = 'El monto no puede ser negativo';
        if (formData.transportation < 0) newErrors.transportation = 'El monto no puede ser negativo';
        if (formData.insurance < 0) newErrors.insurance = 'El monto no puede ser negativo';
        if (formData.otherExpenses < 0) newErrors.otherExpenses = 'El monto no puede ser negativo';

        const totalIncome = formData.monthlyIncome + formData.additionalIncome;
        const totalExpenses =
          formData.housing +
          formData.utilities +
          formData.food +
          formData.transportation +
          formData.insurance +
          formData.otherExpenses;

        if (totalExpenses > totalIncome * 1.5) {
          newErrors.housing =
            'Tus gastos son muy altos comparados con tus ingresos. Por favor revisa los montos ingresados.';
        }
        break;
      case 5:
        if (formData.hasDebts) {
          if (formData.debtTotalAmount <= 0) {
            newErrors.debtTotalAmount = 'Por favor ingresa el monto total de tu deuda';
          }
          if (formData.debtMonthlyPayment <= 0) {
            newErrors.debtMonthlyPayment = 'Por favor ingresa el pago mensual de tu deuda';
          }
          if (formData.debtMonthlyPayment > formData.debtTotalAmount) {
            newErrors.debtMonthlyPayment = 'El pago mensual no puede ser mayor al total de la deuda';
          }
        }
        break;
      case 6:
        if (formData.monthlySavingsGoal <= 0) {
          newErrors.monthlySavingsGoal = 'Por favor ingresa cuánto deseas ahorrar mensualmente';
        }
        const totalInc = formData.monthlyIncome + formData.additionalIncome;
        const totalExp =
          formData.housing +
          formData.utilities +
          formData.food +
          formData.transportation +
          formData.insurance +
          formData.otherExpenses +
          (formData.hasDebts ? formData.debtMonthlyPayment : 0);
        const availableForSavings = totalInc - totalExp;

        if (formData.monthlySavingsGoal > availableForSavings * 1.2) {
          newErrors.monthlySavingsGoal = `Tu meta de ahorro supera significativamente tu capacidad actual (disponible: $${Math.max(
            0,
            availableForSavings
          ).toFixed(0)}). Ajusta el monto o revisa tus gastos.`;
        }
        break;
      case 7:
        if (!formData.projectionType) {
          newErrors.projectionType = 'Por favor selecciona el tipo de proyección';
        }
        break;
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      toast.error('Error de Validación (Código 422)', {
        description: 'Por favor completa todos los campos requeridos correctamente.',
        icon: <XCircle className="w-5 h-5 text-red-500" />,
      });
      return false;
    }

    return true;
  };

  const handleNext = async () => {
    if (!validateStep(currentStep) || isSubmitting) return;

    // Pasos intermedios: solo avanzar
    if (currentStep < TOTAL_STEPS) {
      setCurrentStep(prev => prev + 1);
      return;
    }

    // Último paso: llamar al backend y generar diagnóstico
    try {
      setIsSubmitting(true);
      //const url = `${API_BASE_URL}/analisis/diagnostico`
      const url = `${API_BASE_URL}/api/analisis/diagnostico`
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        throw new Error(`Error ${res.status} al generar diagnóstico`);
      }

      const diagnostico: DiagnosticoResponse = await res.json();

      toast.success('¡Perfil Completado! (Código 201)', {
        description: 'Tu información ha sido procesada exitosamente. Generando tu plan financiero personalizado...',
        icon: <CheckCircle2 className="w-5 h-5 text-green-500" />,
      });

      onComplete(formData, diagnostico);
    } catch (err: any) {
      console.error(err);
      toast.error('Error al generar el diagnóstico (Código 500)', {
        description:
          err?.message || 'Ocurrió un problema al comunicarse con el servidor. Intenta nuevamente en unos momentos.',
        icon: <XCircle className="w-5 h-5 text-red-500" />,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    } else {
      onBack();
    }
  };

  const progress = (currentStep / TOTAL_STEPS) * 100;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8">
      <div className="max-w-3xl w-full space-y-6">
        {/* Progress Header */}
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-teal-700">
              Paso {currentStep} de {TOTAL_STEPS}
            </span>
            <span className="text-slate-500">{Math.round(progress)}% completado</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        {/* Form Card */}
        <Card className="border-teal-100 shadow-lg">
          <CardHeader className="bg-gradient-to-r from-teal-50 to-blue-50 border-b border-teal-100">
            <CardTitle className="text-teal-900">{getStepTitle(currentStep)}</CardTitle>
            <CardDescription>{getStepDescription(currentStep)}</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            {renderStepContent(currentStep, formData, updateFormData, errors)}
          </CardContent>
        </Card>

        {/* Navigation */}
        <div className="flex justify-between gap-4">
          <Button
            variant="outline"
            onClick={handlePrevious}
            className="border-teal-200 text-teal-700 hover:bg-teal-50"
            disabled={isSubmitting}
          >
            <ChevronLeft className="w-4 h-4 mr-2" />
            {currentStep === 1 ? 'Volver' : 'Anterior'}
          </Button>
          <Button
            onClick={handleNext}
            className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white"
            disabled={isSubmitting}
          >
            {currentStep === TOTAL_STEPS
              ? isSubmitting
                ? 'Generando asesoría...'
                : 'Generar Asesoría Personalizada'
              : 'Siguiente'}
            {currentStep !== TOTAL_STEPS && <ChevronRight className="w-4 h-4 ml-2" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

function getStepTitle(step: number): string {
  const titles = [
    'Conocimiento Financiero',
    'Perfil Personal',
    'Ingresos Mensuales',
    'Gastos Mensuales',
    'Información de Deudas',
    'Meta de Ahorro',
    'Tipo de Proyección',
  ];
  return titles[step - 1];
}

function getStepDescription(step: number): string {
  const descriptions = [
    '¿Cuánto sabes sobre finanzas personales?',
    'Cuéntanos un poco sobre ti',
    'Registra todos tus ingresos mensuales',
    'Detalla tus gastos mensuales regulares',
    '¿Tienes deudas actualmente?',
    '¿Cuánto deseas ahorrar cada mes?',
    'Selecciona el tipo de proyección que deseas visualizar',
  ];
  return descriptions[step - 1];
}


function renderStepContent(
  step: number,
  formData: WizardData,
  updateFormData: (field: string, value: any) => void,
  errors: Record<string, string>
) {
  switch (step) {
    case 1:
      return (
        <div className="space-y-4">
          <Label>Selecciona tu nivel de conocimiento financiero:</Label>
          <RadioGroup
            value={formData.financialKnowledge}
            onValueChange={(value) => updateFormData('financialKnowledge', value)}
            className="space-y-3"
          >
            <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-slate-50 cursor-pointer">
              <RadioGroupItem value="1" id="beginner" className="mt-1" />
              <Label htmlFor="beginner" className="cursor-pointer flex-1">
                <div>Principiante - Estoy comenzando a aprender</div>
                <p className="text-slate-500">No tengo mucha experiencia manejando dinero. Me cuesta generar ahorros.</p>
              </Label>
            </div>
            <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-slate-50 cursor-pointer">
              <RadioGroupItem value="2" id="intermediate" className="mt-1" />
              <Label htmlFor="intermediate" className="cursor-pointer flex-1">
                <div>Intermedio - Tengo conocimientos básicos</div>
                <p className="text-slate-500">Entiendo como funcionan mis productos financieros, pero me gustaría más apoyo en mi planificación financiera. Logro mis metas de ahorro sin mayor problema.</p>
              </Label>
            </div>
            <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-slate-50 cursor-pointer">
              <RadioGroupItem value="3" id="advanced" className="mt-1" />
              <Label htmlFor="advanced" className="cursor-pointer flex-1">
                <div>Avanzado - Manejo bien mis finanzas</div>
                <p className="text-slate-500">Tengo experiencia con inversiones y planificación pero de igual forma quisiera evaluar mi estado financiero</p>
              </Label>
            </div>
          </RadioGroup>
          {errors.financialKnowledge && (
            <Alert className="border-red-200 bg-red-50">
              <XCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800 ml-2">{errors.financialKnowledge}</AlertDescription>
            </Alert>
          )}
        </div>
      );

    case 2:
      return (
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="rut">RUT (ID de Usuario)</Label>
            <Input
              id="rut"
              placeholder="12345678-9"
              value={formData.rut}
              onChange={(e) => updateFormData('rut', e.target.value)}
              className={errors.rut ? 'border-red-500' : ''}
            />
            <p className="text-slate-500">Formato: 12345678-9</p>
            {errors.rut && (
              <p className="text-red-600">{errors.rut}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Nombre Completo</Label>
            <Input
              id="name"
              placeholder="Ej: Juan Pérez González"
              value={formData.name}
              onChange={(e) => updateFormData('name', e.target.value)}
              className={errors.name ? 'border-red-500' : ''}
            />
            {errors.name && (
              <p className="text-red-600">{errors.name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="age">Rango de Edad</Label>
            <Select value={formData.age} onValueChange={(value) => updateFormData('age', value)}>
              <SelectTrigger id="age" className={errors.age ? 'border-red-500' : ''}>
                <SelectValue placeholder="Selecciona tu edad" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="18-25">18-25 años</SelectItem>
                <SelectItem value="26-35">26-35 años</SelectItem>
                <SelectItem value="36-45">36-45 años</SelectItem>
                <SelectItem value="46-55">46-55 años</SelectItem>
                <SelectItem value="56+">56+ años</SelectItem>
              </SelectContent>
            </Select>
            {errors.age && (
              <p className="text-red-600">{errors.age}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="occupation">Ocupación</Label>
            <Input
              id="occupation"
              placeholder="Ej: Empleado, Estudiante, Emprendedor..."
              value={formData.occupation}
              onChange={(e) => updateFormData('occupation', e.target.value)}
              className={errors.occupation ? 'border-red-500' : ''}
            />
            {errors.occupation && (
              <p className="text-red-600">{errors.occupation}</p>
            )}
          </div>
        </div>
      );

    case 3:
      return (
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="monthlyIncome">Ingreso Mensual Principal (Neto)</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
              <Input
                id="monthlyIncome"
                type="number"
                placeholder="0"
                className={`pl-8 ${errors.monthlyIncome ? 'border-red-500' : ''}`}
                value={formData.monthlyIncome || ''}
                onChange={(e) => updateFormData('monthlyIncome', parseFloat(e.target.value) || 0)}
              />
            </div>
            <p className="text-slate-500">Tu sueldo, salario o ingreso regular mensual después de impuestos</p>
            {errors.monthlyIncome && (
              <Alert className="border-red-200 bg-red-50">
                <XCircle className="h-4 w-4 text-red-600" />
                <AlertDescription className="text-red-800 ml-2">{errors.monthlyIncome}</AlertDescription>
              </Alert>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="additionalIncome">Ingresos Adicionales (Opcional)</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
              <Input
                id="additionalIncome"
                type="number"
                placeholder="0"
                className={`pl-8 ${errors.additionalIncome ? 'border-red-500' : ''}`}
                value={formData.additionalIncome || ''}
                onChange={(e) => updateFormData('additionalIncome', parseFloat(e.target.value) || 0)}
              />
            </div>
            <p className="text-slate-500">Trabajos extras, rentas, comisiones, etc.</p>
            {errors.additionalIncome && (
              <p className="text-red-600">{errors.additionalIncome}</p>
            )}
          </div>

          <Alert className="border-blue-200 bg-blue-50">
            <Info className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-900 ml-2">
              <strong>Total de Ingresos Mensuales:</strong> ${(formData.monthlyIncome + formData.additionalIncome).toLocaleString()}
            </AlertDescription>
          </Alert>
        </div>
      );

    case 4:
      const totalExpenses = formData.housing + formData.utilities + formData.food + 
                           formData.transportation + formData.insurance + formData.otherExpenses;
      return (
        <div className="space-y-6">
          <Alert className="border-blue-200 bg-blue-50">
            <Info className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-900 ml-2">
              Ingresa tus gastos mensuales promedio. Estos datos nos ayudarán a calcular tu capacidad de ahorro.
            </AlertDescription>
          </Alert>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="housing">Vivienda (Alquiler/Hipoteca)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <Input
                  id="housing"
                  type="number"
                  placeholder="0"
                  className="pl-8"
                  value={formData.housing || ''}
                  onChange={(e) => updateFormData('housing', parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="utilities">Servicios de Vivienda</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <Input
                  id="utilities"
                  type="number"
                  placeholder="0"
                  className="pl-8"
                  value={formData.utilities || ''}
                  onChange={(e) => updateFormData('utilities', parseFloat(e.target.value) || 0)}
                />
              </div>
              <p className="text-slate-500">Luz, agua, gas, internet</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="food">Alimentación</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <Input
                  id="food"
                  type="number"
                  placeholder="0"
                  className="pl-8"
                  value={formData.food || ''}
                  onChange={(e) => updateFormData('food', parseFloat(e.target.value) || 0)}
                />
              </div>
              <p className="text-slate-500">Mercado y comidas</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="transportation">Transporte</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <Input
                  id="transportation"
                  type="number"
                  placeholder="0"
                  className="pl-8"
                  value={formData.transportation || ''}
                  onChange={(e) => updateFormData('transportation', parseFloat(e.target.value) || 0)}
                />
              </div>
              <p className="text-slate-500">Combustible, pasajes, etc.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="insurance">Seguros</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <Input
                  id="insurance"
                  type="number"
                  placeholder="0"
                  className="pl-8"
                  value={formData.insurance || ''}
                  onChange={(e) => updateFormData('insurance', parseFloat(e.target.value) || 0)}
                />
              </div>
              <p className="text-slate-500">Salud, auto, vida, etc.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="otherExpenses">Otros Gastos</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                <Input
                  id="otherExpenses"
                  type="number"
                  placeholder="0"
                  className="pl-8"
                  value={formData.otherExpenses || ''}
                  onChange={(e) => updateFormData('otherExpenses', parseFloat(e.target.value) || 0)}
                />
              </div>
              <p className="text-slate-500">Entretenimiento, suscripciones</p>
            </div>
          </div>

          {errors.housing && (
            <Alert className="border-red-200 bg-red-50">
              <XCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800 ml-2">{errors.housing}</AlertDescription>
            </Alert>
          )}

          <Alert className="border-teal-200 bg-teal-50">
            <Info className="h-4 w-4 text-teal-600" />
            <AlertDescription className="text-teal-900 ml-2">
              <strong>Total de Gastos Mensuales:</strong> ${totalExpenses.toLocaleString()}
            </AlertDescription>
          </Alert>
        </div>
      );

    case 5:
      return (
        <div className="space-y-6">
          <Label>¿Tienes deudas actualmente?</Label>
          <RadioGroup
            value={formData.hasDebts ? 'yes' : 'no'}
            onValueChange={(value) => updateFormData('hasDebts', value === 'yes')}
            className="space-y-3"
          >
            <div className="flex items-center space-x-3 p-4 border rounded-lg hover:bg-slate-50 cursor-pointer">
              <RadioGroupItem value="yes" id="hasDebts-yes" />
              <Label htmlFor="hasDebts-yes" className="cursor-pointer flex-1">
                Sí, tengo deudas
              </Label>
            </div>
            <div className="flex items-center space-x-3 p-4 border rounded-lg hover:bg-slate-50 cursor-pointer">
              <RadioGroupItem value="no" id="hasDebts-no" />
              <Label htmlFor="hasDebts-no" className="cursor-pointer flex-1">
                No, no tengo deudas
              </Label>
            </div>
          </RadioGroup>

          {formData.hasDebts ? (
            <div className="space-y-6 mt-6 p-4 border border-amber-200 rounded-lg bg-amber-50/50">
              <div className="space-y-2">
                <Label htmlFor="debtTotalAmount">Monto Total de Deudas (Saldo Pendiente)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                  <Input
                    id="debtTotalAmount"
                    type="number"
                    placeholder="0"
                    className={`pl-8 ${errors.debtTotalAmount ? 'border-red-500' : ''}`}
                    value={formData.debtTotalAmount || ''}
                    onChange={(e) => updateFormData('debtTotalAmount', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <p className="text-slate-600">Suma total de todas tus deudas (para proyección a largo plazo)</p>
                {errors.debtTotalAmount && (
                  <p className="text-red-600">{errors.debtTotalAmount}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="debtMonthlyPayment">Pago Mensual de Deudas (Cuota Mensual)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                  <Input
                    id="debtMonthlyPayment"
                    type="number"
                    placeholder="0"
                    className={`pl-8 ${errors.debtMonthlyPayment ? 'border-red-500' : ''}`}
                    value={formData.debtMonthlyPayment || ''}
                    onChange={(e) => updateFormData('debtMonthlyPayment', parseFloat(e.target.value) || 0)}
                  />
                </div>
                <p className="text-slate-600">Cuánto pagas mensualmente por todas tus deudas</p>
                {errors.debtMonthlyPayment && (
                  <p className="text-red-600">{errors.debtMonthlyPayment}</p>
                )}
              </div>

              {formData.debtTotalAmount > 0 && formData.debtMonthlyPayment > 0 && (
                <Alert className="border-blue-200 bg-blue-50">
                  <Info className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-blue-900 ml-2">
                    <strong>Plazo Estimado:</strong> {Math.ceil(formData.debtTotalAmount / formData.debtMonthlyPayment)} meses para pagar toda tu deuda (aproximado)
                  </AlertDescription>
                </Alert>
              )}
            </div>
          ) : (
            <Alert className="border-green-200 bg-green-50">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800 ml-2">
                ¡Excelente! No tener deudas te da más libertad financiera. Continuemos con tus metas de ahorro.
              </AlertDescription>
            </Alert>
          )}
        </div>
      );

    case 6:
      const totalIncome = formData.monthlyIncome + formData.additionalIncome;
      const totalExpenses2 = formData.housing + formData.utilities + formData.food + 
                            formData.transportation + formData.insurance + formData.otherExpenses +
                            (formData.hasDebts ? formData.debtMonthlyPayment : 0);
      const availableForSavings = Math.max(0, totalIncome - totalExpenses2);
      const savingsRate = totalIncome > 0 ? (formData.monthlySavingsGoal / totalIncome) * 100 : 0;

      return (
        <div className="space-y-6">
          <Alert className="border-blue-200 bg-blue-50">
            <Info className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-900 ml-2">
              Según tus ingresos y gastos actuales, tienes una capacidad de ahorro de <strong>${availableForSavings.toLocaleString()}</strong> mensuales.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="monthlySavingsGoal">¿Cuánto deseas ahorrar mensualmente?</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
              <Input
                id="monthlySavingsGoal"
                type="number"
                placeholder="0"
                className={`pl-8 ${errors.monthlySavingsGoal ? 'border-red-500' : ''}`}
                value={formData.monthlySavingsGoal || ''}
                onChange={(e) => updateFormData('monthlySavingsGoal', parseFloat(e.target.value) || 0)}
              />
            </div>
            <p className="text-slate-500">Ingresa el monto mensual que te gustaría destinar al ahorro</p>
            {errors.monthlySavingsGoal && (
              <Alert className="border-red-200 bg-red-50 mt-2">
                <XCircle className="h-4 w-4 text-red-600" />
                <AlertDescription className="text-red-800 ml-2">{errors.monthlySavingsGoal}</AlertDescription>
              </Alert>
            )}
          </div>

          {formData.monthlySavingsGoal > 0 && (
            <div className="space-y-3">
              <Alert className={`border-${savingsRate >= 20 ? 'green' : savingsRate >= 10 ? 'blue' : 'amber'}-200 bg-${savingsRate >= 20 ? 'green' : savingsRate >= 10 ? 'blue' : 'amber'}-50`}>
                <Info className={`h-4 w-4 text-${savingsRate >= 20 ? 'green' : savingsRate >= 10 ? 'blue' : 'amber'}-600`} />
                <AlertDescription className={`text-${savingsRate >= 20 ? 'green' : savingsRate >= 10 ? 'blue' : 'amber'}-900 ml-2`}>
                  <strong>Tasa de Ahorro Meta:</strong> {savingsRate.toFixed(1)}% de tus ingresos
                  <br />
                  {savingsRate >= 20 && '¡Excelente! Estás por encima del objetivo recomendado.'}
                  {savingsRate >= 10 && savingsRate < 20 && 'Buen objetivo. El ideal es alcanzar al menos 20%.'}
                  {savingsRate < 10 && 'Considera aumentar tu meta gradualmente hacia el 20% recomendado.'}
                </AlertDescription>
              </Alert>

              <div className="grid md:grid-cols-3 gap-3">
                <div className="p-3 border border-slate-200 rounded-lg bg-white">
                  <p className="text-slate-600">En 1 año</p>
                  <p className="text-teal-900">${(formData.monthlySavingsGoal * 12).toLocaleString()}</p>
                </div>
                <div className="p-3 border border-slate-200 rounded-lg bg-white">
                  <p className="text-slate-600">En 2 años</p>
                  <p className="text-teal-900">${(formData.monthlySavingsGoal * 24).toLocaleString()}</p>
                </div>
                <div className="p-3 border border-slate-200 rounded-lg bg-white">
                  <p className="text-slate-600">En 5 años</p>
                  <p className="text-teal-900">${(formData.monthlySavingsGoal * 60).toLocaleString()}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      );

    case 7:
      return (
        <div className="space-y-4">
          <Label>¿Desea una proyección realista, optimista o pesimista?</Label>
          <p className="text-slate-600">
            Según tu elección, se generará una proyección financiera lo más adecuada posible para lo que pretendes ahorrar a largo plazo, incluyendo el comportamiento de tus deudas.
          </p>
          
          <RadioGroup
            value={formData.projectionType}
            onValueChange={(value) => updateFormData('projectionType', value)}
            className="space-y-3"
          >
            <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-green-50 cursor-pointer border-green-200">
              <RadioGroupItem value="optimistic" id="optimistic" className="mt-1" />
              <Label htmlFor="optimistic" className="cursor-pointer flex-1">
                <div className="text-green-900">Proyección Optimista</div>
                <p className="text-slate-600">
                  Considera un aumento del 10% en tus ingresos y una reducción del 10% en tus gastos variables. 
                  Ideal si esperas mejoras en tu situación financiera.
                </p>
              </Label>
            </div>

            <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-teal-50 cursor-pointer border-teal-200">
              <RadioGroupItem value="realistic" id="realistic" className="mt-1" />
              <Label htmlFor="realistic" className="cursor-pointer flex-1">
                <div className="text-teal-900">Proyección Realista (Recomendada)</div>
                <p className="text-slate-600">
                  Mantiene tus ingresos y gastos actuales constantes. 
                  La opción más confiable para planificar con base en tu situación actual.
                </p>
              </Label>
            </div>

            <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-amber-50 cursor-pointer border-amber-200">
              <RadioGroupItem value="pessimistic" id="pessimistic" className="mt-1" />
              <Label htmlFor="pessimistic" className="cursor-pointer flex-1">
                <div className="text-amber-900">Proyección Pesimista</div>
                <p className="text-slate-600">
                  Anticipa un aumento del 15% en gastos imprevistos. 
                  Útil para prepararse ante emergencias y crear un fondo de contingencia.
                </p>
              </Label>
            </div>
          </RadioGroup>

          {errors.projectionType && (
            <Alert className="border-red-200 bg-red-50">
              <XCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800 ml-2">{errors.projectionType}</AlertDescription>
            </Alert>
          )}

          <Alert className="border-purple-200 bg-purple-50">
            <Info className="h-4 w-4 text-purple-600" />
            <AlertDescription className="text-purple-900 ml-2">
              <strong>Tip:</strong> Te recomendamos revisar las tres proyecciones en el dashboard para tener una visión completa de tu futuro financiero.
            </AlertDescription>
          </Alert>
        </div>
      );

    default:
      return null;
  }
}
