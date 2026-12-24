"use client";

import React, { useState, useEffect, useMemo } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import {
    Loader2, Save, Layers, Package, Factory, Scissors, CheckCircle2,
    Calculator, Droplets, Box, AlertTriangle, ArrowRight, Plus, Trash2,
    Calendar, Warehouse, FileText, Check, ShieldCheck, ShoppingCart, RefreshCw,
    Printer, Info, Sparkles, Search, X, Filter, Users
} from "lucide-react";
import { cn } from "@/lib/utils";
import Combobox from "@/components/Combobox";

type ExecutionMode = "DIRECT_FINISH" | "YARN_TO_GREY" | "GREY_TO_FINISH";
type FabricProcessType = "WEAVING" | "KNITTING";

export interface ProcessingServiceItem {
    id: string;
    serviceId: string;
    mode: "VENDOR_BILL" | "ACCRUAL" | "MANUAL";
    manualName: string;
    productId?: string;
    supplierId?: string;
    billRef?: string;
    billDate?: string;
    wastage: number;
    qty: string;
    rate: string;
    unit: string;
    baseStageId?: string;
    lockedAccrualNo?: string;
}

export default function ProductionExecutionWizard({ editId }: { editId?: string } = {}) {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [editBatchNo, setEditBatchNo] = useState<string>("");
    const [settledAccrualsInfo, setSettledAccrualsInfo] = useState<Array<{ accrualNo: string; serviceType?: string; stage?: string; status: string; billedQty: number; qty: number }>>([]);
    const [lockedWeavingAccrualNo, setLockedWeavingAccrualNo] = useState<string | null>(null);
    
    // Meta data
    const [products, setProducts] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);
    const [unconsumedServices, setUnconsumedServices] = useState<any[]>([]);
    const [stockRates, setStockRates] = useState<Record<string, { qty: number, rate: number, isEFS: boolean }>>({});
    const [availableLots, setAvailableLots] = useState<any[]>([]);
    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [accounts, setAccounts] = useState<any[]>([]);
    const [serviceProducts, setServiceProducts] = useState<any[]>([]);
    const [efsCards, setEfsCards] = useState<any[]>([]);
    const [selectedEfsCardId, setSelectedEfsCardId] = useState<string>("");
    const [matchCardWastage, setMatchCardWastage] = useState<boolean>(true);
    const [incomingByHs, setIncomingByHs] = useState<Record<string, { totalQty: number; docs: any[] }>>({});

    // Quick Add Supplier Modal State
    const [isAddSupplierModalOpen, setIsAddSupplierModalOpen] = useState(false);
    const [newSupplierName, setNewSupplierName] = useState("");
    const [newSupplierCode, setNewSupplierCode] = useState("");
    const [newSupplierTaxId, setNewSupplierTaxId] = useState("");
    const [newSupplierAccount, setNewSupplierAccount] = useState("");
    const [addSupplierCallback, setAddSupplierCallback] = useState<((supplierId: string) => void) | null>(null);
    const [isSavingSupplier, setIsSavingSupplier] = useState(false);

    // Modal state for Yarn Lot Selection Table
    const [isYarnModalOpen, setIsYarnModalOpen] = useState(false);
    const [activeYarnRowIndex, setActiveYarnRowIndex] = useState<number | null>(null);
    const [yarnModalSearch, setYarnModalSearch] = useState("");
    const [yarnModalFilter, setYarnModalFilter] = useState<"ALL" | "LOCAL" | "IMPORT_EFS" | "IMPORT_COMMERCIAL" | "OPENING">("ALL");

    // In-Modal Yarn Accrual Creation State (When lot/bill not found in ERP stock)
    const [yarnModalShowAccrualForm, setYarnModalShowAccrualForm] = useState(false);
    const [yarnModalAccrualProductId, setYarnModalAccrualProductId] = useState("");
    const [yarnModalAccrualSupplierId, setYarnModalAccrualSupplierId] = useState("");
    const [yarnModalAccrualBillRef, setYarnModalAccrualBillRef] = useState("");
    const [yarnModalAccrualBillDate, setYarnModalAccrualBillDate] = useState("");
    const [yarnModalAccrualQty, setYarnModalAccrualQty] = useState("");
    const [yarnModalAccrualRate, setYarnModalAccrualRate] = useState("");

    // Modal state for Service Bill Selection Table (Weaving, Knitting, Dyeing, Printing)
    const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
    const [serviceModalTarget, setServiceModalTarget] = useState<"WEAVING_KNITTING" | "PROCESSING">("WEAVING_KNITTING");
    const [activeProcessingRowIndex, setActiveProcessingRowIndex] = useState<number | null>(null);
    const [serviceModalSearch, setServiceModalSearch] = useState("");
    const [serviceModalTypeFilter, setServiceModalTypeFilter] = useState<"ALL" | "DYEING" | "PRINTING" | "WEAVING" | "KNITTING" | "OTHER">("ALL");

    // In-Modal Accrual Creation State (When bill not found in ERP stock)
    const [modalShowAccrualForm, setModalShowAccrualForm] = useState(false);
    const [modalAccrualProductId, setModalAccrualProductId] = useState("");
    const [modalAccrualSupplierId, setModalAccrualSupplierId] = useState("");
    const [modalAccrualBillRef, setModalAccrualBillRef] = useState("");
    const [modalAccrualBillDate, setModalAccrualBillDate] = useState("");
    const [modalAccrualQty, setModalAccrualQty] = useState("");
    const [modalAccrualRate, setModalAccrualRate] = useState("");
    const [modalAccrualWastage, setModalAccrualWastage] = useState("0");
    const [modalAccrualBaseStageId, setModalAccrualBaseStageId] = useState<string>("AUTO");

    // Quick sync indicator (e.g. on Ctrl+S)
    const [syncNotification, setSyncNotification] = useState<string | null>(null);

    // 1. Target Production Mode (Full Flexibility)
    const [executionMode, setExecutionMode] = useState<ExecutionMode>("DIRECT_FINISH");
    
    // 2. Output Details & Multi-UOM (Defaulted cleanly to empty / 0)
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
    const [outputProductId, setOutputProductId] = useState("");
    const [outputUnitCode, setOutputUnitCode] = useState<string>("PCS");
    const [outputQuantity, setOutputQuantity] = useState<string>("");
    const [outputNetWeightKg, setOutputNetWeightKg] = useState<string>("");
    const [weightPerUnit, setWeightPerUnit] = useState<string>("");
    const [cutSizeLength, setCutSizeLength] = useState<string>(""); // Cut Size / Length per Piece
    const [cutSizeUnit, setCutSizeUnit] = useState<"MTR" | "YD">("MTR"); // Length Unit: Meter vs Yard
    const [balesCount, setBalesCount] = useState<string>("");
    const [warehouseId, setWarehouseId] = useState("");
    const [lotNumber, setLotNumber] = useState<string>("");

    // 3. Stage 1: Wet Processing / Finishing Services (Empty by default)
    const [processingServices, setProcessingServices] = useState<ProcessingServiceItem[]>([]);

    const handleAddProcessingService = () => {
        setProcessingServices(prev => [
            ...prev,
            {
                id: String(Date.now()),
                serviceId: "",
                mode: "VENDOR_BILL",
                manualName: "Processing / Dyeing Service",
                productId: "",
                supplierId: "",
                wastage: 0,
                qty: effectiveNetWeightKg > 0 ? effectiveNetWeightKg.toString() : "",
                rate: "",
                unit: "KG"
            }
        ]);
    };

    const handleRemoveProcessingService = (id: string) => {
        setProcessingServices(prev => prev.filter(p => p.id !== id));
    };

    const handleProcessingServiceChange = (id: string, field: keyof ProcessingServiceItem, value: any) => {
        setProcessingServices(prev => {
            const index = prev.findIndex(p => p.id === id);
            return prev.map((p, idx) => {
                if (p.id !== id) return p;
                const updated = { ...p, [field]: value };
                if (field === "serviceId") {
                    const svc = unconsumedServices.find(s => s.id === value);
                    if (svc) {
                        updated.rate = svc.rate.toString();
                        updated.unit = svc.unit || "KG";
                        if (svc.unit === "MTR" && outputUnitCode === "MTR") {
                            updated.qty = outputQuantity;
                        } else if (!p.qty || p.qty === "0") {
                            updated.qty = effectiveNetWeightKg > 0 ? effectiveNetWeightKg.toString() : "";
                        }
                    }
                } else if (field === "mode" && value === "ACCRUAL") {
                    if (!updated.qty || updated.qty === "0") {
                        updated.qty = effectiveNetWeightKg > 0 ? effectiveNetWeightKg.toString() : "";
                    }
                } else if (field === "wastage" || field === "baseStageId") {
                    const w = field === "wastage" ? (parseFloat(value) || 0) : (p.wastage || 0);
                    updated.wastage = w;

                    const baseStage = field === "baseStageId" ? value : p.baseStageId;
                    let baseWeight = effectiveNetWeightKg;
                    if (baseStage && baseStage !== "TARGET_OUTPUT") {
                        const prevMatch = prev.find(item => item.id === baseStage);
                        if (prevMatch) {
                            baseWeight = parseFloat(prevMatch.qty) || effectiveNetWeightKg;
                        }
                    } else if (!baseStage && idx > 0) {
                        baseWeight = parseFloat(prev[idx - 1].qty) || effectiveNetWeightKg;
                    }

                    if (w > 0 && w < 100 && baseWeight > 0) {
                        const gross = Math.round((baseWeight / ((100 - w) / 100)) * 100) / 100;
                        updated.qty = gross.toString();
                    } else if (w === 0 && baseWeight > 0) {
                        updated.qty = baseWeight.toString();
                    }
                }
                return updated;
            });
        });
    };

    // 4. Stage 2: Fabric Manufacturing (Weaving vs Knitting)
    const [fabricProcessType, setFabricProcessType] = useState<FabricProcessType>("WEAVING");
    const [fabricBillingUnit, setFabricBillingUnit] = useState<"KG" | "MTR" | "YD">("KG");
    const [weavingBaseStageId, setWeavingBaseStageId] = useState<string>("AUTO");
    const [weavingWastage, setWeavingWastage] = useState<number>(4.0);
    const [weavingMode, setWeavingMode] = useState<"IN_HOUSE" | "OUT_HOUSE">("IN_HOUSE");
    const [inHouseWeavingRate, setInHouseWeavingRate] = useState<string>("");
    const [outHouseFabricMode, setOutHouseFabricMode] = useState<"VENDOR_BILL" | "ACCRUAL" | "MANUAL">("ACCRUAL");
    const [selectedWeavingServiceId, setSelectedWeavingServiceId] = useState<string>("");
    const [weavingServiceQty, setWeavingServiceQty] = useState<string>("");
    const [outHouseFabricProductId, setOutHouseFabricProductId] = useState<string>("");
    const [outHouseFabricSupplierId, setOutHouseFabricSupplierId] = useState<string>("");
    const [outHouseFabricBillRef, setOutHouseFabricBillRef] = useState<string>("");
    const [outHouseFabricBillDate, setOutHouseFabricBillDate] = useState<string>("");
    const [outHouseFabricRate, setOutHouseFabricRate] = useState<string>("");
    const [outHouseFabricManualRate, setOutHouseFabricManualRate] = useState<string>("");

    // 5. Stage 3: Yarn Consumption
    const [yarnBaseStageId, setYarnBaseStageId] = useState<string>("WEAVING");
    const [yarnWastage, setYarnWastage] = useState<number>(4.0);
    const [yarnInputs, setYarnInputs] = useState<Array<{
        mode: "STOCK" | "ACCRUAL";
        productId: string;
        supplierId?: string;
        billRef?: string;
        billDate?: string;
        isEFS: boolean;
        quantity: string;
        costRate: string;
        lotNumber: string;
        purchaseInvoiceItemId?: string;
        lockedAccrualNo?: string;
    }>>([
        { mode: "STOCK", productId: "", isEFS: false, quantity: "", costRate: "", lotNumber: "" }
    ]);

    // 6. For GREY_TO_FINISH: Grey Fabric Input
    const [greyInputProductId, setGreyInputProductId] = useState<string>("");
    const [greyInputQty, setGreyInputQty] = useState<string>("");
    const [greyInputIsEFS, setGreyInputIsEFS] = useState<boolean>(false);
    const [greyInputCostRate, setGreyInputCostRate] = useState<string>("");

    useEffect(() => {
        const init = async () => {
            setLoading(true);
            await fetchMeta();
            if (editId) {
                await fetchExistingBatch(editId);
            }
            setLoading(false);
        };
        init();
    }, [editId]);

    const fetchExistingBatch = async (batchId: string) => {
        try {
            const res = await authenticatedFetch(`/api/finance/production/execution/${batchId}`);
            const json = await res.json();
            if (json.success && json.data) {
                const rec = json.data;
                setEditBatchNo(rec.cleanBatchNo || rec.batchNo || "");

                const settledAccs = (rec.accruals || []).filter(
                    (a: any) => a.status === 'BILLED' || a.status === 'PARTIALLY_BILLED' || Number(a.billedQty) > 0.001
                );
                setSettledAccrualsInfo(settledAccs.map((a: any) => ({
                    accrualNo: a.accrualNo,
                    serviceType: a.serviceType,
                    stage: a.stage,
                    status: a.status,
                    billedQty: Number(a.billedQty || 0),
                    qty: Number(a.qty || 0)
                })));
                const settledYarnAcc = settledAccs.find((a: any) => a.stage === 'RAW' || a.serviceType === 'RAW_YARN');
                const settledWeaveAcc = settledAccs.find((a: any) => a.stage === 'GREY' || a.serviceType === 'WEAVING' || a.serviceType === 'KNITTING');
                setLockedWeavingAccrualNo(settledWeaveAcc?.accrualNo || null);
                if (rec.date) setDate(rec.date.split("T")[0]);
                if (rec.outputProductId) setOutputProductId(rec.outputProductId);
                if (rec.outputQuantity) setOutputQuantity(rec.outputQuantity.toString());
                if (rec.outputUom) setOutputUnitCode(rec.outputUom);
                if (rec.warehouseId) setWarehouseId(rec.warehouseId);
                if (rec.cutSize) setCutSizeLength(rec.cutSize.toString());
                if (rec.cutUnit) setCutSizeUnit(rec.cutUnit as any);
                if (rec.pieceWeightKg) setWeightPerUnit(rec.pieceWeightKg.toString());
                if (rec.netWeightKg) setOutputNetWeightKg(rec.netWeightKg.toString());
                if (rec.lotNumber) setLotNumber(rec.lotNumber);
                if (rec.balesCount) setBalesCount(rec.balesCount);

                // Restore saved wastage percentages (with smart derivation fallback for legacy batches)
                const baseNetKg = Number(rec.netWeightKg) || (rec.outputUom === 'KG' ? Number(rec.outputQuantity) : 0) || 0;
                const totalRawKg = (rec.inputs || []).reduce((s: number, i: any) => s + (Number(i.quantity) || 0), 0);
                if (rec.yarnWastage !== null && rec.yarnWastage !== undefined) {
                    setYarnWastage(Number(rec.yarnWastage));
                } else if (totalRawKg > 0 && baseNetKg > 0 && totalRawKg >= baseNetKg) {
                    const derivedYw = Math.round(((totalRawKg - baseNetKg) / totalRawKg) * 10000) / 100;
                    setYarnWastage(derivedYw);
                }
                if (rec.weavingWastage !== null && rec.weavingWastage !== undefined) {
                    setWeavingWastage(Number(rec.weavingWastage));
                } else {
                    setWeavingWastage(0);
                }

                if (rec.outputStage === "GREY") {
                    setExecutionMode("YARN_TO_GREY");
                } else {
                    setExecutionMode("DIRECT_FINISH");
                }

                // Populate yarn inputs
                if (rec.inputs && rec.inputs.length > 0) {
                    const mappedInputs = rec.inputs.map((inp: any) => {
                        const isAcc = inp.lotNumber?.includes("ACCRUAL") || !inp.lotNumber;
                        const qty = Number(inp.quantity) || 0;
                        const costVal = Number(inp.costValue) || 0;
                        const rate = qty > 0 ? (costVal / qty).toFixed(2) : "0";
                        let bRef = '';
                        let bDate = '';
                        if (inp.remarks) {
                            const refM = inp.remarks.match(/\[BILL_REF:\s*([^\]]+)\]/i);
                            if (refM) bRef = refM[1].trim();
                            const dateM = inp.remarks.match(/\[BILL_DATE:\s*([^\]]+)\]/i);
                            if (dateM) bDate = dateM[1].trim();
                        }
                        const matchingAcc = rec.accruals?.find((a: any) => (a.stage === 'RAW' || a.serviceType === 'RAW_YARN'));
                        if (matchingAcc?.billRef && !bRef) {
                            bRef = matchingAcc.billRef;
                            bDate = matchingAcc.billDate;
                        }
                        const isUnspecifiedAcc = isAcc && (
                            Boolean(matchingAcc?.remarks?.includes('[UNSPECIFIED_YARN]')) ||
                            (costVal === 0 && !matchingAcc?.supplierId)
                        );
                        return {
                            mode: isAcc ? "ACCRUAL" : "STOCK",
                            productId: isUnspecifiedAcc ? "" : (inp.productId || ""),
                            supplierId: inp.supplierId || matchingAcc?.supplierId || "",
                            billRef: bRef || undefined,
                            billDate: bDate || undefined,
                            isEFS: inp.isEFS || false,
                            quantity: qty > 0 ? qty.toString() : "",
                            costRate: rate,
                            lotNumber: inp.lotNumber || (isAcc ? "ACCRUAL-UNBILLED" : ""),
                            lockedAccrualNo: (isAcc && settledYarnAcc) ? settledYarnAcc.accrualNo : undefined
                        };
                    });
                    setYarnInputs(mappedInputs);
                }

                // Populate Weaving & Processing Overheads
                if (rec.overheads && rec.overheads.length > 0) {
                    const weavingOv = rec.overheads.find((ov: any) =>
                        ov.description?.toUpperCase().includes("WEAVING") ||
                        ov.description?.toUpperCase().includes("KNITTING")
                    );
                    if (weavingOv) {
                        setFabricProcessType(weavingOv.description?.toUpperCase().includes("KNIT") ? "KNITTING" : "WEAVING");
                        if (weavingOv.description?.includes("In-house")) {
                            setWeavingMode("IN_HOUSE");
                            const qty = Number(weavingOv.quantity) || 1;
                            const amt = Number(weavingOv.amount) || 0;
                            setInHouseWeavingRate(qty > 0 ? (amt / qty).toFixed(2) : "10");
                        } else {
                            setWeavingMode("OUT_HOUSE");
                            setOutHouseFabricMode(weavingOv.purchaseInvoiceItemId ? "VENDOR_BILL" : "ACCRUAL");
                            const qty = Number(weavingOv.quantity) || 1;
                            const amt = Number(weavingOv.amount) || 0;
                            setOutHouseFabricRate(qty > 0 ? (amt / qty).toFixed(2) : "0");
                            if (weavingOv.purchaseInvoiceItemId) {
                                setSelectedWeavingServiceId(weavingOv.purchaseInvoiceItemId);
                            }
                            const matchingWeaveAcc = rec.accruals?.find((a: any) => a.stage === 'GREY' || a.serviceType === 'WEAVING' || a.serviceType === 'KNITTING');
                            if (matchingWeaveAcc) {
                                if (matchingWeaveAcc.supplierId) setOutHouseFabricSupplierId(matchingWeaveAcc.supplierId);
                                if (matchingWeaveAcc.productId) setOutHouseFabricProductId(matchingWeaveAcc.productId);
                                if (matchingWeaveAcc.billRef) setOutHouseFabricBillRef(matchingWeaveAcc.billRef);
                                if (matchingWeaveAcc.billDate) setOutHouseFabricBillDate(matchingWeaveAcc.billDate);
                            }
                        }
                    }

                    const procOvs = rec.overheads.filter((ov: any) =>
                        !ov.description?.toUpperCase().includes("WEAVING") &&
                        !ov.description?.toUpperCase().includes("KNITTING")
                    );
                    if (procOvs.length > 0) {
                        const mappedServices = procOvs.map((ov: any, idx: number) => {
                            const isAcc = ov.description?.includes("Unbilled Accrual");
                            const qty = Number(ov.quantity) || 0;
                            const amt = Number(ov.amount) || 0;
                            const rate = qty > 0 ? (amt / qty).toFixed(2) : "0";
                            let bRef = '';
                            let bDate = '';
                            if (ov.remarks) {
                                const refM = ov.remarks.match(/\[BILL_REF:\s*([^\]]+)\]/i);
                                if (refM) bRef = refM[1].trim();
                                const dateM = ov.remarks.match(/\[BILL_DATE:\s*([^\]]+)\]/i);
                                if (dateM) bDate = dateM[1].trim();
                            }
                            const matchingAcc = rec.accruals?.find((a: any) => a.accrualNo && ov.description?.includes(a.accrualNo));
                            if (matchingAcc) {
                                if (!bRef) bRef = matchingAcc.billRef;
                                if (!bDate) bDate = matchingAcc.billDate;
                            }
                            const isAccSettled = Boolean(
                                matchingAcc && (matchingAcc.status === 'BILLED' || matchingAcc.status === 'PARTIALLY_BILLED' || Number(matchingAcc.billedQty) > 0.001)
                            );
                            const savedProcW = Array.isArray(rec.processingWastages) && rec.processingWastages[idx] !== undefined
                                ? Number(rec.processingWastages[idx])
                                : (baseNetKg > 0 && qty > baseNetKg && (ov.unit?.code || "KG").toUpperCase() === "KG"
                                    ? Math.round(((qty - baseNetKg) / qty) * 10000) / 100
                                    : 0);
                            return {
                                id: ov.id || String(Date.now() + idx),
                                serviceId: ov.purchaseInvoiceItemId || "",
                                mode: isAcc ? "ACCRUAL" : ov.purchaseInvoiceItemId ? "VENDOR_BILL" : "MANUAL",
                                manualName: ov.description || "Processing Service",
                                productId: ov.productId || matchingAcc?.productId || "",
                                supplierId: ov.supplierId || matchingAcc?.supplierId || "",
                                billRef: bRef || undefined,
                                billDate: bDate || undefined,
                                wastage: savedProcW,
                                qty: qty > 0 ? qty.toString() : "",
                                rate: rate,
                                unit: ov.unit?.code || "KG",
                                lockedAccrualNo: isAccSettled ? matchingAcc.accrualNo : undefined
                            };
                        });
                        setProcessingServices(mappedServices);
                    }
                }
            }
        } catch (e) {
            console.error("Failed to load existing batch for editing", e);
        }
    };

    const fetchMeta = async () => {
        try {
            const res = await authenticatedFetch(`/api/finance/production/execution/meta?t=${Date.now()}`, { cache: 'no-store' });
            const json = await res.json();
            if (json.success) {
                setProducts(json.data.products);
                setWarehouses(json.data.warehouses);
                setUnits(json.data.units);
                setUnconsumedServices(json.data.unconsumedServices);
                setStockRates(json.data.stockRates);
                if (json.data.availableLots) setAvailableLots(json.data.availableLots);
                if (json.data.suppliers) setSuppliers(json.data.suppliers);
                if (json.data.accounts) setAccounts(json.data.accounts);
                if (json.data.serviceProducts) setServiceProducts(json.data.serviceProducts);
                if (json.data.warehouses.length > 0) setWarehouseId(json.data.warehouses[0].id);
            }
            try {
                const cardsRes = await authenticatedFetch('/api/finance/production/efs-cards?includeAvailability=true');
                const cardsJson = await cardsRes.json();
                if (cardsJson.success && Array.isArray(cardsJson.data)) {
                    setEfsCards(cardsJson.data);
                    if (cardsJson.incomingByHs && typeof cardsJson.incomingByHs === 'object') {
                        setIncomingByHs(cardsJson.incomingByHs);
                    }
                }
            } catch {
                // ignore if EFS cards unavailable
            }
        } catch (error) {
            alert("Failed to fetch meta data");
        }
    };

    // Filter products strictly to Manufactured products for Output
    const outputProductList = useMemo(() => {
        const mfgProducts = products.filter(p => p.isManufactured === true);
        if (executionMode === "YARN_TO_GREY") {
            const grey = mfgProducts.filter(p => p.stage === "GREY" || p.name.toUpperCase().includes("GREY"));
            return grey.length > 0 ? grey : mfgProducts;
        } else {
            const finish = mfgProducts.filter(p => p.stage === "FINISH" || p.stage === null || !p.name.toUpperCase().includes("GREY"));
            return finish.length > 0 ? finish : mfgProducts;
        }
    }, [products, executionMode]);

    const outputOptions = useMemo(() => {
        return outputProductList.map(p => ({
            value: p.id,
            label: `${p.code} - ${p.name} ${p.hsCode ? `[HS ${p.hsCode}]` : ''} ${p.stage ? `(${p.stage})` : ''}`
        }));
    }, [outputProductList]);

    // Auto-select product unit when output product changes
    useEffect(() => {
        if (!outputProductId) return;
        const p = products.find(it => it.id === outputProductId);
        if (p?.baseUnit?.code) {
            setOutputUnitCode(p.baseUnit.code.toUpperCase());
        }
    }, [outputProductId, products]);

    // Multi-UOM & Finished Weight Bi-Directional Synchronization
    const handleOutputQtyChange = (val: string) => {
        setOutputQuantity(val);
        const qtyNum = parseFloat(val) || 0;
        if (outputUnitCode === "KG") {
            setOutputNetWeightKg(val);
        } else {
            const rateNum = parseFloat(weightPerUnit) || 0;
            if (rateNum > 0 && qtyNum > 0) {
                setOutputNetWeightKg((Math.round(qtyNum * rateNum * 100) / 100).toString());
            }
        }
    };

    const handleWeightPerUnitChange = (val: string) => {
        setWeightPerUnit(val);
        const rateNum = parseFloat(val) || 0;
        const qtyNum = parseFloat(outputQuantity) || 0;
        if (qtyNum > 0 && rateNum > 0) {
            setOutputNetWeightKg((Math.round(qtyNum * rateNum * 100) / 100).toString());
        }
    };

    const handleNetWeightChange = (val: string) => {
        setOutputNetWeightKg(val);
        const wtNum = parseFloat(val) || 0;
        const qtyNum = parseFloat(outputQuantity) || 0;
        if (outputUnitCode === "KG") {
            setOutputQuantity(val);
        } else if (qtyNum > 0 && wtNum > 0) {
            setWeightPerUnit((wtNum / qtyNum).toFixed(5));
        }
    };

    // Effective Finished Fabric Weight in KG
    const effectiveNetWeightKg = useMemo(() => {
        if (outputUnitCode === "KG") return parseFloat(outputQuantity) || 0;
        return parseFloat(outputNetWeightKg) || 0;
    }, [outputQuantity, outputNetWeightKg, outputUnitCode]);

    // Total Fabric Length in both Meters (MTR) and Yards (YD)
    const { totalFabricMeters, totalFabricYards } = useMemo(() => {
        const qty = parseFloat(outputQuantity) || 0;
        if (outputUnitCode === "MTR") {
            const m = qty;
            const y = Math.round(m * 1.0936133 * 100) / 100;
            return { totalFabricMeters: m, totalFabricYards: y };
        }
        if (outputUnitCode === "YD") {
            const y = qty;
            const m = Math.round(y * 0.9144 * 100) / 100;
            return { totalFabricMeters: m, totalFabricYards: y };
        }
        if (outputUnitCode === "PCS") {
            const cut = parseFloat(cutSizeLength) || 0;
            if (qty > 0 && cut > 0) {
                if (cutSizeUnit === "MTR") {
                    const m = Math.round(qty * cut * 100) / 100;
                    const y = Math.round(m * 1.0936133 * 100) / 100;
                    return { totalFabricMeters: m, totalFabricYards: y };
                } else { // YD
                    const y = Math.round(qty * cut * 100) / 100;
                    const m = Math.round(y * 0.9144 * 100) / 100;
                    return { totalFabricMeters: m, totalFabricYards: y };
                }
            }
        }
        return { totalFabricMeters: 0, totalFabricYards: 0 };
    }, [outputUnitCode, outputQuantity, cutSizeLength, cutSizeUnit]);

    // Service Bill Options Categorized
    // Stage 1: All processing services EXCEPT Weaving and Knitting
    const processingServiceOptions = useMemo(() => {
        return unconsumedServices
            .filter(s => {
                const cat = (s.categoryName || "").toUpperCase();
                const prod = (s.productName || "").toUpperCase();
                const isWeaving = s.serviceType === "WEAVING" || cat.includes("WEAV") || prod.includes("WEAV");
                const isKnitting = s.serviceType === "KNITTING" || cat.includes("KNIT") || prod.includes("KNIT");
                return !isWeaving && !isKnitting;
            })
            .map(s => {
                const p = products.find(prod => prod.id === s.productId);
                const hs = s.hsCode || p?.hsCode;
                const hsTag = hs ? ` [HS: ${hs}]` : '';
                return {
                    value: s.id,
                    label: `${s.supplierName} | Inv: ${s.invoiceNo} | ${s.productName}${hsTag} [${s.categoryName || 'Service'}] | Avail: ${s.unconsumedQty.toLocaleString()} ${s.unit} @ Rs. ${s.rate}`
                };
            });
    }, [unconsumedServices, products]);

    // Stage 2: Weaving only
    const weavingServiceOptions = useMemo(() => {
        return unconsumedServices
            .filter(s => s.serviceType === "WEAVING" || s.categoryName.toUpperCase().includes("WEAV") || s.productName.toUpperCase().includes("WEAV"))
            .map(s => {
                const p = products.find(prod => prod.id === s.productId);
                const hs = s.hsCode || p?.hsCode;
                const hsTag = hs ? ` [HS: ${hs}]` : '';
                return {
                    value: s.id,
                    label: `${s.supplierName} | Inv: ${s.invoiceNo} | ${s.productName}${hsTag} | Avail: ${s.unconsumedQty.toLocaleString()} ${s.unit} @ Rs. ${s.rate}`
                };
            });
    }, [unconsumedServices, products]);

    // Stage 2: Knitting only
    const knittingServiceOptions = useMemo(() => {
        return unconsumedServices
            .filter(s => s.serviceType === "KNITTING" || s.categoryName.toUpperCase().includes("KNIT") || s.productName.toUpperCase().includes("KNIT"))
            .map(s => {
                const p = products.find(prod => prod.id === s.productId);
                const hs = s.hsCode || p?.hsCode;
                const hsTag = hs ? ` [HS: ${hs}]` : '';
                return {
                    value: s.id,
                    label: `${s.supplierName} | Inv: ${s.invoiceNo} | ${s.productName}${hsTag} | Avail: ${s.unconsumedQty.toLocaleString()} ${s.unit} @ Rs. ${s.rate}`
                };
            });
    }, [unconsumedServices, products]);

    // Service Products for Accrual (Strictly Service Products: Dyeing, Printing, Bleaching, Washing, etc.)
    const serviceProductOptions = useMemo(() => {
        // Collect services from serviceProducts with fallback to any service-tagged product
        const list = (serviceProducts && serviceProducts.length > 0)
            ? [...serviceProducts]
            : products.filter(p => p.isService || p.Category?.isService || p.category?.name?.toUpperCase().includes("SERVICE") || ['DYEING', 'PRINTING', 'WEAVING', 'KNITTING'].some(term => (p.name || '').toUpperCase().includes(term)));
        
        // Also ensure any service products from products array are merged if missing
        for (const p of products) {
            if ((p.isService || p.Category?.isService) && !list.some(item => item.id === p.id)) {
                list.push(p);
            }
        }

        return list.map(p => ({
            value: p.id,
            label: `${p.name} (${p.code}) ${p.hsCode ? `[HS: ${p.hsCode}]` : ''}`,
            sublabel: (p.category?.name || p.Category?.name) ? `Category: ${p.category?.name || p.Category?.name}` : undefined
        }));
    }, [serviceProducts, products]);

    // Supplier Options for Accrual Linking
    const supplierOptions = useMemo(() => {
        return suppliers.map(s => ({
            value: s.id,
            label: `${s.name} (${s.code})`
        }));
    }, [suppliers]);

    // Unified Party & Account Options (Suppliers + COA Accounts)
    const partyAndAccountOptions = useMemo(() => {
        const list: Array<{ value: string; label: string; sublabel?: string }> = [];

        // 1. Suppliers / Vendors
        suppliers.forEach(s => {
            list.push({
                value: s.id,
                label: `[Vendor] ${s.name} (${s.code})`,
                sublabel: s.taxId ? `Tax ID / NTN: ${s.taxId}` : 'Vendor / Supplier'
            });
        });

        // 2. Chart of Accounts (COA)
        accounts.forEach(a => {
            list.push({
                value: a.id,
                label: `[Account] ${a.name} (${a.code})`,
                sublabel: `COA • ${a.type}`
            });
        });

        return list;
    }, [suppliers, accounts]);

    const openAddSupplierModal = (onCreated?: (supplierId: string) => void) => {
        setNewSupplierName("");
        setNewSupplierCode("");
        setNewSupplierTaxId("");
        setNewSupplierAccount("");
        setAddSupplierCallback(() => onCreated || null);
        setIsAddSupplierModalOpen(true);
    };

    const handleSaveQuickSupplier = async () => {
        if (!newSupplierName.trim()) {
            alert("Please enter party / supplier name.");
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
                if (addSupplierCallback) {
                    addSupplierCallback(createdSup.id);
                }
                setIsAddSupplierModalOpen(false);
                setSyncNotification(`Supplier "${createdSup.name}" created successfully!`);
                setTimeout(() => setSyncNotification(null), 3000);
            } else {
                alert(json.error || "Failed to create supplier");
            }
        } catch (e: any) {
            alert(e.message || "Failed to create supplier");
        } finally {
            setIsSavingSupplier(false);
        }
    };

    // Dynamically computed processing services with live gross weights and stage labels
    const computedProcessingServices = useMemo(() => {
        const results: Array<ProcessingServiceItem & { baseWeight: number; grossQty: number; lossQty: number; stageLabel: string }> = [];

        processingServices.forEach((ps, index) => {
            let baseWeight = effectiveNetWeightKg;
            let baseLabel = `Target Output (${effectiveNetWeightKg.toLocaleString()} KG)`;

            if (ps.baseStageId && ps.baseStageId !== "TARGET_OUTPUT") {
                const prevMatch = results.find(r => r.id === ps.baseStageId);
                if (prevMatch) {
                    baseWeight = prevMatch.grossQty;
                    baseLabel = `${prevMatch.stageLabel} (${prevMatch.grossQty.toLocaleString()} KG)`;
                }
            } else if (!ps.baseStageId && index > 0) {
                const prev = results[index - 1];
                baseWeight = prev.grossQty;
                baseLabel = `${prev.stageLabel} (${prev.grossQty.toLocaleString()} KG)`;
            }

            const w = ps.wastage || 0;
            const grossQty = w > 0 && w < 100 && baseWeight > 0
                ? Math.round((baseWeight / ((100 - w) / 100)) * 100) / 100
                : baseWeight;
            const lossQty = Math.round((grossQty - baseWeight) * 100) / 100;

            const prod = products.find(p => p.id === ps.productId);
            const svcBill = unconsumedServices.find(s => s.id === ps.serviceId);
            const displayName = ps.manualName || prod?.name || svcBill?.productName || `Service #${index + 1}`;

            results.push({
                ...ps,
                baseWeight,
                grossQty,
                lossQty,
                stageLabel: `Service #${index + 1}: ${displayName}`
            });
        });

        return results;
    }, [processingServices, effectiveNetWeightKg, products, unconsumedServices]);

    // Weaving Base Weight from user's selected stage
    const weavingBaseWeight = useMemo(() => {
        if (weavingBaseStageId === "TARGET_OUTPUT") return effectiveNetWeightKg;
        if (weavingBaseStageId && weavingBaseStageId !== "AUTO") {
            const found = computedProcessingServices.find(s => s.id === weavingBaseStageId);
            if (found) return found.grossQty;
        }
        // AUTO: Latest processing service gross weight if any, else target output
        if (computedProcessingServices.length > 0) {
            return computedProcessingServices[computedProcessingServices.length - 1].grossQty;
        }
        return effectiveNetWeightKg;
    }, [weavingBaseStageId, computedProcessingServices, effectiveNetWeightKg]);

    // Physical Grey Fabric Weight in KG needed for the batch
    const reqGreyWeightKg = useMemo(() => {
        if (executionMode === "GREY_TO_FINISH") return 0;
        return weavingWastage > 0 
            ? Math.round((weavingBaseWeight / ((100 - weavingWastage) / 100)) * 100) / 100 
            : weavingBaseWeight;
    }, [weavingBaseWeight, weavingWastage, executionMode]);

    // Weaving Length in Meters (if Cut Size or Meter Output is provided)
    const reqWeavingMeters = useMemo(() => {
        if (totalFabricMeters <= 0) return 0;
        return weavingWastage > 0 
            ? Math.round((totalFabricMeters / ((100 - weavingWastage) / 100)) * 100) / 100 
            : totalFabricMeters;
    }, [totalFabricMeters, weavingWastage]);

    // Weaving Length in Yards (if Cut Size or Yard Output is provided)
    const reqWeavingYards = useMemo(() => {
        if (totalFabricYards <= 0) return 0;
        return weavingWastage > 0 
            ? Math.round((totalFabricYards / ((100 - weavingWastage) / 100)) * 100) / 100 
            : totalFabricYards;
    }, [totalFabricYards, weavingWastage]);

    // Stage 2 Weaving / Knitting Quantity (Dynamic based on selected Billing Unit: MTR vs YD vs KG)
    const reqWeavingQty = useMemo(() => {
        if (fabricBillingUnit === "MTR" && reqWeavingMeters > 0) {
            return reqWeavingMeters;
        }
        if (fabricBillingUnit === "YD" && reqWeavingYards > 0) {
            return reqWeavingYards;
        }
        return reqGreyWeightKg;
    }, [fabricBillingUnit, reqWeavingMeters, reqWeavingYards, reqGreyWeightKg]);

    // Raw Yarn Base Weight from user's selected stage
    const yarnBaseWeight = useMemo(() => {
        if (yarnBaseStageId === "WEAVING") return reqGreyWeightKg;
        if (yarnBaseStageId === "TARGET_OUTPUT") return effectiveNetWeightKg;
        const found = computedProcessingServices.find(s => s.id === yarnBaseStageId);
        if (found) return found.grossQty;
        return reqGreyWeightKg;
    }, [yarnBaseStageId, reqGreyWeightKg, effectiveNetWeightKg, computedProcessingServices]);

    // Stage 3 Raw Yarn Quantity ALWAYS in KG (Physical Stock) based on selected Base Weight
    const reqYarnQty = useMemo(() => {
        if (executionMode === "GREY_TO_FINISH") return 0;
        return yarnWastage > 0 
            ? Math.round((yarnBaseWeight / ((100 - yarnWastage) / 100)) * 100) / 100 
            : yarnBaseWeight;
    }, [yarnBaseWeight, yarnWastage, executionMode]);

    // Selected EFS Card & Total Card Wastage Breakdown (Processing + Weaving + Yarn = Card Limit)
    const selectedEfsCard = useMemo(
        () => efsCards.find((c: any) => c.id === selectedEfsCardId) || null,
        [efsCards, selectedEfsCardId]
    );

    const cardWastageMeta = useMemo(() => {
        if (!selectedEfsCard || !Array.isArray(selectedEfsCard.items) || selectedEfsCard.items.length === 0) {
            return null;
        }
        const totalNet = selectedEfsCard.items.reduce((s: number, it: any) => s + Number(it.perUnitWeightKg || 0), 0);
        const totalWast = selectedEfsCard.items.reduce((s: number, it: any) => s + Number(it.wastageKg || 0), 0);
        const totalGross = totalNet + totalWast;
        const cardTotalWastPct = totalGross > 0 ? Math.round((totalWast / totalGross) * 10000) / 100 : 0;
        const cardTargetYarnKg = effectiveNetWeightKg > 0 && totalNet > 0
            ? Math.round((effectiveNetWeightKg * (totalGross / totalNet)) * 100) / 100
            : 0;
        const upstreamWastPct = effectiveNetWeightKg > 0 && yarnBaseWeight > effectiveNetWeightKg
            ? Math.round((1 - (effectiveNetWeightKg / yarnBaseWeight)) * 10000) / 100
            : 0;
        const remainingYarnWastPct = cardTargetYarnKg > 0 && yarnBaseWeight > 0
            ? Math.max(0, Math.round((1 - (yarnBaseWeight / cardTargetYarnKg)) * 10000) / 100)
            : cardTotalWastPct;
        const upstreamExceedsCard = cardTargetYarnKg > 0 && yarnBaseWeight > cardTargetYarnKg;

        return {
            cardTotalWastPct,
            cardTargetYarnKg,
            upstreamWastPct,
            remainingYarnWastPct,
            upstreamExceedsCard
        };
    }, [selectedEfsCard, effectiveNetWeightKg, yarnBaseWeight]);

    // Auto-balance Stage 4 Yarn Wastage % so Processing + Weaving + Yarn == EFS Card Total Wastage %
    useEffect(() => {
        if (!selectedEfsCard || !matchCardWastage || !cardWastageMeta) return;
        setYarnWastage(cardWastageMeta.remainingYarnWastPct);
    }, [selectedEfsCard, matchCardWastage, cardWastageMeta]);

    // Sync weaving service qty default
    useEffect(() => {
        if (reqWeavingQty > 0) {
            setWeavingServiceQty(reqWeavingQty.toString());
        }
    }, [reqWeavingQty]);

    // Sync default processing service qty
    useEffect(() => {
        if (effectiveNetWeightKg > 0) {
            setProcessingServices(prev => prev.map(p => {
                if (!p.qty || p.qty === "0") {
                    return { ...p, qty: effectiveNetWeightKg.toString() };
                }
                return p;
            }));
        }
    }, [effectiveNetWeightKg]);

    // Sync grey input qty for GREY_TO_FINISH
    useEffect(() => {
        if (executionMode === "GREY_TO_FINISH" && effectiveNetWeightKg > 0 && !greyInputQty) {
            setGreyInputQty(effectiveNetWeightKg.toString());
        }
    }, [executionMode, effectiveNetWeightKg]);

    // Quick-sync & calculate on Ctrl+S / Cmd+S
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
                e.preventDefault();
                setSyncNotification(`Batch Stages Synced! Reverse flow updated: Finished ${effectiveNetWeightKg.toLocaleString()} KG → Grey Fabric ${reqGreyWeightKg.toLocaleString()} KG (${reqWeavingQty.toLocaleString()} ${fabricBillingUnit}) → Target Yarn ${reqYarnQty.toLocaleString()} KG.`);
                setTimeout(() => setSyncNotification(null), 4000);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [effectiveNetWeightKg, reqGreyWeightKg, reqWeavingQty, fabricBillingUnit, reqYarnQty]);

    // Helper to strictly identify Yarn items (Raw Materials only, excluding fabrics & services)
    const isYarnProduct = (p: any) => {
        if (!p || p.isService) return false;
        if (p.stage === "RAW") return true;
        const hs = (p.hsCode || "").replace(/\./g, "").trim();
        if (hs.startsWith("5402") || hs.startsWith("5401") || hs.startsWith("5509") || hs.startsWith("5510") || hs.startsWith("5508")) return true;
        if (hs.startsWith("54") || hs.startsWith("55")) {
            // Exclude woven fabric HS codes (5407, 5408, 5512-5516)
            if (!hs.startsWith("5407") && !hs.startsWith("5408") && !hs.startsWith("5512") && !hs.startsWith("5513") && !hs.startsWith("5514") && !hs.startsWith("5515") && !hs.startsWith("5516")) {
                return true;
            }
        }
        const name = `${p.name || ''} ${p.code || ''}`.toUpperCase();
        return name.includes("YARN") || name.includes("DTY") || name.includes("FDY") || name.includes("SPUN") || name.includes("FILAMENT") || name.includes("DENIER") || /\b\d+\/\d+\b/.test(name);
    };

    // Available Yarn Lots (strictly filtered so ONLY Yarn shows up on yarn side)
    const availableYarnLots = useMemo(() => {
        return availableLots.filter(lot => {
            const prod = products.find(p => p.id === lot.productId);
            return isYarnProduct(prod || lot);
        });
    }, [availableLots, products]);

    // Yarn Options with Available Lots (Purchase Lots + Opening Stock Lots)
    const yarnProductList = useMemo(() => {
        return products.filter(p => isYarnProduct(p));
    }, [products]);

    const yarnAccrualProductOptions = useMemo(() => {
        const list = yarnProductList.map(p => ({
            value: p.id,
            label: `${p.code} - ${p.name}${p.hsCode ? ` [HS: ${p.hsCode}]` : ''}`
        }));
        return [
            { value: "", label: "✨ [Optional] Unspecified Yarn (Settle Later from Stock / Bill)" },
            ...list
        ];
    }, [yarnProductList]);

    const yarnOptions = useMemo(() => {
        const opts: { value: string; label: string }[] = [];

        // 1. First add individual available lots (Purchased lots + Opening Stock lots)
        for (const lot of availableYarnLots) {
            const prod = products.find(p => p.id === lot.productId);
            const lotLabel = lot.isOpening 
                ? `[Opening Stock] ${prod ? `${prod.code} - ${prod.name}` : ''} | Avail: ${lot.qty.toLocaleString()} KG @ Rs. ${Number(lot.rate).toFixed(2)}`
                : `[Inv: ${lot.invoiceNo}] ${prod ? `${prod.code} - ${prod.name}` : ''} | Avail: ${lot.qty.toLocaleString()} KG @ Rs. ${Number(lot.rate).toFixed(2)}`;
            
            opts.push({
                value: `LOT|${lot.id}|${lot.productId}|${lot.rate}|${lot.isEFS || false}|${lot.invoiceNo}`,
                label: lotLabel
            });
        }

        // 2. Add product general stock options
        for (const p of yarnProductList) {
            const stdKey = `${p.id}-RAW-STD`;
            const efsKey = `${p.id}-RAW-EFS`;
            const stdStock = stockRates[stdKey]?.qty || 0;
            const efsStock = stockRates[efsKey]?.qty || 0;

            if (stdStock > 0) {
                opts.push({
                    value: `PROD|${p.id}|false`,
                    label: `[General Stock] ${p.code} - ${p.name} (Stock: ${stdStock.toLocaleString()} KG @ Rs. ${stockRates[stdKey]?.rate?.toFixed(2) || '0'})`
                });
            }
            if (efsStock > 0) {
                opts.push({
                    value: `PROD|${p.id}|true`,
                    label: `[EFS Duty-Free] ${p.code} - ${p.name} (Stock: ${efsStock.toLocaleString()} KG @ Rs. ${stockRates[efsKey]?.rate?.toFixed(2) || '0'})`
                });
            }
            if (stdStock <= 0 && efsStock <= 0) {
                opts.push({
                    value: `PROD|${p.id}|false`,
                    label: `${p.code} - ${p.name} (0 KG in Stock)`
                });
            }
        }
        return opts;
    }, [availableYarnLots, yarnProductList, products, stockRates]);

    // Filtered Yarn Lots for Modal Table
    const filteredModalYarnLots = useMemo(() => {
        return availableYarnLots.filter(lot => {
            const prod = products.find(p => p.id === lot.productId);
            const search = yarnModalSearch.toLowerCase().trim();
            if (search) {
                const name = (prod?.name || lot.productName || '').toLowerCase();
                const code = (prod?.code || lot.productCode || '').toLowerCase();
                const hs = (prod?.hsCode || lot.hsCode || '').toLowerCase();
                const inv = (lot.invoiceNo || '').toLowerCase();
                const supp = (lot.supplierName || '').toLowerCase();
                if (!name.includes(search) && !code.includes(search) && !hs.includes(search) && !inv.includes(search) && !supp.includes(search)) {
                    return false;
                }
            }

            if (yarnModalFilter === "LOCAL") {
                if (lot.isEFS || lot.origin === "IMPORT" || (lot.invoiceNo && lot.invoiceNo.includes("[EFS]")) || (lot.invoiceNo && lot.invoiceNo.includes("[IMPORT]"))) {
                    return false;
                }
            } else if (yarnModalFilter === "IMPORT_EFS") {
                if (!lot.isEFS && !(lot.invoiceNo && lot.invoiceNo.includes("[EFS]"))) {
                    return false;
                }
            } else if (yarnModalFilter === "IMPORT_COMMERCIAL") {
                const isEfs = Boolean(lot.isEFS || (lot.invoiceNo && lot.invoiceNo.includes("[EFS]")));
                const isImport = lot.origin === "IMPORT" || (lot.invoiceNo && lot.invoiceNo.includes("[IMPORT]"));
                if (!isImport || isEfs) return false;
            } else if (yarnModalFilter === "OPENING") {
                if (!lot.isOpening) return false;
            }

            return true;
        });
    }, [availableYarnLots, products, yarnModalSearch, yarnModalFilter]);

    // Filtered Services for Modal Table
    const filteredModalServices = useMemo(() => {
        return unconsumedServices.filter(svc => {
            const search = serviceModalSearch.toLowerCase().trim();
            const prod = products.find(p => p.id === svc.productId);
            const hs = (svc.hsCode || prod?.hsCode || '').toLowerCase();

            if (search) {
                const supp = (svc.supplierName || '').toLowerCase();
                const inv = (svc.invoiceNo || '').toLowerCase();
                const pName = (svc.productName || '').toLowerCase();
                const pCode = (svc.productCode || prod?.code || '').toLowerCase();
                const cat = (svc.categoryName || '').toLowerCase();
                if (!supp.includes(search) && !inv.includes(search) && !pName.includes(search) && !pCode.includes(search) && !cat.includes(search) && !hs.includes(search)) {
                    return false;
                }
            }

            if (serviceModalTypeFilter !== "ALL") {
                if (svc.serviceType !== serviceModalTypeFilter) {
                    const cat = (svc.categoryName || '').toUpperCase();
                    const pName = (svc.productName || '').toUpperCase();
                    if (serviceModalTypeFilter === "WEAVING" && !cat.includes("WEAV") && !pName.includes("WEAV")) return false;
                    if (serviceModalTypeFilter === "KNITTING" && !cat.includes("KNIT") && !pName.includes("KNIT")) return false;
                    if (serviceModalTypeFilter === "DYEING" && !cat.includes("DYE") && !pName.includes("DYE")) return false;
                    if (serviceModalTypeFilter === "PRINTING" && !cat.includes("PRINT") && !pName.includes("PRINT")) return false;
                }
            }

            return true;
        });
    }, [unconsumedServices, products, serviceModalSearch, serviceModalTypeFilter]);

    // Modal Selection Handlers
    const handleSelectYarnLotFromModal = (lot: any) => {
        if (activeYarnRowIndex === null) return;
        const next = [...yarnInputs];
        const currentQty = parseFloat(next[activeYarnRowIndex].quantity) || 0;
        const autoQty = lot.qty ? Math.min(lot.qty, Math.max(0, reqYarnQty - totalYarnAllocated + currentQty)) : 0;
        
        next[activeYarnRowIndex] = {
            mode: "STOCK",
            productId: lot.productId,
            isEFS: Boolean(lot.isEFS),
            quantity: autoQty > 0 ? autoQty.toString() : (lot.qty ? lot.qty.toString() : ""),
            costRate: Number(lot.rate || 0).toFixed(2),
            lotNumber: lot.invoiceNo || "",
            purchaseInvoiceItemId: lot.isOpening ? undefined : lot.id
        };
        setYarnInputs(next);
        setIsYarnModalOpen(false);
        setActiveYarnRowIndex(null);
    };

    const openYarnModalAccrualForm = () => {
        setYarnModalShowAccrualForm(true);
        const shortfall = yarnShortfall > 0 ? yarnShortfall : reqYarnQty;
        if (activeYarnRowIndex !== null && yarnInputs[activeYarnRowIndex]) {
            const curRow = yarnInputs[activeYarnRowIndex];
            setYarnModalAccrualProductId(curRow.mode === "ACCRUAL" ? (curRow.productId || "") : "");
            setYarnModalAccrualSupplierId(curRow.supplierId || "");
            setYarnModalAccrualBillRef(curRow.billRef || "");
            setYarnModalAccrualBillDate(curRow.billDate || "");
            setYarnModalAccrualQty(curRow.quantity || (shortfall > 0 ? shortfall.toString() : ""));
            setYarnModalAccrualRate(curRow.costRate || "");
        } else {
            setYarnModalAccrualProductId("");
            setYarnModalAccrualSupplierId("");
            setYarnModalAccrualBillRef("");
            setYarnModalAccrualBillDate("");
            setYarnModalAccrualQty(shortfall > 0 ? shortfall.toString() : "");
            setYarnModalAccrualRate("");
        }
    };

    const handleApplyYarnAccrualFromModal = () => {
        const q = parseFloat(yarnModalAccrualQty) || 0;
        if (q <= 0) {
            alert("Please enter a valid yarn quantity.");
            return;
        }
        const r = parseFloat(yarnModalAccrualRate) || 0;
        const targetIdx = activeYarnRowIndex !== null ? activeYarnRowIndex : (yarnInputs.length > 0 ? 0 : -1);

        const updatedRow = {
            mode: "ACCRUAL" as const,
            productId: yarnModalAccrualProductId || "",
            supplierId: yarnModalAccrualSupplierId || undefined,
            billRef: yarnModalAccrualBillRef || undefined,
            billDate: yarnModalAccrualBillDate || undefined,
            quantity: q.toString(),
            costRate: r > 0 ? r.toString() : "0",
            lotNumber: "ACCRUAL-UNBILLED",
            isEFS: false
        };

        if (targetIdx >= 0 && targetIdx < yarnInputs.length) {
            const next = [...yarnInputs];
            next[targetIdx] = updatedRow;
            setYarnInputs(next);
        } else {
            setYarnInputs(prev => [...prev, updatedRow]);
        }

        setIsYarnModalOpen(false);
        setYarnModalShowAccrualForm(false);
        setActiveYarnRowIndex(null);
    };

    const handleSelectServiceFromModal = (svc: any) => {
        if (serviceModalTarget === "WEAVING_KNITTING") {
            setSelectedWeavingServiceId(svc.id);
            setWeavingServiceQty(Math.min(svc.unconsumedQty, reqWeavingQty).toString());
        } else if (serviceModalTarget === "PROCESSING" && activeProcessingRowIndex !== null) {
            setProcessingServices(prev => prev.map((p, idx) => {
                if (idx !== activeProcessingRowIndex) return p;
                let autoQty = p.qty;
                if (svc.unit === "MTR" && outputUnitCode === "MTR") {
                    autoQty = outputQuantity;
                } else if (!p.qty || p.qty === "0") {
                    autoQty = effectiveNetWeightKg.toString();
                }
                return {
                    ...p,
                    mode: "VENDOR_BILL",
                    serviceId: svc.id,
                    rate: Number(svc.rate || 0).toString(),
                    unit: svc.unit || "KG",
                    qty: autoQty
                };
            }));
        }
        setIsServiceModalOpen(false);
    };

    const openModalAccrualForm = () => {
        setModalShowAccrualForm(true);
        const r = (serviceModalTarget === "PROCESSING" && activeProcessingRowIndex !== null && activeProcessingRowIndex < processingServices.length)
            ? processingServices[activeProcessingRowIndex]
            : null;

        // Sensible default product
        let defaultProdId = r?.productId || "";
        if (!defaultProdId) {
            const list = (serviceProducts && serviceProducts.length > 0) ? serviceProducts : products;
            if (serviceModalTarget === "WEAVING_KNITTING") {
                const match = list.find(p => (p.name || '').toUpperCase().includes("WEAV") || (p.name || '').toUpperCase().includes("KNIT"));
                if (match) defaultProdId = match.id;
            } else {
                const match = list.find(p => (p.name || '').toUpperCase().includes("DYE") || (p.name || '').toUpperCase().includes("PRINT"));
                if (match) defaultProdId = match.id;
            }
            if (!defaultProdId && list.length > 0) {
                const firstService = list.find(p => p.isService) || list[0];
                if (firstService) defaultProdId = firstService.id;
            }
        }

        setModalAccrualProductId(defaultProdId);
        setModalAccrualSupplierId(r?.supplierId || (serviceModalTarget === "WEAVING_KNITTING" ? outHouseFabricSupplierId : ""));
        setModalAccrualBillRef(r?.billRef || (serviceModalTarget === "WEAVING_KNITTING" ? outHouseFabricBillRef : ""));
        setModalAccrualBillDate(r?.billDate || (serviceModalTarget === "WEAVING_KNITTING" ? outHouseFabricBillDate : ""));
        
        const defaultBaseId = r?.baseStageId || (
            computedProcessingServices.length > 0 
                ? computedProcessingServices[computedProcessingServices.length - 1].id 
                : "TARGET_OUTPUT"
        );
        setModalAccrualBaseStageId(defaultBaseId);
        const base = getModalBaseWeight(defaultBaseId);
        const w = r?.wastage !== undefined ? r.wastage : (serviceModalTarget === "WEAVING_KNITTING" ? weavingWastage : 0);
        setModalAccrualWastage(w.toString());

        if (r?.qty && parseFloat(r.qty) > 0) {
            setModalAccrualQty(r.qty);
        } else if (base > 0) {
            const gross = w > 0 && w < 100 ? Math.round((base / ((100 - w) / 100)) * 100) / 100 : base;
            setModalAccrualQty(gross.toString());
        } else {
            setModalAccrualQty(effectiveNetWeightKg > 0 ? effectiveNetWeightKg.toString() : "");
        }
        setModalAccrualRate(r?.rate || (serviceModalTarget === "WEAVING_KNITTING" ? outHouseFabricRate : ""));
    };

    const getModalBaseWeight = (baseId: string) => {
        if (serviceModalTarget === "WEAVING_KNITTING") {
            return weavingBaseWeight;
        }
        if (baseId && baseId !== "AUTO" && baseId !== "TARGET_OUTPUT") {
            const found = computedProcessingServices.find(s => s.id === baseId);
            if (found) return found.grossQty;
        }
        if (baseId === "AUTO" && computedProcessingServices.length > 0) {
            return computedProcessingServices[computedProcessingServices.length - 1].grossQty;
        }
        return effectiveNetWeightKg;
    };

    const handleModalWastageChange = (val: string) => {
        setModalAccrualWastage(val);
        const w = parseFloat(val) || 0;
        const base = getModalBaseWeight(modalAccrualBaseStageId);
        if (base > 0) {
            if (w > 0 && w < 100) {
                const gross = Math.round((base / ((100 - w) / 100)) * 100) / 100;
                setModalAccrualQty(gross.toString());
            } else if (w === 0) {
                setModalAccrualQty(base.toString());
            }
        }
    };

    const handleModalBaseStageChange = (baseId: string) => {
        setModalAccrualBaseStageId(baseId);
        const w = parseFloat(modalAccrualWastage) || 0;
        const base = getModalBaseWeight(baseId);
        if (base > 0) {
            if (w > 0 && w < 100) {
                const gross = Math.round((base / ((100 - w) / 100)) * 100) / 100;
                setModalAccrualQty(gross.toString());
            } else {
                setModalAccrualQty(base.toString());
            }
        }
    };

    const handleApplyAccrualFromModal = () => {
        if (!modalAccrualProductId) {
            alert("Please select a Service / Process product.");
            return;
        }
        const q = parseFloat(modalAccrualQty) || 0;
        if (q <= 0) {
            alert("Please enter a valid billing quantity.");
            return;
        }
        const r = parseFloat(modalAccrualRate) || 0;
        const selProd = (serviceProducts && serviceProducts.find(p => p.id === modalAccrualProductId)) || products.find(p => p.id === modalAccrualProductId);
        const unitCode = selProd?.baseUnit?.code || selProd?.Unit?.code || "KG";

        if (serviceModalTarget === "PROCESSING") {
            if (activeProcessingRowIndex !== null && activeProcessingRowIndex < processingServices.length) {
                setProcessingServices(prev => prev.map((p, idx) => {
                    if (idx !== activeProcessingRowIndex) return p;
                    return {
                        ...p,
                        mode: "ACCRUAL",
                        serviceId: "",
                        productId: modalAccrualProductId,
                        supplierId: modalAccrualSupplierId || "",
                        billRef: modalAccrualBillRef || undefined,
                        billDate: modalAccrualBillDate || undefined,
                        manualName: selProd?.name || p.manualName,
                        qty: modalAccrualQty,
                        rate: modalAccrualRate,
                        wastage: parseFloat(modalAccrualWastage) || 0,
                        unit: unitCode,
                        baseStageId: modalAccrualBaseStageId
                    };
                }));
            } else {
                setProcessingServices(prev => [
                    ...prev,
                    {
                        id: `ps-${Date.now()}`,
                        mode: "ACCRUAL",
                        serviceId: "",
                        productId: modalAccrualProductId,
                        supplierId: modalAccrualSupplierId || "",
                        billRef: modalAccrualBillRef || undefined,
                        billDate: modalAccrualBillDate || undefined,
                        manualName: selProd?.name || "Processing Service",
                        qty: modalAccrualQty,
                        rate: modalAccrualRate,
                        wastage: parseFloat(modalAccrualWastage) || 0,
                        unit: unitCode,
                        baseStageId: modalAccrualBaseStageId
                    }
                ]);
            }
        } else if (serviceModalTarget === "WEAVING_KNITTING") {
            setWeavingMode("OUT_HOUSE");
            setOutHouseFabricMode("ACCRUAL");
            setOutHouseFabricProductId(modalAccrualProductId);
            setOutHouseFabricSupplierId(modalAccrualSupplierId);
            setOutHouseFabricBillRef(modalAccrualBillRef);
            setOutHouseFabricBillDate(modalAccrualBillDate);
            setOutHouseFabricRate(modalAccrualRate);
            if (modalAccrualWastage && parseFloat(modalAccrualWastage) > 0) {
                setWeavingWastage(parseFloat(modalAccrualWastage));
            }
            if (q > 0) {
                setWeavingServiceQty(modalAccrualQty);
            }
        }
        setIsServiceModalOpen(false);
    };

    // Grey Fabric Options
    const greyProductList = useMemo(() => {
        return products.filter(p => p.stage === "GREY" || p.name.toUpperCase().includes("GREY") || p.hsCode?.startsWith("60"));
    }, [products]);

    const greyOptions = useMemo(() => {
        return greyProductList.map(p => ({
            value: p.id,
            label: `${p.code} - ${p.name} ${p.hsCode ? `[HS ${p.hsCode}]` : ''}`
        }));
    }, [greyProductList]);

    // Yarn Input Handlers
    const handleYarnProductChange = (index: number, val: string) => {
        const next = [...yarnInputs];
        if (!val) {
            next[index] = { 
                ...next[index], 
                productId: "", 
                isEFS: false, 
                purchaseInvoiceItemId: undefined,
                lotNumber: next[index].mode === "ACCRUAL" ? "ACCRUAL-UNBILLED" : ""
            };
            setYarnInputs(next);
            return;
        }

        if (next[index].mode === "ACCRUAL") {
            const rateKey = `${val}-RAW-STD`;
            const matched = stockRates[rateKey];
            next[index] = {
                ...next[index],
                productId: val,
                isEFS: false,
                costRate: (next[index].costRate && Number(next[index].costRate) > 0) ? next[index].costRate : (matched?.rate ? matched.rate.toFixed(2) : "0"),
                lotNumber: "ACCRUAL-UNBILLED",
                purchaseInvoiceItemId: undefined
            };
            setYarnInputs(next);
            return;
        }

        if (val.startsWith("LOT|")) {
            const [, lotId, pid, rate, isEFSStr, lotNo] = val.split('|');
            const isEFS = isEFSStr === 'true';
            const lot = availableLots.find(l => l.id === lotId);
            const autoQty = lot ? Math.min(lot.qty, reqYarnQty - totalYarnAllocated + (parseFloat(next[index].quantity) || 0)) : 0;

            next[index] = {
                mode: "STOCK",
                productId: pid,
                isEFS,
                quantity: autoQty > 0 ? autoQty.toString() : "",
                costRate: parseFloat(rate).toFixed(2),
                lotNumber: lotNo || "",
                purchaseInvoiceItemId: lotId
            };
            setYarnInputs(next);
        } else {
            const [, pid, isEFSStr] = val.split('|');
            const isEFS = isEFSStr === 'true';
            next[index].productId = pid;
            next[index].isEFS = isEFS;
            next[index].purchaseInvoiceItemId = undefined;

            const rateKey = `${pid}-RAW-${isEFS ? 'EFS' : 'STD'}`;
            const fallbackKey = `${pid}-RAW-STD`;
            const matched = stockRates[rateKey] || stockRates[fallbackKey];
            next[index].costRate = matched?.rate ? matched.rate.toFixed(2) : "0";
            setYarnInputs(next);
        }
    };

    const addYarnRow = () => {
        setYarnInputs([...yarnInputs, { mode: "STOCK", productId: "", isEFS: false, quantity: "", costRate: "", lotNumber: "" }]);
    };

    const removeYarnRow = (idx: number) => {
        if (yarnInputs.length > 1) {
            setYarnInputs(yarnInputs.filter((_, i) => i !== idx));
        }
    };

    // Calculate Total Yarn Allocated
    const totalYarnAllocated = useMemo(() => {
        return yarnInputs.reduce((sum, item) => sum + (parseFloat(item.quantity) || 0), 0);
    }, [yarnInputs]);

    const yarnShortfall = Math.max(0, Math.round((reqYarnQty - totalYarnAllocated) * 100) / 100);
    const isYarnCovered = totalYarnAllocated >= reqYarnQty && reqYarnQty > 0;

    // Financial Totals
    const yarnCostTotal = useMemo(() => {
        if (executionMode === "GREY_TO_FINISH") {
            return (parseFloat(greyInputQty) || 0) * (parseFloat(greyInputCostRate) || 0);
        }
        return yarnInputs.reduce((sum, i) => sum + ((parseFloat(i.quantity) || 0) * (parseFloat(i.costRate) || 0)), 0);
    }, [yarnInputs, executionMode, greyInputQty, greyInputCostRate]);

    const fabricMakingCostTotal = useMemo(() => {
        if (executionMode === "GREY_TO_FINISH") return 0;
        if (weavingMode === "IN_HOUSE") {
            return reqWeavingQty * (parseFloat(inHouseWeavingRate) || 0);
        } else {
            if (outHouseFabricMode === "VENDOR_BILL") {
                const svc = unconsumedServices.find(s => s.id === selectedWeavingServiceId);
                return svc ? (parseFloat(weavingServiceQty) || 0) * svc.rate : 0;
            } else if (outHouseFabricMode === "ACCRUAL") {
                const q = parseFloat(weavingServiceQty) || reqWeavingQty;
                const r = parseFloat(outHouseFabricRate) || 0;
                return q * r;
            } else {
                return reqWeavingQty * (parseFloat(outHouseFabricManualRate) || 0);
            }
        }
    }, [executionMode, weavingMode, outHouseFabricMode, reqWeavingQty, inHouseWeavingRate, selectedWeavingServiceId, weavingServiceQty, outHouseFabricRate, outHouseFabricManualRate, unconsumedServices]);

    const processingCostTotal = useMemo(() => {
        return processingServices.reduce((sum, ps) => {
            const q = parseFloat(ps.qty) || 0;
            const r = parseFloat(ps.rate) || 0;
            return sum + (q * r);
        }, 0);
    }, [processingServices]);

    const totalBatchCost = yarnCostTotal + fabricMakingCostTotal + processingCostTotal;
    const costPerKg = effectiveNetWeightKg > 0 ? totalBatchCost / effectiveNetWeightKg : 0;
    const outQtyNum = parseFloat(outputQuantity) || 0;
    const costPerUnit = outQtyNum > 0 ? totalBatchCost / outQtyNum : 0;

    // Handle Form Submit
    const handleSubmit = async () => {
        if (!outputProductId) {
            alert("Please select the Output Product");
            return;
        }
        if (!outputQuantity || parseFloat(outputQuantity) <= 0) {
            alert("Please enter a valid Ready Output Quantity");
            return;
        }

        // Validate Inputs
        if (executionMode === "GREY_TO_FINISH") {
            if (!greyInputProductId || !greyInputQty || parseFloat(greyInputQty) <= 0) {
                alert("Please select Grey Fabric and enter consumed quantity");
                return;
            }
        } else {
            const totalAllocatedYarn = yarnInputs.reduce((sum, y) => sum + (parseFloat(y.quantity) || 0), 0);
            if (yarnInputs.length === 0 || totalAllocatedYarn <= 0) {
                alert("Please allocate the required Yarn quantity (Total allocated must be greater than 0)");
                return;
            }
        }

        // Overheads compilation
        const finalOverheads: any[] = [];

        // 1. Fabric Making (Weaving / Knitting)
        if (executionMode !== "GREY_TO_FINISH") {
            if (weavingMode === "IN_HOUSE") {
                const amt = reqWeavingQty * (parseFloat(inHouseWeavingRate) || 0);
                if (amt > 0) {
                    finalOverheads.push({
                        description: `In-house ${fabricProcessType} Overhead (@ Rs. ${inHouseWeavingRate}/${fabricBillingUnit})`,
                        amount: amt,
                        quantity: reqWeavingQty
                    });
                }
            } else if (outHouseFabricMode === "VENDOR_BILL" && selectedWeavingServiceId) {
                finalOverheads.push({
                    purchaseInvoiceItemId: selectedWeavingServiceId,
                    quantity: parseFloat(weavingServiceQty) || reqWeavingQty
                });
            } else if (outHouseFabricMode === "ACCRUAL") {
                const q = parseFloat(weavingServiceQty) || reqWeavingQty;
                const r = parseFloat(outHouseFabricRate) || 0;
                const amt = q * r;
                if (amt > 0) {
                    finalOverheads.push({
                        isAccrual: true,
                        mode: "ACCRUAL",
                        stage: "GREY",
                        serviceType: fabricProcessType,
                        productId: outHouseFabricProductId || undefined,
                        supplierId: outHouseFabricSupplierId || null,
                        billRef: outHouseFabricBillRef || null,
                        billDate: outHouseFabricBillDate || null,
                        quantity: q,
                        rate: r,
                        amount: amt,
                        unitId: units.find(u => u.code === fabricBillingUnit)?.id,
                        lockedAccrualNo: lockedWeavingAccrualNo || undefined
                    });
                }
            } else if (outHouseFabricMode === "MANUAL") {
                const amt = reqWeavingQty * (parseFloat(outHouseFabricManualRate) || 0);
                if (amt > 0) {
                    finalOverheads.push({
                        description: `Out-house ${fabricProcessType} Overhead (@ Rs. ${outHouseFabricManualRate}/${fabricBillingUnit})`,
                        amount: amt,
                        quantity: reqWeavingQty
                    });
                }
            }
        }

        // 2. Processing Services Overheads (Dyeing, Printing, Bleaching, Washing, etc.)
        for (const ps of processingServices) {
            if (ps.mode === "VENDOR_BILL" && ps.serviceId) {
                const q = parseFloat(ps.qty) || 0;
                if (q > 0) {
                    finalOverheads.push({
                        purchaseInvoiceItemId: ps.serviceId,
                        quantity: q
                    });
                }
            } else if (ps.mode === "ACCRUAL") {
                const q = parseFloat(ps.qty) || 0;
                const r = parseFloat(ps.rate) || 0;
                if (q > 0) {
                    finalOverheads.push({
                        isAccrual: true,
                        mode: "ACCRUAL",
                        productId: ps.productId,
                        supplierId: ps.supplierId || null,
                        billRef: ps.billRef || null,
                        billDate: ps.billDate || null,
                        quantity: q,
                        rate: r,
                        amount: q * r,
                        unitId: units.find(u => u.code === ps.unit)?.id,
                        lockedAccrualNo: ps.lockedAccrualNo || undefined
                    });
                }
            } else if (ps.mode === "MANUAL") {
                const q = parseFloat(ps.qty) || 0;
                const r = parseFloat(ps.rate) || 0;
                const amt = q * r;
                if (amt > 0) {
                    finalOverheads.push({
                        description: `${ps.manualName || 'Processing Service'} Overhead (@ Rs. ${r}/${ps.unit || 'KG'})`,
                        amount: amt,
                        quantity: q
                    });
                }
            }
        }

        // Final Inputs compilation
        const finalInputs = executionMode === "GREY_TO_FINISH" ? [{
            productId: greyInputProductId,
            quantity: parseFloat(greyInputQty),
            costRate: parseFloat(greyInputCostRate) || 0,
            stage: "GREY",
            isEFS: greyInputIsEFS
        }] : yarnInputs.map(y => ({
            productId: y.productId || null,
            supplierId: y.supplierId || null,
            billRef: y.billRef || null,
            billDate: y.billDate || null,
            isAccrual: y.mode === "ACCRUAL",
            quantity: parseFloat(y.quantity),
            costRate: parseFloat(y.costRate) || 0,
            lotNumber: y.lotNumber || (y.mode === "ACCRUAL" ? "ACCRUAL-UNBILLED" : null),
            purchaseInvoiceItemId: y.purchaseInvoiceItemId,
            stage: "RAW",
            isEFS: y.isEFS,
            lockedAccrualNo: y.lockedAccrualNo || undefined
        }));

        const processStage = executionMode === "YARN_TO_GREY" ? "GREY" : "FINISH";

        const payload = {
            date,
            outputProductId,
            outputQuantity: parseFloat(outputQuantity),
            outputUom: outputUnitCode,
            outputNetWeightKg: effectiveNetWeightKg,
            cutSize: outputUnitCode === "PCS" ? parseFloat(cutSizeLength) || null : null,
            cutSizeUnit: cutSizeUnit,
            pieceWeightKg: outputUnitCode === "PCS" ? parseFloat(weightPerUnit) || null : null,
            fabricBillingUnit: fabricBillingUnit,
            totalFabricMeters: totalFabricMeters || null,
            totalFabricYards: totalFabricYards || null,
            processStage,
            warehouseId,
            mode: (weavingMode === "OUT_HOUSE" || processingServices.some(p => p.mode === "VENDOR_BILL" && p.serviceId)) ? "OUT-HOUSE" : "IN-HOUSE",
            lotNumber: lotNumber || null,
            balesCount: balesCount || null,
            yarnWastage: Number(yarnWastage) || 0,
            weavingWastage: Number(weavingWastage) || 0,
            processingWastages: processingServices.map(ps => Number(ps.wastage) || 0),
            inputs: finalInputs,
            overheads: finalOverheads
        };

        setSubmitting(true);
        try {
            const url = editId ? `/api/finance/production/execution/${editId}` : "/api/finance/production/execution";
            const method = editId ? "PUT" : "POST";
            const res = await authenticatedFetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            const json = await res.json();
            if (json.success) {
                alert(editId ? "Production batch updated successfully!" : "Production batch posted successfully!");
                router.push(editId ? `/finance/production/execution/${editId}` : "/finance/production/execution");
            } else {
                alert(json.error || (editId ? "Failed to update production batch" : "Failed to post production batch"));
            }
        } catch (e: any) {
            alert(e.message || "An error occurred");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <MainLayout>
                <div className="flex flex-col items-center justify-center min-h-[60vh]">
                    <Loader2 className="w-10 h-10 text-primary animate-spin mb-3" />
                    <p className="text-slate-500 font-bold">Loading Production Environment...</p>
                </div>
            </MainLayout>
        );
    }

    return (
        <MainLayout>
            <div className="w-full max-w-[98%] 2xl:max-w-[1700px] mx-auto space-y-6 px-2 sm:px-4 pb-32 animate-in fade-in duration-300">
                
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 bg-card p-6 rounded-2xl border border-border shadow-sm">
                    <div>
                        <div className="flex items-center gap-2 mb-1.5">
                            <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-primary/10 text-primary border border-primary/25 flex items-center gap-1.5">
                                <Factory size={14} /> {editId ? `Edit Batch: ${editBatchNo || 'Batch'}` : "Production Execution"}
                            </span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
                            {editId ? `Edit Production Batch (${editBatchNo || 'Batch'})` : "Production Execution Entry"}
                        </h1>
                        <p className="text-sm font-medium text-muted-foreground mt-1">
                            {editId 
                                ? "Modify manufacturing output, raw materials, or service accruals for this completed batch." 
                                : "Record batch production, allocate raw yarn from warehouse lots, and link job-work service bills."}
                        </p>
                    </div>

                    {/* Mode Selector Tabs */}
                    <div className="flex bg-muted/80 p-1.5 rounded-xl border border-border/60 shrink-0 gap-1.5 text-sm font-bold self-start md:self-auto">
                        <button
                            type="button"
                            onClick={() => setExecutionMode("DIRECT_FINISH")}
                            className={cn(
                                "px-4 py-2.5 rounded-lg transition-all",
                                executionMode === "DIRECT_FINISH" 
                                    ? "bg-card text-primary shadow-sm font-black" 
                                    : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                            )}
                        >
                            1. Direct to Finish
                        </button>
                        <button
                            type="button"
                            onClick={() => setExecutionMode("YARN_TO_GREY")}
                            className={cn(
                                "px-4 py-2.5 rounded-lg transition-all",
                                executionMode === "YARN_TO_GREY" 
                                    ? "bg-card text-amber-600 dark:text-amber-400 shadow-sm font-black" 
                                    : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                            )}
                        >
                            2. Grey Fabric Only
                        </button>
                        <button
                            type="button"
                            onClick={() => setExecutionMode("GREY_TO_FINISH")}
                            className={cn(
                                "px-4 py-2.5 rounded-lg transition-all",
                                executionMode === "GREY_TO_FINISH" 
                                    ? "bg-card text-emerald-600 dark:text-emerald-400 shadow-sm font-black" 
                                    : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                            )}
                        >
                            3. Grey to Finish
                        </button>
                    </div>
                </div>

                {/* Partial-Lock Edit Banner (When some accruals are settled) */}
                {editId && settledAccrualsInfo.length > 0 && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <ShieldCheck className="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                                <p className="text-sm font-black text-foreground">
                                    Partial-Lock Edit Mode — Settled Stages Are Protected
                                </p>
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                    The following settled accrual(s) are locked and will remain untouched:{" "}
                                    <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                                        {settledAccrualsInfo.map(a => `${a.accrualNo} (${a.serviceType || a.stage})`).join(", ")}
                                    </span>
                                    . You can still freely edit the Batch Header (Date, File #, Bales, Output Qty) and any Unsettled stages.
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Main Full-Width Production Stages & Costing Layout */}
                <div className="space-y-8 w-full">
                        
                        {/* SECTION 1: TARGET OUTPUT PRODUCT & QUANTITIES */}
                        <div className="p-6 sm:p-7 bg-card rounded-2xl border border-border shadow-sm space-y-5">
                            <div className="flex items-center justify-between pb-3.5 border-b border-border/60">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-base">
                                        1
                                    </div>
                                    <div>
                                        <h2 className="text-base font-black uppercase tracking-wider text-foreground">
                                            {executionMode === "YARN_TO_GREY" ? "Target Output: Grey Fabric (WIP)" : "Target Output: Finished Goods"}
                                        </h2>
                                        <p className="text-sm text-muted-foreground">Specify the manufactured item, warehouse location, and batch metrics.</p>
                                    </div>
                                </div>
                                <span className="text-xs sm:text-sm font-bold px-3.5 py-1 rounded-full bg-muted text-foreground border border-border">
                                    Stage: {executionMode === "YARN_TO_GREY" ? "GREY" : "FINISH"}
                                </span>
                            </div>

                            {/* Row 1: Product, Warehouse, Date */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
                                <div className="md:col-span-6 space-y-1.5">
                                    <label className="text-sm font-bold text-foreground block">
                                        Manufactured Item *
                                    </label>
                                    <Combobox
                                        options={outputOptions}
                                        value={outputProductId}
                                        onChange={(val) => {
                                            setOutputProductId(val);
                                            setSelectedEfsCardId("");
                                        }}
                                        placeholder="Select manufactured product..."
                                        searchPlaceholder="Search product code or name..."
                                        className="w-full text-sm font-semibold"
                                    />
                                    {(() => {
                                        if (!outputProductId) return null;
                                        const outProd = products.find(p => p.id === outputProductId);
                                        const outHs = outProd?.hsCode?.trim();
                                        const approvedCards = efsCards.filter((c: any) => c.status === "APPROVED");
                                        const matchedCards = outHs
                                            ? approvedCards.filter((c: any) => c.outputHsCode?.trim() === outHs)
                                            : [];
                                        const selectableCards = matchedCards.length > 0 ? matchedCards : approvedCards;
                                        if (selectableCards.length === 0) return null;

                                        const selectedCard = selectableCards.find((c: any) => c.id === selectedEfsCardId) || null;
                                        const baseOutQty = Number(outputNetWeightKg) || Number(outputQuantity) || 0;

                                        const applyCardToYarnInputs = (card: any) => {
                                            if (!card || !Array.isArray(card.items) || card.items.length === 0) return;
                                            const totalNet = card.items.reduce((s: number, it: any) => s + Number(it.perUnitWeightKg || 0), 0);
                                            const totalWast = card.items.reduce((s: number, it: any) => s + Number(it.wastageKg || 0), 0);
                                            const totalGross = totalNet + totalWast;
                                            const cardTargetKg = baseOutQty > 0 && totalNet > 0
                                                ? Math.round((baseOutQty * (totalGross / totalNet)) * 100) / 100
                                                : 0;
                                            const balancedYw = cardTargetKg > 0 && yarnBaseWeight > 0
                                                ? Math.max(0, Math.round((1 - (yarnBaseWeight / cardTargetKg)) * 10000) / 100)
                                                : (totalGross > 0 ? Math.round((totalWast / totalGross) * 10000) / 100 : 0);
                                            setMatchCardWastage(true);
                                            setYarnWastage(balancedYw);

                                            const newRows = card.items.map((it: any) => {
                                                const grossPerUnit = Number(it.perUnitWeightKg || 0) + Number(it.wastageKg || 0);
                                                const calcKg = baseOutQty > 0 ? Math.round((baseOutQty * grossPerUnit) * 100) / 100 : 0;
                                                const efsLot = availableLots.find((l: any) => l.hsCode?.trim() === it.inputHsCode?.trim() && l.isEFS)
                                                    || availableLots.find((l: any) => l.hsCode?.trim() === it.inputHsCode?.trim());
                                                const fallbackProd = products.find((p: any) => p.hsCode?.trim() === it.inputHsCode?.trim() && !p.isService);
                                                if (efsLot) {
                                                    return {
                                                        mode: "STOCK" as const,
                                                        productId: efsLot.productId,
                                                        isEFS: Boolean(efsLot.isEFS),
                                                        quantity: calcKg > 0 ? String(calcKg) : "",
                                                        costRate: String(efsLot.rate || 0),
                                                        lotNumber: efsLot.invoiceNo || "EFS-LOT",
                                                        purchaseInvoiceItemId: efsLot.id
                                                    };
                                                }
                                                return {
                                                    mode: "ACCRUAL" as const,
                                                    productId: fallbackProd?.id || "",
                                                    isEFS: true,
                                                    quantity: calcKg > 0 ? String(calcKg) : "",
                                                    costRate: String(fallbackProd?.purchasePrice || 0),
                                                    lotNumber: `ACCRUAL-EFS-${it.inputHsCode}`
                                                };
                                            });
                                            setYarnInputs(newRows);
                                        };

                                        return (
                                            <div className="mt-2.5 p-3 rounded-xl bg-primary/[0.04] border border-primary/20 space-y-2.5">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex items-center gap-1.5">
                                                        <ShieldCheck size={14} className="text-primary shrink-0" />
                                                        <span className="text-[11px] font-black uppercase tracking-wider text-foreground">
                                                            EFS Consumption Card {outHs ? `(HS ${outHs})` : "(All Cards)"}
                                                        </span>
                                                        <span className={cn(
                                                            "px-1.5 py-0.5 rounded text-[10px] font-bold font-mono",
                                                            matchedCards.length > 0
                                                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                                        )}>
                                                            {matchedCards.length > 0 ? `${matchedCards.length} Matched` : "Manual Select"}
                                                        </span>
                                                    </div>
                                                    {selectedCard && (
                                                        <button
                                                            type="button"
                                                            onClick={() => applyCardToYarnInputs(selectedCard)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-bold transition-colors cursor-pointer"
                                                            title="Recalculate yarn rows from output quantity"
                                                        >
                                                            <RefreshCw size={11} /> Sync Yarn Qtys
                                                        </button>
                                                    )}
                                                </div>

                                                <Combobox
                                                    options={selectableCards.map((c: any) => ({
                                                        value: c.id,
                                                        label: `${c.certificateNo} — ${c.outputDescription}`,
                                                        sublabel: `Out HS: ${c.outputHsCode} | ${c.items.map((it: any) => `${Number(it.sharePercent)}% HS ${it.inputHsCode} (+${Number(it.wastagePercent)}%)`).join(" + ")}`
                                                    }))}
                                                    value={selectedEfsCardId}
                                                    onChange={(cid) => {
                                                        setSelectedEfsCardId(cid);
                                                        const card = selectableCards.find((c: any) => c.id === cid);
                                                        if (card) applyCardToYarnInputs(card);
                                                    }}
                                                    placeholder={`Select Approved EFS Card (${selectableCards.length} available)...`}
                                                    searchPlaceholder="Search Certificate # or HS Code..."
                                                    clearable
                                                    size="sm"
                                                />

                                                {selectedCard && Array.isArray(selectedCard.items) && (
                                                    <div className="space-y-1.5 pt-1">
                                                        {selectedCard.items.map((it: any, iIdx: number) => {
                                                            const hs = it.inputHsCode?.trim() || "";
                                                            const grossPerUnit = Number(it.perUnitWeightKg || 0) + Number(it.wastageKg || 0);
                                                            const reqQty = baseOutQty > 0 ? Math.round((baseOutQty * grossPerUnit) * 100) / 100 : 0;

                                                            const matchingLots = availableLots.filter((l: any) => l.hsCode?.trim() === hs);
                                                            const efsStockQty = matchingLots.filter((l: any) => l.isEFS).reduce((s: number, l: any) => s + Number(l.availableQty || 0), 0);
                                                            const otherStockQty = matchingLots.filter((l: any) => !l.isEFS).reduce((s: number, l: any) => s + Number(l.availableQty || 0), 0);
                                                            const totalStockQty = efsStockQty + otherStockQty;

                                                            const incomingInfo = incomingByHs[hs] || { totalQty: 0, docs: [] };
                                                            const incomingQty = Number(incomingInfo.totalQty || 0);

                                                            const isCoveredInStock = reqQty > 0 ? totalStockQty >= reqQty : totalStockQty > 0;
                                                            const isCoveredWithIncoming = reqQty > 0 ? (totalStockQty + incomingQty) >= reqQty : incomingQty > 0;

                                                            return (
                                                                <div key={it.id || iIdx} className="p-2.5 rounded-lg bg-card border border-border/80 space-y-1.5 text-xs">
                                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                                        <div className="flex items-center gap-1.5 min-w-0">
                                                                            <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono font-bold text-[10px] shrink-0">
                                                                                HS {hs}
                                                                            </span>
                                                                            <span className="font-semibold text-foreground truncate">{it.inputDescription}</span>
                                                                            <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                                                                                ({Number(it.sharePercent)}% • +{Number(it.wastagePercent)}% wast)
                                                                            </span>
                                                                        </div>
                                                                        <span className={cn(
                                                                            "px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shrink-0",
                                                                            isCoveredInStock
                                                                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                                                                                : isCoveredWithIncoming
                                                                                    ? "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/25"
                                                                                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                                                                        )}>
                                                                            {isCoveredInStock
                                                                                ? "Maal Stock Mein Hai"
                                                                                : isCoveredWithIncoming
                                                                                    ? "Invoice Aane Wali Hai"
                                                                                    : "Shortfall / Accrual"}
                                                                        </span>
                                                                    </div>

                                                                    <div className="grid grid-cols-3 gap-2 font-mono text-[11px] pt-0.5">
                                                                        <div className="px-2 py-1 rounded bg-muted/40">
                                                                            <span className="text-[9px] uppercase text-muted-foreground block font-sans font-semibold">Required</span>
                                                                            <span className="font-bold text-foreground">
                                                                                {reqQty > 0 ? `${reqQty.toLocaleString()} KG` : `${grossPerUnit.toFixed(4)} KG/unit`}
                                                                            </span>
                                                                        </div>
                                                                        <div className="px-2 py-1 rounded bg-emerald-500/[0.07]">
                                                                            <span className="text-[9px] uppercase text-muted-foreground block font-sans font-semibold">In Stock ({matchingLots.length} lots)</span>
                                                                            <span className={cn("font-bold", totalStockQty > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500")}>
                                                                                {totalStockQty.toLocaleString(undefined, { maximumFractionDigits: 2 })} KG
                                                                            </span>
                                                                            {efsStockQty > 0 && (
                                                                                <span className="text-[9px] text-emerald-600/80 dark:text-emerald-400/80 block">
                                                                                    EFS: {efsStockQty.toLocaleString(undefined, { maximumFractionDigits: 2 })} KG
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <div className="px-2 py-1 rounded bg-sky-500/[0.07]">
                                                                            <span className="text-[9px] uppercase text-muted-foreground block font-sans font-semibold">Incoming Inv / PO</span>
                                                                            <span className={cn("font-bold", incomingQty > 0 ? "text-sky-600 dark:text-sky-400" : "text-muted-foreground")}>
                                                                                {incomingQty.toLocaleString(undefined, { maximumFractionDigits: 2 })} KG
                                                                            </span>
                                                                            {incomingInfo.docs.length > 0 && (
                                                                                <span className="text-[9px] text-sky-600/80 dark:text-sky-400/80 block">
                                                                                    {incomingInfo.docs.length} pending doc(s)
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </div>

                                                                    {incomingInfo.docs.length > 0 && (
                                                                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-border/50">
                                                                            {incomingInfo.docs.slice(0, 4).map((d: any, dIdx: number) => (
                                                                                <span key={dIdx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20 text-[10px] font-mono">
                                                                                    <FileText size={10} />
                                                                                    {d.type === "DRAFT_IMPORT" ? "Draft Import" : d.type === "DRAFT_BILL" ? "Draft Bill" : "Open PO"} #{d.refNo}
                                                                                    {d.gdNumber ? ` (GD: ${d.gdNumber})` : ""}
                                                                                    {" • "}
                                                                                    <b>{Number(d.qty).toLocaleString()} KG</b>
                                                                                </span>
                                                                            ))}
                                                                            {incomingInfo.docs.length > 4 && (
                                                                                <span className="text-[10px] font-mono text-muted-foreground self-center">
                                                                                    +{incomingInfo.docs.length - 4} more
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}
                                </div>

                                <div className="md:col-span-3 space-y-1.5">
                                    <label className="text-sm font-bold text-foreground block">
                                        Warehouse *
                                    </label>
                                    <select
                                        value={warehouseId}
                                        onChange={(e) => setWarehouseId(e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-semibold text-foreground outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                    >
                                        {warehouses.map(w => (
                                            <option key={w.id} value={w.id}>{w.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="md:col-span-3 space-y-1.5">
                                    <label className="text-sm font-bold text-foreground block">
                                        Date
                                    </label>
                                    <input
                                        type="date"
                                        value={date}
                                        onChange={(e) => setDate(e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-semibold text-foreground outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                    />
                                </div>
                            </div>

                            {/* Row 2: UOM, Quantities, Unit Weight, Total Net Weight */}
                            <div className={cn(
                                "grid gap-4 sm:gap-5",
                                outputUnitCode === "PCS" 
                                    ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-5" 
                                    : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                            )}>
                                <div className="space-y-1.5">
                                    <label className="text-sm font-bold text-foreground block">
                                        Export UOM *
                                    </label>
                                    <select
                                        value={outputUnitCode}
                                        onChange={(e) => {
                                            const uom = e.target.value;
                                            setOutputUnitCode(uom);
                                            if (uom === "KG") {
                                                setOutputNetWeightKg(outputQuantity);
                                            }
                                        }}
                                        className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-semibold text-foreground outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                    >
                                        <option value="PCS">PCS (Pieces)</option>
                                        <option value="MTR">MTR (Meters)</option>
                                        <option value="KG">KG (Kilograms)</option>
                                        <option value="YD">YD (Yards)</option>
                                        <option value="LBS">LBS (Pounds)</option>
                                    </select>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-sm font-bold text-foreground block">
                                        Ready Qty ({outputUnitCode}) *
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        placeholder="0.00"
                                        value={outputQuantity}
                                        onChange={(e) => handleOutputQtyChange(e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-base font-mono font-bold text-foreground text-right outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                    />
                                </div>

                                {outputUnitCode === "PCS" && (
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-bold text-foreground">
                                                Cut Size ({cutSizeUnit}/PC)
                                            </span>
                                            <div className="flex items-center bg-slate-200/80 dark:bg-slate-700/80 p-0.5 rounded-lg text-[11px] font-bold">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setCutSizeUnit("MTR");
                                                        if (fabricBillingUnit === "YD") setFabricBillingUnit("MTR");
                                                    }}
                                                    className={cn(
                                                        "px-2 py-0.5 rounded-md transition-all",
                                                        cutSizeUnit === "MTR"
                                                            ? "bg-primary text-primary-foreground font-extrabold shadow-xs"
                                                            : "text-muted-foreground hover:text-slate-900"
                                                    )}
                                                >
                                                    MTR
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setCutSizeUnit("YD");
                                                        if (fabricBillingUnit === "MTR") setFabricBillingUnit("YD");
                                                    }}
                                                    className={cn(
                                                        "px-2 py-0.5 rounded-md transition-all",
                                                        cutSizeUnit === "YD"
                                                            ? "bg-primary text-primary-foreground font-extrabold shadow-xs"
                                                            : "text-muted-foreground hover:text-slate-900"
                                                    )}
                                                >
                                                    YD
                                                </button>
                                            </div>
                                        </div>
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            placeholder={cutSizeUnit === "MTR" ? "e.g. 1.25" : "e.g. 1.37"}
                                            value={cutSizeLength}
                                            onChange={(e) => {
                                                setCutSizeLength(e.target.value);
                                                if (parseFloat(e.target.value) > 0) {
                                                    setFabricBillingUnit(cutSizeUnit);
                                                }
                                            }}
                                            className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-base font-mono font-bold text-foreground text-right outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                        />
                                        {(totalFabricMeters > 0 || totalFabricYards > 0) && (
                                            <div className="text-[11px] font-mono text-primary font-bold flex items-center justify-between px-0.5 pt-0.5">
                                                <span>Total Fabric:</span>
                                                <span>
                                                    {cutSizeUnit === "MTR" 
                                                        ? `${totalFabricMeters.toLocaleString()} MTR (≈ ${totalFabricYards.toLocaleString()} YD)`
                                                        : `${totalFabricYards.toLocaleString()} YD (≈ ${totalFabricMeters.toLocaleString()} MTR)`}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="space-y-1.5">
                                    <label className="text-sm font-bold text-foreground block">
                                        Wt / {outputUnitCode} (KG)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        placeholder={outputUnitCode === "KG" ? "1.000" : "0.000"}
                                        value={outputUnitCode === "KG" ? "1" : weightPerUnit}
                                        disabled={outputUnitCode === "KG"}
                                        onChange={(e) => handleWeightPerUnitChange(e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-mono font-bold text-foreground text-right outline-none focus:ring-1 focus:ring-primary/30 h-[44px] disabled:opacity-60 disabled:cursor-not-allowed"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-sm font-bold text-foreground block">
                                        Total Weight (KG) *
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        placeholder="0.00"
                                        value={outputNetWeightKg}
                                        onChange={(e) => handleNetWeightChange(e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-base font-mono font-black text-primary text-right outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                    />
                                </div>
                            </div>

                            {/* Row 3: Batch/Lot #, Bales/Packages, Stage Info (Spacious Alignment!) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                                <div className="space-y-1.5">
                                    <label className="text-sm font-bold text-foreground block">
                                        File / Batch / Lot #
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Optional (e.g. FILE-01, LOT-01)"
                                        value={lotNumber}
                                        onChange={(e) => setLotNumber(e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-medium text-foreground outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-sm font-bold text-foreground block">
                                        Bales / Packages
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="Optional (e.g. 50 Bales)"
                                        value={balesCount}
                                        onChange={(e) => setBalesCount(e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-medium text-foreground outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                    />
                                </div>

                                <div className="sm:col-span-2 flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-border mt-auto h-[44px]">
                                    <span className="text-sm font-medium text-muted-foreground">
                                        Stage: <strong className="text-foreground font-bold ml-1">{executionMode === "YARN_TO_GREY" ? "Grey WIP" : "Finished"}</strong>
                                    </span>
                                    <span className="text-sm font-mono font-bold text-primary">
                                        Effective: {effectiveNetWeightKg.toLocaleString()} KG
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* SECTION 2: WET PROCESSING & FINISHING SERVICES */}
                        {executionMode !== "YARN_TO_GREY" && (
                            <div className="p-6 sm:p-7 bg-card rounded-2xl border border-border shadow-sm space-y-4">
                                <div className="flex items-center justify-between pb-3.5 border-b border-border/60">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-black text-base">
                                            2
                                        </div>
                                        <div>
                                            <h2 className="text-base font-black uppercase tracking-wider text-foreground">
                                                Wet Processing Services (Dyeing / Printing)
                                            </h2>
                                            <p className="text-sm text-muted-foreground">Attach vendor conversion bills or record in-house processing charges.</p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleAddProcessingService}
                                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white font-bold rounded-xl text-sm flex items-center gap-1.5 transition-all shadow-sm"
                                    >
                                        <Plus size={16} /> Add Service
                                    </button>
                                </div>

                                {processingServices.length === 0 ? (
                                    <div className="py-8 text-center border border-dashed border-border rounded-xl bg-slate-50/40 dark:bg-slate-800/20">
                                        <p className="text-sm font-bold text-slate-600 dark:text-muted-foreground">No processing services attached.</p>
                                        <p className="text-xs text-muted-foreground dark:text-slate-500 mt-1">Click &quot;Add Service&quot; if this batch consumes dyeing, printing, or finishing bills.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {processingServices.map((ps, index) => {
                                            const lineCost = (parseFloat(ps.qty) || 0) * (parseFloat(ps.rate) || 0);
                                            const isPsLocked = Boolean(ps.lockedAccrualNo);
                                            return (
                                                <div key={ps.id} className={cn(
                                                    "p-4 sm:p-5 bg-slate-50/70 dark:bg-slate-800/40 rounded-xl border space-y-3.5",
                                                    isPsLocked ? "border-amber-500/40 opacity-80 pointer-events-none select-none" : "border-border/80"
                                                )}>
                                                    <div className="flex items-center justify-between flex-wrap gap-2">
                                                        <span className="text-sm font-bold text-foreground flex items-center gap-2">
                                                            <span className="w-6 h-6 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-black flex items-center justify-center">
                                                                {index + 1}
                                                            </span>
                                                            Service Bill #{index + 1}
                                                            {isPsLocked && (
                                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                                                    Settled ({ps.lockedAccrualNo}) — Locked
                                                                </span>
                                                            )}
                                                        </span>
                                                        <div className="flex items-center gap-2">
                                                            <div className="flex bg-card p-0.5 rounded-lg border border-border text-xs font-bold">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleProcessingServiceChange(ps.id, "mode", "VENDOR_BILL")}
                                                                    className={cn("px-3 py-1 rounded transition-all", ps.mode === "VENDOR_BILL" ? "bg-amber-600 text-white font-bold" : "text-muted-foreground")}
                                                                >
                                                                    Vendor Bill / GRN
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleProcessingServiceChange(ps.id, "mode", "ACCRUAL")}
                                                                    className={cn("px-3 py-1 rounded transition-all", ps.mode === "ACCRUAL" ? "bg-amber-600 text-white font-bold" : "text-muted-foreground")}
                                                                >
                                                                    Accrue / Estimate (No Bill Yet)
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleProcessingServiceChange(ps.id, "mode", "MANUAL")}
                                                                    className={cn("px-3 py-1 rounded transition-all", ps.mode === "MANUAL" ? "bg-amber-600 text-white font-bold" : "text-muted-foreground")}
                                                                >
                                                                    Internal / Manual Rate
                                                                </button>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveProcessingService(ps.id)}
                                                                className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors"
                                                                title="Remove service"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {ps.mode === "VENDOR_BILL" ? (
                                                        <div className="space-y-2">
                                                            <div className="flex flex-col sm:flex-row gap-2.5">
                                                                <div className="flex-1">
                                                                    <Combobox
                                                                        options={processingServiceOptions}
                                                                        value={ps.serviceId}
                                                                        onChange={(val) => handleProcessingServiceChange(ps.id, "serviceId", val)}
                                                                        placeholder="Select Vendor Service Bill or GRN..."
                                                                        searchPlaceholder="Search supplier or bill..."
                                                                        className="w-full text-sm font-semibold"
                                                                    />
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setServiceModalTarget("PROCESSING");
                                                                        setActiveProcessingRowIndex(index);
                                                                        setServiceModalTypeFilter("ALL");
                                                                        setServiceModalSearch("");
                                                                        setIsServiceModalOpen(true);
                                                                    }}
                                                                    className="px-4 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-sm font-bold flex items-center gap-1.5 shrink-0 h-[44px]"
                                                                >
                                                                    <Search size={15} /> Browse Bills & GRN
                                                                </button>
                                                            </div>
                                                            {ps.serviceId && (() => {
                                                                const s = unconsumedServices.find(item => item.id === ps.serviceId);
                                                                const prod = products.find(p => p.id === s?.productId);
                                                                const hs = s?.hsCode || prod?.hsCode;
                                                                if (!s) return null;
                                                                return (
                                                                    <div className="flex flex-wrap items-center gap-2.5 px-3.5 py-2 bg-amber-500/5 dark:bg-amber-950/20 rounded-lg border border-amber-500/15 text-sm">
                                                                        <span className="font-bold text-foreground">{s.supplierName}</span>
                                                                        <span className="text-muted-foreground font-mono">({s.invoiceNo})</span>
                                                                        {hs && (
                                                                            <span className="px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/25 font-mono font-bold text-xs">
                                                                                HS {hs}
                                                                            </span>
                                                                        )}
                                                                        <span className="ml-auto text-emerald-600 dark:text-emerald-400 font-bold font-mono">
                                                                            Available: {Number(s.unconsumedQty).toLocaleString()} {s.unit}
                                                                        </span>
                                                                    </div>
                                                                );
                                                            })()}
                                                        </div>
                                                    ) : ps.mode === "ACCRUAL" ? (
                                                        <div className="space-y-2.5">
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                                <div className="space-y-1">
                                                                    <label className="text-xs font-bold text-slate-600 dark:text-muted-foreground">
                                                                        Service / Process Product <span className="text-rose-500">*</span>
                                                                    </label>
                                                                    <Combobox
                                                                        options={serviceProductOptions}
                                                                        value={ps.productId || ""}
                                                                        onChange={(val) => {
                                                                            const selProd = products.find(p => p.id === val);
                                                                            setProcessingServices(prev => prev.map(p => {
                                                                                if (p.id !== ps.id) return p;
                                                                                return {
                                                                                    ...p,
                                                                                    productId: val,
                                                                                    unit: selProd?.Unit?.code || p.unit || "KG",
                                                                                    manualName: selProd?.name || p.manualName
                                                                                };
                                                                            }));
                                                                        }}
                                                                        placeholder="Select Service (Dyeing, Printing, etc)..."
                                                                        searchPlaceholder="Search service name or HS code..."
                                                                        className="w-full text-sm font-semibold"
                                                                    />
                                                                </div>
                                                                <div className="space-y-1">
                                                                    <div className="flex items-center justify-between">
                                                                        <label className="text-xs font-bold text-slate-600 dark:text-muted-foreground">
                                                                            Job Work Vendor / Credit Account <span className="text-muted-foreground font-normal">(Optional)</span>
                                                                        </label>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => openAddSupplierModal((id) => handleProcessingServiceChange(ps.id, "supplierId", id))}
                                                                            className="text-[11px] font-bold text-primary hover:underline flex items-center gap-0.5"
                                                                        >
                                                                            <Plus size={11} /> New Supplier
                                                                        </button>
                                                                    </div>
                                                                    <Combobox
                                                                        options={partyAndAccountOptions}
                                                                        value={ps.supplierId || ""}
                                                                        onChange={(val) => handleProcessingServiceChange(ps.id, "supplierId", val)}
                                                                        placeholder="Select Vendor / Account (Optional)..."
                                                                        searchPlaceholder="Search vendor or COA account..."
                                                                        className="w-full text-sm font-semibold"
                                                                    />
                                                                </div>
                                                            </div>

                                                            {/* Bill Ref & Date for Accrual */}
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-2.5 rounded-xl bg-amber-500/5 dark:bg-amber-950/20 border border-amber-500/15">
                                                                <div>
                                                                    <label className="text-[11px] font-bold text-slate-600 dark:text-muted-foreground">
                                                                        Supplier Bill / Invoice # <span className="text-muted-foreground font-normal">(Optional Note)</span>
                                                                    </label>
                                                                    <input
                                                                        type="text"
                                                                        placeholder="e.g. DYE-INV-2041 or DC # 120"
                                                                        value={ps.billRef || ""}
                                                                        onChange={(e) => handleProcessingServiceChange(ps.id, "billRef", e.target.value)}
                                                                        className="w-full px-3 py-1.5 mt-1 bg-card border border-border rounded-lg text-xs font-medium outline-none focus:ring-1 focus:ring-amber-500"
                                                                    />
                                                                </div>
                                                                <div>
                                                                    <label className="text-[11px] font-bold text-slate-600 dark:text-muted-foreground">
                                                                        Bill Date <span className="text-muted-foreground font-normal">(Optional)</span>
                                                                    </label>
                                                                    <input
                                                                        type="date"
                                                                        value={ps.billDate || ""}
                                                                        onChange={(e) => handleProcessingServiceChange(ps.id, "billDate", e.target.value)}
                                                                        className="w-full px-3 py-1.5 mt-1 bg-card border border-border rounded-lg text-xs font-medium outline-none focus:ring-1 focus:ring-amber-500"
                                                                    />
                                                                </div>
                                                            </div>

                                                            {ps.productId && (() => {
                                                                const prod = products.find(p => p.id === ps.productId);
                                                                return (
                                                                    <div className="flex flex-wrap items-center gap-2.5 px-3.5 py-2 bg-primary/[0.04] rounded-lg border border-primary/20 text-xs sm:text-sm">
                                                                        <span className="font-bold text-foreground">{prod?.name}</span>
                                                                        <span className="text-muted-foreground font-mono">({prod?.code})</span>
                                                                        {prod?.hsCode && (
                                                                            <span className="px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/25 font-mono font-bold text-xs">
                                                                                HS {prod.hsCode}
                                                                            </span>
                                                                        )}
                                                                        <span className="ml-auto text-amber-600 dark:text-amber-400 font-bold">
                                                                            Accrual Liability (Credits Accrued Expenses; offset partially or fully in Purchase Invoice later)
                                                                        </span>
                                                                    </div>
                                                                );
                                                            })()}
                                                        </div>
                                                    ) : (
                                                        <input
                                                            type="text"
                                                            placeholder="Service Description (e.g. Dyeing Service)"
                                                            value={ps.manualName}
                                                            onChange={(e) => handleProcessingServiceChange(ps.id, "manualName", e.target.value)}
                                                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm font-semibold text-foreground h-[44px]"
                                                        />
                                                    )}

                                                    {/* Stage Base Dropdown & Service inputs row */}
                                                    {(() => {
                                                        const computed = computedProcessingServices[index];
                                                        const itemGrossQty = computed ? computed.grossQty : ((ps.wastage || 0) > 0 && effectiveNetWeightKg > 0
                                                            ? Math.round((effectiveNetWeightKg / ((100 - (ps.wastage || 0)) / 100)) * 100) / 100
                                                            : effectiveNetWeightKg);
                                                        const itemLossQty = computed ? computed.lossQty : Math.round((itemGrossQty - effectiveNetWeightKg) * 100) / 100;

                                                        return (
                                                            <div className="space-y-3 pt-1">
                                                                {/* Wastage Stage Selection Strip */}
                                                                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-100/70 dark:bg-slate-800/50 rounded-xl text-xs">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="font-bold text-muted-foreground">Wastage Base Stage:</span>
                                                                        <select
                                                                            value={ps.baseStageId || (index === 0 ? "TARGET_OUTPUT" : processingServices[index - 1]?.id)}
                                                                            onChange={(e) => handleProcessingServiceChange(ps.id, "baseStageId", e.target.value)}
                                                                            className="px-2.5 py-1 rounded-lg bg-card border border-border font-bold text-foreground outline-none cursor-pointer"
                                                                        >
                                                                            <option value="TARGET_OUTPUT">Target Finished Output ({effectiveNetWeightKg.toLocaleString()} KG)</option>
                                                                            {computedProcessingServices.slice(0, index).map((prevSvc) => (
                                                                                <option key={prevSvc.id} value={prevSvc.id}>
                                                                                    {prevSvc.stageLabel} ({prevSvc.grossQty.toLocaleString()} KG)
                                                                                </option>
                                                                            ))}
                                                                        </select>
                                                                    </div>
                                                                    <div className="flex items-center gap-2 font-mono text-xs">
                                                                        <span className="text-slate-500">Base: <b className="text-foreground">{computed?.baseWeight.toLocaleString()} KG</b></span>
                                                                        <span>→</span>
                                                                        <span className="text-amber-600 dark:text-amber-400 font-bold">Gross Needed: <b>{itemGrossQty.toLocaleString()} KG</b></span>
                                                                    </div>
                                                                </div>

                                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                                                                    <div className="space-y-1.5">
                                                                        <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-muted-foreground block">Wastage %</label>
                                                                        <input
                                                                            type="number"
                                                                            placeholder="0"
                                                                            value={ps.wastage || ""}
                                                                            onChange={(e) => handleProcessingServiceChange(ps.id, "wastage", parseFloat(e.target.value) || 0)}
                                                                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm font-mono font-bold text-right h-[44px]"
                                                                        />
                                                                    </div>
                                                                    <div className="space-y-1.5">
                                                                        <div className="flex items-center justify-between">
                                                                            <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-muted-foreground">
                                                                                Billing Qty ({ps.unit || 'KG'})
                                                                            </label>
                                                                            {(ps.wastage || 0) > 0 && (
                                                                                <div className="flex items-center gap-1 text-[10px] font-mono">
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => handleProcessingServiceChange(ps.id, "qty", itemGrossQty.toString())}
                                                                                        className={cn(
                                                                                            "px-1.5 py-0.5 rounded transition-all font-bold",
                                                                                            parseFloat(ps.qty) === itemGrossQty 
                                                                                                ? "bg-amber-600 text-white shadow-sm" 
                                                                                                : "bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20"
                                                                                        )}
                                                                                        title="Use Gross Input Qty"
                                                                                    >
                                                                                        Gross ({itemGrossQty.toLocaleString()})
                                                                                    </button>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => handleProcessingServiceChange(ps.id, "qty", (computed?.baseWeight || effectiveNetWeightKg).toString())}
                                                                                        className={cn(
                                                                                            "px-1.5 py-0.5 rounded transition-all font-bold",
                                                                                            parseFloat(ps.qty) === (computed?.baseWeight || effectiveNetWeightKg)
                                                                                                ? "bg-slate-700 text-white shadow-sm" 
                                                                                                : "bg-muted text-slate-600 dark:text-muted-foreground hover:bg-slate-200"
                                                                                        )}
                                                                                        title="Use Net Base Qty"
                                                                                    >
                                                                                        Net
                                                                                    </button>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                        <input
                                                                            type="number"
                                                                            placeholder="0.00"
                                                                            value={ps.qty}
                                                                            onChange={(e) => handleProcessingServiceChange(ps.id, "qty", e.target.value)}
                                                                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm font-mono font-bold text-right h-[44px]"
                                                                        />
                                                                        {(ps.wastage || 0) > 0 && itemLossQty > 0 && (
                                                                            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-mono block text-right font-medium">
                                                                                Loss: +{itemLossQty.toLocaleString()} KG
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <div className="space-y-1.5">
                                                                        <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-muted-foreground block">Rate (PKR)</label>
                                                                        <input
                                                                            type="number"
                                                                            placeholder="0.00"
                                                                            value={ps.rate}
                                                                            onChange={(e) => handleProcessingServiceChange(ps.id, "rate", e.target.value)}
                                                                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm font-mono font-bold text-right h-[44px]"
                                                                        />
                                                                    </div>
                                                                    <div className="space-y-1.5">
                                                                        <label className="text-xs sm:text-sm font-bold text-slate-600 dark:text-muted-foreground block">Line Total</label>
                                                                        <div className="px-3.5 py-2.5 bg-muted rounded-xl border border-border/60 text-sm font-mono font-bold text-amber-600 dark:text-amber-400 text-right h-[44px] flex items-center justify-end">
                                                                            Rs. {lineCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })()}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* SECTION 3: FABRIC MANUFACTURING (WEAVING / KNITTING) */}
                        {executionMode !== "GREY_TO_FINISH" && (
                            <div className="p-6 sm:p-7 bg-card rounded-2xl border border-border shadow-sm space-y-4">
                                <div className="flex items-center justify-between pb-3.5 border-b border-border/60">
                                    <div className="flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-black text-base">
                                            3
                                        </div>
                                        <div>
                                            <h2 className="text-base font-black uppercase tracking-wider text-foreground">
                                                Fabric Manufacturing ({fabricProcessType})
                                            </h2>
                                            <p className="text-sm text-muted-foreground">Choose process and execution mode (In-House vs Outsourced vendor bill).</p>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="flex bg-muted p-1 rounded-xl border border-border text-sm font-bold">
                                            <button
                                                type="button"
                                                onClick={() => { setFabricProcessType("WEAVING"); setSelectedWeavingServiceId(""); }}
                                                className={cn("px-4 py-2 rounded-lg transition-all", fabricProcessType === "WEAVING" ? "bg-blue-600 text-white shadow-sm font-black" : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white")}
                                            >
                                                Weaving
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => { setFabricProcessType("KNITTING"); setSelectedWeavingServiceId(""); }}
                                                className={cn("px-4 py-2 rounded-lg transition-all", fabricProcessType === "KNITTING" ? "bg-cyan-600 text-white shadow-sm font-black" : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white")}
                                            >
                                                Knitting
                                            </button>
                                        </div>

                                        <div className="flex bg-muted p-1 rounded-xl border border-border text-xs sm:text-sm font-bold">
                                            <button
                                                type="button"
                                                onClick={() => setFabricBillingUnit("KG")}
                                                className={cn(
                                                    "px-3 py-1.5 rounded-lg transition-all",
                                                    fabricBillingUnit === "KG"
                                                        ? "bg-primary text-primary-foreground shadow-sm font-black"
                                                        : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                                                )}
                                                title="Calculate fabric making by weight (KG)"
                                            >
                                                KG (Weight)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setFabricBillingUnit("MTR")}
                                                className={cn(
                                                    "px-3 py-1.5 rounded-lg transition-all",
                                                    fabricBillingUnit === "MTR"
                                                        ? "bg-blue-600 text-white shadow-sm font-black"
                                                        : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                                                )}
                                                title="Calculate fabric making by length (Meters)"
                                            >
                                                MTR (Meters)
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setFabricBillingUnit("YD")}
                                                className={cn(
                                                    "px-3 py-1.5 rounded-lg transition-all",
                                                    fabricBillingUnit === "YD"
                                                        ? "bg-purple-600 text-white shadow-sm font-black"
                                                        : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                                                )}
                                                title="Calculate fabric making by length (Yards)"
                                            >
                                                YD (Yards)
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {effectiveNetWeightKg > 0 && (
                                    <div className="p-3.5 bg-muted/20 rounded-xl border border-border/80 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                                        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                                            <span>Finished: <b className="text-foreground">{effectiveNetWeightKg.toLocaleString()} KG</b></span>
                                            <span>→</span>
                                            <span>Wet Process: <b className="text-amber-600 dark:text-amber-400">{weavingBaseWeight.toLocaleString()} KG</b> {weavingBaseWeight > effectiveNetWeightKg && `(+${(weavingBaseWeight - effectiveNetWeightKg).toFixed(1)} KG)`}</span>
                                            <span>→</span>
                                            <span>Grey Fabric: <b className="text-blue-600 dark:text-blue-400">{reqGreyWeightKg.toLocaleString()} KG</b> {(totalFabricMeters > 0 || totalFabricYards > 0) && `(${reqWeavingQty.toLocaleString()} ${fabricBillingUnit})`}</span>
                                            <span>→</span>
                                            <span>Target Raw Yarn: <b className="text-emerald-600 dark:text-emerald-400 font-black">{reqYarnQty.toLocaleString()} KG</b></span>
                                        </div>
                                        <span className="text-[10px] font-sans font-bold text-muted-foreground uppercase tracking-wider">
                                            {weavingBaseStageId === "TARGET_OUTPUT" ? "Direct Flat Mode" : "Cascade Yield Mode"}
                                        </span>
                                    </div>
                                )}

                                {/* Dynamic Weaving Wastage Base Selector */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-blue-50/70 dark:bg-blue-950/30 rounded-xl border border-blue-200/80 dark:border-blue-800/50">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="text-xs sm:text-sm font-bold text-blue-900 dark:text-blue-200">
                                            Calculate Wastage From (Base):
                                        </label>
                                        <select
                                            value={weavingBaseStageId}
                                            onChange={(e) => setWeavingBaseStageId(e.target.value)}
                                            className="px-3 py-1.5 bg-card border border-blue-300 dark:border-blue-700 rounded-lg text-xs sm:text-sm font-semibold text-foreground outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
                                        >
                                            <option value="AUTO">AUTO: Previous Wet Process ({weavingBaseWeight.toLocaleString()} KG)</option>
                                            <option value="TARGET_OUTPUT">Target Finished Output ({effectiveNetWeightKg.toLocaleString()} KG)</option>
                                            {computedProcessingServices.map((svc) => (
                                                <option key={svc.id} value={svc.id}>
                                                    {svc.stageLabel} ({svc.grossQty.toLocaleString()} KG)
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="flex items-center gap-2 font-mono text-xs">
                                        <span className="text-muted-foreground">Base Weight: <b className="text-foreground">{weavingBaseWeight.toLocaleString()} KG</b></span>
                                        <span>→</span>
                                        <span className="text-blue-600 dark:text-blue-400 font-bold">Required Grey: <b>{reqGreyWeightKg.toLocaleString()} KG</b> {(totalFabricMeters > 0 || totalFabricYards > 0) && `(${reqWeavingQty.toLocaleString()} ${fabricBillingUnit})`}</span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-bold text-foreground block">
                                            Execution Mode
                                        </label>
                                        <div className="grid grid-cols-2 gap-1.5 p-1 bg-background border border-border rounded-xl h-[44px]">
                                            <button
                                                type="button"
                                                onClick={() => setWeavingMode("IN_HOUSE")}
                                                className={cn("py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-all", weavingMode === "IN_HOUSE" ? "bg-card text-blue-600 dark:text-blue-400 shadow-sm font-black" : "text-slate-500")}
                                            >
                                                In-House
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setWeavingMode("OUT_HOUSE")}
                                                className={cn("py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-all", weavingMode === "OUT_HOUSE" ? "bg-card text-blue-600 dark:text-blue-400 shadow-sm font-black" : "text-slate-500")}
                                            >
                                                Out-House
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-sm font-bold text-foreground block">
                                            Fabric Wastage %
                                        </label>
                                        <input
                                            type="number"
                                            value={weavingWastage}
                                            onChange={(e) => setWeavingWastage(parseFloat(e.target.value) || 0)}
                                            className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-mono font-bold text-foreground text-right outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-sm font-bold text-foreground block flex items-center justify-between">
                                            <span>Required Fabric ({fabricBillingUnit})</span>
                                            {fabricBillingUnit === "MTR" && (
                                                <span className="text-xs text-muted-foreground font-mono font-medium">
                                                    Wt: {reqGreyWeightKg.toLocaleString()} KG
                                                </span>
                                            )}
                                        </label>
                                        <div className="px-4 py-2.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 flex items-center justify-between h-[44px]">
                                            <span className="text-xs sm:text-sm font-medium text-blue-600 dark:text-blue-400">Target WIP</span>
                                            <span className="text-base font-black font-mono text-blue-700 dark:text-blue-300">
                                                {reqWeavingQty.toLocaleString()} {fabricBillingUnit}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* If Out-House */}
                                {weavingMode === "OUT_HOUSE" && (
                                    <div className={cn(
                                        "space-y-4 pt-3 border-t border-border/60",
                                        lockedWeavingAccrualNo && "opacity-80 pointer-events-none select-none"
                                    )}>
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <label className="text-sm font-bold text-foreground flex items-center gap-2">
                                                <span>Out-House {fabricProcessType} Billing Mode</span>
                                                {lockedWeavingAccrualNo && (
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                                        Settled ({lockedWeavingAccrualNo}) — Locked
                                                    </span>
                                                )}
                                            </label>
                                            <div className="flex bg-muted p-1 rounded-xl border border-border text-xs font-bold">
                                                <button
                                                    type="button"
                                                    onClick={() => setOutHouseFabricMode("VENDOR_BILL")}
                                                    className={cn("px-3 py-1.5 rounded-lg transition-all", outHouseFabricMode === "VENDOR_BILL" ? "bg-card text-blue-600 dark:text-blue-400 shadow-sm font-black" : "text-slate-500 hover:text-slate-800 dark:hover:text-white")}
                                                >
                                                    Vendor Bill / GRN
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setOutHouseFabricMode("ACCRUAL")}
                                                    className={cn("px-3 py-1.5 rounded-lg transition-all", outHouseFabricMode === "ACCRUAL" ? "bg-amber-600 text-white shadow-sm font-black" : "text-slate-500 hover:text-slate-800 dark:hover:text-white")}
                                                >
                                                    Accrual / Estimate (No Bill Yet)
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setOutHouseFabricMode("MANUAL")}
                                                    className={cn("px-3 py-1.5 rounded-lg transition-all", outHouseFabricMode === "MANUAL" ? "bg-card text-foreground shadow-sm font-black" : "text-slate-500 hover:text-slate-800 dark:hover:text-white")}
                                                >
                                                    Internal / Manual Rate
                                                </button>
                                            </div>
                                        </div>

                                        {outHouseFabricMode === "VENDOR_BILL" && (
                                            <div className="space-y-2">
                                                <div className="flex flex-col sm:flex-row gap-2.5">
                                                    <div className="flex-1">
                                                        <Combobox
                                                            options={fabricProcessType === "WEAVING" ? weavingServiceOptions : knittingServiceOptions}
                                                            value={selectedWeavingServiceId}
                                                            onChange={(val) => {
                                                                setSelectedWeavingServiceId(val);
                                                                const svc = unconsumedServices.find(s => s.id === val);
                                                                if (svc) setWeavingServiceQty(Math.min(svc.unconsumedQty, reqWeavingQty).toString());
                                                            }}
                                                            placeholder={`Select ${fabricProcessType} Vendor Bill...`}
                                                            className="w-full text-sm font-semibold"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setServiceModalTarget("WEAVING_KNITTING");
                                                            setServiceModalTypeFilter(fabricProcessType);
                                                            setServiceModalSearch("");
                                                            setIsServiceModalOpen(true);
                                                        }}
                                                        className="px-4 py-2.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-700 dark:text-blue-300 text-sm font-bold flex items-center gap-1.5 shrink-0 h-[44px]"
                                                    >
                                                        <Search size={15} /> Browse Bills
                                                    </button>
                                                </div>
                                                {selectedWeavingServiceId && (() => {
                                                    const s = unconsumedServices.find(item => item.id === selectedWeavingServiceId);
                                                    const prod = products.find(p => p.id === s?.productId);
                                                    const hs = s?.hsCode || prod?.hsCode;
                                                    if (!s) return null;
                                                    return (
                                                        <div className="flex flex-wrap items-center gap-2.5 px-3.5 py-2 bg-blue-500/5 dark:bg-blue-950/20 rounded-lg border border-blue-500/15 text-sm">
                                                            <span className="font-bold text-foreground">{s.supplierName}</span>
                                                            <span className="text-muted-foreground font-mono">({s.invoiceNo})</span>
                                                            {hs && (
                                                                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/25 font-mono font-bold text-xs">
                                                                    HS {hs}
                                                                </span>
                                                            )}
                                                            <span className="ml-auto text-emerald-600 dark:text-emerald-400 font-bold font-mono">
                                                                Available: {Number(s.unconsumedQty).toLocaleString()} {s.unit}
                                                            </span>
                                                        </div>
                                                    );
                                                })()}
                                            </div>
                                        )}

                                        {outHouseFabricMode === "ACCRUAL" && (
                                            <div className="p-4 bg-amber-500/5 dark:bg-amber-500/10 rounded-2xl border border-amber-500/20 space-y-3">
                                                <div className="px-3.5 py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center justify-between">
                                                    <span>Accrual Liability (Credits Accrued Expenses; offset partially or fully in Purchase Invoice later)</span>
                                                    <span className="font-mono font-bold">Stage: GREY</span>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-bold text-slate-600 dark:text-muted-foreground">
                                                            Process / Service Product <span className="text-rose-500">*</span>
                                                        </label>
                                                        <Combobox
                                                            options={serviceProductOptions}
                                                            value={outHouseFabricProductId}
                                                            onChange={(val) => setOutHouseFabricProductId(val)}
                                                            placeholder={`Select ${fabricProcessType} Service...`}
                                                            className="w-full text-sm font-semibold"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <div className="flex items-center justify-between">
                                                            <label className="text-xs font-bold text-slate-600 dark:text-muted-foreground">
                                                                Weaver / Knitter Vendor / Account
                                                            </label>
                                                            <button
                                                                type="button"
                                                                onClick={() => openAddSupplierModal((id) => setOutHouseFabricSupplierId(id))}
                                                                className="text-[11px] font-bold text-primary hover:underline flex items-center gap-0.5"
                                                            >
                                                                <Plus size={11} /> New Supplier
                                                            </button>
                                                        </div>
                                                        <Combobox
                                                            options={partyAndAccountOptions}
                                                            value={outHouseFabricSupplierId}
                                                            onChange={(val) => setOutHouseFabricSupplierId(val)}
                                                            placeholder="Select Vendor / Supplier..."
                                                            searchPlaceholder="Search vendor or COA account..."
                                                            className="w-full text-sm font-semibold"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-bold text-slate-600 dark:text-muted-foreground">
                                                            Billing Qty ({fabricBillingUnit}) <span className="text-rose-500">*</span>
                                                        </label>
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            value={weavingServiceQty || reqWeavingQty}
                                                            onChange={(e) => setWeavingServiceQty(e.target.value)}
                                                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm font-mono font-bold text-right outline-none focus:ring-1 focus:ring-amber-500 h-[44px]"
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label className="text-xs font-bold text-slate-600 dark:text-muted-foreground">
                                                            Rate (PKR / {fabricBillingUnit}) <span className="text-rose-500">*</span>
                                                        </label>
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            placeholder="0.00"
                                                            value={outHouseFabricRate}
                                                            onChange={(e) => setOutHouseFabricRate(e.target.value)}
                                                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm font-mono font-bold text-right outline-none focus:ring-1 focus:ring-amber-500 h-[44px]"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Weaver Bill Ref & Date */}
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-amber-500/15">
                                                    <div>
                                                        <label className="text-[11px] font-bold text-slate-600 dark:text-muted-foreground">
                                                            Weaver Bill / Challan Ref <span className="text-muted-foreground font-normal">(Optional Note)</span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            placeholder="e.g. WV-4401 or Challan # 90"
                                                            value={outHouseFabricBillRef}
                                                            onChange={(e) => setOutHouseFabricBillRef(e.target.value)}
                                                            className="w-full px-3 py-1.5 mt-1 bg-card border border-border rounded-lg text-xs font-medium outline-none focus:ring-1 focus:ring-amber-500"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="text-[11px] font-bold text-slate-600 dark:text-muted-foreground">
                                                            Bill Date <span className="text-muted-foreground font-normal">(Optional)</span>
                                                        </label>
                                                        <input
                                                            type="date"
                                                            value={outHouseFabricBillDate}
                                                            onChange={(e) => setOutHouseFabricBillDate(e.target.value)}
                                                            className="w-full px-3 py-1.5 mt-1 bg-card border border-border rounded-lg text-xs font-medium outline-none focus:ring-1 focus:ring-amber-500"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        {outHouseFabricMode === "MANUAL" && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold text-slate-600 dark:text-muted-foreground">
                                                        Manual / Estimated Rate (PKR / {fabricBillingUnit})
                                                    </label>
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        placeholder="0.00"
                                                        value={outHouseFabricManualRate}
                                                        onChange={(e) => setOutHouseFabricManualRate(e.target.value)}
                                                        className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm font-mono font-bold text-right outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <label className="text-xs font-bold text-slate-600 dark:text-muted-foreground">
                                                        Estimated Making Cost
                                                    </label>
                                                    <div className="px-4 py-2.5 rounded-xl bg-background border border-border flex items-center justify-between h-[44px]">
                                                        <span className="text-xs text-muted-foreground">Total</span>
                                                        <span className="text-base font-black font-mono text-foreground">
                                                            Rs. {fabricMakingCostTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* If In-House */}
                                {weavingMode === "IN_HOUSE" && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 pt-2 border-t border-border/60">
                                        <div className="space-y-1.5">
                                            <label className="text-sm font-bold text-foreground block">
                                                In-House Rate (PKR / {fabricBillingUnit})
                                            </label>
                                            <input
                                                type="number"
                                                placeholder="0.00"
                                                value={inHouseWeavingRate}
                                                onChange={(e) => setInHouseWeavingRate(e.target.value)}
                                                className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-mono font-bold text-foreground text-right outline-none focus:ring-1 focus:ring-primary/30 h-[44px]"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-sm font-bold text-foreground block">
                                                Total Fabric Making Cost
                                            </label>
                                            <div className="px-4 py-2.5 rounded-xl bg-background border border-border flex items-center justify-between h-[44px]">
                                                <span className="text-sm text-muted-foreground">Total</span>
                                                <span className="text-base font-black font-mono text-foreground">
                                                    Rs. {fabricMakingCostTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* SECTION 4: RAW YARN ALLOCATION */}
                        {executionMode !== "GREY_TO_FINISH" ? (
                            <div className="p-6 sm:p-7 bg-card rounded-2xl border border-border shadow-sm space-y-4">
                                {/* Header */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-border/60">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-base shrink-0">
                                            4
                                        </div>
                                        <div>
                                            <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-foreground">
                                                Raw Yarn Consumption (Physical Stock)
                                            </h2>
                                            <p className="text-xs sm:text-sm text-muted-foreground">Allocate raw yarn from warehouse lots or opening inventory.</p>
                                        </div>
                                    </div>

                                    {/* Coverage Status Badge */}
                                    <div className={cn(
                                        "px-4 py-2 rounded-xl text-xs sm:text-sm font-black font-mono border flex items-center gap-2 self-start sm:self-auto shadow-sm",
                                        isYarnCovered 
                                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25" 
                                            : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                                    )}>
                                        <span className={cn("w-2 h-2 rounded-full", isYarnCovered ? "bg-emerald-500" : "bg-amber-500 animate-pulse")} />
                                        {isYarnCovered ? "Allocation Covered ✓" : `Shortfall: ${yarnShortfall.toLocaleString()} KG`}
                                    </div>
                                </div>

                                {/* Dynamic Wastage Base & Calculation Dashboard Bar */}
                                <div className="p-3.5 sm:p-4 bg-emerald-50/60 dark:bg-emerald-950/20 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                                    <div className="flex flex-wrap items-center gap-3">
                                        <div className="flex items-center gap-2">
                                            <label className="text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-200 shrink-0">
                                                Calculate Wastage From:
                                            </label>
                                            <select
                                                value={yarnBaseStageId}
                                                onChange={(e) => setYarnBaseStageId(e.target.value)}
                                                className="px-3 py-1.5 bg-card border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs sm:text-sm font-bold text-foreground outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm cursor-pointer"
                                            >
                                                <option value="WEAVING">Fabric Making / Grey Fabric ({reqGreyWeightKg.toLocaleString()} KG)</option>
                                                {computedProcessingServices.map((svc) => (
                                                    <option key={svc.id} value={svc.id}>
                                                        {svc.stageLabel} ({svc.grossQty.toLocaleString()} KG)
                                                    </option>
                                                ))}
                                                <option value="TARGET_OUTPUT">Target Finished Output ({effectiveNetWeightKg.toLocaleString()} KG)</option>
                                            </select>
                                        </div>

                                        <div className="flex items-center gap-2 bg-card px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 shadow-sm">
                                            <label className="text-xs font-bold text-slate-600 dark:text-muted-foreground">Yarn Wastage:</label>
                                            <input
                                                type="number"
                                                step="any"
                                                value={yarnWastage}
                                                onChange={(e) => {
                                                    const newW = parseFloat(e.target.value) || 0;
                                                    setMatchCardWastage(false);
                                                    setYarnWastage(newW);
                                                    if (yarnBaseWeight > 0 && yarnInputs.length === 1) {
                                                        const newTargetQty = newW > 0 && newW < 100
                                                            ? Math.round((yarnBaseWeight / ((100 - newW) / 100)) * 100) / 100
                                                            : yarnBaseWeight;
                                                        setYarnInputs(prev => prev.map((row, i) => i === 0 ? { ...row, quantity: newTargetQty.toString() } : row));
                                                    }
                                                }}
                                                className="w-14 text-right font-mono font-bold text-sm bg-transparent outline-none text-foreground"
                                            />
                                            <span className="text-xs font-bold text-muted-foreground">%</span>
                                        </div>

                                        {cardWastageMeta && (
                                            <button
                                                type="button"
                                                onClick={() => setMatchCardWastage(prev => !prev)}
                                                className={cn(
                                                    "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer",
                                                    cardWastageMeta.upstreamExceedsCard
                                                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                                        : matchCardWastage
                                                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                                            : "bg-card text-muted-foreground border-border hover:text-foreground"
                                                )}
                                                title="Auto-balance Yarn Wastage so Processing + Weaving + Yarn equals EFS Card total wastage"
                                            >
                                                <ShieldCheck size={13} />
                                                {cardWastageMeta.upstreamExceedsCard
                                                    ? `Upstream (${cardWastageMeta.upstreamWastPct}%) > Card (${cardWastageMeta.cardTotalWastPct}%)`
                                                    : matchCardWastage
                                                        ? `Matched Card ${cardWastageMeta.cardTotalWastPct}% (Split: ${cardWastageMeta.upstreamWastPct}% + ${cardWastageMeta.remainingYarnWastPct}%)`
                                                        : `Match Card (${cardWastageMeta.cardTotalWastPct}%)`}
                                            </button>
                                        )}
                                    </div>

                                    {/* Live Reverse Metrics Pill */}
                                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono bg-card/90 px-3.5 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 shadow-sm">
                                        <span className="text-muted-foreground">Base: <b className="text-foreground">{yarnBaseWeight.toLocaleString()} KG</b></span>
                                        <span className="text-muted-foreground">→</span>
                                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">Target Yarn: <b>{reqYarnQty.toLocaleString()} KG</b></span>
                                        <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>
                                        <span className="text-muted-foreground font-sans">
                                            Allocated: <b className="font-mono">{totalYarnAllocated.toLocaleString()} KG</b>
                                        </span>
                                    </div>
                                </div>

                                {/* Table Header for Yarn Rows (Pixel-Perfect 12-Column Alignment) */}
                                <div className="hidden lg:grid grid-cols-12 gap-3 px-4 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    <div className="col-span-5">Yarn Product & Lot Selection</div>
                                    <div className="col-span-2 text-right">Consumed Qty</div>
                                    <div className="col-span-2 text-right">Cost Rate (PKR)</div>
                                    <div className="col-span-2 text-right">Line Total</div>
                                    <div className="col-span-1 text-center">Action</div>
                                </div>

                                {/* Dynamic Yarn Rows */}
                                <div className="space-y-3">
                                    {yarnInputs.map((row, idx) => {
                                        const rowTotal = (parseFloat(row.quantity) || 0) * (parseFloat(row.costRate) || 0);
                                        const isAccrual = row.mode === "ACCRUAL";
                                        const isYarnRowLocked = Boolean(row.lockedAccrualNo);
                                        return (
                                            <div key={idx} className={cn(
                                                "p-3.5 bg-slate-50/70 dark:bg-slate-800/40 rounded-2xl border transition-colors space-y-2.5",
                                                isYarnRowLocked ? "border-amber-500/40 opacity-80 pointer-events-none select-none" : "border-border/80 hover:border-slate-300 dark:hover:border-slate-600"
                                            )}>
                                                {/* Row Mode Selector: Physical Stock vs Accrual */}
                                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70 dark:border-slate-700/60">
                                                    {isYarnRowLocked && (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                                            Settled ({row.lockedAccrualNo}) — Locked
                                                        </span>
                                                    )}
                                                    <div className="flex items-center gap-1 bg-slate-200/60 dark:bg-slate-700/50 p-0.5 rounded-lg text-xs font-bold">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const next = [...yarnInputs];
                                                                next[idx].mode = "STOCK";
                                                                if (next[idx].lotNumber === "ACCRUAL-UNBILLED") {
                                                                    next[idx].lotNumber = "";
                                                                }
                                                                setYarnInputs(next);
                                                            }}
                                                            className={cn(
                                                                "px-2.5 py-1 rounded-md transition-all",
                                                                !isAccrual
                                                                    ? "bg-card text-emerald-700 dark:text-emerald-400 shadow-sm font-black"
                                                                    : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
                                                            )}
                                                        >
                                                            Physical Stock / Lots
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const next = [...yarnInputs];
                                                                const wasStock = next[idx].mode === "STOCK";
                                                                next[idx].mode = "ACCRUAL";
                                                                if (wasStock) {
                                                                    next[idx].productId = "";
                                                                    next[idx].purchaseInvoiceItemId = undefined;
                                                                    next[idx].lotNumber = "ACCRUAL-UNBILLED";
                                                                    next[idx].isEFS = false;
                                                                }
                                                                if (!next[idx].quantity && yarnShortfall > 0) {
                                                                    next[idx].quantity = yarnShortfall.toString();
                                                                }
                                                                setYarnInputs(next);
                                                            }}
                                                            className={cn(
                                                                "px-2.5 py-1 rounded-md transition-all",
                                                                isAccrual
                                                                    ? "bg-amber-600 text-white shadow-sm font-black"
                                                                    : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
                                                            )}
                                                        >
                                                            Accrual / Unbilled Yarn (Bill Pending)
                                                        </button>
                                                    </div>

                                                    {isAccrual && (
                                                        <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                                                            Accrual Liability (Credits Accrued Liabilities; offset via FIFO in Purchase Invoice)
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="grid grid-cols-12 gap-3 items-center">
                                                    {/* Yarn Selection & Browse Lots or Accrual Product & Supplier */}
                                                    {!isAccrual ? (
                                                        <div className="col-span-12 lg:col-span-5 flex items-center gap-2">
                                                            <div className="flex-1 min-w-0">
                                                                <Combobox
                                                                    options={yarnOptions}
                                                                    value={row.purchaseInvoiceItemId ? `LOT|${row.purchaseInvoiceItemId}|${row.productId}|${row.costRate}|${row.isEFS}|${row.lotNumber}` : (row.productId ? `PROD|${row.productId}|${row.isEFS}` : "")}
                                                                    onChange={(val) => handleYarnProductChange(idx, val)}
                                                                    placeholder="Select Yarn Lot or Item..."
                                                                    className="w-full text-sm font-semibold"
                                                                />
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setActiveYarnRowIndex(idx);
                                                                    setYarnModalSearch("");
                                                                    setYarnModalFilter("ALL");
                                                                    setIsYarnModalOpen(true);
                                                                }}
                                                                className="px-3 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/25 text-primary text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shrink-0 h-[44px] whitespace-nowrap shadow-sm transition-all"
                                                                title="Browse all available Yarn stock & lots"
                                                             >
                                                                <Search size={15} />
                                                                <span>Browse</span>
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <div className="col-span-12 sm:col-span-6 lg:col-span-3">
                                                                <Combobox
                                                                    options={yarnAccrualProductOptions}
                                                                    value={row.productId}
                                                                    onChange={(val) => handleYarnProductChange(idx, val)}
                                                                    placeholder="Yarn Product (Optional - Settle Later)..."
                                                                    searchPlaceholder="Search yarn or leave blank..."
                                                                    clearable={true}
                                                                    className="w-full text-sm font-semibold"
                                                                />
                                                            </div>
                                                            <div className="col-span-12 sm:col-span-6 lg:col-span-2">
                                                                <Combobox
                                                                    options={partyAndAccountOptions}
                                                                    value={row.supplierId || ""}
                                                                    onChange={(val) => {
                                                                        const next = [...yarnInputs];
                                                                        next[idx].supplierId = val;
                                                                        setYarnInputs(next);
                                                                    }}
                                                                    placeholder="Yarn Supplier / Account..."
                                                                    searchPlaceholder="Search vendor or COA account..."
                                                                    clearable={true}
                                                                    className="w-full text-sm font-semibold"
                                                                />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openAddSupplierModal((id) => {
                                                                        const next = [...yarnInputs];
                                                                        next[idx].supplierId = id;
                                                                        setYarnInputs(next);
                                                                    })}
                                                                    className="text-[10px] font-bold text-primary hover:underline flex items-center gap-0.5 mt-1"
                                                                >
                                                                    <Plus size={10} /> New Supplier
                                                                </button>
                                                            </div>
                                                        </>
                                                    )}

                                                    {/* Consumed Quantity */}
                                                    <div className="col-span-6 sm:col-span-3 lg:col-span-2">
                                                        <div className="relative">
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                placeholder="0.00"
                                                                value={row.quantity}
                                                                onChange={(e) => {
                                                                    const next = [...yarnInputs];
                                                                    next[idx].quantity = e.target.value;
                                                                    setYarnInputs(next);
                                                                }}
                                                                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm sm:text-base font-mono font-bold text-right outline-none focus:ring-2 focus:ring-emerald-500 h-[44px] pr-10"
                                                            />
                                                            <span className="absolute right-3 top-3 text-xs font-bold text-muted-foreground">KG</span>
                                                        </div>
                                                    </div>

                                                    {/* Cost Rate */}
                                                    <div className="col-span-6 sm:col-span-3 lg:col-span-2">
                                                        <div className="relative">
                                                            <span className="absolute left-3 top-3 text-xs font-bold text-muted-foreground">Rs.</span>
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                placeholder="0.00"
                                                                value={row.costRate}
                                                                onChange={(e) => {
                                                                    const next = [...yarnInputs];
                                                                    next[idx].costRate = e.target.value;
                                                                    setYarnInputs(next);
                                                                }}
                                                                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm sm:text-base font-mono font-bold text-right outline-none focus:ring-2 focus:ring-emerald-500 h-[44px] pl-9"
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Line Total */}
                                                    <div className="col-span-10 sm:col-span-5 lg:col-span-2 px-3.5 py-2.5 bg-card rounded-xl border border-border font-mono text-sm sm:text-base font-black text-emerald-600 dark:text-emerald-400 h-[44px] flex items-center justify-end shadow-sm">
                                                        Rs. {rowTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </div>

                                                    {/* Action Button */}
                                                    <div className="col-span-2 sm:col-span-1 lg:col-span-1 flex items-center justify-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => removeYarnRow(idx)}
                                                            disabled={yarnInputs.length <= 1}
                                                            className="p-2.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-all disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                                                            title="Remove yarn row"
                                                        >
                                                            <Trash2 size={18} />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Accrual Bill Ref & Date for Yarn */}
                                                {isAccrual && (
                                                    <div className="mt-2.5 pt-2 border-t border-dashed border-amber-200 dark:border-amber-800/60 flex flex-wrap items-center gap-3 text-xs">
                                                        <span className="font-bold text-amber-700 dark:text-amber-400 text-[11px] uppercase tracking-wider">Accrual Bill Ref:</span>
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-muted-foreground text-[11px]">Bill / Inv #:</span>
                                                            <input
                                                                type="text"
                                                                placeholder="e.g. YARN-901 or DC # 400"
                                                                value={row.billRef || ""}
                                                                onChange={(e) => {
                                                                    const next = [...yarnInputs];
                                                                    next[idx].billRef = e.target.value;
                                                                    setYarnInputs(next);
                                                                }}
                                                                className="px-2.5 py-1 bg-card border border-border rounded-lg text-xs font-mono font-medium w-40 outline-none focus:ring-1 focus:ring-amber-500"
                                                            />
                                                        </div>
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="text-muted-foreground text-[11px]">Bill Date:</span>
                                                            <input
                                                                type="date"
                                                                value={row.billDate || ""}
                                                                onChange={(e) => {
                                                                    const next = [...yarnInputs];
                                                                    next[idx].billDate = e.target.value;
                                                                    setYarnInputs(next);
                                                                }}
                                                                className="px-2.5 py-1 bg-card border border-border rounded-lg text-xs font-medium w-36 outline-none focus:ring-1 focus:ring-amber-500"
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                <button
                                    type="button"
                                    onClick={addYarnRow}
                                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground rounded-xl text-sm font-bold flex items-center gap-1.5 transition-colors"
                                >
                                    <Plus size={16} /> Add Yarn Row
                                </button>
                            </div>
                        ) : (
                            /* SECTION 4 ALT: GREY FABRIC INPUT (MODE 3) */
                            <div className="p-6 sm:p-7 bg-card rounded-2xl border border-border shadow-sm space-y-4">
                                <div className="flex items-center gap-3 pb-3.5 border-b border-border/60">
                                    <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-base">
                                        4
                                    </div>
                                    <div>
                                        <h2 className="text-base font-black uppercase tracking-wider text-foreground">
                                            Grey Fabric Input (Direct Thaan)
                                        </h2>
                                        <p className="text-sm text-muted-foreground">Select consumed grey fabric from warehouse inventory.</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-bold text-foreground block">Grey Fabric Item *</label>
                                        <Combobox
                                            options={greyOptions}
                                            value={greyInputProductId}
                                            onChange={(val) => {
                                                setGreyInputProductId(val);
                                                const rateKey = `${val}-GREY-STD`;
                                                const matched = stockRates[rateKey];
                                                if (matched) setGreyInputCostRate(matched.rate.toFixed(2));
                                            }}
                                            placeholder="Select Grey Fabric..."
                                            className="w-full text-sm font-semibold"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-bold text-foreground block">Quantity (KG) *</label>
                                        <input
                                            type="number"
                                            placeholder="0.00"
                                            value={greyInputQty}
                                            onChange={(e) => setGreyInputQty(e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-mono font-bold text-right h-[44px]"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-sm font-bold text-foreground block">Cost Rate (PKR)</label>
                                        <input
                                            type="number"
                                            placeholder="0.00"
                                            value={greyInputCostRate}
                                            onChange={(e) => setGreyInputCostRate(e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-background border border-border rounded-xl text-sm font-mono font-bold text-right h-[44px]"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* SECTION 5: FULL-WIDTH BATCH COST SUMMARY & EXECUTION ACTION */}
                        <div className="p-6 sm:p-8 bg-card rounded-3xl border border-border shadow-md space-y-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-border/60 gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-black">
                                        <Calculator size={22} />
                                    </div>
                                    <div>
                                        <h3 className="text-lg sm:text-xl font-black uppercase tracking-wider text-foreground">
                                            Batch Cost Summary & Execution
                                        </h3>
                                        <p className="text-xs sm:text-sm font-medium text-muted-foreground">
                                            Realtime production costing breakdown before posting execution to General Ledger and Inventory.
                                        </p>
                                    </div>
                                </div>
                                <span className="text-xs font-black uppercase tracking-wider text-primary bg-primary/10 border border-primary/25 px-3.5 py-1.5 rounded-full self-start sm:self-auto">
                                    Live Cost Valuation
                                </span>
                            </div>

                            {/* Cost Breakdown Cards (Full Width Grid) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                                {/* Card 1: Yarn / Grey Cost */}
                                <div className="p-5 rounded-2xl bg-primary/[0.06] border border-primary/20 space-y-1">
                                    <span className="text-xs font-bold text-primary uppercase tracking-wider block">
                                        1. Raw Material / Yarn
                                    </span>
                                    <span className="text-2xl font-black font-mono text-foreground block">
                                        Rs. {yarnCostTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                    <span className="text-xs text-muted-foreground">Stage 3 physical warehouse stock</span>
                                </div>

                                {/* Card 2: Fabric Making */}
                                {executionMode !== "GREY_TO_FINISH" ? (
                                    <div className="p-5 rounded-2xl bg-sky-500/[0.06] border border-sky-500/20 space-y-1">
                                        <span className="text-xs font-bold text-sky-700 dark:text-sky-400 uppercase tracking-wider block">
                                            2. {fabricProcessType} Making
                                        </span>
                                        <span className="text-2xl font-black font-mono text-sky-600 dark:text-sky-400 block">
                                            Rs. {fabricMakingCostTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </span>
                                        <span className="text-xs text-muted-foreground">{weavingMode === "IN_HOUSE" ? "In-House Rate Overhead" : "Vendor / Accrual"}</span>
                                    </div>
                                ) : (
                                    <div className="p-5 rounded-2xl bg-muted/35 border border-border space-y-1">
                                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                                            2. Fabric Making
                                        </span>
                                        <span className="text-2xl font-black font-mono text-muted-foreground block">
                                            -
                                        </span>
                                        <span className="text-xs text-muted-foreground">Direct Grey Fabric Input</span>
                                    </div>
                                )}

                                {/* Card 3: Wet Processing Services */}
                                <div className="p-5 rounded-2xl bg-amber-500/[0.06] border border-amber-500/20 space-y-1">
                                    <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block">
                                        3. Processing Services
                                    </span>
                                    <span className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400 block">
                                        Rs. {processingCostTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                    <span className="text-xs text-muted-foreground">Dyeing, printing &amp; finishing</span>
                                </div>

                                {/* Card 4: TOTAL BATCH COST */}
                                <div className="p-5 rounded-2xl bg-emerald-500/[0.09] border border-emerald-500/30 space-y-1 shadow-sm">
                                    <span className="text-xs font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">
                                        Total Batch Cost
                                    </span>
                                    <span className="text-2xl sm:text-3xl font-black font-mono text-emerald-600 dark:text-emerald-400 block">
                                        Rs. {totalBatchCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                    <span className="text-xs text-emerald-600/80 dark:text-emerald-400/80 font-bold">Comprehensive Valuation</span>
                                </div>
                            </div>

                            {/* Unit Metrics Strip */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-muted/25 border border-border">
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground block">Effective Net Weight:</span>
                                    <span className="text-base sm:text-lg font-black font-mono text-foreground mt-0.5 block">
                                        {effectiveNetWeightKg.toLocaleString()} KG
                                    </span>
                                </div>
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground block">Output Units:</span>
                                    <span className="text-base sm:text-lg font-black font-mono text-foreground mt-0.5 block">
                                        {outputQuantity ? `${Number(outputQuantity).toLocaleString()} ${outputUnitCode}` : '-'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground block">Cost / KG:</span>
                                    <span className="text-base sm:text-lg font-black font-mono text-primary mt-0.5 block">
                                        Rs. {costPerKg.toFixed(2)}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground block">Cost / {outputUnitCode}:</span>
                                    <span className="text-base sm:text-lg font-black font-mono text-primary mt-0.5 block">
                                        Rs. {costPerUnit.toFixed(2)}
                                    </span>
                                </div>
                            </div>

                            {/* Full Width Action Buttons Row */}
                            <div className="flex flex-col sm:flex-row items-center gap-4 pt-2 border-t border-border/60">
                                <button
                                    type="button"
                                    onClick={() => router.push(editId ? `/finance/production/execution/${editId}` : "/finance/production/execution")}
                                    className="w-full sm:w-auto px-8 py-4 bg-muted/60 hover:bg-muted border border-border text-foreground font-bold text-base rounded-2xl transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSubmit}
                                    disabled={submitting}
                                    className="flex-1 w-full py-4 px-8 bg-primary hover:bg-primary/90 active:scale-[0.99] disabled:opacity-50 text-white font-black rounded-2xl shadow-xl shadow-sm text-lg flex items-center justify-center gap-3 transition-all cursor-pointer"
                                >
                                    {submitting ? (
                                        <>
                                            <Loader2 className="w-6 h-6 animate-spin" />
                                            <span>{editId ? "Updating Production Batch in ERP & GL..." : "Posting Production Batch to ERP & GL..."}</span>
                                        </>
                                    ) : (
                                        <>
                                            <Save size={22} />
                                            <span>{editId ? `Update Production Batch (${editBatchNo || 'Batch'})` : "Post Production Execution Batch (GL & Stock Ledger)"}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                </div>

            </div>
            {/* 1. YARN LOT SELECTION MODAL TABLE */}
            {isYarnModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
                    <div className={cn(
                        "bg-card border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200 transition-all",
                        yarnModalShowAccrualForm
                            ? "w-full max-w-4xl"
                            : "w-full max-w-[96vw] 2xl:max-w-[1650px] max-h-[90vh]"
                    )}>
                        {/* Modal Header */}
                        <div className="p-5 sm:p-6 border-b border-border/60 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                                    <Package size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-foreground uppercase tracking-wider">
                                        Select Yarn Lot (Invoices, GRN & Opening Stock)
                                    </h3>
                                    <p className="text-xs sm:text-sm text-muted-foreground">
                                        Allocate physical warehouse stock lots or record unbilled accrued yarn for this batch.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => { setIsYarnModalOpen(false); setYarnModalShowAccrualForm(false); setActiveYarnRowIndex(null); }}
                                className="p-2 text-muted-foreground hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        {/* Tab Switcher: Available Stock Lots vs Create Accrual */}
                        <div className="px-5 py-3 bg-slate-100/70 dark:bg-slate-800/60 border-b border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <div className="flex bg-card p-1 rounded-xl border border-border text-xs sm:text-sm font-bold w-full sm:w-auto shadow-sm">
                                <button
                                    type="button"
                                    onClick={() => setYarnModalShowAccrualForm(false)}
                                    className={cn(
                                        "flex-1 sm:flex-initial px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-2",
                                        !yarnModalShowAccrualForm
                                            ? "bg-primary text-primary-foreground shadow-sm font-black"
                                            : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                                    )}
                                >
                                    <Package size={16} /> 
                                    <span>Available Stock Lots ({filteredModalYarnLots.length})</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={openYarnModalAccrualForm}
                                    className={cn(
                                        "flex-1 sm:flex-initial px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-2",
                                        yarnModalShowAccrualForm
                                            ? "bg-amber-600 text-white shadow-sm font-black"
                                            : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                                    )}
                                >
                                    <Plus size={16} /> 
                                    <span>+ Create Accrual / Unbilled Yarn (No Bill in Stock)</span>
                                </button>
                            </div>

                            {!yarnModalShowAccrualForm && (
                                <span className="text-xs text-muted-foreground font-medium hidden sm:inline">
                                    If yarn bill/lot is not in stock, click &quot;+ Create Accrual&quot; to continue production without blocking.
                                </span>
                            )}
                        </div>

                        {yarnModalShowAccrualForm ? (
                            /* IN-MODAL YARN ACCRUAL FORM (MATCHING DYEING / FINISHING STYLE) */
                            <div className="p-6 sm:p-8 space-y-6">
                                <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-4 shadow-sm">
                                    <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                        <FileText size={22} />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h4 className="font-black text-sm sm:text-base text-foreground">Unbilled Raw Yarn Accrual Entry</h4>
                                            <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-black uppercase tracking-wider border border-amber-500/30">
                                                Cr. Account 2130 (Accrued Expenses)
                                            </span>
                                        </div>
                                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                            Record unbilled raw yarn when yarn has been consumed in production before receiving the supplier invoice. Physical warehouse stock will not be deducted, avoiding negative inventory. The liability is offset via FIFO upon entering the Purchase Invoice.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-foreground flex items-center justify-between">
                                            <span>Yarn Product / HS Code</span>
                                            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">Optional</span>
                                        </label>
                                        <Combobox
                                            options={yarnAccrualProductOptions}
                                            value={yarnModalAccrualProductId}
                                            onChange={(val) => setYarnModalAccrualProductId(val)}
                                            placeholder="[Optional] General / Unspecified Raw Yarn..."
                                            searchPlaceholder="Search yarn name, count or HS code..."
                                            className="w-full text-sm font-semibold"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <label className="text-sm font-bold text-foreground">
                                                Yarn Supplier / Credit Account
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => openAddSupplierModal((id) => setYarnModalAccrualSupplierId(id))}
                                                className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                                            >
                                                <Plus size={12} /> Add Supplier
                                            </button>
                                        </div>
                                        <Combobox
                                            options={partyAndAccountOptions}
                                            value={yarnModalAccrualSupplierId}
                                            onChange={(val) => setYarnModalAccrualSupplierId(val)}
                                            placeholder="Select Supplier or COA Account (Optional)..."
                                            searchPlaceholder="Search vendor or COA account..."
                                            className="w-full text-sm font-semibold"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-foreground flex items-center justify-between">
                                            <span>Consumed Quantity (KG) <span className="text-rose-500 font-black">*</span></span>
                                            <span className="text-xs text-muted-foreground font-bold">Must complete target weight</span>
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                step="any"
                                                value={yarnModalAccrualQty}
                                                onChange={(e) => setYarnModalAccrualQty(e.target.value)}
                                                placeholder="0.00"
                                                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-sm sm:text-base font-mono font-bold text-right outline-none focus:ring-2 focus:ring-amber-500 pr-12 h-[44px]"
                                            />
                                            <span className="absolute right-3.5 top-3 text-xs font-bold text-muted-foreground">KG</span>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-foreground flex items-center justify-between">
                                            <span>Estimated Cost Rate (PKR / KG)</span>
                                            <span className="text-xs text-muted-foreground font-medium">Optional</span>
                                        </label>
                                        <div className="relative">
                                            <span className="absolute left-3.5 top-3 text-xs font-bold text-muted-foreground">Rs.</span>
                                            <input
                                                type="number"
                                                step="any"
                                                value={yarnModalAccrualRate}
                                                onChange={(e) => setYarnModalAccrualRate(e.target.value)}
                                                placeholder="0.00"
                                                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-border bg-card text-sm sm:text-base font-mono font-bold text-right outline-none focus:ring-2 focus:ring-amber-500 h-[44px]"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Bill Ref & Date */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-4 rounded-xl bg-amber-500/5 dark:bg-amber-950/20 border border-amber-500/15">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-foreground">
                                            Supplier Bill / Invoice # <span className="text-muted-foreground font-normal">(Optional Note)</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={yarnModalAccrualBillRef}
                                            onChange={(e) => setYarnModalAccrualBillRef(e.target.value)}
                                            placeholder="e.g. YARN-INV-9901 or DC-880"
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-sm font-medium outline-none focus:ring-2 focus:ring-amber-500 h-[44px]"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-foreground">
                                            Bill Date <span className="text-muted-foreground font-normal">(Optional)</span>
                                        </label>
                                        <input
                                            type="date"
                                            value={yarnModalAccrualBillDate}
                                            onChange={(e) => setYarnModalAccrualBillDate(e.target.value)}
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-sm font-medium outline-none focus:ring-2 focus:ring-amber-500 h-[44px]"
                                        />
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Filter and Search Bar */}
                                <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 border-b border-border/60 flex flex-col sm:flex-row items-center justify-between gap-3">
                                    <div className="relative w-full sm:w-96">
                                        <Search size={18} className="absolute left-3.5 top-3 text-muted-foreground" />
                                        <input
                                            type="text"
                                            value={yarnModalSearch}
                                            onChange={(e) => setYarnModalSearch(e.target.value)}
                                            placeholder="Search yarn name, count, invoice, lot, HS code..."
                                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold outline-none focus:ring-2 focus:ring-primary/30"
                                        />
                                    </div>

                                    <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
                                        {(["ALL", "LOCAL", "IMPORT_EFS", "IMPORT_COMMERCIAL", "OPENING"] as const).map(flt => (
                                            <button
                                                key={flt}
                                                type="button"
                                                onClick={() => setYarnModalFilter(flt)}
                                                className={cn(
                                                    "px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap",
                                                    yarnModalFilter === flt
                                                        ? "bg-primary text-primary-foreground shadow-sm font-black"
                                                        : "bg-card border border-border text-slate-600 dark:text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                                                )}
                                            >
                                                {flt === "ALL" && "All Lots"}
                                                {flt === "LOCAL" && "Local Stock"}
                                                {flt === "IMPORT_EFS" && "Import EFS"}
                                                {flt === "IMPORT_COMMERCIAL" && "Commercial Import"}
                                                {flt === "OPENING" && "Opening Stock"}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Table Area */}
                                <div className="overflow-y-auto flex-1 p-4">
                                    {filteredModalYarnLots.length === 0 ? (
                                        <div className="text-center py-20 space-y-2">
                                            <Package size={42} className="mx-auto text-muted-foreground/50" />
                                            <p className="text-base font-bold text-slate-500">No matching yarn lots found in stock.</p>
                                            <p className="text-xs sm:text-sm text-muted-foreground">Click &quot;+ Create Accrual&quot; above to record an unbilled yarn consumption.</p>
                                        </div>
                                    ) : (
                                        <div className="border border-border rounded-2xl overflow-hidden shadow-sm">
                                            <table className="w-full text-left border-collapse text-sm">
                                                <thead className="bg-muted/80 text-muted-foreground font-black uppercase tracking-wider text-xs">
                                                    <tr>
                                                        <th className="py-3.5 px-4">Yarn Product</th>
                                                        <th className="py-3.5 px-3">Origin / Scheme</th>
                                                        <th className="py-3.5 px-3">Reference / Source</th>
                                                        <th className="py-3.5 px-3">Date</th>
                                                        <th className="py-3.5 px-3 text-right">Available Qty</th>
                                                        <th className="py-3.5 px-3 text-right">Rate (PKR)</th>
                                                        <th className="py-3.5 px-3 text-right">Total Value</th>
                                                        <th className="py-3.5 px-4 text-center">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium text-sm">
                                                    {filteredModalYarnLots.map((lot, idx) => {
                                                        const prod = products.find(p => p.id === lot.productId);
                                                        const isEfs = Boolean(lot.isEFS || (lot.invoiceNo && lot.invoiceNo.includes("[EFS]")));
                                                        const isImport = lot.origin === "IMPORT" || isEfs || (lot.invoiceNo && lot.invoiceNo.includes("[IMPORT]"));
                                                        const totalVal = (Number(lot.qty) || 0) * (Number(lot.rate) || 0);

                                                        return (
                                                            <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                <td className="py-3.5 px-4">
                                                                    <div className="font-bold text-foreground text-sm">
                                                                        {prod?.name || lot.productName || 'Yarn'}
                                                                    </div>
                                                                    <div className="flex items-center gap-2 mt-1 font-mono text-xs text-muted-foreground">
                                                                        <span>{prod?.code || lot.productCode}</span>
                                                                        {(lot.hsCode || prod?.hsCode) && (
                                                                            <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-bold border border-primary/20">
                                                                                HS: {lot.hsCode || prod?.hsCode}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>

                                                                <td className="py-3.5 px-3">
                                                                    {isEfs ? (
                                                                        <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                                                                            IMPORT EFS
                                                                        </span>
                                                                    ) : isImport ? (
                                                                        <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                                                            COMMERCIAL IMPORT
                                                                        </span>
                                                                    ) : lot.isOpening ? (
                                                                        <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                                                            OPENING STOCK
                                                                        </span>
                                                                    ) : (
                                                                        <span className="px-2.5 py-1 rounded-lg text-xs font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                                            LOCAL STOCK
                                                                        </span>
                                                                    )}
                                                                </td>

                                                                <td className="py-3.5 px-3 font-mono font-bold text-foreground">
                                                                    <div className="text-sm">{lot.invoiceNo}</div>
                                                                    <div className="text-xs text-muted-foreground font-normal">{lot.supplierName}</div>
                                                                </td>

                                                                <td className="py-3.5 px-3 font-mono text-xs text-slate-500">
                                                                    {lot.date || '-'}
                                                                </td>

                                                                <td className="py-3.5 px-3 text-right font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                                                                    {Number(lot.qty).toLocaleString()} <span className="text-xs text-muted-foreground">{lot.unitName || 'KG'}</span>
                                                                </td>

                                                                <td className="py-3.5 px-3 text-right font-mono font-bold text-foreground text-sm">
                                                                    Rs. {Number(lot.rate).toFixed(2)}
                                                                </td>

                                                                <td className="py-3.5 px-3 text-right font-mono font-black text-primary text-sm">
                                                                    Rs. {totalVal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                                                </td>

                                                                <td className="py-3.5 px-4 text-center">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSelectYarnLotFromModal(lot)}
                                                                        className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs shadow-sm active:scale-95 transition-all"
                                                                    >
                                                                        Select Lot
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        {/* Modal Footer */}
                        <div className="p-4 border-t border-border/60 bg-muted/20 flex items-center justify-between text-xs sm:text-sm text-muted-foreground">
                            {yarnModalShowAccrualForm ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setYarnModalShowAccrualForm(false)}
                                        className="px-5 py-2.5 rounded-xl border border-border hover:bg-slate-100 dark:hover:bg-slate-800 text-muted-foreground font-bold transition-all text-xs sm:text-sm"
                                    >
                                        ← Back to Available Lots
                                    </button>
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => { setIsYarnModalOpen(false); setYarnModalShowAccrualForm(false); setActiveYarnRowIndex(null); }}
                                            className="px-5 py-2.5 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-white font-bold text-xs sm:text-sm transition-all"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleApplyYarnAccrualFromModal}
                                            disabled={!yarnModalAccrualQty || parseFloat(yarnModalAccrualQty) <= 0}
                                            className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-xs sm:text-sm shadow-md active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                                        >
                                            <CheckCircle2 size={16} /> Apply Accrual to Batch
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <span>Showing {filteredModalYarnLots.length} lot(s)</span>
                                    <button
                                        type="button"
                                        onClick={() => { setIsYarnModalOpen(false); setActiveYarnRowIndex(null); }}
                                        className="px-5 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-foreground font-bold transition-all text-xs sm:text-sm"
                                    >
                                        Close
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* 2. SERVICE BILL SELECTION MODAL TABLE */}
            {isServiceModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
                    <div className={cn(
                        "bg-card border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200 my-auto",
                        modalShowAccrualForm
                            ? "w-full max-w-4xl"
                            : "w-full max-w-[96vw] 2xl:max-w-[1650px] h-[88vh] max-h-[900px] min-h-[660px]"
                    )}>
                        {/* Modal Header */}
                        <div className="p-5 sm:p-6 border-b border-border/60 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                                    <FileText size={24} />
                                </div>
                                <div>
                                    <h3 className="text-xl sm:text-2xl font-black text-foreground uppercase tracking-wider">
                                        Select Service / Process Bill (Dyeing, Printing, Weaving, Knitting, GRN & Opening)
                                    </h3>
                                    <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                                        Choose available vendor service bill, GRN receipt or opening service to offset conversion costs.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsServiceModalOpen(false)}
                                className="p-2.5 text-muted-foreground hover:text-slate-600 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        {/* Tab Switcher: Available Bills vs Create Accrual */}
                        <div className="px-5 py-3 bg-slate-100/70 dark:bg-slate-800/60 border-b border-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <div className="flex bg-card p-1 rounded-xl border border-border text-xs sm:text-sm font-bold w-full sm:w-auto shadow-sm">
                                <button
                                    type="button"
                                    onClick={() => setModalShowAccrualForm(false)}
                                    className={cn(
                                        "flex-1 sm:flex-initial px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-2",
                                        !modalShowAccrualForm
                                            ? "bg-amber-600 text-white shadow-sm font-black"
                                            : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                                    )}
                                >
                                    <FileText size={16} /> 
                                    <span>Available Bills & GRN Stock ({filteredModalServices.length})</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={openModalAccrualForm}
                                    className={cn(
                                        "flex-1 sm:flex-initial px-4 py-2 rounded-lg transition-all flex items-center justify-center gap-2",
                                        modalShowAccrualForm
                                            ? "bg-amber-600 text-white shadow-sm font-black"
                                            : "text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-white"
                                    )}
                                >
                                    <Plus size={16} /> 
                                    <span>+ Create Accrual / Estimate (No Bill in Stock)</span>
                                </button>
                            </div>

                            {!modalShowAccrualForm && (
                                <span className="text-xs text-muted-foreground font-medium hidden sm:inline">
                                    If service bill is not in stock, click &quot;+ Create Accrual&quot; to record an unbilled conversion cost.
                                </span>
                            )}
                        </div>

                        {modalShowAccrualForm ? (
                            /* IN-MODAL ACCRUAL FORM (COMPACT, ELEGANT & BALANCED) */
                            <div className="p-6 sm:p-8 space-y-6">
                                <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-4 shadow-sm">
                                    <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                        <FileText size={22} />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h4 className="font-black text-sm sm:text-base text-foreground">Unbilled Service Accrual Entry</h4>
                                            <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono text-[11px] font-black uppercase tracking-wider border border-amber-500/30">
                                                Cr. Account 2130 (Accrued Expenses)
                                            </span>
                                        </div>
                                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                            Record unbilled conversion expenses when dyeing, printing, or weaving services have been executed in production prior to receiving the vendor invoice. Upon posting, the system automatically books <b>Dr WIP (1320)</b> and <b>Cr Accrued Expenses (2130)</b>, which will be reconciled once the vendor invoice is recorded.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                    <div className="space-y-2">
                                        <label className="text-sm font-bold text-foreground flex items-center justify-between">
                                            <span>Service / Process Product <span className="text-rose-500 font-black">*</span></span>
                                            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                                                {serviceProductOptions.length} Service(s) Available
                                            </span>
                                        </label>
                                        <Combobox
                                            options={serviceProductOptions}
                                            value={modalAccrualProductId}
                                            onChange={(val) => setModalAccrualProductId(val)}
                                            placeholder="Select Service (Dyeing, Printing, Weaving, etc)..."
                                            searchPlaceholder="Search service name or HS code..."
                                            className="w-full text-sm font-semibold"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <label className="text-sm font-bold text-foreground">
                                                Job Work Vendor / Credit Account
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => openAddSupplierModal((id) => setModalAccrualSupplierId(id))}
                                                className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                                            >
                                                <Plus size={12} /> Add Supplier
                                            </button>
                                        </div>
                                        <Combobox
                                            options={partyAndAccountOptions}
                                            value={modalAccrualSupplierId}
                                            onChange={(val) => setModalAccrualSupplierId(val)}
                                            placeholder="Select Vendor or Account (Optional)..."
                                            searchPlaceholder="Search vendor or COA account..."
                                            className="w-full text-sm font-semibold"
                                        />
                                    </div>
                                </div>

                                {modalAccrualProductId && (() => {
                                    const prod = serviceProducts.find(p => p.id === modalAccrualProductId) || products.find(p => p.id === modalAccrualProductId);
                                    if (!prod) return null;
                                    return (
                                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-muted/30/80 rounded-xl border border-border text-xs shadow-sm">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-bold text-foreground text-sm sm:text-base">{prod.name}</span>
                                                <span className="text-muted-foreground font-mono font-semibold">({prod.code})</span>
                                                {prod.hsCode && (
                                                    <span className="px-2.5 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/25 font-mono font-bold text-xs inline-flex items-center gap-1">
                                                        <span className="text-[10px] font-black opacity-75">HS</span>
                                                        {prod.hsCode}
                                                    </span>
                                                )}
                                                {prod.category?.name && (
                                                    <span className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 font-bold text-xs uppercase">
                                                        {prod.category.name}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-muted-foreground text-xs sm:text-sm font-medium">
                                                Billing Unit: <b className="font-mono text-foreground text-sm sm:text-base">{prod.baseUnit?.code || prod.Unit?.code || 'KG'}</b>
                                            </div>
                                        </div>
                                    );
                                })()}

                                {/* Base Stage Dropdown for In-Modal Accrual Calculation */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="font-bold text-amber-900 dark:text-amber-200">
                                            Calculate Wastage From (Base):
                                        </label>
                                        <select
                                            value={modalAccrualBaseStageId}
                                            onChange={(e) => handleModalBaseStageChange(e.target.value)}
                                            className="px-2.5 py-1.5 bg-card border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
                                        >
                                            <option value="AUTO">AUTO: Latest Stage ({getModalBaseWeight("AUTO").toLocaleString()} KG)</option>
                                            <option value="TARGET_OUTPUT">Target Finished Output ({effectiveNetWeightKg.toLocaleString()} KG)</option>
                                            {computedProcessingServices.map((svc) => (
                                                <option key={svc.id} value={svc.id}>
                                                    {svc.stageLabel} ({svc.grossQty.toLocaleString()} KG)
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="flex items-center gap-2 font-mono">
                                        <span className="text-muted-foreground">Base: <b className="text-foreground">{getModalBaseWeight(modalAccrualBaseStageId).toLocaleString()} KG</b></span>
                                        <span>→</span>
                                        <span className="text-amber-600 dark:text-amber-400 font-bold">Billing Qty: <b>{modalAccrualQty || '0'} KG</b></span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs sm:text-sm font-bold text-foreground">
                                            Wastage %
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            value={modalAccrualWastage}
                                            onChange={(e) => handleModalWastageChange(e.target.value)}
                                            placeholder="0"
                                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm sm:text-base font-mono font-bold text-right outline-none focus:ring-2 focus:ring-amber-500 h-[46px]"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs sm:text-sm font-bold text-foreground">
                                                Billing Qty <span className="text-rose-500 font-black">*</span>
                                            </label>
                                            {(parseFloat(modalAccrualWastage) || 0) > 0 && (
                                                <div className="flex items-center gap-1 text-[10px] font-mono">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const base = getModalBaseWeight(modalAccrualBaseStageId);
                                                            const w = parseFloat(modalAccrualWastage) || 0;
                                                            const gross = Math.round((base / ((100 - w) / 100)) * 100) / 100;
                                                            setModalAccrualQty(gross.toString());
                                                        }}
                                                        className="px-1.5 py-0.5 rounded bg-amber-600 text-white font-bold shadow-sm"
                                                        title="Recalculate Gross Qty"
                                                    >
                                                        Gross
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const base = getModalBaseWeight(modalAccrualBaseStageId);
                                                            setModalAccrualQty(base.toString());
                                                        }}
                                                        className="px-1.5 py-0.5 rounded bg-muted text-slate-600 dark:text-muted-foreground hover:bg-slate-200 font-bold"
                                                        title="Use Base Qty"
                                                    >
                                                        Net
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                        <input
                                            type="number"
                                            step="any"
                                            value={modalAccrualQty}
                                            onChange={(e) => setModalAccrualQty(e.target.value)}
                                            placeholder="0.00"
                                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm sm:text-base font-mono font-bold text-right outline-none focus:ring-2 focus:ring-amber-500 h-[46px]"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs sm:text-sm font-bold text-foreground">
                                            Estimated Rate (PKR) <span className="text-rose-500 font-black">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            step="any"
                                            value={modalAccrualRate}
                                            onChange={(e) => setModalAccrualRate(e.target.value)}
                                            placeholder="0.00"
                                            className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-sm sm:text-base font-mono font-bold text-right outline-none focus:ring-2 focus:ring-amber-500 h-[46px]"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs sm:text-sm font-bold text-foreground">
                                            Estimated Line Total
                                        </label>
                                        <div className="px-3.5 py-2.5 bg-gradient-to-br from-amber-500/15 to-amber-600/5 dark:from-amber-950/40 dark:to-slate-900 rounded-xl border border-amber-500/30 font-mono text-sm sm:text-base font-black text-amber-600 dark:text-amber-400 text-right h-[46px] flex items-center justify-end shadow-inner">
                                            Rs. {((parseFloat(modalAccrualQty) || 0) * (parseFloat(modalAccrualRate) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </div>
                                    </div>
                                </div>

                                {/* Bill Ref & Date for Service Accrual */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 p-4 rounded-xl bg-amber-500/5 dark:bg-amber-950/20 border border-amber-500/15">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-foreground">
                                            Supplier Bill / Invoice # <span className="text-muted-foreground font-normal">(Optional Note)</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={modalAccrualBillRef}
                                            onChange={(e) => setModalAccrualBillRef(e.target.value)}
                                            placeholder="e.g. DYE-INV-2041 or Challan # 789"
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-sm font-medium outline-none focus:ring-2 focus:ring-amber-500 h-[44px]"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-foreground">
                                            Bill Date <span className="text-muted-foreground font-normal">(Optional)</span>
                                        </label>
                                        <input
                                            type="date"
                                            value={modalAccrualBillDate}
                                            onChange={(e) => setModalAccrualBillDate(e.target.value)}
                                            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-sm font-medium outline-none focus:ring-2 focus:ring-amber-500 h-[44px]"
                                        />
                                    </div>
                                </div>

                                {/* GL Posting Preview */}
                                <div className="p-3.5 rounded-xl bg-muted/30/60 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-3 text-slate-600 dark:text-muted-foreground">
                                        <span>GL Debit: <b className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">1320 - Work-in-Progress (WIP)</b></span>
                                        <span>•</span>
                                        <span>GL Credit: <b className="font-mono text-amber-600 dark:text-amber-400 font-bold">2130 - Accrued Expenses</b></span>
                                    </div>
                                    <span className="text-muted-foreground font-medium">
                                        Offset Policy: <b>Unbilled (Pending PI Match)</b>
                                    </span>
                                </div>
                            </div>
                        ) : (
                            /* AVAILABLE BILLS & GRN VIEW */
                            <>
                                {/* Filter and Search Bar */}
                                <div className="p-4 bg-slate-50/70 dark:bg-slate-800/40 border-b border-border/60 flex flex-col sm:flex-row items-center justify-between gap-3">
                                    <div className="relative w-full sm:w-96">
                                        <Search size={18} className="absolute left-3.5 top-3 text-muted-foreground" />
                                        <input
                                            type="text"
                                            value={serviceModalSearch}
                                            onChange={(e) => setServiceModalSearch(e.target.value)}
                                            placeholder="Search supplier, bill #, GRN, HS Code, service name..."
                                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-sm font-semibold outline-none focus:ring-2 focus:ring-amber-500"
                                        />
                                    </div>

                                    <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
                                        {(["ALL", "WEAVING", "KNITTING", "DYEING", "PRINTING", "OTHER"] as const).map(flt => (
                                            <button
                                                key={flt}
                                                type="button"
                                                onClick={() => setServiceModalTypeFilter(flt)}
                                                className={cn(
                                                    "px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap",
                                                    serviceModalTypeFilter === flt
                                                        ? "bg-amber-600 text-white shadow-sm font-black"
                                                        : "bg-card border border-border text-slate-600 dark:text-muted-foreground hover:bg-slate-100 dark:hover:bg-slate-800"
                                                )}
                                            >
                                                {flt === "ALL" && "All Bills"}
                                                {flt === "WEAVING" && "Weaving"}
                                                {flt === "KNITTING" && "Knitting"}
                                                {flt === "DYEING" && "Dyeing"}
                                                {flt === "PRINTING" && "Printing"}
                                                {flt === "OTHER" && "Other"}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Table Area */}
                                <div className="overflow-y-auto flex-1 p-4">
                                    {filteredModalServices.length === 0 ? (
                                        <div className="text-center py-16 space-y-3 max-w-md mx-auto">
                                            <FileText size={44} className="mx-auto text-amber-500/50" />
                                            <p className="text-base font-bold text-foreground">No Matching Service Bills or GRN in Stock</p>
                                            <p className="text-xs sm:text-sm text-muted-foreground">
                                                If this service has already been executed on the production floor without a vendor bill, you can record an Unbilled Accrual Entry directly.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={openModalAccrualForm}
                                                className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm shadow-md active:scale-95 transition-all inline-flex items-center gap-2 mt-2"
                                            >
                                                <Plus size={16} /> + Create Service Accrual Entry
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="border border-border rounded-2xl overflow-hidden shadow-sm">
                                            <table className="w-full text-left border-collapse text-xs sm:text-sm">
                                                <thead className="bg-muted/80 text-muted-foreground font-black uppercase tracking-wider text-xs">
                                                    <tr>
                                                        <th className="py-3.5 px-4">Vendor / Supplier</th>
                                                        <th className="py-3.5 px-3">Bill / GRN No</th>
                                                        <th className="py-3.5 px-3">Service / Process</th>
                                                        <th className="py-3.5 px-3">HS Code</th>
                                                        <th className="py-3.5 px-3">Type</th>
                                                        <th className="py-3.5 px-3 text-right">Available Qty</th>
                                                        <th className="py-3.5 px-3 text-right">Rate</th>
                                                        <th className="py-3.5 px-3 text-right">Remaining Value</th>
                                                        <th className="py-3.5 px-4 text-center">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                                                    {filteredModalServices.map((svc, idx) => {
                                                        const prod = products.find(p => p.id === svc.productId) || serviceProducts.find(p => p.id === svc.productId);
                                                        const hsCode = svc.hsCode || prod?.hsCode;
                                                        const remVal = (Number(svc.unconsumedQty) || 0) * (Number(svc.rate) || 0);

                                                        return (
                                                            <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                <td className="py-3.5 px-4">
                                                                    <div className="font-bold text-foreground text-sm">
                                                                        {svc.supplierName}
                                                                    </div>
                                                                    <div className="text-xs text-muted-foreground mt-0.5">
                                                                        {svc.isGRN ? (
                                                                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                                                                GRN Service Receipt
                                                                            </span>
                                                                        ) : svc.isOpening ? (
                                                                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                                                                                Opening Service Lot
                                                                            </span>
                                                                        ) : (
                                                                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                                                                Vendor Purchase Bill
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>

                                                                <td className="py-3.5 px-3 font-mono font-bold text-foreground">
                                                                    <div className="text-sm">{svc.invoiceNo}</div>
                                                                    {svc.date && (
                                                                        <div className="text-xs text-muted-foreground font-normal mt-0.5">
                                                                            {new Date(svc.date).toISOString().split('T')[0]}
                                                                        </div>
                                                                    )}
                                                                </td>

                                                                <td className="py-3.5 px-3">
                                                                    <div className="font-bold text-foreground text-sm">
                                                                        {svc.productName}
                                                                    </div>
                                                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono mt-0.5">
                                                                        <span>{svc.productCode || prod?.code || ''}</span>
                                                                        {svc.categoryName && <span>• {svc.categoryName}</span>}
                                                                    </div>
                                                                </td>

                                                                <td className="py-3.5 px-3">
                                                                    {hsCode ? (
                                                                        <span className="px-2.5 py-1 rounded-md bg-primary/10 text-primary border border-primary/25 font-mono font-bold text-xs inline-flex items-center gap-1">
                                                                            <span className="text-[10px] font-black opacity-75">HS</span>
                                                                            {hsCode}
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-xs text-muted-foreground font-mono italic">-</span>
                                                                    )}
                                                                </td>

                                                                <td className="py-3.5 px-3">
                                                                    <span className={cn(
                                                                        "px-2.5 py-1 rounded-lg text-xs font-black uppercase tracking-wider",
                                                                        svc.serviceType === "WEAVING" ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20" :
                                                                        svc.serviceType === "KNITTING" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" :
                                                                        svc.serviceType === "DYEING" ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20" :
                                                                        svc.serviceType === "PRINTING" ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20" :
                                                                        "bg-slate-500/10 text-slate-600 dark:text-muted-foreground border border-slate-500/20"
                                                                    )}>
                                                                        {svc.serviceType}
                                                                    </span>
                                                                </td>

                                                                <td className="py-3.5 px-3 text-right font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                                                                    {Number(svc.unconsumedQty).toLocaleString()} <span className="text-xs text-muted-foreground">{svc.unit || 'KG'}</span>
                                                                </td>

                                                                <td className="py-3.5 px-3 text-right font-mono font-bold text-foreground text-sm">
                                                                    Rs. {Number(svc.rate).toFixed(2)}
                                                                </td>

                                                                <td className="py-3.5 px-3 text-right font-mono font-black text-amber-600 dark:text-amber-400 text-sm">
                                                                    Rs. {remVal.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                                                </td>

                                                                <td className="py-3.5 px-4 text-center">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSelectServiceFromModal(svc)}
                                                                        className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs sm:text-sm shadow-sm active:scale-95 transition-all"
                                                                    >
                                                                        Select Bill
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        {/* Modal Footer (Dynamic Clean Bar) */}
                        <div className="p-4 sm:p-5 border-t border-border/60 bg-muted/20 flex items-center justify-between text-xs sm:text-sm">
                            {modalShowAccrualForm ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => setModalShowAccrualForm(false)}
                                        className="px-5 py-2.5 rounded-xl border border-border hover:bg-slate-100 dark:hover:bg-slate-800 text-muted-foreground font-bold transition-all text-xs sm:text-sm"
                                    >
                                        ← Back to Available Bills
                                    </button>
                                    <div className="flex items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setIsServiceModalOpen(false)}
                                            className="px-5 py-2.5 rounded-xl text-slate-500 hover:text-slate-700 dark:hover:text-white font-bold text-xs sm:text-sm transition-all"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleApplyAccrualFromModal}
                                            disabled={!modalAccrualProductId || !modalAccrualQty || parseFloat(modalAccrualQty) <= 0}
                                            className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-black text-xs sm:text-sm shadow-md active:scale-95 transition-all flex items-center gap-2 cursor-pointer"
                                        >
                                            <CheckCircle2 size={16} /> Apply Accrual to Batch
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <span className="text-muted-foreground font-medium">
                                        Showing {filteredModalServices.length} available service bill(s) / receipt(s)
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setIsServiceModalOpen(false)}
                                        className="px-6 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-foreground font-bold transition-all text-xs sm:text-sm"
                                    >
                                        Close
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* QUICK ADD SUPPLIER / PARTY MODAL */}
            {isAddSupplierModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
                    <div className="bg-card border border-border rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border bg-muted/30">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                                    <Users size={18} />
                                </div>
                                <div>
                                    <h3 className="font-black text-base text-foreground">Quick Add Supplier / Vendor</h3>
                                    <p className="text-xs text-muted-foreground">Instantly create party record for accruals and purchase bills</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsAddSupplierModalOpen(false)}
                                className="p-1 rounded-lg text-muted-foreground hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 sm:p-6 space-y-4">
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-foreground">
                                    Party / Supplier Name <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    autoFocus
                                    value={newSupplierName}
                                    onChange={(e) => setNewSupplierName(e.target.value)}
                                    placeholder="e.g. Al-Madina Spinning Mills, Fast Dyeing House"
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm font-medium outline-none focus:ring-2 focus:ring-primary/30"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-foreground">
                                        Supplier Code (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={newSupplierCode}
                                        onChange={(e) => setNewSupplierCode(e.target.value)}
                                        placeholder="Auto-generated if blank"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm font-mono outline-none focus:ring-2 focus:ring-primary/30"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-foreground">
                                        Tax ID / NTN (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={newSupplierTaxId}
                                        onChange={(e) => setNewSupplierTaxId(e.target.value)}
                                        placeholder="e.g. 1234567-8"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm font-medium outline-none focus:ring-2 focus:ring-primary/30"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-foreground flex items-center justify-between">
                                    <span>Payable / Liability Account</span>
                                    <span className="text-xs text-muted-foreground font-normal">Defaults to 2100 Trade Creditors</span>
                                </label>
                                <select
                                    value={newSupplierAccount}
                                    onChange={(e) => setNewSupplierAccount(e.target.value)}
                                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm font-medium outline-none focus:ring-2 focus:ring-primary/30"
                                >
                                    <option value="">Default (Accounts Payable / Trade Creditors 2100)</option>
                                    {accounts
                                        .filter(a => a.type === 'LIABILITY' || a.code?.startsWith('2'))
                                        .map(a => (
                                            <option key={a.id} value={a.id}>
                                                {a.code} - {a.name} ({a.type})
                                            </option>
                                        ))
                                    }
                                </select>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-3 p-4 sm:p-5 border-t border-border bg-muted/30">
                            <button
                                type="button"
                                onClick={() => setIsAddSupplierModalOpen(false)}
                                className="px-4 py-2 text-sm font-bold rounded-xl border border-border hover:bg-slate-100 dark:hover:bg-slate-800 text-foreground"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isSavingSupplier || !newSupplierName.trim()}
                                onClick={handleSaveQuickSupplier}
                                className="px-5 py-2 text-sm font-bold rounded-xl bg-primary hover:bg-primary/90 text-white disabled:opacity-50 transition-all shadow-md flex items-center gap-2"
                            >
                                {isSavingSupplier ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <>
                                        <Check size={16} />
                                        <span>Save & Select Supplier</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Floating Live Sync & Recomputation Indicator */}
            {syncNotification && (
                <div className="fixed bottom-6 right-6 z-50 p-4 max-w-lg bg-emerald-600 dark:bg-emerald-700 text-white rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5 duration-300 border border-emerald-400/30">
                    <CheckCircle2 size={24} className="shrink-0 text-emerald-100" />
                    <div className="text-xs sm:text-sm font-semibold leading-snug flex-1">
                        {syncNotification}
                    </div>
                    <button
                        type="button"
                        onClick={() => setSyncNotification(null)}
                        className="p-1 hover:bg-emerald-700 dark:hover:bg-emerald-800 rounded-lg text-emerald-100 transition-colors"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}
        </MainLayout>
    );
}
