# Glosario

Vocabulario del dominio de la app. Cuando un término de acá aparece en el código, en la pantalla o en una conversación, significa exactamente esto.

## Aranceles

**Cuota**: lo que un alumno anotado a una actividad (Arancel) tiene que pagar por un mes. Se identifica por alumno + actividad + mes de la cuota (`PagoArancel.month`).

**Pago**: el registro de lo cobrado para una cuota (`PagoArancel`). Hay como máximo uno por cuota. Su monto es el total cobrado hasta ahora y su fecha es la de la última entrega.

**Entrega**: cada vez que el alumno trae plata para una misma cuota (`EntregaPago`). Un pago de una sola vez tiene una entrega; una cuota pagada en partes tiene una por cada parte. En el recibo se muestran como "Pago 1", "Pago 2", etc., que se entiende mejor para el alumno.

**Estado de una cuota**: siempre uno de estos tres, decidido por una sola regla (`estadoCuota` en `src/lib/aranceles-calc.ts`):
- **Pagada**: está cubierta, o el admin marcó que una entrega la completa, aunque falte plata (la diferencia se perdona).
- **Parcial**: tiene una o más entregas y el admin todavía no la dio por completa. Cuenta como pendiente.
- **Adeudada**: no tiene ninguna entrega.

**Valor de la cuota** (`montoCuota`): lo que vale la cuota entera. Como las actividades no tienen precio fijo, solo se conoce cuando la primera entrega es parcial: se calcula con regla de 3 ($3.000 que son el 30% → $10.000) y queda fijo.

**Monto restante**: el valor de la cuota menos lo cobrado, redondeado al peso. Solo existe para cuotas Parciales: una cuota Adeudada no tiene de dónde sacar un monto.

**Mes de cobro**: el mes (hora de Argentina) en que se cobró una entrega. La caja (Resumen, inicio del panel, Excel) suma cada entrega en su mes de cobro. Los pendientes y la lista de deudas miran, en cambio, el mes de la cuota.
