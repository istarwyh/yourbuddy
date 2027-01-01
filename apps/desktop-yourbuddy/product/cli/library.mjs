/** CLI presentation of enabled Desktop Typert endpoints. */
import { YourBuddyCliError } from './errors.mjs'

const summary = ({ id, title }) => ({ id, title })

// The hand-written Library descriptors carry the codecs but no method descriptions.
const views = {
  listContents: {
    id: 'library.list', description: 'Find drafts by title and return IDs.', effect: 'read',
    defaults: { query: '', filter: 'all' },
    project: ({ items }) => ({ items: items.map(summary) }),
  },
  getContent: {
    id: 'library.get', description: 'Read the current title and script by draft ID.', effect: 'read',
    project: ({ id, title, script }) => ({ id, title, script }),
  },
  createContent: {
    id: 'library.create', description: 'Create a draft. Check by title before retrying.', effect: 'write',
    project: ({ id }) => ({ id }),
  },
  setScript: {
    id: 'library.set-script', description: 'Replace the complete script from stdin.', effect: 'replace',
    stdin: 'text', project: ({ id }) => ({ id }),
  },
  getRevision: {
    id: 'library.revision', description: 'Check the catalog refresh counter for the running Host.', effect: 'read',
    project: ({ revision }) => ({ revision }),
  },
}

/**
 * Derive the allowed actions from currently mounted Typert methods.
 * @param {object} ctx - Desktop Host services.
 * @param {string} access - Live user selection.
 * @returns {object[]} Public Typert methods with their presentation settings.
 */
export function desktopMethods(ctx, access) {
  if (access === 'off') return []
  return ctx.typert.local.list().filter(endpoint => {
    const view = presentation(endpoint)
    return view && ctx.get(endpoint.service) && (access === 'write' || view.effect === 'read')
  })
}

function presentation({ namespace, service, method, cli }) {
  if (namespace !== service) return
  if (namespace === 'yourbuddyWeChat') return cli
  if (namespace === 'oilCreator' && Object.hasOwn(views, method)) return views[method]
}

/**
 * Resolve input fields and call the same Gateway used by Desktop clients.
 * @param {object} ctx - Host Context.
 * @param {object} peer - Local non-owner peer.
 * @param {object} endpoint - Live Library invocation descriptor.
 * @returns {object} Command metadata and invocation for this request.
 */
export function desktopOperation(ctx, peer, endpoint) {
  const { method, namespace } = endpoint
  const { project, ...info } = presentation(endpoint)
  const schema = endpoint.parameters[0].codec.schema
  const input = schema.toJSONSchema({ io: 'input' })
  return {
    ...info, input,
    async invoke(args, signal) {
      if (Object.keys(args).some(key => !Object.hasOwn(input.properties, key))) {
        throw new YourBuddyCliError('Unexpected parameter.', 'USAGE')
      }
      const parsed = schema.safeParse({ ...info.defaults, ...args })
      if (!parsed.success || (info.stdin && parsed.data[info.stdin]?.trim() === '') || parsed.data.title?.trim() === '') {
        throw new YourBuddyCliError('Check the arguments in y8 describe ' + info.id, 'USAGE')
      }
      if (method === 'setScript' && ctx.get('oilCreator').isScriptEditing(parsed.data.id)) {
        throw new YourBuddyCliError('Finish the pending edit in YourBuddy and read the draft again.', 'CONFLICT')
      }
      const result = await ctx.typertGateway.invoke({
        namespace, method, args: { request: parsed.data }, peer, signal,
      })
      return project ? project(result) : result
    },
  }
}
