/** Numero con il nome concordato: «1 oggetto», «3 oggetti», «0 oggetti». */
export function conta(n: number, singolare: string, plurale: string): string {
  return `${n} ${n === 1 ? singolare : plurale}`
}
