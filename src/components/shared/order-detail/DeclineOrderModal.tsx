import { useState } from 'react';
import { useThemeClasses } from '../../../lib/theme';
import { Button, Modal } from '../../ui';

const REASONS = [
	"We're at full capacity",
	"The required material is unavailable",
	"We don't offer this service",
	"The files aren't suitable for printing",
];

interface DeclineOrderModalProps {
	open: boolean;
	isPending: boolean;
	onClose: () => void;
	onConfirm: (reason: string) => void;
	/** A quote request the customer hasn't paid for — nothing to refund */
	unpaid?: boolean;
	/** What happens next, when it isn't the usual */
	note?: string;
}

/**
 * Turning down a marketplace order: pick a reason (or write one). The customer
 * sees it and gets a full refund, so the copy says exactly that.
 */
export function DeclineOrderModal({ open, isPending, onClose, onConfirm, unpaid = false, note }: DeclineOrderModalProps) {
	const t = useThemeClasses();
	const [choice, setChoice] = useState<string | null>(null);
	const [other, setOther] = useState('');

	const reason = choice === 'other' ? other.trim() : choice;
	const close = () => {
		if (isPending) return;
		setChoice(null);
		setOther('');
		onClose();
	};

	return (
		<Modal open={open} onClose={close} title={"Decline this order?"} maxWidth="md">
			<p className={`text-sm mb-4 ${t.textSecondary}`}>
				{note
					? `${note} Your reason will be shared with Printdecore.`
					: unpaid
					? "The customer will see your reason. They have not been charged."
					: "The customer will be refunded in full and will see your reason."}
			</p>

			<div role="radiogroup" aria-label="Reason for declining" className="space-y-2">
				{[...REASONS, 'other'].map((r) => {
					const active = choice === r;
					return (
						<button
							key={r}
							type="button"
							role="radio"
							aria-checked={active}
							onClick={() => setChoice(r)}
							className={`w-full text-left text-sm px-3 py-2.5 rounded-lg border transition-colors ${
								active
									? 'border-red-500 bg-red-500/10 font-medium'
									: t.isDark
										? 'border-gray-700 hover:bg-gray-700/50'
										: 'border-gray-200 hover:bg-gray-50'
							} ${t.text}`}
						>
							{r === 'other' ? 'Other' : r}
						</button>
					);
				})}
			</div>

			{choice === 'other' && (
				<textarea
					autoFocus
					value={other}
					onChange={(e) => setOther(e.target.value)}
					rows={3}
					maxLength={300}
					placeholder="Describe the reason"
					className={`mt-3 w-full rounded-lg border px-3 py-2 text-sm ${
						t.isDark ? 'bg-gray-900 border-gray-700 text-gray-100' : 'bg-white border-gray-300 text-gray-900'
					}`}
				/>
			)}

			<div className="flex gap-2 mt-5">
				<Button variant="secondary" onClick={close} disabled={isPending} className="flex-1">
					Back
				</Button>
				<Button
					onClick={() => reason && reason.length >= 3 && onConfirm(reason)}
					disabled={!reason || reason.length < 3 || isPending}
					loading={isPending}
					className="flex-1 whitespace-nowrap bg-red-500 hover:bg-red-600 text-white"
				>
					{unpaid ? "Decline order" : "Decline and refund"}
				</Button>
			</div>
		</Modal>
	);
}
