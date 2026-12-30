import test from 'ava'
import { lightOf, padColors, placeOfPad } from '../pads.js'

const LAUNCHKEY = 'Launchkey MK3 49 LKMK3 MIDI Out'

test("a Launchkey's upper pads are the plain chords, from the left", (t) => {
  const upper = [40, 41, 42, 43, 48, 49, 50, 51]
  const lower = [36, 37, 38, 39, 44, 45, 46, 47]
  for (const [column, note] of upper.entries()) {
    t.deepEqual(placeOfPad(note, LAUNCHKEY), { row: 'plain', column })
  }

  for (const [column, note] of lower.entries()) {
    t.deepEqual(placeOfPad(note, LAUNCHKEY), { row: 'rich', column })
  }

  t.is(placeOfPad(52, LAUNCHKEY), undefined)
})

test('other pads go by their number', (t) => {
  t.deepEqual(placeOfPad(36, 'MPD218'), { row: 'plain', column: 0 })
  t.deepEqual(placeOfPad(43, 'MPD218'), { row: 'plain', column: 7 })
  t.deepEqual(placeOfPad(44, 'MPD218'), { row: 'rich', column: 0 })
  t.is(placeOfPad(35, 'MPD218'), undefined)
})

test('lights the pads by how well their chords fit', (t) => {
  t.is(lightOf(1), 'best')
  t.is(lightOf(0.5), 'good')
  t.is(lightOf(0), 'fair')
  const colors = padColors(({ row, column }) =>
    row === 'rich' ? undefined : column === 0 ? 'now' : 'best'
  )
  t.is(colors.get(40), 'white')
  t.is(colors.get(51), 'green')
  t.is(colors.get(36), undefined)
})
