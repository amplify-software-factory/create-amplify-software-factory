/** @typedef {import('./answers.mjs').Identity} Identity */
/** @template T @typedef {import('./answers.mjs').Result<T>} Result */

/**
 * @typedef {object} Replacement
 * @property {string} from
 * @property {string} to
 */

/**
 * @typedef {object} FileEdit
 * @property {string} directory
 * @property {string} file
 * @property {Replacement[]} replacements
 */

// A new CLI version bumps a tag here; a layer can release alone.
export const LAYERS = [
  { directory: 'backend', repository: 'backend', tag: 'v0.1.0' },
  { directory: 'web', repository: 'web', tag: 'v0.1.0' },
  { directory: 'platform-config', repository: 'platform-config', tag: 'v0.1.0' },
  { directory: '.kiro', repository: 'kiro', tag: 'v0.1.0' },
]

export const TEMPLATE_URL = 'https://github.com/amplify-software-factory'

/**
 * The shell line both config scripts read the organization from, overridable by the environment.
 * @param {string} githubOrg
 * @returns {string}
 */
function buildGithubOrgDefault(githubOrg) {
  return `GITHUB_ORG="\${GITHUB_ORG:-${githubOrg}}"`
}

/**
 * @param {string} text
 * @param {number} index
 * @returns {number}
 */
function getLineNumber(text, index) {
  return text.slice(0, index).split('\n').length
}

/**
 * @param {string} text
 * @param {string} from
 * @returns {number[]}
 */
function listLineNumbers(text, from) {
  const lineNumbers = []
  for (
    let index = text.indexOf(from);
    index !== -1;
    index = text.indexOf(from, index + from.length)
  ) {
    lineNumbers.push(getLineNumber(text, index))
  }
  return lineNumbers
}

/**
 * Replaces each `from` once. Refuses when a `from` is missing or repeated, so a template that changed under the CLI
 * stops it instead of leaving an old value behind.
 * @param {string} text
 * @param {Replacement[]} replacements
 * @param {string} path
 * @returns {Result<string>}
 */
export function applyEdits(text, replacements, path) {
  for (const { from } of replacements) {
    const lineNumbers = listLineNumbers(text, from)
    if (lineNumbers.length === 0) {
      return { error: `${path} no longer contains \`${from}\`.`, success: false }
    }
    if (lineNumbers.length > 1) {
      return {
        error: `${path} contains \`${from}\` more than once, on lines ${lineNumbers.join(', ')}.`,
        success: false,
      }
    }
  }
  const editedText = replacements.reduce(
    (current, { from, to }) => current.replace(from, () => to),
    text,
  )
  return { data: editedText, success: true }
}

/**
 * The identity lines of each layer, the files each layer README names in "Start a new project from this repo".
 * @param {Identity} identity
 * @returns {FileEdit[]}
 */
export function listFileEdits(identity) {
  const { domain, githubOrg, identifier, metricNamespace, mobileScheme, name, storagePrefix } =
    identity
  const githubOrgDefault = buildGithubOrgDefault(githubOrg)
  return [
    {
      directory: 'backend',
      file: 'amplify/config/project-config.ts',
      replacements: [
        { from: "displayName: 'Sampleco',", to: `displayName: '${name}',` },
        { from: "githubOrg: 'sampleco',", to: `githubOrg: '${githubOrg}',` },
        { from: "identifier: 'sampleco',", to: `identifier: '${identifier}',` },
        { from: "metricNamespace: 'Sampleco',", to: `metricNamespace: '${metricNamespace}',` },
        { from: "mobileScheme: 'com.sampleco.app',", to: `mobileScheme: '${mobileScheme}',` },
        { from: "'https://main.example.com'", to: `'https://main.${domain}'` },
        { from: "prod: ['https://example.com'],", to: `prod: ['https://${domain}'],` },
      ],
    },
    {
      directory: 'backend',
      file: 'package.json',
      replacements: [
        { from: '"name": "sampleco-backend",', to: `"name": "${identity.backendPackageName}",` },
        { from: '"description": "Sampleco backend,', to: `"description": "${name} backend,` },
      ],
    },
    {
      directory: 'web',
      file: 'src/config/project-config.ts',
      replacements: [
        { from: "const domain = 'example.com'", to: `const domain = '${domain}'` },
        { from: "const githubOrg = 'sampleco'", to: `const githubOrg = '${githubOrg}'` },
        { from: "displayName: 'Sampleco',", to: `displayName: '${name}',` },
        { from: "storagePrefix: 'sampleco',", to: `storagePrefix: '${storagePrefix}',` },
      ],
    },
    {
      directory: 'web',
      file: 'amplify.yml',
      replacements: [
        {
          from: 'echo https://example.com || echo https://main.example.com',
          to: `echo https://${domain} || echo https://main.${domain}`,
        },
      ],
    },
    {
      directory: 'web',
      file: 'scripts/config/config-pull.sh',
      replacements: [{ from: buildGithubOrgDefault('sampleco'), to: githubOrgDefault }],
    },
    {
      directory: 'web',
      file: 'public/locale-init.js',
      replacements: [{ from: "'sampleco.locale'", to: `'${storagePrefix}.locale'` }],
    },
    {
      directory: 'web',
      file: 'public/theme-init.js',
      replacements: [{ from: "'sampleco.theme'", to: `'${storagePrefix}.theme'` }],
    },
    {
      directory: 'web',
      file: 'package.json',
      replacements: [
        { from: '"description": "Sampleco web client,', to: `"description": "${name} web client,` },
      ],
    },
    {
      directory: 'web',
      file: 'DESIGN.md',
      replacements: [
        { from: '\nname: Sampleco\n', to: `\nname: ${name}\n` },
        { from: '# Design System: Sampleco', to: `# Design System: ${name}` },
      ],
    },
    {
      directory: 'platform-config',
      file: 'scripts/pull-config.sh',
      replacements: [{ from: buildGithubOrgDefault('sampleco'), to: githubOrgDefault }],
    },
    {
      directory: '.kiro',
      file: 'steering/tech.md',
      replacements: [
        {
          from: '**One GitHub organization, `sampleco`.**',
          to: `**One GitHub organization, \`${githubOrg}\`.**`,
        },
      ],
    },
  ]
}
