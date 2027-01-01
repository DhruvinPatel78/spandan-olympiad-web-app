import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { EXPORT_BRAND, PDF_COLORS } from "./exportConfig";
import {
  buildFileName,
  getPlayerSilhouetteDataUrl,
  getStadiumBackgroundDataUrl,
  getVsEmblemDataUrl,
  imageRefKey,
  loadImageAsJpeg,
  loadHeaderBannerDataUrl,
  loadLogoDataUrl,
  preloadThumbnails,
  withRemarksColumn,
} from "./exportHelpers";
import { throwIfAborted } from "./exportService";
import { getCouncilLabel, getRegionCode, getRegionLabel } from "../locationOptions";
import { formatDisplayDate } from "../formatDate";
import { ageInYears, formatTShirtLabel } from "./exportRecords";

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

const drawTitleText = (doc, text, x, y, { fontSize = 18, align = "center", color = PDF_COLORS.white } = {}) => {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(fontSize);
  doc.setTextColor(...color);
  doc.text(text, x, y, { align });
};

const drawStadiumBackground = (doc, variant = "team") => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const bgDataUrl = getStadiumBackgroundDataUrl(
    variant,
    pageWidth > pageHeight ? "landscape" : "portrait",
  );
  if (bgDataUrl) {
    try {
      doc.addImage(bgDataUrl, "JPEG", 0, 0, pageWidth, pageHeight);
      return;
    } catch {
      // Fall back to clean white paper
    }
  }
  doc.setFillColor(...PDF_COLORS.white);
  doc.rect(0, 0, pageWidth, pageHeight, "F");
  if (variant !== "match") {
    doc.setFillColor(...PDF_COLORS.softTint);
    doc.rect(0, pageHeight - 11.5, pageWidth, 11.5, "F");
    doc.setDrawColor(...PDF_COLORS.primary);
    doc.setLineWidth(0.5);
    doc.line(0, pageHeight - 11.5, pageWidth, pageHeight - 11.5);
  }
};

const drawHeaderPill = (doc, { x, y, w, h, text, fontSize = 8.2 }) => {
  doc.setFillColor(...PDF_COLORS.white);
  doc.setDrawColor(...PDF_COLORS.primaryDark);
  doc.setLineWidth(0.45);
  doc.roundedRect(x, y, w, h, h / 2, h / 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(fontSize);
  doc.setTextColor(...PDF_COLORS.primaryDark);
  doc.text(text, x + w / 2, y + h / 2 + fontSize * 0.12, { align: "center" });
};

const drawShieldBadge = (doc, { x, y, w, h, imgDataUrl, imgInfo, caption = "" }) => {
  doc.setFillColor(...PDF_COLORS.white);
  doc.setDrawColor(...PDF_COLORS.border);
  doc.setLineWidth(0.6);
  doc.roundedRect(x, y, w, h, 2.5, 2.5, "FD");

  const imgPad = 1.6;
  const imgAreaH = caption ? h - 5.8 : h - imgPad * 2;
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
    doc.setFontSize(7.2);
    doc.setTextColor(...PDF_COLORS.primaryDark);
    doc.text("TEAM", x + w / 2, y + imgAreaH / 2 + 2, { align: "center" });
  }

  if (caption) {
    doc.setFillColor(...PDF_COLORS.primaryDark);
    doc.roundedRect(x + 1, y + h - 4.8, w - 2, 4, 1, 1, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.4);
    doc.setTextColor(...PDF_COLORS.white);
    doc.text(caption, x + w / 2, y + h - 2.0, { align: "center" });
  }
};

/* -------------------------------------------------------------------------- */
/*  SHARED PRINT-SAFE THEME (#6B1A78 on White Paper — Crisp in Color & B&W)   */
/* -------------------------------------------------------------------------- */

/** White-paper table with #6B1A78 header row, #FAF7FB alt rows, and #8E7B94 grid lines. */
const STADIUM_TABLE_STYLES = {
  styles: {
    font: "helvetica",
    fontSize: 9,
    cellPadding: 3.2,
    textColor: PDF_COLORS.ink,
    fillColor: PDF_COLORS.white,
    lineColor: PDF_COLORS.border,
    lineWidth: 0.28,
    overflow: "linebreak",
    valign: "middle",
  },
  headStyles: {
    fillColor: PDF_COLORS.primary,
    textColor: PDF_COLORS.white,
    fontStyle: "bold",
    fontSize: 9.5,
  },
  alternateRowStyles: {
    fillColor: PDF_COLORS.rowAlt,
  },
};

/** Black outline table: no fill color, black text, black grid lines. */
const OUTLINE_TABLE_STYLES = {
  styles: {
    font: "helvetica",
    fontSize: 9,
    cellPadding: 3.2,
    textColor: [0, 0, 0],
    fillColor: PDF_COLORS.white,
    lineColor: [0, 0, 0],
    lineWidth: 0.3,
    overflow: "linebreak",
    valign: "middle",
  },
  headStyles: {
    fillColor: PDF_COLORS.white,
    textColor: [0, 0, 0],
    fontStyle: "bold",
    fontSize: 9.5,
    halign: "center",
    valign: "middle",
    lineColor: [0, 0, 0],
    lineWidth: 0.3,
  },
  alternateRowStyles: {
    fillColor: PDF_COLORS.white,
  },
};

/** Y position (mm) where content can start below the full poster header. */
const STADIUM_CONTENT_TOP = 45;
/** Top margin (mm) of continuation pages, below the compact header. */
const STADIUM_COMPACT_TOP = 28;
/** Bottom margin (mm) that keeps content clear of the footer bar. */
const STADIUM_BOTTOM_MARGIN = 16;

/**
 * Full poster header: #6B1A78 banner on white paper with logo shield and white subtitle pill.
 */
const drawStadiumHeader = (
  doc,
  { title, pillText, logoDataUrl, titleFontSize = 18, hideEventTitle = false },
) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const bannerX = 8;
  const bannerY = 6;
  const bannerW = pageWidth - 16;
  const bannerH = 34;

  doc.setFillColor(...PDF_COLORS.primary);
  doc.setDrawColor(...PDF_COLORS.primaryDark);
  doc.setLineWidth(0.5);
  doc.roundedRect(bannerX, bannerY, bannerW, bannerH, 2.5, 2.5, "FD");

  drawShieldBadge(doc, {
    x: pageWidth - 33,
    y: 8.5,
    w: 22,
    h: 25,
    imgDataUrl: logoDataUrl,
    caption: "2027",
  });

  if (!hideEventTitle) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(...PDF_COLORS.softTint);
    doc.text(EXPORT_BRAND.organizationTop, pageWidth / 2 - 4, 11.5, {
      align: "center",
    });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.2);
    doc.setTextColor(...PDF_COLORS.white);
    doc.text(EXPORT_BRAND.eventTitle.toUpperCase(), pageWidth / 2 - 4, 16.5, {
      align: "center",
    });
  }

  drawTitleText(
    doc,
    String(title || "DETAILS").toUpperCase(),
    pageWidth / 2 - 4,
    hideEventTitle ? 18.5 : 24.8,
    {
      fontSize: titleFontSize,
      align: "center",
      color: PDF_COLORS.white,
    },
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  const maxPillW = pageWidth - 82;
  const rawPill = String(pillText || "").toUpperCase();
  const pill = doc.splitTextToSize(rawPill, maxPillW - 10)[0] || rawPill;
  const pillW = Math.min(maxPillW, Math.max(84, doc.getTextWidth(pill) + 12));
  drawHeaderPill(doc, {
    x: pageWidth / 2 - 4 - pillW / 2,
    y: 28.5,
    w: pillW,
    h: 6.8,
    text: pill,
    fontSize: 7.8,
  });
};

const BANNER_STRIP_H = 14;
const BANNER_GAP = 3;
const COMPACT_BANNER_H = 12;

const playerBannerTops = (pageWidth) => {
  const bannerH = pageWidth / EXPORT_BRAND.headerBannerAspect;
  return {
    full: bannerH + BANNER_STRIP_H + BANNER_GAP,
    compact: 3 + COMPACT_BANNER_H + 12,
  };
};

/**
 * Yuvasangh banner header for player PDFs.
 * Falls back to the stadium header when the banner image is unavailable.
 */
const drawPlayerBannerHeader = (
  doc,
  {
    title,
    pillText,
    bannerDataUrl,
    logoDataUrl,
    compact = false,
    hideEventTitle = false,
  },
) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const tops = playerBannerTops(pageWidth);
  if (!bannerDataUrl) {
    if (compact) drawStadiumCompactHeader(doc, { title, hideEventTitle });
    else drawStadiumHeader(doc, { title, pillText, logoDataUrl, hideEventTitle });
    return compact ? STADIUM_COMPACT_TOP : STADIUM_CONTENT_TOP;
  }

  if (compact) {
    const w = COMPACT_BANNER_H * EXPORT_BRAND.headerBannerAspect;
    const x = (pageWidth - Math.min(w, pageWidth - 16)) / 2;
    const drawW = Math.min(w, pageWidth - 16);
    const drawH = drawW / EXPORT_BRAND.headerBannerAspect;
    try {
      doc.addImage(bannerDataUrl, "PNG", x, 3, drawW, drawH);
    } catch {
      drawStadiumCompactHeader(doc, { title, hideEventTitle });
      return STADIUM_COMPACT_TOP;
    }
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...PDF_COLORS.primaryDark);
    if (!hideEventTitle) {
      doc.setFontSize(7.2);
      doc.text(EXPORT_BRAND.eventTitle.toUpperCase(), pageWidth / 2, 3 + drawH + 4.2, {
        align: "center",
      });
      doc.setFontSize(10);
      doc.text(String(title || "PLAYERS").toUpperCase(), pageWidth / 2, 3 + drawH + 8.6, {
        align: "center",
      });
      return 3 + drawH + 12;
    }
    doc.setFontSize(10);
    doc.text(String(title || "PLAYERS").toUpperCase(), pageWidth / 2, 3 + drawH + 5.5, {
      align: "center",
    });
    return 3 + drawH + 9;
  }

  const bannerH = pageWidth / EXPORT_BRAND.headerBannerAspect;
  try {
    doc.addImage(bannerDataUrl, "PNG", 0, 0, pageWidth, bannerH);
  } catch {
    drawStadiumHeader(doc, { title, pillText, logoDataUrl, hideEventTitle });
    return STADIUM_CONTENT_TOP;
  }

  const stripY = bannerH;
  doc.setFillColor(...PDF_COLORS.primary);
  doc.rect(0, stripY, pageWidth, BANNER_STRIP_H, "F");
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...PDF_COLORS.white);
  const titleText = String(title || "PLAYERS").toUpperCase();
  if (hideEventTitle) {
    doc.setFontSize(9);
    const maxTitleW = pillText ? pageWidth * 0.58 : pageWidth - 16;
    const titleLine =
      doc.splitTextToSize(titleText, maxTitleW)[0] || titleText;
    doc.text(titleLine, pageWidth / 2, stripY + 8.5, { align: "center" });
    if (pillText) {
      doc.setFontSize(7.2);
      const pill =
        doc.splitTextToSize(String(pillText).toUpperCase(), pageWidth * 0.28)[0] ||
        "";
      doc.text(pill, pageWidth - 8, stripY + 8.5, { align: "right" });
    }
    return tops.full;
  }
  doc.setFontSize(9);
  doc.text(EXPORT_BRAND.eventTitle.toUpperCase(), pageWidth / 2, stripY + 5.2, {
    align: "center",
  });
  if (pillText) {
    doc.setFontSize(8);
    const titleLine = doc.splitTextToSize(titleText, pageWidth * 0.5)[0] || titleText;
    doc.text(titleLine, 8, stripY + 11);
    doc.setFontSize(7.2);
    const pill = doc.splitTextToSize(String(pillText).toUpperCase(), pageWidth * 0.42)[0] || "";
    doc.text(pill, pageWidth - 8, stripY + 11, { align: "right" });
  } else {
    doc.setFontSize(8);
    doc.text(titleText, pageWidth / 2, stripY + 11, { align: "center" });
  }
  return tops.full;
};

const TITLE_BAR_H = 9;

/** Single-row title bar: report title (left), event name (center), record count (right). */
const drawTitleBarHeader = (doc, { title, pillText, top = 0, titleSize = 8, heavyTitle = false }) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 8;
  const gap = 4;
  const baseline = top + 6;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.4);
  doc.line(0, top + TITLE_BAR_H, pageWidth, top + TITLE_BAR_H);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);

  const eventName = EXPORT_BRAND.eventTitle.toUpperCase();
  fitTextWidth(doc, eventName, pageWidth * 0.4, 9);
  const eventWidth = doc.getTextWidth(eventName);
  doc.text(eventName, pageWidth / 2, baseline, { align: "center" });

  const sideWidth = (pageWidth - eventWidth) / 2 - margin - gap;
  const drawSide = (text, x, { align, size = 8, heavy = false } = {}) => {
    if (!text) return;
    fitTextWidth(doc, text, sideWidth, size, 5.5);
    const line = doc.splitTextToSize(text, sideWidth)[0] || text;
    if (heavy) doc.setLineWidth(0.02 * doc.getFontSize());
    doc.text(line, x, baseline, {
      ...(align ? { align } : {}),
      ...(heavy ? { renderingMode: "fillThenStroke" } : {}),
    });
  };
  drawSide(String(title || "Records").toUpperCase(), margin, {
    size: titleSize,
    heavy: heavyTitle,
  });
  drawSide(String(pillText || "").toUpperCase(), pageWidth - margin, { align: "right" });
  return top + TITLE_BAR_H + BANNER_GAP;
};

/** Slim #6B1A78 header for continuation pages of multi-page PDFs. */
const drawStadiumCompactHeader = (doc, { title, hideEventTitle = false }) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(...PDF_COLORS.primary);
  doc.setDrawColor(...PDF_COLORS.primaryDark);
  doc.setLineWidth(0.4);
  doc.roundedRect(8, 5.5, pageWidth - 16, 18, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  if (!hideEventTitle) {
    doc.setFontSize(7);
    doc.setTextColor(...PDF_COLORS.softTint);
    doc.text(EXPORT_BRAND.eventTitle.toUpperCase(), pageWidth / 2, 11, {
      align: "center",
    });
  }
  drawTitleText(doc, String(title || "").toUpperCase(), pageWidth / 2, hideEventTitle ? 15.5 : 19.5, {
    fontSize: 12.5,
    align: "center",
    color: PDF_COLORS.white,
  });
};

