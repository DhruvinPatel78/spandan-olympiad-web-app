import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  EXPORT_BRAND,
  MODULE_TITLES,
  PDF_COLORS,
} from "./exportConfig";
import {
  buildExportRelations,
  buildFileName,
  deriveEventMetadata,
  formatDateTime,
  getPlayerSilhouetteDataUrl,
  getSportBannerImages,
  getStadiumBackgroundDataUrl,
  getVsEmblemDataUrl,
  loadImageAsJpeg,
  loadLogoDataUrl,
} from "./exportHelpers";

const drawnChromePages = new WeakMap();

const markPageChromeDrawn = (doc) => {
  const pageNumber = doc.getCurrentPageInfo()?.pageNumber || 1;
  let pages = drawnChromePages.get(doc);
  if (!pages) {
    pages = new Set();
    drawnChromePages.set(doc, pages);
  }
  if (pages.has(pageNumber)) return false;
  pages.add(pageNumber);
  return true;
};

/**
 * Draws compact header + footer on continuation pages (page 2+ or wide tables).
 * Guaranteed to run at most once per page number.
 */
const drawPageChrome = (doc, { logoDataUrl, sectionTitle, generatedAt }) => {
  if (!markPageChromeDrawn(doc)) return;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  // Top navy + yellow hairline
  doc.setFillColor(...PDF_COLORS.navy);
  doc.rect(0, 0, pageWidth, 4, "F");
  doc.setFillColor(...PDF_COLORS.bannerYellow);
  doc.rect(0, 4, pageWidth, 1.3, "F");

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, "JPEG", margin, 7, 13, 13);
    } catch {
      // Ignore image decode error
    }
  }

  const textX = logoDataUrl ? margin + 16 : margin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...PDF_COLORS.maroon);
  doc.text(EXPORT_BRAND.eventTitle, textX, 12.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...PDF_COLORS.muted);
  doc.text(
    `${EXPORT_BRAND.organizer} • ${EXPORT_BRAND.region}`,
    textX,
    17.5,
  );

  // Right-aligned section title (safe max width)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...PDF_COLORS.navy);
  const maxRightW = Math.max(45, pageWidth - margin * 2 - 115);
  const titleText =
    doc.splitTextToSize(String(sectionTitle || ""), maxRightW)[0] || "";
  doc.text(titleText, pageWidth - margin, 14.5, { align: "right" });

  doc.setDrawColor(...PDF_COLORS.bannerYellow);
  doc.setLineWidth(0.5);
  doc.line(margin, 22, pageWidth - margin, 22);

  drawFooter(doc, { generatedAt });
};

const drawFooter = (doc, { generatedAt }) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const footerY = pageHeight - 9;

  doc.setDrawColor(...PDF_COLORS.border);
  doc.setLineWidth(0.35);
  doc.line(margin, footerY - 3.5, pageWidth - margin, footerY - 3.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_COLORS.muted);
  doc.text(EXPORT_BRAND.footerText, margin, footerY);
  doc.text(`Generated: ${generatedAt}`, pageWidth - margin - 26, footerY, {
    align: "right",
  });
};

/**
 * Draws the poster-style 4-column top header:
 * [ Organization + Logo ] [ Cricket ] [ Volleyball ] [ Kabaddi ]
 * followed by the bold yellow/gold event title banner.
 */
const drawPosterHeader = (
  doc,
  { logoDataUrl, bannerTitle, bannerSubtitle, generatedAt },
) => {
  markPageChromeDrawn(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const stripY = 0;
  const stripH = 29;
  const gap = 2.2;
  const slotW = (pageWidth - gap * 3) / 4;

  // Slot 1: Organization + Official Logo
  doc.setFillColor(...PDF_COLORS.goldLight);
  doc.rect(0, stripY, slotW, stripH, "F");
  doc.setFillColor(...PDF_COLORS.maroon);
  doc.rect(0, stripY, slotW, 2.5, "F");

  if (logoDataUrl) {
    try {
      const logoSize = 18;
      doc.addImage(
        logoDataUrl,
        "JPEG",
        (slotW - logoSize) / 2,
        stripY + 3.5,
        logoSize,
        logoSize,
      );
    } catch {
      // Ignore logo decode error
    }
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.2);
  doc.setTextColor(...PDF_COLORS.maroon);
  doc.text("KUTCH KADVA PATIDAR", slotW / 2, stripY + 24.2, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.5);
  doc.setTextColor(...PDF_COLORS.navy);
  doc.text("Yuvasangh • Narmada Council", slotW / 2, stripY + 27.3, {
    align: "center",
  });

  // Slots 2, 3, 4: Cricket, Volleyball, Kabaddi
  const sportBanners = getSportBannerImages();
  sportBanners.slice(0, 3).forEach((sport, idx) => {
    const x = (slotW + gap) * (idx + 1);
    try {
      doc.addImage(sport.dataUrl, "JPEG", x, stripY, slotW, stripH);
    } catch {
      doc.setFillColor(...PDF_COLORS.navy);
      doc.rect(x, stripY, slotW, stripH, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...PDF_COLORS.white);
      doc.text(sport.name.toUpperCase(), x + slotW / 2, stripY + stripH / 2, {
        align: "center",
      });
    }
  });

  // Bold yellow/gold title band (matching reference poster)
  const bandY = stripH + 1.2;
  const bandH = 19;
  doc.setFillColor(...PDF_COLORS.bannerYellow);
  doc.rect(0, bandY, pageWidth, bandH, "F");
  doc.setFillColor(...PDF_COLORS.maroon);
  doc.rect(0, bandY + bandH, pageWidth, 1, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16.5);
  doc.setTextColor(...PDF_COLORS.ink);
  const titleLines = doc.splitTextToSize(
    String(bannerTitle || EXPORT_BRAND.eventTitle),
    pageWidth - 20,
  );
  doc.text(titleLines[0] || EXPORT_BRAND.eventTitle, pageWidth / 2, bandY + 8.5, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(45, 32, 16);
  const subLines = doc.splitTextToSize(
    String(
      bannerSubtitle ||
        `${EXPORT_BRAND.organizationTop} • ${EXPORT_BRAND.organizer} • ${EXPORT_BRAND.region}`,
    ),
    pageWidth - 20,
  );
  doc.text(subLines[0] || "", pageWidth / 2, bandY + 14.8, {
    align: "center",
  });

  drawFooter(doc, { generatedAt });

  return bandY + bandH + 7;
};

/**
 * Draws the poster's signature angled ribbon section header with circular icon badge.
 */
const drawRibbonHeading = (
  doc,
  { x, y, width, title, variant = "navy", badgeText = "" },
) => {
  const h = 7.5;
  const isYellow = variant === "yellow";
  const fillColor = isYellow ? PDF_COLORS.bannerYellow : PDF_COLORS.navy;
  const textColor = isYellow ? PDF_COLORS.ink : PDF_COLORS.white;
  const ribbonStartX = x + 4.5;
  const ribbonW = Math.max(24, width - 4.5);

  // Angled ribbon rectangle + slanted right tip
  doc.setFillColor(...fillColor);
  doc.rect(ribbonStartX, y, ribbonW - 3, h, "F");
  doc.triangle(
    ribbonStartX + ribbonW - 3,
    y,
    ribbonStartX + ribbonW,
    y,
    ribbonStartX + ribbonW - 3,
    y + h,
    "F",
  );

  // Circular badge on the left
  const r = 4.6;
  const cx = x + r;
  const cy = y + h / 2;
  doc.setFillColor(...PDF_COLORS.white);
  doc.setDrawColor(...(isYellow ? PDF_COLORS.navy : PDF_COLORS.bannerYellow));
  doc.setLineWidth(0.7);
  doc.circle(cx, cy, r, "FD");

  // Badge symbol (short 1-2 char label)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...PDF_COLORS.navy);
  doc.text(badgeText || "•", cx, cy + 1.1, { align: "center" });

  // Ribbon title text
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...textColor);
  doc.text(String(title || ""), x + r * 2 + 2.5, y + 5.2);

  return y + h + 3.5;
};

const drawCoverPage = (
  doc,
  { logoDataUrl, reportTitle, dateRange, location, filterLabel, generatedAt, generatedBy },
) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  let y = drawPosterHeader(doc, {
    logoDataUrl,
    bannerTitle: EXPORT_BRAND.eventTitle,
    bannerSubtitle: `${EXPORT_BRAND.organizationTop} • ${EXPORT_BRAND.organizer} • ${EXPORT_BRAND.region}`,
    generatedAt,
  });

  y += 8;

  // Large centered logo centerpiece
  if (logoDataUrl) {
    try {
      const logoSize = 62;
      doc.addImage(
        logoDataUrl,
        "JPEG",
        (pageWidth - logoSize) / 2,
        y,
        logoSize,
        logoSize,
      );
      y += logoSize + 10;
    } catch {
      y += 10;
    }
  }

  // Report title pill
  const pillW = Math.min(pageWidth - 40, 140);
  const pillX = (pageWidth - pillW) / 2;
  doc.setFillColor(...PDF_COLORS.navy);
  doc.roundedRect(pillX, y, pillW, 13, 3, 3, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(reportTitle.toUpperCase(), pageWidth / 2, y + 8.5, {
    align: "center",
  });
  y += 22;

  // Report overview box
  y = drawRibbonHeading(doc, {
    x: margin,
    y,
    width: pageWidth - margin * 2,
    title: "Report Overview",
    variant: "navy",
    badgeText: "i",
  });

  const metaRows = [
    ["Organization", `${EXPORT_BRAND.organizer} (${EXPORT_BRAND.region})`],
    ["Event Dates", dateRange],
    ["Location / Grounds", location],
    ["Scope", filterLabel],
    ["Generated On", generatedAt],
    ["Prepared By", generatedBy || "Portal Staff"],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    body: metaRows,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9.5,
      cellPadding: 3.5,
      textColor: PDF_COLORS.ink,
      lineColor: PDF_COLORS.border,
      lineWidth: 0.25,
    },
    columnStyles: {
      0: {
        cellWidth: 48,
        fontStyle: "bold",
        fillColor: PDF_COLORS.goldLight,
        textColor: PDF_COLORS.maroonDark,
      },
    },
  });
};

