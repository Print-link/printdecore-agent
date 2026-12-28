import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Link } from 'react-router-dom';
import { useWhatsAppStore } from '../../../stores/whatsappStore';
import { usePermissions } from '../../../hooks/usePermissions';
import { Button, Card } from '../../../components/ui';
import { Illustration } from '../../../components/shared/Illustration';
import { CheckCircle, RefreshCw, Spinner } from '../../../components/icons';
import { useThemeClasses } from '../../../lib/theme';
import { cn } from '../../../lib/utils';

/** Where linking stands, as the panel shows it */
type LinkState = 'checking' | 'starting' | 'waiting' | 'linking' | 'connected' | 'expired' | 'failed' | 'idle';

function linkState(s: {
	statusKnown: boolean;
	isConnected: boolean;
	isConnecting: boolean;
	isLinking: boolean;
	qrCode: string | null;
	error: string | null;
}): LinkState {
	if (s.isConnected) return 'connected';
	if (s.isLinking) return 'linking';
	if (s.isConnecting) return s.qrCode ? 'waiting' : 'starting';
	if (!s.statusKnown) return 'checking';
	if (s.error) return /expired|timeout/i.test(s.error) ? 'expired' : 'failed';
	return 'idle';
}

const STEPS = [
	'Open WhatsApp on the phone your shop uses',
	'Tap Settings (or the ⋮ menu), then Linked devices',
	'Tap Link a device',
	'Point the phone at this code',
];

/**
 * Shown on the Messages page until the shop's WhatsApp is linked: the QR to
 * scan and where linking stands. The page swaps to the inbox once it's linked.
 */
