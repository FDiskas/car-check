const MARKUP_ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
}

/** Safe inside HTML or XML text and quoted attribute values */
export const escapeMarkup = (text: string): string =>
	text.replace(/[&<>"']/g, (char) => MARKUP_ESCAPES[char]!)