const drawSummaryPage = (
  doc,
  { logoDataUrl, generatedAt, summary, sportRows },
) => {
  doc.addPage("a4", "portrait");
  drawPageChrome(doc, {
    logoDataUrl,
    sectionTitle: "Event Summary & Overview",
    generatedAt,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  let y = 28;

  y = drawRibbonHeading(doc, {
    x: margin,
    y,
    width: 90,
    title: "Key Statistics",
    variant: "navy",
    badgeText: "#",
  });

  const kpis = [
    { label: "Total Teams", value: summary.totalTeams },
    { label: "Total Players", value: summary.totalPlayers },
    { label: "Total Sports", value: summary.totalSports },
    { label: "Total Events", value: summary.totalEvents },
    { label: "Completed Events", value: summary.completedEvents },
    { label: "Winners Declared", value: summary.winnersDeclared },
  ];

  const gap = 5;
  const cardW = (pageWidth - margin * 2 - gap * 2) / 3;
  const cardH = 21;

  kpis.forEach((item, index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const x = margin + col * (cardW + gap);
    const cardY = y + row * (cardH + gap);

    doc.setFillColor(...PDF_COLORS.rowAlt);
    doc.setDrawColor(...PDF_COLORS.gold);
    doc.setLineWidth(0.5);
    doc.roundedRect(x, cardY, cardW, cardH, 2.5, 2.5, "FD");

    doc.setFillColor(...PDF_COLORS.navy);
    doc.rect(x, cardY, 2.2, cardH, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(...PDF_COLORS.maroon);
    doc.text(String(item.value ?? 0), x + 7, cardY + 10.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...PDF_COLORS.muted);
    doc.text(item.label.toUpperCase(), x + 7, cardY + 17);
  });

  y += cardH * 2 + gap + 10;

  y = drawRibbonHeading(doc, {
    x: margin,
    y,
    width: 110,
    title: "Registration & Event Status",
    variant: "yellow",
    badgeText: "S",
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, top: 26, bottom: 16 },
    head: [["Metric", "Count", "Metric", "Count"]],
    body: [
      [
        "Scheduled Events",
        String(summary.scheduledEvents),
        "Male Players",
        String(summary.malePlayers),
      ],
      [
        "Live / Started Events",
        String(summary.liveEvents),
        "Female Players",
        String(summary.femalePlayers),
      ],
      [
        "Ended Events",
        String(summary.completedEvents),
        "Portal Users",
        String(summary.totalUsers),
      ],
    ],
    theme: "grid",
    headStyles: {
      fillColor: PDF_COLORS.navy,
      textColor: PDF_COLORS.white,
      fontStyle: "bold",
      fontSize: 9,
    },
    bodyStyles: { fontSize: 9, textColor: PDF_COLORS.ink },
    alternateRowStyles: { fillColor: PDF_COLORS.rowAlt },
    columnStyles: {
      1: { halign: "center", fontStyle: "bold", cellWidth: 26 },
      3: { halign: "center", fontStyle: "bold", cellWidth: 26 },
    },
  });

  y = (doc.lastAutoTable?.finalY || y) + 10;

  y = drawRibbonHeading(doc, {
    x: margin,
    y,
    width: 95,
    title: "Sport-wise Overview",
    variant: "navy",
    badgeText: "G",
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, top: 26, bottom: 16 },
    head: [["#", "Sport Name", "Grounds", "Teams", "Events", "Status"]],
    body: sportRows.length
      ? sportRows.map((s) => [
          s.srNo,
          s.sportName,
          s.grounds,
          s.teamsCount,
          s.eventsCount,
          s.status,
        ])
      : [["—", "No sports configured yet.", "—", "0", "0", "—"]],
    showHead: "everyPage",
    theme: "grid",
    headStyles: {
      fillColor: PDF_COLORS.navy,
      textColor: PDF_COLORS.white,
      fontStyle: "bold",
      fontSize: 9,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: PDF_COLORS.ink,
      overflow: "linebreak",
    },
    alternateRowStyles: { fillColor: PDF_COLORS.rowAlt },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      3: { halign: "center", cellWidth: 18 },
      4: { halign: "center", cellWidth: 18 },
      5: { halign: "center", cellWidth: 22 },
    },
    didDrawPage: () => {
      drawPageChrome(doc, {
        logoDataUrl,
        sectionTitle: "Event Summary & Overview",
        generatedAt,
      });
    },
  });
};

