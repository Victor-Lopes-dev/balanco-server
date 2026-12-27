export function formatInventoryLine(storeCode: string, productCode: string, quantity: number): string {
  const loja = storeCode.padStart(4, '0').slice(0, 4);
  const produto = productCode.padStart(10, '0').slice(0, 10);
  const qtd = String(quantity).padStart(4, '0').slice(0, 4);

  return `${loja}${produto}${qtd}`;
}
