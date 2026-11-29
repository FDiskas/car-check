// Standard Lithuanian formats (ABC123, EV1234, T12345, 123AB, …) and vanity
// plates (1–6 Latin letters and/or digits) all fit this shape.
const PLATE_PATTERN = /^[A-Z0-9]{1,6}$/

export class PlateNumber {
	private constructor(private readonly value: string) {}

	static tryParse(raw: string): PlateNumber | null {
		const normalized = raw.replace(/[\s-]/g, '').toUpperCase()
		if (!PLATE_PATTERN.test(normalized)) return null
		return new PlateNumber(normalized)
	}

	toString(): string {
		return this.value
	}
}
