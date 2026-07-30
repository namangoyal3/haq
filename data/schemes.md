# Haq — Sourced Scheme Corpus (rules-engine source of truth)

15 active central schemes, verified current as of 2024–2025 updates. Amounts and eligibility predicates
are machine-checkable. Each scheme cites its official source. **This corpus is the deterministic layer's
ground truth — Claude never owns these numbers or rules.**

> Freshness corrections baked in (a stale dataset gets these wrong): PM-KISAN's ≤2 ha cap was REMOVED
> (2019); PM-SVANidhi tranches raised (Aug 2025); Mudra added Tarun Plus (₹20L); PMEGP caps raised to
> ₹50L/₹20L; PM-JAY now universal for all 70+. Mahila Samman Savings Certificate is DISCONTINUED (do not include).

## Reusable predicate fields (CitizenProfile)
`age`, `gender`, `state`, `ruralOrUrban`, `annualHouseholdIncome`, `monthlyIncome`, `belowPovertyLine`,
`caste` (GEN/OBC/SC/ST), `isIncomeTaxPayer`, `isEPFOmember`, `isESICmember`, `isNPSmember`,
`isGovtEmployee`, `occupation`, `ownsCultivableLand`, `ownsPuccaHouse`, `liveBirthCount`, `hasAadhaar`,
`isInSECC2011List`, `isInAwaasPlusList`.

---

## A. FARMER
### PM-KISAN — ₹6,000/yr (3×₹2,000 DBT) · Agri Ministry · pmkisan.gov.in
Eligible if `ownsCultivableLand` && `isIndianCitizen` && `hasAadhaar`. **No landholding-size cap** (removed 2019).
Exclusions (any → ineligible, family-level): `isIncomeTaxPayer`(self/spouse), institutional landholder,
constitutional/MP/MLA/minister post, serving/retired govt employee (except Class IV/Group D),
`monthlyPension>=10000`, practicing doctor/engineer/lawyer/CA/architect.
Docs: Aadhaar, land records (RoR/Khasra), Aadhaar-linked bank, mobile for eKYC.

### PMFBY (Fasal Bima) — crop insurance, farmer premium ≤2% Kharif / ≤1.5% Rabi / ≤5% commercial · pmfby.gov.in
Eligible if `growsNotifiedCrop` && `landInNotifiedArea`; landowner/tenant/sharecropper all eligible; voluntary.
Docs: Aadhaar, land records or tenancy, bank, sowing declaration.

## B. GIG / INFORMAL URBAN WORKER
### PM-SVANidhi — collateral-free loans ₹15k→₹25k→₹50k, 7% interest subsidy · MoHUA · pmsvanidhi.mohua.gov.in
(2025 restructured amounts.) Eligible if `occupation==streetVendor` && `vendingInUrbanArea` && holds
Certificate of Vending / ULB ID (or Letter of Recommendation). Docs: Aadhaar, CoV/ULB ID, bank.

### e-Shram — free UAN + ₹2L accidental insurance (PMSBY) + 14 linked schemes · Labour · eshram.gov.in
Eligible if `16<=age<=59` && `worksInUnorganisedSector` && !`isEPFOmember` && !`isESICmember` &&
!`isIncomeTaxPayer` && `aadhaarLinkedMobile`. Docs: Aadhaar, Aadhaar-linked mobile, bank.

### PM-SYM — ₹3,000/mo pension after 60 (govt matches 1:1) · Labour · maandhan.in
Eligible if `18<=age<=40` && `monthlyIncome<=15000` && `worksInUnorganisedSector` && !EPFO && !ESIC &&
!NPS && !`isIncomeTaxPayer`. Contribution age-indexed ₹55–₹200/mo. Docs: Aadhaar, savings/Jan Dhan account.

### Karnataka State Gig / Unorganised Workers Welfare — STATE-BOUND · labour.karnataka.gov.in
State welfare-board benefits (accident, education, pension top-up) for workers registered on the Karnataka
State Unorganised Workers' Social Security Board. Eligible if `workState==Karnataka` && `registeredOnStateWelfareBoard`.
**Does NOT port across states** — a worker domiciled elsewhere must claim CENTRAL portable schemes (e-Shram, PM-SYM)
instead. Included to model the interstate-migrant portability catch. (Analogous boards exist in Rajasthan, Telangana, etc.)

## C. WOMAN / MOTHER
### Sukanya Samriddhi (SSY) — 8.2% p.a. tax-free girl-child savings · Finance · indiapost.gov.in
Eligible if `girlChildAge<10` at opening; opened by parent/guardian; 1 acct/girl, max 2/family (twins exempt);
resident. Deposit ₹250–₹1,50,000/yr, 15 yr, matures 21 yr. Docs: girl's birth cert, guardian ID/address.

