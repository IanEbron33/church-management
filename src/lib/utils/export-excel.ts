import type { GivingPurpose, GivingRecord, Member } from "@/types/database";
import { formatDisplayDate, formatPaymentMethod } from "./format";

export interface ReportExportInput {
  churchName: string;
  address: string;
  dateFrom: string;
  dateTo: string;
  activeMembers: number;
  totalMembers: number;
  totalGroups: number;
  givingRecords: GivingRecord[];
  purposes: GivingPurpose[];
  members: Member[];
}

const NAVY = "FF0F2744";
const SKY = "FF3B9AD9";
const ICE = "FFF0F7FD";
const ZEBRA = "FFF8FAFC";
const BORDER_COLOR = "FFE2E8F0";
const TEXT_MUTED = "FF64748B";
const WHITE = "FFFFFFFF";
const PHP_FORMAT = '₱#,##0.00';

const thinBorder = {
  top: { style: "thin" as const, color: { argb: BORDER_COLOR } },
  left: { style: "thin" as const, color: { argb: BORDER_COLOR } },
  bottom: { style: "thin" as const, color: { argb: BORDER_COLOR } },
  right: { style: "thin" as const, color: { argb: BORDER_COLOR } },
};

export async function exportReportToExcel(input: ReportExportInput) {
  // Dynamic import keeps initial page load fast
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = input.churchName;
  workbook.created = new Date();

  const purposeMap = new Map(input.purposes.map((p) => [p.id, p.name]));
  const totalGiving = input.givingRecords.reduce(
    (sum, r) => sum + Number(r.amount || 0),
    0
  );

  const rangeLabel =
    input.dateFrom || input.dateTo
      ? `${input.dateFrom ? formatDisplayDate(input.dateFrom) : "Beginning"} – ${
          input.dateTo ? formatDisplayDate(input.dateTo) : "Present"
        }`
      : "All Dates";

  // ------------------------------------------------------------------
  // SHEET 1: Summary
  // ------------------------------------------------------------------
  const summary = workbook.addWorksheet("Summary", {
    views: [{ showGridLines: false }],
  });
  summary.columns = [
    { width: 28 },
    { width: 22 },
    { width: 6 },
    { width: 26 },
    { width: 20 },
  ];

  // Title banner
  summary.mergeCells("A1:E1");
  const titleCell = summary.getCell("A1");
  titleCell.value = input.churchName;
  titleCell.font = { name: "Calibri", size: 18, bold: true, color: { argb: WHITE } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  summary.getRow(1).height = 38;

  summary.mergeCells("A2:E2");
  const subtitleCell = summary.getCell("A2");
  subtitleCell.value = `Church Report  |  ${rangeLabel}  |  Generated ${formatDisplayDate(
    new Date().toISOString().slice(0, 10)
  )}`;
  subtitleCell.font = { name: "Calibri", size: 10, color: { argb: WHITE } };
  subtitleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SKY } };
  subtitleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  summary.getRow(2).height = 22;

  if (input.address) {
    summary.mergeCells("A3:E3");
    const addrCell = summary.getCell("A3");
    addrCell.value = input.address;
    addrCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: TEXT_MUTED } };
    addrCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    summary.getRow(3).height = 20;
  }

  // KPI Overview
  const kpiHeaderRow = 5;
  summary.mergeCells(`A${kpiHeaderRow}:B${kpiHeaderRow}`);
  const kpiHeader = summary.getCell(`A${kpiHeaderRow}`);
  kpiHeader.value = "KEY METRICS";
  kpiHeader.font = { name: "Calibri", size: 11, bold: true, color: { argb: NAVY } };
  kpiHeader.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ICE } };
  kpiHeader.alignment = { vertical: "middle", indent: 1 };
  summary.getRow(kpiHeaderRow).height = 24;
  summary.getCell(`A${kpiHeaderRow}`).border = thinBorder;
  summary.getCell(`B${kpiHeaderRow}`).border = thinBorder;

  const kpis: Array<[string, number | string, string?]> = [
    ["Total Giving", totalGiving, PHP_FORMAT],
    ["Active Members", input.activeMembers],
    ["Total Members", input.totalMembers],
    ["Groups & Ministries", input.totalGroups],
    ["Giving Entries", input.givingRecords.length],
  ];

  kpis.forEach(([label, val, numFmt], idx) => {
    const r = kpiHeaderRow + 1 + idx;
    const labelCell = summary.getCell(`A${r}`);
    const valCell = summary.getCell(`B${r}`);
    labelCell.value = label;
    labelCell.font = { name: "Calibri", size: 11, color: { argb: NAVY } };
    labelCell.alignment = { vertical: "middle", indent: 1 };
    labelCell.border = thinBorder;

    valCell.value = val;
    valCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: NAVY } };
    valCell.alignment = { vertical: "middle", horizontal: "right" };
    valCell.border = thinBorder;
    if (numFmt) valCell.numFmt = numFmt;

    if (idx % 2 === 1) {
      labelCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      valCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
    }
    summary.getRow(r).height = 22;
  });

  // Giving by Purpose breakdown (left side, below KPIs)
  const byPurposeMap = new Map<string, number>();
  input.givingRecords.forEach((rec) => {
    const key = rec.purpose_id ? purposeMap.get(rec.purpose_id) ?? "Other" : "Other";
    byPurposeMap.set(key, (byPurposeMap.get(key) ?? 0) + Number(rec.amount || 0));
  });
  const byPurpose = Array.from(byPurposeMap.entries()).sort((a, b) => b[1] - a[1]);

  const pStart = 12;
  summary.getCell(`A${pStart}`).value = "GIVING BY PURPOSE";
  summary.getCell(`B${pStart}`).value = "AMOUNT (PHP)";
  ["A", "B"].forEach((col, i) => {
    const c = summary.getCell(`${col}${pStart}`);
    c.font = { name: "Calibri", size: 10, bold: true, color: { argb: WHITE } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    c.alignment = { vertical: "middle", horizontal: i === 1 ? "right" : "left", indent: i === 0 ? 1 : 0 };
    c.border = thinBorder;
  });
  summary.getRow(pStart).height = 24;

  if (byPurpose.length === 0) {
    summary.mergeCells(`A${pStart + 1}:B${pStart + 1}`);
    const empty = summary.getCell(`A${pStart + 1}`);
    empty.value = "No giving records in selected range.";
    empty.font = { name: "Calibri", size: 10, italic: true, color: { argb: TEXT_MUTED } };
    empty.alignment = { vertical: "middle", horizontal: "center" };
    empty.border = thinBorder;
    summary.getRow(pStart + 1).height = 22;
  } else {
    byPurpose.forEach(([label, amt], idx) => {
      const r = pStart + 1 + idx;
      const cA = summary.getCell(`A${r}`);
      const cB = summary.getCell(`B${r}`);
      cA.value = label;
      cA.font = { name: "Calibri", size: 11, color: { argb: NAVY } };
      cA.alignment = { vertical: "middle", indent: 1 };
      cA.border = thinBorder;
      cB.value = amt;
      cB.numFmt = PHP_FORMAT;
      cB.font = { name: "Calibri", size: 11, bold: true, color: { argb: NAVY } };
      cB.alignment = { vertical: "middle", horizontal: "right" };
      cB.border = thinBorder;
      if (idx % 2 === 1) {
        cA.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
        cB.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      }
      summary.getRow(r).height = 22;
    });
  }

  // Giving by Payment Method (right side, aligned with KPIs)
  const byMethodMap = new Map<string, number>();
  input.givingRecords.forEach((rec) => {
    const key = formatPaymentMethod(rec.payment_method);
    byMethodMap.set(key, (byMethodMap.get(key) ?? 0) + Number(rec.amount || 0));
  });
  const byMethod = Array.from(byMethodMap.entries()).sort((a, b) => b[1] - a[1]);

  summary.getCell(`D${kpiHeaderRow}`).value = "PAYMENT METHOD";
  summary.getCell(`E${kpiHeaderRow}`).value = "AMOUNT (PHP)";
  ["D", "E"].forEach((col, i) => {
    const c = summary.getCell(`${col}${kpiHeaderRow}`);
    c.font = { name: "Calibri", size: 10, bold: true, color: { argb: WHITE } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    c.alignment = { vertical: "middle", horizontal: i === 1 ? "right" : "left", indent: i === 0 ? 1 : 0 };
    c.border = thinBorder;
  });

  if (byMethod.length === 0) {
    summary.mergeCells(`D${kpiHeaderRow + 1}:E${kpiHeaderRow + 1}`);
    const empty = summary.getCell(`D${kpiHeaderRow + 1}`);
    empty.value = "No records found.";
    empty.font = { name: "Calibri", size: 10, italic: true, color: { argb: TEXT_MUTED } };
    empty.alignment = { vertical: "middle", horizontal: "center" };
    empty.border = thinBorder;
  } else {
    byMethod.forEach(([label, amt], idx) => {
      const r = kpiHeaderRow + 1 + idx;
      const cD = summary.getCell(`D${r}`);
      const cE = summary.getCell(`E${r}`);
      cD.value = label;
      cD.font = { name: "Calibri", size: 11, color: { argb: NAVY } };
      cD.alignment = { vertical: "middle", indent: 1 };
      cD.border = thinBorder;
      cE.value = amt;
      cE.numFmt = PHP_FORMAT;
      cE.font = { name: "Calibri", size: 11, bold: true, color: { argb: NAVY } };
      cE.alignment = { vertical: "middle", horizontal: "right" };
      cE.border = thinBorder;
      if (idx % 2 === 1) {
        cD.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
        cE.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      }
    });
  }

  // ------------------------------------------------------------------
  // SHEET 2: Giving Records
  // ------------------------------------------------------------------
  const givingSheet = workbook.addWorksheet("Giving Records", {
    views: [{ state: "frozen", ySplit: 3 }],
  });
  givingSheet.columns = [
    { width: 15 }, // Date
    { width: 26 }, // Donor
    { width: 18 }, // Purpose
    { width: 16 }, // Method
    { width: 16 }, // Amount
    { width: 20 }, // Reference #
    { width: 28 }, // Notes
  ];

  givingSheet.mergeCells("A1:G1");
  const gTitle = givingSheet.getCell("A1");
  gTitle.value = `${input.churchName} — Giving Records (${rangeLabel})`;
  gTitle.font = { name: "Calibri", size: 14, bold: true, color: { argb: WHITE } };
  gTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  gTitle.alignment = { vertical: "middle", indent: 1 };
  givingSheet.getRow(1).height = 32;

  givingSheet.getRow(2).height = 8;

  const gHeaders = [
    "Date",
    "Donor",
    "Purpose",
    "Payment Method",
    "Amount (PHP)",
    "Reference #",
    "Notes",
  ];
  const gHeaderRow = givingSheet.getRow(3);
  gHeaders.forEach((h, i) => {
    const cell = gHeaderRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SKY } };
    cell.alignment = {
      vertical: "middle",
      horizontal: i === 4 ? "right" : "left",
    };
    cell.border = thinBorder;
  });
  gHeaderRow.height = 24;

  input.givingRecords.forEach((rec, idx) => {
    const row = givingSheet.addRow([
      formatDisplayDate(rec.giving_date),
      rec.donor_name,
      rec.purpose_id ? purposeMap.get(rec.purpose_id) ?? "Other" : "Other",
      formatPaymentMethod(rec.payment_method),
      Number(rec.amount || 0),
      rec.reference_number ?? "",
      rec.notes ?? "",
    ]);
    row.height = 21;
    row.eachCell((cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10, color: { argb: NAVY } };
      cell.border = thinBorder;
      cell.alignment = {
        vertical: "middle",
        horizontal: colNumber === 5 ? "right" : "left",
      };
      if (colNumber === 5) cell.numFmt = PHP_FORMAT;
      if (idx % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      }
    });
  });

  // Totals row
  const totalRow = givingSheet.addRow([
    "TOTAL",
    `${input.givingRecords.length} record(s)`,
    "",
    "",
    totalGiving,
    "",
    "",
  ]);
  totalRow.height = 24;
  totalRow.eachCell((cell, colNumber) => {
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: NAVY } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ICE } };
    cell.border = thinBorder;
    cell.alignment = {
      vertical: "middle",
      horizontal: colNumber === 5 ? "right" : "left",
    };
    if (colNumber === 5) cell.numFmt = PHP_FORMAT;
  });

  givingSheet.autoFilter = {
    from: "A3",
    to: `G${Math.max(3, 3 + input.givingRecords.length)}`,
  };

  // ------------------------------------------------------------------
  // SHEET 3: Members
  // ------------------------------------------------------------------
  const memberSheet = workbook.addWorksheet("Members", {
    views: [{ state: "frozen", ySplit: 3 }],
  });
  memberSheet.columns = [
    { width: 28 }, // Full Name
    { width: 16 }, // Gender
    { width: 16 }, // Birthday
    { width: 14 }, // Status
    { width: 34 }, // Address
  ];

  memberSheet.mergeCells("A1:E1");
  const mTitle = memberSheet.getCell("A1");
  mTitle.value = `${input.churchName} — Members Directory`;
  mTitle.font = { name: "Calibri", size: 14, bold: true, color: { argb: WHITE } };
  mTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  mTitle.alignment = { vertical: "middle", indent: 1 };
  memberSheet.getRow(1).height = 32;

  memberSheet.getRow(2).height = 8;

  const mHeaders = ["Full Name", "Gender", "Birthday", "Status", "Address"];
  const mHeaderRow = memberSheet.getRow(3);
  mHeaders.forEach((h, i) => {
    const cell = mHeaderRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SKY } };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = thinBorder;
  });
  mHeaderRow.height = 24;

  input.members.forEach((m, idx) => {
    const row = memberSheet.addRow([
      m.full_name,
      m.gender ?? "",
      m.birthday ? formatDisplayDate(m.birthday) : "",
      m.status.charAt(0).toUpperCase() + m.status.slice(1),
      m.address ?? "",
    ]);
    row.height = 21;
    row.eachCell((cell) => {
      cell.font = { name: "Calibri", size: 10, color: { argb: NAVY } };
      cell.border = thinBorder;
      cell.alignment = { vertical: "middle", horizontal: "left" };
      if (idx % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      }
    });
  });

  memberSheet.autoFilter = {
    from: "A3",
    to: `E${Math.max(3, 3 + input.members.length)}`,
  };

  // Trigger browser download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `fcf-report-${input.dateFrom || "all"}-${input.dateTo || "all"}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
