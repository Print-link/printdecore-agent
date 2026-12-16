import type { JobOffer } from '../services/api/jobOffers';

/** What was ordered, in a few words */
export const offerTitle = (o: JobOffer) => `${o.quantity ? `${o.quantity.toLocaleString()} × ` : ''}${o.title}`;

/** Why this shop was asked */
export const offerSource = (o: JobOffer) =>
	o.kind === 'direct' ? `${o.customerFirstName || 'A customer'} selected your shop` : 'Sent to nearby shops. The first to accept receives the order.';

/** What happens after accepting */
export const offerNext = (o: JobOffer) =>
	o.needsQuote ? 'After accepting, you have 30 minutes to submit your quote.' : 'The customer pays after you accept. Start production once payment is received.';

/** What happens after declining */
export const offerDeclineNote = (o: JobOffer) =>
	o.kind === 'broadcast' ? 'The order stays available to other shops. The customer has not been charged.' : 'The customer will be asked if they want another shop. They have not been charged.';