export default function ConnectWhatsAppPanel() {
	const t = useThemeClasses();
	const { isManager } = usePermissions();
	const { statusKnown, isConnected, isConnecting, isLinking, qrCode, error, wasLinked, connect, disconnect } =
		useWhatsAppStore();
	const state = linkState({ statusKnown, isConnected, isConnecting, isLinking, qrCode, error });
	const [qrImage, setQrImage] = useState<string | null>(null);
	const autoStarted = useRef(false);

	// Draw the code the backend sent (it rotates it every so often)
	useEffect(() => {
		if (!qrCode) {
			setQrImage(null);
			return;
		}
		let cancelled = false;
		QRCode.toDataURL(qrCode, { width: 320, margin: 1 })
			.then((url) => !cancelled && setQrImage(url))
			.catch(() => !cancelled && setQrImage(null));
		return () => {
			cancelled = true;
		};
	}, [qrCode]);

	// The owner came here to link: get them a code straight away, once
	useEffect(() => {
		if (!isManager || autoStarted.current || state !== 'idle') return;
		autoStarted.current = true;
		connect().catch(() => {});
	}, [isManager, state, connect]);

	const getCode = () => connect().catch(() => {});

	if (!isManager) {
		return (
			<Shell>
				<div className="text-center max-w-sm mx-auto py-6">
					<Illustration name="messages" className="mx-auto mb-5" />
					<h2 className={cn('text-lg font-semibold mb-2', t.text)}>WhatsApp isn't linked yet</h2>
					<p className={cn('text-sm', t.textSecondary)}>
						{state === 'waiting' || state === 'linking'
							? 'The shop owner is linking WhatsApp now. The inbox opens here once it is done.'
							: "Ask the shop owner to link the shop's WhatsApp from this page. Your inbox will open here once it is linked."}
					</p>
				</div>
			</Shell>
		);
	}

	return (
		<Shell>
			<div className="grid md:grid-cols-[1fr_auto] gap-8 items-center">
				<div className="min-w-0">
					<h2 className={cn('text-xl font-semibold tracking-tight mb-1.5', t.text)}>Connect WhatsApp</h2>
					<p className={cn('text-sm mb-5', t.textSecondary)}>
						Link your shop's WhatsApp to chat with customers, send quotes and get paid, right here.
					</p>
					<ol className="space-y-3">
						{STEPS.map((step, i) => (
							<li key={step} className="flex items-start gap-3">
								<span className="shrink-0 w-6 h-6 rounded-full bg-amber-400 text-gray-900 text-xs font-bold inline-flex items-center justify-center">
									{i + 1}
								</span>
								<span className={cn('text-sm pt-0.5', t.text)}>{step}</span>
							</li>
						))}
					</ol>
					<p className={cn('text-xs mt-5', t.textTertiary)}>
						Your phone stays the main device. You can unlink any time in{' '}
						<Link to="/app/settings/whatsapp" className="underline hover:no-underline">
							Settings
						</Link>
						.
					</p>
				</div>

				<div className="flex flex-col items-center gap-3 md:w-72">
					<div
						className={cn(
							'relative w-64 h-64 rounded-2xl flex items-center justify-center overflow-hidden bg-white ring-1',
							t.isDark ? 'ring-gray-700' : 'ring-gray-200',
						)}
						aria-live="polite"
					>
						{state === 'waiting' && qrImage ? (
							<img src={qrImage} alt="WhatsApp QR code to scan" className="w-60 h-60" />
						) : state === 'linking' || state === 'connected' ? (
							<div className="text-center px-6">
								{state === 'connected' ? (
									<CheckCircle size={44} className="mx-auto mb-3 text-emerald-500" />
								) : (
									<Spinner size="lg" />
								)}
								<p className="text-sm font-medium text-gray-900 mt-3">
									{state === 'connected' ? 'Connected' : 'Code scanned'}
								</p>
								<p className="text-xs text-gray-500 mt-1">
									{state === 'connected' ? 'Opening your inbox…' : 'Linking your WhatsApp. Keep the phone online.'}
								</p>
							</div>
						) : state === 'expired' || state === 'failed' || state === 'idle' ? (
							<div className="text-center px-6">
								<RefreshCw size={36} className="mx-auto mb-3 text-gray-400" />
								<p className="text-sm font-medium text-gray-900">
									{state === 'expired' ? 'This code expired' : state === 'failed' ? "Couldn't get a code" : 'No code yet'}
								</p>
								<p className="text-xs text-gray-500 mt-1 mb-4">
									{state === 'failed' && error ? error : 'Get a new one and scan it within a minute.'}
								</p>
								<Button size="sm" icon={RefreshCw} onClick={getCode}>
									{state === 'idle' ? 'Show QR code' : 'Get a new code'}
								</Button>
							</div>
						) : (
							<div className="text-center px-6">
								<Spinner size="lg" />
								<p className="text-sm text-gray-500 mt-3">
									{state === 'checking'
										? 'Checking your WhatsApp…'
										: wasLinked
											? 'Reconnecting your WhatsApp…'
											: 'Getting your QR code…'}
								</p>
							</div>
						)}
					</div>

					<StatusLine state={state} />
					{state === 'waiting' && (
						<p className={cn('-mt-2 text-[11px]', t.textTertiary)}>The code refreshes on its own</p>
					)}

					{(state === 'waiting' || state === 'starting') && (
						<button
							type="button"
							onClick={() => disconnect()}
							className={cn('text-xs font-medium hover:underline', t.textTertiary)}
						>
							Cancel
						</button>
					)}
				</div>
			</div>
		</Shell>
	);
}

function Shell({ children }: { children: React.ReactNode }) {
	const t = useThemeClasses();
	return (
		<div className={cn('h-full overflow-y-auto flex p-4 md:p-8', t.surfaceInset)}>
			{/* Auto margins centre it without cutting off the top on a short screen */}
			<Card className="w-full max-w-3xl m-auto" padding="lg">
				{children}
			</Card>
		</div>
	);
}

const STATUS: Record<LinkState, { label: string; dot: string } | null> = {
	checking: null,
	starting: { label: 'Preparing a code', dot: 'bg-gray-400 animate-pulse' },
	waiting: { label: 'Waiting for you to scan', dot: 'bg-amber-400 animate-pulse' },
	linking: { label: 'Scanned · linking', dot: 'bg-blue-500 animate-pulse' },
	connected: { label: 'Connected', dot: 'bg-emerald-500' },
	expired: { label: 'Code expired', dot: 'bg-red-500' },
	failed: { label: 'Not connected', dot: 'bg-red-500' },
	idle: { label: 'Not connected', dot: 'bg-gray-400' },
};

function StatusLine({ state }: { state: LinkState }) {
	const t = useThemeClasses();
	const s = STATUS[state];
	if (!s) return null;
	return (
		<p className={cn('flex items-center gap-2 text-xs text-center', t.textSecondary)} role="status">
			<span className={cn('w-2 h-2 rounded-full shrink-0', s.dot)} />
			{s.label}
		</p>
	);
}
