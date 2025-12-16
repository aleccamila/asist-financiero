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

/*
const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
const LLM_ENDPOINT = `${API_BASE_URL}/analisis/llm`;
*/

const API_BASE_URL = import.meta.env.VITE_API_URL ?? "";
export const apiUrl = (path: string) => `${API_BASE_URL}/api${path}`;

const LLM_ENDPOINT = apiUrl("/analisis/llm");
const DIAG_ENDPOINT = apiUrl("/analisis/diagnostico");

export function AIConsultant({ data }: AIConsultantProps) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const quickQuestions = [
    '¿Qué es el ahorro y cómo puedo empezar?',
    '¿Qué es el índice de liquidez?',
    '¿Cuándo es malo el índice de liquidez?',
    '¿Qué pasa si no puedo generar mi meta de ahorro?',
    '¿Cómo pago mis deudas más rápido?',
    '¿Qué es un fondo de emergencia?',
  ];

  // Llamada al endpoint del LLM
  const callLLM = async (userQuestion: string): Promise<string> => {
    const response = await fetch(LLM_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        question: userQuestion,
        // si más adelante quieres mandar contexto numérico:
        // profile: data
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM error: ${response.status}`);
    }

    const json = await response.json(); // { answer: string }
    return json.answer ?? 'Lo siento, no pude generar una respuesta en este momento.';
  };

  const handleSubmit = async () => {
    if (!question.trim() || isProcessing) return;

    const userMessage: Message = {
      type: 'user',
      text: question,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    const questionToSend = question;
    setQuestion('');
    setIsProcessing(true);

    try {
      const answer = await callLLM(questionToSend);

      const aiMessage: Message = {
        type: 'ai',
        text: answer,
        timestamp: new Date(),
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error(error);
      const aiMessage: Message = {
        type: 'ai',
        text:
          'Ocurrió un error al consultar al asistente. Intenta nuevamente en unos minutos. ' +
          'Si el problema persiste, verifica la conexión con el servidor.',
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, aiMessage]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleQuickQuestion = (quickQuestion: string) => {
    setQuestion(quickQuestion);
    // si quieres que además se envíe automáticamente:
    // setTimeout(() => handleSubmit(), 0);
  };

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
              <CardDescription>
                Pregunta sobre conceptos financieros que no entiendas
              </CardDescription>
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
                className={`flex ${
                  message.type === 'user' ? 'justify-end' : 'justify-start'
                }`}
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
                    <div
                      className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce"
                      style={{ animationDelay: '0ms' }}
                    />
                    <div
                      className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce"
                      style={{ animationDelay: '150ms' }}
                    />
                    <div
                      className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce"
                      style={{ animationDelay: '300ms' }}
                    />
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
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={e => {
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
            <strong>Tip:</strong> Haz preguntas específicas para obtener respuestas más
            útiles. Por ejemplo: &quot;¿Cómo puedo mejorar mi índice de liquidez?&quot; en
            vez de solo &quot;liquidez&quot;.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
