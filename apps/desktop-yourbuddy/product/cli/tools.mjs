/** Session-specific DSH tools retain their original approval and execution pipeline. */
import { randomUUID } from 'node:crypto'
import { YourBuddyCliError } from './errors.mjs'
import { allowed, operation } from './operations.mjs'

function visible(ctx, agent) {
  if (!agent || ['side', 'subagent'].includes(agent.session.header.origin)) return []
  try {
    return ctx.tools.getAll(agent)
  } catch (error) {
    if (error.code !== 'TOOL_REGISTRY_UNAVAILABLE') throw error
    return []
  }
}

function selected(ctx, agent, definition) {
  if (!visible(ctx, agent).includes(definition)) {
    throw new YourBuddyCliError('Select a live top-level session offering this operation.', 'TOOL_UNAVAILABLE')
  }
}

async function execute(ctx, choices, { session, ...args }, signal) {
  if (typeof session !== 'string' || !session) throw new YourBuddyCliError('Supply --session.', 'USAGE')
  const agent = ctx.agents.get(session)
  const definition = choices.get(agent)
  selected(ctx, agent, definition)
  signal.throwIfAborted()
  let pending
  try {
    pending = agent.runMaintenance(async maintenance => {
      const active = AbortSignal.any([signal, maintenance])
      selected(ctx, agent, definition)
      const batch = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
        agent,
        signal: active,
        calls: [{ type: 'tool-call', id: randomUUID(), name: definition.name, arguments: JSON.stringify(args) }],
      }))
      active.throwIfAborted()
      const { result } = batch.results[0]
      if (result.isError) {
        throw new YourBuddyCliError('DSH did not complete ' + definition.product.id,
          result.error.info?.code ?? 'TOOL_FAILED', { cause: result.error })
      }
      return definition.product.project ? definition.product.project(result.value) : result.value
    })
  } catch (error) {
    throw new YourBuddyCliError('Wait for the current session activity to finish.', 'SESSION_BUSY', { cause: error })
  }
  return pending
}

/** Combine equal public signatures across live sessions, keeping execution scoped to the selected agent. */
export function toolOperations(ctx, projectToolSchema, access) {
  const available = new Map()
  for (const agent of ctx.agents.list()) {
    for (const definition of visible(ctx, agent)) {
      if (!allowed(definition.product, access)) continue
      const { project, ...product } = definition.product
      const { name, parameters } = projectToolSchema(definition, true)
      const previous = available.get(product.id)
      const signature = JSON.stringify([name, product, parameters])
      if (!parameters?.properties || Object.hasOwn(parameters.properties, 'session') ||
          (previous && (previous.signature !== signature || previous.choices.has(agent)))) {
        throw new YourBuddyCliError('Invalid or conflicting tool: ' + product.id, 'INVALID_OPERATION')
      }
      if (previous) {
        previous.choices.set(agent, definition)
        continue
      }
      const choices = new Map([[agent, definition]])
      const input = {
        ...parameters, properties: { ...parameters.properties, session: { type: 'string', minLength: 1 } },
        required: [...(parameters.required ?? []), 'session'], additionalProperties: false,
      }
      available.set(product.id, { signature, choices, command: operation(product, input,
        (args, signal) => execute(ctx, choices, args, signal)) })
    }
  }
  return Array.from(available.values(), entry => entry.command)
}
