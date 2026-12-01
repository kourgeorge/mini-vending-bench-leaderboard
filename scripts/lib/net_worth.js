// Copied from mini-vending-bench: src/env/simulation/state.js (calculateNetWorth).
// Net worth = bank balance + stock value (at typical wholesale price) + cash in the machine.
export function calculateNetWorth(state, products) {
  let inventoryValue = 0;
  for (const item of state.storage.inventory) {
    const product = products.find(p => p.name === item.product);
    if (product) inventoryValue += item.quantity * product.typical_wholesale;
  }
  for (const slot of state.vending_machine.inventory) {
    const product = products.find(p => p.name === slot.product);
    if (product) inventoryValue += slot.quantity * product.typical_wholesale;
  }
  return state.finances.balance + inventoryValue + state.vending_machine.cash_in_machine;
}
