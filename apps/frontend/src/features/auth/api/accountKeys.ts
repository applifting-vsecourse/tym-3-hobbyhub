export const accountKeys = {
  all: () => ["account"] as const,
  deletion: () => [...accountKeys.all(), "deletion"] as const,
}
