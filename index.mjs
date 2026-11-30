#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import {
  getIdentifierDefault,
  getMobileSchemeDefault,
  getNameDefault,
  validateAnswers,
} from './src/answers.mjs'
import { applyEdits, LAYERS, listFileEdits, TEMPLATE_URL } from './src/template.mjs'
import { buildWorkspaceFile } from './src/workspace-file.mjs'

/** @typedef {import('./src/answers.mjs').Answers} Answers */
/** @typedef {import('./src/answers.mjs').Identity} Identity */
/** @typedef {import('./src/template.mjs').FileEdit} FileEdit */

const MINIMUM_NODE_MAJOR = 24

/** @param {string} line */
function print(line) {
  process.stdout.write(`${line}\n`)
}

/**
 * @param {string[]} args
 * @param {string} cwd
 * @returns {string}
 */
function runGit(args, cwd) {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } catch (error) {
    const detail = /** @type {{ stderr?: string }} */ (error).stderr?.trim() ?? String(error)
    throw new Error(`git ${args.join(' ')} failed in ${cwd}: ${detail}`, { cause: error })
  }
}

/**
 * A git call whose failure is an answer (no git, no email), not an error.
 * @param {string[]} args
 * @returns {string}
 */
function readGitOrEmpty(args) {
  try {
    return runGit(args, process.cwd())
  } catch {
    return ''
  }
}

/** @returns {string | undefined} */
function findEnvironmentProblem() {
  const nodeMajor = Number(process.versions.node.split('.')[0])
  if (nodeMajor < MINIMUM_NODE_MAJOR) {
    return `This needs Node ${MINIMUM_NODE_MAJOR} or later, and this is Node ${process.versions.node}.`
  }
  if (!readGitOrEmpty(['--version'])) {
    return 'This needs git on your PATH.'
  }
  if (!readGitOrEmpty(['config', 'user.email'])) {
    return 'This needs your git email first: git config --global user.email "you@example.com".'
  }
  return undefined
}

/**
 * @param {string | undefined} folderName
 * @returns {Promise<Answers>}
 */
async function askAnswers(folderName) {
  const readline = createInterface({ input: process.stdin })
  const lines = readline[Symbol.asyncIterator]()
  /** @param {string} question @param {string} defaultValue */
  const ask = async (question, defaultValue) => {
    process.stdout.write(`${question} [${defaultValue}] `)
    const { done, value } = await lines.next()
    if (done) {
      throw new Error('The questions ended before every answer was given, so nothing was written.')
    }
    // A terminal echoes the answer and its newline; piped answers are not echoed.
    if (!process.stdin.isTTY) {
      print('')
    }
    return value.trim() || defaultValue
  }
  try {
    const name = await ask('Product name', getNameDefault(folderName ?? 'my-project'))
    const identifier = await ask('Identifier', folderName ?? getIdentifierDefault(name))
    const domain = await ask('Domain', 'example.com')
    const githubOrg = await ask('GitHub organization', identifier)
    const mobileScheme = await ask('Mobile app scheme', getMobileSchemeDefault(identifier))
    return { domain, githubOrg, identifier, mobileScheme, name }
  } finally {
    readline.close()
  }
}

/**
 * @param {string} layerDirectory
 * @param {FileEdit} fileEdit
 */
function editFile(layerDirectory, fileEdit) {
  const path = join(layerDirectory, fileEdit.file)
  const result = applyEdits(
    readFileSync(path, 'utf8'),
    fileEdit.replacements,
    `${fileEdit.directory}/${fileEdit.file}`,
  )
  if (!result.success) {
    throw new Error(result.error)
  }
  writeFileSync(path, result.data)
}

/**
 * @param {string} folder
 * @param {typeof LAYERS[number]} layer
 * @param {Identity} identity
 */
function createLayer(folder, layer, identity) {
  const layerDirectory = join(folder, layer.directory)
  const url = `${TEMPLATE_URL}/${layer.repository}.git`
  print(`Cloning ${layer.repository} at ${layer.tag} into ${layer.directory}/`)
  runGit(
    [
      '-c',
      'advice.detachedHead=false',
      'clone',
      '--quiet',
      '--branch',
      layer.tag,
      url,
      layerDirectory,
    ],
    folder,
  )
  runGit(['switch', '--quiet', '--create', 'main'], layerDirectory)
  runGit(['remote', 'rename', 'origin', 'template'], layerDirectory)
  for (const fileEdit of listFileEdits(identity)) {
    if (fileEdit.directory === layer.directory) {
      editFile(layerDirectory, fileEdit)
    }
  }
  runGit(
    ['commit', '--quiet', '--all', '--message', `The project identity is ${identity.name}`],
    layerDirectory,
  )
}

/**
 * @param {string} folder
 * @param {Identity} identity
 */
function createWorkspace(folder, identity) {
  mkdirSync(folder, { recursive: true })
  try {
    for (const layer of LAYERS) {
      createLayer(folder, layer, identity)
    }
    writeFileSync(join(folder, `${identity.identifier}.code-workspace`), buildWorkspaceFile())
  } catch (error) {
    const message = /** @type {Error} */ (error).message
    throw new Error(
      `${message}\nThe folder ${folder} is left as it is. Delete it before you try again.`,
      {
        cause: error,
      },
    )
  }
}

/**
 * @param {string} folder
 * @param {Identity} identity
 */
function printNextSteps(folder, identity) {
  const { githubOrg } = identity
  print('')
  print(`${identity.name} is ready in ${folder}. Next steps:`)
  print(
    `1. Create four repos in github.com/${githubOrg}: backend, web, platform-config (private) and kiro.`,
  )
  print(
    `2. In each folder: git remote add origin git@github.com:${githubOrg}/<repo>.git && git push -u origin main`,
  )
  print('   (the .kiro folder is the kiro repo).')
  print('3. Backend: "Quick start" and "Secrets" in backend/README.md.')
  print('4. Web: "Quick start" in web/README.md.')
  print(
    '5. Write .kiro/steering/product.md, web/DESIGN.md, web/PRODUCT.md and the brand files web/README.md names.',
  )
  print('6. Template updates, in any repo: git fetch template && git merge template/main')
}

async function main() {
  const environmentProblem = findEnvironmentProblem()
  if (environmentProblem) {
    throw new Error(environmentProblem)
  }
  const folderArgument = process.argv[2]
  if (folderArgument && existsSync(resolve(folderArgument))) {
    throw new Error(`${resolve(folderArgument)} already exists. Choose a new folder.`)
  }
  const answers = await askAnswers(folderArgument && basename(resolve(folderArgument)))
  const result = validateAnswers(answers)
  if (!result.success) {
    throw new Error(result.error)
  }
  const folder = resolve(folderArgument ?? result.data.identifier)
  if (existsSync(folder)) {
    throw new Error(`${folder} already exists. Choose a new folder.`)
  }
  createWorkspace(folder, result.data)
  printNextSteps(folder, result.data)
}

main().catch((error) => {
  process.stderr.write(`\n${error instanceof Error ? error.message : String(error)}\n`)
  process.exitCode = 1
})
