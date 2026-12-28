/** Expose Creator readiness through the live Agent's DSH tool pipeline. */
import { randomUUID } from 'node:crypto'
import { YourBuddyCliError } from './errors.mjs'

const guide = 'oil_creator_guide'

function visibleGuide(ctx, agent) {
  const { origin } = agent.session.header
  if (origin === 'side' || origin === 'subagent') return
  try {
    return ctx.tools.get(guide, agent)
  } catch (error) {
    if (error.code !== 'TOOL_REGISTRY_UNAVAILABLE') throw error
  }
}

// The guide includes settings, local paths, credential status and instructions for other tools.
function readiness({ status: { capabilities } }) {
  const workflows = [
    'library', 'screenStudio', 'subtitleSkill', 'coverSkill', 'publishSync',
    'editingSkill', 'publishSkill', 'articleSkill', 'wechatPublisherSkill',
  ]
  return { capabilities: Object.fromEntries(workflows.map(key => [key, capabilities[key].state])) }
}

async function invokeGuide(ctx, args, signal) {
  if (typeof args.session !== 'string' || !args.session || Object.keys(args).length !== 1) {
    throw new YourBuddyCliError('Supply only --session with a live YourBuddy session ID.', 'USAGE')
  }
  const agent = ctx.agents.get(args.session)
  if (!agent || !visibleGuide(ctx, agent)) {
    throw new YourBuddyCliError('Open a top-level session with the Creator guide enabled.', 'TOOL_UNAVAILABLE')
  }
  signal.throwIfAborted()
  let pending
  try {
    pending = agent.runMaintenance(async maintenance => {
      const operation = AbortSignal.any([signal, maintenance])
      const batch = await ctx.agents.withInitiator(agent, () => ctx.tools.execute({
        agent,
        signal: operation,
        calls: [{ type: 'tool-call', id: randomUUID(), name: guide, arguments: '{}' }],
      }))
      operation.throwIfAborted()
      const { result } = batch.results[0]
      if (result.isError) {
        throw new YourBuddyCliError('DSH did not complete the Creator readiness check.',
          result.error.info?.code ?? 'TOOL_FAILED', { cause: result.error })
      }
      return readiness(result.value)
    })
  } catch (error) {
    throw new YourBuddyCliError('Wait for the current session activity to finish.', 'SESSION_BUSY', { cause: error })
  }
  return pending
}

/**
 * Project a public command only while at least one top-level session offers the tool.
 * @param {object} ctx - Desktop Host with DSH agents and tools.
 * @param {Function} projectToolSchema - The packaged DSH tool schema projector.
 * @returns {object[]} Readiness command with an explicit caller-selected session.
 */
export function toolOperations(ctx, projectToolSchema) {
  for (const agent of ctx.agents.list()) {
    const definition = visibleGuide(ctx, agent)
    if (!definition) continue
    const { name, parameters } = projectToolSchema(definition, true)
    return [{
      id: 'library.readiness',
      description: `Check Creator workflow availability with ${name} in a live YourBuddy session.`,
      effect: 'read',
      input: {
        ...parameters,
        properties: { session: { type: 'string', minLength: 1 } },
        required: ['session'],
        additionalProperties: false,
      },
      invoke: (args, signal) => invokeGuide(ctx, args, signal),
    }]
  }
  return []
}
