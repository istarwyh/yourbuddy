/** Preserve @product metadata from the generator's PackageModel on the local Typert contribution. */
export function productContribution(typert, model) {
  if (!model) return typert
  const declarations = new Map()
  for (const method of model.invocations) {
    const tags = method.tags.filter(tag => tag.name === 'product')
    if (!tags.length) continue
    const [id, effect, extra] = (tags[0].comment ?? '').trim().split(/\s+/u)
    if (extra || !id || !effect || tags.length !== 1 || declarations.has(method.id)) {
      throw new Error('Expected @product <id> <effect> on ' + method.id)
    }
    declarations.set(method.id, { id, effect, description: method.summary ?? method.description })
  }
  const invocations = typert.invocations.map(endpoint => {
    const product = declarations.get(endpoint.id)
    if (!product) return endpoint
    if (endpoint.product) throw new Error('Duplicate product metadata on ' + endpoint.id)
    declarations.delete(endpoint.id)
    return { ...endpoint, product }
  })
  if (declarations.size) throw new Error('Missing Typert method ' + declarations.keys().next().value)
  return { ...typert, invocations }
}

/** Mount the plugin and its original descriptors in one Cordis lifetime. */
export function productPlugin(domain) {
  if (!domain.TYPERT) return domain
  const contribution = productContribution(domain.TYPERT, domain.packageModel)
  return {
    ...domain,
    inject: ['typert', ...(domain.inject ?? [])],
    async apply(ctx, config) {
      const dispose = await domain.apply(ctx, config)
      ctx.typert.register(contribution)
      return dispose
    },
  }
}
