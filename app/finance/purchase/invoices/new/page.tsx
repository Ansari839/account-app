"use client";

import React, { useState, useEffect, useMemo } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import Combobox from "@/components/Combobox";
import { useRouter } from "next/navigation";
import { 
    Save, 
    ArrowLeft, 
    Plus, 
    Trash2, 
    Receipt,
    Building2,
    Calendar,
    Warehouse,
    Calculator,
    CheckCircle2,
    Settings2,
    FileText,
    Truck,
    Layers,
    Zap,
    Search,
    X,
    CheckSquare,
    Square,
    Sparkles,
    Package,
    Eye,
    Edit2,
    History
} from "lucide-react";
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

export default function NewPurchaseInvoicePage() {
    const router = useRouter();
    const { showNotification } = useNotifications();

    const [isSubmitting, setIsSubmitting] = useState(false);
    
    // Master Data
    const [sources, setSources] = useState<any[]>([]);
    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);
    const [taxCodes, setTaxCodes] = useState<any[]>([]);
    const [accounts, setAccounts] = useState<any[]>([]);
    const [isGrnMandatory, setIsGrnMandatory] = useState(false);
    const [currency, setCurrency] = useState<{ symbol: string }>({ symbol: '$' });

    // Form Data
    const [formData, setFormData] = useState<any>(() => {
        const urlSourceType = typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("sourceType")
            : null;
        return {
            sourceType: urlSourceType === "PRODUCTION" ? "PRODUCTION" : "PO", // PO | GRN | DIRECT | PRODUCTION
            sourceId: "",
            invoiceNo: "",
            supplierId: "",
            warehouseId: "",
            date: new Date().toISOString().split("T")[0],
            dueDate: "",
            hasDiscount: false,
            discountAmount: 0,
            discountType: "FIXED",
            items: [],
            taxes: [],
        };
    });
    const sourcesRequestIdRef = React.useRef(0);

    // Quick Add Supplier Modal State
    const [isAddSupplierModalOpen, setIsAddSupplierModalOpen] = useState(false);
    const [newSupplierName, setNewSupplierName] = useState("");
    const [newSupplierCode, setNewSupplierCode] = useState("");
    const [newSupplierTaxId, setNewSupplierTaxId] = useState("");
    const [newSupplierAccount, setNewSupplierAccount] = useState("");
    const [isSavingSupplier, setIsSavingSupplier] = useState(false);

    const [accrualStageFilter, setAccrualStageFilter] = useState<"ALL" | "RAW" | "GREY" | "FINISH">("ALL");

    // Bulk Accrual Allocation Modal State
    const [isBulkAccrualModalOpen, setIsBulkAccrualModalOpen] = useState(false);
    const [bulkModalSearch, setBulkModalSearch] = useState("");
    const [bulkModalStage, setBulkModalStage] = useState<"ALL" | "RAW" | "GREY" | "FINISH">("ALL");
    const [bulkModalHsCode, setBulkModalHsCode] = useState<string>("ALL");
    const [bulkShowSelectedOnly, setBulkShowSelectedOnly] = useState(false);
    const [bulkTotalQty, setBulkTotalQty] = useState<string>("");
    const [bulkOverrideRate, setBulkOverrideRate] = useState<string>("");
    // Map of accrual id -> { selected: boolean, allocatedQty: number, rate: number }
    const [bulkAllocations, setBulkAllocations] = useState<Record<string, { selected: boolean; allocatedQty: number; rate: number }>>({});

    const bulkHsCodeOptions = React.useMemo(() => {
        const hsMap = new Map<string, Set<string>>();
        sources.forEach(s => {
            if (s.outputProductHsCode) {
                if (!hsMap.has(s.outputProductHsCode)) hsMap.set(s.outputProductHsCode, new Set());
                if (s.outputProductName) hsMap.get(s.outputProductHsCode)!.add(`Target: ${s.outputProductName}`);
            }
            if (s.hsCode) {
                if (!hsMap.has(s.hsCode)) hsMap.set(s.hsCode, new Set());
                if (s.productName) hsMap.get(s.hsCode)!.add(s.productName);
            }
        });
        const opts = Array.from(hsMap.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([code, names]) => ({
                value: code,
                label: `${code} (${Array.from(names).slice(0, 2).join(", ")})`
            }));
        return [{ value: "ALL", label: "All HS Codes (Target & Item)" }, ...opts];
    }, [sources]);

    // Filtered & FIFO-sorted pending accruals for Bulk Modal
    const filteredBulkSources = React.useMemo(() => {
        const q = bulkModalSearch.trim().toLowerCase();
        return sources
            .filter(s => {
                if (bulkModalStage === "ALL") return true;
                if (bulkModalStage === "RAW") return s.stage === "RAW" || s.serviceType === "RAW_YARN";
                if (bulkModalStage === "GREY") return s.stage === "GREY" || s.serviceType === "WEAVING" || s.serviceType === "KNITTING";
                if (bulkModalStage === "FINISH") return s.stage === "FINISH" || s.serviceType === "DYEING" || s.serviceType === "PRINTING";
                return true;
            })
            .filter(s => {
                if (bulkModalHsCode === "ALL") return true;
                return s.outputProductHsCode === bulkModalHsCode || s.hsCode === bulkModalHsCode;
            })
            .filter(s => {
                if (!bulkShowSelectedOnly) return true;
                return Boolean(bulkAllocations[s.id]?.selected);
            })
            .filter(s => {
                if (!q) return true;
                return (
                    s.accrualNo?.toLowerCase().includes(q) ||
                    s.productName?.toLowerCase().includes(q) ||
                    s.productCode?.toLowerCase().includes(q) ||
                    s.hsCode?.toLowerCase().includes(q) ||
                    s.outputProductName?.toLowerCase().includes(q) ||
                    s.outputProductHsCode?.toLowerCase().includes(q) ||
                    s.batchNo?.toLowerCase().includes(q) ||
                    s.supplierName?.toLowerCase().includes(q) ||
                    s.billRef?.toLowerCase().includes(q)
                );
            })
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }, [sources, bulkModalStage, bulkModalHsCode, bulkShowSelectedOnly, bulkAllocations, bulkModalSearch]);

    const filteredBulkTotals = React.useMemo(() => {
        let totalPendingQty = 0;
        let totalPendingAmount = 0;
        let totalAllocatedQty = 0;
        let totalLineAmount = 0;
        let selectedInFiltered = 0;

        filteredBulkSources.forEach(s => {
            const pendingQty = Number(s.remainingQty || 0);
            const alloc = bulkAllocations[s.id];
            const rate = Number(alloc?.rate ?? s.rate ?? 0);
            totalPendingQty += pendingQty;
            totalPendingAmount += pendingQty * Number(s.rate || 0);

            if (alloc?.selected) {
                selectedInFiltered++;
                const allocQty = Number(alloc.allocatedQty || 0);
                totalAllocatedQty += allocQty;
                totalLineAmount += allocQty * rate;
            }
        });

        return {
            count: filteredBulkSources.length,
            selectedInFiltered,
            allFilteredSelected: filteredBulkSources.length > 0 && selectedInFiltered === filteredBulkSources.length,
            totalPendingQty,
            totalPendingAmount,
            totalAllocatedQty,
            totalLineAmount
        };
    }, [filteredBulkSources, bulkAllocations]);

    const getDynamicUomLabel = (items: Array<{ unitCode?: string; unitName?: string }>, fallback = "KG") => {
        const codes = Array.from(
            new Set(
                items
                    .map(i => (i.unitCode || i.unitName || "").trim().toUpperCase())
                    .filter(Boolean)
            )
        );
        if (codes.length === 0) return fallback;
        if (codes.length === 1) return codes[0];
        return codes.slice(0, 2).join(" / ") + (codes.length > 2 ? " +" : "");
    };

    const bulkFilteredUom = React.useMemo(
        () => getDynamicUomLabel(filteredBulkSources),
        [filteredBulkSources]
    );

    const bulkSelectedUom = React.useMemo(() => {
        const selectedSources = sources.filter(s => bulkAllocations[s.id]?.selected);
        return getDynamicUomLabel(selectedSources.length > 0 ? selectedSources : filteredBulkSources);
    }, [sources, bulkAllocations, filteredBulkSources]);

    // Stock Settlement State (Unified Flow: Top Demands/Asks & Bottom Warehouse Stock Lots)
    const [isStockSettleModalOpen, setIsStockSettleModalOpen] = useState(false);
    const [stockSettleWarehouseId, setStockSettleWarehouseId] = useState("");
    const [stockSettleDate, setStockSettleDate] = useState(new Date().toISOString().split("T")[0]);
    const [stockSettleRemarks, setStockSettleRemarks] = useState("");
    const [isStockSettling, setIsStockSettling] = useState(false);
    const [stockSettleAsks, setStockSettleAsks] = useState<any[]>([]);
    const [stockLotAllocations, setStockLotAllocations] = useState<Record<string, { selected: boolean; allocatedQty: number; accrualClearQty?: number; factor?: number; op?: "MUL" | "DIV" | "ADD" | "SUB"; targetAccrualId: string }>>({});
    const [stockLotExtraSplits, setStockLotExtraSplits] = useState<Record<string, Array<{ id: string; allocatedQty: number; accrualClearQty?: number; targetAccrualId: string }>>>({});
    const [globalUomOp, setGlobalUomOp] = useState<"MUL" | "DIV" | "ADD" | "SUB">("MUL");
    const [globalUomFactor, setGlobalUomFactor] = useState<string>("");
    const [expandedUomLotIds, setExpandedUomLotIds] = useState<Set<string>>(new Set());
    const [availableLots, setAvailableLots] = useState<any[]>([]);
    const [lotTableSearch, setLotTableSearch] = useState("");
    const [lotTableFilter, setLotTableFilter] = useState<"ALL" | "ASSIGNED_HS" | "SELECTED_ONLY" | "LOCAL" | "IMPORT_EFS" | "IMPORT_COMMERCIAL" | "OPENING">("ALL");

    // Settled Accruals History (CRUD: View, Edit, Revert)
    const [bulkModalTab, setBulkModalTab] = useState<"PENDING" | "SETTLED_HISTORY">("PENDING");
    const [settledHistory, setSettledHistory] = useState<any[]>([]);
    const [viewingSettlement, setViewingSettlement] = useState<any>(null);
    const [editingSettlement, setEditingSettlement] = useState<any>(null);
    const [editSettlementQty, setEditSettlementQty] = useState<number | string>("");
    const [postedInvoice, setPostedInvoice] = useState<{ id: string; invoiceNo?: string } | null>(null);
    const [editSettlementRate, setEditSettlementRate] = useState<number | string>("");
    const [editSettlementWarehouseId, setEditSettlementWarehouseId] = useState("");
    const [editSettlementProductId, setEditSettlementProductId] = useState("");
    const [editSettlementDate, setEditSettlementDate] = useState("");
    const [editSettlementRemarks, setEditSettlementRemarks] = useState("");
    const [isSavingEditSettlement, setIsSavingEditSettlement] = useState(false);
    const [isRevertingSettlement, setIsRevertingSettlement] = useState(false);

    const fetchSettledHistory = async () => {
        try {
            const res = await authenticatedFetch("/api/finance/production/accruals/settlements");
            const json = await res.json();
            if (json.success) {
                setSettledHistory(json.data || []);
            }
        } catch (e) {
            console.error("Failed to load settled history", e);
        }
    };

    const handleRevertSettlement = async (settlement: any) => {
        const sId = settlement.settlementId || settlement.id;
        const accNo = settlement.accrualNo || "accrual";
        if (!confirm(`Are you sure you want to revert/delete settlement for ${accNo}?\n\nThis will:\n• Restore the deducted physical stock to warehouse\n• Delete the General Ledger Journal Entry\n• Revert the accrual status back to PENDING so you can settle it again.`)) {
            return;
        }

        try {
            setIsRevertingSettlement(true);
            const res = await authenticatedFetch(`/api/finance/production/accruals/settlements/${sId}`, {
                method: "DELETE"
            });
            const json = await res.json();
            if (json.success) {
                showNotification("success", json.message || "Settlement reverted successfully.");
                fetchSources("PRODUCTION");
                fetchSettledHistory();
            } else {
                showNotification("error", json.error || "Failed to revert settlement.");
            }
        } catch (e: any) {
            showNotification("error", e.message || "Error reverting settlement.");
        } finally {
            setIsRevertingSettlement(false);
        }
    };

    const openEditSettlementModal = (settlement: any) => {
        setEditingSettlement(settlement);
        setEditSettlementQty(settlement.qty || "");
        setEditSettlementRate(settlement.rate || "");
        setEditSettlementWarehouseId(settlement.warehouseId || (warehouses[0]?.id || ""));
        setEditSettlementProductId(settlement.productId || "");
        setEditSettlementDate(settlement.settlementDate || new Date().toISOString().split("T")[0]);
        setEditSettlementRemarks(settlement.remarks || "");
    };

    const handleSaveEditSettlement = async () => {
        if (!editingSettlement) return;
        const q = Number(editSettlementQty);
        const r = Number(editSettlementRate);
        if (q <= 0) {
            showNotification("error", "Please enter a valid quantity greater than zero.");
            return;
        }

        try {
            setIsSavingEditSettlement(true);
            const sId = editingSettlement.settlementId || editingSettlement.id;
            const res = await authenticatedFetch(`/api/finance/production/accruals/settlements/${sId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    qty: q,
                    rate: r,
                    productId: editSettlementProductId,
                    warehouseId: editSettlementWarehouseId,
                    settlementDate: editSettlementDate,
                    remarks: editSettlementRemarks
                })
            });
            const json = await res.json();
            if (json.success) {
                showNotification("success", "Settlement updated successfully!");
                setEditingSettlement(null);
                fetchSources("PRODUCTION");
                fetchSettledHistory();
            } else {
                showNotification("error", json.error || "Failed to update settlement.");
            }
        } catch (e: any) {
            showNotification("error", e.message || "Error saving settlement.");
        } finally {
            setIsSavingEditSettlement(false);
        }
    };

    useEffect(() => {
        fetchSettings();
        fetchDropdowns();
    }, []);

    const fetchSettings = async () => {
        try {
            const res = await authenticatedFetch("/api/settings/inventory");
            const json = await res.json();
            if (json.success) {
                const mandatory = json.data.INVENTORY_GRN_MANDATORY === "true";
                setIsGrnMandatory(mandatory);
                const urlSourceType = typeof window !== "undefined"
                    ? new URLSearchParams(window.location.search).get("sourceType")
                    : null;
                if (mandatory && urlSourceType !== "PRODUCTION") {
                    setFormData((p: any) => ({ ...p, sourceType: "GRN" }));
                }
            }
        } catch (e) { console.error(e); }
    };

    const fetchAvailableLots = async () => {
        try {
            const r = await authenticatedFetch(`/api/finance/production/execution/meta?t=${Date.now()}`, { cache: 'no-store' });
            const j = await r.json();
            if (j.success && j.data?.availableLots) {
                setAvailableLots(j.data.availableLots);
            }
        } catch (e) {
            console.error("Failed to fetch available lots:", e);
        }
    };

    const fetchDropdowns = async () => {
        try {
            const [supRes, accRes, whRes, prodRes, unitRes, taxRes, currRes] = await Promise.all([
                authenticatedFetch("/api/finance/parties/suppliers"),
                authenticatedFetch('/api/accounts?isPosting=true'),
                authenticatedFetch("/api/inventory/warehouses"),
                authenticatedFetch("/api/inventory/products"),
                authenticatedFetch("/api/inventory/units"),
                authenticatedFetch("/api/finance/tax"),
                authenticatedFetch("/api/finance/currency"),
            ]);

            const sups = supRes.ok ? (await supRes.json()).data || [] : [];
            const accs = accRes.ok ? (await accRes.json()).accounts || [] : [];
            setAccounts(accs);
            
            const combined = [...sups];
            const existingIds = new Set(sups.map((s: any) => s.id));
            accs.forEach((a: any) => {
                if (!existingIds.has(a.id)) {
                    combined.push(a);
                    existingIds.add(a.id);
                }
            });

            setSuppliers(combined);
            if (whRes.ok) {
                const whList = (await whRes.json()).data || [];
                setWarehouses(whList);
                if (whList.length > 0) {
                    setFormData((p: any) => p.warehouseId ? p : { ...p, warehouseId: whList[0].id });
                }
            }
            if (prodRes.ok) setProducts((await prodRes.json()).data || []);
            if (unitRes.ok) {
                const uJson = await unitRes.json();
                console.log("Fetched units:", uJson);
                setUnits(uJson.data || []);
            }
            if (taxRes.ok) {
                const tJson = await taxRes.json();
                setTaxCodes(tJson.data || []);
            }
            
            if (currRes.ok) {
                const currJson = await currRes.json();
                if (currJson.success) {
                    const base = currJson.data.find((c: any) => c.isBase);
                    if (base) setCurrency({ symbol: base.symbol });
                }
            }

            // Fetch lots for yarn / stock settlement
            fetchAvailableLots();
        } catch (error) {
            console.error("Error fetching dropdowns:", error);
        }
    };

    const fetchSources = async (type: string) => {
        const reqId = ++sourcesRequestIdRef.current;
        try {
            const ts = Date.now();
            const endpoint = type === "PO"
                ? `/api/finance/purchase/orders?status=OPEN&t=${ts}`
                : type === "GRN"
                ? `/api/finance/purchase/grn?t=${ts}`
                : `/api/finance/production/accruals?pendingOnly=true&t=${ts}`;
            const res = await authenticatedFetch(endpoint, { cache: 'no-store' });
            const json = await res.json();
            if (reqId !== sourcesRequestIdRef.current) return;
            if (json.success) {
                let data = json.data || [];
                if (type === "GRN") {
                    data = data.filter((g: any) => !g.invoices || g.invoices.length === 0);
                }
                setSources(data);
            }
        } catch (e) { console.error(e); }
    };

    useEffect(() => {
        if (!isBulkAccrualModalOpen || sources.length === 0) return;
        setBulkAllocations(prev => {
            let changed = false;
            const next = { ...prev };
            sources.forEach(s => {
                if (!next[s.id]) {
                    next[s.id] = { selected: false, allocatedQty: s.remainingQty, rate: s.rate };
                    changed = true;
                }
            });
            return changed ? next : prev;
        });
    }, [isBulkAccrualModalOpen, sources]);

    useEffect(() => {
        if (formData.sourceType !== "DIRECT") {
            fetchSources(formData.sourceType);
        } else {
            setSources([]);
            setFormData((prev: any) => ({ ...prev, sourceId: '', items: [] }));
        }
    }, [formData.sourceType]);

    const handleSaveQuickSupplier = async () => {
        if (!newSupplierName.trim()) {
            showNotification('error', "Please enter supplier / vendor name.");
            return;
        }
        setIsSavingSupplier(true);
        try {
            const res = await authenticatedFetch("/api/finance/parties/supplier", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: newSupplierName.trim(),
                    code: newSupplierCode.trim() || undefined,
                    taxId: newSupplierTaxId.trim() || undefined,
                    payableAccountId: newSupplierAccount || undefined
                })
            });
            const json = await res.json();
            if (json.success && json.data) {
                const createdSup = json.data;
                setSuppliers(prev => [...prev, createdSup]);
                setFormData((prev: any) => ({ ...prev, supplierId: createdSup.id }));
                setIsAddSupplierModalOpen(false);
                setNewSupplierName("");
                setNewSupplierCode("");
                setNewSupplierTaxId("");
                setNewSupplierAccount("");
                showNotification('success', `Supplier "${createdSup.name}" created and selected!`);
            } else {
                showNotification('error', json.error || "Failed to create supplier");
            }
        } catch (e: any) {
            showNotification('error', e.message || "Failed to create supplier");
        } finally {
            setIsSavingSupplier(false);
        }
    };

    // Handle incoming URL parameters (e.g. ?sourceType=PRODUCTION&accrualId=...)
    useEffect(() => {
        if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            const pSourceType = params.get("sourceType");
            const pAccrualId = params.get("accrualId");
            const pBatchId = params.get("batchId") || params.get("productionId");

            if (pSourceType === "PRODUCTION") {
                if (formData.sourceType !== "PRODUCTION") {
                    setFormData((prev: any) => ({ ...prev, sourceType: "PRODUCTION" }));
                }
                if (pAccrualId && sources.length > 0) {
                    const match = sources.find((s: any) => s.id === pAccrualId);
                    if (match && formData.sourceId !== pAccrualId) {
                        handleSelectSource(pAccrualId);
                    }
                } else if (pBatchId && sources.length > 0 && formData.items.length === 0) {
                    const batchMatches = sources.filter((s: any) => s.productionId === pBatchId);
                    if (batchMatches.length > 0) {
                        const newItems: any[] = [];
                        let detectedSupId = formData.supplierId;
                        let detectedBillNo = formData.invoiceNo;
                        let detectedBillDate = formData.date;

                        for (const s of batchMatches) {
                            if (!detectedSupId && s.supplierId) detectedSupId = s.supplierId;
                            if (!detectedBillNo && s.billRef) detectedBillNo = s.billRef;
                            if (!detectedBillDate && s.billDate) detectedBillDate = s.billDate;

                            newItems.push({
                                id: Date.now().toString() + Math.random(),
                                productId: s.productId,
                                productName: `${s.productName} [Accrual: ${s.accrualNo}]`,
                                accrualNo: s.accrualNo,
                                unitId: s.unitId,
                                unitName: s.unitCode,
                                productionAccrualId: s.id,
                                qtyAvailable: s.remainingQty,
                                qty: s.remainingQty,
                                rate: s.rate || 0,
                                total: s.remainingQty * (s.rate || 0),
                                notes: `Target Batch: ${s.outputProductName || 'Production'}${s.batchNo ? ` (${s.batchNo})` : ''}`
                            });
                        }

                        setFormData((prev: any) => ({
                            ...prev,
                            sourceType: "PRODUCTION",
                            sourceId: pBatchId,
                            supplierId: detectedSupId || prev.supplierId,
                            invoiceNo: detectedBillNo || prev.invoiceNo,
                            date: detectedBillDate || prev.date,
                            items: newItems
                        }));
                        showNotification('success', `Loaded ${newItems.length} accrual(s) for Batch #${pBatchId.slice(-6).toUpperCase()}`);
                    }
                }
            }
        }
    }, [sources]);

    const handleSelectSource = (id: string) => {
        const source = sources.find((s) => s.id === id);
        if (!source) {
            setFormData((prev: any) => ({ ...prev, sourceId: '', items: [] }));
            return;
        }

        let items: any[] = [];
        if (formData.sourceType === "PO") {
            items = source.items.map((item: any) => {
                const available = item.qty - (item.invoicedQty || 0);
                return {
                    id: Date.now().toString() + Math.random(),
                    productId: item.productId,
                    productName: item.product?.name,
                    unitId: item.unitId,
                    poItemId: item.id,
                    qtyAvailable: available,
                    qty: Math.max(0, available),
                    rate: item.rate,
                    total: available * item.rate,
                };
            });
        } else if (formData.sourceType === "GRN") {
            items = source.items.map((item: any) => ({
                id: Date.now().toString() + Math.random(),
                productId: item.productId,
                productName: item.product?.name,
                unitId: item.unitId,
                grnItemId: item.id,
                poItemId: item.poItemId,
                qtyAvailable: item.qtyReceived,
                qty: item.qtyReceived,
                rate: item.poItem?.rate || 0,
                total: item.qtyReceived * (item.poItem?.rate || 0),
            }));
        } else {
            // PRODUCTION ACCRUAL (allows multi-accrual and partial billing)
            const alreadyExists = formData.items.some((it: any) => it.productionAccrualId === source.id);
            if (alreadyExists) return;

            const newItem = {
                id: Date.now().toString() + Math.random(),
                productId: source.productId,
                productName: `${source.productName} [Accrual: ${source.accrualNo}]`,
                accrualNo: source.accrualNo,
                unitId: source.unitId,
                unitName: source.unitCode,
                productionAccrualId: source.id,
                qtyAvailable: source.remainingQty,
                qty: source.remainingQty,
                rate: source.rate || 0,
                total: source.remainingQty * (source.rate || 0),
                notes: `Target Batch: ${source.outputProductName || 'Production'}${source.batchNo ? ` (${source.batchNo})` : ''}`
            };

            const existingAccrualItems = formData.items.filter((it: any) => it.productionAccrualId);
            items = [...existingAccrualItems, newItem];
        }

        setFormData((prev: any) => ({
            ...prev,
            sourceId: id,
            supplierId: source.supplierId || prev.supplierId,
            invoiceNo: (!prev.invoiceNo && source.billRef) ? source.billRef : prev.invoiceNo,
            date: (!prev.date && source.billDate) ? source.billDate : prev.date,
            items,
        }));
    };

    const handleAutoAllocateFIFO = () => {
        const totalQtyNeeded = parseFloat(bulkTotalQty);
        if (isNaN(totalQtyNeeded) || totalQtyNeeded <= 0) {
            showNotification('error', 'Please enter a valid Total Billed Quantity for FIFO allocation.');
            return;
        }

        const overrideRateNum = parseFloat(bulkOverrideRate);

        // Filter available sources based on stage and search (shared memo)
        const filtered = filteredBulkSources;

        if (filtered.length === 0) {
            showNotification('error', 'No matching pending accruals found for this stage/filter.');
            return;
        }

        let remainingToAllocate = totalQtyNeeded;
        const newAllocations: Record<string, { selected: boolean; allocatedQty: number; rate: number }> = { ...bulkAllocations };

        for (const item of filtered) {
            const available = Number(item.remainingQty) || 0;
            if (available <= 0) continue;

            const rateToUse = (!isNaN(overrideRateNum) && overrideRateNum > 0) ? overrideRateNum : (Number(item.rate) || 0);

            if (remainingToAllocate > 0) {
                const qtyToTake = Math.min(available, remainingToAllocate);
                newAllocations[item.id] = {
                    selected: true,
                    allocatedQty: Math.round(qtyToTake * 100) / 100,
                    rate: rateToUse
                };
                remainingToAllocate -= qtyToTake;
            } else {
                newAllocations[item.id] = {
                    selected: false,
                    allocatedQty: available,
                    rate: rateToUse
                };
            }
        }

        setBulkAllocations(newAllocations);
        const allocatedBatchesCount = Object.values(newAllocations).filter(v => v.selected && v.allocatedQty > 0).length;
        showNotification('success', `FIFO Allocated across ${allocatedBatchesCount} batch(es). ${remainingToAllocate > 0 ? `Remaining shortfall: ${remainingToAllocate.toFixed(2)}` : 'Fully allocated!'}`);
    };

    const handleApplyBulkAccruals = () => {
        const selectedEntries = Object.entries(bulkAllocations).filter(([_, alloc]) => alloc.selected && alloc.allocatedQty > 0);
        if (selectedEntries.length === 0) {
            showNotification('error', 'No accrual batches selected for allocation.');
            return;
        }

        const newItems: any[] = [];
        let detectedSupplierId = formData.supplierId;
        let detectedBillRef = formData.invoiceNo;
        let detectedBillDate = formData.invoiceDate;

        for (const [accrualId, alloc] of selectedEntries) {
            const source = sources.find(s => s.id === accrualId);
            if (!source) continue;

            if (!detectedSupplierId && source.supplierId) {
                detectedSupplierId = source.supplierId;
            }
            if (!detectedBillRef && source.billRef) {
                detectedBillRef = source.billRef;
            }
            if (!detectedBillDate && source.billDate) {
                detectedBillDate = source.billDate;
            }

            newItems.push({
                id: Date.now().toString() + Math.random(),
                productId: source.productId,
                productName: `${source.productName} [Accrual: ${source.accrualNo}]`,
                accrualNo: source.accrualNo,
                unitId: source.unitId,
                unitName: source.unitCode,
                productionAccrualId: source.id,
                qtyAvailable: source.remainingQty,
                qty: alloc.allocatedQty,
                rate: alloc.rate,
                total: alloc.allocatedQty * alloc.rate,
                notes: `FIFO Offset [${source.accrualNo}]: Target Batch ${source.outputProductName || source.productionOutput || 'Production'}${source.batchNo ? ` (${source.batchNo})` : ''}`
            });
        }

        const nonAccrualItems = formData.items.filter((it: any) => !it.productionAccrualId);
        setFormData((prev: any) => ({
            ...prev,
            supplierId: detectedSupplierId || prev.supplierId,
            invoiceNo: detectedBillRef || prev.invoiceNo,
            date: detectedBillDate || prev.date,
            items: [...nonAccrualItems, ...newItems]
        }));

        setIsBulkAccrualModalOpen(false);
        showNotification('success', `Added ${newItems.length} accrual batch(es) to purchase invoice.`);
    };

    // Map of product ID -> total stock qty, rate, and lots
    const productStockMap = useMemo(() => {
        const map: Record<string, { totalQty: number; avgRate: number; lots: any[] }> = {};
        availableLots.forEach(lot => {
            if (!map[lot.productId]) {
                map[lot.productId] = { totalQty: 0, avgRate: 0, lots: [] };
            }
            map[lot.productId].totalQty += Number(lot.qty || 0);
            map[lot.productId].lots.push(lot);
        });
        return map;
    }, [availableLots]);

    // Helper to determine if an item/lot is strictly Yarn (excluding printing, dyeing, finishing, fabrics, etc.)
    const isYarnProduct = (p: any) => {
        if (!p) return false;
        if (p.isService) return false;
        const name = (p.name || p.productName || '').toUpperCase();
        const unit = (p.Unit?.code || p.unitName || p.unitCode || '').toUpperCase();
        const stage = (p.stage || '').toUpperCase();

        // Disqualify known non-yarn categories (meters, fabrics, processing)
        if (
            name.includes('PRINTING') ||
            name.includes('DYEING') ||
            name.includes('FINISHING') ||
            name.includes('WEAVING') ||
            name.includes('STITCHING') ||
            name.includes('PACKING') ||
            name.includes('CARTON') ||
            unit === 'MTR' ||
            unit === 'METER' ||
            unit === 'METERS' ||
            unit === 'YDS' ||
            unit === 'PCS'
        ) {
            return false;
        }

        // Qualify Yarn
        if (
            name.includes('YARN') ||
            name.includes('DTY') ||
            name.includes('FDY') ||
            name.includes('MVS') ||
            name.includes('SPUN') ||
            name.includes('FILAMENT') ||
            stage === 'RAW'
        ) {
            return true;
        }

        return false;
    };

    const isFinishStageActive = useMemo(() => {
        return stockSettleAsks.some(a => {
            const st = (a.stage || "").toUpperCase();
            const svc = (a.serviceType || "").toUpperCase();
            return st === "FINISH" || ["DYEING", "PRINTING", "BLEACHING", "FINISHING", "PROCESSING"].includes(svc);
        });
    }, [stockSettleAsks]);

    const isWeavingStageActive = useMemo(() => {
        return stockSettleAsks.some(a => {
            const st = (a.stage || "").toUpperCase();
            const svc = (a.serviceType || "").toUpperCase();
            return st === "GREY" || ["WEAVING", "KNITTING"].includes(svc);
        });
    }, [stockSettleAsks]);

    const isYarnStageActive = useMemo(() => {
        return stockSettleAsks.some(a => {
            const st = (a.stage || "").toUpperCase();
            const svc = (a.serviceType || "").toUpperCase();
            if (st === "FINISH" || st === "GREY") return false;
            if (["DYEING", "PRINTING", "BLEACHING", "FINISHING", "PROCESSING", "WEAVING", "KNITTING"].includes(svc)) return false;
            return st === "RAW" || svc === "RAW_YARN" || a.productName?.toUpperCase().includes("YARN");
        });
    }, [stockSettleAsks]);

    const isWeavingLot = (lot: any) => {
        if (isYarnProduct(lot)) return false;
        const name = (lot.productName || "").toUpperCase();
        const stage = (lot.stage || "").toUpperCase();
        return stage === "GREY" || name.includes("WEAV") || name.includes("KNIT") || name.includes("GREY") || name.includes("FABRIC");
    };

    const isFinishLot = (lot: any) => {
        if (isYarnProduct(lot)) return false;
        const name = (lot.productName || "").toUpperCase();
        const stage = (lot.stage || "").toUpperCase();
        const hasFinishKeyword = name.includes("DYE") || name.includes("PRINT") || name.includes("BLEACH") || name.includes("FINISH") || name.includes("PROCESS");
        if (hasFinishKeyword || stage === "FINISH") return true;
        if (lot.isService) {
            return !(name.includes("WEAV") || name.includes("KNIT") || stage === "GREY");
        }
        return false;
    };

    const assignedAskHsSet = useMemo(() => {
        const set = new Set<string>();
        stockSettleAsks.forEach(a => {
            const hs = (a.hsCode || "").trim().toLowerCase();
            if (hs) set.add(hs);
        });
        return set;
    }, [stockSettleAsks]);

    const lotMatchesAssignedHs = React.useCallback((lot: any) => {
        if (assignedAskHsSet.size === 0) return false;
        const hs = (lot.hsCode || "").trim().toLowerCase();
        return hs ? assignedAskHsSet.has(hs) : false;
    }, [assignedAskHsSet]);

    // Filtered lots for the stock lots table (strictly matched to 3 stages: Dyeing/Print/Bleach/Finish, Knit/Weave, Yarn)
    const filteredStockLots = useMemo(() => {
        return availableLots
            .filter(lot => {
                const anyStageActive = isYarnStageActive || isWeavingStageActive || isFinishStageActive;
                if (!anyStageActive) return true;
                return (
                    (isYarnStageActive && isYarnProduct(lot)) ||
                    (isWeavingStageActive && isWeavingLot(lot)) ||
                    (isFinishStageActive && isFinishLot(lot))
                );
            })
            .filter(lot => {
                if (lotTableFilter === "ALL") return true;
                if (lotTableFilter === "ASSIGNED_HS") return lotMatchesAssignedHs(lot);
                if (lotTableFilter === "SELECTED_ONLY") {
                    return Boolean(stockLotAllocations[lot.id]?.selected && Number(stockLotAllocations[lot.id]?.allocatedQty) > 0);
                }
                const isEfs = Boolean(lot.isEFS || (lot.invoiceNo && lot.invoiceNo.includes("[EFS]")));
                const isImport = lot.origin === "IMPORT" || isEfs || (lot.invoiceNo && lot.invoiceNo.includes("[IMPORT]"));
                if (lotTableFilter === "LOCAL") return !isImport;
                if (lotTableFilter === "IMPORT_EFS") return isEfs;
                if (lotTableFilter === "IMPORT_COMMERCIAL") return isImport && !isEfs;
                if (lotTableFilter === "OPENING") return Boolean(lot.isOpening);
                return true;
            })
            .filter(lot => {
                if (!lotTableSearch) return true;
                const q = lotTableSearch.toLowerCase();
                return (
                    lot.productName?.toLowerCase().includes(q) ||
                    lot.productCode?.toLowerCase().includes(q) ||
                    lot.hsCode?.toLowerCase().includes(q) ||
                    lot.invoiceNo?.toLowerCase().includes(q) ||
                    lot.gdNumber?.toLowerCase().includes(q) ||
                    lot.supplierName?.toLowerCase().includes(q)
                );
            })
            .sort((a, b) => {
                const aSel = Boolean(stockLotAllocations[a.id]?.selected);
                const bSel = Boolean(stockLotAllocations[b.id]?.selected);
                if (aSel && !bSel) return -1;
                if (!aSel && bSel) return 1;
                const aHs = lotMatchesAssignedHs(a);
                const bHs = lotMatchesAssignedHs(b);
                if (aHs && !bHs) return -1;
                if (!aHs && bHs) return 1;
                return b.qty - a.qty;
            });
    }, [availableLots, lotTableFilter, lotTableSearch, isYarnStageActive, isWeavingStageActive, isFinishStageActive, stockLotAllocations, lotMatchesAssignedHs]);

    // UOM conversion helper for Dual-UOM settlement (e.g. LBS <-> KG auto, M <-> KG flexible)
    const normalizeUom = (u?: string) => {
        const s = String(u || 'KG').trim().toUpperCase();
        if (s === 'KGS' || s === 'KG') return 'KG';
        if (s === 'LB' || s === 'LBS') return 'LBS';
        if (s === 'M' || s === 'MTR' || s === 'MTRS' || s === 'METER' || s === 'METERS') return 'MTR';
        return s;
    };

    const computeAutoClearQty = (lotQty: number, lotUom?: string, askUom?: string, customClearQty?: number) => {
        if (customClearQty !== undefined && !isNaN(customClearQty) && customClearQty >= 0) {
            return customClearQty;
        }
        const lu = normalizeUom(lotUom);
        const au = normalizeUom(askUom);
        if (lu === au) return lotQty;
        if (lu === 'LBS' && au === 'KG') return Math.round((lotQty / 2.20462) * 10000) / 10000;
        if (lu === 'KG' && au === 'LBS') return Math.round((lotQty * 2.20462) * 10000) / 10000;
        return lotQty;
    };

    // Live accrual ask coverage calculation (tracks BOTH Accrual Cleared Qty and Lot Deducted Qty)
    const accrualCoverage = useMemo(() => {
        const coverage: Record<string, { allocatedQty: number; deductedSummary: Record<string, number>; settledValue: number; lots: any[] }> = {};
        stockSettleAsks.forEach(a => {
            coverage[a.accrualId] = { allocatedQty: 0, deductedSummary: {}, settledValue: 0, lots: [] };
        });

        const autoLots: any[] = [];
        const processAllocationEntry = (lot: any, deductQty: number, clearQtyOverride: number | undefined, targetAccrualId?: string) => {
            if (deductQty <= 0) return;
            const lotUom = lot.unitName || 'KG';
            if (targetAccrualId && targetAccrualId !== 'AUTO') {
                const targetAsk = stockSettleAsks.find(a => a.accrualId === targetAccrualId);
                if (coverage[targetAccrualId] && targetAsk) {
                    const clearQty = computeAutoClearQty(deductQty, lotUom, targetAsk.unitCode, clearQtyOverride);
                    coverage[targetAccrualId].allocatedQty += clearQty;
                    coverage[targetAccrualId].deductedSummary[lotUom] = (coverage[targetAccrualId].deductedSummary[lotUom] || 0) + deductQty;
                    coverage[targetAccrualId].settledValue += deductQty * Number(lot.rate || 0);
                    coverage[targetAccrualId].lots.push({ lot, qty: deductQty, clearQty, lotUom, accrualUom: targetAsk.unitCode || 'KG' });
                }
            } else {
                autoLots.push({ lot, deductQty, clearQtyOverride, lotUom });
            }
        };

        availableLots.forEach(lot => {
            const alloc = stockLotAllocations[lot.id];
            if (alloc?.selected && Number(alloc.allocatedQty) > 0) {
                processAllocationEntry(lot, Number(alloc.allocatedQty), alloc.accrualClearQty, alloc.targetAccrualId);
            }
            const splits = stockLotExtraSplits[lot.id] || [];
            splits.forEach(sp => {
                if (Number(sp.allocatedQty) > 0) {
                    processAllocationEntry(lot, Number(sp.allocatedQty), sp.accrualClearQty, sp.targetAccrualId);
                }
            });
        });

        // Distribute AUTO lots FIFO across remaining asks
        for (const item of autoLots) {
            const totalLotDeduct = item.deductQty;
            // If user specified explicit clearQty on a cross-UOM lot, distribute proportionally
            const firstAskUom = stockSettleAsks[0]?.unitCode || 'KG';
            const totalClearTarget = computeAutoClearQty(totalLotDeduct, item.lotUom, firstAskUom, item.clearQtyOverride);
            const ratioPerClearUnit = totalClearTarget > 0 ? totalLotDeduct / totalClearTarget : 1;

            let remainingClear = totalClearTarget;
            let remainingDeduct = totalLotDeduct;

            for (const ask of stockSettleAsks) {
                if (remainingClear <= 0.001) break;
                const currentAlloc = coverage[ask.accrualId]?.allocatedQty || 0;
                const need = Math.max(0, ask.requiredQty - currentAlloc);
                if (need > 0) {
                    const takeClear = Math.min(need, remainingClear);
                    const takeDeduct = Math.min(remainingDeduct, Math.round((takeClear * ratioPerClearUnit) * 10000) / 10000);
                    coverage[ask.accrualId].allocatedQty += takeClear;
                    coverage[ask.accrualId].deductedSummary[item.lotUom] = (coverage[ask.accrualId].deductedSummary[item.lotUom] || 0) + takeDeduct;
                    coverage[ask.accrualId].settledValue += takeDeduct * Number(item.lot.rate || 0);
                    coverage[ask.accrualId].lots.push({ lot: item.lot, qty: takeDeduct, clearQty: takeClear, lotUom: item.lotUom, accrualUom: ask.unitCode || 'KG' });
                    remainingClear -= takeClear;
                    remainingDeduct -= takeDeduct;
                }
            }
            if (remainingClear > 0.001 && stockSettleAsks.length > 0) {
                const lastAsk = stockSettleAsks[stockSettleAsks.length - 1];
                coverage[lastAsk.accrualId].allocatedQty += remainingClear;
                coverage[lastAsk.accrualId].deductedSummary[item.lotUom] = (coverage[lastAsk.accrualId].deductedSummary[item.lotUom] || 0) + remainingDeduct;
                coverage[lastAsk.accrualId].settledValue += remainingDeduct * Number(item.lot.rate || 0);
                coverage[lastAsk.accrualId].lots.push({ lot: item.lot, qty: remainingDeduct, clearQty: remainingClear, lotUom: item.lotUom, accrualUom: lastAsk.unitCode || 'KG' });
            }
        }

        return coverage;
    }, [stockSettleAsks, stockLotAllocations, stockLotExtraSplits, availableLots]);

    const totalDemandedQty = useMemo(() => {
        return stockSettleAsks.reduce((sum, a) => sum + (Number(a.requiredQty) || 0), 0);
    }, [stockSettleAsks]);

    const stockAsksUom = React.useMemo(
        () => getDynamicUomLabel(stockSettleAsks),
        [stockSettleAsks]
    );

    const totalStockAllocatedQty = useMemo(() => {
        return Object.values(accrualCoverage).reduce((sum, c) => sum + Number(c.allocatedQty || 0), 0);
    }, [accrualCoverage]);

    const totalStockAllocatedValue = useMemo(() => {
        return availableLots.reduce((sum, lot) => {
            const primaryQty = stockLotAllocations[lot.id]?.selected ? Number(stockLotAllocations[lot.id]?.allocatedQty || 0) : 0;
            const splitQty = (stockLotExtraSplits[lot.id] || []).reduce((s, sp) => s + (Number(sp.allocatedQty) || 0), 0);
            const lotTotalQty = primaryQty + splitQty;
            return sum + (lotTotalQty * Number(lot.rate || 0));
        }, 0);
    }, [availableLots, stockLotAllocations, stockLotExtraSplits]);

    const totalShortfall = Math.max(0, totalDemandedQty - totalStockAllocatedQty);
    const isOverallCovered = totalStockAllocatedQty >= totalDemandedQty && totalDemandedQty > 0;

    // Helpers to manage stock lot selection & allocation
    const handleToggleLot = (lot: any) => {
        const current = stockLotAllocations[lot.id];
        const isSelected = !current?.selected;
        if (!isSelected) {
            setStockLotAllocations(prev => ({
                ...prev,
                [lot.id]: { selected: false, allocatedQty: 0, targetAccrualId: 'AUTO' }
            }));
            setStockLotExtraSplits(prev => {
                if (!prev[lot.id]) return prev;
                const copy = { ...prev };
                delete copy[lot.id];
                return copy;
            });
            return;
        }

        // Prefer first uncovered ask if any, otherwise total remaining ask
        const totalDemanded = stockSettleAsks.reduce((sum, a) => sum + (Number(a.requiredQty) || 0), 0);
        const alreadyAllocatedPrimary = Object.entries(stockLotAllocations)
            .filter(([k, v]) => v.selected && k !== lot.id)
            .reduce((sum, [_, v]) => sum + (Number(v.allocatedQty) || 0), 0);
        const alreadyAllocatedSplits = Object.entries(stockLotExtraSplits)
            .filter(([k]) => k !== lot.id)
            .flatMap(([_, arr]) => arr)
            .reduce((sum, s) => sum + (Number(s.allocatedQty) || 0), 0);
        const remainingAsk = Math.max(0, totalDemanded - (alreadyAllocatedPrimary + alreadyAllocatedSplits));
        const lotUom = lot.unitName || 'KG';
        const firstAskUom = stockSettleAsks[0]?.unitCode || 'KG';
        const isSameUom = normalizeUom(lotUom) === normalizeUom(firstAskUom);
        const isKgLbs = (normalizeUom(lotUom) === 'LBS' && normalizeUom(firstAskUom) === 'KG') || (normalizeUom(lotUom) === 'KG' && normalizeUom(firstAskUom) === 'LBS');

        let allocQty = remainingAsk > 0 ? Math.min(Number(lot.qty || 0), remainingAsk) : Number(lot.qty || 0);
        let defaultClearQty: number | undefined = undefined;
        let defaultFactor: number | undefined = undefined;
        if (!isSameUom) {
            if (isKgLbs && remainingAsk > 0) {
                const f = normalizeUom(lotUom) === 'LBS' ? 2.20462 : (1 / 2.20462);
                allocQty = Math.min(Number(lot.qty || 0), remainingAsk * f);
                defaultClearQty = computeAutoClearQty(allocQty, lotUom, firstAskUom);
                defaultFactor = f;
            } else {
                const gFactor = parseFloat(globalUomFactor) || 1;
                const clearTarget = remainingAsk > 0 ? Math.min(remainingAsk, Number(lot.qty || 0) / gFactor) : Number(lot.qty || 0) / gFactor;
                allocQty = Math.min(Number(lot.qty || 0), clearTarget * gFactor);
                defaultClearQty = Math.round(clearTarget * 10000) / 10000;
                defaultFactor = gFactor;
            }
        }

        setStockLotAllocations(prev => ({
            ...prev,
            [lot.id]: {
                selected: true,
                allocatedQty: Math.round(allocQty * 10000) / 10000,
                accrualClearQty: defaultClearQty,
                factor: defaultFactor,
                targetAccrualId: prev[lot.id]?.targetAccrualId || 'AUTO'
            }
        }));
        if (!isSameUom) {
            setExpandedUomLotIds(prev => {
                const next = new Set(prev);
                next.add(lot.id);
                return next;
            });
        }
    };

    const applyUomMath = (askQty: number, op: "MUL" | "DIV" | "ADD" | "SUB", val: number) => {
        if (op === "MUL") return askQty * (val || 1);
        if (op === "DIV") return val > 0 ? askQty / val : askQty;
        if (op === "ADD") return askQty + val;
        if (op === "SUB") return Math.max(0, askQty - val);
        return askQty;
    };

    const handleLotFactorChange = (lot: any, newFactor: number, newOp?: "MUL" | "DIV" | "ADD" | "SUB") => {
        const f = Math.max(0, newFactor || 0);
        const splitsUsed = (stockLotExtraSplits[lot.id] || []).reduce((s, sp) => s + (Number(sp.allocatedQty) || 0), 0);
        const maxPrimary = Math.max(0, Number(lot.qty || 0) - splitsUsed);
        setStockLotAllocations(prev => {
            const existing = prev[lot.id] || { selected: true, allocatedQty: 0, targetAccrualId: 'AUTO' };
            const opToUse = newOp || existing.op || globalUomOp || "MUL";
            const baseClear = existing.accrualClearQty !== undefined
                ? existing.accrualClearQty
                : (totalDemandedQty > 0 ? totalDemandedQty : Number(existing.allocatedQty || 0));
            const computed = applyUomMath(baseClear, opToUse, f);
            const nextDeduct = Math.min(maxPrimary, Math.round(computed * 10000) / 10000);
            return {
                ...prev,
                [lot.id]: {
                    ...existing,
                    selected: true,
                    op: opToUse,
                    factor: f,
                    accrualClearQty: Math.round(baseClear * 10000) / 10000,
                    allocatedQty: nextDeduct
                }
            };
        });
    };

    const applyGlobalFactorToSelected = (factorVal: number, opVal: "MUL" | "DIV" | "ADD" | "SUB" = globalUomOp) => {
        const f = factorVal >= 0 ? factorVal : 1;
        setStockLotAllocations(prev => {
            const next = { ...prev };
            for (const lot of availableLots) {
                if (!next[lot.id]?.selected) continue;
                const splitsUsed = (stockLotExtraSplits[lot.id] || []).reduce((s, sp) => s + (Number(sp.allocatedQty) || 0), 0);
                const maxPrimary = Math.max(0, Number(lot.qty || 0) - splitsUsed);
                const baseClear = next[lot.id].accrualClearQty ?? totalDemandedQty;
                const computed = applyUomMath(baseClear, opVal, f);
                const nextDeduct = Math.min(maxPrimary, Math.round(computed * 10000) / 10000);
                next[lot.id] = {
                    ...next[lot.id],
                    op: opVal,
                    factor: f,
                    accrualClearQty: Math.round(baseClear * 10000) / 10000,
                    allocatedQty: nextDeduct
                };
            }
            return next;
        });
        setExpandedUomLotIds(new Set());
    };

    const handleLotQtyChange = (lot: any, val: number) => {
        const splitsUsed = (stockLotExtraSplits[lot.id] || []).reduce((s, sp) => s + (Number(sp.allocatedQty) || 0), 0);
        const maxPrimary = Math.max(0, Number(lot.qty || 0) - splitsUsed);
        const capped = Math.min(Math.max(0, val), maxPrimary);
        setStockLotAllocations(prev => {
            const existing = prev[lot.id] || { selected: false, allocatedQty: 0, targetAccrualId: 'AUTO' };
            const targetAsk = existing.targetAccrualId !== 'AUTO'
                ? stockSettleAsks.find(a => a.accrualId === existing.targetAccrualId)
                : stockSettleAsks[0];
            const lotUom = lot.unitName || 'KG';
            const askUom = targetAsk?.unitCode || 'KG';
            const lu = normalizeUom(lotUom);
            const au = normalizeUom(askUom);
            const nextClear = (lu === au || (lu === 'LBS' && au === 'KG') || (lu === 'KG' && au === 'LBS'))
                ? computeAutoClearQty(capped, lotUom, askUom)
                : existing.accrualClearQty;
            return {
                ...prev,
                [lot.id]: {
                    ...existing,
                    selected: capped > 0 || splitsUsed > 0,
                    allocatedQty: capped,
                    accrualClearQty: nextClear
                }
            };
        });
    };

    const handleLotClearQtyChange = (lotId: string, clearVal: number) => {
        setStockLotAllocations(prev => {
            const existing = prev[lotId] || { selected: true, allocatedQty: 0, targetAccrualId: 'AUTO' };
            return {
                ...prev,
                [lotId]: {
                    ...existing,
                    selected: true,
                    accrualClearQty: Math.max(0, clearVal)
                }
            };
        });
    };

    const handleAddLotSplit = (lot: any) => {
        const primaryQty = stockLotAllocations[lot.id]?.selected ? Number(stockLotAllocations[lot.id]?.allocatedQty || 0) : 0;
        const splitsUsed = (stockLotExtraSplits[lot.id] || []).reduce((s, sp) => s + (Number(sp.allocatedQty) || 0), 0);
        const lotRemaining = Math.max(0, Number(lot.qty || 0) - (primaryQty + splitsUsed));
        const firstUncoveredAsk = stockSettleAsks.find(a => (accrualCoverage[a.accrualId]?.allocatedQty || 0) < a.requiredQty);
        const defaultTarget = firstUncoveredAsk ? firstUncoveredAsk.accrualId : 'AUTO';
        const need = firstUncoveredAsk
            ? Math.max(0, firstUncoveredAsk.requiredQty - (accrualCoverage[firstUncoveredAsk.accrualId]?.allocatedQty || 0))
            : lotRemaining;
        const suggestedQty = Math.round(Math.min(lotRemaining, need > 0 ? need : lotRemaining) * 100) / 100;

        setStockLotExtraSplits(prev => ({
            ...prev,
            [lot.id]: [
                ...(prev[lot.id] || []),
                {
                    id: `${lot.id}-split-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    allocatedQty: suggestedQty,
                    targetAccrualId: defaultTarget
                }
            ]
        }));
    };

    const handleUpdateLotSplit = (lot: any, splitId: string, patch: { allocatedQty?: number; accrualClearQty?: number; targetAccrualId?: string }) => {
        const primaryQty = stockLotAllocations[lot.id]?.selected ? Number(stockLotAllocations[lot.id]?.allocatedQty || 0) : 0;
        setStockLotExtraSplits(prev => {
            const list = prev[lot.id] || [];
            const otherSplitsUsed = list
                .filter(s => s.id !== splitId)
                .reduce((sum, s) => sum + (Number(s.allocatedQty) || 0), 0);
            const maxForThisSplit = Math.max(0, Number(lot.qty || 0) - primaryQty - otherSplitsUsed);
            return {
                ...prev,
                [lot.id]: list.map(s => {
                    if (s.id !== splitId) return s;
                    const nextQty = patch.allocatedQty !== undefined
                        ? Math.min(Math.max(0, patch.allocatedQty), maxForThisSplit)
                        : s.allocatedQty;
                    return {
                        ...s,
                        ...patch,
                        allocatedQty: nextQty
                    };
                })
            };
        });
    };

    const handleRemoveLotSplit = (lotId: string, splitId: string) => {
        setStockLotExtraSplits(prev => ({
            ...prev,
            [lotId]: (prev[lotId] || []).filter(s => s.id !== splitId)
        }));
    };

    const handleLotTargetChange = (lotId: string, targetAccrualId: string) => {
        setStockLotAllocations(prev => ({
            ...prev,
            [lotId]: {
                ...(prev[lotId] || { selected: true, allocatedQty: 0 }),
                targetAccrualId
            }
        }));
    };

    const handleAutoAllocateStockFIFO = () => {
        const totalDemanded = stockSettleAsks.reduce((sum, a) => sum + (Number(a.requiredQty) || 0), 0);
        let needed = totalDemanded;
        const newAlloc: Record<string, { selected: boolean; allocatedQty: number; targetAccrualId: string }> = {};

        for (const lot of filteredStockLots) {
            if (needed <= 0.001) break;
            const avail = Number(lot.qty || 0);
            if (avail <= 0) continue;

            const toTake = Math.min(avail, needed);
            newAlloc[lot.id] = {
                selected: true,
                allocatedQty: Math.round(toTake * 100) / 100,
                targetAccrualId: 'AUTO'
            };
            needed -= toTake;
        }

        setStockLotAllocations(newAlloc);
        setStockLotExtraSplits({});
        showNotification('success', `Auto-allocated stock across ${stockSettleAsks.length} accrual ask(s).`);
    };

    const handleStockSettleConfirm = async () => {
        if (stockSettleAsks.length === 0) {
            showNotification('error', 'No accrual asks selected.');
            return;
        }
        const targetWh = stockSettleWarehouseId || (warehouses.length > 0 ? warehouses[0].id : "");
        if (!targetWh) {
            showNotification('error', 'Please select a target warehouse.');
            return;
        }

        const flatItems: any[] = [];
        for (const ask of stockSettleAsks) {
            const cov = accrualCoverage[ask.accrualId];
            if (cov && cov.lots.length > 0) {
                for (const lItem of cov.lots) {
                    flatItems.push({
                        accrualId: ask.accrualId,
                        productId: lItem.lot.productId,
                        qty: Number(lItem.qty),
                        accrualQty: Number(lItem.clearQty ?? lItem.qty),
                        lotUom: lItem.lotUom || lItem.lot.unitName || 'KG',
                        accrualUom: lItem.accrualUom || ask.unitCode || 'KG',
                        rate: Number(lItem.lot.rate || ask.rate || 0),
                        lotNo: lItem.lot.invoiceNo,
                        warehouseId: targetWh,
                        purchaseInvoiceItemId: (lItem.lot.isOpening || lItem.lot.isGRN) ? null : lItem.lot.id
                    });
                }
            }
        }

        if (flatItems.length === 0) {
            showNotification('error', 'Please tick and allocate at least one warehouse stock lot.');
            return;
        }

        try {
            setIsStockSettling(true);
            const payload = {
                warehouseId: targetWh,
                date: stockSettleDate,
                remarks: stockSettleRemarks || 'Settled against physical warehouse stock',
                items: flatItems
            };

            const res = await authenticatedFetch('/api/finance/production/accruals/settle-stock', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (data.success) {
                showNotification('success', data.message || `Successfully settled ${stockSettleAsks.length} batch(es) against physical warehouse stock.`);
                setIsStockSettleModalOpen(false);
                setIsBulkAccrualModalOpen(false);
                setBulkAllocations({});
                setStockSettleAsks([]);
                setStockLotAllocations({});
                setStockLotExtraSplits({});
                fetchSources("PRODUCTION");
            } else {
                showNotification('error', data.error || 'Failed to settle against stock.');
            }
        } catch (e: any) {
            showNotification('error', e.message || 'Error occurred while settling stock.');
        } finally {
            setIsStockSettling(false);
        }
    };

    const handleAddItem = () => {
        setFormData((prev: any) => ({
            ...prev,
            items: [
                ...prev.items,
                { id: Date.now().toString(), productId: "", productName: "", unitId: "", qty: 1, rate: 0, taxCodeId: "", taxRate: 0, taxAmount: 0, total: 0, isEFS: false }
            ]
        }));
    };

    const handleRemoveItem = (id: string) => {
        setFormData((prev: any) => ({
            ...prev,
            items: prev.items.filter((item: any) => item.id !== id)
        }));
    };

    const updateItem = (id: string, field: string, value: any) => {
        setFormData((prev: any) => {
            const newItems = prev.items.map((item: any) => {
                if (item.id === id) {
                    let refinedValue = value;
                    if (field === "qty" || field === "rate") {
                        refinedValue = isNaN(value) ? 0 : value;
                    }
                    const updatedItem = { ...item, [field]: refinedValue };
                    
                    if (field === "productId") {
                        const prod = products.find(p => p.id === value);
                        updatedItem.productName = prod?.name || "";
                        updatedItem.rate = Number(prod?.purchasePrice || 0);
                        if (prod?.baseUnitId) {
                            updatedItem.unitId = prod.baseUnitId;
                            setUnits((prev: any) => {
                                if (prev.some((u: any) => u.id === prod.baseUnitId)) return prev;
                                return [...prev, { id: prod.baseUnitId, name: prod.baseUnit?.name || 'Unit' }];
                            });
                        } else if (prod?.baseUnit?.id) {
                            updatedItem.unitId = prod.baseUnit.id;
                            setUnits((prev: any) => {
                                if (prev.some((u: any) => u.id === prod.baseUnit.id)) return prev;
                                return [...prev, { id: prod.baseUnit.id, name: prod.baseUnit.name || 'Unit' }];
                            });
                        }
                    }

                    const subtotal = Number(updatedItem.qty || 0) * Number(updatedItem.rate || 0);
                    updatedItem.total = subtotal; // No more tax in item total
                    
                    return updatedItem;
                }
                return item;
            });
            return { ...prev, items: newItems };
        });
    };

    const calculateSummary = () => {
        const subtotal = formData.items.reduce((sum: number, item: any) => sum + ((Number(item.qty) || 0) * (Number(item.rate) || 0)), 0);
        const discount = formData.hasDiscount ? Number(formData.discountAmount || 0) : 0;
        
        let currentTotal = subtotal - discount;
        let taxTotal = 0;
        
        // Calculate cascading taxes
        const calculatedTaxes = (formData.taxes || []).map((tax: any) => {
            const baseAmount = tax.calculation === 'PREVIOUS_TOTAL' ? currentTotal : (subtotal - discount);
            // If they typed a rate, calculate it. Otherwise, use the manually entered taxAmount.
            const rate = Number(tax.rate) || 0;
            const taxAmount = rate > 0 ? (baseAmount * (rate / 100)) : (Number(tax.taxAmount) || 0);
            
            taxTotal += taxAmount;
            currentTotal += taxAmount;
            
            return { ...tax, baseAmount, taxAmount };
        });

        const grandTotal = subtotal - discount + taxTotal;
        
        return { subtotal, discount, taxTotal, grandTotal, calculatedTaxes };
    };

    const handleAddTax = () => {
        setFormData((prev: any) => ({
            ...prev,
            taxes: [
                ...(prev.taxes || []),
                { id: Date.now().toString(), taxCodeId: "", taxName: "", calculation: "NET_TOTAL", rate: 0, taxAmount: 0 }
            ]
        }));
    };

    const handleRemoveTax = (id: string) => {
        setFormData((prev: any) => ({
            ...prev,
            taxes: (prev.taxes || []).filter((t: any) => t.id !== id)
        }));
    };

    const updateTax = (id: string, field: string, value: any) => {
        setFormData((prev: any) => ({
            ...prev,
            taxes: (prev.taxes || []).map((t: any) => {
                if (t.id === id) {
                    const updated = { ...t, [field]: value };
                    if (field === 'taxCodeId') {
                        if (value === 'MANUAL') {
                            updated.taxName = 'Manual Tax';
                        } else {
                            const tc = taxCodes.find(x => x.id === value);
                            if (tc) {
                                updated.taxName = tc.name;
                                updated.rate = Number(tc.rate);
                            }
                        }
                    }
                    // If they manually type tax amount, zero out the rate
                    if (field === 'taxAmount') {
                        updated.taxAmount = isNaN(value) ? 0 : value;
                        updated.rate = 0; // It becomes a fixed amount charge
                    }
                    return updated;
                }
                return t;
            })
        }));
    };

    const handleSubmit = async () => {
        if (!formData.supplierId) {
            showNotification('error', 'Please select a Supplier / Account.');
            return;
        }

        const validItems = formData.items.filter((i: any) => i.productId && Number(i.qty) > 0);
        if (validItems.length === 0) {
            showNotification('error', 'Please add at least one valid item.');
            return;
        }

        if (formData.sourceType !== "DIRECT") {
            const overFullfilled = formData.items.some((it: any) => it.qty > it.qtyAvailable);
            if (overFullfilled) {
                if (formData.sourceType === "PRODUCTION") {
                    // Allowed: Billed quantity above pending accrual automatically enters physical warehouse stock
                } else if (!confirm("One or more items exceed the remaining PO/GRN quantity. An 'Addendum PO' will be automatically created for the excess. Proceed?")) {
                    return;
                }
            }
        }

        setIsSubmitting(true);
        try {
            const payload = {
                ...formData,
                warehouseId: formData.warehouseId || warehouses[0]?.id || undefined,
                dueDate: undefined,
                invoiceNo: formData.invoiceNo?.trim() || undefined,
                items: validItems,
                poId: formData.sourceType === "PO" ? formData.sourceId : undefined,
                grnId: formData.sourceType === "GRN" ? formData.sourceId : undefined,
            };

            const res = await authenticatedFetch('/api/finance/purchase/invoices', {
                method: 'POST',
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                const json = await res.json().catch(() => ({}));
                showNotification('success', 'Purchase Invoice created successfully!');
                setPostedInvoice({
                    id: json?.data?.id || "",
                    invoiceNo: json?.data?.invoiceNo || formData.invoiceNo || ""
                });
            } else {
                const json = await res.json();
                showNotification('error', json.error || 'Failed to create invoice.');
            }
        } catch (error) {
            showNotification('error', 'Network error while saving invoice.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const supplierOptions = useMemo(() => {
        return suppliers.map(s => {
            const isAcct = Boolean(s.type && !s.payableAccountId);
            return {
                value: s.id,
                label: isAcct 
                    ? `[Account] ${s.name} (${s.code || 'NO-CODE'}) • ${s.type}`
                    : `[Vendor] ${s.name} (${s.code || 'NO-CODE'})`
            };
        });
    }, [suppliers]);

    const warehouseOptions = warehouses.map(w => ({
        value: w.id,
        label: w.name
    }));

    const sourceOptions = sources
        .filter(s => {
            if (formData.sourceType !== "PRODUCTION") return true;
            if (accrualStageFilter === "ALL") return true;
            if (accrualStageFilter === "RAW") return s.stage === "RAW" || s.serviceType === "RAW_YARN";
            if (accrualStageFilter === "GREY") return s.stage === "GREY" || s.serviceType === "WEAVING" || s.serviceType === "KNITTING";
            if (accrualStageFilter === "FINISH") return s.stage === "FINISH" || s.serviceType === "DYEING" || s.serviceType === "PRINTING";
            return true;
        })
        .map(s => {
            if (formData.sourceType === "PO") {
                return {
                    value: s.id,
                    label: `${s.poNo} - ${s.supplier?.name || "Unknown"} (Rs. ${Number(s.totalAmount).toLocaleString()})`
                };
            } else if (formData.sourceType === "GRN") {
                return {
                    value: s.id,
                    label: `${s.grnNo} - ${s.supplier?.name || "Unknown"}`
                };
            } else {
                let badge = "📦";
                if (s.stage === "RAW" || s.serviceType === "RAW_YARN") badge = "🧶 [RAW YARN]";
                else if (s.stage === "GREY" || s.serviceType === "WEAVING" || s.serviceType === "KNITTING") badge = `🧵 [${s.serviceType || 'WEAVING'}]`;
                else badge = `🎨 [${s.serviceType || 'FINISH'}]`;

                const dateStr = s.date ? new Date(s.date).toLocaleDateString('en-GB') : '';
                return {
                    value: s.id,
                    label: `${badge} ${s.accrualNo} (${dateStr}) | ${s.productName} | ${s.supplierName} | Avail: ${Number(s.remainingQty).toLocaleString()} ${s.unitCode} @ Rs. ${Number(s.rate).toFixed(2)}`
                };
            }
        });

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 space-y-6 pb-32 animate-in fade-in duration-500">
                {/* Header Action Bar */}
                <div className="flex items-center justify-between">
                    <button 
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-semibold text-sm cursor-pointer"
                    >
                        <ArrowLeft size={16} /> Back to Invoices
                    </button>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-status-posted/10 border border-status-posted/25 text-xs font-semibold text-status-posted">
                        <CheckCircle2 size={14} /> New Bill
                    </div>
                </div>

                {/* Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] rounded-2xl p-5 sm:p-8 shadow-sm relative border border-primary/20 z-10">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
                        <div className="lg:col-span-4 space-y-4">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-status-posted/10 text-status-posted border border-status-posted/25">
                                        ● Local Purchase
                                    </span>
                                </div>
                                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">New Bill</h1>
                                <p className="text-xs sm:text-sm text-muted-foreground">Create a Local Purchase Invoice</p>
                            </div>
                            
                            <div className="bg-muted/40 rounded-xl p-1.5 flex gap-1 border border-border">
                                <button 
                                    onClick={() => setFormData({ ...formData, sourceType: "PO", sourceId: "", items: [] })}
                                    disabled={isGrnMandatory}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                                        formData.sourceType === "PO" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                                        isGrnMandatory && "opacity-50 cursor-not-allowed"
                                    )}
                                >
                                    <FileText size={14} /> PO
                                </button>
                                <button 
                                    onClick={() => setFormData({ ...formData, sourceType: "GRN", sourceId: "", items: [] })}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                                        formData.sourceType === "GRN" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    <Truck size={14} /> GRN
                                </button>
                                <button 
                                    onClick={() => setFormData({ ...formData, sourceType: "PRODUCTION", sourceId: "", items: [] })}
                                    className={cn(
                                        "flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer",
                                        formData.sourceType === "PRODUCTION" ? "bg-amber-600 text-white shadow-sm" : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    <Layers size={14} /> Accrual
                                </button>
                                {!isGrnMandatory && (
                                    <button 
                                        onClick={() => setFormData({ ...formData, sourceType: "DIRECT", sourceId: "", items: [] })}
                                        className={cn(
                                            "flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                                            formData.sourceType === "DIRECT" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                                        )}
                                    >
                                        <Settings2 size={14} /> Direct
                                    </button>
                                )}
                            </div>
                        </div>
                        
                        <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                            {formData.sourceType === "PRODUCTION" && (
                                <div className="md:col-span-2 space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                            <FileText size={14} className="text-primary" /> Link Production Accrual (FIFO Date-wise)
                                        </label>
                                        <div className="flex bg-muted/50 p-0.5 rounded-lg border border-border text-xs font-semibold">
                                            <button
                                                type="button"
                                                onClick={() => setAccrualStageFilter("ALL")}
                                                className={cn("px-2.5 py-1 rounded-md transition-all cursor-pointer", accrualStageFilter === "ALL" ? "bg-amber-600 text-white shadow-sm font-bold" : "text-muted-foreground hover:text-foreground")}
                                            >
                                                All
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setAccrualStageFilter("RAW")}
                                                className={cn("px-2.5 py-1 rounded-md transition-all cursor-pointer", accrualStageFilter === "RAW" ? "bg-emerald-600 text-white shadow-sm font-bold" : "text-muted-foreground hover:text-foreground")}
                                            >
                                                🧶 Raw Yarn
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setAccrualStageFilter("GREY")}
                                                className={cn("px-2.5 py-1 rounded-md transition-all cursor-pointer", accrualStageFilter === "GREY" ? "bg-blue-600 text-white shadow-sm font-bold" : "text-muted-foreground hover:text-foreground")}
                                            >
                                                🧵 Weaving/Knit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setAccrualStageFilter("FINISH")}
                                                className={cn("px-2.5 py-1 rounded-md transition-all cursor-pointer", accrualStageFilter === "FINISH" ? "bg-primary text-primary-foreground shadow-sm font-bold" : "text-muted-foreground hover:text-foreground")}
                                            >
                                                🎨 Dyeing/Print
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                                        <div className="flex-1">
                                            <Combobox
                                                options={sourceOptions}
                                                value={formData.sourceId}
                                                onChange={(val) => handleSelectSource(val)}
                                                placeholder="Select single Pending Production Accrual..."
                                                searchPlaceholder="Search accrual #, service, supplier, HS code..."
                                                className="w-full"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const init: any = {};
                                                sources.forEach(s => {
                                                    init[s.id] = { selected: false, allocatedQty: s.remainingQty, rate: s.rate };
                                                });
                                                setBulkAllocations(init);
                                                setBulkModalStage(accrualStageFilter);
                                                setBulkModalTab("PENDING");
                                                fetchSources("PRODUCTION");
                                                fetchAvailableLots();
                                                fetchSettledHistory();
                                                setIsBulkAccrualModalOpen(true);
                                            }}
                                            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 transition-all shrink-0 cursor-pointer"
                                        >
                                            <Zap size={14} className="fill-current text-white" />
                                            <span>Bulk FIFO Allocation</span>
                                        </button>
                                    </div>
                                    {formData.items.length > 0 && (
                                        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground px-1 pt-1">
                                            <span>Linked Accrual Items: <b className="text-foreground font-mono">{formData.items.length} line(s)</b> (You can add more accruals from the dropdown above)</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {(formData.sourceType === "PO" || formData.sourceType === "GRN") && (
                                <div className="md:col-span-2 space-y-2">
                                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                        <FileText size={14} className="text-primary" /> Link {formData.sourceType}
                                    </label>
                                    <Combobox
                                        options={sourceOptions}
                                        value={formData.sourceId}
                                        onChange={(val) => handleSelectSource(val)}
                                        placeholder={`Select ${formData.sourceType}...`}
                                        className="w-full"
                                    />
                                </div>
                            )}

                            {/* Supplier Account with + Quick Add Supplier button */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                        <Building2 size={14} className="text-primary" /> Supplier Account
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setIsAddSupplierModalOpen(true)}
                                        className="text-xs font-semibold text-primary hover:text-primary/80 transition-colors flex items-center gap-1 cursor-pointer"
                                    >
                                        <Plus size={12} /> Add Supplier
                                    </button>
                                </div>
                                <Combobox
                                    options={supplierOptions}
                                    value={formData.supplierId}
                                    onChange={(val) => setFormData((p: any) => ({ ...p, supplierId: val }))}
                                    placeholder="Select supplier..."
                                    searchPlaceholder="Search vendor or posting account..."
                                    className="w-full"
                                />
                            </div>

                            {/* Supplier Bill / Invoice Number */}
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Receipt size={14} className="text-primary" /> Supplier Bill / Invoice #
                                </label>
                                <input
                                    type="text"
                                    value={formData.invoiceNo || ""}
                                    onChange={(e) => setFormData((p: any) => ({ ...p, invoiceNo: e.target.value }))}
                                    placeholder="e.g. INV-2026-101 / Vendor Bill #"
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground placeholder:text-muted-foreground font-mono text-sm outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary"
                                />
                            </div>

                            {/* Bill Date */}
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Calendar size={14} className="text-primary" /> Bill Date
                                </label>
                                <input
                                    type="date"
                                    value={formData.date}
                                    onChange={(e) => setFormData((p: any) => ({ ...p, date: e.target.value }))}
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground font-mono outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-visible">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20 rounded-t-2xl">
                        <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                            <Receipt size={20} className="text-primary" /> Billed Items
                        </h2>
                        {formData.sourceType === "DIRECT" && (
                            <button 
                                onClick={handleAddItem}
                                className="flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-sm hover:bg-primary/15 transition-colors cursor-pointer"
                            >
                                <Plus size={16} /> Add Product
                            </button>
                        )}
                    </div>

                    <div className="p-4 sm:p-6 overflow-x-auto">
                        <div className="min-w-[800px]">
                            <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className={formData.sourceType !== "DIRECT" ? "col-span-3" : "col-span-4"}>Product</div>
                                <div className="col-span-2">Unit</div>
                                {formData.sourceType !== "DIRECT" && <div className="col-span-1 text-center">Available</div>}
                                <div className="col-span-2">Bill Qty</div>
                                <div className="col-span-2">Rate</div>
                                <div className="col-span-1 text-right">Total</div>
                                <div className="col-span-1 text-center">Act</div>
                            </div>

                            <div className="space-y-3">
                                {formData.items.map((item: any) => (
                                    <div key={item.id} className="grid grid-cols-12 gap-4 items-center bg-muted/25 p-3 rounded-xl border border-border/70 transition-all hover:border-primary/30 hover:bg-primary/[0.03]">
                                        <div className={formData.sourceType !== "DIRECT" ? "col-span-3" : "col-span-4"}>
                                            {formData.sourceType === "PRODUCTION" || item.productionAccrualId ? (
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">
                                                            Accrual #{item.accrualNo || 'DEMAND'}
                                                        </span>
                                                    </div>
                                                    <Combobox
                                                        options={products.map(p => ({ value: p.id, label: `${p.name} (${p.code})${p.hsCode ? ` [HS: ${p.hsCode}]` : ''}` }))}
                                                        value={item.productId}
                                                        onChange={(val) => updateItem(item.id, 'productId', val)}
                                                        placeholder="Select product..."
                                                        searchPlaceholder="Search by name, code, or HS code..."
                                                        className="w-full text-xs font-semibold"
                                                    />
                                                    {item.notes && (
                                                        <div className="text-[10px] text-amber-600 dark:text-amber-400 font-mono truncate px-1" title={item.notes}>
                                                            {item.notes}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : formData.sourceType !== "DIRECT" ? (
                                                <div className="px-2 font-semibold text-foreground">
                                                    {item.productName}
                                                </div>
                                            ) : (
                                                <Combobox
                                                    options={products.map(p => ({ value: p.id, label: `${p.name} (${p.code})${p.hsCode ? ` [HS: ${p.hsCode}]` : ''}` }))}
                                                    value={item.productId}
                                                    onChange={(val) => updateItem(item.id, 'productId', val)}
                                                    placeholder="Select product..."
                                                    searchPlaceholder="Search by name, code, or HS code..."
                                                    className="w-full"
                                                />
                                            )}
                                        </div>
                                        <div className="col-span-2">
                                            <Combobox
                                                options={units.map(u => ({ value: u.id, label: u.name }))}
                                                value={item.unitId || ''}
                                                onChange={(val) => updateItem(item.id, 'unitId', val)}
                                                placeholder="Select Unit..."
                                                searchPlaceholder="Search units..."
                                                className="w-full"
                                            />
                                        </div>
                                        {formData.sourceType !== "DIRECT" && (
                                            <div className="col-span-1 text-center text-sm">
                                                <span className="font-bold font-mono tabular-nums text-muted-foreground">{item.qtyAvailable}</span>
                                            </div>
                                        )}

                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                value={item.qty || ''}
                                                onChange={e => updateItem(item.id, 'qty', parseFloat(e.target.value))}
                                                placeholder="0"
                                                min="0"
                                                max={(formData.sourceType !== "DIRECT" && formData.sourceType !== "PRODUCTION") ? item.qtyAvailable : undefined}
                                                className="w-full p-2.5 rounded-xl bg-background border border-primary/30 text-primary outline-none focus:ring-2 focus:ring-primary/25 font-bold font-mono tabular-nums text-sm text-right"
                                            />
                                            {item.productionAccrualId && item.qty > item.qtyAvailable && (
                                                <div className="text-[10px] font-bold text-status-posted text-right mt-0.5">
                                                    +{(item.qty - item.qtyAvailable).toFixed(2)} to Stock
                                                </div>
                                            )}
                                        </div>
                                        
                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                value={item.rate || ''}
                                                onChange={e => updateItem(item.id, 'rate', parseFloat(e.target.value))}
                                                placeholder="0.00"
                                                min="0"
                                                className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-mono tabular-nums text-right"
                                            />
                                        </div>

                                        <div className="col-span-1 flex items-center justify-end px-2">
                                            <span className="font-bold font-mono tabular-nums text-foreground truncate">
                                                {item.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>

                                        <div className="col-span-1 flex justify-center">
                                            <button 
                                                type="button"
                                                onClick={() => handleRemoveItem(item.id)}
                                                className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                                title="Remove item"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                {formData.items.length === 0 && (
                                    <div className="text-center p-12 border-2 border-dashed border-border rounded-2xl text-muted-foreground font-semibold">
                                        No items. Please select a source or add items.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Taxes & Charges Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-visible mt-6">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20 rounded-t-2xl">
                        <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                            <Receipt size={20} className="text-primary" /> Taxes & Charges
                        </h2>
                        <button 
                            onClick={handleAddTax}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-sm hover:bg-primary/15 transition-colors cursor-pointer"
                        >
                            <Plus size={16} /> Add Tax
                        </button>
                    </div>

                    <div className="p-4 sm:p-6 overflow-x-auto">
                        <div className="min-w-[700px]">
                            <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className="col-span-3">Tax Type</div>
                                <div className="col-span-3">Calculate On</div>
                                <div className="col-span-2 text-right">Base Amount</div>
                                <div className="col-span-1 text-right">Rate %</div>
                                <div className="col-span-2 text-right">Tax Amount</div>
                                <div className="col-span-1 text-center">Act</div>
                            </div>

                            <div className="space-y-3">
                                {(formData.taxes || []).map((tax: any, index: number) => {
                                    const computed = calculateSummary().calculatedTaxes[index];
                                    return (
                                        <div key={tax.id} className="grid grid-cols-12 gap-4 items-center bg-muted/25 p-3 rounded-xl border border-border/70 transition-all hover:border-primary/30">
                                            <div className="col-span-3">
                                                <Combobox
                                                    options={[
                                                        ...taxCodes.map(t => ({ value: t.id, label: t.name })),
                                                        { value: 'MANUAL', label: 'Manual Tax' }
                                                    ]}
                                                    value={tax.taxCodeId || ''}
                                                    onChange={(val) => updateTax(tax.id, 'taxCodeId', val)}
                                                    placeholder="Select Tax..."
                                                    searchPlaceholder="Search taxes..."
                                                    className="w-full"
                                                />
                                            </div>
                                            <div className="col-span-3">
                                                <Combobox
                                                    options={[
                                                        { value: 'NET_TOTAL', label: 'Net Total (Subtotal - Discount)' },
                                                        { value: 'PREVIOUS_TOTAL', label: 'Previous Row Total (Cascading)' }
                                                    ]}
                                                    value={tax.calculation}
                                                    onChange={(val) => updateTax(tax.id, 'calculation', val)}
                                                    placeholder="Calculate On..."
                                                    searchPlaceholder="Search options..."
                                                    className="w-full"
                                                />
                                            </div>
                                            <div className="col-span-2 text-right font-mono tabular-nums font-medium text-muted-foreground">
                                                {computed?.baseAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </div>
                                            <div className="col-span-1">
                                                <input
                                                    type="number"
                                                    value={tax.rate || ''}
                                                    onChange={e => updateTax(tax.id, 'rate', parseFloat(e.target.value))}
                                                    placeholder="0"
                                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-mono tabular-nums text-right"
                                                />
                                            </div>
                                            <div className="col-span-2 text-right font-bold font-mono tabular-nums text-foreground">
                                                {computed?.taxAmount?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </div>
                                            <div className="col-span-1 flex justify-center">
                                                <button 
                                                    onClick={() => handleRemoveTax(tax.id)}
                                                    className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                                {(formData.taxes || []).length === 0 && (
                                    <div className="text-center p-6 border-2 border-dashed border-border rounded-2xl text-muted-foreground font-semibold text-sm">
                                        No taxes added. Click &quot;Add Tax&quot; to apply document-level taxes.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Discount Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm p-5 sm:p-6 mb-8 mt-6">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                                Invoice Discount
                            </h2>
                            <p className="text-xs text-muted-foreground">Apply a document-level discount to this invoice.</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input 
                                type="checkbox" 
                                className="sr-only peer" 
                                checked={formData.hasDiscount}
                                onChange={e => setFormData({...formData, hasDiscount: e.target.checked})}
                            />
                            <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-card after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                    </div>

                    {formData.hasDiscount && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 animate-in fade-in slide-in-from-top-2">
                            <div className="space-y-2">
                                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Discount Amount</label>
                                <input
                                    type="number"
                                    value={formData.discountAmount || ''}
                                    onChange={e => setFormData({ ...formData, discountAmount: parseFloat(e.target.value) })}
                                    placeholder="0.00"
                                    min="0"
                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 font-bold font-mono tabular-nums"
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Sticky Footer */}
            <div className="fixed bottom-0 left-0 lg:left-64 right-0 p-4 z-40 bg-card/95 backdrop-blur-xl border-t border-border shadow-lg">
                <div className="max-w-[1600px] mx-auto px-2 sm:px-4 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-6 md:gap-8 overflow-x-auto pb-2 md:pb-0">
                        <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Subtotal</span>
                            <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">
                                {currency.symbol} {calculateSummary().subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                        </div>
                        
                        <div className="w-px h-8 bg-border hidden md:block"></div>
                        
                        <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Tax Amount</span>
                            <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-foreground">
                                + {currency.symbol} {calculateSummary().taxTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </span>
                        </div>

                        {formData.hasDiscount && (
                            <>
                                <div className="w-px h-8 bg-border hidden md:block"></div>
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Discount</span>
                                    <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-destructive">
                                        - {currency.symbol} {calculateSummary().discount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </span>
                                </div>
                            </>
                        )}

                        <div className="w-px h-8 bg-border hidden md:block"></div>

                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 hidden md:flex items-center justify-center text-primary">
                                <Calculator size={22} />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-primary uppercase tracking-wider">Grand Total</p>
                                <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-foreground tracking-tight leading-none mt-0.5">
                                    {currency.symbol} {calculateSummary().grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex gap-3 w-full md:w-auto">
                        <button 
                            onClick={() => router.back()}
                            className="flex-1 md:flex-none px-6 py-3 rounded-xl font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleSubmit}
                            disabled={isSubmitting || formData.items.length === 0}
                            className={cn(
                                "flex-1 md:flex-none px-7 py-3 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-primary/90 shadow-sm transition-all text-sm flex items-center justify-center gap-2 cursor-pointer",
                                (isSubmitting || formData.items.length === 0) && "opacity-70 cursor-not-allowed"
                            )}
                        >
                            <Save size={18} />
                            {isSubmitting ? 'Saving...' : 'Create Bill'}
                        </button>
                    </div>
                </div>
            </div>


            {/* Bulk FIFO Settle & Multi-Accrual Allocation Modal */}
            {isBulkAccrualModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-1 sm:p-2">
                    <div className="w-full max-w-[99vw] 2xl:max-w-[1850px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden h-[96vh] max-h-[96vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-black">
                                    <Zap size={24} className="fill-current" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                                        Bulk FIFO Accrual Settlement & Multi-Allocation
                                    </h3>
                                    <p className="text-xs sm:text-sm text-slate-400">
                                        Enter total vendor bill quantity to auto-distribute across oldest batches (FIFO), or selectively tick batches to clear.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsBulkAccrualModalOpen(false)}
                                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        {/* Main Navigation Tabs: Pending vs Settled History */}
                        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-6 gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setBulkModalTab("PENDING")}
                                className={cn(
                                    "px-5 py-3 font-black text-xs uppercase tracking-wider rounded-t-2xl transition-all flex items-center gap-2 border-t border-x cursor-pointer",
                                    bulkModalTab === "PENDING"
                                        ? "bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-400 border-slate-200 dark:border-slate-700 shadow-sm"
                                        : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                )}
                            >
                                <Zap size={16} />
                                <span>Pending Accruals (Demands to Settle)</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 font-mono">
                                    {sources.length}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setBulkModalTab("SETTLED_HISTORY");
                                    fetchSettledHistory();
                                }}
                                className={cn(
                                    "px-5 py-3 font-black text-xs uppercase tracking-wider rounded-t-2xl transition-all flex items-center gap-2 border-t border-x cursor-pointer",
                                    bulkModalTab === "SETTLED_HISTORY"
                                        ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 border-slate-200 dark:border-slate-700 shadow-sm"
                                        : "border-transparent text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                                )}
                            >
                                <History size={16} />
                                <span>Settled Accruals History (CRUD: View / Edit / Revert)</span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 font-mono">
                                    {settledHistory.length}
                                </span>
                            </button>
                        </div>

                        {bulkModalTab === "PENDING" ? (
                            <>
                        {/* Top FIFO Auto-Allocation Control Bar */}
                        <div className="p-5 bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-slate-100 dark:from-amber-950/20 dark:via-indigo-950/20 dark:to-slate-800/40 border-b border-slate-200 dark:border-slate-800 space-y-4">
                            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                                {/* Stage Filter Pills */}
                                <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setBulkModalStage("ALL")}
                                        className={cn("px-3 py-1.5 rounded-lg transition-all", bulkModalStage === "ALL" ? "bg-amber-600 text-white shadow font-black" : "text-slate-500 hover:text-slate-900 dark:hover:text-white")}
                                    >
                                        All Stages
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBulkModalStage("RAW")}
                                        className={cn("px-3 py-1.5 rounded-lg transition-all", bulkModalStage === "RAW" ? "bg-emerald-600 text-white shadow font-black" : "text-slate-500 hover:text-slate-900 dark:hover:text-white")}
                                    >
                                        🧶 Raw Yarn
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBulkModalStage("GREY")}
                                        className={cn("px-3 py-1.5 rounded-lg transition-all", bulkModalStage === "GREY" ? "bg-blue-600 text-white shadow font-black" : "text-slate-500 hover:text-slate-900 dark:hover:text-white")}
                                    >
                                        🧵 Weaving/Knit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBulkModalStage("FINISH")}
                                        className={cn("px-3 py-1.5 rounded-lg transition-all", bulkModalStage === "FINISH" ? "bg-indigo-600 text-white shadow font-black" : "text-slate-500 hover:text-slate-900 dark:hover:text-white")}
                                    >
                                        🎨 Dyeing/Print
                                    </button>
                                </div>

                                {/* Search & HS Code Filter */}
                                <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
                                    <div className="w-72 sm:w-80">
                                        <Combobox
                                            options={bulkHsCodeOptions}
                                            value={bulkModalHsCode}
                                            onChange={(val) => setBulkModalHsCode(val || "ALL")}
                                            placeholder="Filter by HS Code..."
                                            searchPlaceholder="Search Target or Item HS Code..."
                                            className="w-full text-xs font-bold"
                                        />
                                    </div>
                                    <div className="relative flex-1 min-w-[220px] max-w-md">
                                        <Search size={16} className="absolute left-3.5 top-3 text-slate-400 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={bulkModalSearch}
                                            onChange={(e) => setBulkModalSearch(e.target.value)}
                                            placeholder="Filter by product, target, HS code, supplier..."
                                            className="w-full pl-9 pr-9 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold outline-none focus:ring-2 focus:ring-amber-500"
                                        />
                                        {bulkModalSearch && (
                                            <button
                                                type="button"
                                                onClick={() => setBulkModalSearch("")}
                                                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                                title="Clear search"
                                            >
                                                <X size={15} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Auto-Distribute FIFO Calculator Bar */}
                            <div className="flex flex-wrap items-center gap-3 bg-white/80 dark:bg-slate-900/80 p-3 rounded-2xl border border-amber-500/30 shadow-sm">
                                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                    <Sparkles size={16} />
                                    <span>FIFO Auto-Distribute:</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-bold text-slate-500">Bill Qty:</label>
                                    <input
                                        type="number"
                                        value={bulkTotalQty}
                                        onChange={(e) => setBulkTotalQty(e.target.value)}
                                        placeholder="e.g. 50000"
                                        className="w-32 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                    />
                                </div>
                                <div className="flex items-center gap-2">
                                    <label className="text-xs font-bold text-slate-500">Invoice Rate (Optional):</label>
                                    <input
                                        type="number"
                                        value={bulkOverrideRate}
                                        onChange={(e) => setBulkOverrideRate(e.target.value)}
                                        placeholder="Rate override..."
                                        className="w-36 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleAutoAllocateFIFO}
                                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-black text-xs shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition-all"
                                >
                                    <Zap size={14} className="fill-current" />
                                    <span>Auto-Allocate FIFO</span>
                                </button>
                                <span className="text-xs text-slate-400 italic hidden xl:inline">
                                    (Oldest production batches will be fulfilled first until bill quantity is exhausted)
                                </span>
                            </div>
                        </div>

                        {/* Batches Table with Checkboxes */}
                        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
                            {/* Search Results Totals + Selected Totals + Bulk Select / Unselect Bar */}
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 text-sm">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <span className="font-bold text-slate-500 dark:text-slate-400">
                                        Filter: <strong className="text-slate-900 dark:text-white font-mono">{filteredBulkTotals.count}</strong> of {sources.length}
                                    </span>
                                    <span className="text-slate-300 dark:text-slate-700">|</span>
                                    <span className="font-bold text-slate-500 dark:text-slate-400">
                                        Filter Pending Qty:{" "}
                                        <strong className="text-amber-600 dark:text-amber-400 font-mono">
                                            {filteredBulkTotals.totalPendingQty.toLocaleString(undefined, { maximumFractionDigits: 2 })} {bulkFilteredUom}
                                        </strong>
                                    </span>
                                    <span className="text-slate-300 dark:text-slate-700">|</span>
                                    <span className="font-bold text-slate-500 dark:text-slate-400">
                                        Filter Value:{" "}
                                        <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
                                            Rs. {filteredBulkTotals.totalPendingAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </strong>
                                    </span>
                                    <span className="text-slate-300 dark:text-slate-700">|</span>
                                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                        Selected: <strong className="font-mono">{filteredBulkTotals.selectedInFiltered}</strong> ({filteredBulkTotals.totalAllocatedQty.toLocaleString(undefined, { maximumFractionDigits: 2 })} {bulkSelectedUom} • Rs. {filteredBulkTotals.totalLineAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                                    </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setBulkShowSelectedOnly(prev => !prev)}
                                        className={cn(
                                            "px-3 py-1 rounded-lg font-bold border transition-all",
                                            bulkShowSelectedOnly
                                                ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                                                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400"
                                        )}
                                    >
                                        Selected Only ({Object.values(bulkAllocations).filter(v => v.selected).length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const next = { ...bulkAllocations };
                                            filteredBulkSources.forEach(s => {
                                                const cur = next[s.id];
                                                next[s.id] = {
                                                    selected: true,
                                                    allocatedQty: cur?.allocatedQty > 0 ? cur.allocatedQty : s.remainingQty,
                                                    rate: cur?.rate ?? s.rate
                                                };
                                            });
                                            setBulkAllocations(next);
                                        }}
                                        className="px-3 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 font-bold hover:bg-indigo-600 hover:text-white transition-all"
                                    >
                                        Select All Filtered ({filteredBulkTotals.count})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const next = { ...bulkAllocations };
                                            filteredBulkSources.forEach(s => {
                                                const cur = next[s.id];
                                                next[s.id] = {
                                                    selected: false,
                                                    allocatedQty: cur?.allocatedQty ?? s.remainingQty,
                                                    rate: cur?.rate ?? s.rate
                                                };
                                            });
                                            setBulkAllocations(next);
                                        }}
                                        className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                                    >
                                        Unselect Filtered
                                    </button>
                                    {(Object.values(bulkAllocations).some(v => v.selected) || bulkModalHsCode !== "ALL" || bulkModalSearch || bulkShowSelectedOnly) && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const noneSelected: any = {};
                                                sources.forEach(s => {
                                                    noneSelected[s.id] = { selected: false, allocatedQty: s.remainingQty, rate: s.rate };
                                                });
                                                setBulkAllocations(noneSelected);
                                                setBulkModalHsCode("ALL");
                                                setBulkModalSearch("");
                                                setBulkShowSelectedOnly(false);
                                            }}
                                            className="px-2.5 py-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 font-bold transition-all"
                                        >
                                            Reset / Clear All
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-100 dark:bg-slate-800/80 uppercase tracking-wider text-xs font-black text-slate-600 dark:text-slate-300">
                                        <tr>
                                            <th className="p-3 text-center w-12">
                                                <input
                                                    type="checkbox"
                                                    checked={filteredBulkTotals.allFilteredSelected}
                                                    onChange={(e) => {
                                                        const checked = e.target.checked;
                                                        const next = { ...bulkAllocations };
                                                        filteredBulkSources.forEach(s => {
                                                            const cur = next[s.id];
                                                            next[s.id] = {
                                                                selected: checked,
                                                                allocatedQty: cur?.allocatedQty > 0 ? cur.allocatedQty : s.remainingQty,
                                                                rate: cur?.rate ?? s.rate
                                                            };
                                                        });
                                                        setBulkAllocations(next);
                                                    }}
                                                    title={filteredBulkTotals.allFilteredSelected ? "Unselect all filtered" : "Select all filtered"}
                                                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                                                />
                                            </th>
                                            <th className="p-3">Accrual #</th>
                                            <th className="p-3">Prod Date</th>
                                            <th className="p-3">Stage</th>
                                            <th className="p-3">Product / Service</th>
                                            <th className="p-3">Supplier</th>
                                            <th className="p-3 text-right">Pending Qty</th>
                                            <th className="p-3 text-right">Allocated Qty</th>
                                            <th className="p-3 text-right">Bill Rate</th>
                                            <th className="p-3 text-right">Line Total</th>
                                            <th className="p-3 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {filteredBulkSources.map((source) => {
                                                const alloc = bulkAllocations[source.id] || { selected: false, allocatedQty: source.remainingQty, rate: source.rate };
                                                const isSelected = alloc.selected;
                                                const allocatedQty = alloc.allocatedQty || 0;
                                                const lineRate = alloc.rate || 0;
                                                const lineTotal = allocatedQty * lineRate;
                                                const isFull = allocatedQty >= source.remainingQty;
                                                const isPartial = allocatedQty > 0 && allocatedQty < source.remainingQty;

                                                let stageBadge = "🎨 FINISH";
                                                let badgeClass = "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300";
                                                if (source.stage === "RAW" || source.serviceType === "RAW_YARN") {
                                                    stageBadge = "🧶 RAW YARN";
                                                    badgeClass = "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300";
                                                } else if (source.stage === "GREY" || source.serviceType === "WEAVING" || source.serviceType === "KNITTING") {
                                                    stageBadge = `🧵 ${source.serviceType || 'WEAVING'}`;
                                                    badgeClass = "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300";
                                                }

                                                return (
                                                    <tr 
                                                        key={source.id}
                                                        className={cn(
                                                            "transition-colors",
                                                            isSelected ? "bg-amber-50/50 dark:bg-amber-950/20" : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                                                        )}
                                                    >
                                                        {/* Checkbox */}
                                                        <td className="p-3 text-center">
                                                            <input
                                                                type="checkbox"
                                                                checked={isSelected}
                                                                onChange={(e) => {
                                                                    setBulkAllocations({
                                                                        ...bulkAllocations,
                                                                        [source.id]: {
                                                                            ...alloc,
                                                                            selected: e.target.checked,
                                                                            allocatedQty: alloc.allocatedQty || source.remainingQty
                                                                        }
                                                                    });
                                                                }}
                                                                className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                                                            />
                                                        </td>
                                                        {/* Accrual # */}
                                                        <td className="p-3 font-mono font-black text-sm text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                                            {source.accrualNo}
                                                        </td>
                                                        {/* Production Date */}
                                                        <td className="p-3 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                                            {source.date ? new Date(source.date).toLocaleDateString('en-GB') : '-'}
                                                        </td>
                                                        {/* Stage */}
                                                        <td className="p-3">
                                                            <span className={cn("px-2 py-0.5 rounded-md text-[10px] font-black uppercase", badgeClass)}>
                                                                {stageBadge}
                                                            </span>
                                                        </td>
                                                        {/* Product, Target Batch & HS Code */}
                                                        <td className="p-3 min-w-[240px]">
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                <span className="font-bold text-slate-900 dark:text-white">
                                                                    {source.productName}
                                                                </span>
                                                                {source.isUnspecifiedLot && (
                                                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-300/60 dark:border-amber-500/40">
                                                                        Lot Unassigned
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-xs text-slate-400 font-mono mt-1">
                                                                {source.productCode || '-'} {source.hsCode ? `• HS: ${source.hsCode}` : ''}
                                                            </div>
                                                            {(source.outputProductName || source.batchNo) && (
                                                                <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80">
                                                                        <span className="opacity-70 font-normal">🎯 Target:</span>
                                                                        <strong>{source.outputProductName || 'Batch'}</strong>
                                                                        {source.outputProductHsCode && (
                                                                            <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 text-[11px] font-mono">
                                                                                HS: {source.outputProductHsCode}
                                                                            </span>
                                                                        )}
                                                                        {source.outputQuantity ? (
                                                                            <span className="text-indigo-600 dark:text-indigo-400 font-mono">
                                                                                ({Number(source.outputQuantity).toLocaleString()} {source.outputUnit || 'Units'})
                                                                            </span>
                                                                        ) : null}
                                                                    </span>
                                                                    {source.batchNo && (
                                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                                                            {source.batchNo}
                                                                        </span>
                                                                    )}
                                                                    {source.warehouseName && (
                                                                        <span className="text-[10px] text-slate-400 font-medium">
                                                                            📍 {source.warehouseName}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </td>
                                                        {/* Supplier */}
                                                        <td className="p-3 text-slate-600 dark:text-slate-300 font-medium">
                                                            <div>{source.supplierName || 'Unassigned'}</div>
                                                            {source.billRef && (
                                                                <div className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                                                    <span>Bill Ref: {source.billRef}</span>
                                                                    {source.billDate && <span>({source.billDate})</span>}
                                                                </div>
                                                            )}
                                                        </td>
                                                        {/* Available Pending */}
                                                        <td className="p-3 text-right font-black text-slate-900 dark:text-white">
                                                            {Number(source.remainingQty).toLocaleString()} <span className="text-xs font-normal text-slate-400">{source.unitCode}</span>
                                                        </td>
                                                        {/* Editable Allocated Qty */}
                                                        <td className="p-3 text-right">
                                                            <input
                                                                type="number"
                                                                disabled={!isSelected}
                                                                value={alloc.allocatedQty}
                                                                onChange={(e) => {
                                                                    const val = parseFloat(e.target.value) || 0;
                                                                    setBulkAllocations({
                                                                        ...bulkAllocations,
                                                                        [source.id]: {
                                                                            ...alloc,
                                                                            allocatedQty: Math.min(val, source.remainingQty)
                                                                        }
                                                                    });
                                                                }}
                                                                className={cn(
                                                                    "w-28 px-2 py-1 rounded-lg border text-right font-bold text-xs sm:text-sm outline-none focus:ring-2 focus:ring-amber-500",
                                                                    isSelected 
                                                                        ? "bg-white dark:bg-slate-900 border-amber-500 text-amber-600 dark:text-amber-400 font-black" 
                                                                        : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400"
                                                                )}
                                                            />
                                                        </td>
                                                        {/* Editable Rate */}
                                                        <td className="p-3 text-right">
                                                            <input
                                                                type="number"
                                                                disabled={!isSelected}
                                                                value={alloc.rate}
                                                                onChange={(e) => {
                                                                    const val = parseFloat(e.target.value) || 0;
                                                                    setBulkAllocations({
                                                                        ...bulkAllocations,
                                                                        [source.id]: {
                                                                            ...alloc,
                                                                            rate: val
                                                                        }
                                                                    });
                                                                }}
                                                                className={cn(
                                                                    "w-24 px-2 py-1 rounded-lg border text-right font-medium text-xs sm:text-sm outline-none focus:ring-2 focus:ring-amber-500",
                                                                    isSelected 
                                                                        ? "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white" 
                                                                        : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400"
                                                                )}
                                                            />
                                                        </td>
                                                        {/* Line Total */}
                                                        <td className="p-3 text-right font-black text-slate-900 dark:text-white">
                                                            Rs. {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                        </td>
                                                        {/* Allocation Status */}
                                                        <td className="p-3 text-center">
                                                            {!isSelected ? (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-400 dark:bg-slate-800">
                                                                    UNSELECTED
                                                                </span>
                                                            ) : isFull ? (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                                                                    100% FULL
                                                                </span>
                                                            ) : isPartial ? (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                                                    PARTIAL
                                                                </span>
                                                            ) : null}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                    </tbody>
                                    {filteredBulkTotals.count > 0 && (
                                        <tfoot className="bg-slate-100/90 dark:bg-slate-800/80 border-t-2 border-slate-200 dark:border-slate-700 font-black text-xs text-slate-800 dark:text-slate-100">
                                            <tr>
                                                <td colSpan={6} className="p-3 uppercase tracking-wider">
                                                    Search Results Total ({filteredBulkTotals.count} Accrual{filteredBulkTotals.count === 1 ? "" : "s"} • {filteredBulkTotals.selectedInFiltered} Selected)
                                                </td>
                                                <td className="p-3 text-right font-mono text-slate-900 dark:text-white whitespace-nowrap">
                                                    {filteredBulkTotals.totalPendingQty.toLocaleString(undefined, { maximumFractionDigits: 2 })} {bulkFilteredUom}
                                                </td>
                                                <td className="p-3 text-right font-mono text-amber-600 dark:text-amber-400 whitespace-nowrap">
                                                    {filteredBulkTotals.totalAllocatedQty.toLocaleString(undefined, { maximumFractionDigits: 2 })} {bulkFilteredUom}
                                                </td>
                                                <td className="p-3 text-right text-slate-400 font-medium">—</td>
                                                <td className="p-3 text-right font-mono text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                                    Rs. {filteredBulkTotals.totalLineAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </td>
                                                <td className="p-3 text-center text-[10px] text-slate-400 font-bold">
                                                    Est: Rs. {filteredBulkTotals.totalPendingAmount.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                                </td>
                                            </tr>
                                        </tfoot>
                                    )}
                                </table>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="p-4 sm:p-6 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-4 text-xs sm:text-sm">
                                <div>
                                    <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Selected Batches</span>
                                    <p className="font-black text-slate-900 dark:text-white text-base">
                                        {Object.values(bulkAllocations).filter(v => v.selected && v.allocatedQty > 0).length} Batch(es)
                                    </p>
                                </div>
                                <div className="w-px h-8 bg-slate-300 dark:bg-slate-700"></div>
                                <div>
                                    <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Total Allocated Qty</span>
                                    <p className="font-black text-amber-600 dark:text-amber-400 text-base">
                                        {Object.values(bulkAllocations)
                                            .filter(v => v.selected)
                                            .reduce((sum, v) => sum + (Number(v.allocatedQty) || 0), 0)
                                            .toLocaleString()} {bulkSelectedUom}
                                    </p>
                                </div>
                                <div className="w-px h-8 bg-slate-300 dark:bg-slate-700"></div>
                                <div>
                                    <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Total Bill Amount</span>
                                    <p className="font-black text-emerald-600 dark:text-emerald-400 text-base">
                                        Rs. {Object.values(bulkAllocations)
                                            .filter(v => v.selected)
                                            .reduce((sum, v) => sum + ((Number(v.allocatedQty) || 0) * (Number(v.rate) || 0)), 0)
                                            .toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsBulkAccrualModalOpen(false)}
                                    className="px-5 py-3 rounded-2xl font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-xs uppercase tracking-wider"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const selectedEntries = Object.entries(bulkAllocations).filter(([_, alloc]) => alloc.selected && alloc.allocatedQty > 0);
                                        if (selectedEntries.length === 0) {
                                            showNotification('error', 'Please tick at least one accrual batch to settle from stock.');
                                            return;
                                        }
                                        const defaultWhId = stockSettleWarehouseId || (warehouses.length > 0 ? warehouses[0].id : "");
                                        if (!stockSettleWarehouseId && defaultWhId) {
                                            setStockSettleWarehouseId(defaultWhId);
                                        }

                                        const asks = selectedEntries.map(([accrualId, alloc]) => {
                                            const s = sources.find(src => src.id === accrualId);
                                            return {
                                                accrualId: s?.id || accrualId,
                                                accrualNo: s?.accrualNo || '',
                                                stage: s?.stage || 'RAW',
                                                serviceType: s?.serviceType || 'RAW_YARN',
                                                productName: s?.productName || 'Raw Material',
                                                productCode: s?.productCode || '',
                                                hsCode: s?.hsCode || '',
                                                outputProductName: s?.outputProductName || '',
                                                outputQuantity: s?.outputQuantity || null,
                                                outputUnit: s?.outputUnit || 'Units',
                                                batchNo: s?.batchNo || '',
                                                warehouseName: s?.warehouseName || '',
                                                isUnspecifiedLot: s?.isUnspecifiedLot || false,
                                                requiredQty: Number(alloc.allocatedQty || s?.remainingQty || 0),
                                                rate: Number(s?.rate || alloc.rate || 0),
                                                unitCode: s?.unitCode || 'KG'
                                            };
                                        });

                                        setStockSettleAsks(asks);
                                        setLotTableSearch("");
                                        setLotTableFilter("ALL");
                                        setStockLotAllocations({});
                                        setStockLotExtraSplits({});
                                        fetchAvailableLots();
                                        setIsStockSettleModalOpen(true);
                                    }}
                                    className="px-6 py-3 rounded-2xl font-black text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-xl shadow-emerald-600/20 transition-all text-xs uppercase tracking-wider flex items-center gap-2"
                                >
                                    <Package size={16} />
                                    <span>Settle Selected from Stock</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleApplyBulkAccruals}
                                    className="px-6 py-3 rounded-2xl font-black text-white bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 shadow-xl shadow-amber-500/20 transition-all text-xs uppercase tracking-wider flex items-center gap-2"
                                >
                                    <CheckCircle2 size={16} />
                                    <span>Apply Selected Accruals to Bill</span>
                                </button>
                            </div>
                        </div>
                    </>
                ) : (
                    /* SETTLED ACCRUALS HISTORY (CRUD: View / Edit / Revert) */
                    <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Filter Bar */}
                        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                                <History size={16} />
                                <span>Settled Accruals & Stock Clearing Records</span>
                            </div>
                            <div className="text-xs text-slate-500 font-medium">
                                Total Settled Batches: <strong className="text-slate-900 dark:text-white font-mono">{settledHistory.length}</strong>
                            </div>
                        </div>

                        {/* Settled Table */}
                        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2">
                            {settledHistory.length === 0 ? (
                                <div className="text-center py-20 text-slate-400 space-y-2">
                                    <History size={36} className="mx-auto text-slate-300 dark:text-slate-600 animate-pulse" />
                                    <p className="font-bold text-sm">No settled accruals recorded yet.</p>
                                    <p className="text-xs">Once you settle accruals against stock or bills, they will appear here with full View, Edit, and Revert controls.</p>
                                </div>
                            ) : (
                                <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                                    <table className="w-full text-left text-xs sm:text-sm">
                                        <thead className="bg-slate-100 dark:bg-slate-800/80 uppercase tracking-wider text-[11px] font-black text-slate-600 dark:text-slate-300">
                                            <tr>
                                                <th className="p-3">Accrual #</th>
                                                <th className="p-3">Settlement Date</th>
                                                <th className="p-3 text-center">Settlement Mode</th>
                                                <th className="p-3">Product / Material</th>
                                                <th className="p-3">Warehouse / Lot Ref</th>
                                                <th className="p-3 text-right">Settled Qty</th>
                                                <th className="p-3 text-right">Cost Rate</th>
                                                <th className="p-3 text-right">Total Amount</th>
                                                <th className="p-3 text-center">GL Voucher</th>
                                                <th className="p-3 text-center">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {settledHistory.map((s) => (
                                                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                                    <td className="p-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                                                        {s.accrualNo}
                                                    </td>
                                                    <td className="p-3 text-slate-600 dark:text-slate-300 font-mono text-xs">
                                                        {s.settlementDate || "-"}
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        {s.settlementType === 'STOCK' ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                                                                <Package size={11} /> Stock Out
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                                                                <Receipt size={11} /> Invoice
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="p-3">
                                                        <div className="font-bold text-slate-900 dark:text-white">{s.productName}</div>
                                                        <div className="text-[11px] text-slate-400 font-mono">{s.productCode}</div>
                                                    </td>
                                                    <td className="p-3 text-xs text-slate-600 dark:text-slate-300">
                                                        <div>{s.warehouseName}</div>
                                                        {s.lotNo && s.lotNo !== '-' && (
                                                            <div className="text-[11px] text-slate-400 font-mono">Lot: {s.lotNo}</div>
                                                        )}
                                                    </td>
                                                    <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                                                        {Number(s.qty).toLocaleString()} KG
                                                    </td>
                                                    <td className="p-3 text-right font-mono text-slate-600 dark:text-slate-300">
                                                        Rs. {Number(s.rate).toFixed(2)}
                                                    </td>
                                                    <td className="p-3 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">
                                                        Rs. {Number(s.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        {s.journalEntry ? (
                                                            <span className="font-mono text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800">
                                                                {s.journalEntry.number}
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-400 text-xs italic">-</span>
                                                        )}
                                                    </td>
                                                    <td className="p-3 text-center">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => setViewingSettlement(s)}
                                                                className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors"
                                                                title="View Details & GL Lines"
                                                            >
                                                                <Eye size={14} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditSettlementModal(s)}
                                                                className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-colors"
                                                                title="Edit Settlement (Qty / Rate / Warehouse)"
                                                            >
                                                                <Edit2 size={14} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={isRevertingSettlement}
                                                                onClick={() => handleRevertSettlement(s)}
                                                                className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800 transition-colors disabled:opacity-50"
                                                                title="Revert / Delete Settlement (Restores stock to warehouse & resets to Pending)"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Settled Tab Footer */}
                        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div className="text-xs text-slate-500 font-bold">
                                Total Value Cleared: <strong className="text-emerald-600 dark:text-emerald-400 font-mono text-sm ml-1">Rs. {settledHistory.reduce((sum, s) => sum + Number(s.amount || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsBulkAccrualModalOpen(false)}
                                className="px-6 py-2.5 rounded-xl font-black text-white bg-slate-800 hover:bg-slate-700 transition-all text-xs uppercase tracking-wider"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                )}
                    </div>
                </div>
            )}

            {/* Unified Settle Accruals Against Physical Warehouse Stock Modal */}
            {isStockSettleModalOpen && (
                <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
                    <div className="w-full max-w-[1650px] w-[98vw] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
                        {/* Modal Header */}
                        <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-black">
                                    <Package size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                                        Settle Accruals Against Physical Warehouse Stock
                                    </h3>
                                    <p className="text-xs sm:text-sm text-slate-400">
                                        Review selected production accrual demands (asks) and tick warehouse stock lots below to fulfill and deduct them.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsStockSettleModalOpen(false)}
                                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1">
                            {/* 1. Global KPI Metrics Bar */}
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/50">
                                <div>
                                    <span className="text-[10px] font-black uppercase text-slate-400">Selected Accruals</span>
                                    <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                                        {stockSettleAsks.length} Batches
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-black uppercase text-slate-400">Total Demanded (Ask)</span>
                                    <p className="text-base font-black text-slate-800 dark:text-slate-200 mt-0.5">
                                        {totalDemandedQty.toLocaleString()} {stockAsksUom}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-black uppercase text-slate-400">Total Stock Allocated</span>
                                    <p className={cn("text-base font-black mt-0.5", isOverallCovered ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500")}>
                                        {totalStockAllocatedQty.toLocaleString()} {stockAsksUom}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-black uppercase text-slate-400">Remaining Shortfall</span>
                                    <p className={cn("text-base font-black mt-0.5", totalShortfall === 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500")}>
                                        {totalShortfall === 0 ? "0.00 (Fully Covered ✓)" : `${totalShortfall.toLocaleString()} ${stockAsksUom}`}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-black uppercase text-slate-400">Total Settlement Value</span>
                                    <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                                        Rs. {totalStockAllocatedValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </p>
                                </div>
                            </div>

                            {/* 2. Top Section: Selected Production Accrual Demands ("Asks") */}
                            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm">
                                <div className="bg-slate-100/90 dark:bg-slate-800/80 px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                                            📋 Step 1: Production Accrual Demands (Asks to Clear)
                                        </span>
                                        <span className="text-xs text-slate-400 font-semibold">
                                            ({stockSettleAsks.length} batches selected)
                                        </span>
                                    </div>
                                    <div className="text-xs font-bold text-slate-500">
                                        Coverage: <span className={cn("font-black", isOverallCovered ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500")}>
                                            {totalDemandedQty > 0 ? Math.min(100, Math.round((totalStockAllocatedQty / totalDemandedQty) * 100)) : 0}% Covered
                                        </span>
                                    </div>
                                </div>

                                <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                                    {stockSettleAsks.map(ask => {
                                        const cov = accrualCoverage[ask.accrualId] || { allocatedQty: 0, deductedSummary: {}, settledValue: 0, lots: [] };
                                        const allocated = cov.allocatedQty;
                                        const isAskCovered = allocated >= ask.requiredQty - 0.001 && ask.requiredQty > 0;
                                        const isPartial = allocated > 0 && allocated < ask.requiredQty - 0.001;
                                        const shortfall = Math.max(0, ask.requiredQty - allocated);
                                        const percent = ask.requiredQty > 0 ? Math.min(100, Math.round((allocated / ask.requiredQty) * 100)) : 0;
                                        const bookedVal = allocated * Number(ask.rate || 0);
                                        const settledVal = Number(cov.settledValue || 0);
                                        const varianceVal = settledVal - bookedVal;
                                        const deductedEntries = Object.entries(cov.deductedSummary || {});

                                        return (
                                            <div key={ask.accrualId} className={cn(
                                                "p-3.5 rounded-xl border transition-all",
                                                isAskCovered 
                                                    ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800" 
                                                    : isPartial
                                                    ? "bg-amber-50/40 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800"
                                                    : "bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/60"
                                            )}>
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-mono font-black text-xs text-indigo-600 dark:text-indigo-400">
                                                            {ask.accrualNo}
                                                        </span>
                                                        <span className={cn(
                                                            "px-1.5 py-0.5 rounded text-[9px] font-black uppercase",
                                                            ask.stage === "RAW" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-blue-100 text-blue-800"
                                                        )}>
                                                            {ask.stage === "RAW" ? "🧶 RAW YARN" : ask.stage}
                                                        </span>
                                                    </div>
                                                    <span className={cn(
                                                        "px-2 py-0.5 rounded text-[10px] font-black uppercase",
                                                        isAskCovered 
                                                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400" 
                                                            : isPartial 
                                                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400" 
                                                            : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                                                    )}>
                                                        {isAskCovered ? "✓ 100% Covered" : isPartial ? `⚠ Short: ${shortfall.toLocaleString()} ${ask.unitCode}` : "0% Covered"}
                                                    </span>
                                                </div>

                                                <div className="mb-2 space-y-1">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                                            {ask.productName}
                                                        </span>
                                                        {ask.isUnspecifiedLot && (
                                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-300/60 dark:border-amber-500/40">
                                                                Lot Unassigned
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 flex-wrap">
                                                        {ask.productCode && <span>{ask.productCode}</span>}
                                                        {ask.hsCode && (
                                                            <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-400/30 font-bold">
                                                                Assigned HS: {ask.hsCode}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {(ask.outputProductName || ask.batchNo) && (
                                                        <div className="text-[10px] font-medium text-indigo-600 dark:text-indigo-400 flex items-center gap-1 flex-wrap">
                                                            <span>🎯 Target: <strong>{ask.outputProductName || 'Batch'}</strong> {ask.outputQuantity ? `(${Number(ask.outputQuantity).toLocaleString()} ${ask.outputUnit || 'Units'})` : ''}</span>
                                                            {ask.batchNo && <span className="font-mono text-slate-500 dark:text-slate-400">• {ask.batchNo}</span>}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Progress Bar */}
                                                <div className="space-y-1">
                                                    <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                                                        <span>Ask: <strong className="text-slate-800 dark:text-slate-200">{Number(ask.requiredQty).toLocaleString()} {ask.unitCode}</strong></span>
                                                        <span>Covered: <strong className={isAskCovered ? "text-emerald-600 dark:text-emerald-400" : "text-slate-800 dark:text-slate-200"}>{allocated.toLocaleString()} {ask.unitCode}</strong></span>
                                                    </div>
                                                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                        <div 
                                                            className={cn("h-full transition-all duration-300", isAskCovered ? "bg-emerald-500" : isPartial ? "bg-amber-500" : "bg-slate-400")}
                                                            style={{ width: `${percent}%` }}
                                                        />
                                                    </div>
                                                    {allocated > 0 && (
                                                        <div className="pt-1.5 mt-1.5 border-t border-slate-200/70 dark:border-slate-700/60 text-[10px] font-mono space-y-0.5">
                                                            <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                                                <span>Stock/Bill Out:</span>
                                                                <strong className="text-indigo-600 dark:text-indigo-400">
                                                                    {deductedEntries.map(([u, q]) => `${Number(q).toLocaleString()} ${u}`).join(' + ')}
                                                                </strong>
                                                            </div>
                                                            <div className="flex justify-between text-slate-500 dark:text-slate-400">
                                                                <span>Actual Value: <strong className="text-emerald-600 dark:text-emerald-400">Rs. {settledVal.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></span>
                                                                {Math.abs(varianceVal) > 1 && (
                                                                    <span className={varianceVal > 0 ? "text-amber-600 dark:text-amber-400 font-bold" : "text-emerald-600 dark:text-emerald-400 font-bold"}>
                                                                        Var: {varianceVal > 0 ? '+' : ''}Rs. {Math.round(varianceVal).toLocaleString()}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Assigned Lots Pill */}
                                                {cov.lots.length > 0 && (
                                                    <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-wrap gap-1">
                                                        {cov.lots.map((lItem: any, idx: number) => (
                                                            <span key={idx} className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                                {lItem.lot.invoiceNo}: <strong>{Number(lItem.qty).toLocaleString(undefined, { maximumFractionDigits: 2 })} {lItem.lotUom || ask.unitCode}</strong>
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* 3. Global Form Settings & Auto Actions */}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Target Warehouse (Stock Deduction) *
                                    </label>
                                    <select
                                        value={stockSettleWarehouseId}
                                        onChange={(e) => setStockSettleWarehouseId(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                    >
                                        <option value="">Choose Warehouse...</option>
                                        {warehouses.map((w: any) => (
                                            <option key={w.id} value={w.id}>{w.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Settlement Date *
                                    </label>
                                    <input
                                        type="date"
                                        value={stockSettleDate}
                                        onChange={(e) => setStockSettleDate(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Settlement Remarks (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={stockSettleRemarks}
                                        onChange={(e) => setStockSettleRemarks(e.target.value)}
                                        placeholder="e.g. Settle against warehouse stock..."
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                    />
                                </div>

                                <div className="flex flex-col justify-end gap-1.5">
                                    {filteredStockLots.some(l => normalizeUom(l.unitName) !== normalizeUom(stockAsksUom)) && (
                                        <div className="flex items-center gap-1">
                                            <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap">{stockAsksUom}</span>
                                            <select
                                                value={globalUomOp}
                                                onChange={(e) => setGlobalUomOp(e.target.value as any)}
                                                className="px-1.5 py-1 rounded-lg border border-indigo-400 bg-white dark:bg-slate-800 text-xs font-black text-indigo-600 dark:text-indigo-300 outline-none cursor-pointer"
                                                title="Select operator: Multiply (×), Divide (÷), Add (+), Subtract (-)"
                                            >
                                                <option value="MUL">×</option>
                                                <option value="DIV">÷</option>
                                                <option value="ADD">+</option>
                                                <option value="SUB">−</option>
                                            </select>
                                            <input
                                                type="number"
                                                step="any"
                                                min={0}
                                                value={globalUomFactor}
                                                onChange={(e) => setGlobalUomFactor(e.target.value)}
                                                placeholder="11"
                                                title="Enter value (e.g. 11 MTR per KG)"
                                                className="w-16 px-2 py-1 rounded-lg border border-indigo-400 bg-white dark:bg-slate-800 text-xs font-mono font-black text-indigo-600 dark:text-indigo-300 text-right outline-none"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => applyGlobalFactorToSelected(parseFloat(globalUomFactor) || 1, globalUomOp)}
                                                className="flex-1 py-1.5 px-2 rounded-lg text-[10px] font-black uppercase bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25 hover:bg-indigo-600 hover:text-white transition-colors cursor-pointer"
                                            >
                                                Apply
                                            </button>
                                        </div>
                                    )}
                                    <button
                                        type="button"
                                        onClick={handleAutoAllocateStockFIFO}
                                        className="w-full py-2 px-3 rounded-xl font-black text-xs uppercase tracking-wider text-white bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 shadow-md shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                                    >
                                        <Zap size={15} className="text-amber-300 fill-amber-300" />
                                        <span>Auto-Allocate FIFO</span>
                                    </button>
                                </div>
                            </div>

                            {/* 4. Bottom Section: Warehouse Physical Stock Lots (Select & Cover Ask) */}
                            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm">
                                {/* Toolbar: Search, Filters, Count */}
                                <div className="bg-slate-100/90 dark:bg-slate-800/80 p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                                            📦 Step 2: Warehouse Physical Stock Lots (Tick to Allocate)
                                        </span>
                                        <span className="text-xs text-slate-400 font-semibold">
                                            {[
                                                isFinishStageActive && "Dyeing / Print / Bleach / Finish",
                                                isWeavingStageActive && "Knit / Weave / Grey",
                                                isYarnStageActive && "Raw Yarn"
                                            ].filter(Boolean).length > 0 && (
                                                `(Strictly ${[
                                                    isFinishStageActive && "Dyeing / Print / Bleach / Finish",
                                                    isWeavingStageActive && "Knit / Weave / Grey",
                                                    isYarnStageActive && "Raw Yarn"
                                                ].filter(Boolean).join(" + ")})`
                                            )}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        {/* Search */}
                                        <div className="relative w-full sm:w-72">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                            <input
                                                type="text"
                                                value={lotTableSearch}
                                                onChange={(e) => setLotTableSearch(e.target.value)}
                                                placeholder="Search yarn, lot, HS, GD #..."
                                                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-emerald-500"
                                            />
                                        </div>

                                        {/* Tabs */}
                                        <div className="flex items-center gap-1 overflow-x-auto">
                                            {[
                                                { id: "ALL", label: `All Lots (${filteredStockLots.length})` },
                                                ...(assignedAskHsSet.size > 0 ? [{ id: "ASSIGNED_HS", label: `★ Assigned HS (${availableLots.filter(l => lotMatchesAssignedHs(l)).length})` }] : []),
                                                { id: "SELECTED_ONLY", label: `Selected Only (${Object.values(stockLotAllocations).filter(v => v.selected && v.allocatedQty > 0).length})` },
                                                { id: "IMPORT_EFS", label: "Import EFS" },
                                                { id: "IMPORT_COMMERCIAL", label: "Commercial Import" },
                                                { id: "LOCAL", label: "Local Stock" },
                                                { id: "OPENING", label: "Opening Stock" },
                                            ].map(tab => (
                                                <button
                                                    key={tab.id}
                                                    type="button"
                                                    onClick={() => setLotTableFilter(tab.id as any)}
                                                    className={cn(
                                                        "px-2.5 py-1.5 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all whitespace-nowrap",
                                                        lotTableFilter === tab.id
                                                            ? "bg-emerald-600 text-white shadow-sm"
                                                            : "bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700"
                                                    )}
                                                >
                                                    {tab.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Stock Lots Table */}
                                <div className="overflow-x-auto max-h-[50vh] overflow-y-auto">
                                    <table className="w-full text-left text-xs sm:text-sm">
                                        <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase tracking-wider text-[11px] font-black text-slate-500 dark:text-slate-400 sticky top-0 border-b border-slate-200 dark:border-slate-700 z-10">
                                            <tr>
                                                <th className="p-3 w-12 text-center">Select</th>
                                                <th className="p-3 min-w-[280px]">Yarn Product</th>
                                                <th className="p-3 min-w-[140px]">Origin / Scheme</th>
                                                <th className="p-3 min-w-[200px]">Reference / GD #</th>
                                                <th className="p-3 text-right min-w-[120px]">Available Qty</th>
                                                <th className="p-3 text-right min-w-[110px]">Rate (PKR)</th>
                                                <th className="p-3 text-right min-w-[140px]">Allocated Qty</th>
                                                <th className="p-3 min-w-[180px]">Apply To Accrual</th>
                                                <th className="p-3 text-right min-w-[110px]">Remaining in Lot</th>
                                                <th className="p-3 text-right min-w-[120px]">Line Total</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {filteredStockLots.length === 0 ? (
                                                <tr>
                                                    <td colSpan={10} className="p-8 text-center text-slate-400 font-semibold">
                                                        No warehouse lots found matching the filter criteria.
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredStockLots.map(lot => {
                                                    const alloc = stockLotAllocations[lot.id] || { selected: false, allocatedQty: 0, targetAccrualId: 'AUTO' };
                                                    const splits = stockLotExtraSplits[lot.id] || [];
                                                    const splitsUsed = splits.reduce((s, sp) => s + (Number(sp.allocatedQty) || 0), 0);
                                                    const isSelected = Boolean(alloc.selected && (Number(alloc.allocatedQty) > 0 || splitsUsed > 0));
                                                    const allocatedVal = Number(alloc.allocatedQty || 0);
                                                    const lotAvail = Number(lot.qty || 0);
                                                    const remainingInLot = Math.max(0, lotAvail - allocatedVal - splitsUsed);
                                                    const isLotExhausted = remainingInLot <= 0.001 && isSelected;

                                                    const isEfs = Boolean(lot.isEFS || (lot.invoiceNo && lot.invoiceNo.includes("[EFS]")));
                                                    const isImport = lot.origin === "IMPORT" || isEfs || (lot.invoiceNo && lot.invoiceNo.includes("[IMPORT]"));
                                                    const isOpening = Boolean(lot.isOpening);

                                                    return (
                                                        <React.Fragment key={lot.id}>
                                                        <tr className={cn(
                                                            "transition-colors",
                                                            isSelected 
                                                                ? "bg-emerald-50/60 dark:bg-emerald-950/20 font-semibold" 
                                                                : "hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                                                        )}>
                                                            {/* Checkbox */}
                                                            <td className="p-3 text-center align-middle">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={alloc.selected}
                                                                    onChange={() => handleToggleLot(lot)}
                                                                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                                                />
                                                            </td>

                                                            {/* Yarn Product Info */}
                                                            <td className="p-3 align-middle">
                                                                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                                                                    <span>{lot.productName}</span>
                                                                    {lotMatchesAssignedHs(lot) && (
                                                                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-400/30">
                                                                            ★ Assigned HS
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                                                    {lot.productCode} {lot.hsCode ? `• HS: ${lot.hsCode}` : ''}
                                                                </div>
                                                            </td>

                                                            {/* Scheme / Origin */}
                                                            <td className="p-3 align-middle">
                                                                <span className={cn(
                                                                    "inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase",
                                                                    isEfs ? "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950 dark:text-fuchsia-300" :
                                                                    isOpening ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" :
                                                                    isImport ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" :
                                                                    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                                                )}>
                                                                    {isEfs ? "Import EFS" : isOpening ? "Opening Stock" : isImport ? "Commercial Import" : "Local Stock"}
                                                                </span>
                                                            </td>

                                                            {/* Reference / GD # */}
                                                            <td className="p-3 align-middle">
                                                                <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                                                                    {lot.invoiceNo}
                                                                </div>
                                                                {lot.gdNumber && (
                                                                    <div className="text-[11px] font-mono font-bold text-sky-600 dark:text-sky-400">
                                                                        GD: {lot.gdNumber}
                                                                    </div>
                                                                )}
                                                                <div className="text-[10px] text-slate-400">
                                                                    {lot.supplierName}
                                                                </div>
                                                            </td>

                                                            {/* Available Qty */}
                                                            <td className="p-3 text-right align-middle font-black text-slate-900 dark:text-white whitespace-nowrap">
                                                                {lotAvail.toLocaleString()} {lot.unitName || 'KG'}
                                                            </td>

                                                            {/* Cost Rate */}
                                                            <td className="p-3 text-right align-middle font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                                                Rs. {Number(lot.rate).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                            </td>

                                                             {/* Allocated Qty Input + Flexible Cross-UOM Clear Qty */}
                                                             <td className="p-3 text-right align-middle">
                                                                 {(() => {
                                                                     const lotUom = lot.unitName || 'KG';
                                                                     const targetAsk = alloc.targetAccrualId !== 'AUTO'
                                                                         ? stockSettleAsks.find(a => a.accrualId === alloc.targetAccrualId)
                                                                         : stockSettleAsks[0];
                                                                     const askUom = targetAsk?.unitCode || 'KG';
                                                                     const isCross = normalizeUom(lotUom) !== normalizeUom(askUom);
                                                                     const effectiveClear = computeAutoClearQty(allocatedVal, lotUom, askUom, alloc.accrualClearQty);
                                                                     const factor = effectiveClear > 0 ? (allocatedVal / effectiveClear) : 0;
                                                                     const targetNeeded = targetAsk ? Math.max(0, targetAsk.requiredQty) : totalDemandedQty;

                                                                     return (
                                                                         <div className="space-y-1.5">
                                                                             <div className="flex items-center justify-end gap-1">
                                                                                 <input
                                                                                     type="number"
                                                                                     disabled={!alloc.selected}
                                                                                     value={alloc.selected ? allocatedVal : ""}
                                                                                     placeholder={alloc.selected ? "0" : "-"}
                                                                                     max={Math.max(0, lotAvail - splitsUsed)}
                                                                                     min={0}
                                                                                     onChange={(e) => handleLotQtyChange(lot, parseFloat(e.target.value) || 0)}
                                                                                     className={cn(
                                                                                         "w-24 p-1.5 rounded-lg border font-black text-right text-xs outline-none transition-all",
                                                                                         alloc.selected
                                                                                             ? "border-emerald-500 bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 focus:ring-2 focus:ring-emerald-500"
                                                                                             : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-slate-400 cursor-not-allowed"
                                                                                     )}
                                                                                 />
                                                                                 <span className="text-xs font-semibold text-slate-400">{lotUom}</span>
                                                                             </div>
                                                                             {alloc.selected && isCross && (
                                                                                 expandedUomLotIds.has(lot.id) ? (
                                                                                     <div className="flex flex-col items-end gap-1 pt-1 border-t border-dashed border-indigo-300/60 dark:border-indigo-700/60">
                                                                                         <div className="flex items-center gap-1">
                                                                                             <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">Clears:</span>
                                                                                             <input
                                                                                                 type="number"
                                                                                                 step="any"
                                                                                                 min={0}
                                                                                                 value={alloc.accrualClearQty !== undefined ? alloc.accrualClearQty : effectiveClear}
                                                                                                 onChange={(e) => handleLotClearQtyChange(lot.id, parseFloat(e.target.value) || 0)}
                                                                                                 className="w-20 p-1 rounded border border-indigo-400 bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 font-mono font-black text-right text-[11px] outline-none"
                                                                                                 title={`How much ${askUom} accrual this ${lotUom} deduction clears`}
                                                                                             />
                                                                                             <span className="text-[10px] font-bold text-slate-400">{askUom}</span>
                                                                                         </div>
                                                                                         <div className="flex items-center gap-1 text-[10px]">
                                                                                             <select
                                                                                                 value={alloc.op || "MUL"}
                                                                                                 onChange={(e) => {
                                                                                                     const nextOp = e.target.value as "MUL" | "DIV" | "ADD" | "SUB";
                                                                                                     const curF = alloc.factor !== undefined ? alloc.factor : (factor > 0 ? factor : 1);
                                                                                                     handleLotFactorChange(lot, curF, nextOp);
                                                                                                 }}
                                                                                                 className="px-1 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 font-black text-[10px] outline-none cursor-pointer"
                                                                                                 title="Operator: ×, ÷, +, −"
                                                                                             >
                                                                                                 <option value="MUL">×</option>
                                                                                                 <option value="DIV">÷</option>
                                                                                                 <option value="ADD">+</option>
                                                                                                 <option value="SUB">−</option>
                                                                                             </select>
                                                                                             <input
                                                                                                 type="number"
                                                                                                 step="any"
                                                                                                 min={0}
                                                                                                 value={alloc.factor !== undefined ? Number(alloc.factor.toFixed(4)) : (factor > 0 ? Number(factor.toFixed(2)) : "")}
                                                                                                 onChange={(e) => handleLotFactorChange(lot, parseFloat(e.target.value) || 0, alloc.op || "MUL")}
                                                                                                 placeholder="11"
                                                                                                 className="w-14 p-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-foreground font-mono font-bold text-right text-[10px] outline-none"
                                                                                                 title={`Conversion value for ${askUom} -> ${lotUom}`}
                                                                                             />
                                                                                             <span className="font-mono text-slate-400">{lotUom}</span>
                                                                                             {targetNeeded > 0 && (
                                                                                                 <button
                                                                                                     type="button"
                                                                                                     onClick={() => {
                                                                                                         const opToUse = alloc.op || globalUomOp || "MUL";
                                                                                                         const f = alloc.factor ?? (factor > 0 ? factor : (parseFloat(globalUomFactor) || 1));
                                                                                                         const splitsUsedHere = (stockLotExtraSplits[lot.id] || []).reduce((s, sp) => s + (Number(sp.allocatedQty) || 0), 0);
                                                                                                         const maxLot = Math.max(0, Number(lot.qty || 0) - splitsUsedHere);
                                                                                                         const neededDeduct = Math.min(maxLot, Math.round(applyUomMath(targetNeeded, opToUse, f) * 10000) / 10000);
                                                                                                         setStockLotAllocations(prev => ({
                                                                                                             ...prev,
                                                                                                             [lot.id]: {
                                                                                                                 ...(prev[lot.id] || { selected: true, targetAccrualId: 'AUTO' }),
                                                                                                                 selected: true,
                                                                                                                 op: opToUse,
                                                                                                                 factor: f,
                                                                                                                 accrualClearQty: targetNeeded,
                                                                                                                 allocatedQty: neededDeduct
                                                                                                             }
                                                                                                         }));
                                                                                                     }}
                                                                                                     className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-bold hover:bg-indigo-500 hover:text-white transition-colors cursor-pointer"
                                                                                                     title={`Set Accrual Clear to 100% of ${targetNeeded} ${askUom}`}
                                                                                                 >
                                                                                                     100%
                                                                                                 </button>
                                                                                             )}
                                                                                             <button
                                                                                                 type="button"
                                                                                                 onClick={() => setExpandedUomLotIds(prev => { const n = new Set(prev); n.delete(lot.id); return n; })}
                                                                                                 className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                                                                                                 title="Done & collapse UOM controls"
                                                                                             >
                                                                                                 Done ✓
                                                                                             </button>
                                                                                         </div>
                                                                                     </div>
                                                                                 ) : (
                                                                                     <button
                                                                                         type="button"
                                                                                         onClick={() => setExpandedUomLotIds(prev => { const n = new Set(prev); n.add(lot.id); return n; })}
                                                                                         className="ml-auto flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20 text-[10px] font-mono font-bold hover:bg-indigo-500/20 transition-colors cursor-pointer"
                                                                                         title="Click to edit UOM conversion"
                                                                                     >
                                                                                         <span>Clears {Number(effectiveClear).toLocaleString(undefined, { maximumFractionDigits: 2 })} {askUom}</span>
                                                                                         <span className="opacity-70">✎</span>
                                                                                     </button>
                                                                                 )
                                                                             )}
                                                                         </div>
                                                                     );
                                                                 })()}
                                                             </td>

                                                            {/* Target Accrual Dropdown + Split Lot Button */}
                                                            <td className="p-3 align-middle">
                                                                <div className="flex items-center gap-1.5">
                                                                    <select
                                                                        disabled={!alloc.selected}
                                                                        value={alloc.targetAccrualId || 'AUTO'}
                                                                        onChange={(e) => handleLotTargetChange(lot.id, e.target.value)}
                                                                        className={cn(
                                                                            "w-full p-1.5 rounded-lg border font-semibold text-xs outline-none transition-all",
                                                                            alloc.selected
                                                                                ? "border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500"
                                                                                : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-slate-400 cursor-not-allowed"
                                                                        )}
                                                                    >
                                                                        <option value="AUTO">⚡ Auto (FIFO Across Asks)</option>
                                                                        {stockSettleAsks.map(a => (
                                                                            <option key={a.accrualId} value={a.accrualId}>
                                                                                Only {a.accrualNo} ({a.requiredQty.toLocaleString()} {a.unitCode})
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                    {alloc.selected && remainingInLot > 0.001 && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleAddLotSplit(lot)}
                                                                            title="Split remaining qty of this GD/Invoice to another accrual"
                                                                            className="px-2 py-1.5 rounded-lg text-[10px] font-black uppercase bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 hover:bg-indigo-600 hover:text-white transition-all whitespace-nowrap shrink-0"
                                                                        >
                                                                            + Split
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </td>

                                                            {/* Remaining in Lot */}
                                                            <td className="p-3 text-right align-middle whitespace-nowrap">
                                                                {isLotExhausted ? (
                                                                    <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-black uppercase bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                                                                        Fully Allocated
                                                                    </span>
                                                                ) : (
                                                                    <span className={cn("text-xs font-bold", isSelected ? "text-slate-500" : "text-slate-400")}>
                                                                        {remainingInLot.toLocaleString()} {lot.unitName || 'KG'}
                                                                    </span>
                                                                )}
                                                            </td>

                                                            {/* Line Total */}
                                                            <td className="p-3 text-right align-middle font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                                                {isSelected ? `Rs. ${(allocatedVal * Number(lot.rate)).toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "-"}
                                                            </td>
                                                        </tr>

                                                        {/* Extra Split Rows for Same GD/Invoice Lot */}
                                                        {splits.map((sp, spIdx) => (
                                                            <tr key={sp.id} className="bg-indigo-50/40 dark:bg-indigo-950/15">
                                                                <td className="p-2.5 text-center align-middle text-xs font-black text-indigo-400">
                                                                    ↳
                                                                </td>
                                                                <td colSpan={5} className="p-2.5 align-middle text-xs text-slate-500 dark:text-slate-400">
                                                                    <span className="font-bold text-indigo-600 dark:text-indigo-400">Split #{spIdx + 2}</span> from{" "}
                                                                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{lot.invoiceNo}</span>
                                                                </td>
                                                                <td className="p-2.5 text-right align-middle">
                                                                    {(() => {
                                                                        const lotUom = lot.unitName || 'KG';
                                                                        const spAsk = sp.targetAccrualId !== 'AUTO'
                                                                            ? stockSettleAsks.find(a => a.accrualId === sp.targetAccrualId)
                                                                            : stockSettleAsks[0];
                                                                        const askUom = spAsk?.unitCode || 'KG';
                                                                        const isCross = normalizeUom(lotUom) !== normalizeUom(askUom);
                                                                        const effClear = computeAutoClearQty(Number(sp.allocatedQty || 0), lotUom, askUom, sp.accrualClearQty);
                                                                        return (
                                                                            <div className="space-y-1">
                                                                                <div className="flex items-center justify-end gap-1">
                                                                                    <input
                                                                                        type="number"
                                                                                        value={sp.allocatedQty}
                                                                                        min={0}
                                                                                        onChange={(e) => handleUpdateLotSplit(lot, sp.id, { allocatedQty: parseFloat(e.target.value) || 0 })}
                                                                                        className="w-24 p-1.5 rounded-lg border border-indigo-400 bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 font-black text-right text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                                                                                    />
                                                                                    <span className="text-xs font-semibold text-slate-400">{lotUom}</span>
                                                                                </div>
                                                                                {isCross && (
                                                                                    <div className="flex items-center justify-end gap-1">
                                                                                        <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">Clears:</span>
                                                                                        <input
                                                                                            type="number"
                                                                                            step="any"
                                                                                            min={0}
                                                                                            value={sp.accrualClearQty !== undefined ? sp.accrualClearQty : effClear}
                                                                                            onChange={(e) => handleUpdateLotSplit(lot, sp.id, { accrualClearQty: parseFloat(e.target.value) || 0 })}
                                                                                            className="w-20 p-1 rounded border border-indigo-400 bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 font-mono font-bold text-right text-[11px]"
                                                                                        />
                                                                                        <span className="text-[10px] font-bold text-slate-400">{askUom}</span>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        );
                                                                    })()}
                                                                </td>
                                                                <td className="p-2.5 align-middle">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <select
                                                                            value={sp.targetAccrualId || 'AUTO'}
                                                                            onChange={(e) => handleUpdateLotSplit(lot, sp.id, { targetAccrualId: e.target.value })}
                                                                            className="w-full p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                                                                        >
                                                                            <option value="AUTO">⚡ Auto (FIFO Across Asks)</option>
                                                                            {stockSettleAsks.map(a => (
                                                                                <option key={a.accrualId} value={a.accrualId}>
                                                                                    Only {a.accrualNo} ({a.requiredQty.toLocaleString()} {a.unitCode})
                                                                                </option>
                                                                            ))}
                                                                        </select>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleRemoveLotSplit(lot.id, sp.id)}
                                                                            title="Remove split row"
                                                                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors shrink-0"
                                                                        >
                                                                            <X size={13} />
                                                                        </button>
                                                                    </div>
                                                                </td>
                                                                <td className="p-2.5 text-right align-middle text-[11px] text-slate-400">
                                                                    Split
                                                                </td>
                                                                <td className="p-2.5 text-right align-middle font-black text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                                                    Rs. {(Number(sp.allocatedQty || 0) * Number(lot.rate)).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                        </React.Fragment>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Accounting & Inventory Information Note */}
                            <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 text-xs text-emerald-800 dark:text-emerald-300 space-y-1">
                                <p className="font-bold flex items-center gap-1.5">
                                    <CheckCircle2 size={14} className="shrink-0" />
                                    <span>Automated Accounting & Inventory Flow:</span>
                                </p>
                                <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                                    <li><strong>Physical Stock Ledger:</strong> Deducts physical stock (<code className="font-mono">StockLedger Out</code>) for each selected warehouse lot.</li>
                                    <li><strong>GL Entry:</strong> Debits <code className="font-mono">Accrued Liabilities (2130)</code> to clear unbilled accrual demands and credits <code className="font-mono">Raw Material Inventory (1310)</code>. Any rate variance balances automatically to COGS.</li>
                                    <li><strong>Accrual Status:</strong> Selected production accruals are marked as <code className="font-mono">BILLED / SETTLED</code>. Zero vendor payable created.</li>
                                </ul>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="p-5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-4 text-xs font-bold text-slate-500">
                                <div>
                                    Demanded: <strong className="text-slate-800 dark:text-slate-200">{totalDemandedQty.toLocaleString()} {stockAsksUom}</strong>
                                </div>
                                <div>
                                    Allocated: <strong className={isOverallCovered ? "text-emerald-600 dark:text-emerald-400" : "text-amber-500"}>{totalStockAllocatedQty.toLocaleString()} {stockAsksUom}</strong>
                                </div>
                                <div>
                                    Total Value: <strong className="text-emerald-600 dark:text-emerald-400">Rs. {totalStockAllocatedValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    disabled={isStockSettling}
                                    onClick={() => setIsStockSettleModalOpen(false)}
                                    className="px-5 py-2.5 rounded-xl font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-xs uppercase tracking-wider"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={isStockSettling}
                                    onClick={() => {
                                        if (!stockSettleWarehouseId) {
                                            showNotification('error', 'Please select a target warehouse.');
                                            return;
                                        }
                                        if (totalStockAllocatedQty <= 0) {
                                            showNotification('error', 'Please tick and allocate at least one warehouse stock lot.');
                                            return;
                                        }
                                        handleStockSettleConfirm();
                                    }}
                                    className={cn(
                                        "px-6 py-2.5 rounded-xl font-black text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-lg shadow-emerald-600/20 transition-all text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer",
                                        (isStockSettling || !stockSettleWarehouseId || totalStockAllocatedQty <= 0) && "opacity-60"
                                    )}
                                >
                                    {isStockSettling ? (
                                        <>
                                            <Sparkles size={16} className="animate-spin" />
                                            <span>Settling Stock...</span>
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 size={16} />
                                            <span>Confirm Stock Settlement ({totalStockAllocatedQty.toLocaleString()} {stockAsksUom})</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* View Settlement Modal */}
            {viewingSettlement && (
                <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        {/* Header */}
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center font-black">
                                    <Eye size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-wider">
                                        Settlement Details
                                    </h3>
                                    <p className="text-xs text-slate-400">
                                        Accrual #{viewingSettlement.accrualNo} • {viewingSettlement.settlementType === 'STOCK' ? 'Warehouse Stock Deduction' : 'Vendor Bill'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setViewingSettlement(null)}
                                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-4 overflow-y-auto flex-1">
                            {/* Summary Card */}
                            <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/50 space-y-2.5">
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-400 font-bold uppercase">Product / Material:</span>
                                    <span className="font-black text-slate-900 dark:text-white">{viewingSettlement.productName}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-400 font-bold uppercase">Deduction Warehouse:</span>
                                    <span className="font-black text-slate-900 dark:text-white">{viewingSettlement.warehouseName}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-400 font-bold uppercase">Settled Quantity:</span>
                                    <span className="font-black text-emerald-600 dark:text-emerald-400">{Number(viewingSettlement.qty).toLocaleString()} KG</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-400 font-bold uppercase">Settlement Cost Rate:</span>
                                    <span className="font-black text-slate-900 dark:text-white">Rs. {Number(viewingSettlement.rate).toFixed(2)} / KG</span>
                                </div>
                                <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-200 dark:border-slate-700">
                                    <span className="text-slate-500 font-black uppercase">Total Settlement Value:</span>
                                    <span className="font-black text-indigo-600 dark:text-indigo-400 text-sm">Rs. {Number(viewingSettlement.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-400 font-bold uppercase">Settlement Date:</span>
                                    <span className="font-mono text-slate-700 dark:text-slate-300">{viewingSettlement.settlementDate}</span>
                                </div>
                                {viewingSettlement.remarks && (
                                    <div className="text-xs pt-1 border-t border-slate-200 dark:border-slate-700 text-slate-500">
                                        <span className="font-bold">Remarks:</span> {viewingSettlement.remarks}
                                    </div>
                                )}
                            </div>

                            {/* Accounting Journal Entry (GL) */}
                            {viewingSettlement.journalEntry ? (
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                            <FileText size={14} className="text-indigo-500" />
                                            General Ledger Voucher
                                        </span>
                                        <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800">
                                            {viewingSettlement.journalEntry.number}
                                        </span>
                                    </div>

                                    <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-sm">
                                        <table className="w-full text-xs text-left">
                                            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-500 uppercase font-black text-[10px]">
                                                <tr>
                                                    <th className="p-2.5">Account</th>
                                                    <th className="p-2.5 text-right">Debit (PKR)</th>
                                                    <th className="p-2.5 text-right">Credit (PKR)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {viewingSettlement.journalEntry.lines.map((l: any, idx: number) => (
                                                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                        <td className="p-2.5 font-bold text-slate-800 dark:text-slate-200">
                                                            <div>{l.accountName}</div>
                                                            <div className="text-[10px] text-slate-400 font-mono">{l.accountCode}</div>
                                                        </td>
                                                        <td className="p-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                                                            {l.debit > 0 ? Number(l.debit).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}
                                                        </td>
                                                        <td className="p-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                                                            {l.credit > 0 ? Number(l.credit).toLocaleString(undefined, { minimumFractionDigits: 2 }) : '-'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-xs text-slate-400 italic text-center py-2">
                                    No direct GL journal entry (Cleared via Purchase Invoice).
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="p-5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <button
                                type="button"
                                disabled={isRevertingSettlement}
                                onClick={() => {
                                    setViewingSettlement(null);
                                    handleRevertSettlement(viewingSettlement);
                                }}
                                className="px-4 py-2 rounded-xl font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-800 transition-colors text-xs uppercase tracking-wider flex items-center gap-1.5"
                            >
                                <Trash2 size={14} />
                                <span>Revert Settlement</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewingSettlement(null)}
                                className="px-5 py-2.5 rounded-xl font-black text-white bg-slate-800 hover:bg-slate-700 transition-all text-xs uppercase tracking-wider"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Settlement Modal */}
            {editingSettlement && (
                <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                        {/* Header */}
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-black">
                                    <Edit2 size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-wider">
                                        Edit Settlement
                                    </h3>
                                    <p className="text-xs text-slate-400">
                                        Accrual #{editingSettlement.accrualNo} • Modify quantity, rate or warehouse
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingSettlement(null)}
                                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-4 overflow-y-auto flex-1">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                    Physical Product / Material *
                                </label>
                                <select
                                    value={editSettlementProductId}
                                    onChange={(e) => setEditSettlementProductId(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                >
                                    {products.map((p: any) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} ({p.code}){p.hsCode ? ` • HS: ${p.hsCode}` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Settled Quantity (KG) *
                                    </label>
                                    <input
                                        type="number"
                                        value={editSettlementQty}
                                        onChange={(e) => setEditSettlementQty(e.target.value)}
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Stock Cost Rate (PKR) *
                                    </label>
                                    <input
                                        type="number"
                                        value={editSettlementRate}
                                        onChange={(e) => setEditSettlementRate(e.target.value)}
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Deduction Warehouse *
                                    </label>
                                    <select
                                        value={editSettlementWarehouseId}
                                        onChange={(e) => setEditSettlementWarehouseId(e.target.value)}
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                    >
                                        {warehouses.map((w: any) => (
                                            <option key={w.id} value={w.id}>{w.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Settlement Date *
                                    </label>
                                    <input
                                        type="date"
                                        value={editSettlementDate}
                                        onChange={(e) => setEditSettlementDate(e.target.value)}
                                        className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                    Remarks / Notes
                                </label>
                                <input
                                    type="text"
                                    value={editSettlementRemarks}
                                    onChange={(e) => setEditSettlementRemarks(e.target.value)}
                                    placeholder="Optional settlement note..."
                                    className="w-full px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500"
                                />
                            </div>

                            <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 text-xs text-amber-800 dark:text-amber-300">
                                <p className="font-bold flex items-center gap-1">
                                    <Sparkles size={13} className="shrink-0" />
                                    <span>Syncs Warehouse & Accounting:</span>
                                </p>
                                <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">
                                    Updating will adjust the physical inventory deduction (<code className="font-mono">StockLedger</code>), recalibrate the General Ledger entry, and recalculate unbilled accrual balances.
                                </p>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="p-5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={isSavingEditSettlement}
                                onClick={() => setEditingSettlement(null)}
                                className="px-4 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-xs uppercase tracking-wider"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isSavingEditSettlement}
                                onClick={handleSaveEditSettlement}
                                className="px-5 py-2.5 rounded-xl font-black text-white bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 shadow-md shadow-amber-500/20 transition-all text-xs uppercase tracking-wider flex items-center gap-2"
                            >
                                {isSavingEditSettlement ? (
                                    <>
                                        <Sparkles size={14} className="animate-spin" />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 size={14} />
                                        <span>Save Changes</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Quick Add Supplier Modal */}
            {isAddSupplierModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-800/40">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-2xl">
                                    <Building2 size={24} />
                                </div>
                                <div>
                                    <h3 className="font-black text-slate-800 dark:text-white text-lg">Quick Add Supplier</h3>
                                    <p className="text-xs text-slate-400">Create and auto-select a new vendor or external service provider</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsAddSupplierModalOpen(false)}
                                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                    Supplier / Vendor Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={newSupplierName}
                                    onChange={(e) => setNewSupplierName(e.target.value)}
                                    placeholder="e.g. Master Dyeing Mills / Al-Karam Yarn"
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                    autoFocus
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Vendor Code (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={newSupplierCode}
                                        onChange={(e) => setNewSupplierCode(e.target.value)}
                                        placeholder="e.g. SUP-0042"
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                        Tax ID / NTN (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={newSupplierTaxId}
                                        onChange={(e) => setNewSupplierTaxId(e.target.value)}
                                        placeholder="e.g. 1234567-8"
                                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                    Payable / Liability Account
                                </label>
                                <Combobox
                                    options={accounts
                                        .filter(a => a.type === 'LIABILITY' || a.type === 'EXPENSE')
                                        .map(a => ({ value: a.id, label: `${a.code} - ${a.name} (${a.type})` }))
                                    }
                                    value={newSupplierAccount}
                                    onChange={(val) => setNewSupplierAccount(val)}
                                    placeholder="Default: Accounts Payable / Trade Creditors"
                                    searchPlaceholder="Search liability account..."
                                    className="w-full bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                                />
                                <p className="text-[11px] text-slate-400 mt-1">
                                    Leave blank to automatically link standard Trade Creditors (Accounts Payable).
                                </p>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="p-5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
                            <button
                                type="button"
                                disabled={isSavingSupplier}
                                onClick={() => setIsAddSupplierModalOpen(false)}
                                className="px-4 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-xs uppercase tracking-wider"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isSavingSupplier}
                                onClick={handleSaveQuickSupplier}
                                className="px-5 py-2.5 rounded-xl font-black text-white bg-indigo-600 hover:bg-indigo-700 shadow-md shadow-indigo-500/20 transition-all text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                            >
                                {isSavingSupplier ? (
                                    <>
                                        <Sparkles size={14} className="animate-spin" />
                                        <span>Creating...</span>
                                    </>
                                ) : (
                                    <>
                                        <Plus size={14} />
                                        <span>Create & Select Supplier</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {postedInvoice && (
                <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                                <CheckCircle2 size={26} />
                            </div>
                            <div>
                                <h3 className="text-lg font-black text-slate-900 dark:text-white">Invoice Posted!</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                    {postedInvoice.invoiceNo ? `Purchase Invoice #${postedInvoice.invoiceNo}` : 'Purchase Invoice'} has been saved &amp; posted.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                            {postedInvoice.id && (
                                <button
                                    type="button"
                                    onClick={() => router.push(`/finance/purchase/invoices/${postedInvoice.id}`)}
                                    className="flex-1 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                                >
                                    <Eye size={15} /> View Invoice
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => router.push('/finance/purchase/invoices')}
                                className="flex-1 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors border border-slate-200 dark:border-slate-700"
                            >
                                <ArrowLeft size={15} /> Back to List
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const currentSourceType = formData.sourceType;
                                    setPostedInvoice(null);
                                    setBulkAllocations({});
                                    setFormData((prev: any) => ({
                                        ...prev,
                                        sourceId: "",
                                        invoiceNo: "",
                                        supplierId: "",
                                        warehouseId: warehouses[0]?.id || "",
                                        date: new Date().toISOString().split('T')[0],
                                        dueDate: "",
                                        notes: "",
                                        hasDiscount: false,
                                        discountAmount: 0,
                                        discountType: "FIXED",
                                        items: prev.sourceType === "DIRECT"
                                            ? [{ id: Date.now().toString(), productId: "", productName: "", unitId: "", qty: 1, rate: 0, total: 0 }]
                                            : [],
                                        taxes: [],
                                    }));
                                    if (currentSourceType !== "DIRECT") {
                                        fetchSources(currentSourceType);
                                    }
                                }}
                                className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold text-xs uppercase tracking-wider border border-emerald-200 dark:border-emerald-500/30 transition-colors cursor-pointer"
                            >
                                Stay Here
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </MainLayout>
    );
}
