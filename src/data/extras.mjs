// Preise pro Aufenthalt in Eurocent. Der Hundetarif ist gestaffelt, nicht je Hund gleich.
export const extraPrices = Object.freeze({
  linen: 1200, towels: 900, cot: 500, chair: 500, firstDog: 4600, secondDog: 2300,
});

export function extraLines(selection) {
  const lines = [];
  for (const [key, label] of Object.entries({linen:'Bettwäsche', towels:'Handtuchpakete', cot:'Babybett', chair:'Hochstuhl'})) {
    if (selection[key]) lines.push({key, label, quantity: selection[key], cents: selection[key] * extraPrices[key]});
  }
  if (selection.dogs) lines.push({key:'dogs', label:'Hundepauschale', quantity:selection.dogs,
    cents: extraPrices.firstDog + (selection.dogs === 2 ? extraPrices.secondDog : 0)});
  return lines;
}
