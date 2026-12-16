import { useNow } from '../../../lib/quoteUrgency';
import { useThemeClasses } from '../../../lib/theme';
import { cn, formatCurrency } from '../../../lib/utils';
import type { JobOffer } from '../../../services/api/jobOffers';
import { Clock } from '../../icons';

const clock = (ms: number) => {
	const s = Math.max(0, Math.ceil(ms / 1000));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Time left to accept. After it, the order can still be accepted until another shop does. */
export function OfferCountdown({ offer, className }: { offer: JobOffer; className?: string }) {
	const t = useThemeClasses();
	const now = useNow(1000) + offer.clockOffset;
	const ends = offer.respondBy ? new Date(offer.respondBy).getTime() : 0;
	const left = ends - now;
	// Once the time is up, the deadline is the customer's: to choose whether to ask other shops (up to a day)
	const over = left <= 0 || left > 60 * 60_000;
	const soon = !over && left < 60_000;
	const total = Math.max(1, ends - new Date(offer.offeredAt).getTime());
	if (over) {
		return (
			<p className={cn('flex items-start gap-1.5 text-xs font-medium', t.isDark ? 'text-red-300' : 'text-red-700', className)}>
				<Clock size={14} className="mt-px shrink-0" /> Response time has ended. You can accept until another shop does.
			</p>
		);
	}
	return (
		<div role="timer" className={className}>
			<p className="flex items-baseline justify-between gap-3">
				<span className={cn('inline-flex items-center gap-1 text-xs', t.textSecondary)}>
					<Clock size={13} className="self-center" /> Time to respond
				</span>
				<span className={cn('text-sm font-bold tabular-nums', soon ? (t.isDark ? 'text-red-300' : 'text-red-600') : t.text)}>{clock(left)}</span>
			</p>
			<div className={cn('mt-1.5 h-1 overflow-hidden rounded-full', t.isDark ? 'bg-gray-700' : 'bg-gray-200')} aria-hidden="true">
				<div
					className={cn('h-full rounded-full transition-[width] duration-1000 ease-linear', soon ? 'bg-red-500' : 'bg-amber-400')}
					style={{ width: `${Math.min(100, (left / total) * 100)}%` }}
				/>
			</div>
		</div>
	);
}

/** What the shop needs to decide, one labelled line each: payout, total, fulfilment, distance, files */
export function OfferFacts({ offer, className }: { offer: JobOffer; className?: string }) {
	const t = useThemeClasses();
	const priced = !offer.needsQuote && offer.shopEarns !== undefined;
	const facts: { label: string; value: string; strong?: boolean }[] = [
		priced ? { label: 'Your payout', value: formatCurrency(offer.shopEarns!), strong: true } : { label: 'Price', value: 'Quote required', strong: true },
		...(priced && offer.customerTotal ? [{ label: 'Order total', value: formatCurrency(offer.customerTotal) }] : []),
		...(offer.fulfilmentType ? [{ label: 'Fulfilment', value: offer.fulfilmentType === 'pickup' ? 'Customer pickup' : 'Delivery' }] : []),
		...(offer.distanceKm !== undefined ? [{ label: 'Distance', value: offer.distanceKm < 1 ? 'Less than 1 km' : `${Math.round(offer.distanceKm)} km` }] : []),
		...(offer.files.length ? [{ label: 'Attachments', value: `${offer.files.length} file${offer.files.length === 1 ? '' : 's'}` }] : []),
	];
	return (
		<dl className={cn('divide-y text-sm', t.isDark ? 'divide-gray-700' : 'divide-gray-200', className)}>
			{facts.map(({ label, value, strong }) => (
				<div key={label} className="flex items-baseline justify-between gap-4 py-2">
					<dt className={t.textSecondary}>{label}</dt>
					<dd className={cn('text-right tabular-nums', strong ? 'text-base font-bold' : 'font-medium', t.text)}>{value}</dd>
				</div>
			))}
		</dl>
	);
}

/** The specification: the products, or what the customer described */
export function OfferDetails({ offer, clamp }: { offer: JobOffer; clamp?: boolean }) {
	const t = useThemeClasses();
	return (
		<>
			{offer.items.length > 1 && (
				<ul className={cn('text-sm space-y-0.5', t.text)}>
					{offer.items.map((i, n) => (
						<li key={n}>
							{i.quantity} × {i.name}
						</li>
					))}
				</ul>
			)}
			{offer.details && <p className={cn('text-sm whitespace-pre-line break-words', t.textSecondary, clamp && 'line-clamp-3')}>{offer.details}</p>}
			{offer.files.some((f) => f.url) && (
				<ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
					{offer.files
						.filter((f) => f.url)
						.map((f, n) => (
							<li key={n} className="max-w-full">
								<a href={f.url} target="_blank" rel="noreferrer" className={cn('block truncate underline underline-offset-2', t.text)}>
									{f.name}
								</a>
							</li>
						))}
				</ul>
			)}
		</>
	);
}
