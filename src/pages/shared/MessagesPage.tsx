import { useState, useEffect, useCallback, useRef } from 'react';
import { useWhatsAppStore } from '../../stores/whatsappStore';
import { Search, Pin, Archive, ArchiveRestore, BellOff, Bell, PinSlash, CheckCircle, MessageCircle, SpinnerRing } from '../../components/icons';
import { Avatar, EmptyState } from '../../components/ui';
import { useThemeClasses } from '../../lib/theme';
import { cn, formatCount } from '../../lib/utils';
import ConversationView from './messages/ConversationView';
import ConnectWhatsAppPanel from './messages/ConnectWhatsAppPanel';
import { ChatListSkeleton, SyncingBanner } from './messages/skeletons';
import { chatListTime, plainPreview } from './messages/chatDisplay';
import { formatMoney, onQuotePaid, prefetchChatQuotes } from './messages/useChatQuotes';
import type { WhatsAppQuote } from '../../services/api/whatsappQuotes';
import { useToast } from '../../contexts/ToastContext';
import { SetupCard, SetupEmpty } from '../../components/shared/SetupEmpty';
import { useShopSetup } from '../../hooks/useShopSetup';

type ChatFilter = 'all' | 'unread' | 'archived';


export default function MessagesPage() {
	const t = useThemeClasses();
	const {
		isConnected,
		isLinking,
		isSyncingChats,
		chats,
		selectedChatId,
		setSelectedChat,
		loadChats,
		loadMessages,
		markAsRead,
		pinChat,
		archiveChat,
		muteChat,
	} = useWhatsAppStore();
	const [searchQuery, setSearchQuery] = useState('');
	const [filter, setFilter] = useState<ChatFilter>('all');
	const showArchived = filter === 'archived';
	/** Chats where a quote was paid while this page was open: chatId → amount */
	const [recentPayments, setRecentPayments] = useState<Record<string, string>>({});

	useEffect(() => {
		return onQuotePaid((quote: WhatsAppQuote, chatId: string) => {
			setRecentPayments((prev) => ({ ...prev, [chatId]: formatMoney(quote.amount, quote.currency) }));
		});
	}, []);
	const [contextMenu, setContextMenu] = useState<{ chatId: string; x: number; y: number } | null>(null);

	useEffect(() => {
		if (isConnected) {
			loadChats(); // Load once — SSE handles real-time updates
		}
	}, [isConnected, loadChats]);

	// Say so when the QR scanned on this page finishes linking
	const { success } = useToast();
	const linkedHere = useRef(false);
	useEffect(() => {
		if (isLinking) linkedHere.current = true;
		else if (isConnected && linkedHere.current) {
			linkedHere.current = false;
			success('Your chats are loading now.', 'WhatsApp connected');
		}
	}, [isLinking, isConnected, success]);

	useEffect(() => {
		if (selectedChatId) {
			loadMessages(selectedChatId);
			markAsRead(selectedChatId);
		}
	}, [selectedChatId, loadMessages, markAsRead]);

	const handleContextMenu = useCallback((e: React.MouseEvent, chatId: string) => {
		e.preventDefault();
		setContextMenu({ chatId, x: e.clientX, y: e.clientY });
	}, []);

	// Close context menu on click anywhere
	useEffect(() => {
		if (!contextMenu) return;
		const close = () => setContextMenu(null);
		window.addEventListener('click', close);
		return () => window.removeEventListener('click', close);
	}, [contextMenu]);

	const { step, status: setupStatus } = useShopSetup();
	const filteredChats = chats
		.filter((chat) => {
			// Filter by archived state
			if (showArchived) { if (!chat.isArchived) return false; }
			else if (chat.isArchived) return false;
			if (filter === 'unread' && chat.unreadCount === 0 && !recentPayments[chat.id]) return false;
			// Filter by search: name or number
			const q = searchQuery.trim().toLowerCase();
			return !q || chat.name.toLowerCase().includes(q) || chat.id.split('@')[0].includes(q.replace(/[^0-9]/g, '') || '\u0000');
		})
		// Sort: pinned first, then by last message time
		.sort((a, b) => {
			if (a.isPinned && !b.isPinned) return -1;
			if (!a.isPinned && b.isPinned) return 1;
			return (b.lastMessage?.timestamp || 0) - (a.lastMessage?.timestamp || 0);
		});

	const archivedCount = chats.filter(c => c.isArchived).length;
	const totalUnreadCount = chats.filter(c => !c.isArchived).reduce((sum, chat) => sum + chat.unreadCount, 0);
	const unreadChats = chats.filter(c => !c.isArchived && c.unreadCount > 0).length;

	// Link by QR right here; the inbox takes over as soon as it's connected
	// Chats and quotes belong to a branch, so that comes first
	if (!isConnected) {
		if (step === 'branch') return <SetupEmpty step="branch" />;
		// Opening the connect panel asks for a code, so wait until we know there's a branch
		if (setupStatus === 'loading') return <div className="flex justify-center py-24"><SpinnerRing size={28} /></div>;
		if (!step) return <ConnectWhatsAppPanel />;
		return (
			<div className="flex flex-col gap-4 md:h-full">
				<SetupCard step={step} />
				<div className="md:min-h-0 md:flex-1"><ConnectWhatsAppPanel /></div>
			</div>
		);
	}

	return (
		<div className={cn('flex h-full overflow-hidden', t.surfaceInset)}>
			{/* Chat list — full width on mobile, a column on desktop */}
			<div className={cn(
				'w-full md:w-[22rem] lg:w-[24rem] border-r flex flex-col shrink-0',
				t.isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200',
				selectedChatId ? 'hidden md:flex' : 'flex',
			)}>
				<div className="px-4 pt-4 pb-3 space-y-3">
					<div className="flex items-center justify-between">
						<h2 className={cn('text-xl font-semibold tracking-tight', t.text)}>Messages</h2>
						{totalUnreadCount > 0 && (
							<span className={cn('text-xs font-medium', t.textSecondary)}>
								{formatCount(totalUnreadCount)} unread
							</span>
						)}
					</div>
					<div className="relative">
						<Search size={16} className={cn('absolute left-3 top-1/2 -translate-y-1/2', t.textTertiary)} />
						<input
							type="search"
							placeholder="Search name or number"
							aria-label="Search conversations"
							value={searchQuery}
							onChange={(e) => setSearchQuery(e.target.value)}
							className={cn(
								'w-full h-10 pl-9 pr-3 rounded-xl text-sm border-0 ring-1 focus:outline-none focus:ring-2 focus:ring-amber-400',
								t.isDark
									? 'bg-gray-900 text-gray-100 placeholder-gray-500 ring-gray-700'
									: 'bg-gray-50 text-gray-900 placeholder-gray-400 ring-gray-200',
							)}
						/>
					</div>
					<div className="flex gap-1.5" role="tablist" aria-label="Filter conversations">
						{([
							['all', 'All', 0],
							['unread', 'Unread', unreadChats],
							...(archivedCount > 0 ? [['archived', 'Archived', archivedCount]] : []),
						] as [ChatFilter, string, number][]).map(([key, label, count]) => (
							<button
								key={key}
								role="tab"
								aria-selected={filter === key}
								onClick={() => setFilter(key)}
								className={cn(
									'inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold transition-colors',
									filter === key
										? t.isDark ? 'bg-amber-400 text-gray-900' : 'bg-gray-900 text-white'
										: t.isDark ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' : 'bg-gray-100 text-gray-600 hover:bg-gray-200',
								)}
							>
								{label}
								{count > 0 && <span className="opacity-70 tabular-nums">{formatCount(count)}</span>}
							</button>
						))}
					</div>
				</div>

				{/* Chat list */}
				<div className="flex-1 overflow-y-auto">
					{isSyncingChats && chats.length > 0 && <SyncingBanner />}

					{chats.length === 0 && isSyncingChats ? (
						<ChatListSkeleton />
					) : filteredChats.length === 0 ? (
						<EmptyState
							art={searchQuery || filter === 'unread' ? undefined : 'messages'}
							title={searchQuery ? 'No conversations found' : filter === 'unread' ? "You're all caught up" : 'No conversations yet'}
						/>
					) : (
						<ul className="px-2 pb-2">
							{filteredChats.map((chat) => {
								const isSelected = selectedChatId === chat.id;
								const unread = chat.unreadCount > 0;
								const paid = recentPayments[chat.id];
								return (
									<li key={chat.id}>
										<button
											onMouseEnter={() => !chat.isGroup && prefetchChatQuotes(chat.id)}
											onFocus={() => !chat.isGroup && prefetchChatQuotes(chat.id)}
											onClick={() => {
												prefetchChatQuotes(chat.id);
												setSelectedChat(chat.id);
												setRecentPayments((prev) => {
													if (!prev[chat.id]) return prev;
													const next = { ...prev };
													delete next[chat.id];
													return next;
												});
											}}
											onContextMenu={(e) => handleContextMenu(e, chat.id)}
											aria-current={isSelected ? 'true' : undefined}
											className={cn(
												'relative w-full text-left flex items-center gap-3 px-2.5 py-2.5 rounded-xl transition-colors',
												isSelected
													? t.isDark ? 'bg-gray-700' : 'bg-amber-50'
													: t.isDark ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50',
											)}
										>
											<Avatar src={chat.pictureUrl} name={chat.name} size="lg" />
											<div className="flex-1 min-w-0">
												<div className="flex items-baseline justify-between gap-2">
													<h3 className={cn('text-sm truncate', unread ? 'font-semibold' : 'font-medium', t.text)}>{chat.name}</h3>
													<span className={cn(
														'text-[11px] shrink-0 tabular-nums',
														unread ? 'font-semibold text-amber-600 dark:text-amber-400' : t.textTertiary,
													)}>
														{chatListTime(chat.lastMessage?.timestamp)}
													</span>
												</div>
												<div className="flex items-center justify-between gap-2 mt-0.5">
													{paid ? (
														<p className="flex items-center gap-1 text-[13px] font-medium truncate text-emerald-600 dark:text-emerald-400">
															<CheckCircle size={13} className="shrink-0" />
															Paid {paid}
														</p>
													) : (
														<p className={cn('text-[13px] truncate', unread ? t.text : t.textSecondary)}>
															{chat.lastMessage?.body ? plainPreview(chat.lastMessage.body) : <span className="italic opacity-70">No messages yet</span>}
														</p>
													)}
													<span className="flex items-center gap-1 shrink-0">
														{chat.isMuted && <BellOff size={12} className={t.textTertiary} />}
														{chat.isPinned && <Pin size={12} className={t.textTertiary} />}
														{unread && (
															<span className="min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center rounded-full text-[11px] font-bold bg-amber-400 text-gray-900 tabular-nums">
																{formatCount(chat.unreadCount)}
															</span>
														)}
													</span>
												</div>
											</div>
										</button>
									</li>
								);
							})}
						</ul>
					)}
				</div>
			</div>

			{/* Context Menu */}
			{contextMenu && (() => {
				const chat = chats.find(c => c.id === contextMenu.chatId);
				if (!chat) return null;
				const items = [
					{ label: chat.isPinned ? 'Unpin' : 'Pin', icon: chat.isPinned ? PinSlash : Pin, action: () => pinChat(chat.id, !chat.isPinned) },
					{ label: chat.isArchived ? 'Unarchive' : 'Archive', icon: chat.isArchived ? ArchiveRestore : Archive, action: () => archiveChat(chat.id, !chat.isArchived) },
					{ label: chat.isMuted ? 'Unmute' : 'Mute', icon: chat.isMuted ? Bell : BellOff, action: () => muteChat(chat.id, !chat.isMuted) },
				];
				return (
					<div
						className={cn('fixed z-50 rounded-lg shadow-xl border py-1 min-w-[160px]', t.isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200')}
						style={{ top: contextMenu.y, left: contextMenu.x }}
						onClick={(e) => e.stopPropagation()}
					>
						{items.map((item) => (
							<button
								key={item.label}
								onClick={() => { item.action(); setContextMenu(null); }}
								className={cn('w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors', t.isDark ? 'hover:bg-gray-700 text-gray-200' : 'hover:bg-gray-50 text-gray-700')}
							>
								<item.icon size={16} className={t.textSecondary} />
								{item.label}
							</button>
						))}
					</div>
				);
			})()}

			{/* Conversation View — full width on mobile, flex-1 on desktop */}
			<div className={cn(
				'flex-1 flex flex-col overflow-hidden',
				selectedChatId ? 'flex' : 'hidden md:flex',
			)}>
				{selectedChatId ? (
					<ConversationView
						chatId={selectedChatId}
						onBack={() => setSelectedChat(null)}
					/>
				) : (
					<div className={cn('flex-1 flex items-center justify-center', t.surfaceInset)}>
						<EmptyState
							icon={MessageCircle}
							title="Select a conversation"
						/>
					</div>
				)}
			</div>
		</div>
	);
}
