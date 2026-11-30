/**
 * @typedef {object} Answers
 * @property {string} domain
 * @property {string} githubOrg
 * @property {string} identifier
 * @property {string} mobileScheme
 * @property {string} name
 */

/**
 * @typedef {object} DerivedIdentity
 * @property {string} backendPackageName
 * @property {string} metricNamespace
 * @property {string} storagePrefix
 */

/** @typedef {Answers & DerivedIdentity} Identity */

/**
 * @template T
 * @typedef {{ success: true, data: T } | { success: false, error: string }} Result
 */

// Each rule refuses what would break a file the CLI writes the value into: TypeScript and JSON strings, YAML front
// matter, shell defaults, AWS resource names.
const ANSWER_RULES = [
  {
    error:
      'The product name needs 1 to 40 letters, digits, spaces or the symbols . & + -, and starts with a letter.',
    field: 'name',
    pattern: /^\p{L}[\p{L}\p{N} .&+-]{0,39}$/u,
  },
  {
    error:
      'The identifier needs lowercase letters, digits and single hyphens, starts with a letter, and has at most 20 characters.',
    field: 'identifier',
    pattern: /^(?=.{1,20}$)[a-z][a-z0-9]*(-[a-z0-9]+)*$/,
  },
  {
    error: 'The domain needs to be a lowercase hostname, such as example.com.',
    field: 'domain',
    pattern: /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/,
  },
  {
    error:
      'The GitHub organization needs letters, digits and single hyphens, at most 39 characters, with no hyphen at either end.',
    field: 'githubOrg',
    pattern: /^(?=.{1,39}$)[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*$/,
  },
  {
    error:
      'The mobile app scheme needs at least three parts joined by dots, each lowercase letters and digits starting with a letter, such as com.example.app.',
    field: 'mobileScheme',
    pattern: /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/,
  },
]

/**
 * @param {string} identifier
 * @returns {string}
 */
function buildPascalCase(identifier) {
  return identifier
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('')
}

/**
 * The folder name as words, each capitalised: `my-project` → `My Project`.
 * @param {string} folderName
 * @returns {string}
 */
export function getNameDefault(folderName) {
  return folderName
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/**
 * The name in kebab form, cut to the 20 characters an identifier allows: `Zeta & Co.` → `zeta-co`.
 * @param {string} name
 * @returns {string}
 */
export function getIdentifierDefault(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^[^a-z]+/, '')
    .slice(0, 20)
    .replace(/-+$/, '')
}

/**
 * @param {string} identifier
 * @returns {string}
 */
export function getMobileSchemeDefault(identifier) {
  return `com.${identifier.replaceAll('-', '')}.app`
}

/**
 * The CloudWatch namespace: the name without spaces or symbols. A name with no ASCII letters or digits falls back to
 * the identifier in PascalCase, since a namespace is ASCII.
 * @param {string} name
 * @param {string} identifier
 * @returns {string}
 */
export function getMetricNamespace(name, identifier) {
  return name.replace(/[^A-Za-z0-9]/g, '') || buildPascalCase(identifier)
}

/**
 * Checks every answer, in the order they are asked, and adds the values derived from them.
 * @param {Answers} answers
 * @returns {Result<Identity>}
 */
export function validateAnswers(answers) {
  const failedRule = ANSWER_RULES.find(
    (rule) => !rule.pattern.test(answers[/** @type {keyof Answers} */ (rule.field)]),
  )
  if (failedRule) {
    return { error: failedRule.error, success: false }
  }
  return {
    data: {
      ...answers,
      backendPackageName: `${answers.identifier}-backend`,
      metricNamespace: getMetricNamespace(answers.name, answers.identifier),
      storagePrefix: answers.identifier,
    },
    success: true,
  }
}
