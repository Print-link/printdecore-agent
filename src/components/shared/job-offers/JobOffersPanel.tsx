import { useState } from 'react';
import { useAnswerJobOffer, useJobOffers } from '../../../hooks/useJobOffers';
import { offerDeclineNote, offerNext, offerSource, offerTitle } from '../../../lib/jobOffers';
import { useThemeClasses } from '../../../lib/theme';
import { cn } from '../../../lib/utils';
import type { JobOffer } from '../../../services/api/jobOffers';
import { Info } from '../../icons';
import { Button } from '../../ui';
import { DeclineOrderModal } from '../order-detail';
import { OfferCountdown, OfferDetails, OfferFacts } from './JobOfferParts';

/**
 * Order requests waiting for an answer, above the order list and on Home. Those
 * another shop took stay for a while, so one that vanishes is explained.
 */
export function JobOffersPanel({ className, showTaken = true }: { className?: string; showTaken?: boolean }) {
	const t = useThemeClasses();
	const { open, taken, canAnswer } = useJobOffers();
	const { accept, decline } = useAnswerJobOffer();
	const [declining, setDeclining] = useState<JobOffer | null>(null);
	const lost = showTaken ? taken.slice(0, 3) : [];

	if (!open.length && !lost.length) return null;

	return (
		<section className={className} aria-label="Order requests">
			{open.length > 0 && (
				<h3 className={cn('mb-2 text-sm font-semibold', t.text)}>
					Order requests ({open.length})
				</h3>
			)}
			<ul className="space-y-2">
				{open.map((offer) => {
					const busy = accept.isPending && accept.variables?.orderId === offer.orderId;
					return (
						<li key={offer.orderId} className={cn('rounded-lg border-2 border-amber-400 p-3 sm:p-4', t.isDark ? 'bg-gray-800' : 'bg-white')}>
							<p className={cn('text-xs font-semibold', t.textSecondary)}>{offer.orderNumber}</p>
							<p className={cn('mt-0.5 text-base font-bold break-words', t.text)}>{offerTitle(offer)}</p>
							<p className={cn('mt-0.5 text-xs', t.textSecondary)}>{offerSource(offer)}</p>
							<OfferCountdown offer={offer} className="mt-3" />
							<OfferFacts offer={offer} className="mt-2" />
							<div className={cn('mt-1 space-y-1.5 rounded-lg p-3 empty:hidden', t.surfaceInset)}>
								<OfferDetails offer={offer} clamp />
							</div>
							<p className={cn('mt-3 text-xs', t.textSecondary)}>{offerNext(offer)}</p>
							{canAnswer ? (
								<div className="mt-3 flex gap-2">
									<Button variant="secondary" size="lg" disabled={accept.isPending} onClick={() => setDeclining(offer)}>
										Decline
									</Button>
									<Button size="lg" className="flex-1" loading={busy} disabled={accept.isPending} onClick={() => accept.mutate(offer)}>
										Accept order
									</Button>
								</div>
							) : (
								<p className={cn('mt-3 text-xs', t.textSecondary)}>You have view-only access. Ask a manager to respond to this request.</p>
							)}
						</li>
					);
				})}
				{lost.map((offer) => (
					<li key={offer.orderId} className={cn('flex items-center gap-3 rounded-lg p-3', t.surface)}>
						<span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full', t.isDark ? 'bg-gray-700' : 'bg-gray-100', t.textSecondary)}>
							<Info size={16} />
						</span>
						<span className="min-w-0">
							<span className={cn('block truncate text-sm font-medium', t.textSecondary)}>{offerTitle(offer)}</span>
							<span className={cn('block text-xs', t.textSecondary)}>{offer.orderNumber} · Accepted by another shop</span>
						</span>
					</li>
				))}
			</ul>

			<DeclineOrderModal
				open={!!declining}
				isPending={decline.isPending}
				onClose={() => setDeclining(null)}
				onConfirm={(reason) => declining && decline.mutate({ offer: declining, reason }, { onSettled: () => setDeclining(null) })}
				unpaid
				note={declining ? offerDeclineNote(declining) : undefined}
			/>
		</section>
	);
}