/** Printable #F4ECF6 footer bar with #4E1159 text and #6B1A78 rule. */
/** Shrinks the font (down to `minSize`) until `text` fits in `maxWidth` mm. */
const fitTextWidth = (doc, text, maxWidth, startSize, minSize = 5) => {
  let size = startSize;
  doc.setFontSize(size);
  while (size > minSize && doc.getTextWidth(text) > maxWidth) {
    size -= 0.2;
    doc.setFontSize(size);
  }
};

const drawStadiumFooter = (doc, { pageNumber, totalPages } = {}) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFillColor(...PDF_COLORS.softTint);
  doc.rect(0, pageHeight - 11.5, pageWidth, 11.5, "F");
  doc.setDrawColor(...PDF_COLORS.primary);
  doc.setLineWidth(0.5);
  doc.line(0, pageHeight - 11.5, pageWidth, pageHeight - 11.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...PDF_COLORS.primaryDark);
  doc.text(EXPORT_BRAND.organizer.toUpperCase(), 8, pageHeight - 4.4);
  doc.text(EXPORT_BRAND.region.toUpperCase(), pageWidth - 8, pageHeight - 4.4, { align: "right" });
  doc.setTextColor(...PDF_COLORS.ink);
  const eventName = EXPORT_BRAND.eventTitle.toUpperCase();
  const center =
    pageNumber && totalPages
      ? `${eventName}  •  PAGE ${pageNumber} OF ${totalPages}`
      : eventName;
  // Keep clear of the organizer (left) and region (right) texts.
  const sideWidth = Math.max(
    doc.getTextWidth(EXPORT_BRAND.organizer.toUpperCase()),
    doc.getTextWidth(EXPORT_BRAND.region.toUpperCase()),
  );
  fitTextWidth(doc, center, pageWidth - 2 * (8 + sideWidth + 4), 7.6);
  doc.text(center, pageWidth / 2, pageHeight - 4.4, { align: "center" });
};

const drawOutlineFooter = (doc, { pageNumber, totalPages } = {}) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.4);
  doc.line(8, pageHeight - 11.5, pageWidth - 8, pageHeight - 11.5);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(0, 0, 0);
  doc.text(EXPORT_BRAND.organizer.toUpperCase(), 8, pageHeight - 4.4);
  doc.text(EXPORT_BRAND.region.toUpperCase(), pageWidth - 8, pageHeight - 4.4, {
    align: "right",
  });
  const eventName = EXPORT_BRAND.eventTitle.toUpperCase();
  const center =
    pageNumber && totalPages
      ? `${eventName}  •  PAGE ${pageNumber} OF ${totalPages}`
      : eventName;
  const sideWidth = Math.max(
    doc.getTextWidth(EXPORT_BRAND.organizer.toUpperCase()),
    doc.getTextWidth(EXPORT_BRAND.region.toUpperCase()),
  );
  fitTextWidth(doc, center, pageWidth - 2 * (8 + sideWidth + 4), 7.6);
  doc.text(center, pageWidth / 2, pageHeight - 4.4, { align: "center" });
};

const drawOutlineFooters = (doc) => {
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    drawOutlineFooter(doc, totalPages > 1 ? { pageNumber: p, totalPages } : {});
  }
};

/** Footer on every page of the document (with "Page x of y" when it has several). */
const drawStadiumFooters = (doc) => {
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    drawStadiumFooter(doc, totalPages > 1 ? { pageNumber: p, totalPages } : {});
  }
};

/** Player report footer: page number only. */
const drawPageNumberFooters = (doc) => {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
    doc.setPage(pageNumber);
    doc.setFillColor(...PDF_COLORS.softTint);
    doc.rect(0, pageHeight - 11.5, pageWidth, 11.5, "F");
    doc.setDrawColor(...PDF_COLORS.primary);
    doc.setLineWidth(0.5);
    doc.line(0, pageHeight - 11.5, pageWidth, pageHeight - 11.5);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(...PDF_COLORS.primaryDark);
    doc.text(`PAGE ${pageNumber} OF ${totalPages}`, pageWidth / 2, pageHeight - 4.4, {
      align: "center",
    });
  }
};

/**
 * TEAM SQUAD POSTER PDF — Follows attached Team Squad Photo-Card Grid Poster
 * (Gemini_Generated_Image_wk4r7kwk4r7kwk4r.png).
 */
const SQUAD_BLACK = [0, 0, 0];
const SQUAD_MUTED = [95, 95, 95];
const SQUAD_PHOTO_BG = [243, 243, 243];

const formatPlayerDob = (player) => {
  if (!player?.dateOfBirth) return "—";
  const age = player.age;
  if (age !== 0 && !age) return player.dateOfBirth;
  return `${player.dateOfBirth} (${age} ${age === 1 ? "Year" : "Years"})`;
};

/**
 * Black-and-white team squad page: team info table, then a 3-column grid of compact
 * player cards (continuation pages repeat the header only).
 */
const renderPlainSquad = (doc, { players, headerTop, drawTeamHeader, infoRows }) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 10;
  const contentW = pageWidth - margin * 2;

  const infoY = headerTop + 1;
  const infoRowH = 7;
  const infoH = infoRowH * infoRows.length;
  const half = contentW / 2;
  const labelW = 25;
  doc.setDrawColor(...SQUAD_BLACK);
  doc.setLineWidth(0.3);
  doc.rect(margin, infoY, contentW, infoH);
  doc.line(margin + half, infoY, margin + half, infoY + infoH);
  for (let r = 1; r < infoRows.length; r += 1) {
    doc.line(margin, infoY + r * infoRowH, margin + contentW, infoY + r * infoRowH);
  }
  infoRows.forEach((row, r) => {
    row.forEach(([label, value], c) => {
      const x = margin + c * half + 3;
      const baseY = infoY + r * infoRowH + infoRowH / 2 + 1.2;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.8);
      doc.setTextColor(...SQUAD_MUTED);
      doc.text(label, x, baseY);
      const text = String(value || "—");
      fitTextWidth(doc, text, half - labelW - 6, 8.4, 6);
      doc.setTextColor(...SQUAD_BLACK);
      doc.text(text, x + labelW, baseY);
    });
  });

  const pageHeight = doc.internal.pageSize.getHeight();
  const signatureH = 12;
  const drawSignatureBlock = () => {
    const lineY = pageHeight - 8;
    const nameLabel = "Authorized Person Name";
    const signLabel = "Sign";
    const signX = margin + contentW * 0.64;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.4);
    doc.setTextColor(...SQUAD_BLACK);
    doc.setDrawColor(...SQUAD_BLACK);
    doc.setLineWidth(0.4);
    doc.text(nameLabel, margin, lineY - 0.8);
    doc.line(margin + doc.getTextWidth(nameLabel) + 2, lineY, signX - 8, lineY);
    doc.text(signLabel, signX, lineY - 0.8);
    doc.line(signX + doc.getTextWidth(signLabel) + 2, lineY, margin + contentW, lineY);
  };

  if (!players.length) {
    drawSignatureBlock();
    doc.setLineWidth(0.3);
    doc.rect(margin, infoY + infoH + 8, contentW, 24);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...SQUAD_BLACK);
    doc.text("No players registered in this team yet.", pageWidth / 2, infoY + infoH + 21.5, {
      align: "center",
    });
    return;
  }

  // Horizontal cards (photo left, details right), up to 3 × 7 = 21 per page. Card height
  // stretches to fill the page for the rows used (at least 5 rows' worth, so small teams
  // don't get oversized cards); continuation pages reuse the same size.
  const cols = 3;
  const maxRowsPerPage = 7;
  const minRowsForSizing = 5;
  const gapX = 3;
  const gapY = 2;
  const firstGridTop = infoY + infoH + 4;
  const contentBottom = pageHeight - 6.5 - signatureH;
  const cardW = (contentW - gapX * (cols - 1)) / cols;
  const sizingRows = Math.min(
    maxRowsPerPage,
    Math.max(minRowsForSizing, Math.ceil(players.length / cols)),
  );
  const cardH = (contentBottom - firstGridTop - gapY * (sizingRows - 1)) / sizingRows;
  const large = cardH >= 33;
  const pad = 1.2;

  const drawCard = (player, x, y) => {
    const isLeader = player.role === "CAPTAIN" || player.role === "VICE CAPTAIN";
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...SQUAD_BLACK);
    doc.setLineWidth(isLeader ? 0.8 : 0.3);
    doc.roundedRect(x, y, cardW, cardH, 1.6, 1.6, "FD");

    const photoX = x + pad;
    const photoY = y + pad;
    const photoH = cardH - pad * 2;
    const photoW = Math.min(photoH * (35 / 45), cardW * 0.44);
    doc.setFillColor(...SQUAD_PHOTO_BG);
    doc.rect(photoX, photoY, photoW, photoH, "F");
    if (player.photoInfo?.dataUrl) {
      drawFittedImage(doc, player.photoInfo, photoX, photoY, photoW, photoH);
    } else {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(5);
      doc.setTextColor(160, 160, 160);
      doc.text(["NO", "PHOTO"], photoX + photoW / 2, photoY + photoH / 2 - 0.6, {
        align: "center",
      });
    }

    if (isLeader) {
      const ribbonH = large ? 4.4 : 3.6;
      doc.setFillColor(...SQUAD_BLACK);
      doc.rect(photoX, photoY + photoH - ribbonH, photoW, ribbonH, "F");
      doc.setFont("helvetica", "bold");
      doc.setTextColor(255, 255, 255);
      fitTextWidth(doc, player.role, photoW - 1, large ? 6 : 5, 3.6);
      doc.text(player.role, photoX + photoW / 2, photoY + photoH - ribbonH / 2 + 0.75, {
        align: "center",
      });
    }

    const textX = photoX + photoW + 2.4;
    const textRight = x + cardW - 2;
    const textW = textRight - textX;

    // Details are anchored to the bottom; the name is centred in the space above them.
    const rowStep = large ? 4.6 : 4;
    const lastRowY = y + cardH - 2.6;
    const dividerY = lastRowY - rowStep * 2 - 3.8;

    const nameSize = large ? 8.4 : 7.2;
    const lineH = nameSize * 0.3528 * 1.15;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(nameSize);
    doc.setTextColor(...SQUAD_BLACK);
    const nameLines = doc
      .splitTextToSize(String(player.name || "—").toUpperCase(), textW)
      .slice(0, 2);
    const nameBlockH = lineH * nameLines.length;
    const nameTop = y + (dividerY - y - nameBlockH) / 2;
    doc.text(nameLines, textX, nameTop + nameSize * 0.3528 * 0.85, {
      lineHeightFactor: 1.15,
    });

    doc.setDrawColor(190, 190, 190);
    doc.setLineWidth(0.2);
    doc.line(textX, dividerY, textRight, dividerY);

    const details = [
      ["Family ID", player.familyId || "—"],
      ["YSK No.", player.yskNo || "—"],
      ["DOB", formatPlayerDob(player)],
    ];
    details.forEach(([label, value], i) => {
      const rowY = lastRowY - (details.length - 1 - i) * rowStep;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(large ? 6.4 : 5.8);
      doc.setTextColor(...SQUAD_MUTED);
      doc.text(label, textX, rowY);
      const labelWidth = doc.getTextWidth(label);
      doc.setFont("helvetica", "bold");
      fitTextWidth(doc, String(value), textW - labelWidth - 2, large ? 7 : 6.2, 4.6);
      doc.setTextColor(...SQUAD_BLACK);
      doc.text(String(value), textRight, rowY, { align: "right" });
    });
  };

  const perPage = cols * maxRowsPerPage;
  for (let start = 0; start < players.length; start += perPage) {
    let gridTop = firstGridTop;
    if (start > 0) {
      doc.addPage();
      gridTop = drawTeamHeader() + 2;
    }
    drawSignatureBlock();
    players.slice(start, start + perPage).forEach((player, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      drawCard(player, margin + col * (cardW + gapX), gridTop + row * (cardH + gapY));
    });
  }
};

