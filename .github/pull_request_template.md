## Por qué

<!-- Problema o motivación del cambio. Enlaza el issue, la spec o el ADR: Closes # -->

## Qué cambia

<!-- Resumen a alto nivel y decisiones no obvias. El diff ya muestra los archivos. -->

## Cómo se probó

<!-- Comandos que corriste y su resultado, pruebas E2E y su artefacto. Si toca la tienda o el admin, agrega capturas o video. Indica lo que no pudiste verificar. -->

## Riesgos

<!-- Marca lo que aplique y explica abajo. -->

- [ ] Incluye una migración o un cambio de esquema en D1 (revisa el SQL generado)
- [ ] Agrega o cambia variables de entorno (`.env.schema`, `alchemy.run.ts`, los workflows y los GitHub Environments)
- [ ] Afecta el checkout, los webhooks de Stripe, los montos o el estado de los pedidos
- [ ] Afecta la autenticación, las sesiones o el acceso al admin
- [ ] Cambia recursos de Cloudflare en `packages/infra/alchemy.run.ts`
- [ ] Rompe compatibilidad con datos o pedidos existentes