const addTableSection = (
  doc,
  { logoDataUrl, generatedAt, sectionTitle, columns, rows, emptyText, columnStyles = {} },
) => {
  doc.addPage("a4", "landscape");
  const margin = 12;

  drawPageChrome(doc, { logoDataUrl, sectionTitle, generatedAt });

  if (!rows.length) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(10.5);
    doc.setTextColor(...PDF_COLORS.muted);
    doc.text(emptyText || "No records available for this section.", margin, 36);
    return;
  }

  autoTable(doc, {
    startY: 27,
    margin: { left: margin, right: margin, top: 27, bottom: 16 },
    head: [columns.map((c) => c.header)],
    body: rows.map((row) => columns.map((c) => row[c.key] ?? "—")),
    showHead: "everyPage",
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 2.6,
      textColor: PDF_COLORS.ink,
      lineColor: PDF_COLORS.border,
      lineWidth: 0.2,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: PDF_COLORS.navy,
      textColor: PDF_COLORS.white,
      fontStyle: "bold",
      fontSize: 8.5,
      halign: "left",
    },
    alternateRowStyles: {
      fillColor: PDF_COLORS.rowAlt,
    },
    columnStyles,
    didDrawPage: () => {
      drawPageChrome(doc, { logoDataUrl, sectionTitle, generatedAt });
    },
  });
};

const stampPageNumbers = (doc, startPage = 1) => {
  const totalPages = doc.getNumberOfPages();
  for (let p = startPage; p <= totalPages; p += 1) {
    doc.setPage(p);
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_COLORS.navy);
    doc.text(`Page ${p} of ${totalPages}`, w - 12, h - 9, {
      align: "right",
    });
  }
};

/**
 * Generates and downloads a branded PDF report for either a single module
 * or the full Spandan Olympiad dataset.
 */
export const exportToPDF = async ({
  module = "all",
  dataset,
  filters = {},
  generatedBy = "",
}) => {
  const logoDataUrl = await loadLogoDataUrl();
  const generatedAt = formatDateTime(new Date());
  const relations = buildExportRelations(dataset);
  const meta = deriveEventMetadata(dataset);
  const reportTitle = MODULE_TITLES[module] || "Official Event Report";
  const hasFilter = Boolean(filters?.q && String(filters.q).trim());
  const filterLabel = hasFilter
    ? `Filtered (Search: "${String(filters.q).trim()}")`
    : "All Available Records";

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  drawCoverPage(doc, {
    logoDataUrl,
    reportTitle,
    dateRange: meta.dateRange,
    location: meta.location,
    filterLabel,
    generatedAt,
    generatedBy,
  });

  if (module === "all") {
    drawSummaryPage(doc, {
      logoDataUrl,
      generatedAt,
      summary: relations.summary,
      sportRows: relations.sportRows,
    });
  }

  if (module === "all" || module === "teams") {
    addTableSection(doc, {
      logoDataUrl,
      generatedAt,
      sectionTitle: `Teams Report (${relations.teamRows.length})`,
      emptyText: "No teams found.",
      columns: [
        { header: "#", key: "srNo" },
        { header: "Team Name", key: "teamName" },
        { header: "Category", key: "teamType" },
        { header: "Sport", key: "sport" },
        { header: "Captain", key: "captain" },
        { header: "Vice Captain", key: "viceCaptain" },
        { header: "Region", key: "region" },
        { header: "Council", key: "council" },
        { header: "Contact Person", key: "contactPerson" },
        { header: "Phone", key: "contactNumber" },
        { header: "Players", key: "playersCount" },
        { header: "Events", key: "events" },
        { header: "Status", key: "status" },
      ],
      rows: relations.teamRows,
      columnStyles: {
        0: { cellWidth: 9, halign: "center" },
        10: { cellWidth: 14, halign: "center" },
        12: { cellWidth: 16, halign: "center" },
      },
    });
  }

  if (module === "all" || module === "players") {
    addTableSection(doc, {
      logoDataUrl,
      generatedAt,
      sectionTitle: `Players Report (${relations.playerRows.length})`,
      emptyText: "No players found.",
      columns: [
        { header: "#", key: "srNo" },
        { header: "Player Name", key: "playerName" },
        { header: "YSK No", key: "yskNo" },
        { header: "Family ID", key: "familyId" },
        { header: "Mobile", key: "mobile" },
        { header: "Gender", key: "gender" },
        { header: "DOB", key: "dateOfBirth" },
        { header: "T-Shirt", key: "tShirtSize" },
        { header: "Team", key: "teamName" },
        { header: "Sport", key: "sport" },
        { header: "Region", key: "region" },
        { header: "Council", key: "council" },
        { header: "Status", key: "status" },
      ],
      rows: relations.playerRows,
      columnStyles: {
        0: { cellWidth: 9, halign: "center" },
        7: { cellWidth: 14, halign: "center" },
        12: { cellWidth: 15, halign: "center" },
      },
    });
  }

  if (module === "all" || module === "events") {
    addTableSection(doc, {
      logoDataUrl,
      generatedAt,
      sectionTitle: `Events & Fixtures Report (${relations.eventRows.length})`,
      emptyText: "No events found.",
      columns: [
        { header: "#", key: "srNo" },
        { header: "Event Name", key: "eventName" },
        { header: "Sport", key: "sport" },
        { header: "Category", key: "category" },
        { header: "Team 1", key: "team1" },
        { header: "Team 2", key: "team2" },
        { header: "Schedule", key: "schedule" },
        { header: "Ground / Venue", key: "ground" },
        { header: "Check-In", key: "checkIn" },
        { header: "Status", key: "status" },
        { header: "Winner", key: "winner" },
      ],
      rows: relations.eventRows,
      columnStyles: {
        0: { cellWidth: 9, halign: "center" },
        8: { cellWidth: 24, halign: "center" },
        9: { cellWidth: 19, halign: "center" },
      },
    });

    if (relations.resultRows.length > 0) {
      addTableSection(doc, {
        logoDataUrl,
        generatedAt,
        sectionTitle: `Results & Winners (${relations.resultRows.length})`,
        emptyText: "No completed match results yet.",
        columns: [
          { header: "#", key: "srNo" },
          { header: "Event Name", key: "eventName" },
          { header: "Sport", key: "sport" },
          { header: "Category", key: "category" },
          { header: "Matchup", key: "matchup" },
          { header: "Schedule", key: "schedule" },
          { header: "Ground", key: "ground" },
          { header: "Winning Team", key: "winner" },
          { header: "Status", key: "status" },
        ],
        rows: relations.resultRows,
        columnStyles: {
          0: { cellWidth: 9, halign: "center" },
          8: { cellWidth: 20, halign: "center" },
        },
      });
    }
  }

  if (module === "users" || (module === "all" && relations.userRows.length > 0)) {
    addTableSection(doc, {
      logoDataUrl,
      generatedAt,
      sectionTitle: `Portal Users Report (${relations.userRows.length})`,
      emptyText: "No users found.",
      columns: [
        { header: "#", key: "srNo" },
        { header: "Full Name", key: "name" },
        { header: "Username", key: "userName" },
        { header: "Role", key: "role" },
        { header: "Mobile", key: "mobile" },
        { header: "Email", key: "email" },
        { header: "City", key: "city" },
        { header: "Status", key: "status" },
        { header: "Created On", key: "createdAt" },
      ],
      rows: relations.userRows,
      columnStyles: {
        0: { cellWidth: 9, halign: "center" },
        7: { cellWidth: 18, halign: "center" },
      },
    });
  }

  stampPageNumbers(doc, 2);

  const fileName = buildFileName(module, "pdf", hasFilter);
  doc.save(fileName);
  return fileName;
};

