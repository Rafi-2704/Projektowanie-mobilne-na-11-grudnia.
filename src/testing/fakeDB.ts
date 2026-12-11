export function createFakeDb(initialMeta: Record<string, string> = {}) {
	const meta = new Map<string, string>(Object.entries(initialMeta))

	return {
		meta,
		getFirstAsync: jest.fn(async (_sql: string, params: unknown[] = []) => {
			const key = String(params[0])
			return meta.has(key) ? { value: meta.get(key) as string } : null
		}),
		runAsync: jest.fn(async (_sql: string, params: unknown[] = []) => {
			meta.set(String(params[0]), String(params[1]))
		}),
	}
}
