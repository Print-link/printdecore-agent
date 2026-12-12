import SidebarTabLayout, {
	type SidebarTab,
} from "../../components/layouts/SidebarTabLayout";
import { Printer, Palette, Volume2, MessageCircle, CreditCard } from "../../components/icons";
import { usePermissions } from "../../hooks/usePermissions";
import PrinterSettings from "./settings/PrinterSettings";
import UISettings from "./settings/UISettings";
import SoundSettings from "./settings/SoundSettings";
import WhatsAppSettings from "./settings/WhatsAppSettings";
import BillingSettings from "./settings/BillingSettings";

// Billing is the shop's Printdecore plan; customer payments and payouts
// still settle through Paystack, not here. Only the shop owner sees it.
const tabs: SidebarTab[] = [
	{ id: "printers", label: "Printer Status", icon: Printer },
	{ id: "ui", label: "UI Preferences", icon: Palette },
	{ id: "sounds", label: "Sounds", icon: Volume2 },
	{ id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
];

const billingTab: SidebarTab = { id: "billing", label: "Billing", icon: CreditCard };

export default function SettingsPage() {
	const { isManager } = usePermissions();
	return (
		<SidebarTabLayout
			title="Settings"
			basePath="/app/settings"
			tabs={isManager ? [billingTab, ...tabs] : tabs}
			defaultTab="printers"
		>
			{(activeTab) => (
				<>
					{activeTab === "printers" && <PrinterSettings />}
					{activeTab === "ui" && <UISettings />}
					{activeTab === "sounds" && <SoundSettings />}
					{activeTab === "whatsapp" && <WhatsAppSettings />}
					{activeTab === "billing" && isManager && <BillingSettings />}
				</>
			)}
		</SidebarTabLayout>
	);
}
