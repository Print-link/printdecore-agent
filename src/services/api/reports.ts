import { apiClient } from "./client";
import type {
	BranchRevenueReport,
	CatalogOption,
	ReportCatalog,
	ReportConfig,
	ReportQueryRequest,
	ReportResult,
	SavedReport,
} from "../../types/reports";

async function getBranchRevenueReport(
	branchId: string,
	startDate: string,
	endDate: string
): Promise<BranchRevenueReport> {
	const response = await apiClient.get(
		`/manager/dashboard/branch/${branchId}/revenue-report`,
		{ params: { startDate, endDate } }
	);
	return response.data.data;
}

async function emailBranchRevenueReport(
	branchId: string,
	startDate: string,
	endDate: string,
	recipientEmail?: string
): Promise<string> {
	const response = await apiClient.post(
		`/manager/dashboard/branch/${branchId}/revenue-report/email`,
		{ startDate, endDate, recipientEmail }
	);
	return response.data.message;
}

// ─── Custom reports ─────────────────────────────────────────────────────

async function getReportCatalog(): Promise<ReportCatalog> {
	const response = await apiClient.get("/reports/catalog");
	return response.data.data;
}

async function runReport(query: ReportQueryRequest, signal?: AbortSignal): Promise<ReportResult> {
	const response = await apiClient.post("/reports/query", query, { signal });
	return response.data.data;
}

async function getReportFilterOptions(dataset: string, filter: string, branchIds: string[]): Promise<CatalogOption[]> {
	const response = await apiClient.get("/reports/options", {
		params: { dataset, filter, branchIds: branchIds.join(",") },
	});
	return response.data.data;
}

async function listSavedReports(): Promise<SavedReport[]> {
	const response = await apiClient.get("/reports/saved");
	return response.data.data;
}

async function getSavedReport(id: string): Promise<SavedReport> {
	const response = await apiClient.get(`/reports/saved/${id}`);
	return response.data.data;
}

async function createSavedReport(body: {
	name: string;
	description?: string | null;
	config: ReportConfig;
	visibility: "private" | "team";
}): Promise<SavedReport> {
	const response = await apiClient.post("/reports/saved", body);
	return response.data.data;
}

async function updateSavedReport(
	id: string,
	body: Partial<{ name: string; description: string | null; config: ReportConfig; visibility: "private" | "team"; isPinned: boolean; markRun: boolean }>,
): Promise<SavedReport> {
	const response = await apiClient.patch(`/reports/saved/${id}`, body);
	return response.data.data;
}

async function deleteSavedReport(id: string): Promise<void> {
	await apiClient.delete(`/reports/saved/${id}`);
}

async function emailReport(body: { name: string; query: ReportQueryRequest; recipients: string[] }): Promise<string> {
	const response = await apiClient.post("/reports/email", body);
	return response.data.message;
}

export const reportApi = {
	getBranchRevenueReport,
	emailBranchRevenueReport,
	getReportCatalog,
	runReport,
	getReportFilterOptions,
	listSavedReports,
	getSavedReport,
	createSavedReport,
	updateSavedReport,
	deleteSavedReport,
	emailReport,
};