### PM Ujjwala 2.0 (PMUY) — deposit-free LPG (up to ₹1,600) + ₹300/cyl subsidy · Petroleum · pmuy.gov.in
Eligible if `gender==female` && `age>=18` && (`belowPovertyLine` OR SC/ST/PMAY/AAY/forest-dweller/SECC/14-point-poor)
&& `existingLPGconnectionInHousehold==false` && `hasSavingsBankAccount`. Docs: Aadhaar, ration/BPL, bank, photos.

### PMMVY — maternity cash ₹5,000 (1st child) / ₹6,000 (2nd child if girl) · WCD · pmmvy.wcd.gov.in
Eligible if `gender==female`, pregnant/lactating; first two living children; 2nd child ⇒ girl; NOT regular
govt/PSU employee with paid maternity leave; ANC + immunization completed; `hasAadhaar`.

### Janani Suraksha (JSY) — institutional-delivery cash ₹1,400 rural / ₹1,000 urban (Low-Performing States) · NHM
Eligible if `deliveredInGovtOrAccreditedFacility`; in Low-Performing States (UP, UK, BR, JH, MP, CG, AS, RJ, OD, J&K)
ALL mothers; in High-Performing States only if `belowPovertyLine` OR SC/ST; `liveBirthNumber<=2`. State-variable amount (flag).

## D. STUDENT
### Post-Matric Scholarship SC (PMS-SC) — full fee reimbursement + ₹230–₹1,200/mo · Social Justice · scholarships.gov.in
Eligible if `caste==SC` && `familyAnnualIncome<=250000` (2025-26) && `courseLevel==postMatric` && domicile &&
!receiving other scholarship same course. (Analogous OBC/ST/EBC/minority variants, different income caps.)

## E. SENIOR
### IGNOAPS (NSAP) — ₹200/mo (60–79), ₹500/mo (80+) central + state top-up · Rural Dev · nsap.nic.in
Eligible if `age>=60` && `belowPovertyLine`. State top-up varies (flag).

### Ayushman Vay Vandana (PM-JAY 70+) — ₹5,00,000/yr cashless health cover · NHA · beneficiary.nha.gov.in
Eligible if `age>=70`. **Universal — no income test.** Existing PM-JAY family → +₹5L top-up for the senior.
Docs: Aadhaar only. (This is the clean, demo-friendly senior path.)

## F. MSME / MICRO-ENTREPRENEUR
### PMMY Mudra — collateral-free loans: Shishu ≤₹50k / Kishore ≤₹5L / Tarun ≤₹10L / Tarun Plus ≤₹20L · Finance · mudra.org.in
Eligible if `enterpriseType==nonFarm` && `isNonCorporate` && citizen; Tarun Plus ⇒ repaid prior Tarun. Docs: Aadhaar, PAN, Udyam.

### PMEGP — margin-money subsidy 15–35% of project cost (≤₹50L mfg / ≤₹20L service) · MSME/KVIC · kviconline.gov.in
Subsidy: General 15% urban/25% rural (10% own); Special (SC/ST/OBC/Minority/Women/Ex-serv/PwD/NER) 25%/35% (5% own).
Eligible if `age>=18` && `isNewUnit`; class-VIII pass only if project>₹10L (mfg)/₹5L (service). No income ceiling.

### PMAY (Housing) — PMAY-G ₹1.2L/₹1.3L build grant · PMAY-U 2.0 ISS up to ₹1.8L / BLC up to ₹2.5L · Rural Dev + MoHUA
Eligible if `ownsPuccaHouse==false` (household). PMAY-G: SECC 2011 / Awaas+ 2024 list (self-attest `isInAwaasPlusList`).
PMAY-U 2.0 income bands: EWS ≤₹3L / LIG ≤₹6L / MIG ≤₹9L (flag — verify vs operational guidelines).

---

## Modeling notes
- Clean numeric/categorical gates: PM-KISAN, SSY, PM-SYM, PMEGP, Mudra, PMS-SC, PMMVY, PM-SVANidhi, e-Shram, PMUY, Vay Vandana → ideal deterministic rules.
- List-based (self-attest boolean, not computable): PM-JAY base, PMAY-G → `isInSECC2011List` / `isInAwaasPlusList`.
- State-variable amounts → show central figure + "+ state top-up varies" label: IGNOAPS, JSY, PMS-SC.
- Accuracy caveat to surface to judges: PMAY-U income bands + JSY/IGNOAPS state top-ups should be confirmed
  against current operational-guideline PDFs before quoting to a specific citizen; everything else cross-checked current.
