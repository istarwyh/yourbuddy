/** Project public product definitions directly from the current DSH registration. */
import { YourBuddyCliError } from './errors.mjs'

/** Resolve a product action under the current CLI grant. */
export function allowed(product, access) {
  if (!product || access === 'off') return false
  const { id, effect, description } = product
  if (!/^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/u.test(id) || typeof description !== 'string' || !description.trim() ||
      !['read', 'write', 'replace'].includes(effect)) {
    throw new YourBuddyCliError('Invalid product definition: ' + id, 'INVALID_OPERATION')
  }
  return access === 'write' || effect === 'read'
}

/** An ambiguous name must never resolve by plugin order. */
export function unique(operations) {
  const names = new Set()
  for (const { id } of operations) {
    if (names.has(id)) throw new YourBuddyCliError('Conflicting product operation: ' + id, 'INVALID_OPERATION')
    names.add(id)
  }
  return operations
}

/** The same live descriptors drive Gateway actions and CLI discovery. */
export function desktopMethods(ctx, access) {
  return ctx.typert.local.list().filter(item => allowed(item.product, access) && ctx.get(item.service))
}

function argumentsOf(endpoint) {
  const id = endpoint.product.id
  const fail = () => { throw new YourBuddyCliError('Unsupported product input: ' + id, 'INVALID_OPERATION') }
  if (endpoint.invocation.kind !== 'direct' || endpoint.mode === 'stream') fail()
  const generated = endpoint.input?.({ strict: true })
  if (generated) {
    if (!generated.jsonSchema?.properties) fail()
    return { input: generated.jsonSchema, parse: args => generated.create().safeParse(args) }
  }
  const fields = endpoint.parameters
  if (fields.some(field => !field.codec?.schema || !field.wire)) fail()
  const entries = fields.map(field => [field.wire, field.codec.schema.toJSONSchema({ io: 'input' })])
  const flat = entries.length === 1 && entries[0][1].type === 'object'
  const input = flat ? entries[0][1] : {
    type: 'object', properties: Object.fromEntries(entries),
    required: fields.filter(field => !field.optional).map(field => field.wire),
  }
  if (!input.properties) fail()
  return {
    input: { ...input, additionalProperties: false },
    parse(args) {
      const data = {}
      for (const { wire, codec, optional } of fields) {
        if (!flat && optional && !Object.hasOwn(args, wire)) continue
        const result = codec.schema.safeParse(flat ? args : args[wire])
        if (!result.success) return result
        data[wire] = result.data
      }
      return { success: true, data }
    },
  }
}

/** Bind the public projection to a single invocation. Only serializable help goes on the wire. */
export function operation(product, input, run) {
  const { id, effect, description, stdin, defaults, project } = product
  if (!input?.properties || (stdin && !Object.hasOwn(input.properties, stdin))) {
    throw new YourBuddyCliError('Missing input description for ' + id, 'INVALID_OPERATION')
  }
  return {
    id, description, effect, input, ...(stdin && { stdin }), ...(defaults && { defaults }),
    async invoke(args, signal) {
      const values = { ...defaults, ...args }
      if (Object.keys(values).some(key => !Object.hasOwn(input.properties, key)) ||
          input.required?.some(key => !Object.hasOwn(values, key)) ||
          (stdin && Object.hasOwn(values, stdin) && (typeof values[stdin] !== 'string' || !values[stdin].trim()))) {
        throw new YourBuddyCliError('Check the arguments in y8 describe ' + id, 'USAGE')
      }
      const result = await run(values, signal)
      return project ? project(result) : result
    },
  }
}

/** Invoke through the host gateway with the real non-owner peer and original wire keys. */
export function desktopOperation(ctx, peer, endpoint) {
  const { method, namespace, product } = endpoint
  const { input, parse } = argumentsOf(endpoint)
  return operation(product, input, (args, signal) => {
    const parsed = parse(args)
    if (!parsed.success) throw new YourBuddyCliError('Check the arguments in y8 describe ' + product.id, 'USAGE')
    return ctx.typertGateway.invoke({ namespace, method, args: parsed.data, peer, signal })
  })
}