/**
 * Helper to draw a clean bulleted key-value block (like Event Description / Objectives in reference).
 */
const drawBulletInfoBlock = (doc, { x, y, width, rows = [] }) => {
  let cursorY = y;
  rows.forEach(([label, value]) => {
    doc.setFillColor(...PDF_COLORS.navy);
    doc.circle(x + 2, cursorY - 1.2, 0.9, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.8);
    doc.setTextColor(...PDF_COLORS.ink);
    const labelStr = `${label}: `;
    doc.text(labelStr, x + 5, cursorY);

    const labelW = doc.getTextWidth(labelStr);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...PDF_COLORS.ink);
    const valLines = doc.splitTextToSize(
      String(value ?? "—") || "—",
      Math.max(24, width - labelW - 6),
    );
    doc.text(valLines[0] || "—", x + 5 + labelW, cursorY);
    if (valLines.length > 1) {
      valLines.slice(1).forEach((line) => {
        cursorY += 4.5;
        doc.text(line, x + 5, cursorY);
      });
    }
    cursorY += 5.8;
  });
  return cursorY;
};

/**
 * Generates and downloads a poster-styled single-record PDF sheet from any DetailModal.
 *
 * Layouts:
 * - team:   Left side = Team Name + Team Logo; Right side = Team Details; Below = Team Players table (with photos)
 * - player: Left side = Player Name + Photo (no Aadhaar); Right side = Player Details
 * - event:  Left side = Event Details; Right side = Event Status (Started / Ended / Check-In / Winner); Below = Match Schedule table
 * - default/user: Poster header + clean details table
 */
/* -------------------------------------------------------------------------- */
/*  STADIUM POSTER HELPERS (Matching attached Yuva Khel Mahotsav posters)     */
/* -------------------------------------------------------------------------- */

const drawFittedImage = (doc, imgInfo, x, y, w, h, { cover = false } = {}) => {
  if (!imgInfo?.dataUrl) return;
  try {
    const iw = imgInfo.width || 1;
    const ih = imgInfo.height || 1;
    const ratio = cover
      ? Math.max(w / iw, h / ih)
      : Math.min(w / iw, h / ih);
    const drawW = Math.min(w, iw * ratio);
    const drawH = Math.min(h, ih * ratio);
    const drawX = x + (w - drawW) / 2;
    const drawY = y + (h - drawH) / 2;
    doc.addImage(imgInfo.dataUrl, "JPEG", drawX, drawY, drawW, drawH);
  } catch {
    // Ignore image render error
  }
};

const drawGoldText = (doc, text, x, y, { fontSize = 18, align = "center" } = {}) => {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(fontSize);
  // Subtle dark drop-shadow for metallic pop
  doc.setTextColor(12, 16, 40);
  doc.text(text, x + 0.45, y + 0.45, { align });
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text(text, x, y, { align });
};

const drawStadiumBackground = (doc, variant = "team") => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const bgDataUrl = getStadiumBackgroundDataUrl(variant);
  if (bgDataUrl) {
    try {
      doc.addImage(bgDataUrl, "JPEG", 0, 0, pageWidth, pageHeight);
      return;
    } catch {
      // Fall back to solid royal blue
    }
  }
  doc.setFillColor(...PDF_COLORS.stadiumBlue);
  doc.rect(0, 0, pageWidth, pageHeight, "F");
};

const drawGoldPill = (doc, { x, y, w, h, text, fontSize = 8.5 }) => {
  doc.setFillColor(...PDF_COLORS.goldBright);
  doc.setDrawColor(...PDF_COLORS.goldDeep);
  doc.setLineWidth(0.5);
  doc.roundedRect(x, y, w, h, h / 2, h / 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(fontSize);
  doc.setTextColor(...PDF_COLORS.stadiumDeep);
  doc.text(text, x + w / 2, y + h / 2 + fontSize * 0.12, { align: "center" });
};

const drawShieldBadge = (doc, { x, y, w, h, imgDataUrl, imgInfo, caption = "" }) => {
  doc.setFillColor(...PDF_COLORS.white);
  doc.setDrawColor(...PDF_COLORS.goldBright);
  doc.setLineWidth(0.9);
  doc.roundedRect(x, y, w, h, 3, 3, "FD");

  const imgPad = 1.8;
  const imgAreaH = caption ? h - 6.2 : h - imgPad * 2;
  if (imgInfo?.dataUrl) {
    drawFittedImage(doc, imgInfo, x + imgPad, y + imgPad, w - imgPad * 2, imgAreaH);
  } else if (imgDataUrl) {
    try {
      doc.addImage(
        imgDataUrl,
        "JPEG",
        x + imgPad,
        y + imgPad,
        w - imgPad * 2,
        imgAreaH,
      );
    } catch {
      // Ignore
    }
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_COLORS.stadiumBlue);
    doc.text("TEAM", x + w / 2, y + imgAreaH / 2 + 2, { align: "center" });
  }

  if (caption) {
    doc.setFillColor(...PDF_COLORS.stadiumDeep);
    doc.roundedRect(x + 1, y + h - 5, w - 2, 4.2, 1.2, 1.2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.5);
    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text(caption, x + w / 2, y + h - 2.1, { align: "center" });
  }
};

/**
 * TEAM SQUAD POSTER PDF — Follows attached Team Squad Photo-Card Grid Poster
 * (Gemini_Generated_Image_wk4r7kwk4r7kwk4r.png).
 */
