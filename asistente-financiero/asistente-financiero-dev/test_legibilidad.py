import textstat

test_data='''
Cuenta Corriente vs. Cuenta Vista

¿Qué es una cuenta corriente?

Una cuenta corriente es como una "bolsa de dinero" donde puedes usar tu dinero cuando quieras. Puedes pagar por cosas, transferir dinero a otras personas y realizar compras online con facilidad.

¿Qué es una cuenta vista?

Una cuenta vista está más enfocada en las transacciones básicas, como depósitos y retiros. Es como una "caja de herramientas" para tus operaciones diarias.

Diferencias clave:
• Uso: La cuenta corriente te permite usar tu dinero con mayor flexibilidad, mientras que la cuenta vista se centra en depósitos y retiros simples.
• Acceso a crédito: La cuenta corriente suele no ofrecerte opciones de crédito o cheques, mientras que la cuenta vista puede tener acceso a estos productos.
• Finalidad: La cuenta vista está diseñada para operaciones sencillas, mientras que la cuenta corriente te permite realizar una variedad de transacciones.

Recomendaciones:
• Antes de elegir una cuenta, asegúrate de entender las ventajas y desventajas de cada tipo.
• Si necesitas acceder a créditos o cheques, una cuenta vista puede ser menos útil.
'''
textstat.set_lang('es')
print(textstat.fernandez_huerta(test_data))
