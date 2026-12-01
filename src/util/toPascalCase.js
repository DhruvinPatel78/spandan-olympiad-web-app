/**
 * Converts a string to Pascal/title case.
 * Optionally splits on a given character first, then capitalizes each word.
 *
 * @example
 * toPascalCase("hello") // "Hello"
 * toPascalCase("hello world") // "Hello World"
 * toPascalCase("hello#world", "#") // "Hello World"
 *
 * @param {string} value
 * @param {string} [character] Separator to replace with spaces before casing
 * @returns {string}
 */
export default function toPascalCase(value, character) {
  let text = String(value ?? "");

  if (character != null && character !== "") {
    const parts = text.split(String(character));
    text = parts.join(" ");
  }

  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}