const renderTeamPosterPDF = async (doc, { title, items, headerPhoto, meta, logoDataUrl }) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const itemMap = new Map(
    items.map((it) => [String(it.label || "").trim().toLowerCase(), String(it.value ?? "—") || "—"]),
  );
  const getField = (k, fb = "—") => itemMap.get(k.toLowerCase()) || fb;

  const teamInfo = meta?.team || {};
  const teamName = String(teamInfo.teamName || title || "TEAM SQUAD").toUpperCase();
  const sportName = teamInfo.sportName || getField("sport", "Sports");
  const teamType = teamInfo.teamType || getField("team type", "");
  const region = teamInfo.region || getField("region", EXPORT_BRAND.region);
  const council = teamInfo.council || getField("council", EXPORT_BRAND.organizer);
  const captain = teamInfo.captain || getField("captain", "—");
  const viceCaptain = teamInfo.viceCaptain || getField("vice captain", "—");
  const contactName = teamInfo.contactPersonName || getField("contact person", "—");
  const contactNo = teamInfo.contactPersonNumber || getField("contact number", "—");
  const sponsor = teamInfo.sponsor || getField("sponsor", "");

  const players = Array.isArray(meta?.players) ? meta.players : [];
  const silhouetteDataUrl = getPlayerSilhouetteDataUrl(sportName);

  // Preload all player photos in parallel
  const loadedPlayers = await Promise.all(
    players.map(async (p) => {
      const photoInfo = p?.photo ? await loadImageAsJpeg(p.photo) : null;
      return { ...p, photoInfo };
    }),
  );

  const drawTeamHeader = (isContinuation = false) => {
    drawStadiumBackground(doc, "team");

    // Left badge: Team Logo/Photo
    drawShieldBadge(doc, {
      x: 11,
      y: 7,
      w: 24,
      h: 27,
      imgInfo: headerPhoto,
      caption: "TEAM LOGO",
    });

    // Right badge: Official Organization Logo
    drawShieldBadge(doc, {
      x: pageWidth - 35,
      y: 7,
      w: 24,
      h: 27,
      imgDataUrl: logoDataUrl,
      caption: "2025-27",
    });

    // Center header typography
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text(EXPORT_BRAND.organizationTop, pageWidth / 2, 10.5, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...PDF_COLORS.white);
    doc.text(EXPORT_BRAND.eventTitle.toUpperCase(), pageWidth / 2, 16, { align: "center" });

    // Huge golden Team Name
    const nameFontSize = teamName.length > 22 ? 17 : teamName.length > 15 ? 20 : 23;
    drawGoldText(doc, teamName, pageWidth / 2, 25.5, {
      fontSize: nameFontSize,
      align: "center",
    });

    // Region / Council subtitle
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(225, 235, 255);
    const locLine = `${region}  |  Council: ${council}`;
    doc.text(locLine, pageWidth / 2, 31.2, { align: "center" });

    // Gold Sport Committee Pill
    const pillText = `SPORTS COMMITTEE - ${String(sportName).toUpperCase()}${
      teamType ? ` (${String(teamType).toUpperCase()})` : ""
    }${isContinuation ? "  •  SQUAD CONT." : ""}`;
    const pillW = Math.min(138, Math.max(84, pillText.length * 2.15 + 14));
    drawGoldPill(doc, {
      x: (pageWidth - pillW) / 2,
      y: 34,
      w: pillW,
      h: 7.2,
      text: pillText,
      fontSize: 8.2,
    });

    // Footer bar (Council on left gold ribbon, Spandan center, Region on right gold ribbon)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    doc.setTextColor(...PDF_COLORS.stadiumDeep);
    const leftFooter = doc.splitTextToSize(`COUNCIL: ${String(council).toUpperCase()}`, 68)[0] || "";
    doc.text(leftFooter, 6, pageHeight - 4.2);

    const rightFooter = doc.splitTextToSize(`REGION: ${String(region).toUpperCase()}`, 68)[0] || "";
    doc.text(rightFooter, pageWidth - 6, pageHeight - 4.2, { align: "right" });

    doc.setFontSize(7.2);
    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text("SPANDAN OLYMPIAD", pageWidth / 2, pageHeight - 4.2, { align: "center" });
  };

  drawTeamHeader(false);

  // Two sleek dark-navy gold-bordered leadership/contact boxes (like Coach & Manager pills)
  const pillY = 44;
  const pillH = 14.5;
  const pillGap = 6;
  const boxW = (pageWidth - 24 - pillGap) / 2;

  // Left box: Captain & Vice Captain
  doc.setFillColor(...PDF_COLORS.stadiumCard);
  doc.setDrawColor(...PDF_COLORS.goldBright);
  doc.setLineWidth(0.55);
  doc.roundedRect(12, pillY, boxW, pillH, 2.5, 2.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("CAPTAIN:", 15.5, pillY + 5.6);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(doc.splitTextToSize(String(captain || "—"), boxW - 26)[0] || "—", 32, pillY + 5.6);

  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("VICE CAPTAIN:", 15.5, pillY + 11.2);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(doc.splitTextToSize(String(viceCaptain || "—"), boxW - 32)[0] || "—", 40, pillY + 11.2);

  // Right box: Contact Person & Sponsor
  const rightBoxX = 12 + boxW + pillGap;
  doc.setFillColor(...PDF_COLORS.stadiumCard);
  doc.setDrawColor(...PDF_COLORS.goldBright);
  doc.roundedRect(rightBoxX, pillY, boxW, pillH, 2.5, 2.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("CONTACT:", rightBoxX + 3.5, pillY + 5.6);
  doc.setTextColor(...PDF_COLORS.white);
  const contactLine = `${String(contactName || "—")}${contactNo && contactNo !== "—" ? ` • ${String(contactNo)}` : ""}`;
  doc.text(doc.splitTextToSize(contactLine, boxW - 24)[0] || "—", rightBoxX + 20.5, pillY + 5.6);

  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text(sponsor && sponsor !== "—" ? "SPONSOR:" : "PLAYERS:", rightBoxX + 3.5, pillY + 11.2);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(
    doc.splitTextToSize(
      sponsor && sponsor !== "—" ? String(sponsor) : `${loadedPlayers.length} Registered`,
      boxW - 24,
    )[0] || "—",
    rightBoxX + 20.5,
    pillY + 11.2,
  );

  // 4-Column Player Photo-Card Grid (matching Gemini_Generated_Image_wk4r7kwk4r7kwk4r.png)
  const cols = 4;
  const rowsPerPageFirst = 4; // 16 cards on page 1
  const rowsPerPageCont = 4;
  const marginX = 12;
  const gapX = 4;
  const gapY = 3.8;
  const cardW = (pageWidth - marginX * 2 - gapX * (cols - 1)) / cols; // ~43.5mm
  const cardH = 51;

  const drawPlayerCard = (player, x, y) => {
    doc.setFillColor(...PDF_COLORS.cream);
    doc.setDrawColor(...PDF_COLORS.goldBright);
    doc.setLineWidth(0.75);
    doc.roundedRect(x, y, cardW, cardH - 3.5, 2.2, 2.2, "FD");

    doc.setDrawColor(210, 195, 155);
    doc.setLineWidth(0.25);
    doc.roundedRect(x + 1.1, y + 1.1, cardW - 2.2, cardH - 5.7, 1.5, 1.5, "S");

    const photoX = x + 1.8;
    const photoY = y + 1.8;
    const photoW = cardW - 3.6;
    const photoH = 32.5;
    if (player.photoInfo?.dataUrl) {
      drawFittedImage(doc, player.photoInfo, photoX, photoY, photoW, photoH);
    } else if (silhouetteDataUrl) {
      try {
        doc.addImage(silhouetteDataUrl, "JPEG", photoX, photoY, photoW, photoH);
      } catch {
        // Ignore
      }
    }

    const plateX = x - 0.8;
    const plateW = cardW + 1.6;
    const plateY = y + 33.2;
    const plateH = 16.5;

    doc.setFillColor(10, 18, 42);
    doc.setDrawColor(...PDF_COLORS.goldBright);
    doc.setLineWidth(0.55);
    doc.roundedRect(plateX, plateY, plateW, plateH, 2, 2, "FD");

    doc.setDrawColor(...PDF_COLORS.gold);
    doc.setLineWidth(0.25);
    doc.line(plateX + 2.5, plateY + 6.4, plateX + plateW - 2.5, plateY + 6.4);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.1);
    doc.setTextColor(...PDF_COLORS.white);
    const nameStr = doc.splitTextToSize(String(player.name || "—").toUpperCase(), plateW - 3.5)[0] || "—";
    doc.text(nameStr, plateX + plateW / 2, plateY + 4.7, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.7);
    doc.setTextColor(...PDF_COLORS.goldBright);
    const roleLabel = player.role || "PLAYER";
    const mobPart = player.mobile ? `Mo: ${player.mobile}` : "";
    const line2 = mobPart ? `${roleLabel} | ${mobPart}` : roleLabel;
    doc.text(doc.splitTextToSize(line2, plateW - 3)[0] || "", plateX + plateW / 2, plateY + 10.3, {
      align: "center",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.7);
    doc.setTextColor(235, 238, 250);
    const subParts = [];
    if (player.yskNo) subParts.push(`YSK: ${player.yskNo}`);
    if (player.tShirtSize) subParts.push(`Size: ${player.tShirtSize}`);
    const line3 = subParts.length ? subParts.join(" | ") : player.gender || "";
    doc.text(doc.splitTextToSize(line3, plateW - 3)[0] || "", plateX + plateW / 2, plateY + 14.3, {
      align: "center",
    });
  };

  if (!loadedPlayers.length) {
    doc.setFillColor(...PDF_COLORS.stadiumCard);
    doc.setDrawColor(...PDF_COLORS.goldBright);
    doc.roundedRect(24, 92, pageWidth - 48, 28, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text("No players registered in this team yet.", pageWidth / 2, 108, { align: "center" });
    return;
  }

  let index = 0;
  let pageIdx = 0;
  while (index < loadedPlayers.length) {
    if (pageIdx > 0) {
      doc.addPage();
      drawTeamHeader(true);
    }
    const startY = pageIdx === 0 ? 62 : 46;
    const maxRows = pageIdx === 0 ? rowsPerPageFirst : rowsPerPageCont;
    const perPage = cols * maxRows;
    const pagePlayers = loadedPlayers.slice(index, index + perPage);

    const totalRows = Math.ceil(pagePlayers.length / cols);
    for (let r = 0; r < totalRows; r++) {
      const rowPlayers = pagePlayers.slice(r * cols, (r + 1) * cols);
      const rowWidth = rowPlayers.length * cardW + (rowPlayers.length - 1) * gapX;
      const rowStartX = (pageWidth - rowWidth) / 2;
      const cardY = startY + r * (cardH + gapY);

      rowPlayers.forEach((p, c) => {
        drawPlayerCard(p, rowStartX + c * (cardW + gapX), cardY);
      });
    }

    index += perPage;
    pageIdx += 1;
  }
};

/**
 * EVENT / MATCH DAY VS POSTER PDF — Follows attached Match Day VS Poster
 * (Gemini_Generated_Image_jl1afkjl1afkjl1a.png).
 */
const renderEventPosterPDF = async (doc, { title, badge, items, meta, logoDataUrl }) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const itemMap = new Map(
    items.map((it) => [String(it.label || "").trim().toLowerCase(), String(it.value ?? "—") || "—"]),
  );
  const getField = (k, fb = "—") => itemMap.get(k.toLowerCase()) || fb;

  const match = meta?.matchData || {};
  const sportName = match.sportName || getField("sport", "Sports");
  const eventType = match.eventType || getField("event type", "");
  const ground = match.ground || getField("ground", "—");
  const startDateTime = match.startDateTime || getField("start", "—");
  const eventStarted =
    typeof match.eventStarted === "boolean"
      ? match.eventStarted ? "Yes" : "No"
      : getField("event started", "No");
  const eventEnded =
    typeof match.eventEnd === "boolean"
      ? match.eventEnd ? "Yes" : "No"
      : getField("event ended", "No");
  const t1CheckedIn =
    typeof match.isTeam1CheckedIn === "boolean"
      ? match.isTeam1CheckedIn ? "Yes" : "No"
      : getField("team 1 checked in", "No");
  const t2CheckedIn =
    typeof match.isTeam2CheckedIn === "boolean"
      ? match.isTeam2CheckedIn ? "Yes" : "No"
      : getField("team 2 checked in", "No");
  const winningTeam = match.winningTeam || getField("winning team", "—");

  const team1 = match.team1 || { teamName: getField("team 1", "Team 1"), players: [] };
  const team2 = match.team2 || { teamName: getField("team 2", "Team 2"), players: [] };
  const silhouetteDataUrl = getPlayerSilhouetteDataUrl(sportName);
  const vsDataUrl = getVsEmblemDataUrl();

  const loadSquadImages = async (team) => {
    const [teamPhoto, players] = await Promise.all([
      team.photo ? loadImageAsJpeg(team.photo) : Promise.resolve(null),
      Promise.all(
        (team.players || []).slice(0, 16).map(async (p) => {
          const photoInfo = p?.photo ? await loadImageAsJpeg(p.photo) : null;
          return { ...p, photoInfo };
        }),
      ),
    ]);
    return { ...team, teamPhoto, players };
  };

  const [t1, t2] = await Promise.all([loadSquadImages(team1), loadSquadImages(team2)]);

  drawStadiumBackground(doc, "match");

  drawShieldBadge(doc, {
    x: 10,
    y: 7,
    w: 22,
    h: 24,
    imgDataUrl: logoDataUrl,
    caption: "ESTD 1972",
  });
  drawShieldBadge(doc, {
    x: pageWidth - 32,
    y: 7,
    w: 22,
    h: 24,
    imgDataUrl: logoDataUrl,
    caption: "2025-27",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text(EXPORT_BRAND.organizationTop, pageWidth / 2, 10.5, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(EXPORT_BRAND.eventTitle.toUpperCase(), pageWidth / 2, 15.8, { align: "center" });

  drawGoldText(doc, "MATCH DAY - THE GRAND CLASH", pageWidth / 2, 24.5, {
    fontSize: 17.5,
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(235, 240, 255);
  const subLine = `${title || "Match"}  |  ${startDateTime}`;
  doc.text(doc.splitTextToSize(subLine, 134)[0] || subLine, pageWidth / 2, 30.2, {
    align: "center",
  });

  const pillText = `SPORTS COMMITTEE - ${String(sportName).toUpperCase()}${
    eventType ? ` (${String(eventType).toUpperCase()})` : ""
  }`;
  const pillW = Math.min(130, Math.max(80, pillText.length * 2.1 + 14));
  drawGoldPill(doc, {
    x: (pageWidth - pillW) / 2,
    y: 33,
    w: pillW,
    h: 6.8,
    text: pillText,
    fontSize: 8,
  });

  // Compact Event Status & Check-In Bar (Event Started & Event Ended aligned on same right block)
  const barY = 43;
  const barH = 14.5;
  const barW = pageWidth - 20;
  doc.setFillColor(...PDF_COLORS.stadiumCard);
  doc.setDrawColor(...PDF_COLORS.goldBright);
  doc.setLineWidth(0.5);
  doc.roundedRect(10, barY, barW, barH, 2.2, 2.2, "FD");

  doc.setDrawColor(...PDF_COLORS.goldDeep);
  doc.setLineWidth(0.35);
  doc.line(pageWidth / 2, barY + 2, pageWidth / 2, barY + barH - 2);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("STATUS:", 13.5, barY + 5.6);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(String(badge || "Scheduled").toUpperCase(), 29, barY + 5.6);

  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("WINNER:", 13.5, barY + 11.2);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(doc.splitTextToSize(String(winningTeam || "—"), 68)[0] || "—", 29, barY + 11.2);

  const rx = pageWidth / 2 + 4;
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("EVENT STARTED:", rx, barY + 5.6);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(eventStarted, rx + 26.5, barY + 5.6);

  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("EVENT ENDED:", rx + 42, barY + 5.6);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(eventEnded, rx + 65.5, barY + 5.6);

  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("TEAM 1 CHECK-IN:", rx, barY + 11.2);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(t1CheckedIn, rx + 28.5, barY + 11.2);

  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("TEAM 2 CHECK-IN:", rx + 42, barY + 11.2);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(t2CheckedIn, rx + 70.5, barY + 11.2);

  // Side-by-Side VS Roster Panels
  const panelY = 61;
  const panelH = 218;
  const panelW = 87.5;
  const leftPanelX = 10;
  const rightPanelX = pageWidth - 10 - panelW;

  const drawTeamRosterPanel = (team, x, alignPhotoRight = false) => {
    doc.setFillColor(...PDF_COLORS.stadiumCard);
    doc.setDrawColor(...PDF_COLORS.goldBright);
    doc.setLineWidth(0.7);
    doc.roundedRect(x, panelY, panelW, panelH, 3, 3, "FD");

    const hdrH = 12.5;
    doc.setFillColor(...PDF_COLORS.orange);
    doc.setDrawColor(...PDF_COLORS.goldBright);
    doc.setLineWidth(0.5);
    doc.roundedRect(x + 0.5, panelY + 0.5, panelW - 1, hdrH, 2.5, 2.5, "FD");

    if (team.teamPhoto?.dataUrl) {
      const logoX = alignPhotoRight ? x + panelW - 12 : x + 2.2;
      doc.setFillColor(...PDF_COLORS.white);
      doc.roundedRect(logoX, panelY + 1.8, 9.8, 9.8, 1.5, 1.5, "F");
      drawFittedImage(doc, team.teamPhoto, logoX + 0.5, panelY + 2.3, 8.8, 8.8);
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...PDF_COLORS.white);
    const tName = doc.splitTextToSize(String(team.teamName || "TEAM").toUpperCase(), panelW - 16)[0] || "TEAM";
    doc.text(tName, x + panelW / 2, panelY + 8.6, { align: "center" });

    const footerH = 14;
    const listTop = panelY + hdrH + 2;
    const listAvailH = panelH - hdrH - footerH - 4;
    const list = team.players || [];

    if (!list.length) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(190, 205, 235);
      doc.text("Squad players not assigned yet.", x + panelW / 2, listTop + 30, {
        align: "center",
      });
    } else {
      const maxShown = Math.min(list.length, 15);
      const rowH = Math.min(12.6, listAvailH / Math.max(maxShown, 1));
      const thumbSize = Math.min(9.5, rowH - 2.2);

      for (let i = 0; i < maxShown; i++) {
        const p = list[i];
        const ry = listTop + i * rowH;

        if (i % 2 === 1) {
          doc.setFillColor(...PDF_COLORS.stadiumCardAlt);
          doc.rect(x + 1, ry, panelW - 2, rowH, "F");
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(...PDF_COLORS.goldBright);
        doc.text(String(i + 1), x + 4.2, ry + rowH * 0.58, { align: "center" });

        const thumbX = alignPhotoRight ? x + panelW - thumbSize - 2.5 : x + 7.5;
        const thumbY = ry + (rowH - thumbSize) / 2;
        doc.setFillColor(...PDF_COLORS.cream);
        doc.setDrawColor(...PDF_COLORS.gold);
        doc.setLineWidth(0.25);
        doc.rect(thumbX, thumbY, thumbSize, thumbSize, "FD");
        if (p.photoInfo?.dataUrl) {
          drawFittedImage(doc, p.photoInfo, thumbX + 0.3, thumbY + 0.3, thumbSize - 0.6, thumbSize - 0.6);
        } else if (silhouetteDataUrl) {
          try {
            doc.addImage(silhouetteDataUrl, "JPEG", thumbX + 0.3, thumbY + 0.3, thumbSize - 0.6, thumbSize - 0.6);
          } catch {
            // Ignore
          }
        }

        const textX = alignPhotoRight ? x + 8.5 : thumbX + thumbSize + 2.5;
        const maxTextW = panelW - thumbSize - 13.5;

        const roleTag = p.roleShort ? ` (${p.roleShort})` : "";
        const displayName = `${String(p.name || "—").toUpperCase()}${roleTag}`;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.4);
        doc.setTextColor(255, p.roleShort ? 225 : 255, p.roleShort ? 120 : 255);
        doc.text(doc.splitTextToSize(displayName, maxTextW)[0] || displayName, textX, ry + rowH * 0.44);

        const details = [];
        if (p.mobile != null && String(p.mobile).trim()) details.push(String(p.mobile));
        if (p.yskNo != null && String(p.yskNo).trim()) details.push(`YSK: ${String(p.yskNo)}`);
        if (p.tShirtSize != null && String(p.tShirtSize).trim()) details.push(`Size: ${String(p.tShirtSize)}`);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.2);
        doc.setTextColor(200, 212, 240);
        doc.text(
          doc.splitTextToSize(details.join(" | ") || "—", maxTextW)[0] || "",
          textX,
          ry + rowH * 0.82,
        );

        doc.setDrawColor(38, 62, 120);
        doc.setLineWidth(0.15);
        doc.line(x + 2, ry + rowH, x + panelW - 2, ry + rowH);
      }
    }

    const footY = panelY + panelH - footerH;
    doc.setFillColor(18, 30, 68);
    doc.setDrawColor(...PDF_COLORS.gold);
    doc.setLineWidth(0.35);
    doc.line(x + 2, footY, x + panelW - 2, footY);
    doc.rect(x + 0.6, footY + 0.3, panelW - 1.2, footerH - 0.9, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text("CAPTAIN:", x + 3.5, footY + 5.5);
    doc.setTextColor(...PDF_COLORS.white);
    doc.text(doc.splitTextToSize(String(team.captain || "—"), panelW - 22)[0] || "—", x + 19, footY + 5.5);

    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text("CONTACT:", x + 3.5, footY + 10.6);
    doc.setTextColor(...PDF_COLORS.white);
    const contactStr =
      [team.contactPersonName, team.contactPersonNumber]
        .filter((v) => v != null && String(v).trim())
        .map(String)
        .join(" • ") || "—";
    doc.text(doc.splitTextToSize(contactStr, panelW - 22)[0] || "—", x + 19, footY + 10.6);
  };

  drawTeamRosterPanel(t1, leftPanelX, false);
  drawTeamRosterPanel(t2, rightPanelX, true);

  // Center Glowing VS Emblem
  if (vsDataUrl) {
    try {
      doc.addImage(vsDataUrl, "JPEG", pageWidth / 2 - 7, panelY + panelH / 2 - 14, 14, 24);
    } catch {
      drawGoldText(doc, "VS", pageWidth / 2, panelY + panelH / 2, { fontSize: 16 });
    }
  } else {
    drawGoldText(doc, "VS", pageWidth / 2, panelY + panelH / 2, { fontSize: 16 });
  }

  // Bottom Venue & Host Bar
  const footerY = pageHeight - 13;
  doc.setFillColor(...PDF_COLORS.stadiumDeep);
  doc.rect(0, footerY, pageWidth, 13, "F");
  doc.setFillColor(...PDF_COLORS.orangeDark);
  doc.rect(pageWidth / 2, footerY, pageWidth / 2, 13, "F");
  doc.setDrawColor(...PDF_COLORS.goldBright);
  doc.setLineWidth(0.6);
  doc.line(0, footerY, pageWidth, footerY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("VENUE:", 10, footerY + 8);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(doc.splitTextToSize(String(ground || "—").toUpperCase(), 76)[0] || "—", 24, footerY + 8);

  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text(
    `HOSTED BY: ${EXPORT_BRAND.region.toUpperCase()}`,
    pageWidth - 10,
    footerY + 8,
    { align: "right" },
  );
};

/**
 * PLAYER PROFILE POSTER PDF — Cohesive Stadium Poster Theme, NO Aadhaar Photo.
 */
const renderPlayerPosterPDF = (doc, { title, badge, items, headerPhoto, generatedBy, logoDataUrl }) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const silhouetteDataUrl = getPlayerSilhouetteDataUrl("cricket");

  drawStadiumBackground(doc, "team");

  drawShieldBadge(doc, {
    x: pageWidth - 35,
    y: 8,
    w: 23,
    h: 26,
    imgDataUrl: logoDataUrl,
    caption: "2025-27",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text(EXPORT_BRAND.organizationTop, pageWidth / 2, 11, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(EXPORT_BRAND.eventTitle.toUpperCase(), pageWidth / 2, 16.5, { align: "center" });

  drawGoldText(doc, String(title || "PLAYER PROFILE").toUpperCase(), pageWidth / 2, 26, {
    fontSize: 19,
    align: "center",
  });

  const pillText = `OFFICIAL PLAYER PROFILE${badge ? ` • ${String(badge).toUpperCase()}` : ""}`;
  drawGoldPill(doc, {
    x: (pageWidth - 96) / 2,
    y: 30,
    w: 96,
    h: 7.2,
    text: pillText,
    fontSize: 8.2,
  });

  // Left: Gold-bordered Player Portrait Card
  const cardX = 14;
  const cardY = 46;
  const cardW = 64;
  const cardH = 88;
  doc.setFillColor(...PDF_COLORS.cream);
  doc.setDrawColor(...PDF_COLORS.goldBright);
  doc.setLineWidth(0.9);
  doc.roundedRect(cardX, cardY, cardW, cardH, 3, 3, "FD");

  if (headerPhoto?.dataUrl) {
    drawFittedImage(doc, headerPhoto, cardX + 2.5, cardY + 2.5, cardW - 5, 64);
  } else if (silhouetteDataUrl) {
    try {
      doc.addImage(silhouetteDataUrl, "JPEG", cardX + 2.5, cardY + 2.5, cardW - 5, 64);
    } catch {
      // Ignore
    }
  }

  doc.setFillColor(...PDF_COLORS.stadiumDeep);
  doc.setDrawColor(...PDF_COLORS.goldBright);
  doc.setLineWidth(0.6);
  doc.roundedRect(cardX - 1, cardY + 67, cardW + 2, 21, 2.2, 2.2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...PDF_COLORS.white);
  const nameLines = doc.splitTextToSize(String(title || "—").toUpperCase(), cardW - 4).slice(0, 2);
  doc.text(nameLines, cardX + cardW / 2, cardY + 75, { align: "center" });
  if (badge) {
    doc.setFontSize(8);
    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text(String(badge).toUpperCase(), cardX + cardW / 2, cardY + 84.5, { align: "center" });
  }

  // Right: Gold-bordered Dark-Navy Player Details Card
  const rightX = cardX + cardW + 8;
  const rightW = pageWidth - rightX - 14;
  const detailRows = items.map((item) => [
    String(item.label || "—"),
    String(item.value ?? "—") || "—",
  ]);
  if (generatedBy) detailRows.push(["Prepared By", generatedBy]);

  autoTable(doc, {
    startY: cardY,
    margin: { left: rightX, right: 14, top: 20, bottom: 20 },
    tableWidth: rightW,
    head: [["Field", "Player Information"]],
    body: detailRows,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 3.2,
      textColor: PDF_COLORS.white,
      fillColor: PDF_COLORS.stadiumCard,
      lineColor: [58, 86, 150],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: PDF_COLORS.orange,
      textColor: PDF_COLORS.white,
      fontStyle: "bold",
      fontSize: 9.5,
    },
    alternateRowStyles: {
      fillColor: PDF_COLORS.stadiumCardAlt,
    },
    columnStyles: {
      0: {
        cellWidth: 38,
        fontStyle: "bold",
        textColor: PDF_COLORS.goldBright,
      },
    },
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...PDF_COLORS.stadiumDeep);
  doc.text(EXPORT_BRAND.organizer.toUpperCase(), 6, pageHeight - 4.2);
  doc.text(EXPORT_BRAND.region.toUpperCase(), pageWidth - 6, pageHeight - 4.2, { align: "right" });
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text("SPANDAN OLYMPIAD", pageWidth / 2, pageHeight - 4.2, { align: "center" });
};

/**
 * Generates a stadium-poster styled single-record PDF for Team, Event, Player, or Generic record.
 */
export const exportRecordToPDF = async ({
  recordType = "default",
  title = "Record Details",
  subtitle = "",
  badge = "",
  items = [],
  images = [],
  meta = null,
  generatedBy = "",
}) => {
  // Never include Aadhaar images in player PDFs
  const filteredImages = (Array.isArray(images) ? images : []).filter((img) => {
    if (recordType === "player") {
      return !/aadhaa?r/i.test(String(img?.label || ""));
    }
    return true;
  });

  const [logoDataUrl, loadedImages] = await Promise.all([
    loadLogoDataUrl(),
    Promise.all(
      filteredImages.map(async (img) => {
        const loaded = await loadImageAsJpeg(img);
        return loaded ? { ...img, ...loaded } : null;
      }),
    ),
  ]);
  const validImages = loadedImages.filter(Boolean);
  const headerPhoto =
    validImages.find((img) => img.placement === "header") || validImages[0] || null;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  if (recordType === "team") {
    await renderTeamPosterPDF(doc, {
      title,
      items,
      headerPhoto,
      meta,
      logoDataUrl,
    });
  } else if (recordType === "event") {
    await renderEventPosterPDF(doc, {
      title,
      subtitle,
      badge,
      items,
      meta,
      logoDataUrl,
    });
  } else if (recordType === "player") {
    renderPlayerPosterPDF(doc, {
      title,
      badge,
      items,
      headerPhoto,
      generatedBy,
      logoDataUrl,
    });
  } else {
    const generatedAt = formatDateTime(new Date());
    const margin = 12;
    const y = drawPosterHeader(doc, {
      logoDataUrl,
      bannerTitle: title || EXPORT_BRAND.eventTitle,
      bannerSubtitle: `${EXPORT_BRAND.organizationTop} • ${EXPORT_BRAND.organizer}`,
      generatedAt,
    });
    const detailRows = items.map((item) => [
      String(item.label || "—"),
      String(item.value ?? "—") || "—",
    ]);
    if (generatedBy) detailRows.push(["Prepared By", generatedBy]);

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin, top: 27, bottom: 16 },
      body: detailRows,
      theme: "grid",
      styles: {
        font: "helvetica",
        fontSize: 9,
        cellPadding: 3,
        textColor: PDF_COLORS.ink,
        lineColor: PDF_COLORS.border,
        lineWidth: 0.25,
      },
      columnStyles: {
        0: { cellWidth: 48, fontStyle: "bold", fillColor: PDF_COLORS.rowAlt, textColor: PDF_COLORS.navy },
      },
    });
    stampPageNumbers(doc, 1);
  }

  const fileName = buildFileName(title || "Details", "pdf", false);
  doc.save(fileName);
  return fileName;
};
