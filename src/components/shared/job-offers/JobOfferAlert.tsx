import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSettings } from '../../../contexts/SettingsContext';
import { useAnswerJobOffer, useJobOffers } from '../../../hooks/useJobOffers';
import { offerDeclineNote, offerNext, offerSource, offerTitle } from '../../../lib/jobOffers';
import { useThemeClasses } from '../../../lib/theme';
import { cn } from '../../../lib/utils';
import { Bell } from '../../icons';
import { Button } from '../../ui';
import { PromptModal } from '../order-prompts/PromptModal';
import { DeclineOrderModal } from '../order-detail';
import { OfferCountdown, OfferDetails, OfferFacts } from './JobOfferParts';

const REMIND_MS = 30_000;

/**
 * Brings a new job to whoever is using the app, on any page, with a sound
 * that repeats until it's answered or put aside. Closes by itself, saying
 * why, when another shop gets there first.
 */
export function JobOfferAlert() {
	const t = useThemeClasses();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const { settings, playSound } = useSettings();
	const { open, taken, canAnswer } = useJobOffers();
	const { accept, decline } = useAnswerJobOffer();
	const [declining, setDeclining] = useState(false);
	// Offers put aside with "Decide later"; asked again only if it's offered again
	const [aside, setAside] = useState<string[]>([]);
	const keyOf = (o: { orderId: string; offeredAt: string }) => `${o.orderId}:${o.offeredAt}`;
	const waiting = open.filter((o) => !aside.includes(keyOf(o)));
	const offer = canAnswer ? waiting[0] : undefined;

	// Keep the last one on screen while the prompt animates out, or to say it's gone
	const [shown, setShown] = useState(offer);
	const [lost, setLost] = useState(false);
	useEffect(() => {
		if (offer) {
			setShown(offer);
			setLost(false);
		}
	}, [offer]);
	useEffect(() => {
		if (!shown || offer) return;
		if (taken.some((o) => o.orderId === shown.orderId) && !aside.includes(keyOf(shown))) {
			setLost(true);
			setDeclining(false);
		}
	}, [shown, offer, taken, aside]);

	// Ring for each new job at once, then every 30 s while any is unanswered
	const ring = settings.sounds.enabled && settings.sounds.jobNotificationEnabled;
	const rung = useRef(new Set<string>());
	const ids = waiting.map(keyOf).join(',');
	useEffect(() => {
		if (!ids || !ring) return;
		if (ids.split(',').some((id) => !rung.current.has(id))) playSound('job');
		ids.split(',').forEach((id) => rung.current.add(id));
		const timer = setInterval(() => playSound('job'), REMIND_MS);
		return () => clearInterval(timer);
	}, [ids, ring, playSound]);

	const putAside = () => {
		if (shown) setAside((a) => [...a, keyOf(shown)]);
		setLost(false);
	};

	return (
		<>
			<PromptModal open={(!!offer || lost) && !declining} onDismiss={accept.isPending ? undefined : putAside} icon={<Bell size={26} />} labelledBy="job-offer-title">
				{lost && shown ? (
					<div className="text-center">
						<h2 id="job-offer-title" className={cn('text-xl font-bold', t.text)}>
							Order no longer available
						</h2>
						<p className={cn('mt-1 text-sm', t.textSecondary)}>
							Another shop accepted {shown.orderNumber} ({offerTitle(shown)}).
						</p>
						<Button size="lg" variant="secondary" className="mt-5 w-full" onClick={putAside}>
							Close
						</Button>
					</div>
				) : (
					shown && (
						<div>
							<div className="text-center">
								<p className={cn('text-xs font-semibold', t.isDark ? 'text-amber-300' : 'text-amber-700')}>New order request · {shown.orderNumber}</p>
								<h2 id="job-offer-title" className={cn('mt-1 text-xl font-bold break-words', t.text)}>
									{offerTitle(shown)}
								</h2>
								<p className={cn('mt-1 text-sm', t.textSecondary)}>{offerSource(shown)}</p>
							</div>
							<OfferCountdown offer={shown} className="mt-4" />
							<div className="mt-3 max-h-[34vh] overflow-y-auto">
								<OfferFacts offer={shown} />
								<div className={cn('mt-2 space-y-2 rounded-lg p-3 empty:hidden', t.surfaceInset)}>
									<OfferDetails offer={shown} />
								</div>
							</div>
							<p className={cn('mt-3 text-xs', t.textSecondary)}>{offerNext(shown)}</p>
							<div className="mt-4 flex gap-2">
								<Button size="lg" variant="secondary" className="flex-1 py-3" disabled={accept.isPending} onClick={() => setDeclining(true)}>
									Decline
								</Button>
								<Button size="lg" className="flex-[1.6] py-3" loading={accept.isPending} onClick={() => accept.mutate(shown)}>
									Accept order
								</Button>
							</div>
							<div className="mt-1 flex justify-center gap-2">
								<Button variant="ghost" disabled={accept.isPending} onClick={putAside}>
									Decide later
								</Button>
								{waiting.length > 1 && !pathname.startsWith('/app/orders') && (
									<Button
										variant="ghost"
										disabled={accept.isPending}
										onClick={() => {
											putAside();
											navigate('/app/orders');
										}}
									>
										View all {waiting.length} requests
									</Button>
								)}
							</div>
						</div>
					)
				)}
			</PromptModal>

			<DeclineOrderModal
				open={declining && !!shown && !lost}
				isPending={decline.isPending}
				onClose={() => setDeclining(false)}
				onConfirm={(reason) => shown && decline.mutate({ offer: shown, reason }, { onSettled: () => setDeclining(false) })}
				unpaid
				note={shown && offerDeclineNote(shown)}
			/>
		</>
	);
}
