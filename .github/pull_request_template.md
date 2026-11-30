<!--
Resuelve un solo problema de fondo. Si el PR junta arreglos independientes, sepáralos.
Escribe el título como los commits: una frase en español que diga qué cambia, por ejemplo
"Hace determinista la venta en el test de idempotencia del seed de preview".
-->

## Problema

<!-- Explica el problema en una o dos frases. Incluye el comportamiento esperado y los
pasos para reproducirlo o el entorno, cuando aplique. -->

## Cambio

<!-- Explica cómo lo resuelve. Si toca varios paquetes o la tienda y el admin, explica
por qué hacen falta para el mismo arreglo. Separa los cambios independientes. -->

## Alcance

<!-- Enlaza el issue, la spec o el ADR que lo motiva: Closes #. Si es un arreglo chico
de un bug obvio, di por qué no necesita issue. -->

## Verificación

<!-- Describe las pruebas enfocadas o las revisiones manuales que corriste y el resultado
que observaste en el comportamiento que cambia. Di lo que no pudiste verificar.
"Los tests pasan" no basta; no hace falta correr todos los checks del repo.

Si cambia la UI, incluye capturas de antes y después. Agrega una grabación corta cuando
el movimiento, los tiempos, las transiciones o la interacción sean necesarios para mostrar
el cambio. Sube la evidencia a GitHub y enlázala o incrústala aquí. Nunca hagas commit de
archivos que solo sirven para el PR. -->

## Riesgos

<!-- Marca lo que aplique y explícalo en Cambio o Verificación. -->

- [ ] Incluye una migración o un cambio de esquema en D1 (revisa el SQL generado)
- [ ] Agrega o cambia variables de entorno (`.env.schema`, `alchemy.run.ts`, los workflows y los GitHub Environments)
- [ ] Afecta el checkout, los webhooks de Stripe, los montos o el estado de los pedidos
- [ ] Afecta la autenticación, las sesiones o el acceso al admin
- [ ] Cambia recursos de Cloudflare en `packages/infra/alchemy.run.ts`
- [ ] Rompe compatibilidad con datos o pedidos existentes

<!-- Si usaste un agente, termina con el modelo y el harness que hicieron el trabajo. -->
