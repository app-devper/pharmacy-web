/** Rounds baht to the satang, as pharmacy-api does (sales/money.go). */
export const round2 = (n: number): number => Math.round(n * 100) / 100
