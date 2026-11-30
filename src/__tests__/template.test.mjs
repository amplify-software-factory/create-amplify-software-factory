import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { validateAnswers } from '../answers.mjs'
import { applyEdits, LAYERS, listFileEdits } from '../template.mjs'

describe('applyEdits', () => {
  it('replaces a value found once', () => {
    const result = applyEdits(
      "a\nname: 'Sampleco'\nb\n",
      [{ from: "'Sampleco'", to: "'Zeta'" }],
      'x.ts',
    )
    assert.deepEqual(result, { data: "a\nname: 'Zeta'\nb\n", success: true })
  })

  it('writes a replacement with $ signs as it is', () => {
    const result = applyEdits('price: old', [{ from: 'old', to: '$& and $1' }], 'x.txt')
    assert.deepEqual(result, { data: 'price: $& and $1', success: true })
  })

  it('stops naming the file when a value is missing', () => {
    const result = applyEdits('a\nb\n', [{ from: 'Sampleco', to: 'Zeta' }], 'web/DESIGN.md')
    assert.deepEqual(result, {
      error: 'web/DESIGN.md no longer contains `Sampleco`.',
      success: false,
    })
  })

  it('stops naming the file and lines when a value is there twice', () => {
    const result = applyEdits(
      'Sampleco\nb\nSampleco\n',
      [{ from: 'Sampleco', to: 'Zeta' }],
      'web/DESIGN.md',
    )
    assert.deepEqual(result, {
      error: 'web/DESIGN.md contains `Sampleco` more than once, on lines 1, 3.',
      success: false,
    })
  })

  it('checks every value before changing any', () => {
    const result = applyEdits(
      'Sampleco\n',
      [
        { from: 'Sampleco', to: 'Zeta' },
        { from: 'example.com', to: 'zeta.dev' },
      ],
      'x.ts',
    )
    assert.equal(result.success, false)
  })
})

describe('listFileEdits', () => {
  const result = validateAnswers({
    domain: 'zeta.dev',
    githubOrg: 'zeta-org',
    identifier: 'zeta-tools',
    mobileScheme: 'com.zetatools.app',
    name: 'Zeta Tools',
  })
  assert.ok(result.success)
  const fileEdits = listFileEdits(result.data)

  it('edits a file only in a layer the CLI clones', () => {
    const directories = new Set(LAYERS.map((layer) => layer.directory))
    for (const fileEdit of fileEdits) {
      assert.ok(directories.has(fileEdit.directory), fileEdit.directory)
    }
  })

  it('edits every layer', () => {
    for (const layer of LAYERS) {
      assert.ok(
        fileEdits.some((fileEdit) => fileEdit.directory === layer.directory),
        layer.directory,
      )
    }
  })

  it('leaves no sample value in what it writes', () => {
    for (const { replacements } of fileEdits) {
      for (const { to } of replacements) {
        assert.doesNotMatch(to, /sampleco|example\.com/i, to)
      }
    }
  })

  it('writes the shell default the way the scripts read it', () => {
    const pullConfig = fileEdits.find((fileEdit) => fileEdit.file === 'scripts/pull-config.sh')
    assert.equal(pullConfig?.replacements[0]?.to, `GITHUB_ORG="\${GITHUB_ORG:-zeta-org}"`)
  })
})
