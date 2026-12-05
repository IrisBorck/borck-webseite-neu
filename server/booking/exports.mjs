import {requireThat} from './domain.mjs';
export const contactHeader='Kunden-Nr.;Anrede;Titel;Nachname;Vorname;Organisation;Namenszusatz;Position;Kategorie;IBAN;BIC;Umsatzsteuer-ID;Strasse;PLZ;Ort;Land;Adress-Kategorie;Telefon;Telefon-Kategorie;Mobil;Fax;E-Mail;E-Mail-Kategorie;Webseite;Webseiten-Kategorie;Beschreibung;Geburtstag;Tags;Debitoren-Nr;Kreditoren-Nr.;Leitweg-ID / Leitwegsnummer;Steuernummer;Skonto Tage;Skonto Prozent;Zahlungsziel Tage;Kundenrabatt;Ist Kundenrabatt prozentual';
export function customerCsv(guest){
 const fields={Vorname:guest.firstName,Nachname:guest.lastName,Strasse:[guest.street,guest.houseNumber].filter(Boolean).join(' '),PLZ:guest.postalCode,Ort:guest.city,Land:guest.country,'E-Mail':guest.email};
 function cell(value){
  const s=String(value??'');
  requireThat(!/^[\s\uFEFF]*[=+@－\-＝＋＠]/u.test(s)&&!/[\u0000-\u001f\u007f]/u.test(s),'unsafe_csv_value');
  return '"'+s.replaceAll('"','""')+'"';
 }
 return contactHeader+'\r\n'+contactHeader.split(';').map(k=>cell(fields[k])).join(';')+'\r\n';
}
