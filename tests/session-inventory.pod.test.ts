import { afterAll, expect, it } from 'vitest'
import { Session } from '@inrupt/solid-client-authn-node'
import { drizzle } from '@undefineds.co/drizzle-solid'
import { listSessionInventory, sessionInventoryResourceId, syncSessionInventory } from '../src/session-inventory'
import { sessionResource } from '../src/session'
import { startLocalXpod, type LocalXpodTestPod } from './utils/local-xpod'

let pod: LocalXpodTestPod | undefined
let session: Session | undefined
let otherPod: LocalXpodTestPod | undefined
let otherSession: Session | undefined
afterAll(async () => { await session?.logout(); await otherSession?.logout(); await pod?.stop(); await otherPod?.stop() })
it('persists native inventory in an isolated Pod with stable identity and full pagination', async () => {
  pod = await startLocalXpod()
  session = new Session()
  await session.login({ clientId: pod.clientId, clientSecret: pod.clientSecret, oidcIssuer: pod.oidcIssuer, tokenType: 'DPoP' })
  const db = drizzle(session, { podUrl: pod.podUrl, schema: { sessionResource }, disableInteropDiscovery: true, resourcePreparation: 'strict' })
  await db.init([sessionResource])
  const first = { device: 'mini-fixture', harness: 'codex' as const, sessionId: 'native-1', updatedAt: 1700000000000, archived: false }
  expect(await syncSessionInventory(db, pod.webId, [first])).toEqual({ written: 1, unchanged: 0 })
  const second = { ...first, updatedAt: first.updatedAt + 1, archived: true }
  expect(await syncSessionInventory(db, pod.webId, [second])).toEqual({ written: 1, unchanged: 0 })
  expect(await syncSessionInventory(db, pod.webId, [second])).toEqual({ written: 0, unchanged: 1 })
  const id = await sessionInventoryResourceId(pod.webId, first)
  const actual = await db.findById(sessionResource, id)
  expect(actual?.id).toBe(id)
  expect(actual?.status).toBe('archived')
  const more = Array.from({ length: 101 }, (_, i) => ({ ...first, device: 'macbook-fixture', sessionId: `native-${i}`, subagent: true }))
  expect(await syncSessionInventory(db, pod.webId, more)).toEqual({ written: 101, unchanged: 0 })
  const listed = await listSessionInventory(db, pod.webId)
  expect(listed).toHaveLength(102)
  expect(listed).toContainEqual(second)
  expect(listed.filter(item => item.subagent)).toHaveLength(101)
  expect(await syncSessionInventory(db, pod.webId, more)).toEqual({ written: 0, unchanged: 101 })
  otherPod = await startLocalXpod()
  otherSession = new Session()
  await otherSession.login({ clientId: otherPod.clientId, clientSecret: otherPod.clientSecret, oidcIssuer: otherPod.oidcIssuer, tokenType: 'DPoP' })
  const otherDb = drizzle(otherSession, { podUrl: otherPod.podUrl, schema: { sessionResource }, disableInteropDiscovery: true, resourcePreparation: 'strict' })
  await otherDb.init([sessionResource])
  expect(await syncSessionInventory(otherDb, otherPod.webId, [first])).toEqual({ written: 1, unchanged: 0 })
  expect(await listSessionInventory(otherDb, otherPod.webId)).toEqual([first])
  expect(await listSessionInventory(db, pod.webId)).toHaveLength(102)

}, 240000)
