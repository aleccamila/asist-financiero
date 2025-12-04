import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Alert, AlertDescription } from './ui/alert';
import { Shield, TrendingUp, AlertTriangle } from 'lucide-react';

interface HomeProps {
  onStart: () => void;
}

export function Home({ onStart }: HomeProps) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8">
      <div className="max-w-4xl w-full space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="w-20 h-20 bg-gradient-to-br from-teal-500 to-blue-600 rounded-2xl flex items-center justify-center shadow-lg">
              <TrendingUp className="w-10 h-10 text-white" />
            </div>
          </div>
          <h1 className="text-teal-900">
            Asistente Financiero Inteligente
          </h1>
          <p className="text-slate-600 max-w-2xl mx-auto">
            Tu guía personal para alcanzar tus metas financieras. Recibe orientación personalizada basada en inteligencia artificial para tomar mejores decisiones con tu dinero.
          </p>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-2 gap-4 max-w-2xl mx-auto">
          <Card className="border-teal-100 bg-white/80 backdrop-blur">
            <CardContent className="pt-6 text-center space-y-3">
              <div className="w-12 h-12 bg-teal-100 rounded-xl flex items-center justify-center mx-auto">
                <Shield className="w-6 h-6 text-teal-600" />
              </div>
              <h3 className="text-teal-900">Seguro y Privado</h3>
              <p className="text-slate-600">
                Tus datos están protegidos y solo se usan para generar tu plan financiero
              </p>
            </CardContent>
          </Card>

          <Card className="border-blue-100 bg-white/80 backdrop-blur">
            <CardContent className="pt-6 text-center space-y-3">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto">
                <TrendingUp className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="text-blue-900">Análisis Inteligente</h3>
              <p className="text-slate-600">
                Obtén recomendaciones personalizadas con tecnología de inteligencia artificial
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Disclaimer */}
        <Alert className="border-amber-200 bg-amber-50/80 backdrop-blur">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          <AlertDescription className="text-amber-900 ml-2">
            <strong>Aviso Legal:</strong> Este asistente proporciona orientación financiera educativa basada en la información que proporcionas. No constituye asesoramiento financiero profesional. Para decisiones importantes, consulta con un asesor financiero certificado. No recopilamos ni compartimos tu información personal con terceros.
          </AlertDescription>
        </Alert>

        {/* CTA Button */}
        <div className="text-center">
          <Button 
            onClick={onStart}
            size="lg"
            className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white px-12 py-6 shadow-lg hover:shadow-xl transition-all"
          >
            Comenzar Mi Plan Financiero
          </Button>
          <p className="mt-4 text-slate-500">
            Solo toma 5 minutos completar el formulario
          </p>
        </div>
      </div>
    </div>
  );
}
