import test from 'ava'
import { eventually } from '@gfargo/tsoundkit/testing'
import { renderSized } from '@gfargo/tsoundkit/testing/ink'
import { cellWidth } from '@gfargo/tsoundkit/text'
import React from 'react'
import App from '../ui/app.js'
import { makeGuide } from './helpers.js'

const show = (key: string, columns = 80, rows = 24) => {
  const made = makeGuide(key)
  const app = renderSized(<App guide={made.guide} />, columns, rows)
  return { ...made, ...app, text: () => app.lastFrame() ?? '' }
}

test('shows the chord, the ones to go to and where their notes are', async (t) => {
  const { jam, pass, text } = show('D celtic')
  jam.sound('tpiano', 50, 57, 62, 65)
  pass(1)
  t.true(
    await eventually(() => /Now {3}Dm {3}D F A {2}from tPiano/v.test(text())),
    text()
  )
  t.regex(text(), /1 Dm +2 F +3 Gsus4 +4 Am +5 C/v)
  t.regex(text(), /Next +\w+/v)
  t.regex(text(), /plays on tPiano/v)
})

test('plays a chord with a number key, and a richer one with Shift', async (t) => {
  const { jam, stdin } = show('C major')
  stdin.write('2')
  t.true(await eventually(() => jam.played.length > 0))
  t.is(jam.played[0]![0]! % 12, 2)
  stdin.write('!')
  t.true(await eventually(() => jam.played.some((notes) => notes.length === 5)))
})

test('fits the smallest window and says so in one too small', (t) => {
  for (const [columns, rows] of [
    [40, 14],
    [60, 16],
    [120, 40],
  ] as const) {
    const { text } = show('C major', columns, rows)
    const lines = text().split('\n')
    t.true(lines.length <= rows, `${columns}×${rows}`)
    t.true(lines.every((line) => cellWidth(line) <= columns))
    t.regex(text(), /Bdim|Bd/v)
    t.regex(text(), /C {2}D {2}E/v)
  }

  t.regex(show('C major', 30, 10).text(), /needs a bigger window/v)
})

test('names only the keys that are in the key', (t) => {
  const { text } = show('D celtic')
  t.regex(text(), / C {2}D {2}E {2}F {2}G {2}A {2}· /v)
  t.regex(show('F major').text(), /Bb/v)
})

test('says what to do before a key is known', (t) => {
  t.regex(show('').text(), /Play a few notes in any app/v)
})
