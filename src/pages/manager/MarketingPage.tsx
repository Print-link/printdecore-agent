import SidebarTabLayout, {
	type SidebarTab,
} from "../../components/layouts/SidebarTabLayout";
import { Receipt, Phone, Zap, Send, TrendingUp, Rocket } from "../../components/icons";
import PromosPage from "./PromosPage";
import QuickRepliesPage from "./QuickRepliesPage";
import ContactsPage from "./ContactsPage";
import BroadcastsPage from "./BroadcastsPage";
import PerformancePage from "./PerformancePage";
import BoostPage from "./BoostPage";

const tabs: SidebarTab[] = [
	{ id: "promos", label: "Promos", icon: Receipt },
	{ id: "boost", label: "Boost", icon: Rocket },
	{ id: "contacts", label: "Contacts", icon: Phone },
	{ id: "quick-replies", label: "Quick Replies", icon: Zap },
	{ id: "broadcasts", label: "Broadcasts", icon: Send },
	{ id: "performance", label: "Performance", icon: TrendingUp },
];

export default function MarketingPage() {
	return (
		<SidebarTabLayout
			title="Marketing"
			basePath="/app/marketing"
			tabs={tabs}
			defaultTab="promos"
		>
			{(activeTab) => (
				<>
					{activeTab === "promos" && <PromosPage />}
					{activeTab === "boost" && <BoostPage />}
					{activeTab === "contacts" && <ContactsPage />}
					{activeTab === "quick-replies" && <QuickRepliesPage />}
					{activeTab === "broadcasts" && <BroadcastsPage />}
					{activeTab === "performance" && <PerformancePage />}
				</>
			)}
		</SidebarTabLayout>
	);
}
