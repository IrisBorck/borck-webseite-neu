// Render existing confirmed price snapshots as well as newly calculated quotes.
export function bookingLineLabel(line){
 if(line.key==='accommodation')return 'Unterkunftspreis';
 if(line.key==='visitorTax')return line.label.replace('1 Erwachsene /','1 Erwachsener /');
 return (line.quantity>1?line.quantity+' × ':'')+line.label;
}
