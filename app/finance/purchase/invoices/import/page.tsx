"use client";

import React, { useState, useEffect, Suspense } from "react";
import MainLayout from "@/components/MainLayout";
import { authenticatedFetch } from "@/lib/api-client";
import Combobox from "@/components/Combobox";
import { useRouter, useSearchParams } from "next/navigation";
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
    FileText,
    ShieldCheck,
    Anchor,
    Percent,
    DollarSign,
    Coins,
    Sparkles,
    SlidersHorizontal,
    Truck,
    CheckCircle2,
    Eye
} from "lucide-react";
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

function ImportInvoiceForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const editId = searchParams.get('id');
    const { showNotification } = useNotifications();

    const [activeEditId, setActiveEditId] = useState<string | null>(editId);
    const [invoiceStatus, setInvoiceStatus] = useState<'DRAFT' | 'POSTED'>('DRAFT');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSavingDraft, setIsSavingDraft] = useState(false);
    const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
    const [isLoadingInvoice, setIsLoadingInvoice] = useState(false);
    
    // Master Data
    const [suppliers, setSuppliers] = useState<any[]>([]);
    const [warehouses, setWarehouses] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [units, setUnits] = useState<any[]>([]);
    const [taxCodes, setTaxCodes] = useState<any[]>([]);
    const [accounts, setAccounts] = useState<any[]>([]);
    const [currency, setCurrency] = useState<{ symbol: string }>({ symbol: '$' });

    // Insurance & Landing Charges States
    const [insuranceType, setInsuranceType] = useState<'PERCENT' | 'FC' | 'PKR'>('PERCENT');
    const [insuranceValue, setInsuranceValue] = useState<number>(1.0); // Standard Customs: 1%
    const [insuranceAccountId, setInsuranceAccountId] = useState<string>('');
    const [isInsuranceCapitalized, setIsInsuranceCapitalized] = useState<boolean>(true);

    const [landingType, setLandingType] = useState<'PERCENT' | 'FC' | 'PKR'>('PERCENT');
    const [landingValue, setLandingValue] = useState<number>(1.0); // Standard Customs: 1%
    const [landingAccountId, setLandingAccountId] = useState<string>('');
    const [isLandingCapitalized, setIsLandingCapitalized] = useState<boolean>(true);

    // Other Landed Expenses (Clearing Agent, DO, Demurrage, Cartage)
    const [otherExpenses, setOtherExpenses] = useState<Array<{
        id: string;
        title: string;
        amount: number | '';
        accountId: string;
        isCapitalized: boolean;
        narration: string;
    }>>([]);

    // Form Data - Direct Import Bill (No PO / GRN)
    const [formData, setFormData] = useState<any>({
        supplierId: "",
        beneficiaryName: "",
        gdNumber: "",
        blNumber: "",
        warehouseId: "",
        date: new Date().toISOString().split("T")[0],
        dueDate: "",
        hasDiscount: false,
        discountAmount: 0,
        discountType: "FIXED",
        exchangeRate: 1.0,
        docExchangeRate: 1.0, // Bank Doc Retirement Rate
        customsExchangeRate: 1.0, // Customs GD Currency Rate
        foreignTotal: 0,
        items: [
            { 
                id: Date.now().toString(), 
                productId: "", 
                productName: "", 
                unitId: "", 
                qty: 1, 
                foreignRate: 0, 
                rate: 0, 
                foreignAmount: 0, 
                total: 0, 
                isEFS: false,
                isAutoDuties: true,
                assessedRate: 0,
                cdAmount: '',
                rdAmount: '',
                acdAmount: '',
                itpRate: 0,
                assessedValuePKR: 0
            }
        ],
        gdTaxes: [],
    });

    const [postedInvoice, setPostedInvoice] = useState<{ id: string; invoiceNo?: string } | null>(null);

    useEffect(() => {
        fetchDropdowns();
    }, []);

    const fetchDropdowns = async () => {
        try {
            const [supRes, accRes, whRes, prodRes, unitRes, taxRes, currRes] = await Promise.allSettled([
                authenticatedFetch("/api/finance/parties/suppliers"),
                authenticatedFetch('/api/accounts?isPosting=true'),
                authenticatedFetch("/api/inventory/warehouses"),
                authenticatedFetch("/api/inventory/products"),
                authenticatedFetch("/api/inventory/units"),
                authenticatedFetch("/api/finance/tax"),
                authenticatedFetch("/api/finance/currency"),
            ]);

            let sups: any[] = [];
            if (supRes.status === 'fulfilled' && supRes.value.ok) {
                const json = await supRes.value.json();
                sups = json.data || [];
            }

            let accs: any[] = [];
            if (accRes.status === 'fulfilled' && accRes.value.ok) {
                const json = await accRes.value.json();
                accs = json.accounts || [];
                setAccounts(accs);
            }
            
            // Auto select default accounts for Insurance and Landing
            const defaultInsAcc = accs.find((a: any) => a.code === '2180' || a.name.toLowerCase().includes('insurance'));
            if (defaultInsAcc) setInsuranceAccountId(defaultInsAcc.id);

            const defaultPortAcc = accs.find((a: any) => a.code === '2190' || a.name.toLowerCase().includes('port') || a.name.toLowerCase().includes('clearing'));
            if (defaultPortAcc) setLandingAccountId(defaultPortAcc.id);

            // Combined options: Suppliers + Posting Accounts (2111 Import Account, 2110, etc.)
            const combined = [...sups];
            const existingIds = new Set(sups.map((s: any) => s.id));
            accs.forEach((a: any) => {
                if (!existingIds.has(a.id)) {
                    combined.push(a);
                    existingIds.add(a.id);
                }
            });

            setSuppliers(combined);

            // Auto-select Import Account / Supplier if not yet selected and not editing
            if (!editId) {
                const defaultSup = sups.find((s: any) => s.code?.includes('IMP') || s.name?.toLowerCase().includes('import'))
                    || accs.find((a: any) => a.code === '2111')
                    || sups[0];
                if (defaultSup) {
                    setFormData((prev: any) => prev.supplierId ? prev : { ...prev, supplierId: defaultSup.id });
                }

                // Auto-populate standard Pakistan Customs GD Duties if empty
                const customsAcc = accs.find((a: any) => a.code === '2170' || a.name.toLowerCase().includes('customs'));
                const inputStAcc = accs.find((a: any) => a.code === '1160' || a.name.toLowerCase().includes('input tax'));
                const advItAcc = accs.find((a: any) => a.code === '1170' || a.name.toLowerCase().includes('advance income'));

                setFormData((prev: any) => {
                    if ((prev.gdTaxes || []).length > 0) return prev;
                    return {
                        ...prev,
                        gdTaxes: [
                            { id: '1', taxCodeId: '', taxName: 'Customs Duty (CD)', calculation: 'ASSESSED_VALUE', rate: 10, taxAmount: 0, isCapitalized: true, accountId: customsAcc?.id || null },
                            { id: '2', taxCodeId: '', taxName: 'Regulatory Duty (RD)', calculation: 'ASSESSED_VALUE', rate: 2, taxAmount: 0, isCapitalized: true, accountId: customsAcc?.id || null },
                            { id: '3', taxCodeId: '', taxName: 'Additional Customs Duty (ACD)', calculation: 'ASSESSED_VALUE', rate: 0, taxAmount: 0, isCapitalized: true, accountId: customsAcc?.id || null },
                            { id: '4', taxCodeId: '', taxName: 'Sales Tax (ST 18%)', calculation: 'ASSESSED_PLUS_DUTIES', rate: 18, taxAmount: 0, isCapitalized: false, accountId: inputStAcc?.id || null },
                            { id: '5', taxCodeId: '', taxName: 'Advance Income Tax (Sec 148)', calculation: 'ASSESSED_PLUS_ALL', rate: 1, taxAmount: 0, isCapitalized: false, accountId: advItAcc?.id || null }
                        ]
                    };
                });
            }

            if (whRes.status === 'fulfilled' && whRes.value.ok) {
                const json = await whRes.value.json();
                setWarehouses(json.data || []);
            }
            if (prodRes.status === 'fulfilled' && prodRes.value.ok) {
                const json = await prodRes.value.json();
                setProducts(json.data || []);
            }
            if (unitRes.status === 'fulfilled' && unitRes.value.ok) {
                const uJson = await unitRes.value.json();
                setUnits(uJson.data || []);
            }
            if (taxRes.status === 'fulfilled' && taxRes.value.ok) {
                const tJson = await taxRes.value.json();
                setTaxCodes(tJson.data || []);
            }
            
            if (currRes.status === 'fulfilled' && currRes.value.ok) {
                const currJson = await currRes.value.json();
                if (currJson.success) {
                    const base = currJson.data.find((c: any) => c.isBase);
                    if (base) setCurrency({ symbol: base.symbol });
                }
            }

            // If editId is present, fetch and populate the invoice details
            if (editId) {
                setActiveEditId(editId);
                await loadInvoiceForEdit(editId, accs);
            } else {
                try {
                    const savedLocal = localStorage.getItem('import_invoice_draft');
                    if (savedLocal) {
                        const parsed = JSON.parse(savedLocal);
                        if (parsed?.formData) setFormData(parsed.formData);
                        if (Array.isArray(parsed?.otherExpenses)) setOtherExpenses(parsed.otherExpenses);
                        if (parsed?.lastSavedAt) setLastSavedAt(parsed.lastSavedAt);
                        showNotification('info', 'Restored unsaved local import draft.');
                    }
                } catch {}
            }
        } catch (error) {
            console.error("Error fetching dropdowns:", error);
        }
    };

    const loadInvoiceForEdit = async (invId: string, accsList: any[]) => {
        setIsLoadingInvoice(true);
        try {
            const res = await authenticatedFetch(`/api/finance/purchase/invoices/${invId}`);
            const json = await res.json();
            if (!json.success || !json.data) {
                showNotification('error', json.error || 'Failed to load invoice for editing');
                return;
            }
            const inv = json.data;
            setInvoiceStatus(inv.status === 'DRAFT' ? 'DRAFT' : 'POSTED');

            const mappedItems = (inv.items || []).map((it: any) => ({
                id: it.id,
                productId: it.productId,
                productName: it.Product?.name || '',
                unitId: it.unitId || it.Product?.baseUnitId || '',
                qty: Number(it.qty || 0),
                foreignRate: Number(it.foreignRate || 0),
                rate: Number(it.rate || 0),
                foreignAmount: Number(it.foreignAmount || 0),
                total: Number(it.total || 0),
                isEFS: Boolean(it.isEFS),
                isAutoDuties: true,
                assessedRate: Number(it.assessedRate || 0),
                cdAmount: (it.cdAmount !== null && it.cdAmount !== undefined) ? Number(it.cdAmount) : '',
                rdAmount: (it.rdAmount !== null && it.rdAmount !== undefined) ? Number(it.rdAmount) : '',
                acdAmount: (it.acdAmount !== null && it.acdAmount !== undefined) ? Number(it.acdAmount) : '',
                itpRate: Number(it.itpRate || 0),
                assessedValuePKR: Number(it.assessedValuePKR || 0)
            }));

            const allTaxes = inv.taxes || [];
            const insTax = allTaxes.find((t: any) => (t.taxName || '').toLowerCase().includes('insurance'));
            const landTax = allTaxes.find((t: any) => (t.taxName || '').toLowerCase().includes('landing'));

            if (insTax) {
                const r = Number(insTax.rate || 0);
                if (r > 0) {
                    setInsuranceType('PERCENT');
                    setInsuranceValue(r);
                } else {
                    setInsuranceType('PKR');
                    setInsuranceValue(Number(insTax.taxAmount || 0));
                }
                setIsInsuranceCapitalized(insTax.isCapitalized !== false);
                const jLines = inv.JournalEntry?.lines || [];
                const insLine = jLines.find((l: any) => 
                    (l.narration || '').toLowerCase().includes('insurance') || l.account?.code === '2180'
                );
                if (insLine?.accountId) setInsuranceAccountId(insLine.accountId);
            }

            if (landTax) {
                const r = Number(landTax.rate || 0);
                if (r > 0) {
                    setLandingType('PERCENT');
                    setLandingValue(r);
                } else {
                    setLandingType('PKR');
                    setLandingValue(Number(landTax.taxAmount || 0));
                }
                setIsLandingCapitalized(landTax.isCapitalized !== false);
                const jLines = inv.JournalEntry?.lines || [];
                const landLine = jLines.find((l: any) => 
                    (l.narration || '').toLowerCase().includes('landing') || (l.narration || '').toLowerCase().includes('port') || l.account?.code === '2190'
                );
                if (landLine?.accountId) setLandingAccountId(landLine.accountId);
            }

            // Restore Other Landed Expenses
            const loadedOtherExpenses = allTaxes
                .filter((t: any) => t.calculation === 'OTHER_EXPENSE')
                .map((t: any) => {
                    let title = t.taxName;
                    let narration = '';
                    const match = t.taxName.match(/^(.*?)\s*\((.*?)\)$/);
                    if (match) {
                        title = match[1];
                        narration = match[2];
                    }
                    let matchedAccId = null;
                    (inv.JournalEntry?.lines || []).forEach((line: any) => {
                        const lNarr = (line.narration || '').toLowerCase();
                        if (lNarr.includes(title.toLowerCase())) {
                            matchedAccId = line.accountId;
                        }
                    });
                    return {
                        id: t.id,
                        title,
                        amount: Number(t.taxAmount || 0),
                        accountId: matchedAccId || accsList.find(a => a.code === '2190')?.id || '',
                        isCapitalized: t.isCapitalized !== false,
                        narration
                    };
                });
            setOtherExpenses(loadedOtherExpenses);

            const customGdTaxes = allTaxes
                .filter((t: any) => {
                    const n = (t.taxName || '').toLowerCase();
                    return !n.includes('insurance') && !n.includes('landing') && t.calculation !== 'OTHER_EXPENSE';
                })
                .map((t: any) => {
                    const tName = (t.taxName || '').toLowerCase();
                    let matchedAccId = null;
                    (inv.JournalEntry?.lines || []).forEach((line: any) => {
                        const lNarr = (line.narration || '').toLowerCase();
                        if (lNarr.includes(tName) || (tName.includes('customs') && line.account?.code === '2170')) {
                            matchedAccId = line.accountId;
                        }
                    });
                    if (!matchedAccId) {
                        if (tName.includes('customs') || tName.includes('cd') || tName.includes('rd') || tName.includes('acd')) {
                            matchedAccId = accsList.find(a => a.code === '2170')?.id || null;
                        } else if (tName.includes('sales') || tName.includes('st') || tName.includes('ast')) {
                            matchedAccId = accsList.find(a => a.code === '1160')?.id || null;
                        } else if (tName.includes('income') || tName.includes('148')) {
                            matchedAccId = accsList.find(a => a.code === '1170')?.id || null;
                        }
                    }
                    return {
                        id: t.id,
                        taxCodeId: t.taxCodeId || '',
                        taxName: t.taxName,
                        calculation: t.calculation || 'ASSESSED_VALUE',
                        rate: Number(t.rate || 0),
                        taxAmount: Number(t.taxAmount || 0),
                        isCapitalized: Boolean(t.isCapitalized),
                        accountId: matchedAccId
                    };
                });

            setFormData({
                supplierId: inv.supplierId,
                beneficiaryName: inv.beneficiaryName || '',
                gdNumber: inv.gdNumber || '',
                blNumber: inv.blNumber || '',
                warehouseId: inv.warehouseId || '',
                date: inv.date ? inv.date.slice(0, 10) : new Date().toISOString().split("T")[0],
                dueDate: inv.dueDate ? inv.dueDate.slice(0, 10) : '',
                hasDiscount: Boolean(inv.hasDiscount),
                discountAmount: Number(inv.discountAmount || 0),
                discountType: inv.discountType || "FIXED",
                exchangeRate: Number(inv.docExchangeRate || inv.exchangeRate || 1),
                docExchangeRate: Number(inv.docExchangeRate || inv.exchangeRate || 1),
                customsExchangeRate: Number(inv.customsExchangeRate || 1),
                foreignTotal: Number(inv.foreignTotal || 0),
                invoiceNo: inv.invoiceNo,
                items: mappedItems.length > 0 ? mappedItems : [
                    {
                        id: Date.now().toString(),
                        productId: "",
                        productName: "",
                        unitId: "",
                        qty: 1,
                        foreignRate: 0,
                        rate: 0,
                        foreignAmount: 0,
                        total: 0,
                        isEFS: false,
                        isAutoDuties: true,
                        assessedRate: 0,
                        cdAmount: '',
                        rdAmount: '',
                        acdAmount: '',
                        itpRate: 0,
                        assessedValuePKR: 0
                    }
                ],
                gdTaxes: customGdTaxes
            });
        } catch (err: any) {
            console.error("Error loading invoice for edit:", err);
            showNotification('error', 'Failed to load invoice for editing');
        } finally {
            setIsLoadingInvoice(false);
        }
    };

    const handleAddItem = () => {
        setFormData((prev: any) => {
            const customsXRate = Number(prev.customsExchangeRate || prev.exchangeRate || 1);
            const docXRate = Number(prev.docExchangeRate || prev.exchangeRate || 1);
            const newItems = [
                ...prev.items,
                { 
                    id: Date.now().toString() + Math.random().toString().slice(-4), 
                    productId: "", 
                    productName: "", 
                    unitId: "", 
                    qty: 1, 
                    foreignRate: 0, 
                    rate: 0, 
                    foreignAmount: 0, 
                    total: 0, 
                    isEFS: false,
                    isAutoDuties: true,
                    assessedRate: 0,
                    cdAmount: '',
                    rdAmount: '',
                    acdAmount: '',
                    itpRate: 0,
                    assessedValuePKR: 0
                }
            ];
            return {
                ...prev,
                items: recalculateItemsWithCharges(
                    newItems,
                    customsXRate,
                    docXRate,
                    insuranceType,
                    insuranceValue,
                    landingType,
                    landingValue
                )
            };
        });
    };

    // Recalculate all items with pro-rata Insurance and Landing Charges
    // When Insurance/Landing is %, USD ($), or PKR, distribute across items by Raw Value weightage
    const recalculateItemsWithCharges = (
        items: any[],
        customsXRate: number,
        docXRate: number,
        insType: 'PERCENT' | 'FC' | 'PKR',
        insVal: number,
        landType: 'PERCENT' | 'FC' | 'PKR',
        landVal: number
    ) => {
        // 1. Calculate rawPKR for each item
        const itemsWithRaw = items.map((item: any) => {
            const qty = Number(item.qty || 0);
            const foreignRate = Number(item.foreignRate || 0);
            const subtotalFC = qty * foreignRate;
            const aRate = Number(item.assessedRate || 0);
            // Assessed Raw PKR = Assessed Rate X Qty X Customs GD Rate
            const rawPKR = aRate > 0 ? (aRate * qty * customsXRate) : (subtotalFC * customsXRate);
            return {
                ...item,
                foreignAmount: subtotalFC,
                rate: foreignRate * docXRate,
                total: subtotalFC * docXRate,
                rawPKR
            };
        });

        const totalRawPKR = itemsWithRaw.reduce((sum: number, it: any) => sum + (it.rawPKR || 0), 0);

        // 2. Total Insurance in PKR
        let totalInsPKR = 0;
        if (insType === 'PERCENT') {
            totalInsPKR = totalRawPKR * ((Number(insVal) || 0) / 100);
        } else if (insType === 'FC') {
            totalInsPKR = (Number(insVal) || 0) * customsXRate;
        } else {
            totalInsPKR = Number(insVal) || 0;
        }

        // 3. Total Landing in PKR (Base = Raw + Insurance)
        const totalBaseForLanding = totalRawPKR + totalInsPKR;
        let totalLandPKR = 0;
        if (landType === 'PERCENT') {
            totalLandPKR = totalBaseForLanding * ((Number(landVal) || 0) / 100);
        } else if (landType === 'FC') {
            totalLandPKR = (Number(landVal) || 0) * customsXRate;
        } else {
            totalLandPKR = Number(landVal) || 0;
        }

        // 4. Distribute pro-rata to each item
        return itemsWithRaw.map((item: any) => {
            const ratio = totalRawPKR > 0 ? (item.rawPKR / totalRawPKR) : (1 / (items.length || 1));
            const itemInsPKR = Math.round(totalInsPKR * ratio);

            const landBaseRatio = totalBaseForLanding > 0 ? ((item.rawPKR + itemInsPKR) / totalBaseForLanding) : ratio;
            const itemLandPKR = Math.round(totalLandPKR * landBaseRatio);

            const assessedValuePKR = Math.round(item.rawPKR + itemInsPKR + itemLandPKR);

            return {
                ...item,
                itemInsPKR,
                itemLandPKR,
                assessedValuePKR
            };
        });
    };

    const handleExchangeRateChange = (field: 'docExchangeRate' | 'customsExchangeRate', value: number) => {
        const numVal = isNaN(value) ? 0 : value;
        setFormData((prev: any) => {
            const docXRate = field === 'docExchangeRate' ? numVal : Number(prev.docExchangeRate || 1);
            const customsXRate = field === 'customsExchangeRate' ? numVal : Number(prev.customsExchangeRate || 1);

            const updatedItems = recalculateItemsWithCharges(
                prev.items,
                customsXRate,
                docXRate,
                insuranceType,
                insuranceValue,
                landingType,
                landingValue
            );

            return {
                ...prev,
                [field]: numVal,
                exchangeRate: docXRate,
                items: updatedItems
            };
        });
    };

    const handleRemoveItem = (id: string) => {
        setFormData((prev: any) => {
            const filtered = prev.items.filter((item: any) => item.id !== id);
            const customsXRate = Number(prev.customsExchangeRate || prev.exchangeRate || 1);
            const docXRate = Number(prev.docExchangeRate || prev.exchangeRate || 1);
            return {
                ...prev,
                items: recalculateItemsWithCharges(
                    filtered,
                    customsXRate,
                    docXRate,
                    insuranceType,
                    insuranceValue,
                    landingType,
                    landingValue
                )
            };
        });
    };

    const handleInsuranceChange = (newType: 'PERCENT' | 'FC' | 'PKR', newVal: number) => {
        setInsuranceType(newType);
        setInsuranceValue(newVal);
        setFormData((prev: any) => {
            const customsXRate = Number(prev.customsExchangeRate || prev.exchangeRate || 1);
            const docXRate = Number(prev.docExchangeRate || prev.exchangeRate || 1);
            const updatedItems = recalculateItemsWithCharges(
                prev.items,
                customsXRate,
                docXRate,
                newType,
                newVal,
                landingType,
                landingValue
            );
            return { ...prev, items: updatedItems };
        });
    };

    const handleLandingChange = (newType: 'PERCENT' | 'FC' | 'PKR', newVal: number) => {
        setLandingType(newType);
        setLandingValue(newVal);
        setFormData((prev: any) => {
            const customsXRate = Number(prev.customsExchangeRate || prev.exchangeRate || 1);
            const docXRate = Number(prev.docExchangeRate || prev.exchangeRate || 1);
            const updatedItems = recalculateItemsWithCharges(
                prev.items,
                customsXRate,
                docXRate,
                insuranceType,
                insuranceValue,
                newType,
                newVal
            );
            return { ...prev, items: updatedItems };
        });
    };

    const updateItem = (id: string, field: string, value: any) => {
        setFormData((prev: any) => {
            const customsXRate = Number(prev.customsExchangeRate || prev.exchangeRate || 1);
            const docXRate = Number(prev.docExchangeRate || prev.exchangeRate || 1);

            let newItems = prev.items.map((item: any) => {
                if (item.id === id) {
                    let refinedValue = value;
                    if (["qty", "foreignRate", "rate", "assessedRate", "cdAmount", "rdAmount", "acdAmount"].includes(field)) {
                        refinedValue = isNaN(value) ? 0 : value;
                    }
                    const updatedItem = { ...item, [field]: refinedValue };
                    
                    // When EFS is toggled, zero out all non-EFS duties (CD, RD, ACD)
                    if (field === "isEFS") {
                        updatedItem.isEFS = Boolean(value);
                        if (value === true) {
                            updatedItem.cdAmount = 0;
                            updatedItem.rdAmount = 0;
                            updatedItem.acdAmount = 0;
                        }
                    }

                    // Auto % Duties vs Manual PKR Toggle
                    if (field === "isAutoDuties") {
                        updatedItem.isAutoDuties = Boolean(value);
                        if (value === true) {
                            updatedItem.cdAmount = '';
                            updatedItem.rdAmount = '';
                            updatedItem.acdAmount = '';
                        }
                    }

                    if (field === "productId") {
                        const prod = products.find(p => p.id === value);
                        updatedItem.productName = prod?.name || "";
                        updatedItem.rate = Number(prod?.purchasePrice || 0);
                        if (prod?.baseUnitId) {
                            updatedItem.unitId = prod.baseUnitId;
                        } else if (prod?.Unit?.id) {
                            updatedItem.unitId = prod.Unit.id;
                        }
                        if (prod?.itpRate) {
                            updatedItem.assessedRate = Number(prod.itpRate);
                        }
                    }

                    const qty = Number(updatedItem.qty || 0);
                    const foreignRate = Number(updatedItem.foreignRate || 0);
                    const subtotalFC = qty * foreignRate;
                    updatedItem.foreignAmount = subtotalFC; 
                    updatedItem.rate = foreignRate * docXRate;
                    updatedItem.total = subtotalFC * docXRate;

                    if (field === "assessedValuePKR") {
                        const valPKR = isNaN(value) ? 0 : parseFloat(value);
                        updatedItem.assessedValuePKR = Math.round(valPKR);
                        const factor = (1 + (Number(insuranceValue) || 1)/100) * (1 + (Number(landingValue) || 1)/100);
                        const rawPKR = factor > 0 ? (valPKR / factor) : valPKR;
                        updatedItem.assessedRate = (qty > 0 && customsXRate > 0) ? Number((rawPKR / (qty * customsXRate)).toFixed(4)) : 0;
                    }

                    return updatedItem;
                }
                return item;
            });

            // If changes affect valuation, recalculate pro-rata distribution across all items
            if (["qty", "foreignRate", "assessedRate", "productId"].includes(field)) {
                newItems = recalculateItemsWithCharges(
                    newItems,
                    customsXRate,
                    docXRate,
                    insuranceType,
                    insuranceValue,
                    landingType,
                    landingValue
                );
            }

            return { ...prev, items: newItems };
        });
    };

    // Helper: Extract duty percentages (CD, RD, ACD) from gdTaxes
    const getDutyRates = () => {
        let cdRate = 0;
        let rdRate = 0;
        let acdRate = 0;
        (formData.gdTaxes || []).forEach((t: any) => {
            const name = (t.taxName || '').toLowerCase();
            const r = Number(t.rate) || 0;
            if (name.includes('acd') || name.includes('additional customs')) {
                acdRate += r;
            } else if (name.includes('cd') || name.includes('customs duty')) {
                cdRate += r;
            } else if (name.includes('rd') || name.includes('regulatory')) {
                rdRate += r;
            }
        });
        return { cdRate, rdRate, acdRate };
    };

    // Calculate Insurance in PKR: (Base x 1% or FC / PKR)
    const calculateInsurancePKR = (rawPKR: number) => {
        const customsXRate = Number(formData.customsExchangeRate || 1);
        const foreignTotal = formData.items.reduce((sum: number, it: any) => sum + ((Number(it.qty) || 0) * (Number(it.foreignRate) || 0)), 0);
        const base = rawPKR > 0 ? rawPKR : (foreignTotal * customsXRate);
        const val = Number(insuranceValue) || 0;
        if (insuranceType === 'PERCENT') {
            return Math.round(base * (val / 100));
        } else if (insuranceType === 'FC') {
            return Math.round(val * customsXRate);
        } else {
            return Math.round(val);
        }
    };

    // Calculate Landing Charges in PKR: (Base + Insurance) x 1% or FC / PKR
    const calculateLandingPKR = (rawPKR: number, insPKR: number) => {
        const customsXRate = Number(formData.customsExchangeRate || 1);
        const foreignTotal = formData.items.reduce((sum: number, it: any) => sum + ((Number(it.qty) || 0) * (Number(it.foreignRate) || 0)), 0);
        const base = rawPKR > 0 ? (rawPKR + insPKR) : ((foreignTotal * customsXRate) + insPKR);
        const val = Number(landingValue) || 0;
        if (landingType === 'PERCENT') {
            return Math.round(base * (val / 100));
        } else if (landingType === 'FC') {
            return Math.round(val * customsXRate);
        } else {
            return Math.round(val);
        }
    };

    const calculateSummary = () => {
        const subtotal = Math.round(formData.items.reduce((sum: number, item: any) => sum + ((Number(item.qty) || 0) * (Number(item.rate) || 0)), 0));
        const discount = formData.hasDiscount ? Math.round(Number(formData.discountAmount || 0)) : 0;
        
        // Customs Assessed Value (PKR) entered by user on items
        const totalAssessedPKR = Math.round(formData.items.reduce((sum: number, it: any) => sum + (Number(it.assessedValuePKR) || 0), 0));
        
        // Total raw C&F PKR for all items (before insurance & landing)
        const customsXRate = Number(formData.customsExchangeRate || 1);
        const totalRawPKR = Math.round(formData.items.reduce((sum: number, it: any) => sum + ((Number(it.assessedRate) || 0) * (Number(it.qty) || 0) * customsXRate), 0));
        const effectiveRawBase = totalRawPKR > 0 ? totalRawPKR : (totalAssessedPKR > 0 ? Math.round(totalAssessedPKR / 1.0201) : subtotal);

        // 1. Insurance = Base x 1%
        const insPKR = calculateInsurancePKR(effectiveRawBase);
        
        // 2. Landing = (Base + Insurance) x 1%
        const landPKR = calculateLandingPKR(effectiveRawBase, insPKR);
        const gdChargesTotal = insPKR + landPKR;

        // 3. Pakistan Customs Base for CD, RD, ACD is directly the Customs Assessed Value!
        const customsBasePKR = totalAssessedPKR > 0 ? totalAssessedPKR : (subtotal - discount);

        let runningTotal = subtotal - discount;
        let runningDuties = 0;
        let runningSalesTaxes = 0;
        let taxTotal = 0;
        
        // Calculate duties and taxes on their exact Customs Assessment Bases
        const calculatedTaxes = (formData.gdTaxes || []).map((tax: any) => {
            let baseAmount = customsBasePKR;

            if (tax.calculation === 'ASSESSED_VALUE') {
                // CD, RD, ACD: Base is directly Customs Assessed Value!
                baseAmount = customsBasePKR;
            } else if (tax.calculation === 'ASSESSED_PLUS_DUTIES') {
                // GD Rule for Sales Tax & AST: Assessed Value + CD + RD + ACD
                baseAmount = customsBasePKR + runningDuties;
            } else if (tax.calculation === 'ASSESSED_PLUS_ALL') {
                // GD Rule for Income Tax Sec 148: Assessed Value + Duties + Sales Tax + AST
                baseAmount = customsBasePKR + runningDuties + runningSalesTaxes;
            } else if (tax.calculation === 'PREVIOUS_TOTAL') {
                baseAmount = runningTotal;
            } else if (tax.calculation === 'NET_TOTAL') {
                baseAmount = subtotal - discount;
            }

            baseAmount = Math.round(baseAmount);
            const rate = Number(tax.rate) || 0;
            const taxAmount = rate > 0 ? Math.round(baseAmount * (rate / 100)) : Math.round(Number(tax.taxAmount) || 0);
            
            taxTotal += taxAmount;
            runningTotal += taxAmount;

            const tName = (tax.taxName || '').toLowerCase();
            if (tax.isCapitalized || tName.includes('duty') || tName.includes('cd') || tName.includes('rd') || tName.includes('acd')) {
                runningDuties += taxAmount;
            } else if (tName.includes('sales') || tName.includes('st') || tName.includes('ast')) {
                runningSalesTaxes += taxAmount;
            }
            
            return { ...tax, baseAmount, taxAmount };
        });

        // Other Expenses Total
        const otherExpensesTotal = otherExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
        const otherExpensesCapitalized = otherExpenses.filter(e => e.isCapitalized).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

        const grandTotal = subtotal - discount + taxTotal + gdChargesTotal + otherExpensesTotal;

        // Capitalized Landed Value (Inventory Stock Valuation IAS 2)
        const dutiesCapitalized = calculatedTaxes.filter((t: any) => t.isCapitalized).reduce((sum: number, t: any) => sum + (Number(t.taxAmount) || 0), 0);
        const insCapitalized = isInsuranceCapitalized ? insPKR : 0;
        const landCapitalized = isLandingCapitalized ? landPKR : 0;
        const totalCapitalizedLandedCost = (subtotal - discount) + insCapitalized + landCapitalized + dutiesCapitalized + otherExpensesCapitalized;
        
        return { 
            subtotal, 
            discount, 
            taxTotal, 
            gdChargesTotal, 
            insPKR, 
            landPKR, 
            otherExpensesTotal,
            otherExpensesCapitalized,
            totalCapitalizedLandedCost,
            grandTotal, 
            calculatedTaxes, 
            totalAssessedPKR, 
            customsBasePKR 
        };
    };

    const handleAddOtherExpense = () => {
        const defaultPayable = accounts.find(a => a.code === '2190' || a.name.toLowerCase().includes('clearing') || a.code === '2111');
        setOtherExpenses(prev => [
            ...prev,
            {
                id: Date.now().toString() + Math.random().toString().slice(-4),
                title: "Clearing Agent Charges",
                amount: '',
                accountId: defaultPayable?.id || '',
                isCapitalized: true,
                narration: ""
            }
        ]);
    };

    const handleUpdateOtherExpense = (id: string, field: string, value: any) => {
        setOtherExpenses(prev => prev.map(exp => {
            if (exp.id === id) {
                return { ...exp, [field]: value };
            }
            return exp;
        }));
    };

    const handleRemoveOtherExpense = (id: string) => {
        setOtherExpenses(prev => prev.filter(exp => exp.id !== id));
    };

    const handleAddTax = () => {
        setFormData((prev: any) => ({
            ...prev,
            gdTaxes: [
                ...(prev.gdTaxes || []),
                { id: Date.now().toString(), taxCodeId: "", taxName: "", calculation: "ASSESSED_VALUE", rate: 0, taxAmount: 0, isCapitalized: true, accountId: null }
            ]
        }));
    };

    // Helper: Auto-load standard GD duties for Non-EFS Commercial Imports
    const handleLoadStandardDuties = () => {
        const customsAcc = accounts.find((a: any) => a.code === '2170' || a.name.toLowerCase().includes('customs'));
        const inputStAcc = accounts.find((a: any) => a.code === '1160' || a.name.toLowerCase().includes('input tax'));
        const advItAcc = accounts.find((a: any) => a.code === '1170' || a.name.toLowerCase().includes('advance income'));

        const standardDuties = [
            { id: Date.now().toString() + '1', taxCodeId: '', taxName: 'Customs Duty (CD)', calculation: 'ASSESSED_VALUE', rate: 11, taxAmount: 0, isCapitalized: true, accountId: customsAcc?.id || null },
            { id: Date.now().toString() + '2', taxCodeId: '', taxName: 'Additional Customs Duty (ACD)', calculation: 'ASSESSED_VALUE', rate: 4, taxAmount: 0, isCapitalized: true, accountId: customsAcc?.id || null },
            { id: Date.now().toString() + '3', taxCodeId: '', taxName: 'Regulatory Duty (RD)', calculation: 'ASSESSED_VALUE', rate: 5, taxAmount: 0, isCapitalized: true, accountId: customsAcc?.id || null },
            { id: Date.now().toString() + '4', taxCodeId: '', taxName: 'Sales Tax (ST 18%)', calculation: 'ASSESSED_PLUS_DUTIES', rate: 18, taxAmount: 0, isCapitalized: false, accountId: inputStAcc?.id || null },
            { id: Date.now().toString() + '5', taxCodeId: '', taxName: 'Additional Sales Tax (AST 3%)', calculation: 'ASSESSED_PLUS_DUTIES', rate: 3, taxAmount: 0, isCapitalized: false, accountId: inputStAcc?.id || null },
            { id: Date.now().toString() + '6', taxCodeId: '', taxName: 'Advance Income Tax (Sec 148)', calculation: 'ASSESSED_PLUS_ALL', rate: 2, taxAmount: 0, isCapitalized: false, accountId: advItAcc?.id || null }
        ];

        setFormData((prev: any) => ({
            ...prev,
            gdTaxes: [...(prev.gdTaxes || []), ...standardDuties]
        }));
        showNotification('success', 'Standard Pakistan Customs GD Duties (CD, ACD, RD on Assessed Value; ST on Assessed+Duties; IT on Total) loaded!');
    };

    const handleRemoveTax = (id: string) => {
        setFormData((prev: any) => ({
            ...prev,
            gdTaxes: (prev.gdTaxes || []).filter((t: any) => t.id !== id)
        }));
    };

    const updateTax = (id: string, field: string, value: any) => {
        setFormData((prev: any) => ({
            ...prev,
            gdTaxes: (prev.gdTaxes || []).map((t: any) => {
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
                                updated.accountId = tc.accountId;
                            }
                        }
                    }
                    if (field === 'taxAmount') {
                        updated.taxAmount = isNaN(value) ? 0 : value;
                        updated.rate = 0;
                    }
                    return updated;
                }
                return t;
            })
        }));
    };

    const buildImportPayload = (status: 'DRAFT' | 'POSTED', validItems: any[]) => {
        const summary = calculateSummary();
        const dutyRates = getDutyRates();
        const finalTaxes = [...(formData.gdTaxes || [])];

        if (summary.insPKR > 0) {
            finalTaxes.push({
                taxName: `Marine Insurance (${insuranceType === 'PERCENT' ? `${insuranceValue}%` : insuranceType === 'FC' ? `$${insuranceValue}` : 'Fixed PKR'})`,
                rate: insuranceType === 'PERCENT' ? Number(insuranceValue) : 0,
                baseAmount: summary.totalAssessedPKR > 0 ? summary.totalAssessedPKR : summary.subtotal,
                taxAmount: summary.insPKR,
                isCapitalized: isInsuranceCapitalized,
                accountId: insuranceAccountId || null
            });
        }

        if (summary.landPKR > 0) {
            finalTaxes.push({
                taxName: `Landing Charges (${landingType === 'PERCENT' ? `${landingValue}%` : landingType === 'FC' ? `$${landingValue}` : 'Fixed PKR'})`,
                rate: landingType === 'PERCENT' ? Number(landingValue) : 0,
                baseAmount: summary.totalAssessedPKR > 0 ? (summary.totalAssessedPKR + summary.insPKR) : (summary.subtotal + summary.insPKR),
                taxAmount: summary.landPKR,
                isCapitalized: isLandingCapitalized,
                accountId: landingAccountId || null
            });
        }

        otherExpenses.forEach((exp: any) => {
            const amt = Number(exp.amount) || 0;
            if (amt > 0) {
                finalTaxes.push({
                    taxName: exp.narration ? `${exp.title || 'Other Landed Expense'} (${exp.narration})` : (exp.title || 'Other Landed Expense'),
                    calculation: 'OTHER_EXPENSE',
                    rate: 0,
                    baseAmount: amt,
                    taxAmount: amt,
                    isCapitalized: Boolean(exp.isCapitalized),
                    accountId: exp.accountId || null
                });
            }
        });

        const processedItemsToSubmit = validItems.map((it: any) => {
            const qty = Number(it.qty || 0);
            const assessedVal = Math.round(Number(it.assessedValuePKR || 0));
            const isAuto = it.isAutoDuties !== false;

            const autoCD = it.isEFS ? 0 : Math.round(assessedVal * (dutyRates.cdRate / 100));
            const autoRD = it.isEFS ? 0 : Math.round(assessedVal * (dutyRates.rdRate / 100));
            const autoACD = it.isEFS ? 0 : Math.round(assessedVal * (dutyRates.acdRate / 100));

            const cd = it.isEFS ? 0 : (isAuto ? autoCD : (it.cdAmount !== undefined && it.cdAmount !== null && it.cdAmount !== '' ? Number(it.cdAmount) : autoCD));
            const rd = it.isEFS ? 0 : (isAuto ? autoRD : (it.rdAmount !== undefined && it.rdAmount !== null && it.rdAmount !== '' ? Number(it.rdAmount) : autoRD));
            const acd = it.isEFS ? 0 : (isAuto ? autoACD : (it.acdAmount !== undefined && it.acdAmount !== null && it.acdAmount !== '' ? Number(it.acdAmount) : autoACD));
            const itp = qty > 0 ? Number(((assessedVal + cd + rd + acd) / qty).toFixed(4)) : 0;

            return {
                ...it,
                assessedValuePKR: assessedVal,
                cdAmount: cd,
                rdAmount: rd,
                acdAmount: acd,
                itpRate: itp
            };
        });

        return {
            ...formData,
            status,
            items: processedItemsToSubmit,
            gdTaxes: finalTaxes
        };
    };

    const handleSaveDraft = async () => {
        if (isSubmitting || isSavingDraft) return;
        const nowStr = new Date().toLocaleTimeString();

        if (!formData.supplierId) {
            try {
                localStorage.setItem('import_invoice_draft', JSON.stringify({ formData, otherExpenses, lastSavedAt: nowStr }));
                setLastSavedAt(nowStr);
                showNotification('info', 'Local draft saved! Select a Supplier to save it in Database as Draft.');
            } catch {
                showNotification('error', 'Failed to save local draft.');
            }
            return;
        }

        setIsSavingDraft(true);
        try {
            const validItems = formData.items.filter((i: any) => i.productId && Number(i.qty) > 0);
            const payload = buildImportPayload('DRAFT', validItems);
            const targetId = activeEditId || editId;
            const url = targetId ? `/api/finance/purchase/invoices/import?id=${targetId}` : '/api/finance/purchase/invoices/import';
            const method = targetId ? 'PUT' : 'POST';

            const res = await authenticatedFetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                const json = await res.json().catch(() => ({}));
                const savedId = json?.data?.id || targetId;
                const savedInvNo = json?.data?.invoiceNo || formData.invoiceNo;
                if (savedId && !targetId) {
                    setActiveEditId(savedId);
                    window.history.replaceState(null, '', `/finance/purchase/invoices/import?id=${savedId}`);
                }
                if (savedInvNo && savedInvNo !== formData.invoiceNo) {
                    setFormData((prev: any) => ({ ...prev, invoiceNo: savedInvNo }));
                }
                localStorage.removeItem('import_invoice_draft');
                setInvoiceStatus('DRAFT');
                setLastSavedAt(nowStr);
                showNotification('success', `Draft saved (${savedInvNo || 'INCOMPLETE'}) — GL/Stock not posted yet.`);
            } else {
                const json = await res.json().catch(() => ({}));
                showNotification('error', json.error || 'Failed to save draft.');
            }
        } catch {
            showNotification('error', 'Network error while saving draft.');
        } finally {
            setIsSavingDraft(false);
        }
    };

    // Ctrl+S / Cmd+S shortcut to save draft immediately
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                handleSaveDraft();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    });

    const handleSubmit = async () => {
        if (!formData.supplierId) {
            showNotification('error', 'Please select a Supplier / Import Account.');
            return;
        }

        const validItems = formData.items.filter((i: any) => i.productId && Number(i.qty) > 0);
        if (validItems.length === 0) {
            showNotification('error', 'Please add at least one valid item with quantity.');
            return;
        }

        setIsSubmitting(true);
        try {
            const payload = buildImportPayload('POSTED', validItems);
            const targetId = activeEditId || editId;
            const url = targetId 
                ? `/api/finance/purchase/invoices/import?id=${targetId}`
                : '/api/finance/purchase/invoices/import';
            const method = targetId ? 'PUT' : 'POST';

            const res = await authenticatedFetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                const json = await res.json().catch(() => ({}));
                localStorage.removeItem('import_invoice_draft');
                setInvoiceStatus('POSTED');
                showNotification('success', targetId ? 'Import Invoice updated and Journal Entry posted successfully!' : 'Import Invoice created and Journal Entry posted successfully!');
                setPostedInvoice({
                    id: json?.data?.id || targetId || "",
                    invoiceNo: json?.data?.invoiceNo || formData.invoiceNo || ""
                });
            } else {
                const json = await res.json();
                showNotification('error', json.error || (targetId ? 'Failed to update import invoice.' : 'Failed to create import invoice.'));
            }
        } catch (error) {
            showNotification('error', 'Network error while saving import invoice.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const supplierOptions = suppliers.map(s => ({
        value: s.id,
        label: `${s.code ? `${s.code} - ` : ''}${s.name}`
    }));

    const productOptions = products.map(p => {
        const catName = p.Category?.name || p.category?.name || '-';
        const hs = p.hsCode ? ` (HS: ${p.hsCode})` : '';
        return {
            value: p.id,
            label: `${p.name} [${catName}]${hs} - ${p.code}`
        };
    });

    const isAnyEfs = formData.items.some((it: any) => it.isEFS);
    const summary = calculateSummary();

    if (isLoadingInvoice) {
        return (
            <MainLayout>
                <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
                    <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-sm font-semibold text-muted-foreground">Loading Import Invoice for Editing...</p>
                </div>
            </MainLayout>
        );
    }

    return (
        <MainLayout>
            <div className="w-full max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-8 space-y-6 pb-36 animate-in fade-in duration-500">
                {/* Header Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <button 
                        onClick={() => router.back()}
                        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-semibold text-sm cursor-pointer"
                    >
                        <ArrowLeft size={16} /> Back to Invoices
                    </button>
                    <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                        {isAnyEfs && (
                            <span className="flex items-center gap-1.5 text-xs font-bold px-3.5 py-1 bg-amber-500/10 text-amber-500 border border-amber-500/30 rounded-full uppercase tracking-wider">
                                <ShieldCheck size={14} /> EFS Duty Exempted Scheme
                            </span>
                        )}
                        <span className="text-xs font-bold px-3 py-1 bg-primary/10 text-primary border border-primary/25 rounded-full uppercase tracking-wider">
                            Direct Import Purchase (GD)
                        </span>
                    </div>
                </div>

                {/* Import Header Card */}
                <div className="bg-gradient-to-br from-card via-primary/[0.03] to-primary/[0.10] rounded-2xl p-5 sm:p-8 shadow-sm relative border border-primary/20 z-10">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
                        {/* Title Header */}
                        <div className="lg:col-span-3 space-y-4">
                            <div>
                                <div className="flex items-center gap-2 mb-2 flex-wrap">
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary/10 text-primary border border-primary/25">
                                        ● {(activeEditId || editId) ? 'Edit Import Bill' : 'Direct Import Bill'}
                                    </span>
                                    <span className={cn(
                                        "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border",
                                        invoiceStatus === 'DRAFT'
                                            ? "bg-amber-500/10 text-amber-500 border-amber-500/30"
                                            : "bg-status-posted/10 text-status-posted border-status-posted/25"
                                    )}>
                                        {invoiceStatus === 'DRAFT' ? 'DRAFT / INCOMPLETE' : 'POSTED'}
                                    </span>
                                    {lastSavedAt && (
                                        <span className="text-[11px] text-muted-foreground font-mono">
                                            Saved {lastSavedAt}
                                        </span>
                                    )}
                                </div>
                                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                                    {editId ? `Edit Import Bill (${formData.invoiceNo || 'IMP'})` : 'New Import Bill'}
                                </h1>
                                <p className="text-muted-foreground text-xs sm:text-sm mt-1 leading-relaxed">
                                    {editId 
                                        ? 'Modify Goods Declaration (GD), EFS, duties, and landed valuation.' 
                                        : 'Direct Goods Declaration (GD) & Commercial Import Invoice with EFS & ITP calculation.'}
                                </p>
                            </div>
                        </div>
                        
                        {/* Import Details Form */}
                        <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Building2 size={14} className="text-primary" /> Import Account / Supplier <span className="text-destructive">*</span>
                                </label>
                                <Combobox
                                    options={supplierOptions}
                                    value={formData.supplierId}
                                    onChange={(val) => setFormData({ ...formData, supplierId: val })}
                                    placeholder="Select import account..."
                                    className="w-full"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Building2 size={14} className="text-primary" /> Beneficiary (Foreign Exporter)
                                </label>
                                <input
                                    type="text"
                                    value={formData.beneficiaryName || ''}
                                    onChange={(e) => setFormData({ ...formData, beneficiaryName: e.target.value })}
                                    placeholder="e.g. Shaoxing Textiles Co."
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Warehouse size={14} className="text-primary" /> Target Warehouse (Optional)
                                </label>
                                <select
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm"
                                    value={formData.warehouseId}
                                    onChange={(e) => setFormData({ ...formData, warehouseId: e.target.value })}
                                >
                                    <option value="">Choose Warehouse (Optional)...</option>
                                    {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                                </select>
                            </div>

                            {/* GD & BL Info */}
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
                                    <FileText size={14} /> GD Number
                                </label>
                                <input
                                    type="text"
                                    value={formData.gdNumber || ''}
                                    onChange={(e) => setFormData({ ...formData, gdNumber: e.target.value })}
                                    placeholder="e.g. KAPE-HC-12345-2026"
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-primary/30 text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm font-semibold font-mono"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <FileText size={14} className="text-primary" /> BL Number
                                </label>
                                <input
                                    type="text"
                                    value={formData.blNumber || ''}
                                    onChange={(e) => setFormData({ ...formData, blNumber: e.target.value })}
                                    placeholder="e.g. MAEU12345678"
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm font-mono"
                                />
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Calendar size={14} className="text-primary" /> Invoice Date
                                </label>
                                <input
                                    type="date"
                                    value={formData.date}
                                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground font-mono outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary text-sm"
                                />
                            </div>

                            {/* Dual Exchange Rates */}
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-status-posted uppercase tracking-wider" title="Commercial Bank exchange rate charged when retiring shipping documents">
                                    <Calculator size={14} /> Bank Doc Rate (PKR)
                                </label>
                                <input
                                    type="number"
                                    step="0.0001"
                                    value={formData.docExchangeRate || ''}
                                    onChange={(e) => handleExchangeRateChange('docExchangeRate', parseFloat(e.target.value))}
                                    placeholder="e.g. 280.50"
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-status-posted/40 text-status-posted outline-none focus:ring-2 focus:ring-status-posted/25 text-sm font-bold font-mono tabular-nums"
                                />
                                <span className="text-[10px] text-muted-foreground block">Supplier commercial cost rate</span>
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-amber-500 uppercase tracking-wider" title="Customs/National Bank exchange rate printed on GD for duties">
                                    <Calculator size={14} /> Customs GD Rate (PKR)
                                </label>
                                <input
                                    type="number"
                                    step="0.0001"
                                    value={formData.customsExchangeRate || ''}
                                    onChange={(e) => handleExchangeRateChange('customsExchangeRate', parseFloat(e.target.value))}
                                    placeholder="e.g. 278.20"
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-amber-500/40 text-amber-500 outline-none focus:ring-2 focus:ring-amber-500/25 text-sm font-bold font-mono tabular-nums"
                                />
                                <span className="text-[10px] text-muted-foreground block">GD duty assessment currency rate</span>
                            </div>

                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wider">
                                    <Calculator size={14} className="text-primary" /> Foreign Total (Invoice Val)
                                </label>
                                <input
                                    type="number"
                                    value={formData.foreignTotal || ''}
                                    onChange={(e) => setFormData({ ...formData, foreignTotal: parseFloat(e.target.value) })}
                                    placeholder="0.00"
                                    className="w-full h-10 px-3 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-sm font-semibold font-mono tabular-nums"
                                />
                                <span className="text-[10px] text-muted-foreground block">Foreign currency sum</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Items Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-visible">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20 rounded-t-2xl">
                        <div className="flex items-center gap-3 flex-wrap">
                            <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                                <Receipt size={20} className="text-primary" /> Billed Items
                            </h2>
                            {isAnyEfs && (
                                <span className="px-3 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-500 font-bold text-xs rounded-xl">
                                    ● EFS ACTIVE: CD, RD, ACD, ST, IT = 0 (Exempt)
                                </span>
                            )}
                        </div>
                        <button 
                            onClick={handleAddItem}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-sm hover:bg-primary/15 transition-colors cursor-pointer"
                        >
                            <Plus size={16} /> Add Product
                        </button>
                    </div>

                    <div className="p-4 sm:p-6 overflow-x-auto">
                        <div className="min-w-[850px]">
                            <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className="col-span-4">Product</div>
                                <div className="col-span-2">Unit</div>
                                <div className="col-span-2 text-right">Bill Qty</div>
                                <div className="col-span-2 text-right">Supplier Rate ($)</div>
                                <div className="col-span-1 text-center">EFS</div>
                                <div className="col-span-1 text-center">Action</div>
                            </div>

                            <div className="space-y-4">
                                {formData.items.map((item: any) => {
                                    const qty = Number(item.qty || 0);
                                    const foreignRate = Number(item.foreignRate || 0);
                                    const totalFC = qty * foreignRate;
                                    const assessedValPKR = Number(item.assessedValuePKR || 0);

                                    const isAutoDuties = item.isAutoDuties !== false;

                                    // Duty rates from gdTaxes below
                                    const dutyRates = getDutyRates();

                                    // CD, RD, ACD: directly calculated on Assessed Value (PKR)
                                    const autoCD = item.isEFS ? 0 : Math.round(assessedValPKR * (dutyRates.cdRate / 100));
                                    const autoRD = item.isEFS ? 0 : Math.round(assessedValPKR * (dutyRates.rdRate / 100));
                                    const autoACD = item.isEFS ? 0 : Math.round(assessedValPKR * (dutyRates.acdRate / 100));

                                    const effectiveCD = item.isEFS ? 0 : (isAutoDuties ? autoCD : (item.cdAmount !== undefined && item.cdAmount !== null && item.cdAmount !== '' ? Number(item.cdAmount) : autoCD));
                                    const effectiveRD = item.isEFS ? 0 : (isAutoDuties ? autoRD : (item.rdAmount !== undefined && item.rdAmount !== null && item.rdAmount !== '' ? Number(item.rdAmount) : autoRD));
                                    const effectiveACD = item.isEFS ? 0 : (isAutoDuties ? autoACD : (item.acdAmount !== undefined && item.acdAmount !== null && item.acdAmount !== '' ? Number(item.acdAmount) : autoACD));

                                    // ITP Rate = (Assessed Value + RD + CD + ACD) / qty
                                    const calculatedITPRate = qty > 0 ? ((assessedValPKR + effectiveCD + effectiveRD + effectiveACD) / qty) : 0;

                                    return (
                                        <div key={item.id} className="bg-muted/25 p-4 sm:p-5 rounded-xl border border-border/80 space-y-4 transition-all hover:border-primary/30">
                                            {/* Tier 1: Product, Qty, Commercial Supplier Rate */}
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-center">
                                                <div className="lg:col-span-4">
                                                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Product</label>
                                                    <Combobox
                                                        options={productOptions}
                                                        value={item.productId}
                                                        onChange={(val) => updateItem(item.id, 'productId', val)}
                                                        placeholder="Select product..."
                                                        searchPlaceholder="Search products by name, category, HS code..."
                                                        className="w-full"
                                                    />
                                                </div>

                                                <div className="lg:col-span-2">
                                                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Unit</label>
                                                    <Combobox
                                                        options={units.map(u => ({ value: u.id, label: u.name }))}
                                                        value={item.unitId || ''}
                                                        onChange={(val) => updateItem(item.id, 'unitId', val)}
                                                        placeholder="Unit..."
                                                        searchPlaceholder="Search units..."
                                                        className="w-full"
                                                    />
                                                </div>

                                                <div className="lg:col-span-2">
                                                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1 text-right">Bill Qty</label>
                                                    <input
                                                        type="number"
                                                        value={item.qty || ''}
                                                        onChange={e => updateItem(item.id, 'qty', parseFloat(e.target.value))}
                                                        placeholder="0"
                                                        min="0"
                                                        className="w-full p-2.5 rounded-xl bg-background border border-primary/30 text-primary outline-none focus:ring-2 focus:ring-primary/25 font-bold font-mono tabular-nums text-sm text-right"
                                                    />
                                                </div>
                                                
                                                <div className="lg:col-span-2">
                                                    <div className="flex justify-between items-center mb-1">
                                                        <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Supplier Rate ($)</label>
                                                        {totalFC > 0 && (
                                                            <span className="text-[10px] font-bold font-mono text-status-posted">
                                                                Total: ${totalFC.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <input
                                                        type="number"
                                                        step="0.001"
                                                        value={item.foreignRate || ''}
                                                        onChange={e => updateItem(item.id, 'foreignRate', parseFloat(e.target.value))}
                                                        placeholder="0.00"
                                                        min="0"
                                                        className="w-full p-2.5 rounded-xl bg-background border border-border outline-none focus:ring-2 focus:ring-primary/25 text-sm font-semibold font-mono tabular-nums text-right text-foreground"
                                                    />
                                                </div>

                                                <div className="lg:col-span-1 text-center">
                                                    <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">EFS</label>
                                                    <label className="relative inline-flex items-center cursor-pointer">
                                                        <input 
                                                            type="checkbox" 
                                                            className="sr-only peer" 
                                                            checked={item.isEFS}
                                                            onChange={e => updateItem(item.id, 'isEFS', e.target.checked)}
                                                        />
                                                        <div className="w-8 h-4 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-card after:border-border after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500"></div>
                                                    </label>
                                                    {item.isEFS && <span className="text-[9px] block font-bold text-amber-500 tracking-tighter">DUTY-FREE</span>}
                                                </div>

                                                <div className="lg:col-span-1 flex justify-center items-center pt-4">
                                                    <button 
                                                        onClick={() => handleRemoveItem(item.id)}
                                                        className="p-2.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                                        title="Remove Item"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Tier 2: Customs Assessed Value & ITP Formula Breakdown */}
                                            <div className="bg-card/80 p-3.5 sm:p-4 rounded-xl border border-border flex flex-wrap items-center gap-4 sm:gap-5 text-sm">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-muted-foreground uppercase tracking-wider text-xs">Assessed Rate ($):</span>
                                                    <input
                                                        type="number"
                                                        step="0.0001"
                                                        value={item.assessedRate || ''}
                                                        onChange={e => updateItem(item.id, 'assessedRate', parseFloat(e.target.value))}
                                                        placeholder="Rate ($)"
                                                        className="w-28 p-2 rounded-xl bg-background border border-border text-right font-semibold font-mono tabular-nums text-xs text-foreground"
                                                    />
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-primary uppercase tracking-wider text-xs" title="GD printed Assessed Value in PKR (includes customs insurance & landing)">
                                                        Assessed Value (PKR):
                                                    </span>
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        value={item.assessedValuePKR || ''}
                                                        onChange={e => updateItem(item.id, 'assessedValuePKR', parseFloat(e.target.value))}
                                                        placeholder="As per GD in PKR"
                                                        className="w-40 p-2 rounded-xl bg-background border border-primary/40 text-right font-bold font-mono tabular-nums text-xs text-primary outline-none focus:ring-2 focus:ring-primary/25 shadow-sm"
                                                    />
                                                </div>

                                                {item.isEFS ? (
                                                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-status-posted/10 border border-status-posted/25 text-status-posted font-bold text-xs">
                                                        <ShieldCheck size={16} />
                                                        <span>EFS EXEMPT: CD, RD &amp; ACD = Rs. 0 (Duty-Free under SRO 957(I)/2021)</span>
                                                    </div>
                                                ) : (
                                                    <>
                                                        {/* Toggle: % Auto from GD vs Manual PKR */}
                                                        <div className="flex items-center bg-muted/50 p-0.5 rounded-xl border border-border">
                                                            <button
                                                                type="button"
                                                                onClick={() => updateItem(item.id, 'isAutoDuties', true)}
                                                                className={cn(
                                                                    "px-2.5 py-1 rounded-lg text-[10px] font-bold tracking-tight transition-all flex items-center gap-1 cursor-pointer",
                                                                    isAutoDuties
                                                                        ? "bg-primary text-primary-foreground shadow-sm"
                                                                        : "text-muted-foreground hover:text-foreground"
                                                                )}
                                                                title="Auto-calculate duties from GD % table below"
                                                            >
                                                                <Percent size={11} /> Auto %
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => updateItem(item.id, 'isAutoDuties', false)}
                                                                className={cn(
                                                                    "px-2.5 py-1 rounded-lg text-[10px] font-bold tracking-tight transition-all flex items-center gap-1 cursor-pointer",
                                                                    !isAutoDuties
                                                                        ? "bg-amber-600 text-white shadow-sm"
                                                                        : "text-muted-foreground hover:text-foreground"
                                                                )}
                                                                title="Enter custom PKR amounts manually"
                                                            >
                                                                <SlidersHorizontal size={11} /> Manual
                                                            </button>
                                                        </div>

                                                        {/* CD */}
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-bold text-muted-foreground uppercase tracking-wider text-[11px]">
                                                                CD {isAutoDuties && dutyRates.cdRate > 0 ? `(${dutyRates.cdRate}%)` : '(PKR)'}:
                                                            </span>
                                                            <input
                                                                type="number"
                                                                value={isAutoDuties ? (autoCD || '') : (item.cdAmount !== undefined && item.cdAmount !== null ? item.cdAmount : '')}
                                                                onChange={e => updateItem(item.id, 'cdAmount', e.target.value === '' ? '' : parseFloat(e.target.value))}
                                                                disabled={isAutoDuties}
                                                                placeholder={isAutoDuties ? `${autoCD.toLocaleString()}` : "0"}
                                                                className={cn(
                                                                    "w-24 p-1.5 rounded-xl border text-right font-bold font-mono tabular-nums text-xs transition-all",
                                                                    isAutoDuties 
                                                                        ? "bg-muted/50 border-border text-primary cursor-not-allowed select-none"
                                                                        : "bg-background border-amber-500/50 text-foreground focus:ring-2 focus:ring-amber-500/25"
                                                                )}
                                                            />
                                                        </div>

                                                        {/* RD */}
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-bold text-muted-foreground uppercase tracking-wider text-[11px]">
                                                                RD {isAutoDuties && dutyRates.rdRate > 0 ? `(${dutyRates.rdRate}%)` : '(PKR)'}:
                                                            </span>
                                                            <input
                                                                type="number"
                                                                value={isAutoDuties ? (autoRD || '') : (item.rdAmount !== undefined && item.rdAmount !== null ? item.rdAmount : '')}
                                                                onChange={e => updateItem(item.id, 'rdAmount', e.target.value === '' ? '' : parseFloat(e.target.value))}
                                                                disabled={isAutoDuties}
                                                                placeholder={isAutoDuties ? `${autoRD.toLocaleString()}` : "0"}
                                                                className={cn(
                                                                    "w-24 p-1.5 rounded-xl border text-right font-bold font-mono tabular-nums text-xs transition-all",
                                                                    isAutoDuties 
                                                                        ? "bg-muted/50 border-border text-primary cursor-not-allowed select-none"
                                                                        : "bg-background border-amber-500/50 text-foreground focus:ring-2 focus:ring-amber-500/25"
                                                                )}
                                                            />
                                                        </div>

                                                        {/* ACD */}
                                                        <div className="flex items-center gap-1.5">
                                                            <span className="font-bold text-muted-foreground uppercase tracking-wider text-[11px]">
                                                                ACD {isAutoDuties && dutyRates.acdRate > 0 ? `(${dutyRates.acdRate}%)` : '(PKR)'}:
                                                            </span>
                                                            <input
                                                                type="number"
                                                                value={isAutoDuties ? (autoACD || 0) : (item.acdAmount !== undefined && item.acdAmount !== null ? item.acdAmount : '')}
                                                                onChange={e => updateItem(item.id, 'acdAmount', e.target.value === '' ? '' : parseFloat(e.target.value))}
                                                                disabled={isAutoDuties}
                                                                placeholder="0"
                                                                className={cn(
                                                                    "w-24 p-1.5 rounded-xl border text-right font-bold font-mono tabular-nums text-xs transition-all",
                                                                    isAutoDuties 
                                                                        ? "bg-muted/50 border-border text-primary cursor-not-allowed select-none"
                                                                        : "bg-background border-amber-500/50 text-foreground focus:ring-2 focus:ring-amber-500/25"
                                                                )}
                                                            />
                                                        </div>
                                                    </>
                                                )}

                                                {/* Calculated ITP Rate Badge */}
                                                <div className="ml-auto flex items-center gap-3">
                                                    <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">(Assessed + Duties)/Qty:</span>
                                                    <span className="px-3.5 py-1.5 bg-amber-500/10 border border-amber-500/25 text-amber-500 rounded-xl font-bold font-mono tabular-nums text-xs sm:text-sm whitespace-nowrap">
                                                        ITP Rate: Rs. {calculatedITPRate.toFixed(2)} / unit
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {formData.items.length === 0 && (
                                    <div className="text-center p-12 border-2 border-dashed border-border rounded-2xl text-muted-foreground font-semibold flex flex-col items-center justify-center gap-3">
                                        <p>No items added yet. Click below to add an import product.</p>
                                        <button
                                            onClick={handleAddItem}
                                            className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-semibold hover:bg-primary/90 transition-colors flex items-center gap-2 cursor-pointer"
                                        >
                                            <Plus size={14} /> Add Product
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Insurance & Landing Charges Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-border">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500">
                                <Anchor size={20} />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                                    Landed Charges (Insurance &amp; Landing Charges)
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    Marine Insurance &amp; Port Landing Charges capitalized into inventory cost (IAS 2).
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={cn(
                                "text-[11px] font-bold px-3 py-1 rounded-full border transition-all",
                                (isInsuranceCapitalized || isLandingCapitalized)
                                    ? "bg-status-posted/10 text-status-posted border-status-posted/25"
                                    : "bg-muted text-muted-foreground border-border"
                            )}>
                                {(isInsuranceCapitalized && isLandingCapitalized) 
                                    ? "● Both Capitalized to Stock Cost"
                                    : (isInsuranceCapitalized || isLandingCapitalized)
                                        ? "● Partial Capitalization"
                                        : "○ Expensed Only (Not in Stock)"}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
                        {/* 1. Marine Insurance */}
                        <div className="bg-muted/25 p-5 rounded-xl border border-border/80 space-y-4">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                                <label className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                                    <ShieldCheck size={16} className="text-sky-500" /> Marine Insurance
                                </label>
                                <div className="flex items-center gap-3">
                                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 cursor-pointer bg-background px-2.5 py-1 rounded-lg border border-border shadow-sm">
                                        <input 
                                            type="checkbox" 
                                            checked={isInsuranceCapitalized} 
                                            onChange={e => setIsInsuranceCapitalized(e.target.checked)} 
                                            className="rounded border-border text-primary focus:ring-primary h-3.5 w-3.5" 
                                        />
                                        <span className={cn(isInsuranceCapitalized ? "text-status-posted font-bold" : "text-muted-foreground")}>
                                            {isInsuranceCapitalized ? 'Add to Cost' : 'Expense'}
                                        </span>
                                    </label>
                                    <span className="text-xs font-bold font-mono tabular-nums text-sky-500">
                                        Calculated: Rs. {summary.insPKR.toLocaleString()}
                                    </span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                                <div className="sm:col-span-5">
                                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Calculation Method</label>
                                    <div className="relative">
                                        <select
                                            value={insuranceType}
                                            onChange={(e) => handleInsuranceChange(e.target.value as any, insuranceValue)}
                                            className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground font-semibold text-xs outline-none focus:ring-2 focus:ring-primary/25"
                                        >
                                            <option value="PERCENT">% (Assessed Value x 1%)</option>
                                            <option value="FC">$ (Foreign Currency at GD Rate)</option>
                                            <option value="PKR">PKR (Direct Rupees)</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="sm:col-span-3">
                                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                                        {insuranceType === 'PERCENT' ? 'Rate (%)' : insuranceType === 'FC' ? 'Amount ($)' : 'Amount (PKR)'}
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={insuranceValue}
                                        onChange={(e) => handleInsuranceChange(insuranceType, parseFloat(e.target.value) || 0)}
                                        placeholder="0.00"
                                        className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground font-bold font-mono tabular-nums text-sm text-right outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>

                                <div className="sm:col-span-4">
                                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Credit Account (Payable)</label>
                                    <Combobox
                                        options={accounts.map(a => ({ value: a.id, label: `${a.code} - ${a.name}` }))}
                                        value={insuranceAccountId}
                                        onChange={(val) => setInsuranceAccountId(val)}
                                        placeholder="Insurance Payable..."
                                        className="w-full text-xs"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* 2. Landing Charges */}
                        <div className="bg-muted/25 p-5 rounded-xl border border-border/80 space-y-4">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                                <label className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                                    <Anchor size={16} className="text-amber-500" /> Landing Charges
                                </label>
                                <div className="flex items-center gap-3">
                                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 cursor-pointer bg-background px-2.5 py-1 rounded-lg border border-border shadow-sm">
                                        <input 
                                            type="checkbox" 
                                            checked={isLandingCapitalized} 
                                            onChange={e => setIsLandingCapitalized(e.target.checked)} 
                                            className="rounded border-border text-amber-500 focus:ring-amber-500 h-3.5 w-3.5" 
                                        />
                                        <span className={cn(isLandingCapitalized ? "text-status-posted font-bold" : "text-muted-foreground")}>
                                            {isLandingCapitalized ? 'Add to Cost' : 'Expense'}
                                        </span>
                                    </label>
                                    <span className="text-xs font-bold font-mono tabular-nums text-amber-500">
                                        Calculated: Rs. {summary.landPKR.toLocaleString()}
                                    </span>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                                <div className="sm:col-span-5">
                                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Calculation Method</label>
                                    <div className="relative">
                                        <select
                                            value={landingType}
                                            onChange={(e) => handleLandingChange(e.target.value as any, landingValue)}
                                            className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground font-semibold text-xs outline-none focus:ring-2 focus:ring-primary/25"
                                        >
                                            <option value="PERCENT">% ((Assessed + Insurance) x 1%)</option>
                                            <option value="FC">$ (Foreign Currency at GD Rate)</option>
                                            <option value="PKR">PKR (Direct Rupees)</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="sm:col-span-3">
                                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                                        {landingType === 'PERCENT' ? 'Rate (%)' : landingType === 'FC' ? 'Amount ($)' : 'Amount (PKR)'}
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={landingValue}
                                        onChange={(e) => handleLandingChange(landingType, parseFloat(e.target.value) || 0)}
                                        placeholder="0.00"
                                        className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground font-bold font-mono tabular-nums text-sm text-right outline-none focus:ring-2 focus:ring-primary/25"
                                    />
                                </div>

                                <div className="sm:col-span-4">
                                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">Credit Account (Payable)</label>
                                    <Combobox
                                        options={accounts.map(a => ({ value: a.id, label: `${a.code} - ${a.name}` }))}
                                        value={landingAccountId}
                                        onChange={(val) => setLandingAccountId(val)}
                                        placeholder="Port/Clearing Payable..."
                                        className="w-full text-xs"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Taxes & Charges Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-visible">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-wrap justify-between items-center gap-4 bg-muted/20 rounded-t-2xl">
                        <div>
                            <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                                <Receipt size={20} className="text-primary" /> Customs Duties &amp; Taxes (GD)
                            </h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                CD, RD, ACD (Capitalized to Stock), and Sales Tax 18% &amp; Advance Income Tax Sec 148 (Adjustable Receivables).
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                            {!isAnyEfs && (
                                <button
                                    onClick={handleLoadStandardDuties}
                                    className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 text-amber-500 border border-amber-500/25 rounded-xl font-semibold text-xs hover:bg-amber-500/20 transition-colors cursor-pointer"
                                    title="Auto-fill CD, ACD, RD, ST 18%, AST 3%, IT Sec 148"
                                >
                                    <Sparkles size={14} /> + Add Standard GD Duties (CD, RD, ST, IT)
                                </button>
                            )}
                            <button 
                                onClick={handleAddTax}
                                className="flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-sm hover:bg-primary/15 transition-colors cursor-pointer"
                            >
                                <Plus size={16} /> Add Tax
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-6 overflow-x-auto">
                        <div className="min-w-[850px]">
                            <div className="grid grid-cols-12 gap-4 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className="col-span-2">Tax Type / Name</div>
                                <div className="col-span-2">Account</div>
                                <div className="col-span-2">Calculate On</div>
                                <div className="col-span-1 text-right">Base</div>
                                <div className="col-span-1 text-right">Rate %</div>
                                <div className="col-span-2 text-right">PKR Amount</div>
                                <div className="col-span-1 text-center">Capit.</div>
                                <div className="col-span-1 text-center">Act</div>
                            </div>

                            <div className="space-y-3">
                                {(formData.gdTaxes || []).map((tax: any, index: number) => {
                                    const computed = summary.calculatedTaxes[index];
                                    return (
                                        <div key={tax.id} className="grid grid-cols-12 gap-4 items-center bg-muted/25 p-3 rounded-xl border border-border/70 transition-all hover:border-primary/30">
                                            <div className="col-span-2">
                                                <input
                                                    type="text"
                                                    value={tax.taxName || ''}
                                                    onChange={(e) => updateTax(tax.id, 'taxName', e.target.value)}
                                                    placeholder="Tax / Duty Name..."
                                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25"
                                                />
                                            </div>
                                            <div className="col-span-2">
                                                <Combobox
                                                    options={accounts.map(a => ({ value: a.id, label: `${a.code} - ${a.name}` }))}
                                                    value={tax.accountId || ''}
                                                    onChange={(val) => updateTax(tax.id, 'accountId', val)}
                                                    placeholder="Target Account..."
                                                    searchPlaceholder="Search accounts..."
                                                    className="w-full text-xs"
                                                />
                                            </div>
                                            <div className="col-span-2">
                                                <Combobox
                                                    options={[
                                                        { value: 'ASSESSED_VALUE', label: 'Customs Base (Assessed+Ins+Land for CD, RD, ACD)' },
                                                        { value: 'ASSESSED_PLUS_DUTIES', label: 'Customs Base + Duties (for ST 18% / AST 3%)' },
                                                        { value: 'ASSESSED_PLUS_ALL', label: 'Customs Base + Duties + ST (for IT Sec 148)' },
                                                        { value: 'PREVIOUS_TOTAL', label: 'Previous Row Total (Cascading)' },
                                                        { value: 'NET_TOTAL', label: 'Commercial Invoice Value (PKR)' }
                                                    ]}
                                                    value={tax.calculation}
                                                    onChange={(val) => updateTax(tax.id, 'calculation', val)}
                                                    placeholder="Calculate On..."
                                                    searchPlaceholder="Search options..."
                                                    className="w-full text-xs"
                                                />
                                            </div>
                                            <div className="col-span-1 text-right font-mono tabular-nums font-medium text-muted-foreground text-xs">
                                                {Math.round(computed?.baseAmount || 0).toLocaleString()}
                                            </div>
                                            <div className="col-span-1">
                                                <input
                                                    type="number"
                                                    value={tax.rate || ''}
                                                    onChange={e => updateTax(tax.id, 'rate', parseFloat(e.target.value))}
                                                    placeholder="0"
                                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 text-xs font-mono tabular-nums text-right"
                                                />
                                            </div>
                                            <div className="col-span-2 text-right font-bold font-mono tabular-nums text-foreground text-sm">
                                                {Math.round(computed?.taxAmount || 0).toLocaleString()}
                                            </div>
                                            <div className="col-span-1 flex flex-col items-center justify-center">
                                                <label className="relative inline-flex items-center cursor-pointer">
                                                    <input 
                                                        type="checkbox" 
                                                        className="sr-only peer" 
                                                        checked={tax.isCapitalized}
                                                        onChange={e => updateTax(tax.id, 'isCapitalized', e.target.checked)}
                                                    />
                                                    <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-card after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                                                </label>
                                                <span className="text-[9px] font-bold text-muted-foreground mt-0.5">
                                                    {tax.isCapitalized ? 'Stock Cost' : 'Receivable'}
                                                </span>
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
                                {(formData.gdTaxes || []).length === 0 && (
                                    <div className="text-center p-8 border-2 border-dashed border-border rounded-2xl text-muted-foreground font-semibold text-sm">
                                        No customs duties added yet. Click &quot;+ Add Standard GD Duties&quot; for commercial imports, or leave blank if 100% EFS exempt.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Other Landed Expenses Section */}
                <div className="bg-card rounded-2xl border border-border shadow-sm overflow-visible">
                    <div className="p-4 sm:p-6 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-4 bg-muted/20 rounded-t-2xl">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                                <Truck size={20} />
                            </div>
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                                    Other Import Landed Expenses
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Clearing agent fees, Shipping line (DO), Container detention/demurrage, Port wharfage, Cartage &amp; Inland freight.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <button 
                                type="button"
                                onClick={handleAddOtherExpense}
                                className="flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary border border-primary/20 rounded-xl font-semibold text-xs hover:bg-primary/15 transition-colors cursor-pointer"
                            >
                                <Plus size={14} /> Add Landed Expense
                            </button>
                        </div>
                    </div>

                    <div className="p-4 sm:p-6 overflow-x-auto">
                        <div className="min-w-[850px]">
                            <div className="grid grid-cols-12 gap-3 mb-3 px-4 py-2.5 rounded-xl bg-primary/12 border border-primary/20 text-[11px] font-bold uppercase tracking-wider text-foreground">
                                <div className="col-span-3">Expense Name</div>
                                <div className="col-span-2 text-right">Amount (PKR)</div>
                                <div className="col-span-3">Credit Account (Payable / Cash)</div>
                                <div className="col-span-1 text-center">Add to Cost</div>
                                <div className="col-span-2">Narration / Remarks</div>
                                <div className="col-span-1 text-center">Action</div>
                            </div>

                            <div className="space-y-3">
                                {otherExpenses.map((exp: any) => (
                                    <div key={exp.id} className="grid grid-cols-12 gap-3 items-center bg-muted/25 p-3.5 rounded-xl border border-border/70 transition-all hover:border-primary/30">
                                        <div className="col-span-3">
                                            <input
                                                type="text"
                                                list="expense-suggestions"
                                                value={exp.title || ''}
                                                onChange={e => handleUpdateOtherExpense(exp.id, 'title', e.target.value)}
                                                placeholder="Expense Name (e.g. Clearing Agent)..."
                                                className="w-full p-2.5 rounded-xl bg-background border border-border text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/25"
                                            />
                                            <datalist id="expense-suggestions">
                                                <option value="Clearing Agent Charges / Commission" />
                                                <option value="Delivery Order (DO) / Shipping Line Charges" />
                                                <option value="Container Detention & Demurrage Charges" />
                                                <option value="Port Wharfage & Handling Dues" />
                                                <option value="Inland Cartage / Transportation to Warehouse" />
                                                <option value="Customs Examination & Survey Fees" />
                                            </datalist>
                                        </div>

                                        <div className="col-span-2">
                                            <input
                                                type="number"
                                                min="0"
                                                step="1"
                                                value={exp.amount}
                                                onChange={e => handleUpdateOtherExpense(exp.id, 'amount', e.target.value === '' ? '' : parseFloat(e.target.value))}
                                                placeholder="0"
                                                className="w-full p-2.5 rounded-xl bg-background border border-border text-xs font-bold font-mono tabular-nums text-right text-foreground outline-none focus:ring-2 focus:ring-primary/25"
                                            />
                                        </div>

                                        <div className="col-span-3">
                                            <Combobox
                                                options={accounts.map(a => ({ value: a.id, label: `${a.code} - ${a.name}` }))}
                                                value={exp.accountId || ''}
                                                onChange={val => handleUpdateOtherExpense(exp.id, 'accountId', val)}
                                                placeholder="Select Payable / Cash Account..."
                                                searchPlaceholder="Search accounts..."
                                                className="w-full text-xs"
                                            />
                                        </div>

                                        <div className="col-span-1 flex flex-col items-center justify-center">
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input 
                                                    type="checkbox" 
                                                    className="sr-only peer" 
                                                    checked={exp.isCapitalized}
                                                    onChange={e => handleUpdateOtherExpense(exp.id, 'isCapitalized', e.target.checked)}
                                                />
                                                <div className="w-9 h-5 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-card after:border-border after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-status-posted"></div>
                                            </label>
                                            <span className={cn("text-[9px] font-bold mt-0.5 tracking-tight", exp.isCapitalized ? "text-status-posted" : "text-muted-foreground")}>
                                                {exp.isCapitalized ? 'Stock Cost' : 'Expense'}
                                            </span>
                                        </div>

                                        <div className="col-span-2">
                                            <input
                                                type="text"
                                                value={exp.narration || ''}
                                                onChange={e => handleUpdateOtherExpense(exp.id, 'narration', e.target.value)}
                                                placeholder="Narration (e.g. BL #, Cheque #)..."
                                                className="w-full p-2.5 rounded-xl bg-background border border-border text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/25"
                                            />
                                        </div>

                                        <div className="col-span-1 flex justify-center">
                                            <button 
                                                type="button"
                                                onClick={() => handleRemoveOtherExpense(exp.id)}
                                                className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                                title="Remove expense"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                ))}

                                {otherExpenses.length === 0 && (
                                    <div className="text-center p-8 border-2 border-dashed border-border rounded-2xl text-muted-foreground font-semibold text-xs flex flex-col items-center justify-center gap-2">
                                        <p>No additional import landed expenses added.</p>
                                        <button
                                            type="button"
                                            onClick={handleAddOtherExpense}
                                            className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-semibold hover:bg-primary/90 transition-colors flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <Plus size={13} /> Add Landed Expense (Clearing / DO / Demurrage / Cartage)
                                        </button>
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
                            <h3 className="text-base font-bold text-foreground">Commercial Discount</h3>
                            <p className="text-xs text-muted-foreground">Apply foreign currency or overall bill discount</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input 
                                type="checkbox" 
                                className="sr-only peer" 
                                checked={formData.hasDiscount}
                                onChange={e => setFormData({ ...formData, hasDiscount: e.target.checked })}
                            />
                            <div className="w-11 h-6 bg-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-card after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                        </label>
                    </div>

                    {formData.hasDiscount && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-border">
                            <div>
                                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">Discount Amount (PKR)</label>
                                <input
                                    type="number"
                                    value={formData.discountAmount || ''}
                                    onChange={e => setFormData({ ...formData, discountAmount: parseFloat(e.target.value) || 0 })}
                                    placeholder="0.00"
                                    className="w-full p-2.5 rounded-xl bg-background border border-border text-foreground outline-none focus:ring-2 focus:ring-primary/25 font-bold font-mono tabular-nums text-sm"
                                />
                            </div>
                        </div>
                    )}
                </div>

                {/* Sticky Action Footer */}
                <div className="fixed bottom-0 left-0 lg:left-64 right-0 z-40 bg-card/95 backdrop-blur-xl border-t border-border shadow-lg p-4 transition-all">
                    <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row items-center justify-between gap-4 px-3 sm:px-6 lg:px-8">
                        <div className="flex flex-wrap items-center gap-4 sm:gap-6 md:gap-8 w-full md:w-auto justify-between md:justify-start">
                            <div>
                                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider whitespace-nowrap">Goods Value (FC)</p>
                                <p className="text-sm font-bold font-mono tabular-nums text-foreground whitespace-nowrap">
                                    Rs. {Math.round(summary.subtotal).toLocaleString()}
                                </p>
                            </div>

                            <div>
                                <p className="text-[10px] font-bold text-sky-500 uppercase tracking-wider whitespace-nowrap">Insurance & Landing</p>
                                <p className="text-sm font-bold font-mono tabular-nums text-sky-500 whitespace-nowrap">
                                    + Rs. {Math.round(summary.gdChargesTotal).toLocaleString()}
                                </p>
                            </div>

                            <div>
                                <p className="text-[10px] font-bold text-status-posted uppercase tracking-wider whitespace-nowrap">Duties & Taxes</p>
                                <p className="text-sm font-bold font-mono tabular-nums text-status-posted whitespace-nowrap">
                                    + Rs. {Math.round(summary.taxTotal).toLocaleString()}
                                </p>
                            </div>

                            {summary.otherExpensesTotal > 0 && (
                                <div>
                                    <p className="text-[10px] font-bold text-primary uppercase tracking-wider whitespace-nowrap">Other Landed Exp.</p>
                                    <p className="text-sm font-bold font-mono tabular-nums text-primary whitespace-nowrap">
                                        + Rs. {Math.round(summary.otherExpensesTotal).toLocaleString()}
                                    </p>
                                </div>
                            )}

                            <div className="w-px h-8 bg-border hidden md:block"></div>

                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 hidden md:flex items-center justify-center text-primary">
                                    <Calculator size={20} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold text-primary uppercase tracking-wider whitespace-nowrap">Total Landed Value</p>
                                    <p className="text-xl md:text-2xl font-extrabold font-mono tabular-nums text-foreground tracking-tight leading-none mt-0.5 whitespace-nowrap">
                                        Rs. {Math.round(summary.grandTotal).toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-3 w-full md:w-auto shrink-0">
                            <button 
                                onClick={() => router.back()}
                                className="flex-1 md:flex-none px-5 py-3 rounded-xl font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-xs cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button 
                                type="button"
                                onClick={handleSaveDraft}
                                disabled={isSavingDraft || isSubmitting}
                                className={cn(
                                    "flex-1 md:flex-none px-5 py-3 rounded-xl font-semibold text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-all text-xs flex items-center justify-center gap-2 cursor-pointer",
                                    (isSavingDraft || isSubmitting) && "opacity-70 cursor-not-allowed"
                                )}
                            >
                                <FileText size={16} />
                                {isSavingDraft ? 'Saving Draft...' : 'Save Draft (Ctrl+S)'}
                            </button>
                            <button 
                                onClick={handleSubmit}
                                disabled={isSubmitting || isSavingDraft || formData.items.length === 0}
                                className={cn(
                                    "flex-1 md:flex-none px-7 py-3 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-primary/90 shadow-sm transition-all text-xs flex items-center justify-center gap-2 cursor-pointer",
                                    (isSubmitting || isSavingDraft || formData.items.length === 0) && "opacity-70 cursor-not-allowed"
                                )}
                            >
                                <Save size={16} />
                                {isSubmitting ? 'Posting...' : (invoiceStatus === 'DRAFT' ? 'Complete & Post Bill' : ((activeEditId || editId) ? 'Update & Post Bill' : 'Create & Post Bill'))}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            {postedInvoice && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-card rounded-2xl border border-border shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-status-posted/15 text-status-posted border border-status-posted/30 flex items-center justify-center shrink-0">
                                <CheckCircle2 size={24} />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-foreground">Import Invoice Posted!</h3>
                                <p className="text-xs text-muted-foreground font-medium">
                                    {postedInvoice.invoiceNo ? `Import Invoice #${postedInvoice.invoiceNo}` : 'Import Invoice'} has been saved &amp; posted.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                            {postedInvoice.id && (
                                <button
                                    type="button"
                                    onClick={() => router.push(`/finance/purchase/invoices/${postedInvoice.id}`)}
                                    className="flex-1 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                                >
                                    <Eye size={15} /> View Invoice
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => router.push('/finance/purchase/invoices')}
                                className="flex-1 px-4 py-2.5 rounded-xl bg-muted hover:bg-muted/80 text-foreground font-semibold text-xs flex items-center justify-center gap-2 transition-colors border border-border cursor-pointer"
                            >
                                <ArrowLeft size={15} /> Back to List
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setPostedInvoice(null);
                                    setOtherExpenses([]);
                                    setFormData((prev: any) => ({
                                        ...prev,
                                        supplierId: "",
                                        beneficiaryName: "",
                                        gdNumber: "",
                                        blNumber: "",
                                        dueDate: "",
                                        hasDiscount: false,
                                        discountAmount: 0,
                                        discountType: "FIXED",
                                        foreignTotal: 0,
                                        items: [
                                            {
                                                id: Date.now().toString(),
                                                productId: "",
                                                productName: "",
                                                unitId: "",
                                                qty: 1,
                                                foreignRate: 0,
                                                rate: 0,
                                                foreignAmount: 0,
                                                total: 0,
                                                isEFS: false,
                                                isAutoDuties: true,
                                                assessedRate: 0,
                                                cdAmount: '',
                                                rdAmount: '',
                                                acdAmount: '',
                                                itpRate: 0,
                                                assessedValuePKR: 0
                                            }
                                        ],
                                        gdTaxes: [],
                                    }));
                                }}
                                className="px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold text-xs uppercase tracking-wider border border-emerald-200 dark:border-emerald-500/30 transition-colors"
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

export default function NewImportInvoicePage() {
    return (
        <Suspense fallback={
            <MainLayout>
                <div className="flex items-center justify-center min-h-[60vh]">
                    <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                </div>
            </MainLayout>
        }>
            <ImportInvoiceForm />
        </Suspense>
    );
}
