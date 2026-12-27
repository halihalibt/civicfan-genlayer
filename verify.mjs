import { createClient } from 'genlayer-js'
import { studionet } from 'genlayer-js/chains'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

const rpc = createClient({ chain: studionet })
const proof = JSON.parse(readFileSync('evidence.json'))
const code = readFileSync('contract.py', 'utf8')
const { address, transactions, records } = proof
assert.equal(await rpc.getChainId(), 61999)
assert.equal(proof.chain, 61999)
assert.equal(
  createHash('sha256').update(code).digest('hex'),
  proof.sourceSha256,
)
assert.equal(await rpc.getContractCode(address), code)
assert.equal(records.length + 1, transactions.length)
assert.equal(new Set(transactions.map((t) => t.hash)).size, transactions.length)
const read = async (functionName, ...args) =>
  JSON.parse(
    await rpc.readContract({
      address,
      functionName,
      args,
      transactionHashVariant: 'latest-final',
    }),
  )
const latest = new Map()
for (const [i, entry] of transactions.entries()) {
  const tx = await rpc.request({
    method: 'eth_getTransactionByHash',
    params: [entry.hash],
  })
  assert.equal(tx.hash, entry.hash)
  assert.equal(tx.to_address.toLowerCase(), address.toLowerCase())
  assert.equal(tx.from_address.toLowerCase(), entry.actor.toLowerCase())
  assert.equal(tx.status, 'FINALIZED')
  assert.equal(tx.txExecutionResultName, 'FINISHED_WITH_RETURN')
  assert.equal(tx.result, 1)
  assert.ok(
    Object.values(tx.consensus_data.votes).filter((v) => v === 'agree')
      .length >= 3,
  )
  if (i) {
    const r = records[i - 1]
    latest.set(r.id, r.state)
  }
  console.log(entry.method, entry.hash, tx.status)
}
for (const [id, state] of latest) {
  const current = await read('inspect', id)
  if (
    current.state === 'PUBLISHED' &&
    ['READY', 'REPAIR'].includes(state.state)
  ) {
    assert.ok(current.witness && current.witness !== current.clerk)
    delete current.witness
    current.state = state.state
  }
  assert.deepEqual(current, state)
}
console.log('Verified source, receipts and finalized state for', address)
