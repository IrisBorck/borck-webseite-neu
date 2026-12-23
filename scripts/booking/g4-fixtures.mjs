// Non-existent bank code, made only in memory. Never printed or shipped as a destination.
export function testBank(variant=1){
 const local=String(variant).padStart(18,'0');
 const check=98n-BigInt(local+'131400')%97n;
 return {holder:'Musterkonto '+variant,iban:'DE'+String(check).padStart(2,'0')+local,bic:''};
}
