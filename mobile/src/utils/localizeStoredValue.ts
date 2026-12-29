import { translations } from "../i18n"

const getNestedValue = (source: unknown, keyPath: string): unknown =>
  keyPath.split(".").reduce<unknown>((value, key) => {
    if (value === null || typeof value !== "object" || !(key in value)) {
      return undefined
    }
    return (value as Record<string, unknown>)[key]
  }, source)

export const localizeStoredValue = (
  value: string | null | undefined,
  keyPaths: readonly string[],
  t: (keyPath: string) => string
): string => {
  if (!value) return value || ""

  const matchingKeyPath = keyPaths.find((keyPath) =>
    Object.values(translations).some(
      (locale) => getNestedValue(locale, keyPath) === value
    )
  )

  return matchingKeyPath ? t(matchingKeyPath) : value
}
