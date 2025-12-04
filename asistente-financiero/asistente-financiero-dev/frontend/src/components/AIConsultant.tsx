import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Alert, AlertDescription } from './ui/alert';
import { Badge } from './ui/badge';
import { MessageCircle, Send, Sparkles, HelpCircle } from 'lucide-react';
import { WizardData } from '../App';

interface AIConsultantProps {
  data: WizardData;
}

type Message = {
  type: 'user' | 'ai';
  text: string;
  timestamp: Date;
};

export function AIConsultant({ data }: AIConsultantProps) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const totalIncome = data.monthlyIncome + data.additionalIncome;
  const totalExpenses = 
    data.housing + 
    data.utilities + 
    data.food +
    data.transportation + 
    data.insurance + 
    data.otherExpenses + 
    (data.hasDebts ? data.debtMonthlyPayment : 0);
  const liquidityIndex = totalExpenses > 0 ? totalIncome / totalExpenses : 0;
  const savingsCapacity = Math.max(0, totalIncome - totalExpenses);

  const getAIResponse = (userQuestion: string): string => {
    const questionLower = userQuestion.toLowerCase();

    // Ahorro
    if (questionLower.includes('ahorro') || questionLower.includes('ahorrar')) {
      if (questionLower.includes('qué es') || questionLower.includes('que es')) {
        return `El **ahorro** es el dinero que guardas del total que ganas, sin gastarlo. Es la diferencia entre tus ingresos y tus gastos. Por ejemplo, si ganas $${totalIncome.toLocaleString()} y gastas $${totalExpenses.toLocaleString()}, puedes ahorrar $${savingsCapacity.toLocaleString()} cada mes.\n\n¿Por qué es importante? El ahorro te protege de emergencias, te permite alcanzar metas (como comprar algo importante) y te da tranquilidad financiera. Se recomienda ahorrar al menos el 20% de tus ingresos.`;
      }
      if (questionLower.includes('cómo') || questionLower.includes('como') || questionLower.includes('empezar')) {
        return `Para empezar a ahorrar, sigue estos pasos sencillos:\n\n1. **Paga tus deudas primero**: Si tienes deudas con intereses altos, priorízalas.\n2. **Crea un presupuesto**: Anota todos tus gastos durante un mes para saber a dónde va tu dinero.\n3. **Empieza pequeño**: Aunque sea $10,000 al mes, lo importante es crear el hábito.\n4. **Automatiza**: Configura una transferencia automática a una cuenta de ahorro el día que recibes tu sueldo.\n5. **Reduce gastos innecesarios**: Revisa suscripciones, gastos en entretenimiento, y comidas fuera de casa.\n\nEn tu caso, con una capacidad de ahorro de $${savingsCapacity.toLocaleString()}, podrías empezar ahorrando esta cantidad mensualmente.`;
      }
      if (questionLower.includes('no puedo') || questionLower.includes('meta') || questionLower.includes('alcanzar')) {
        const deficit = data.monthlySavingsGoal - savingsCapacity;
        if (deficit > 0) {
          return `Entiendo tu preocupación. Tu meta es ahorrar $${data.monthlySavingsGoal.toLocaleString()} mensuales, pero tu capacidad actual es de $${savingsCapacity.toLocaleString()}. Faltan $${deficit.toLocaleString()}.\n\n**Opciones para alcanzar tu meta:**\n1. **Aumentar ingresos**: Busca trabajo extra, freelance, o pide un aumento.\n2. **Reducir gastos**: Identifica gastos no esenciales. Por ejemplo:\n   - Revisar suscripciones no utilizadas\n   - Cocinar en casa en vez de comer fuera\n   - Usar transporte público\n3. **Ajustar la meta**: Considera una meta más realista inicialmente ($${Math.floor(savingsCapacity * 0.8).toLocaleString()}) y auméntala gradualmente.\n4. **Enfoque 50/30/20**: 50% necesidades, 30% deseos, 20% ahorro.\n\nRecuerda: cualquier ahorro es mejor que ninguno. Empieza con lo que puedas y aumenta con el tiempo.`;
        }
        return `¡Buenas noticias! Tu capacidad de ahorro actual ($${savingsCapacity.toLocaleString()}) supera tu meta ($${data.monthlySavingsGoal.toLocaleString()}). Estás en una excelente posición. Te recomiendo:\n\n1. Automatizar el ahorro de tu meta mensual\n2. Usar el excedente para crear un fondo de emergencia\n3. Una vez tengas 3-6 meses de gastos ahorrados, considera invertir el resto`;
      }
      return `El ahorro es fundamental para tu estabilidad financiera. Con tus ingresos de $${totalIncome.toLocaleString()} y gastos de $${totalExpenses.toLocaleString()}, tienes una capacidad de ahorro de $${savingsCapacity.toLocaleString()} mensuales. ¿Tienes alguna pregunta específica sobre cómo ahorrar o alcanzar tu meta?`;
    }

    // Deuda
    if (questionLower.includes('deuda') || questionLower.includes('crédito') || questionLower.includes('préstamo')) {
      if (questionLower.includes('qué es') || questionLower.includes('que es')) {
        return `Una **deuda** es dinero que le debes a alguien (banco, tienda, familiar) y que debes devolver, generalmente con intereses (un costo adicional por usar ese dinero).\n\n**Tipos comunes:**\n- **Tarjetas de crédito**: Deuda rotativa con intereses altos\n- **Crédito hipotecario**: Para comprar casa, con intereses más bajos\n- **Crédito automotriz**: Para comprar vehículo\n- **Crédito de consumo**: Para compras generales\n\n${data.hasDebts ? `Actualmente tienes una deuda total de $${data.debtTotalAmount.toLocaleString()} y pagas $${data.debtMonthlyPayment.toLocaleString()} mensuales. A este ritmo, estarás libre de deudas en ${Math.ceil(data.debtTotalAmount / data.debtMonthlyPayment)} meses.` : '¡Excelente! No tienes deudas actualmente, lo cual te da más libertad financiera.'}`;
      }
      if (questionLower.includes('pagar') || questionLower.includes('salir') || questionLower.includes('eliminar')) {
        if (data.hasDebts) {
          return `Para pagar tus deudas efectivamente, sigue esta estrategia:\n\n**Método "Avalancha" (más eficiente):**\n1. Paga el mínimo en todas tus deudas\n2. Destina dinero extra a la deuda con mayor tasa de interés\n3. Una vez pagada, ataca la siguiente deuda más cara\n\n**Método "Bola de Nieve" (más motivador):**\n1. Paga el mínimo en todas tus deudas\n2. Destina dinero extra a la deuda más pequeña\n3. Una vez pagada, usa ese dinero para la siguiente deuda pequeña\n\n**En tu caso:**\n- Deuda total: $${data.debtTotalAmount.toLocaleString()}\n- Pago mensual: $${data.debtMonthlyPayment.toLocaleString()}\n- Tiempo estimado: ${Math.ceil(data.debtTotalAmount / data.debtMonthlyPayment)} meses\n\n**Tip:** Si puedes aumentar tu pago mensual en un 20% ($${(data.debtMonthlyPayment * 1.2).toLocaleString()}), te liberarás de deudas ${Math.ceil(data.debtTotalAmount / (data.debtMonthlyPayment * 1.2))} meses antes.`;
        }
        return `¡Felicitaciones! No tienes deudas actualmente. Para mantener esta situación saludable:\n\n1. **Evita las deudas de consumo**: Solo usa crédito para inversiones que generen valor\n2. **Usa tarjetas con responsabilidad**: Si las usas, paga el total cada mes\n3. **Construye un fondo de emergencia**: Esto evitará que necesites endeudarte ante imprevistos\n4. **Ahorra antes de comprar**: En vez de financiar, ahorra primero`;
      }
      if (questionLower.includes('mala') || questionLower.includes('buena') || questionLower.includes('peligrosa')) {
        const debtRatio = data.hasDebts ? (data.debtMonthlyPayment / totalIncome) * 100 : 0;
        return `**Deuda "Buena" vs "Mala":**\n\n**Deuda Buena:**\n- Genera valor a largo plazo (casa, educación, negocio)\n- Tiene tasas de interés bajas\n- Aumenta tu patrimonio o capacidad de generar ingresos\n\n**Deuda Mala:**\n- Para gastos de consumo que pierden valor\n- Tasas de interés altas (como tarjetas de crédito)\n- No genera retorno de inversión\n\n**Tu situación:**\n${data.hasDebts ? `Tu pago de deuda representa el ${debtRatio.toFixed(1)}% de tus ingresos.\n- ${debtRatio < 30 ? '✓ Saludable: Menos del 30%' : debtRatio < 40 ? '⚠ Alto: Entre 30-40%' : '⚠ Peligroso: Más del 40%'}\n\n${debtRatio > 40 ? 'Deberías priorizar el pago de deudas antes que el ahorro.' : debtRatio > 30 ? 'Intenta no adquirir más deudas y paga consistentemente.' : 'Estás en buen camino, mantén estos pagos.'}` : 'No tienes deudas, lo cual es excelente. Mantén este estado evitando deudas innecesarias.'}`;
      }
      return `${data.hasDebts ? `Tienes una deuda de $${data.debtTotalAmount.toLocaleString()} con pagos de $${data.debtMonthlyPayment.toLocaleString()} mensuales. ¿Necesitas ayuda específica sobre cómo manejarla o reducirla?` : 'No tienes deudas actualmente. ¿Quieres saber cómo mantener esta situación o sobre tipos de deuda?'}`;
    }

    // Índice de Liquidez
    if (questionLower.includes('liquidez') || questionLower.includes('índice de liquidez') || questionLower.includes('indice de liquidez')) {
      if (questionLower.includes('qué es') || questionLower.includes('que es') || questionLower.includes('significa')) {
        return `El **Índice de Liquidez** mide tu capacidad para cubrir tus gastos con tus ingresos. Se calcula dividiendo tus ingresos entre tus gastos.\n\n**Fórmula:**\nÍndice de Liquidez = Ingresos ÷ Gastos\n\n**Tu caso:**\n- Ingresos: $${totalIncome.toLocaleString()}\n- Gastos: $${totalExpenses.toLocaleString()}\n- **Tu índice: ${liquidityIndex.toFixed(2)}**\n\n**¿Qué significa esto?**\n- Por cada peso que gastas, ganas $${liquidityIndex.toFixed(2)}\n- ${liquidityIndex >= 1.5 ? 'Excelente: Tienes un buen margen de maniobra' : liquidityIndex >= 1.2 ? 'Bueno: Estás en un rango saludable' : liquidityIndex >= 1.0 ? 'Justo: Apenas cubres tus gastos' : 'Crítico: Gastas más de lo que ganas'}`;
      }
      if (questionLower.includes('malo') || questionLower.includes('bajo') || questionLower.includes('mal')) {
        return `Un **índice de liquidez malo o bajo** significa que tus ingresos apenas alcanzan (o no alcanzan) para cubrir tus gastos:\n\n**Niveles del índice:**\n- **Menos de 1.0** 🔴 CRÍTICO\n  - Gastas más de lo que ganas\n  - Estás acumulando deudas\n  - Necesitas cambios urgentes\n\n- **1.0 - 1.19** 🟡 RIESGOSO\n  - Apenas cubres tus gastos\n  - No hay margen para emergencias\n  - Cualquier imprevisto te endeudará\n\n- **1.20 - 1.49** 🟢 ACEPTABLE\n  - Tienes cierto margen\n  - Puedes ahorrar un poco\n\n- **1.50 o más** ✅ EXCELENTE\n  - Gran capacidad de ahorro\n  - Resistente a imprevistos\n\n**Tu índice actual: ${liquidityIndex.toFixed(2)}**\n${liquidityIndex < 1.0 ? '⚠ Necesitas reducir gastos o aumentar ingresos urgentemente.' : liquidityIndex < 1.2 ? '⚠ Estás en zona de riesgo. Busca formas de mejorar tus ingresos o reducir gastos.' : '✓ Estás en buen camino. Aprovecha para ahorrar.'}`;
      }
      if (questionLower.includes('mejorar') || questionLower.includes('aumentar') || questionLower.includes('subir')) {
        return `Para **mejorar tu índice de liquidez**, puedes trabajar en dos frentes:\n\n**1. Aumentar Ingresos (Numerador):**\n- Busca un ascenso o cambio de trabajo con mejor sueldo\n- Desarrolla habilidades que te permitan ganar más\n- Busca trabajos freelance o proyectos extras\n- Crea fuentes de ingreso pasivo (rentas, inversiones)\n\n**2. Reducir Gastos (Denominador):**\n- Elimina gastos innecesarios (suscripciones no usadas)\n- Negocia mejores tarifas en seguros y servicios\n- Reduce gastos variables (comidas fuera, entretenimiento)\n- Compara precios antes de comprar\n\n**Simulación en tu caso:**\n- Índice actual: ${liquidityIndex.toFixed(2)}\n- Si aumentas ingresos 10%: ${((totalIncome * 1.1) / totalExpenses).toFixed(2)}\n- Si reduces gastos 10%: ${(totalIncome / (totalExpenses * 0.9)).toFixed(2)}\n- Si haces ambas: ${((totalIncome * 1.1) / (totalExpenses * 0.9)).toFixed(2)}\n\n**Recomendación:** Empieza con lo más fácil. A veces reducir $50,000 en gastos es más rápido que aumentar $50,000 en ingresos.`;
      }
      return `Tu Índice de Liquidez es ${liquidityIndex.toFixed(2)}. ${liquidityIndex >= 1.5 ? 'Está en un nivel excelente.' : liquidityIndex >= 1.2 ? 'Está en un nivel aceptable.' : liquidityIndex >= 1.0 ? 'Está en zona de riesgo.' : 'Está en nivel crítico.'} ¿Quieres saber qué significa esto o cómo mejorarlo?`;
    }

    // Presupuesto
    if (questionLower.includes('presupuesto')) {
      return `Un **presupuesto** es un plan de gastos basado en tus ingresos. Te ayuda a controlar tu dinero y alcanzar tus metas.\n\n**Cómo crear uno simple:**\n\n**1. Calcula tus ingresos totales:**\n- En tu caso: $${totalIncome.toLocaleString()}\n\n**2. Lista todos tus gastos:**\n- Fijos: Vivienda, servicios, seguros\n- Variables: Comida, transporte, entretenimiento\n- Tus gastos actuales: $${totalExpenses.toLocaleString()}\n\n**3. Aplica la regla 50/30/20:**\n- 50% Necesidades ($${(totalIncome * 0.5).toLocaleString()})\n- 30% Deseos ($${(totalIncome * 0.3).toLocaleString()})\n- 20% Ahorro ($${(totalIncome * 0.2).toLocaleString()})\n\n**4. Ajusta según tu realidad:**\n${savingsCapacity >= totalIncome * 0.2 ? '✓ Estás cumpliendo la meta del 20% de ahorro' : `Necesitas reducir gastos en aproximadamente $${(totalIncome * 0.2 - savingsCapacity).toLocaleString()} para alcanzar el 20%`}\n\n**5. Revisa mensualmente:**\n- Compara lo planeado vs lo gastado\n- Ajusta categorías según necesites`;
    }

    // Emergencia
    if (questionLower.includes('emergencia') || questionLower.includes('fondo de emergencia')) {
      const recommendedEmergencyFund = totalExpenses * 6;
      const monthsToSave = savingsCapacity > 0 ? Math.ceil(recommendedEmergencyFund / savingsCapacity) : 0;
      return `Un **Fondo de Emergencia** es dinero que guardas solo para imprevistos (pérdida de trabajo, enfermedad, reparaciones urgentes).\n\n**¿Cuánto necesitas?**\n- Mínimo: 3 meses de gastos = $${(totalExpenses * 3).toLocaleString()}\n- Ideal: 6 meses de gastos = $${recommendedEmergencyFund.toLocaleString()}\n- Para tu caso: **$${recommendedEmergencyFund.toLocaleString()}**\n\n**¿Cómo construirlo?**\n1. Empieza con $100,000 o lo que puedas\n2. Ahorra constantemente (aunque sea poco)\n3. Guárdalo en una cuenta separada, accesible pero no tu cuenta corriente\n4. Solo úsalo para verdaderas emergencias\n\n**Tu plan:**\nCon tu capacidad de ahorro de $${savingsCapacity.toLocaleString()}/mes:\n- Lograrías 3 meses en: ${Math.ceil((totalExpenses * 3) / savingsCapacity)} meses\n- Lograrías 6 meses en: ${monthsToSave} meses\n\n**Prioridad:** Crea este fondo ANTES de otras inversiones o ahorros para metas.`;
    }

    // Inversión
    if (questionLower.includes('inversión') || questionLower.includes('inversion') || questionLower.includes('invertir')) {
      return `**Invertir** es usar tu dinero para generar más dinero a largo plazo.\n\n**Antes de invertir, asegúrate de:**\n1. ✓ No tener deudas de alto interés ${data.hasDebts ? '(Tienes deudas pendientes)' : '(No tienes deudas)'}\n2. ✓ Tener un fondo de emergencia\n3. ✓ Entender el riesgo (puedes perder dinero)\n\n**Opciones según tu nivel:**\n\n**Principiante/Bajo Riesgo:**\n- Depósitos a plazo fijo\n- Fondos mutuos conservadores\n- APV (Ahorro Previsional Voluntario)\n\n**Intermedio/Riesgo Moderado:**\n- Fondos mutuos balanceados\n- ETFs diversificados\n- Combinación de renta fija y variable\n\n**Avanzado/Mayor Riesgo:**\n- Acciones individuales\n- Criptomonedas (solo con dinero que puedas perder)\n- Bienes raíces\n\n**Recomendación para ti:**\n${data.financialKnowledge === '1' ? 'Como principiante, empieza con depósitos a plazo o APV. Son seguros y fáciles de entender.' : data.financialKnowledge === '2' ? 'Con tu nivel intermedio, considera fondos mutuos. Diversifican automáticamente tu riesgo.' : 'Con tu experiencia, evalúa un portafolio diversificado según tu tolerancia al riesgo.'}\n\n**Importante:** Nunca inviertas dinero que necesites en el corto plazo.`;
    }

    // Tarjeta de crédito
    if (questionLower.includes('tarjeta de crédito') || questionLower.includes('tarjeta')) {
      return `Las **tarjetas de crédito** pueden ser útiles o peligrosas, dependiendo de cómo las uses.\n\n**✓ Ventajas:**\n- Construyes historial crediticio\n- Protección en compras\n- Puntos o beneficios\n- Útil para emergencias\n\n**✗ Peligros:**\n- Intereses muy altos (hasta 50% anual)\n- Facilita gastar más de lo que tienes\n- Puede generar deudas difíciles de pagar\n\n**Reglas de oro:**\n1. **Paga el total cada mes** - Nunca solo el mínimo\n2. **No gastes más del 30%** del cupo disponible\n3. **Úsala como medio de pago, no como préstamo**\n4. **Revisa el estado de cuenta mensualmente**\n\n**Ejemplo del costo de pagar el mínimo:**\nSi debes $500,000 con 3% mensual de interés:\n- Pagando el mínimo (3%): Tardarás 4+ años y pagarás $400,000+ en intereses\n- Pagando el total: No pagas intereses\n\n**Tip:** Si no puedes pagar el total, mejor no compres con tarjeta.`;
    }

    // Inflación
    if (questionLower.includes('inflación') || questionLower.includes('inflacion')) {
      return `La **inflación** es el aumento generalizado de precios con el tiempo. Hace que tu dinero pierda poder de compra.\n\n**Ejemplo simple:**\nSi la inflación es 5% anual:\n- Lo que hoy cuesta $100,000, en un año costará $105,000\n- Tu dinero guardado "bajo el colchón" vale menos cada año\n\n**¿Cómo te afecta?**\n1. **Ahorro en efectivo pierde valor:** $1 millón hoy, en 10 años comprará menos\n2. **Sueldos deben ajustarse:** Si tu sueldo no sube con la inflación, pierdes poder adquisitivo\n3. **Deudas se "alivian":** Si tu deuda es fija y tu sueldo sube con inflación, se hace más fácil pagar\n\n**¿Cómo protegerte?**\n1. **Invierte:** Tu dinero debe crecer más que la inflación\n2. **Negocia aumentos salariales** al menos equivalentes a la inflación\n3. **Evita guardar mucho efectivo** por períodos largos\n4. **Compra bienes que mantengan valor** (educación, casa, habilidades)\n\n**En Chile:** La inflación promedio histórica es alrededor del 3-4% anual. Tu ahorro debe generar al menos eso para no perder valor.`;
    }

    // Interés
    if (questionLower.includes('interés') || questionLower.includes('interes') || questionLower.includes('tasa')) {
      return `El **interés** es el costo de usar dinero prestado (si debes) o la ganancia por prestar tu dinero (si ahorras/inviertes).\n\n**Interés que PAGAS (en deudas):**\n- **Tarjetas de crédito:** 30-50% anual ⚠ MUY ALTO\n- **Créditos de consumo:** 20-35% anual ⚠ ALTO\n- **Crédito automotriz:** 10-20% anual 🟡 MODERADO\n- **Crédito hipotecario:** 3-6% anual ✓ BAJO\n\n**Interés que RECIBES (en ahorros):**\n- **Cuenta de ahorro:** 0.1-1% anual 📉 MUY BAJO\n- **Depósito a plazo:** 2-5% anual 🟢 BAJO\n- **Inversiones:** Variable, puede ser 5-10%+ o negativo\n\n**Regla importante:**\n- Si pagas más interés del que recibes → Estás perdiendo dinero\n- Ejemplo: Tener $1 millón ahorrado al 1% mientras debes $1 millón al 30% = Pierdes 29% anual\n\n**Estrategia:**\n1. Paga primero deudas con alto interés\n2. Luego construye ahorro de emergencia\n3. Después invierte para ganar interés\n\n${data.hasDebts ? '**En tu caso:** Prioriza pagar tus deudas antes de ahorrar grandes cantidades, a menos que sean deudas de muy bajo interés (como hipotecaria).' : '**En tu caso:** Sin deudas, puedes enfocarte en hacer crecer tu dinero con inversiones que superen la inflación.'}`;
    }

    // Respuesta por defecto
    return `Gracias por tu pregunta. Puedo ayudarte con conceptos como:\n\n• **Ahorro:** Qué es, cómo empezar, cómo alcanzar metas\n• **Deuda:** Tipos, cómo pagarla, deuda buena vs mala\n• **Índice de Liquidez:** Qué significa, cuándo es malo, cómo mejorarlo\n• **Presupuesto:** Cómo crearlo y mantenerlo\n• **Fondo de Emergencia:** Cuánto necesitas, cómo construirlo\n• **Inversión:** Conceptos básicos y opciones\n• **Tarjetas de Crédito:** Cómo usarlas responsablemente\n• **Inflación:** Qué es y cómo te afecta\n• **Interés:** Tasas, tipos, estrategias\n\n¿Sobre cuál de estos temas te gustaría aprender más? También puedo responder preguntas específicas sobre tu situación financiera actual.`;
  };

  const handleSubmit = async () => {
    if (!question.trim()) return;

    const userMessage: Message = {
      type: 'user',
      text: question,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setQuestion('');
    setIsProcessing(true);

    // Simular tiempo de procesamiento de IA
    setTimeout(() => {
      const aiResponse: Message = {
        type: 'ai',
        text: getAIResponse(question),
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, aiResponse]);
      setIsProcessing(false);
    }, 1000);
  };

  const handleQuickQuestion = (quickQuestion: string) => {
    setQuestion(quickQuestion);
  };

  const quickQuestions = [
    "¿Qué es el ahorro y cómo puedo empezar?",
    "¿Qué es el índice de liquidez?",
    "¿Cuándo es malo el índice de liquidez?",
    "¿Qué pasa si no puedo generar mi meta de ahorro?",
    "¿Cómo pago mis deudas más rápido?",
    "¿Qué es un fondo de emergencia?",
  ];

  return (
    <Card className="border-indigo-100 bg-gradient-to-br from-indigo-50 to-purple-50">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-indigo-900">Consulta con IA</CardTitle>
              <CardDescription>Pregunta sobre conceptos financieros que no entiendas</CardDescription>
            </div>
          </div>
          <Badge className="bg-indigo-100 text-indigo-900 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            Gemma 2B IT
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Quick Questions */}
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-indigo-900">
              <HelpCircle className="w-4 h-4" />
              <span>Preguntas frecuentes:</span>
            </div>
            <div className="grid md:grid-cols-2 gap-2">
              {quickQuestions.map((q, index) => (
                <Button
                  key={index}
                  variant="outline"
                  onClick={() => handleQuickQuestion(q)}
                  className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-left justify-start h-auto py-3"
                >
                  {q}
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Messages */}
        {messages.length > 0 && (
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg p-4 ${
                    message.type === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white border border-indigo-200 text-slate-900'
                  }`}
                >
                  {message.type === 'ai' && (
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <span className="text-indigo-900">Asistente IA</span>
                    </div>
                  )}
                  <p className="whitespace-pre-line">{message.text}</p>
                </div>
              </div>
            ))}
            {isProcessing && (
              <div className="flex justify-start">
                <div className="bg-white border border-indigo-200 rounded-lg p-4 max-w-[85%]">
                  <div className="flex items-center gap-2 text-indigo-600">
                    <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Input */}
        <div className="space-y-3">
          <Textarea
            placeholder="Escribe tu pregunta sobre ahorro, deudas, índice de liquidez, o cualquier concepto financiero..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            className="min-h-[80px] border-indigo-200 focus:border-indigo-400"
          />
          <div className="flex justify-between items-center">
            <p className="text-slate-500">
              Presiona Enter para enviar, Shift+Enter para nueva línea
            </p>
            <Button
              onClick={handleSubmit}
              disabled={!question.trim() || isProcessing}
              className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white"
            >
              <Send className="w-4 h-4 mr-2" />
              Enviar
            </Button>
          </div>
        </div>

        <Alert className="border-indigo-200 bg-indigo-50">
          <HelpCircle className="h-4 w-4 text-indigo-600" />
          <AlertDescription className="text-indigo-900 ml-2">
            <strong>Tip:</strong> Haz preguntas específicas para obtener respuestas más útiles. Por ejemplo: "¿Cómo puedo mejorar mi índice de liquidez?" en vez de solo "liquidez".
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
