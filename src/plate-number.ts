// Lithuanian plate formats: ABC123, EV1234, T12345, P12345, 123AB, AB123, H1234(5), 123456
const PLATE_PATTERN =
	/^([A-Z]{3}\d{3}|E[A-Z]\d{4}|T\d{5}|P\d{5}|\d{3}[A-Z]{2}|[A-Z]{2}\d{3}|H\d{4,5}|\d{6})$/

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