const renderTeamPosterPDF = async (
  doc,
  {
    title,
    items,
    meta,
    logoDataUrl,
    bannerDataUrl = null,
    thumbMap = null,
    plain = false,
  },
) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const black = [0, 0, 0];
  const accent = plain ? black : PDF_COLORS.primaryDark;
  const boxFill = plain ? PDF_COLORS.white : PDF_COLORS.softTint;
  const boxLine = plain ? black : PDF_COLORS.primary;
  const bodyText = plain ? black : PDF_COLORS.ink;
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
  const contactName =
    teamInfo.managerName ||
    teamInfo.contactPersonName ||
    getField("manager", "—");
  const contactNo =
    teamInfo.managerNumber ||
    teamInfo.contactPersonNumber ||
    getField("manager number", "—");
  const present = (value) => {
    const text = String(value || "").trim();
    return text && text !== "—" ? text : "";
  };
  const coachName = present(teamInfo.coachName) || present(getField("coach", ""));
  const sponsor = teamInfo.sponsor || getField("sponsor", "");

  const players = Array.isArray(meta?.players) ? meta.players : [];
  const mobileOfRole = (role) =>
    present(players.find((player) => player?.role === role)?.mobile);
  const withMobile = (name, mobile) =>
    `${String(name || "—")}${mobile ? ` • ${mobile}` : ""}`;
  const captainLine = withMobile(captain, mobileOfRole("CAPTAIN"));
  const viceCaptainLine = withMobile(viceCaptain, mobileOfRole("VICE CAPTAIN"));
  const contactLine = withMobile(contactName, present(contactNo));
  const silhouetteDataUrl = getPlayerSilhouetteDataUrl(sportName);

  // Reuse preloaded thumbnails when provided, otherwise preload player photos in parallel.
  const loadedPlayers = await Promise.all(
    players.map(async (p) => {
      if (!p?.photo) return { ...p, photoInfo: null };
      const key = imageRefKey(p.photo);
      const photoInfo =
        thumbMap && thumbMap.has(key)
          ? thumbMap.get(key)
          : await loadImageAsJpeg(p.photo);
      return { ...p, photoInfo };
    }),
  );

  let headerTop = playerBannerTops(pageWidth).full;
  const drawTeamHeader = () => {
    const sportLine = [sportName, teamType].filter(Boolean).join(" • ");
    if (plain) {
      doc.setFillColor(...PDF_COLORS.white);
      doc.rect(0, 0, pageWidth, pageHeight, "F");
      let bannerBottom = 0;
      if (bannerDataUrl) {
        const bannerH = pageWidth / EXPORT_BRAND.headerBannerAspect;
        try {
          doc.addImage(bannerDataUrl, "PNG", 0, 0, pageWidth, bannerH);
          bannerBottom = bannerH;
        } catch {
          // Fall back to the title row alone.
        }
      }
      const countText = `${players.length} ${players.length === 1 ? "PLAYER" : "PLAYERS"}`;
      headerTop = drawTitleBarHeader(doc, {
        title: teamName,
        pillText: [sportLine, countText].filter(Boolean).join(" • "),
        top: bannerBottom,
        titleSize: 11,
        heavyTitle: true,
      });
      return;
    } else {
      drawStadiumBackground(doc, "team");
      headerTop = drawPlayerBannerHeader(doc, {
        title: teamName,
        pillText: sportLine,
        bannerDataUrl,
        logoDataUrl,
      });

      // Footer bar
      doc.setFillColor(...PDF_COLORS.softTint);
      doc.rect(0, pageHeight - 11.5, pageWidth, 11.5, "F");
      doc.setDrawColor(...PDF_COLORS.primary);
      doc.setLineWidth(0.5);
      doc.line(0, pageHeight - 11.5, pageWidth, pageHeight - 11.5);
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(...accent);
    const leftFooter = doc.splitTextToSize(`COUNCIL: ${String(council).toUpperCase()}`, 68)[0] || "";
    doc.text(leftFooter, 8, pageHeight - 4.4);

    const rightFooter = doc.splitTextToSize(`REGION: ${String(region).toUpperCase()}`, 68)[0] || "";
    doc.text(rightFooter, pageWidth - 8, pageHeight - 4.4, { align: "right" });

    const sideWidth = Math.max(doc.getTextWidth(leftFooter), doc.getTextWidth(rightFooter));
    const eventName = EXPORT_BRAND.eventTitle.toUpperCase();
    doc.setTextColor(...(plain ? black : PDF_COLORS.ink));
    fitTextWidth(doc, eventName, pageWidth - 2 * (8 + sideWidth + 4), 7.2);
    doc.text(eventName, pageWidth / 2, pageHeight - 4.4, { align: "center" });
  };

  drawTeamHeader();

  if (plain) {
    renderPlainSquad(doc, {
      players: loadedPlayers,
      headerTop,
      drawTeamHeader: () => {
        drawTeamHeader();
        return headerTop;
      },
      infoRows: [
        [
          ["CAPTAIN", captainLine],
          ["MANAGER", contactLine],
        ],
        [
          ["VICE CAPTAIN", viceCaptainLine],
          ["COACH", coachName || "—"],
        ],
      ],
    });
    return;
  }

  // Two soft-tinted leadership/contact boxes, kept short so 16 players fit below.
  const pillY = headerTop + 1.2;
  const pillH = 12;
  const pillGap = 6;
  const boxW = (pageWidth - 24 - pillGap) / 2;

  // Left box: Captain & Vice Captain
  doc.setFillColor(...boxFill);
  doc.setDrawColor(...boxLine);
  doc.setLineWidth(plain ? 0.3 : 0.5);
  doc.roundedRect(12, pillY, boxW, pillH, 2.5, 2.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...accent);
  doc.text("CAPTAIN:", 15.5, pillY + 4.4);
  doc.setTextColor(...bodyText);
  doc.text(doc.splitTextToSize(captainLine, boxW - 26)[0] || "—", 32, pillY + 4.4);

  doc.setTextColor(...accent);
  doc.text("VICE CAPTAIN:", 15.5, pillY + 9);
  doc.setTextColor(...bodyText);
  doc.text(doc.splitTextToSize(viceCaptainLine, boxW - 32)[0] || "—", 40, pillY + 9);

  // Right box: Manager & Sponsor
  const rightBoxX = 12 + boxW + pillGap;
  doc.setFillColor(...boxFill);
  doc.setDrawColor(...boxLine);
  doc.roundedRect(rightBoxX, pillY, boxW, pillH, 2.5, 2.5, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(...accent);
  doc.text("MANAGER:", rightBoxX + 3.5, pillY + 4.4);
  doc.setTextColor(...bodyText);
  doc.text(doc.splitTextToSize(contactLine, boxW - 26)[0] || "—", rightBoxX + 22.5, pillY + 4.4);

  const coachLine = String(coachName);
  doc.setTextColor(...accent);
  doc.text(
    coachName
      ? "COACH:"
      : sponsor && sponsor !== "—"
        ? "SPONSOR:"
        : "PLAYERS:",
    rightBoxX + 3.5,
    pillY + 9,
  );
  doc.setTextColor(...bodyText);
  doc.text(
    doc.splitTextToSize(
      coachName
        ? coachLine
        : sponsor && sponsor !== "—"
          ? String(sponsor)
          : `${loadedPlayers.length} Registered`,
      boxW - 24,
    )[0] || "—",
    rightBoxX + (coachName ? 20.5 : 22.5),
    pillY + 9,
  );

  // 4 columns × 4 rows = 16 players on one page.
  const cols = 4;
  const rowsPerPage = 4;
  const marginX = 10;
  const gapX = 3;
  const gapY = 1.6;
  const cardW = (pageWidth - marginX * 2 - gapX * (cols - 1)) / cols;
  const cardH = 49.5;

  const drawPlayerCard = (player, x, y) => {
    const isLeader = player.role === "CAPTAIN" || player.role === "VICE CAPTAIN";
    const tint = !plain && isLeader;
    doc.setFillColor(...PDF_COLORS.white);
    doc.setDrawColor(
      ...(plain ? black : isLeader ? PDF_COLORS.primary : PDF_COLORS.border),
    );
    doc.setLineWidth(isLeader ? 0.75 : plain ? 0.3 : 0.45);
    doc.roundedRect(x, y, cardW, cardH - 3.5, 2.2, 2.2, "FD");

    const photoX = x + 1.8;
    const photoY = y + 1.8;
    const photoW = cardW - 3.6;
    const photoH = 30.5;
    if (player.photoInfo?.dataUrl) {
      drawFittedImage(doc, player.photoInfo, photoX, photoY, photoW, photoH);
    } else if (silhouetteDataUrl) {
      try {
        doc.addImage(silhouetteDataUrl, "JPEG", photoX, photoY, photoW, photoH);
      } catch {
        // Ignore
      }
    }

    const plateX = x - 0.6;
    const plateW = cardW + 1.2;
    const plateY = y + 31.2;
    const plateH = 18.8;

    doc.setFillColor(
      ...(plain ? PDF_COLORS.white : tint ? PDF_COLORS.primary : PDF_COLORS.softTint),
    );
    doc.setDrawColor(
      ...(plain ? black : tint ? PDF_COLORS.primaryDark : PDF_COLORS.border),
    );
    doc.setLineWidth(plain && isLeader ? 0.75 : plain ? 0.3 : 0.5);
    doc.roundedRect(plateX, plateY, plateW, plateH, 2, 2, "FD");

    doc.setDrawColor(
      ...(plain ? black : tint ? PDF_COLORS.softTint : PDF_COLORS.border),
    );
    doc.setLineWidth(0.25);
    doc.line(plateX + 2.5, plateY + 5.8, plateX + plateW - 2.5, plateY + 5.8);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.0);
    doc.setTextColor(...(tint ? PDF_COLORS.white : bodyText));
    const nameStr = doc.splitTextToSize(String(player.name || "—").toUpperCase(), plateW - 3.5)[0] || "—";
    doc.text(nameStr, plateX + plateW / 2, plateY + 4.3, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(5.5);
    doc.setTextColor(...(tint ? PDF_COLORS.softTint : accent));
    const roleLabel = player.role || "PLAYER";
    doc.text(doc.splitTextToSize(roleLabel, plateW - 3)[0] || "", plateX + plateW / 2, plateY + 9.4, {
      align: "center",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.setTextColor(
      ...(tint ? PDF_COLORS.white : plain ? black : PDF_COLORS.muted),
    );
    const subParts = [];
    if (player.familyId) subParts.push(`Family ID: ${player.familyId}`);
    if (player.yskNo) subParts.push(`YSK: ${player.yskNo}`);
    const line3 = subParts.length ? subParts.join(" | ") : player.gender || "";
    doc.text(doc.splitTextToSize(line3, plateW - 3)[0] || "", plateX + plateW / 2, plateY + 13.2, {
      align: "center",
    });

    const agePart =
      player.age === 0 || player.age
        ? ` (${player.age} ${player.age === 1 ? "Year" : "Years"})`
        : "";
    const dobLine = player.dateOfBirth ? `DOB: ${player.dateOfBirth}${agePart}` : "DOB: —";
    doc.text(doc.splitTextToSize(dobLine, plateW - 3)[0] || "", plateX + plateW / 2, plateY + 17.0, {
      align: "center",
    });
  };

  if (!loadedPlayers.length) {
    doc.setFillColor(...boxFill);
    doc.setDrawColor(...boxLine);
    const emptyY = pillY + pillH + 8;
    doc.roundedRect(24, emptyY, pageWidth - 48, 28, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...accent);
    doc.text("No players registered in this team yet.", pageWidth / 2, emptyY + 16, { align: "center" });
    return;
  }

  let index = 0;
  let pageIdx = 0;
  while (index < loadedPlayers.length) {
    if (pageIdx > 0) {
      doc.addPage();
      drawTeamHeader();
    }
    const startY = pageIdx === 0 ? pillY + pillH + 1.4 : headerTop + 2;
    const perPage = cols * rowsPerPage;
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
const renderEventPosterPDF = async (doc, { title, items, meta, logoDataUrl }) => {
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

  doc.setFillColor(...PDF_COLORS.primary);
  doc.setDrawColor(...PDF_COLORS.primaryDark);
  doc.setLineWidth(0.5);
  doc.roundedRect(8, 5.5, pageWidth - 16, 35.5, 2.5, 2.5, "FD");

  drawShieldBadge(doc, {
    x: 10.5,
    y: 8,
    w: 22,
    h: 24,
    imgDataUrl: logoDataUrl,
    caption: "2027",
  });
  drawShieldBadge(doc, {
    x: pageWidth - 32.5,
    y: 8,
    w: 22,
    h: 24,
    imgDataUrl: logoDataUrl,
    caption: "2027",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...PDF_COLORS.softTint);
  doc.text(EXPORT_BRAND.organizationTop, pageWidth / 2, 10.8, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.2);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(EXPORT_BRAND.eventTitle.toUpperCase(), pageWidth / 2, 15.8, { align: "center" });

  drawTitleText(doc, "MATCH DAY - THE GRAND CLASH", pageWidth / 2, 24, {
    fontSize: 16.5,
    align: "center",
    color: PDF_COLORS.white,
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.setTextColor(...PDF_COLORS.softTint);
  const subLine = `${title || "Match"}  |  ${startDateTime}`;
  doc.text(doc.splitTextToSize(subLine, 130)[0] || subLine, pageWidth / 2, 29.6, {
    align: "center",
  });

  const pillText = `SPORTS COMMITTEE - ${String(sportName).toUpperCase()}${
    eventType ? ` (${String(eventType).toUpperCase()})` : ""
  }`;
  const pillW = Math.min(126, Math.max(80, pillText.length * 2.1 + 14));
  drawHeaderPill(doc, {
    x: (pageWidth - pillW) / 2,
    y: 32.6,
    w: pillW,
    h: 6.6,
    text: pillText,
    fontSize: 7.8,
  });

  // Side-by-Side VS Roster Panels
  const panelY = 44;
  const panelH = 232;
  const panelW = 87.5;
  const leftPanelX = 10;
  const rightPanelX = pageWidth - 10 - panelW;

  const drawTeamRosterPanel = (team, x, alignPhotoRight = false) => {
    doc.setFillColor(...PDF_COLORS.white);
    doc.setDrawColor(...PDF_COLORS.primary);
    doc.setLineWidth(0.6);
    doc.roundedRect(x, panelY, panelW, panelH, 3, 3, "FD");

    const hdrH = 12.5;
    doc.setFillColor(...PDF_COLORS.primary);
    doc.setDrawColor(...PDF_COLORS.primaryDark);
    doc.setLineWidth(0.45);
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
    const maxNameW = team.teamPhoto?.dataUrl ? panelW - 26 : panelW - 10;
    const tName = doc.splitTextToSize(String(team.teamName || "TEAM").toUpperCase(), maxNameW)[0] || "TEAM";
    doc.text(tName, x + panelW / 2, panelY + 8.6, { align: "center" });

    const footerH = 14;
    const listTop = panelY + hdrH + 2;
    const listAvailH = panelH - hdrH - footerH - 4;
    const list = team.players || [];

    if (!list.length) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...PDF_COLORS.muted);
      doc.text("Squad players not assigned yet.", x + panelW / 2, listTop + 30, {
        align: "center",
      });
    } else {
      const maxShown = Math.min(list.length, 16);
      const rowH = Math.min(12.5, listAvailH / Math.max(maxShown, 1));
      const thumbSize = Math.min(9.5, rowH - 2.2);

      for (let i = 0; i < maxShown; i++) {
        const p = list[i];
        const ry = listTop + i * rowH;

        if (i % 2 === 1) {
          doc.setFillColor(...PDF_COLORS.rowAlt);
          doc.rect(x + 1, ry, panelW - 2, rowH, "F");
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(...PDF_COLORS.primaryDark);
        doc.text(String(i + 1), x + 4.2, ry + rowH * 0.58, { align: "center" });

        const thumbX = alignPhotoRight ? x + panelW - thumbSize - 2.5 : x + 7.5;
        const thumbY = ry + (rowH - thumbSize) / 2;
        doc.setFillColor(...PDF_COLORS.softTint);
        doc.setDrawColor(...PDF_COLORS.border);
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
        doc.setTextColor(...(p.roleShort ? PDF_COLORS.primaryDark : PDF_COLORS.ink));
        doc.text(doc.splitTextToSize(displayName, maxTextW)[0] || displayName, textX, ry + rowH * 0.44);

        const details = [];
        if (p.mobile != null && String(p.mobile).trim()) details.push(String(p.mobile));
        if (p.familyId != null && String(p.familyId).trim()) details.push(`Family ID: ${String(p.familyId)}`);
        if (p.yskNo != null && String(p.yskNo).trim()) details.push(`YSK: ${String(p.yskNo)}`);
        {
          const sizeLabel =
            p.tShirtQuantity != null
              ? formatTShirtLabel(p.tShirtSize, p.tShirtQuantity)
              : String(p.tShirtSize || "").trim();
          if (sizeLabel && sizeLabel !== "—") details.push(`Size: ${sizeLabel}`);
        }
        if (p.dateOfBirth != null && String(p.dateOfBirth).trim()) details.push(`DOB: ${String(p.dateOfBirth)}`);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.2);
        doc.setTextColor(...PDF_COLORS.muted);
        doc.text(
          doc.splitTextToSize(details.join(" | ") || "—", maxTextW)[0] || "",
          textX,
          ry + rowH * 0.82,
        );

        doc.setDrawColor(...PDF_COLORS.border);
        doc.setLineWidth(0.15);
        doc.line(x + 2, ry + rowH, x + panelW - 2, ry + rowH);
      }
    }

    const footY = panelY + panelH - footerH;
    doc.setFillColor(...PDF_COLORS.softTint);
    doc.setDrawColor(...PDF_COLORS.primary);
    doc.setLineWidth(0.35);
    doc.rect(x + 0.6, footY + 0.3, panelW - 1.2, footerH - 0.9, "F");
    doc.line(x + 1, footY, x + panelW - 1, footY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(...PDF_COLORS.primaryDark);
    doc.text("CAPTAIN:", x + 3.5, footY + 5.5);
    doc.setTextColor(...PDF_COLORS.ink);
    doc.text(doc.splitTextToSize(String(team.captain || "—"), panelW - 22)[0] || "—", x + 19, footY + 5.5);

    doc.setTextColor(...PDF_COLORS.primaryDark);
    doc.text("MANAGER:", x + 3.5, footY + 10.6);
    doc.setTextColor(...PDF_COLORS.ink);
    const contactStr =
      [
        team.managerName || team.contactPersonName,
        team.managerNumber || team.contactPersonNumber,
        team.managerTShirtSize
          ? formatTShirtLabel(team.managerTShirtSize, team.managerTShirtQuantity)
          : "",
        team.coachName
          ? `Coach ${[team.coachName, team.coachNumber].filter(Boolean).join(" ")}`
          : "",
      ]
        .filter((v) => v != null && String(v).trim())
        .map(String)
        .join(" • ") || "—";
    doc.text(doc.splitTextToSize(contactStr, panelW - 24)[0] || "—", x + 21, footY + 10.6);
  };

  drawTeamRosterPanel(t1, leftPanelX, false);
  drawTeamRosterPanel(t2, rightPanelX, true);

  // Center VS Emblem
  if (vsDataUrl) {
    try {
      doc.addImage(vsDataUrl, "JPEG", pageWidth / 2 - 7, panelY + panelH / 2 - 14, 14, 24);
    } catch {
      drawTitleText(doc, "VS", pageWidth / 2, panelY + panelH / 2, {
        fontSize: 15,
        color: PDF_COLORS.primaryDark,
      });
    }
  } else {
    drawTitleText(doc, "VS", pageWidth / 2, panelY + panelH / 2, {
      fontSize: 15,
      color: PDF_COLORS.primaryDark,
    });
  }

  // Bottom Venue & Host Bar
  const footerY = pageHeight - 13;
  doc.setFillColor(...PDF_COLORS.softTint);
  doc.rect(0, footerY, pageWidth, 13, "F");
  doc.setFillColor(...PDF_COLORS.primary);
  doc.rect(pageWidth / 2, footerY, pageWidth / 2, 13, "F");
  doc.setDrawColor(...PDF_COLORS.primaryDark);
  doc.setLineWidth(0.5);
  doc.line(0, footerY, pageWidth, footerY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.setTextColor(...PDF_COLORS.primaryDark);
  doc.text("VENUE:", 10, footerY + 8);
  doc.setTextColor(...PDF_COLORS.ink);
  doc.text(doc.splitTextToSize(String(ground || "—").toUpperCase(), 76)[0] || "—", 24, footerY + 8);

  doc.setTextColor(...PDF_COLORS.white);
  doc.text(
    `HOSTED BY: ${EXPORT_BRAND.region.toUpperCase()}`,
    pageWidth - 10,
    footerY + 8,
    { align: "right" },
  );
};

const drawPlayerTeamCard = (doc, team, thumbInfo, x, y, w, h) => {
  doc.setFillColor(...PDF_COLORS.white);
  doc.setDrawColor(...PDF_COLORS.border);
  doc.setLineWidth(0.45);
  doc.roundedRect(x, y, w, h, 2.5, 2.5, "FD");

  const photoSize = 22;
  const photoX = x + 3.5;
  const photoY = y + (h - photoSize) / 2;

  doc.setFillColor(...PDF_COLORS.softTint);
  doc.setDrawColor(...PDF_COLORS.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(photoX, photoY, photoSize, photoSize, 2, 2, "FD");

  if (thumbInfo?.dataUrl) {
    drawFittedImage(doc, thumbInfo, photoX + 0.5, photoY + 0.5, photoSize - 1, photoSize - 1, {
      cover: true,
    });
  } else {
    const initials =
      String(team?.teamName || "T")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("") || "?";
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...PDF_COLORS.primaryDark);
    doc.text(initials, photoX + photoSize / 2, photoY + photoSize / 2 + 3.5, {
      align: "center",
    });
  }

  const textX = photoX + photoSize + 3.5;
  const textW = w - (textX - x) - 3;

  const teamName = String(team?.teamName || "Team").trim() || "Team";
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...PDF_COLORS.primaryDark);
  fitTextWidth(doc, teamName, textW, 9.2, 6.8);
  doc.text(doc.splitTextToSize(teamName, textW)[0] || teamName, textX, y + 7.2);

  doc.setDrawColor(...PDF_COLORS.border);
  doc.setLineWidth(0.2);
  doc.line(textX, y + 9.2, x + w - 3, y + 9.2);

  const col1W = textW * 0.44;
  const col2X = textX + col1W + 2;
  const col2W = textW - col1W - 2;

  const typeRaw = String(team?.teamType || "").trim();
  const typeText = typeRaw
    ? `${typeRaw.charAt(0).toUpperCase()}${typeRaw.slice(1).toLowerCase()}`
    : "—";
  const sportText = String(team?.sportName || "").trim() || "—";
  const regionText = getRegionLabel(team?.region) || String(team?.region || "").trim() || "—";

  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.4);
  doc.setTextColor(...PDF_COLORS.muted);
  doc.text("TYPE", textX, y + 13.0);
  doc.text("SPORT", col2X, y + 13.0);

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...PDF_COLORS.primary);
  fitTextWidth(doc, typeText, col1W, 7.6, 5.8);
  doc.text(doc.splitTextToSize(typeText, col1W)[0] || typeText, textX, y + 16.4);

  fitTextWidth(doc, sportText, col2W, 7.6, 5.8);
  doc.text(doc.splitTextToSize(sportText, col2W)[0] || sportText, col2X, y + 16.4);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.4);
  doc.setTextColor(...PDF_COLORS.muted);
  doc.text("REGION", textX, y + 21.0);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.9);
  doc.setTextColor(...PDF_COLORS.ink);
  const regionLines = doc.splitTextToSize(regionText, textW).slice(0, 2);
  doc.text(regionLines, textX, y + 24.4);
};

const playerItemValue = (items, label) => {
  const item = (Array.isArray(items) ? items : []).find(
    (row) => String(row?.label || "").trim().toLowerCase() === label.toLowerCase(),
  );
  const value = String(item?.value ?? "").trim();
  return value && value !== "—" ? value : "—";
};

const playerDobLabel = (value) => {
  const text = String(value || "").trim();
  if (!text || text === "—") return "—";
  const dmy = text.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  const iso = dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : text;
  const age = ageInYears(iso);
  return age === "" ? text : `${text} (${age}y)`;
};

const drawPlayerInfoTile = (doc, x, y, w, h, label, value) => {
  doc.setFillColor(...PDF_COLORS.softTint);
  doc.roundedRect(x, y, w, h, 1.6, 1.6, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.2);
  doc.setTextColor(...PDF_COLORS.muted);
  doc.text(String(label).toUpperCase(), x + 2.2, y + 3.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...PDF_COLORS.ink);
  fitTextWidth(doc, String(value || "—"), w - 4.4, 8.4, 6.2);
  const lines = doc.splitTextToSize(String(value || "—"), w - 4.4).slice(0, 2);
  doc.text(lines, x + 2.2, y + 8.1);
};

/**
 * PLAYER PROFILE POSTER PDF — Print-safe #6B1A78 theme on white paper, NO Aadhaar Photo.
 */
const renderPlayerPosterPDF = async (
  doc,
  { title, badge, items, headerPhoto, meta, logoDataUrl, bannerDataUrl },
) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const silhouetteDataUrl = getPlayerSilhouetteDataUrl("cricket");
  const teams = Array.isArray(meta?.teams) ? meta.teams : [];
  const thumbMap = teams.some((team) => team?.photo?.url || team?.photo?.awsId)
    ? await preloadThumbnails(teams.map((team) => team?.photo).filter(Boolean))
    : new Map();

  drawStadiumBackground(doc, "team");
  const contentTop = drawPlayerBannerHeader(doc, {
    title: title || "PLAYER PROFILE",
    pillText: `OFFICIAL PLAYER PROFILE${badge ? ` • ${badge}` : ""}`,
    bannerDataUrl,
    logoDataUrl,
  });

  const outerX = 12;
  const outerW = pageWidth - outerX * 2;
  const cardX = outerX;
  const cardY = contentTop;
  const cardW = 68;
  const gap = 6;
  const rightX = cardX + cardW + gap;
  const rightW = outerX + outerW - rightX;
  const tileGap = 2.2;
  const tileW = (rightW - 8 - tileGap) / 2;
  const tileH = 12.4;
  const remarks = playerItemValue(items, "Remarks");
  const remarksLines =
    remarks === "—"
      ? []
      : doc.splitTextToSize(remarks, rightW - 12).slice(0, 3);
  const remarksH = remarksLines.length ? 8 + remarksLines.length * 4.2 : 0;
  const panelH = 10 + tileH * 4 + tileGap * 3 + (remarksH ? remarksH + tileGap : 0) + 4;
  const cardH = Math.max(92, panelH);

  doc.setFillColor(...PDF_COLORS.white);
  doc.setDrawColor(...PDF_COLORS.primary);
  doc.setLineWidth(0.75);
  doc.roundedRect(cardX, cardY, cardW, cardH, 3, 3, "FD");

  const photoH = cardH - 24;
  if (headerPhoto?.dataUrl) {
    drawFittedImage(doc, headerPhoto, cardX + 2.5, cardY + 2.5, cardW - 5, photoH, {
      cover: true,
    });
  } else if (silhouetteDataUrl) {
    try {
      doc.addImage(
        silhouetteDataUrl,
        "JPEG",
        cardX + 2.5,
        cardY + 2.5,
        cardW - 5,
        photoH,
      );
    } catch {
      // Ignore
    }
  }

  const nameBarY = cardY + cardH - 22;
  doc.setFillColor(...PDF_COLORS.primary);
  doc.setDrawColor(...PDF_COLORS.primaryDark);
  doc.setLineWidth(0.5);
  doc.roundedRect(cardX - 1, nameBarY, cardW + 2, 22, 2.2, 2.2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...PDF_COLORS.white);
  const nameLines = doc.splitTextToSize(String(title || "—").toUpperCase(), cardW - 4).slice(0, 2);
  doc.text(nameLines, cardX + cardW / 2, nameBarY + 8.2, { align: "center" });
  if (badge) {
    doc.setFontSize(8);
    doc.setTextColor(...PDF_COLORS.softTint);
    doc.text(String(badge).toUpperCase(), cardX + cardW / 2, nameBarY + 17.4, {
      align: "center",
    });
  }

  doc.setFillColor(...PDF_COLORS.white);
  doc.setDrawColor(...PDF_COLORS.primary);
  doc.setLineWidth(0.55);
  doc.roundedRect(rightX, cardY, rightW, cardH, 3, 3, "FD");
  doc.setFillColor(...PDF_COLORS.primary);
  doc.roundedRect(rightX, cardY, rightW, 8.4, 3, 3, "F");
  doc.rect(rightX, cardY + 5, rightW, 3.4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...PDF_COLORS.white);
  doc.text("PLAYER INFORMATION", rightX + 4, cardY + 5.6);

  const regionCode = playerItemValue(items, "Region");
  const tiles = [
    ["Mobile", playerItemValue(items, "Mobile")],
    ["Date of birth", playerDobLabel(playerItemValue(items, "Date of birth"))],
    ["Family ID", playerItemValue(items, "Family ID")],
    ["YSK No", playerItemValue(items, "YSK No")],
    ["T-shirt", playerItemValue(items, "T-shirt")],
    ["Council", playerItemValue(items, "Council")],
    ["Region", getRegionLabel(regionCode) || regionCode],
  ];

  let tileY = cardY + 11;
  for (let i = 0; i < tiles.length; i += 2) {
    const left = tiles[i];
    const right = tiles[i + 1];
    const span = !right;
    drawPlayerInfoTile(
      doc,
      rightX + 4,
      tileY,
      span ? rightW - 8 : tileW,
      tileH,
      left[0],
      left[1],
    );
    if (right) {
      drawPlayerInfoTile(doc, rightX + 4 + tileW + tileGap, tileY, tileW, tileH, right[0], right[1]);
    }
    tileY += tileH + tileGap;
  }

  if (remarksLines.length) {
    doc.setFillColor(...PDF_COLORS.rowAlt);
    doc.setDrawColor(...PDF_COLORS.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(rightX + 4, tileY, rightW - 8, remarksH, 1.6, 1.6, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.2);
    doc.setTextColor(...PDF_COLORS.muted);
    doc.text("REMARKS", rightX + 6.2, tileY + 3.6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...PDF_COLORS.ink);
    doc.text(remarksLines, rightX + 6.2, tileY + 8);
  }

  const infoBottomY = cardY + cardH;

  // Teams Details List (2-column grid view per row) below Player Info
  const drawTeamsHeader = (y, continued = false) => {
    doc.setFillColor(...PDF_COLORS.primary);
    doc.setDrawColor(...PDF_COLORS.primaryDark);
    doc.setLineWidth(0.4);
    doc.roundedRect(outerX, y, outerW, 8.2, 2, 2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.8);
    doc.setTextColor(...PDF_COLORS.white);
    doc.text(
      continued ? `TEAMS (${teams.length}) — CONTINUED` : `TEAMS PARTICIPATING (${teams.length})`,
      outerX + 4,
      y + 5.4,
    );
    return y + 11.2;
  };

  let cursorY = infoBottomY + 7;
  const maxContentY = pageHeight - STADIUM_BOTTOM_MARGIN;
  const teamCols = teams.length === 1 ? 1 : 2;
  const gapX = 5;
  const gapY = 4;
  const teamCardW = teamCols === 1 ? outerW : (outerW - gapX) / teamCols;
  const teamCardH = 31;

  if (cursorY + 24 > maxContentY) {
    doc.addPage();
    drawStadiumBackground(doc, "team");
    cursorY = drawPlayerBannerHeader(doc, {
      title: title || "PLAYER PROFILE",
      bannerDataUrl,
      logoDataUrl,
      compact: true,
    });
  }

  cursorY = drawTeamsHeader(cursorY, false);

  if (!teams.length) {
    doc.setFillColor(...PDF_COLORS.softTint);
    doc.setDrawColor(...PDF_COLORS.border);
    doc.setLineWidth(0.4);
    doc.roundedRect(outerX, cursorY, outerW, 18, 2.5, 2.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...PDF_COLORS.muted);
    doc.text("No teams linked to this player.", pageWidth / 2, cursorY + 11, {
      align: "center",
    });
  } else {
    for (let i = 0; i < teams.length; i += teamCols) {
      if (cursorY + teamCardH > maxContentY) {
        doc.addPage();
        drawStadiumBackground(doc, "team");
        cursorY = drawPlayerBannerHeader(doc, {
          title: title || "PLAYER PROFILE",
          bannerDataUrl,
          logoDataUrl,
          compact: true,
        });
        cursorY = drawTeamsHeader(cursorY, true);
      }

      const rowTeams = teams.slice(i, i + teamCols);
      rowTeams.forEach((team, colIdx) => {
        const x = outerX + colIdx * (teamCardW + gapX);
        const thumbInfo = team?.photo ? thumbMap.get(imageRefKey(team.photo)) || null : null;
        drawPlayerTeamCard(doc, team, thumbInfo, x, cursorY, teamCardW, teamCardH);
      });

      cursorY += teamCardH + gapY;
    }
  }

  drawStadiumFooters(doc);
};

/**
 * GENERIC DETAILS POSTER PDF — print-safe #6B1A78 Field | Details table on white paper.
 */
const renderGenericPosterPDF = (doc, { title, subtitle, badge, items, generatedBy, logoDataUrl }) => {
  const margin = 14;
  const detailRows = items.map((item) => [
    String(item.label || "—"),
    String(item.value ?? "—") || "—",
  ]);
  if (generatedBy) detailRows.push(["Prepared By", generatedBy]);

  const pillText = [subtitle, badge].filter(Boolean).join(" • ") || "OFFICIAL RECORD DETAILS";

  autoTable(doc, {
    startY: STADIUM_CONTENT_TOP,
    margin: { left: margin, right: margin, top: STADIUM_COMPACT_TOP, bottom: STADIUM_BOTTOM_MARGIN },
    head: [["Field", "Details"]],
    body: detailRows,
    theme: "grid",
    ...STADIUM_TABLE_STYLES,
    columnStyles: {
      0: { cellWidth: 48, fontStyle: "bold", textColor: PDF_COLORS.primaryDark },
    },
    willDrawPage: ({ pageNumber }) => {
      drawStadiumBackground(doc, "team");
      if (pageNumber === 1) {
        drawStadiumHeader(doc, { title, pillText, logoDataUrl });
      } else {
        drawStadiumCompactHeader(doc, { title });
      }
    },
  });

  drawStadiumFooters(doc);
};

const newPortraitDoc = () =>
  new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

const newLandscapeDoc = () =>
  new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });

/**
 * Loads the images for one record and picks the header photo.
 * Aadhaar images are never embedded in player PDFs.
 */
const prepareRecordAssets = async ({ recordType = "default", images = [] }) => {
  const filteredImages = (Array.isArray(images) ? images : []).filter((img) => {
    if (recordType === "player") {
      return !/aadhaa?r/i.test(String(img?.label || ""));
    }
    return true;
  });

  const loadedImages = await Promise.all(
    filteredImages.map(async (img) => {
      const loaded = await loadImageAsJpeg(img);
      return loaded ? { ...img, ...loaded } : null;
    }),
  );
  const validImages = loadedImages.filter(Boolean);
  const headerPhoto =
    validImages.find((img) => img.placement === "header") || validImages[0] || null;
  return { headerPhoto };
};

/**
 * Draws one record starting on the current page of `doc`
 * (team squad poster, match-day poster, player card, or generic details card).
 */
const drawRecordPages = async (doc, record, { headerPhoto, logoDataUrl, bannerDataUrl }) => {
  const {
    recordType = "default",
    title = "Record Details",
    subtitle = "",
    badge = "",
    items = [],
    meta = null,
    generatedBy = "",
  } = record;

  if (recordType === "team") {
    await renderTeamPosterPDF(doc, {
      title,
      items,
      headerPhoto,
      meta,
      logoDataUrl,
      bannerDataUrl,
      plain: true,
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
    await renderPlayerPosterPDF(doc, {
      title,
      badge,
      items,
      headerPhoto,
      meta,
      logoDataUrl,
      bannerDataUrl,
    });
  } else {
    renderGenericPosterPDF(doc, { title, subtitle, badge, items, generatedBy, logoDataUrl });
  }
};

/**
 * Generates a stadium-poster styled single-record PDF for Team, Event, Player, or Generic record.
 */
export const exportRecordToPDF = async (record) => {
  const {
    title = "Record Details",
    recordType = "default",
    extraTables = [],
  } = record;
  const [logoDataUrl, bannerDataUrl, assets] = await Promise.all([
    loadLogoDataUrl(),
    loadHeaderBannerDataUrl(),
    prepareRecordAssets(record),
  ]);

  const doc = newPortraitDoc();
  await drawRecordPages(doc, record, { ...assets, logoDataUrl, bannerDataUrl });

  // Generic detail PDFs can append linked tables (e.g. accommodation teams/visitors).
  if (recordType === "default" && Array.isArray(extraTables)) {
    let added = false;
    for (const table of extraTables) {
      const rows = table?.rows || [];
      const columns = table?.columns || [];
      if (!rows.length || !columns.length) continue;
      doc.addPage();
      renderRowsTable(doc, {
        title: table.title || table.sheetName || "Details",
        pillText: table.subtitle || "",
        columns,
        rows,
        thumbMap: new Map(),
        logoDataUrl,
        bannerDataUrl,
        headerVariant: "banner",
      });
      added = true;
    }
    if (added) drawStadiumFooters(doc);
  }

  const fileName = buildFileName(title || "Details", "pdf", false);
  doc.save(fileName);
  return fileName;
};

const renderRowsTable = (
  doc,
  {
    title,
    pillText,
    columns,
    rows,
    thumbMap,
    logoDataUrl,
    bannerDataUrl = null,
    headerVariant = "stadium",
    hideEventTitle = false,
    onPageDrawn,
    rowsPerPage = 0,
    /** Shrink typography so the full table stays on one page (no overflow split). */
    fitOnePage = false,
    /** Expand typography/rows to fill the available vertical page space. */
    fillPage = false,
  },
) => {
  const margin = 8;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const printableWidth = pageWidth - margin * 2;
  const useBanner = headerVariant === "banner";
  const useTitleBar = headerVariant === "bar";
  const bannerTops = playerBannerTops(pageWidth);
  const titleBarTop = TITLE_BAR_H + BANNER_GAP;
  const firstTop = useTitleBar
    ? titleBarTop
    : useBanner
      ? bannerTops.full
      : STADIUM_CONTENT_TOP;
  const nextTop = useTitleBar
    ? titleBarTop
    : useBanner
      ? bannerTops.full
      : STADIUM_COMPACT_TOP;
  const activeColumns = withRemarksColumn(columns);
  const isRemarksCol = (col) =>
    String(col?.header || "").trim().toLowerCase() === "remarks";
  const hasImageCol = activeColumns.some((col) => col.type === "image");
  const hasGroupedHeaders = activeColumns.some((col) => Boolean(col.group));
  const buildPdfHead = () => {
    if (!hasGroupedHeaders) return [activeColumns.map((col) => col.header)];
    const topRow = [];
    const subRow = [];
    for (let i = 0; i < activeColumns.length; i += 1) {
      const col = activeColumns[i];
      if (!col.group) {
        topRow.push({
          content: col.header,
          rowSpan: 2,
          styles: { halign: "center", valign: "middle" },
        });
        continue;
      }
      let span = 1;
      while (
        i + span < activeColumns.length &&
        activeColumns[i + span].group === col.group
      ) {
        span += 1;
      }
      topRow.push({
        content: col.group,
        colSpan: span,
        styles: { halign: "center", valign: "middle" },
      });
      for (let j = 0; j < span; j += 1) {
        subRow.push({
          content: activeColumns[i + j].header,
          styles: { halign: "center", valign: "middle" },
        });
      }
      i += span - 1;
    }
    return [topRow, subRow];
  };

  // Name column (first one after "#" / photo) is highlighted like the poster field labels.
  // `pdfWidthPct` is a percent of the printable table width (sums should be 100).
  // `fitContent` sizes a column to its longest cell/header text + 10px.
  const resolvePdfWidth = (col, fallback) => {
    const pct = Number(col?.pdfWidthPct);
    if (Number.isFinite(pct) && pct > 0) {
      return Math.round((printableWidth * pct) / 100 * 100) / 100;
    }
    if (col?.pdfWidth) return col.pdfWidth;
    return fallback;
  };

  // Size typography cleanly for A4 Portrait (194mm table width).
  let bodyFontSize =
    activeColumns.length <= 6
      ? 8.5
      : activeColumns.length <= 10
        ? 7.2
        : activeColumns.length <= 12
          ? 6.2
          : 5.4;
  let cellPadding =
    activeColumns.length <= 6
      ? 2.6
      : activeColumns.length <= 10
        ? 2.0
        : activeColumns.length <= 12
          ? 1.5
          : 1.2;

  // Pack every row onto one page by shrinking font/padding (team roster pages).
  if ((fitOnePage || fillPage) && rows.length > 0) {
    const availableH = Math.max(
      48,
      pageHeight - firstTop - STADIUM_BOTTOM_MARGIN - 2,
    );
    if (fillPage) {
      bodyFontSize = 9.5;
      cellPadding = 2.4;
    }
    const estimate = (font, pad) => {
      const headPad = Math.max(1, pad);
      const headH = font + 0.5 + headPad * 2 + 2;
      // Single-line ellipsized cells (see styles.overflow below).
      const rowH = font * 0.45 + pad * 2 + 1.2;
      return headH + rows.length * rowH;
    };
    const fitColsWidth = (font, pad) => {
      const headFont = Math.min(9.5, font + 0.5);
      const padMm = (10 * 25.4) / 96 + pad * 2;
      return activeColumns.reduce((sum, col, idx) => {
        if (!col.fitContent) return sum + (resolvePdfWidth(col) || 0);
        doc.setFont("helvetica", idx === 0 ? "bold" : "normal");
        doc.setFontSize(font);
        let maxText = 0;
        rows.forEach((row) => {
          maxText = Math.max(
            maxText,
            doc.getTextWidth(String(row?.[col.key] ?? "")) || 0,
          );
        });
        doc.setFont("helvetica", "bold");
        doc.setFontSize(headFont);
        maxText = Math.max(
          maxText,
          doc.getTextWidth(String(col.header || "")) || 0,
        );
        return sum + Math.ceil((maxText + padMm) * 100) / 100;
      }, 0);
    };
    const minFont = fillPage ? 5.4 : 4.5;
    const minPad = fillPage ? 1.0 : 0.6;
    while (
      (bodyFontSize > minFont || cellPadding > minPad) &&
      (estimate(bodyFontSize, cellPadding) > availableH ||
        (fillPage && fitColsWidth(bodyFontSize, cellPadding) > printableWidth - 26))
    ) {
      if (bodyFontSize > minFont) bodyFontSize = Math.max(minFont, bodyFontSize - 0.35);
      if (cellPadding > minPad) cellPadding = Math.max(minPad, cellPadding - 0.18);
      if (bodyFontSize <= minFont && cellPadding <= minPad) break;
    }
  }

  const headFontSize = Math.min(fillPage ? 9.5 : 8.8, bodyFontSize + 0.5);
  const PX_TO_MM = 25.4 / 96;
  const FIT_CONTENT_PAD_MM = 10 * PX_TO_MM;

  const preferredNameKeys = ["name", "memberName", "teamName"];
  const preferredNameIdx = activeColumns.findIndex((col) =>
    preferredNameKeys.includes(col.key),
  );
  const nameIdx =
    preferredNameIdx >= 0
      ? preferredNameIdx
      : activeColumns.findIndex(
          (col) => col.key !== "srNo" && col.type !== "image",
        );

  const columnStyles = {};
  activeColumns.forEach((col, idx) => {
    if (col.key === "srNo") {
      // Wide enough for 2–3 digit serials without wrapping (e.g. 10 → "1\n0").
      columnStyles[idx] = {
        cellWidth: resolvePdfWidth(col, 10),
        halign: "center",
        overflow: "ellipsize",
      };
      return;
    }
    if (col.type === "image") {
      columnStyles[idx] = {
        cellWidth: resolvePdfWidth(col, 14),
        halign: "center",
      };
      return;
    }
    if (col.fitContent) {
      const bold = idx === nameIdx;
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(bodyFontSize);
      let maxText = 0;
      rows.forEach((row) => {
        maxText = Math.max(
          maxText,
          doc.getTextWidth(String(row?.[col.key] ?? "")) || 0,
        );
      });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(headFontSize);
      maxText = Math.max(
        maxText,
        doc.getTextWidth(String(col.header || "")) || 0,
      );
      columnStyles[idx] = {
        cellWidth:
          Math.ceil((maxText + FIT_CONTENT_PAD_MM + cellPadding * 2) * 100) /
          100,
        ...(col.halign ? { halign: col.halign } : {}),
      };
      return;
    }
    const width = resolvePdfWidth(col);
    if (width || col.halign) {
      columnStyles[idx] = {
        ...(width ? { cellWidth: width } : {}),
        ...(col.halign ? { halign: col.halign } : {}),
      };
    }
  });

  // Give leftover table width to flexible columns so fitContent cols stay tight.
  const assignedWidth = activeColumns.reduce(
    (sum, _col, idx) => sum + (Number(columnStyles[idx]?.cellWidth) || 0),
    0,
  );
  const flexIdxs = activeColumns
    .map((col, idx) =>
      !col.fitContent &&
      col.key !== "srNo" &&
      col.type !== "image" &&
      !col.pdfWidth &&
      !col.pdfWidthPct
        ? idx
        : -1,
    )
    .filter((idx) => idx >= 0);
  const leftover = printableWidth - assignedWidth;
  if (flexIdxs.length === 1 && leftover > 0.5) {
    columnStyles[flexIdxs[0]] = {
      ...columnStyles[flexIdxs[0]],
      halign: "center",
    };
  } else if (flexIdxs.length > 1 && leftover > 0.5) {
    const each = Math.floor((leftover / flexIdxs.length) * 100) / 100;
    flexIdxs.forEach((idx) => {
      columnStyles[idx] = {
        ...columnStyles[idx],
        cellWidth: Math.max(8, each),
        halign: "center",
      };
    });
  } else if (flexIdxs.length === 0 && leftover > 0.5 && activeColumns.length) {
    const lastIdx = activeColumns.length - 1;
    if (columnStyles[lastIdx]) {
      const { cellWidth: _unused, ...rest } = columnStyles[lastIdx];
      columnStyles[lastIdx] = rest;
    }
  }

  if (nameIdx >= 0) {
    columnStyles[nameIdx] = {
      ...columnStyles[nameIdx],
      fontStyle: "bold",
      textColor: useTitleBar ? [0, 0, 0] : PDF_COLORS.primaryDark,
    };
  }

  const rowChunks =
    fitOnePage
      ? [rows]
      : rowsPerPage > 0
        ? Array.from({ length: Math.ceil(rows.length / rowsPerPage) }, (_, i) =>
            rows.slice(i * rowsPerPage, (i + 1) * rowsPerPage),
          )
        : [rows];
  const fillMinCellHeight =
    fillPage && rows.length > 0
      ? Math.min(
          14,
          Math.floor(
            ((pageHeight - firstTop - STADIUM_BOTTOM_MARGIN - 2) /
              (rows.length + (hasGroupedHeaders ? 2 : 1))) *
              10,
          ) / 10,
        )
      : undefined;
  const minCellHeight = hasImageCol
    ? rowsPerPage > 0 && rowsPerPage <= 10
      ? 20.5
      : rowsPerPage > 0
        ? 16.5
        : 14
    : fillMinCellHeight;

  rowChunks.forEach((chunkRows, chunkIdx) => {
    if (chunkIdx > 0) {
      const landscape =
        doc.internal.pageSize.getWidth() > doc.internal.pageSize.getHeight();
      doc.addPage("a4", landscape ? "landscape" : "portrait");
    }
    autoTable(doc, {
      startY: chunkIdx === 0 ? firstTop : nextTop,
      margin: {
        left: margin,
        right: margin,
        top: nextTop,
        bottom: STADIUM_BOTTOM_MARGIN,
      },
      tableWidth: printableWidth,
      head: buildPdfHead(),
      body: chunkRows.map((row) =>
        activeColumns.map((col) => {
          if (col.type === "image") {
            const info = thumbMap.get(imageRefKey(row[col.key]));
            return info?.dataUrl ? "" : "—";
          }
          // Keep Remarks blank in PDFs only when no value is present (for handwritten notes).
          if (isRemarksCol(col)) {
            const value = String(row[col.key] ?? "").trim();
            return !value || value === "—" ? "" : value;
          }
          if (col.blank) {
            const value = row[col.key];
            return value == null || value === "" ? "" : String(value);
          }
          return String(row[col.key] ?? "—") || "—";
        }),
      ),
      showHead: "everyPage",
      rowPageBreak: "avoid",
      // Keep the whole roster on this page when fitOnePage is set.
      ...(fitOnePage ? { pageBreak: "avoid" } : {}),
      theme: "grid",
      ...(useTitleBar ? OUTLINE_TABLE_STYLES : STADIUM_TABLE_STYLES),
      styles: {
        ...(useTitleBar ? OUTLINE_TABLE_STYLES.styles : STADIUM_TABLE_STYLES.styles),
        fontSize: bodyFontSize,
        cellPadding,
        // Single-line cells keep row heights predictable for one-page fit.
        ...(fitOnePage ? { overflow: "ellipsize" } : {}),
        ...(minCellHeight ? { minCellHeight } : {}),
      },
      headStyles: {
        ...(useTitleBar
          ? OUTLINE_TABLE_STYLES.headStyles
          : STADIUM_TABLE_STYLES.headStyles),
        fontSize: headFontSize,
        cellPadding: Math.max(fitOnePage ? 0.9 : 1.2, cellPadding),
      },
      columnStyles,
      didDrawCell: (data) => {
        if (data.section !== "body") return;
        const col = activeColumns[data.column.index];
        if (col?.type !== "image") return;
        const row = chunkRows[data.row.index];
        const info = thumbMap.get(imageRefKey(row?.[col.key]));
        if (!info?.dataUrl) return;
        const pad = rowsPerPage > 0 && rowsPerPage <= 10 ? 0.8 : 1.2;
        const innerPad = rowsPerPage > 0 && rowsPerPage <= 10 ? 0.25 : 0.4;
        const boxW = Math.max(4, data.cell.width - pad * 2);
        const boxH = Math.max(4, data.cell.height - pad * 2);
        const boxX = data.cell.x + pad;
        const boxY = data.cell.y + pad;
        doc.setFillColor(...PDF_COLORS.white);
        doc.setDrawColor(...PDF_COLORS.border);
        doc.setLineWidth(0.2);
        doc.roundedRect(boxX, boxY, boxW, boxH, 1, 1, "FD");
        drawFittedImage(
          doc,
          info,
          boxX + innerPad,
          boxY + innerPad,
          boxW - innerPad * 2,
          boxH - innerPad * 2,
        );
      },
      willDrawPage: ({ pageNumber }) => {
        if (useTitleBar) {
          const pageWidth = doc.internal.pageSize.getWidth();
          const pageHeight = doc.internal.pageSize.getHeight();
          doc.setFillColor(...PDF_COLORS.white);
          doc.rect(0, 0, pageWidth, pageHeight, "F");
          drawTitleBarHeader(doc, { title, pillText });
        } else {
          drawStadiumBackground(doc, "team");
        }
        const isFirstPage = chunkIdx === 0 && pageNumber === 1;
        if (useTitleBar) {
          // Header already drawn above.
        } else if (useBanner) {
          drawPlayerBannerHeader(doc, {
            title,
            pillText,
            bannerDataUrl,
            logoDataUrl,
            hideEventTitle,
          });
        } else if (isFirstPage) {
          drawStadiumHeader(doc, {
            title,
            pillText,
            logoDataUrl,
            hideEventTitle,
          });
        } else {
          drawStadiumCompactHeader(doc, { title, hideEventTitle });
        }
        onPageDrawn?.(doc.getNumberOfPages());
      },
    });
  });
};

const teamListText = (value) => {
  const text = String(value ?? "").trim();
  return text || "—";
};

const teamPersonCell = (name, number) =>
  `${teamListText(name)}\n${teamListText(number)}`;

const teamShirtCell = (size, quantity) => {
  const label = teamListText(size);
  if (label === "—") return "—";
  const qty = teamListText(quantity);
  return qty === "—" ? label : `${label}\nQty ${qty}`;
};

/**
 * Sport team list for PDF. Landscape keeps each field readable, and the
 * header uses colspan/rowspan so Manager and Coach details stay grouped.
 */
const renderTeamListTable = (
  doc,
  {
    title,
    pillText,
    rows,
    thumbMap,
    onPageDrawn,
  },
) => {
  const margin = 8;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const printableWidth = pageWidth - margin * 2;
  const top = TITLE_BAR_H + BANNER_GAP;

  const head = [
    [
      { content: "#", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
      { content: "Photo", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
      { content: "Team", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
      { content: "Region", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
      {
        content: "Sponsor / Council / Captain / VC",
        rowSpan: 2,
        styles: { halign: "center", valign: "middle" },
      },
      { content: "Manager", colSpan: 2, styles: { halign: "center" } },
      { content: "Coach", colSpan: 2, styles: { halign: "center" } },
      { content: "Players", rowSpan: 2, styles: { halign: "center", valign: "middle" } },
      {
        content: "Remarks",
        rowSpan: 2,
        styles: { halign: "center", valign: "middle" },
      },
    ],
    [
      { content: "Name", styles: { halign: "center" } },
      { content: "T-shirt", styles: { halign: "center" } },
      { content: "Name", styles: { halign: "center" } },
      { content: "T-shirt", styles: { halign: "center" } },
    ],
  ];

  const body = rows.map((row) => [
    teamListText(row.srNo),
    row.__photo ? "" : "—",
    `${teamListText(row.teamName)}\n${teamListText(row.teamType)}`,
    teamListText(row.region),
    teamListText(row.teamMeta),
    teamPersonCell(row.contactPersonName, row.contactPersonNumber),
    teamShirtCell(row.managerTShirtSize, row.managerTShirtQuantity),
    teamPersonCell(row.coachName, row.coachNumber),
    teamShirtCell(row.coachTShirtSize, row.coachTShirtQuantity),
    teamListText(row.totalPlayers),
    "",
  ]);

  autoTable(doc, {
    startY: top,
    margin: {
      left: margin,
      right: margin,
      top,
      bottom: STADIUM_BOTTOM_MARGIN,
    },
    tableWidth: printableWidth,
    head,
    body,
    showHead: "everyPage",
    rowPageBreak: "avoid",
    theme: "grid",
    ...OUTLINE_TABLE_STYLES,
    styles: {
      ...OUTLINE_TABLE_STYLES.styles,
      fontSize: 6.8,
      cellPadding: 1.3,
      minCellHeight: 16,
      valign: "middle",
      overflow: "linebreak",
    },
    headStyles: {
      ...OUTLINE_TABLE_STYLES.headStyles,
      fontSize: 7.0,
      cellPadding: 1.3,
      halign: "center",
      valign: "middle",
    },
    columnStyles: {
      0: { cellWidth: 7, halign: "center" },
      1: { cellWidth: 14, halign: "center" },
      2: {
        cellWidth: 44,
        fontStyle: "bold",
      },
      3: { cellWidth: 12, halign: "center" },
      4: { cellWidth: 56 },
      5: { cellWidth: 32 },
      6: { cellWidth: 13, halign: "center" },
      7: { cellWidth: 30 },
      8: { cellWidth: 13, halign: "center" },
      9: { cellWidth: 12, halign: "center" },
      10: { cellWidth: 48 },
    },
    didDrawCell: (data) => {
      if (data.section !== "body" || data.column.index !== 1) return;
      const row = rows[data.row.index];
      const info = thumbMap.get(imageRefKey(row?.__photo));
      if (!info?.dataUrl) return;
      const pad = 1.2;
      const innerPad = 0.4;
      const boxW = Math.max(4, data.cell.width - pad * 2);
      const boxH = Math.max(4, data.cell.height - pad * 2);
      const boxX = data.cell.x + pad;
      const boxY = data.cell.y + pad;
      doc.setFillColor(...PDF_COLORS.white);
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.2);
      doc.roundedRect(boxX, boxY, boxW, boxH, 1, 1, "FD");
      drawFittedImage(
        doc,
        info,
        boxX + innerPad,
        boxY + innerPad,
        boxW - innerPad * 2,
        boxH - innerPad * 2,
      );
    },
    willDrawPage: () => {
      doc.setFillColor(...PDF_COLORS.white);
      doc.rect(0, 0, pageWidth, pageHeight, "F");
      drawTitleBarHeader(doc, { title, pillText });
      onPageDrawn?.(doc.getNumberOfPages());
    },
  });
};

const formatReportDob = (value) => formatDisplayDate(value) || "—";

const reportValue = (value) => {
  const text = String(value ?? "").trim();
  return text || "—";
};

const reportName = (player) => {
  const raw =
    [player?.firstName, player?.lastName]
      .map((part) => String(part || "").trim())
      .filter(Boolean)
      .join(" ") ||
    player?.name ||
    "";
  const titled = raw
    .toLowerCase()
    .replace(/(^|[\s-])([a-z0-9])/g, (_, sep, char) => `${sep}${char.toUpperCase()}`);
  return titled || "—";
};

const drawReportField = (doc, x, y, width, label, value) => {
  doc.setFont("helvetica", "normal");
  let labelSize = 5.1;
  doc.setFontSize(labelSize);
  while (labelSize > 4.2 && doc.getTextWidth(label) > width) {
    labelSize -= 0.15;
    doc.setFontSize(labelSize);
  }
  doc.setTextColor(...PDF_COLORS.muted);
  doc.text(label, x, y);

  const text = reportValue(value);
  doc.setFont("helvetica", "bold");
  let size = 7;
  doc.setFontSize(size);
  while (size > 5.2 && doc.getTextWidth(text) > width) {
    size -= 0.2;
    doc.setFontSize(size);
  }
  doc.setTextColor(...PDF_COLORS.ink);
  doc.text(text, x, y + 3.4);
};

/** One player card: serial number, photo, and labelled player details. */
const drawPlayerReportCard = (doc, card, x, y, w, h) => {
  const radius = 1.6;
  const headerH = 7.6;

  doc.setFillColor(...PDF_COLORS.white);
  doc.roundedRect(x, y, w, h, radius, radius, "F");
  doc.setFillColor(...PDF_COLORS.softTint);
  doc.roundedRect(x, y, w, headerH + radius, radius, radius, "F");
  doc.setFillColor(...PDF_COLORS.white);
  doc.rect(x + 0.35, y + headerH, w - 0.7, radius + 0.3, "F");
  doc.setDrawColor(...PDF_COLORS.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(x, y, w, h, radius, radius, "S");
  doc.setDrawColor(214, 198, 220);
  doc.setLineWidth(0.2);
  doc.line(x + radius, y + headerH, x + w - radius, y + headerH);

  const indexText = String(card.index);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(indexText.length > 2 ? 6.4 : 7.4);
  const badgeH = 5;
  const badgeW = Math.max(badgeH, doc.getTextWidth(indexText) + 2.2);
  const badgeX = x + 1.6;
  const badgeY = y + (headerH - badgeH) / 2;
  doc.setFillColor(...PDF_COLORS.ink);
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1, 1, "F");
  doc.setTextColor(...PDF_COLORS.white);
  doc.text(indexText, badgeX + badgeW / 2, badgeY + 3.55, { align: "center" });

  const nameX = badgeX + badgeW + 1.6;
  const nameBaseline = y + headerH * 0.66;
  const sizeRight = x + w - 1.6;
  const sizeText = reportValue(card.tShirtSize);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  const sizeValueW = doc.getTextWidth(sizeText);
  const nameMax = Math.max(8, sizeRight - sizeValueW - nameX - 1.6);
  doc.setTextColor(...PDF_COLORS.ink);
  const nameLine = doc.splitTextToSize(card.name, nameMax)[0] || "—";
  doc.text(nameLine, nameX, nameBaseline);
  doc.text(sizeText, sizeRight, nameBaseline, { align: "right" });

  const photoX = x + 1.2;
  const photoY = y + headerH + 1.4;
  const photoH = h - headerH - 2.6;
  const photoW = photoH * (35 / 45);
  doc.setFillColor(...PDF_COLORS.rowAlt);
  doc.setDrawColor(...PDF_COLORS.border);
  doc.setLineWidth(0.25);
  doc.roundedRect(photoX, photoY, photoW, photoH, 0.7, 0.7, "FD");
  if (card.photoInfo?.dataUrl) {
    drawFittedImage(
      doc,
      card.photoInfo,
      photoX + 0.35,
      photoY + 0.35,
      photoW - 0.7,
      photoH - 0.7,
    );
  }

  const gridX = photoX + photoW + 1.4;
  const gridW = x + w - gridX - 1.2;
  const fields = [
    ["Mobile No.", card.mobile],
    ["DOB", card.dateOfBirth],
    ["Family ID", card.familyId],
    ["YSK No.", card.yskNo],
    ["Region", card.region],
    ["Council", card.council],
  ];
  const rowH = photoH / fields.length;
  fields.forEach(([label, value], row) => {
    drawReportField(doc, gridX, photoY + row * rowH + 2.2, gridW, label, value);
  });
};

/**
 * Players report PDF: banner header, then one card per player.
 * Each card shows the serial number, photo, name, and labelled details.
 */
export const exportPlayerCardsToPDF = async ({
  players = [],
  title = "Players Report",
  subtitle = "",
  fileBase = "Players",
  filtered = false,
  onProgress,
  signal,
}) => {
  if (!players.length) throw new Error("There are no players to export.");
  throwIfAborted(signal);

  const thumbMap = await preloadThumbnails(
    players.map((player) => player?.photo).filter(Boolean),
    { signal, onProgress },
  );
  throwIfAborted(signal);

  const bannerDataUrl = await loadHeaderBannerDataUrl();
  const doc = newPortraitDoc();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const tops = playerBannerTops(pageWidth);
  const margin = 8;
  const columns = 3;
  const gapX = 2.4;
  const gapY = 2.4;
  const cardW = (pageWidth - margin * 2 - gapX * (columns - 1)) / columns;
  const cardH = 54;
  const bottom = pageHeight - STADIUM_BOTTOM_MARGIN;
  const pillText = subtitle || "";

  const cards = players.map((player, index) => ({
    index: index + 1,
    name: reportName(player),
    mobile: player?.mobile,
    familyId: player?.familyId,
    dateOfBirth: formatReportDob(player?.dateOfBirth),
    yskNo: player?.yskNo,
    tShirtSize: formatTShirtLabel(player?.tShirtSize, player?.tShirtQuantity),
    region: getRegionCode(player?.region),
    council: getCouncilLabel(player?.council),
    photoInfo: thumbMap.get(imageRefKey(player?.photo)) || null,
  }));

  let pageIndex = 0;
  let cursorY = 0;
  let column = 0;
  const startPage = () => {
    if (pageIndex > 0) doc.addPage();
    drawStadiumBackground(doc, "team");
    drawPlayerBannerHeader(doc, {
      title,
      pillText,
      bannerDataUrl,
    });
    cursorY = tops.full;
    column = 0;
    pageIndex += 1;
  };

  startPage();
  cards.forEach((card, index) => {
    throwIfAborted(signal);
    if (column === 0 && cursorY + cardH > bottom) startPage();
    const cardX = margin + column * (cardW + gapX);
    drawPlayerReportCard(doc, card, cardX, cursorY, cardW, cardH);
    column += 1;
    if (column >= columns) {
      column = 0;
      cursorY += cardH + gapY;
    }
    if (typeof onProgress === "function") onProgress(index + 1, cards.length);
  });

  drawPageNumberFooters(doc);
  const fileName = buildFileName(fileBase, "pdf", filtered);
  doc.save(fileName);
  return fileName;
};

/**
 * Bulk export (every list page): uses A4 with the stadium poster frame,
 * background, orange table header, and gold footer. Defaults to portrait;
 * pass orientation "landscape" for wide tables such as travel lists.
 */
export const exportRowsToPDF = async ({
  title = "Records",
  subtitle = "",
  columns = [],
  rows = [],
  rowsPerPage = 0,
  fileBase = "Records",
  filtered = false,
  headerVariant = "stadium",
  orientation = "portrait",
  onProgress,
  signal,
}) => {
  if (!rows.length) throw new Error("There are no records to export.");
  throwIfAborted(signal);

  const imageCols = columns.filter((col) => col.type === "image");
  const thumbMap = imageCols.length
    ? await preloadThumbnails(
        rows.flatMap((row) => imageCols.map((col) => row[col.key]).filter(Boolean)),
        { signal, onProgress },
      )
    : new Map();
  throwIfAborted(signal);

  const logoDataUrl =
    headerVariant === "bar" ? null : await loadLogoDataUrl();
  const bannerDataUrl =
    headerVariant === "banner" ? await loadHeaderBannerDataUrl() : null;
  const doc =
    String(orientation).toLowerCase() === "landscape"
      ? newLandscapeDoc()
      : newPortraitDoc();
  const pillText = subtitle || "";

  renderRowsTable(doc, {
    title,
    pillText,
    columns,
    rows,
    rowsPerPage,
    thumbMap,
    logoDataUrl,
    bannerDataUrl,
    headerVariant,
  });

  if (headerVariant === "bar") drawOutlineFooters(doc);
  else drawStadiumFooters(doc);
  if (typeof onProgress === "function") onProgress(rows.length, rows.length);

  const fileName = buildFileName(fileBase, "pdf", filtered);
  doc.save(fileName);
  return fileName;
};

/**
 * Multi-section list PDF (e.g. Meeting attendance by location — checked-in only).
 * Each sheet becomes its own table section on a new page.
 */
export const exportSheetSectionsToPDF = async ({
  sheets = [],
  subtitle = "",
  fileBase = "Records",
  filtered = false,
  headerVariant = "banner",
  orientation = "portrait",
  hideEventTitle = false,
  onProgress,
  signal,
}) => {
  const sections = (sheets || []).filter(
    (sheet) => sheet && (sheet.keepEmpty || sheet.rows?.length),
  );
  if (!sections.length) throw new Error("There are no records to export.");
  throwIfAborted(signal);

  const resolveOrientation = (section) => {
    const value = String(section?.orientation || orientation || "portrait").toLowerCase();
    return value === "landscape" ? "landscape" : "portrait";
  };

  const [logoDataUrl, bannerDataUrl] = await Promise.all([
    headerVariant === "bar" ? Promise.resolve(null) : loadLogoDataUrl(),
    headerVariant === "banner" ? loadHeaderBannerDataUrl() : Promise.resolve(null),
  ]);
  throwIfAborted(signal);

  const firstOrientation = resolveOrientation(sections[0]);
  const doc =
    firstOrientation === "landscape" ? newLandscapeDoc() : newPortraitDoc();
  const emptyThumbs = new Map();

  for (let i = 0; i < sections.length; i += 1) {
    throwIfAborted(signal);
    const section = sections[i];
    const pageOrientation = resolveOrientation(section);
    if (i > 0) doc.addPage("a4", pageOrientation);
    const count = section.rows.length;
    // Meeting: center the location title; other sheet exports keep section title.
    const sectionTitle = hideEventTitle
      ? section.locationName || section.title || section.name || "Records"
      : section.title || section.name || "Records";
    const memberCountText = `${count} ${count === 1 ? "Member" : "Members"}`;
    renderRowsTable(doc, {
      title: sectionTitle,
      // Meeting: right side = member count + Checked In / Not Checked In.
      // Sheets may pass pillText to override the default member-count caption.
      pillText: hideEventTitle
        ? [memberCountText, section.statusLabel].filter(Boolean).join(" • ")
        : section.pillText ||
          [subtitle, `${count} ${count === 1 ? "member" : "members"}`]
            .filter(Boolean)
            .join(" • "),
      columns: section.columns || [],
      rows: section.rows,
      thumbMap: emptyThumbs,
      logoDataUrl,
      bannerDataUrl,
      headerVariant,
      hideEventTitle,
      fitOnePage: Boolean(section.fitOnePage),
      fillPage: Boolean(section.fillPage),
    });
    if (typeof onProgress === "function") onProgress(i + 1, sections.length);
  }

  if (headerVariant === "bar") drawOutlineFooters(doc);
  else if (hideEventTitle) drawPageNumberFooters(doc);
  else drawStadiumFooters(doc);
  const fileName = buildFileName(fileBase, "pdf", filtered);
  doc.save(fileName);
  return fileName;
};

/**
 * Teams PDF export divided by sport:
 * for each sport (e.g. Cricket, Kabaddi, Volleyball), renders that sport's Teams list
 * table followed immediately by each particular team's Players squad poster.
 */
export const exportTeamSectionsToPDF = async ({
  sections = [],
  columns = [],
  fileBase = "Teams",
  filtered = false,
  includePlayers = true,
  playersOnly = false,
  onProgress,
  signal,
}) => {
  if (!sections.length) throw new Error("There are no teams to export.");
  throwIfAborted(signal);

  const allRefs = [];
  sections.forEach((section) => {
    if (!playersOnly) {
      (section.rows || []).forEach((row) => {
        if (row.__photo) allRefs.push(row.__photo);
      });
    }
    if (includePlayers || playersOnly) {
      (section.records || []).forEach((rec) => {
        (rec.meta?.players || []).forEach((player) => {
          if (player?.photo) allRefs.push(player.photo);
        });
      });
    }
  });

  const [thumbMap, bannerDataUrl] = await Promise.all([
    allRefs.length
      ? preloadThumbnails(allRefs, { signal, onProgress })
      : Promise.resolve(new Map()),
    includePlayers || playersOnly ? loadHeaderBannerDataUrl() : Promise.resolve(null),
  ]);
  throwIfAborted(signal);

  const doc = new jsPDF({
    orientation: playersOnly ? "portrait" : "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  const listPages = new Set();
  const totalTeams = sections.reduce((sum, s) => sum + (s.rows?.length || 0), 0);
  let teamsDone = 0;
  let pageCount = 0;

  for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
    throwIfAborted(signal);
    const section = sections[sIdx];

    if (!playersOnly) {
      if (pageCount > 0) doc.addPage("a4", "landscape");
      const pillText = `${section.sportName} • ${section.rows.length} ${
        section.rows.length === 1 ? "Team" : "Teams"
      }`;
      renderTeamListTable(doc, {
        title: `${section.sportName} Teams`,
        pillText,
        rows: section.rows,
        thumbMap,
        onPageDrawn: (pageNo) => listPages.add(pageNo),
      });
      pageCount += 1;
    }

    if (!includePlayers && !playersOnly) {
      if (typeof onProgress === "function") onProgress(sIdx + 1, sections.length);
      continue;
    }

    for (let tIdx = 0; tIdx < section.records.length; tIdx += 1) {
      throwIfAborted(signal);
      const record = section.records[tIdx];
      if (pageCount > 0) doc.addPage("a4", "portrait");
      pageCount += 1;
      await renderTeamPosterPDF(doc, {
        title: record.title,
        items: record.items,
        meta: record.meta,
        thumbMap,
        bannerDataUrl,
        plain: true,
      });

      teamsDone += 1;
      if (typeof onProgress === "function") onProgress(teamsDone, totalTeams);
    }
  }

  const totalPages = doc.getNumberOfPages();
  listPages.forEach((pageNum) => {
    doc.setPage(pageNum);
    drawOutlineFooter(doc, totalPages > 1 ? { pageNumber: pageNum, totalPages } : {});
  });

  const fileName = buildFileName(fileBase, "pdf", filtered);
  doc.save(fileName);
  return fileName;
};

/**
 * Accommodations PDF: first the accommodations list, then one table per
 * accommodation section (teams, others, and/or visitors) with notes.
 */
export const exportAccommodationReportToPDF = async ({
  listColumns = [],
  listRows = [],
  teamColumns = [],
  otherColumns = [],
  visitorColumns = [],
  roomColumns = [],
  roomSummaryColumns = [],
  roomSummaryRows = [],
  roomSummaries = [],
  sections = [],
  subtitle = "",
  listTitle = "Accommodations",
  sectionTitlePrefix = "Accommodation",
  headerVariant = "banner",
  orientation = "landscape",
  fileBase = "Accommodations",
  filtered = false,
  onProgress,
  signal,
}) => {
  if (!listRows.length) throw new Error("There are no accommodations to export.");
  throwIfAborted(signal);

  const landscape = String(orientation).toLowerCase() === "landscape";
  const [logoDataUrl, bannerDataUrl] = await Promise.all([
    headerVariant === "bar" ? Promise.resolve(null) : loadLogoDataUrl(),
    headerVariant === "banner" ? loadHeaderBannerDataUrl() : Promise.resolve(null),
  ]);
  throwIfAborted(signal);

  const doc = landscape ? newLandscapeDoc() : newPortraitDoc();
  const emptyThumbs = new Map();

  renderRowsTable(doc, {
    title: listTitle,
    pillText: subtitle || "",
    columns: listColumns,
    rows: listRows,
    thumbMap: emptyThumbs,
    logoDataUrl,
    bannerDataUrl,
    headerVariant,
  });

  const summaryPages = Array.isArray(roomSummaries) && roomSummaries.length
    ? roomSummaries
    : roomSummaryRows.length
      ? [{ name: "", address: "", rows: roomSummaryRows }]
      : [];
  for (let i = 0; i < summaryPages.length; i += 1) {
    throwIfAborted(signal);
    const entry = summaryPages[i];
    const count = entry.rows.length;
    doc.addPage("a4", landscape ? "landscape" : "portrait");
    renderRowsTable(doc, {
      title: "Room Wise Summary",
      pillText: [
        entry.name
          ? `${entry.name} • ${count} ${count === 1 ? "Room" : "Rooms"}`
          : subtitle || "",
        entry.address,
      ]
        .filter(Boolean)
        .join(" • ") || subtitle || "",
      columns: roomSummaryColumns,
      rows: entry.rows,
      thumbMap: emptyThumbs,
      logoDataUrl,
      bannerDataUrl,
      headerVariant,
    });
  }

  const sectionKinds = {
    players: { title: `${sectionTitlePrefix} Players`, one: "Player", many: "Players", columns: teamColumns },
    members: { title: `${sectionTitlePrefix} Members`, one: "Member", many: "Members", columns: teamColumns },
    teams: { title: `${sectionTitlePrefix} Members`, one: "Member", many: "Members", columns: teamColumns },
    convenors: { title: `${sectionTitlePrefix} Convenors`, one: "Convenor", many: "Convenors", columns: otherColumns },
    others: { title: `${sectionTitlePrefix} Convenors`, one: "Convenor", many: "Convenors", columns: otherColumns },
    visitors: {
      title: `${sectionTitlePrefix} Karykartas`,
      one: "Karykarta",
      many: "Karykartas",
      columns: visitorColumns,
    },
    room: {
      title: `${sectionTitlePrefix} Room Wise`,
      one: "Person",
      many: "People",
      columns: roomColumns,
    },
  };

  for (let i = 0; i < sections.length; i += 1) {
    throwIfAborted(signal);
    const section = sections[i];
    const count = section.rows.length;
    const kind = sectionKinds[section.kind] || sectionKinds.teams;
    doc.addPage("a4", landscape ? "landscape" : "portrait");
    renderRowsTable(doc, {
      title: kind.title,
      pillText: [
        `${section.name} • ${count} ${count === 1 ? kind.one : kind.many}`,
        section.address,
      ]
        .filter(Boolean)
        .join(" • "),
      columns: kind.columns,
      rows: section.rows,
      thumbMap: emptyThumbs,
      logoDataUrl,
      bannerDataUrl,
      headerVariant,
    });
    if (typeof onProgress === "function") onProgress(i + 1, sections.length);
  }

  if (headerVariant === "bar") drawOutlineFooters(doc);
  else drawStadiumFooters(doc);

  const fileName = buildFileName(fileBase, "pdf", filtered);
  doc.save(fileName);
  return fileName;
};

/**
 * Events Schedule PDF export divided Date-wise, and within each Date divided by Sport.
 * Preserves the Spandan Stadium visual theme while organizing fixtures in the
 * schedule format (Time, Event Type, Event Name, Team 1 vs Team 2, Ground),
 * excluding Status, Check-in, Started and Ended columns. Ended events with a
 * recorded winner also show the winning team on their card.
 */
export const exportEventSectionsToPDF = async ({
  sections = [],
  title = "Events & Fixtures Report",
  subtitle = "",
  fileBase = "Events",
  filtered = false,
  onProgress,
  signal,
}) => {
  if (!sections.length) throw new Error("There are no events to export.");
  throwIfAborted(signal);

  const [logoDataUrl, bannerDataUrl] = await Promise.all([
    loadLogoDataUrl(),
    loadHeaderBannerDataUrl(),
  ]);
  throwIfAborted(signal);

  const doc = newPortraitDoc();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 8;
  const contentW = pageWidth - margin * 2;
  const maxY = pageHeight - STADIUM_BOTTOM_MARGIN;
  const headerTop = playerBannerTops(pageWidth).full;

  const totalEvents = sections.reduce((sum, s) => sum + (s.totalEvents || 0), 0);
  const pillText = subtitle || "";

  const drawPageHeader = () => {
    drawStadiumBackground(doc, "team");
    drawPlayerBannerHeader(doc, {
      title,
      pillText,
      bannerDataUrl,
      logoDataUrl,
    });
  };

  drawPageHeader();

  let cursorY = headerTop;
  let doneCount = 0;

  const startContinuationPage = (contLabel = "") => {
    doc.addPage();
    drawPageHeader();
    cursorY = headerTop;
    if (contLabel) {
      doc.setFillColor(...PDF_COLORS.softTint);
      doc.setDrawColor(...PDF_COLORS.primary);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, cursorY, contentW, 6.5, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...PDF_COLORS.primaryDark);
      doc.text(
        doc.splitTextToSize(contLabel.toUpperCase(), contentW - 8)[0] || "",
        margin + 4,
        cursorY + 4.4,
      );
      cursorY += 8.2;
    }
  };

  const drawDateBanner = (section) => {
    const h = 9;
    doc.setFillColor(...PDF_COLORS.softTint);
    doc.setDrawColor(...PDF_COLORS.border);
    doc.setLineWidth(0.45);
    doc.roundedRect(margin, cursorY, contentW, h, 2, 2, "FD");

    doc.setFillColor(...PDF_COLORS.primary);
    doc.roundedRect(margin, cursorY, 2.8, h, 1, 1, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...PDF_COLORS.primaryDark);
    doc.text(
      String(section.dateHeaderLabel || section.dateTabLabel || "").toUpperCase(),
      margin + 6,
      cursorY + 6.1,
    );

    const countText = `${section.totalEvents} ${section.totalEvents === 1 ? "EVENT" : "EVENTS"}`;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(...PDF_COLORS.primaryDark);
    doc.text(countText, margin + contentW - 4, cursorY + 6, { align: "right" });

    cursorY += h + 2.4;
  };

  const colGap = 4;
  const colW = (contentW - colGap) / 2;
  const bannerH = 7.2;
  const bannerGap = 1.4;
  const matchH = 19.5;
  const matchGap = 1.4;

  const drawSportBanner = (sportGroup, x, y, w, isCont = false) => {
    doc.setFillColor(...PDF_COLORS.primary);
    doc.setDrawColor(...PDF_COLORS.primaryDark);
    doc.setLineWidth(0.45);
    doc.roundedRect(x, y, w, bannerH, 1.5, 1.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.4);
    doc.setTextColor(...PDF_COLORS.white);
    const label = `${String(sportGroup.sportName || "OTHER").toUpperCase()}${
      isCont ? " (CONT.)" : ""
    }`;
    doc.text(doc.splitTextToSize(label, w - 28)[0] || label, x + 3.2, y + 4.9);

    const matchCount = sportGroup.rows.length;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.1);
    doc.setTextColor(...PDF_COLORS.softTint);
    doc.text(
      `${matchCount} ${matchCount === 1 ? "MATCH" : "MATCHES"}`,
      x + w - 3.2,
      y + 4.9,
      { align: "right" },
    );
  };

  const drawFixtureCard = (row, index, x, y, w) => {
    const fill = index % 2 === 0 ? PDF_COLORS.white : PDF_COLORS.rowAlt;
    doc.setFillColor(...fill);
    doc.setDrawColor(...PDF_COLORS.border);
    doc.setLineWidth(0.32);
    doc.roundedRect(x, y, w, matchH, 1.4, 1.4, "FD");

    // Top row: # + Time (left) | Event Name (center) | Event Type (right)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    doc.setTextColor(...PDF_COLORS.primary);
    const leftMeta = `#${row.srNo} • ${String(row.time || "—")}`;
    doc.text(doc.splitTextToSize(leftMeta, 28)[0] || leftMeta, x + 2.5, y + 4.2);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.4);
    doc.setTextColor(...PDF_COLORS.muted);
    doc.text(
      doc.splitTextToSize(String(row.eventType || "—").toUpperCase(), 16)[0] || "—",
      x + w - 2.5,
      y + 4.2,
      { align: "right" },
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.7);
    doc.setTextColor(...PDF_COLORS.muted);
    doc.text(
      doc.splitTextToSize(String(row.eventName || "—"), w - 48)[0] || "—",
      x + w / 2,
      y + 4.2,
      { align: "center" },
    );

    doc.setDrawColor(...PDF_COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(x + 2, y + 6.1, x + w - 2, y + 6.1);

    // Middle row: Team 1 [VS] Team 2
    const vsW = 7.4;
    const vsH = 4.6;
    const vsCenterX = x + w / 2;
    const vsY = y + 7.7;
    doc.setFillColor(...PDF_COLORS.softTint);
    doc.setDrawColor(...PDF_COLORS.primary);
    doc.setLineWidth(0.4);
    doc.roundedRect(vsCenterX - vsW / 2, vsY, vsW, vsH, 1.6, 1.6, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.2);
    doc.setTextColor(...PDF_COLORS.primaryDark);
    doc.text("VS", vsCenterX, vsY + 3.25, { align: "center" });

    const teamMaxW = (w - vsW) / 2 - 4.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(...PDF_COLORS.ink);
    doc.text(
      doc.splitTextToSize(String(row.team1 || "—"), teamMaxW)[0] || "—",
      vsCenterX - vsW / 2 - 2.2,
      y + 10.9,
      { align: "right" },
    );
    doc.text(
      doc.splitTextToSize(String(row.team2 || "—"), teamMaxW)[0] || "—",
      vsCenterX + vsW / 2 + 2.2,
      y + 10.9,
      { align: "left" },
    );

    // Bottom row: Ground
    doc.setDrawColor(...PDF_COLORS.border);
    doc.setLineWidth(0.2);
    doc.line(x + 2, y + 13.7, x + w - 2, y + 13.7);

    // Ended events with a recorded winner share this row: ground (left), winner (right).
    const hasWinner = Boolean(row.winnerName && row.winnerName !== "—");
    const groundMaxW = hasWinner ? w / 2 - 16.5 : w - 16.5;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.1);
    doc.setTextColor(...PDF_COLORS.muted);
    doc.text("GROUND:", x + 2.5, y + 17.3);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...PDF_COLORS.ink);
    doc.text(
      doc.splitTextToSize(String(row.ground || "—"), groundMaxW)[0] || "—",
      x + 13.8,
      y + 17.3,
    );

    if (hasWinner) {
      const winnerX = x + w / 2 + 1;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.1);
      doc.setTextColor(...PDF_COLORS.muted);
      doc.text("WINNER:", winnerX, y + 17.3);
      doc.setTextColor(...PDF_COLORS.primaryDark);
      doc.text(
        doc.splitTextToSize(String(row.winnerName), w / 2 - 14.5)[0] || "—",
        winnerX + 10.2,
        y + 17.3,
      );
    }
  };

  for (let dIdx = 0; dIdx < sections.length; dIdx += 1) {
    throwIfAborted(signal);
    const dateSection = sections[dIdx];
    if (dIdx > 0) cursorY += 3.5;

    // Ensure room for Date banner + first Sport row (banner + 1 card)
    if (cursorY + 9 + 2.4 + bannerH + bannerGap + matchH > maxY) {
      startContinuationPage();
    }
    drawDateBanner(dateSection);

    const dateSports = dateSection.sports || [];
    for (let sIdx = 0; sIdx < dateSports.length; sIdx += 2) {
      throwIfAborted(signal);
      const leftSport = dateSports[sIdx];
      const rightSport = dateSports[sIdx + 1] || null;
      if (sIdx > 0) cursorY += 2.6;

      let lIdx = 0;
      let rIdx = 0;
      let isContRow = false;

      while (
        lIdx < leftSport.rows.length ||
        (rightSport && rIdx < rightSport.rows.length)
      ) {
        throwIfAborted(signal);
        if (cursorY + bannerH + bannerGap + matchH > maxY) {
          startContinuationPage(
            `${dateSection.dateHeaderLabel}${isContRow ? " (Cont.)" : ""}`,
          );
        }

        const startY = cursorY;
        const leftHas = lIdx < leftSport.rows.length;
        const rightHas = Boolean(rightSport && rIdx < rightSport.rows.length);

        if (leftHas) {
          drawSportBanner(leftSport, margin, startY, colW, lIdx > 0);
        }
        if (rightHas) {
          drawSportBanner(
            rightSport,
            margin + colW + colGap,
            startY,
            colW,
            rIdx > 0,
          );
        }

        const cardsTopY = startY + bannerH + bannerGap;
        const availH = maxY - cardsTopY;
        const perPageCount = Math.max(
          1,
          Math.floor((availH + matchGap) / (matchH + matchGap)),
        );

        const leftSlice = leftHas
          ? leftSport.rows.slice(lIdx, lIdx + perPageCount)
          : [];
        const rightSlice = rightHas
          ? rightSport.rows.slice(rIdx, rIdx + perPageCount)
          : [];

        leftSlice.forEach((row, offset) => {
          drawFixtureCard(
            row,
            lIdx + offset,
            margin,
            cardsTopY + offset * (matchH + matchGap),
            colW,
          );
          doneCount += 1;
          if (typeof onProgress === "function") onProgress(doneCount, totalEvents);
        });

        rightSlice.forEach((row, offset) => {
          drawFixtureCard(
            row,
            rIdx + offset,
            margin + colW + colGap,
            cardsTopY + offset * (matchH + matchGap),
            colW,
          );
          doneCount += 1;
          if (typeof onProgress === "function") onProgress(doneCount, totalEvents);
        });

        lIdx += leftSlice.length;
        rIdx += rightSlice.length;

        const maxCards = Math.max(leftSlice.length, rightSlice.length);
        cursorY =
          cardsTopY +
          maxCards * matchH +
          Math.max(0, maxCards - 1) * matchGap;

        if (
          lIdx < leftSport.rows.length ||
          (rightSport && rIdx < rightSport.rows.length)
        ) {
          isContRow = true;
          startContinuationPage(`${dateSection.dateHeaderLabel} (Cont.)`);
        }
      }
    }
  }

  drawStadiumFooters(doc);

  const fileName = buildFileName(fileBase, "pdf", filtered);
  doc.save(fileName);
  return fileName;
};
