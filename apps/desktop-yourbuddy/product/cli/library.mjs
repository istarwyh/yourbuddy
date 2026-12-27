/** CLI presentation of the Library's existing Typert endpoints. */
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
    id: 'library.set-script', description: 'Replace the complete script from stdin. Read it back by ID.', effect: 'replace',
    stdin: 'text', project: ({ id }) => ({ id }),
  },
  getRevision: {
    id: 'library.revision', description: 'Check the catalog refresh counter for the running Host.', effect: 'read',
    project: ({ revision }) => ({ revision }),
  },
}

/**
 * Derive the allowed actions from currently mounted Library methods.
 * @param {object} ctx - Desktop Host services.
 * @param {string} access - Live user selection.
 * @returns {object[]} Public Typert methods with their presentation settings.
 */
export function libraryMethods(ctx, access) {
  if (access === 'off' || !ctx.get('oilCreator')) return []
  return ctx.typert.local.list().filter(endpoint => endpoint.namespace === 'oilCreator'
    && endpoint.service === 'oilCreator' && Object.hasOwn(views, endpoint.method)
    && (access === 'write' || views[endpoint.method].effect === 'read'))
}

/**
 * Resolve input fields and call the same Gateway used by Desktop clients.
 * @param {object} ctx - Host Context.
 * @param {object} peer - Local non-owner peer.
 * @param {object} endpoint - Live Library invocation descriptor.
 * @returns {object} Command metadata and invocation for this request.
 */
export function libraryOperation(ctx, peer, endpoint) {
  const { method, namespace } = endpoint
  const { project, ...info } = views[method]
  const schema = endpoint.parameters[0].codec.schema
  const input = schema.toJSONSchema({ io: 'input' })
  return {
    ...info, input,
    async invoke(args, signal) {
      if (Object.keys(args).some(key => !Object.hasOwn(input.properties, key))) {
        throw Object.assign(new Error('Unexpected Library parameter.'), { code: 'USAGE' })
      }
      const parsed = schema.safeParse({ ...info.defaults, ...args })
      if (!parsed.success || (info.stdin && !parsed.data[info.stdin].trim()) || parsed.data.title?.trim() === '') {
        throw Object.assign(new Error('Check the arguments in yourbuddy describe ' + info.id), { code: 'USAGE' })
      }
      if (method === 'setScript' && ctx.get('oilCreator').isScriptEditing(parsed.data.id)) {
        throw Object.assign(new Error('Finish the pending edit in YourBuddy and read the draft again.'), { code: 'CONFLICT' })
      }
      const result = await ctx.typertGateway.invoke({
        namespace, method, args: { request: parsed.data }, peer, signal,
      })
      return project(result)
    },
  }
}
