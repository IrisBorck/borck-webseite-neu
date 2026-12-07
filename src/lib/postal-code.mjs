// Free-text countries without a known rule keep the existing international address field.
const formats = [
  {countries:['de','deu','d','deutschland','germany','allemagne'], pattern:/^[0-9]{5}$/, hint:'Bitte gib für Deutschland genau fünf Ziffern ein.'},
  {countries:['at','aut','österreich','austria','ch','che','schweiz','suisse','svizzera','switzerland','dk','dänemark','denmark','no','norwegen','norway'], pattern:/^[0-9]{4}$/, hint:'Bitte gib für dieses Land vier Ziffern ein.'},
  {countries:['nl','niederlande','netherlands'], pattern:/^[1-9][0-9]{3} ?[a-z]{2}$/i, hint:'Bitte gib vier Ziffern und zwei Buchstaben ein.'},
  {countries:['pl','polen','poland'], pattern:/^[0-9]{2}-[0-9]{3}$/, hint:'Bitte gib die Postleitzahl im Format 00-000 ein.'},
  {countries:['ca','kanada','canada'], pattern:/^[a-z][0-9][a-z] ?[0-9][a-z][0-9]$/i, hint:'Bitte gib die Postleitzahl im Format A1A 1A1 ein.'}
];
export function postalCodeError(country, code) {
  const rule=formats.find(item=>item.countries.includes(country.trim().toLowerCase()));
  return rule && !rule.pattern.test(code.trim()) ? rule.hint : '';
}
