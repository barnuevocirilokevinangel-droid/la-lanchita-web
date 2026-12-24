import assert from 'node:assert/strict'
import test from 'node:test'

test('La ruta real sin configuración no permite escribir pruebas en otra base', async () => {
  globalThis.location = { pathname: '/pos/centro/caja' }
  const { auth, db } = await import('../src/pos/services/firebase.js')
  const { iniciarDemo } = await import('../src/pos/services/seed.js')
  assert.equal(auth, null)
  assert.equal(db, null)
  assert.throws(iniciarDemo, /demostración/)
})
