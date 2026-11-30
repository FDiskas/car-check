import { afterEach, describe, expect, it, spyOn } from 'bun:test'
import { envNumber, envString, envUrl } from './env'

const NAME = 'CAR_CHECK_ENV_TEST'

afterEach(() => {
	delete Bun.env[NAME]
})

const withValue = (value: string) => {
	Bun.env[NAME] = value
}

describe('envString', () => {
	it('when unset, returns the fallback', () => {
		expect(envString(NAME, 'cache')).toBe('cache')
	})

	it('when empty, returns the fallback', () => {
		withValue('')
		expect(envString(NAME, 'cache')).toBe('cache')
	})

	it('when only whitespace, returns the fallback', () => {
		withValue('   ')
		expect(envString(NAME, 'cache')).toBe('cache')
	})

	it('returns a configured value without surrounding whitespace', () => {
		withValue(' /data/cache ')
		expect(envString(NAME, 'cache')).toBe('/data/cache')
	})
})

describe('envNumber', () => {
	it('when unset, returns the fallback', () => {
		expect(envNumber(NAME, 90000)).toBe(90000)
	})

	it('when empty, returns the fallback instead of 0', () => {
		withValue('')
		expect(envNumber(NAME, 90000)).toBe(90000)
	})

	it('returns a configured number', () => {
		withValue('120000')
		expect(envNumber(NAME, 90000)).toBe(120000)
	})

	it('when not a number, returns the fallback', () => {
		spyOn(console, 'warn').mockImplementation(() => {})
		withValue('24h')
		expect(envNumber(NAME, 90000)).toBe(90000)
	})

	it('when 0, returns the fallback', () => {
		spyOn(console, 'warn').mockImplementation(() => {})
		withValue('0')
		expect(envNumber(NAME, 90000)).toBe(90000)
	})

	it('when negative, returns the fallback', () => {
		spyOn(console, 'warn').mockImplementation(() => {})
		withValue('-5')
		expect(envNumber(NAME, 90000)).toBe(90000)
	})

	it('warns about a value it ignores', () => {
		const warn = spyOn(console, 'warn').mockImplementation(() => {})
		withValue('24h')
		envNumber(NAME, 90000)
		expect(warn).toHaveBeenCalledWith(
			`${NAME}="24h" is not a positive number, using 90000`
		)
	})
})

describe('envUrl', () => {
	it('when empty, returns the fallback', () => {
		withValue('')
		expect(envUrl(NAME, 'https://car.coders.lt')).toBe(
			'https://car.coders.lt'
		)
	})

	it('returns a configured URL', () => {
		withValue('http://localhost:3000')
		expect(envUrl(NAME, 'https://car.coders.lt')).toBe(
			'http://localhost:3000'
		)
	})

	it('when not a URL, returns the fallback', () => {
		spyOn(console, 'warn').mockImplementation(() => {})
		withValue('car.coders.lt')
		expect(envUrl(NAME, 'https://car.coders.lt')).toBe(
			'https://car.coders.lt'
		)
	})
})
