import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  getIdentifierDefault,
  getMetricNamespace,
  getMobileSchemeDefault,
  getNameDefault,
  validateAnswers,
} from '../answers.mjs'

const VALID_ANSWERS = {
  domain: 'example.com',
  githubOrg: 'my-project',
  identifier: 'my-project',
  mobileScheme: 'com.myproject.app',
  name: 'My Project',
}

/** @param {Partial<typeof VALID_ANSWERS>} change */
function readError(change) {
  const result = validateAnswers({ ...VALID_ANSWERS, ...change })
  return result.success ? undefined : result.error
}

describe('defaults', () => {
  it('derives every default from my-project', () => {
    assert.equal(getNameDefault('my-project'), 'My Project')
    assert.equal(getIdentifierDefault('My Project'), 'my-project')
    assert.equal(getMobileSchemeDefault('my-project'), 'com.myproject.app')
  })

  it('keeps digits in zeta2', () => {
    assert.equal(getNameDefault('zeta2'), 'Zeta2')
    assert.equal(getIdentifierDefault('Zeta2'), 'zeta2')
    assert.equal(getMobileSchemeDefault('zeta2'), 'com.zeta2.app')
  })

  it('turns symbols into single hyphens, drops a leading digit and cuts at 20 characters', () => {
    assert.equal(getIdentifierDefault('Zeta & Co.'), 'zeta-co')
    assert.equal(getIdentifierDefault('3 Little Pigs'), 'little-pigs')
    assert.equal(getIdentifierDefault('The Very Long Product Name'), 'the-very-long-produc')
    assert.equal(getIdentifierDefault('Twenty Characters Ok-'), 'twenty-characters-ok')
  })
})

describe('derived values', () => {
  it('builds the metric namespace from the name without spaces or symbols', () => {
    assert.equal(getMetricNamespace('Zeta & Co.', 'zeta-co'), 'ZetaCo')
  })

  it('falls back to the identifier when the name has no ASCII letters', () => {
    assert.equal(getMetricNamespace('星桥', 'star-bridge'), 'StarBridge')
  })

  it('adds the storage prefix and backend package name', () => {
    const result = validateAnswers(VALID_ANSWERS)
    assert.ok(result.success)
    assert.equal(result.data.storagePrefix, 'my-project')
    assert.equal(result.data.backendPackageName, 'my-project-backend')
    assert.equal(result.data.metricNamespace, 'MyProject')
  })
})

describe('validateAnswers', () => {
  it('accepts the defaults', () => {
    assert.equal(readError({}), undefined)
  })

  it('refuses a name with quotes, a leading digit or over 40 characters', () => {
    assert.match(readError({ name: "Zeta's" }) ?? '', /^The product name/)
    assert.match(readError({ name: '3M' }) ?? '', /^The product name/)
    assert.match(readError({ name: 'a'.repeat(41) }) ?? '', /^The product name/)
    assert.equal(readError({ name: '星桥 Tools & Co.' }), undefined)
  })

  it('refuses an identifier with capitals, underscores, double hyphens, a leading digit or over 20 characters', () => {
    for (const identifier of [
      'Zeta',
      'zeta_tools',
      'zeta--tools',
      '2zeta',
      'zeta-',
      'a'.repeat(21),
    ]) {
      assert.match(readError({ identifier }) ?? '', /^The identifier/, identifier)
    }
    assert.equal(readError({ identifier: 'a'.repeat(20) }), undefined)
  })

  it('refuses a domain that is not a lowercase hostname', () => {
    for (const domain of [
      'localhost',
      'Example.com',
      'https://example.com',
      'example.com/',
      '-a.com',
      'a..com',
    ]) {
      assert.match(readError({ domain }) ?? '', /^The domain/, domain)
    }
    assert.equal(readError({ domain: 'app.zeta-tools.co.uk' }), undefined)
  })

  it('refuses a GitHub organization with an edge hyphen, a double hyphen or over 39 characters', () => {
    for (const githubOrg of ['-zeta', 'zeta-', 'ze--ta', 'ze_ta', 'a'.repeat(40)]) {
      assert.match(readError({ githubOrg }) ?? '', /^The GitHub organization/, githubOrg)
    }
    assert.equal(readError({ githubOrg: 'Zeta-Tools' }), undefined)
  })

  it('refuses a mobile scheme with fewer than three parts, capitals or a part starting with a digit', () => {
    for (const mobileScheme of [
      'zeta.app',
      'com.Zeta.app',
      'com.2zeta.app',
      'com.zeta-tools.app',
      'zetatools',
    ]) {
      assert.match(readError({ mobileScheme }) ?? '', /^The mobile app scheme/, mobileScheme)
    }
    assert.equal(readError({ mobileScheme: 'com.zeta2.app' }), undefined)
  })
})
