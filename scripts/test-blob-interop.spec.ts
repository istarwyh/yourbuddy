// @vitest-environment jsdom
import { resolveObjectURL } from 'node:buffer'
import { expect, it } from 'vitest'

// Exercise the real Vitest bridge, not a mock URL or a replacement Blob constructor.
const payload = [0, 255, 17]

it.each([
  ['Blob', () => new Blob([Uint8Array.from(payload)], { type: 'image/png' })],
  ['File', () => new File([Uint8Array.from(payload)], 'shot.png', { type: 'image/png' })],
  ['slice', () => new Blob([Uint8Array.of(22, ...payload, 33)]).slice(1, 4, 'image/png')],
] as const)('%s object URL retains bytes until revoked', async (_kind, create) => {
  const url = URL.createObjectURL(create())
  try {
    const resolved = resolveObjectURL(url)
    expect(resolved?.type).toBe('image/png')
    if (resolved === undefined) throw new Error('object URL was not registered')
    expect(Array.from(new Uint8Array(await resolved.arrayBuffer()))).toEqual(payload)
  } finally {
    URL.revokeObjectURL(url)
  }
  expect(resolveObjectURL(url)).toBeUndefined()
})

it('Request keeps the bytes and media type of a DOM Blob', async () => {
  const body = new Blob([Uint8Array.from(payload)], { type: 'image/png' })
  const request = new Request('https://example.invalid/attachment', { method: 'POST', body })
  expect(request.headers.get('content-type')).toBe('image/png')
  expect(Array.from(new Uint8Array(await request.arrayBuffer()))).toEqual(payload)
})
