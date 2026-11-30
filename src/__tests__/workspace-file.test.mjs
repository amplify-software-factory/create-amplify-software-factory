import assert from 'node:assert/strict'
import { it } from 'node:test'
import { buildWorkspaceFile } from '../workspace-file.mjs'

it('lists the three layer folders and formats with Biome on save', () => {
  const workspace = JSON.parse(buildWorkspaceFile())
  assert.deepEqual(
    workspace.folders.map((/** @type {{ path: string }} */ folder) => folder.path),
    ['backend', 'web', 'platform-config'],
  )
  assert.equal(workspace.settings['editor.defaultFormatter'], 'biomejs.biome')
  assert.equal(workspace.settings['editor.formatOnSave'], true)
  assert.deepEqual(workspace.settings['editor.codeActionsOnSave'], {
    'source.fixAll.biome': 'explicit',
  })
  assert.equal(workspace.settings['typescript.autoClosingTags'], false)
})
