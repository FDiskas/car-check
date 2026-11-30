import { envNumber } from './env'
import type { VehicleRequest } from './plate-lookup'

const MAX_BROWSER_CONCURRENCY = envNumber('MAX_BROWSER_CONCURRENCY', 2)
const REGITRA_WORKER_TIMEOUT_MS = envNumber('REGITRA_WORKER_TIMEOUT_MS', 90000)
// Time a worker gets after SIGTERM to kill its Chrome before it is SIGKILLed
const WORKER_KILL_GRACE_MS = 5000

class Semaphore {
	private active = 0
	private readonly queue: Array<() => void> = []

	constructor(private readonly max: number) {}

	async run<T>(task: () => Promise<T>): Promise<T> {
		if (this.active >= this.max) {
			await new Promise<void>((resolve) => this.queue.push(resolve))
		}

		this.active += 1
		try {
			return await task()
		} finally {
			this.active -= 1
			this.queue.shift()?.()
		}
	}
}

const browserSemaphore = new Semaphore(Math.max(1, MAX_BROWSER_CONCURRENCY))

const runRegitraWorker = async (payload: VehicleRequest) => {
	const encodedPayload = Buffer.from(
		JSON.stringify(payload),
		'utf8'
	).toString('base64')

	const worker = Bun.spawn({
		cmd: [process.execPath, 'src/regitra-worker.ts', encodedPayload],
		stdout: 'pipe',
		stderr: 'pipe'
	})

	let forceKill: Timer | undefined
	const timeout = setTimeout(() => {
		worker.kill('SIGTERM')
		forceKill = setTimeout(() => worker.kill('SIGKILL'), WORKER_KILL_GRACE_MS)
	}, REGITRA_WORKER_TIMEOUT_MS)

	try {
		const [stdout, stderr, exitCode] = await Promise.all([
			new Response(worker.stdout).text(),
			new Response(worker.stderr).text(),
			worker.exited
		])

		if (exitCode !== 0) {
			throw new Error(
				stderr.trim() || `Regitra worker exited with code ${exitCode}`
			)
		}

		const output = stdout.trim()
		if (!output) throw new Error('Regitra worker returned empty output')

		return JSON.parse(output)
	} finally {
		clearTimeout(timeout)
		clearTimeout(forceKill)
	}
}

export const fetchVehicle = async (
	request: VehicleRequest
): Promise<Record<string, unknown>> =>
	browserSemaphore.run(async () => {
		try {
			return await runRegitraWorker(request)
		} catch (error: any) {
			return {
				error: 'Automation worker failed',
				details: error.message
			}
		}
	})
