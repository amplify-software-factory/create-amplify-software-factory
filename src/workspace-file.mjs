// `.kiro/` is not a folder here: it sits at the workspace root, where the IDE reads steering.
const WORKSPACE_FOLDERS = ['backend', 'web', 'platform-config']

/**
 * The `.code-workspace` file: one folder per layer, Biome as the formatter on save.
 * @returns {string}
 */
export function buildWorkspaceFile() {
  const workspace = {
    folders: WORKSPACE_FOLDERS.map((folder) => ({ name: folder, path: folder })),
    settings: {
      'editor.codeActionsOnSave': { 'source.fixAll.biome': 'explicit' },
      'editor.defaultFormatter': 'biomejs.biome',
      'editor.formatOnSave': true,
      'typescript.autoClosingTags': false,
    },
  }
  return `${JSON.stringify(workspace, null, 2)}\n`
}
