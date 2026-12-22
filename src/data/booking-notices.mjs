import {bookingPolicy as policy} from './booking-policy.mjs';

// Shared guest-facing explanations only. The booking window and the payment
// schedule are still calculated in the existing modules, never from this text.
const deposit = (policy.depositCents / 100).toLocaleString('de-DE') + ' €';
// Ungerade Positionen werden auf den Wohnungsseiten hervorgehoben.
export const paymentParts = [
  ['Bei einer Direktbuchung zahlst du ', `${deposit} innerhalb von ${policy.depositDays} Tagen`,
    ' nach der Buchungsbestätigung an. Der Rest ist ', `spätestens ${policy.balanceDays} Tage vor Anreise`,
    ' fällig. Endet diese Frist früher, zahlst du bis dahin den gesamten Betrag.'],
  [`Sind es bei der Buchung noch ${policy.balanceDays} Tage oder weniger bis zur Anreise, ist der Gesamtbetrag sofort fällig.`]
];
export const cancellationParts = [
  'Eine Direktbuchung kannst du ', 'bis einschließlich 30 Tage vor Anreise kostenfrei',
  ' stornieren. Schreib mir am besten per E-Mail. Entscheidend ist, wann deine Nachricht bei mir eintrifft. Ab 29 Tagen vor Anreise und bei Nichtanreise gelten die vereinbarten Stornokosten.'
];
export const payments = paymentParts.map(parts => parts.join(''));
export const cancellation = cancellationParts.join('');
export const ageGroups = 'Entscheidend ist das Alter am Anreisetag. Für die Preisberechnung zählen alle ab 16 Jahren als Erwachsene. Kinder von 3 bis 15 Jahren brauchen ebenfalls einen regulären Schlafplatz. Gib Kleinkinder bis einschließlich 2 Jahre bitte separat an. Sie zählen bei der regulären Belegung nicht mit.';
