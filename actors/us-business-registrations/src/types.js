// Entity type codes and the plain-English category every row gets.

// Colorado Department of State entity type codes (data.colorado.gov 4ykn-tg5h).
export const CO_TYPES = {
    DLLC: 'Domestic Limited Liability Company',
    FLLC: 'Foreign Limited Liability Company',
    DPC: 'Domestic Profit Corporation',
    FPC: 'Foreign Profit Corporation',
    'DPC-PBC': 'Domestic Public Benefit Corporation',
    DNC: 'Domestic Nonprofit Corporation',
    FNC: 'Foreign Nonprofit Corporation',
    DLP: 'Domestic Limited Partnership',
    FLP: 'Foreign Limited Partnership',
    DLLP: 'Domestic Limited Liability Partnership',
    FLLP: 'Foreign Limited Liability Partnership',
    DLLLP: 'Domestic Limited Liability Limited Partnership',
    FLLLP: 'Foreign Limited Liability Limited Partnership',
    GP: 'General Partnership',
    FO: 'Foreign Other Entity',
    IC: 'Insurance Company',
    DC56: 'Domestic Cooperative (Article 56)',
    DLCA: 'Domestic Limited Cooperative Association',
    FLCA: 'Foreign Limited Cooperative Association',
    DLPA: 'Domestic Limited Partnership Association',
    FLPA: 'Foreign Limited Partnership Association',
    UNA: 'Unincorporated Nonprofit Association',
};

// Colorado statuses of entities that still exist. Everything else (dissolved, withdrawn, revoked, merged...) is inactive.
export const CO_ACTIVE_STATUSES = ['Good Standing', 'Delinquent', 'Exists', 'Noncompliant', 'Registered Agent Resigned'];

// Texas Comptroller "Taxpayer Organizational Type" codes (Franchise Layout.docx attached to data.texas.gov 9cir-efmm).
export const TX_TYPES = {
    AB: 'Texas Business Association',
    AC: 'Foreign Business Association',
    AF: 'Foreign Professional Association',
    AP: 'Texas Professional Association',
    AR: 'Other Association',
    C: 'Corporation',
    CF: 'Foreign Profit Corporation',
    CI: 'Foreign Limited Liability Company',
    CL: 'Texas Limited Liability Company',
    CM: 'Foreign Nonprofit Corporation',
    CN: 'Texas Nonprofit Corporation',
    CP: 'Texas Professional Corporation',
    CR: 'Texas Insurance Corporation',
    CS: 'Foreign Insurance Corporation',
    CT: 'Texas Profit Corporation',
    CU: 'Foreign Professional Corporation',
    CW: 'Texas Railroad Corporation',
    CX: 'Foreign Railroad Corporation',
    DC: 'Registered Data Center',
    HF: 'Foreign Holding Company',
    J: 'Joint Venture',
    L: 'Limited Liability Company',
    M: 'Limited Liability Partnership',
    O: 'Other',
    P: 'General Partnership',
    PB: 'Business General Partnership',
    PF: 'Foreign Limited Partnership',
    PL: 'Texas Limited Partnership',
    PO: 'Oil and Gas Special Partnership',
    PV: 'Texas Joint Venture',
    PW: 'Foreign Joint Venture',
    PX: 'Texas Limited Liability Partnership',
    PY: 'Foreign Limited Liability Partnership',
    SF: 'Foreign Joint Stock Company',
    ST: 'Texas Joint Stock Company',
    TF: 'Foreign Business Trust',
    TH: 'Texas Real Estate Investment Trust',
    TI: 'Foreign Real Estate Investment Trust',
    TR: 'Trust',
};

// Texas types that are private people (sole owners, estates, individual partnerships): left out of every result.
export const TX_PERSONAL_TYPES = ['IS', 'S', 'ES', 'PI', 'PZ'];

export const TX_SOS_STATUS = {
    A: 'Active',
    B: 'Consolidated',
    C: 'Converted',
    D: 'Dissolved',
    E: 'Expired',
    F: 'Forfeited Franchise Tax',
    G: 'Miscellaneous',
    I: 'Closed by FDIC',
    J: 'State Charter Pulled',
    K: 'Forfeited Registered Agent',
    L: 'Forfeited Registered Office',
    M: 'Merger',
    N: 'Forfeited Hot Check',
    P: 'Forfeited Court Order',
    R: 'Reinstated',
    T: 'Terminated',
    W: 'Withdrawn',
};

// Texas "Right to Transact Business" codes that mean the entity may do business now.
export const TX_ACTIVE_RIGHT = ['A', 'D'];

export const CATEGORIES = ['LLC', 'Corporation', 'Nonprofit', 'Partnership', 'LLP', 'Professional', 'Cooperative', 'Trust', 'Other'];

/**
 * A plain category for any state's entity type text. Professional corporations and professional LLCs are "Professional"
 * (doctors, lawyers, accountants), so lead lists can pick or skip them.
 */
export function categorize(typeText) {
    const t = String(typeText ?? '').toUpperCase();
    if (!t) return 'Other';
    if (/NON-?PROFIT|NOT-FOR-PROFIT|NON-STOCK|RELIGIOUS|CEMETERY|BENEVOLENT|UNINCORPORATED NONPROFIT|HOUSING DEVELOPMENT FUND/.test(t)) return 'Nonprofit';
    if (/PROFESSIONAL/.test(t)) return 'Professional';
    if (/LIMITED LIABILITY LIMITED PARTNERSHIP|\bLLLP\b/.test(t)) return 'Partnership';
    if (/LIMITED LIABILITY PARTNERSHIP|\bLLP\b/.test(t)) return 'LLP';
    if (/LIMITED LIABILITY COMPANY|LIMITED \(LIABILITY\) COMPANY|LMTD LIAB|\bLLC\b/.test(t)) return 'LLC';
    if (/PARTNERSHIP|PRTNSHP|JOINT VENTURE/.test(t)) return 'Partnership';
    if (/COOPERATIVE/.test(t)) return 'Cooperative';
    if (/TRUST/.test(t)) return 'Trust';
    if (/CORPORATION|\bCORP\b|\bSTOCK\b|B CORP|BENEFIT|INSURANCE|HOLDING COMPANY|JOINT STOCK|SPECIAL CHARTERED/.test(t)) return 'Corporation';
    return 'Other';
}

/** "Foreign" in a state register means formed in another state or country and registered to do business here. */
export function isForeignType(typeText) {
    return /\bFOREIGN\b|\bFRGN\b|\bOOS\b/i.test(String(typeText ?? ''));
}
