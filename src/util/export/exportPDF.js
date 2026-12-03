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
  loadLogoDataUrl,
  preloadThumbnails,
} from "./exportHelpers";
import { throwIfAborted } from "./exportService";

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
  const bgDataUrl = getStadiumBackgroundDataUrl(
    variant,
    pageWidth > pageHeight ? "landscape" : "portrait",
  );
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

/* -------------------------------------------------------------------------- */
/*  SHARED POSTER FRAME — every PDF (player / team / event / generic / lists)  */
/*  uses this same header, table styling and footer; only the content differs. */
/* -------------------------------------------------------------------------- */

/** Dark-navy table with an orange header row and gold field labels. */
const STADIUM_TABLE_STYLES = {
  styles: {
    font: "helvetica",
    fontSize: 9,
    cellPadding: 3.2,
    textColor: PDF_COLORS.white,
    fillColor: PDF_COLORS.stadiumCard,
    lineColor: [58, 86, 150],
    lineWidth: 0.25,
    overflow: "linebreak",
    valign: "middle",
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
};

/** Y position (mm) where content can start below the full poster header. */
const STADIUM_CONTENT_TOP = 46;
/** Top margin (mm) of continuation pages, below the compact header. */
const STADIUM_COMPACT_TOP = 29;
/** Bottom margin (mm) that keeps content clear of the gold footer bar. */
const STADIUM_BOTTOM_MARGIN = 17;

/**
 * Full poster header: organisation, event name, gold title, gold pill and the
 * shield badge with the logo. Returns nothing; content starts at STADIUM_CONTENT_TOP.
 */
const drawStadiumHeader = (doc, { title, pillText, logoDataUrl, titleFontSize = 19 }) => {
  const pageWidth = doc.internal.pageSize.getWidth();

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

  drawGoldText(doc, String(title || "DETAILS").toUpperCase(), pageWidth / 2, 26, {
    fontSize: titleFontSize,
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  const maxPillW = pageWidth - 76;
  const rawPill = String(pillText || "").toUpperCase();
  const pill = doc.splitTextToSize(rawPill, maxPillW - 10)[0] || rawPill;
  const pillW = Math.min(maxPillW, Math.max(88, doc.getTextWidth(pill) + 12));
  drawGoldPill(doc, {
    x: (pageWidth - pillW) / 2,
    y: 30,
    w: pillW,
    h: 7.2,
    text: pill,
    fontSize: 8.2,
  });
};

/** Slim header for continuation pages of multi-page PDFs. */
const drawStadiumCompactHeader = (doc, { title }) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...PDF_COLORS.goldBright);
  doc.text(EXPORT_BRAND.eventTitle.toUpperCase(), pageWidth / 2, 9, { align: "center" });
  drawGoldText(doc, String(title || "").toUpperCase(), pageWidth / 2, 17.5, {
    fontSize: 13,
    align: "center",
  });
};

/** Gold footer text (the footer bar itself is part of the background image). */
const drawStadiumFooter = (doc, { pageNumber, totalPages } = {}) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...PDF_COLORS.stadiumDeep);
  doc.text(EXPORT_BRAND.organizer.toUpperCase(), 6, pageHeight - 4.2);
  doc.text(EXPORT_BRAND.region.toUpperCase(), pageWidth - 6, pageHeight - 4.2, { align: "right" });
  doc.setTextColor(...PDF_COLORS.goldBright);
  const center =
    pageNumber && totalPages
      ? `SPANDAN OLYMPIAD  •  PAGE ${pageNumber} OF ${totalPages}`
      : "SPANDAN OLYMPIAD";
  doc.text(center, pageWidth / 2, pageHeight - 4.2, { align: "center" });
};

/** Footer on every page of the document (with "Page x of y" when it has several). */
const drawStadiumFooters = (doc) => {
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    drawStadiumFooter(doc, totalPages > 1 ? { pageNumber: p, totalPages } : {});
  }
};

/**
 * TEAM SQUAD POSTER PDF — Follows attached Team Squad Photo-Card Grid Poster
 * (Gemini_Generated_Image_wk4r7kwk4r7kwk4r.png).
 */
const renderTeamPosterPDF = async (
  doc,
  { title, items, headerPhoto, meta, logoDataUrl, thumbMap = null },
) => {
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
    doc.text(doc.splitTextToSize(locLine, 134)[0] || locLine, pageWidth / 2, 31.2, {
      align: "center",
    });

    // Gold Sport Committee Pill
    const rawPillText = `SPORTS COMMITTEE - ${String(sportName).toUpperCase()}${
      teamType ? ` (${String(teamType).toUpperCase()})` : ""
    }${isContinuation ? "  •  SQUAD CONT." : ""}`;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    const pillText = doc.splitTextToSize(rawPillText, 130)[0] || rawPillText;
    const pillW = Math.min(138, Math.max(84, doc.getTextWidth(pillText) + 14));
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

  // Side-by-Side VS Roster Panels (status/winner card removed; panels start higher)
  const panelY = 44;
  const panelH = 232;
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
      doc.setTextColor(190, 205, 235);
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
  const silhouetteDataUrl = getPlayerSilhouetteDataUrl("cricket");

  drawStadiumBackground(doc, "team");
  drawStadiumHeader(doc, {
    title: title || "PLAYER PROFILE",
    pillText: `OFFICIAL PLAYER PROFILE${badge ? ` • ${badge}` : ""}`,
    logoDataUrl,
  });

  // Left: Gold-bordered Player Portrait Card
  const cardX = 14;
  const cardY = STADIUM_CONTENT_TOP;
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
    margin: {
      left: rightX,
      right: 14,
      top: STADIUM_COMPACT_TOP,
      bottom: STADIUM_BOTTOM_MARGIN,
    },
    tableWidth: rightW,
    head: [["Field", "Player Information"]],
    body: detailRows,
    theme: "grid",
    ...STADIUM_TABLE_STYLES,
    columnStyles: {
      0: {
        cellWidth: 38,
        fontStyle: "bold",
        textColor: PDF_COLORS.goldBright,
      },
    },
    willDrawPage: ({ pageNumber }) => {
      if (pageNumber > 1) {
        drawStadiumBackground(doc, "team");
        drawStadiumCompactHeader(doc, { title: title || "PLAYER PROFILE" });
      }
    },
  });

  drawStadiumFooters(doc);
};

/**
 * GENERIC DETAILS POSTER PDF — same poster frame as the player/team/event posters,
 * with a full-width Field | Details table (used for any record without its own layout).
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
      0: { cellWidth: 48, fontStyle: "bold", textColor: PDF_COLORS.goldBright },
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
const drawRecordPages = async (doc, record, { headerPhoto, logoDataUrl }) => {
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
    renderGenericPosterPDF(doc, { title, subtitle, badge, items, generatedBy, logoDataUrl });
  }
};

/**
 * Generates a stadium-poster styled single-record PDF for Team, Event, Player, or Generic record.
 */
export const exportRecordToPDF = async (record) => {
  const { title = "Record Details" } = record;
  const [logoDataUrl, assets] = await Promise.all([
    loadLogoDataUrl(),
    prepareRecordAssets(record),
  ]);

  const doc = newPortraitDoc();
  await drawRecordPages(doc, record, { ...assets, logoDataUrl });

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
    onPageDrawn,
  },
) => {
  const margin = 8;
  const printableWidth = doc.internal.pageSize.getWidth() - margin * 2;
  const hasImageCol = columns.some((col) => col.type === "image");

  // Name column (first one after "#" / photo) is highlighted like the poster field labels.
  const columnStyles = {};
  columns.forEach((col, idx) => {
    if (col.key === "srNo") {
      columnStyles[idx] = { cellWidth: 7, halign: "center" };
      return;
    }
    if (col.type === "image") {
      columnStyles[idx] = {
        cellWidth: col.pdfWidth || 14,
        halign: "center",
      };
      return;
    }
    if (col.pdfWidth) columnStyles[idx] = { cellWidth: col.pdfWidth };
  });
  const nameIdx = columns.findIndex(
    (col) => col.key !== "srNo" && col.type !== "image",
  );
  if (nameIdx >= 0) {
    columnStyles[nameIdx] = {
      ...columnStyles[nameIdx],
      fontStyle: "bold",
      textColor: PDF_COLORS.goldBright,
    };
  }

  // Size typography cleanly for A4 Portrait (194mm table width).
  const bodyFontSize =
    columns.length <= 6
      ? 8.5
      : columns.length <= 10
        ? 7.2
        : columns.length <= 12
          ? 6.2
          : 5.4;
  const cellPadding =
    columns.length <= 6
      ? 2.6
      : columns.length <= 10
        ? 2.0
        : columns.length <= 12
          ? 1.5
          : 1.2;

  autoTable(doc, {
    startY: STADIUM_CONTENT_TOP,
    margin: { left: margin, right: margin, top: STADIUM_COMPACT_TOP, bottom: STADIUM_BOTTOM_MARGIN },
    tableWidth: printableWidth,
    head: [columns.map((col) => col.header)],
    body: rows.map((row) =>
      columns.map((col) => {
        if (col.type === "image") {
          const info = thumbMap.get(imageRefKey(row[col.key]));
          return info?.dataUrl ? "" : "—";
        }
        return String(row[col.key] ?? "—") || "—";
      }),
    ),
    showHead: "everyPage",
    theme: "grid",
    ...STADIUM_TABLE_STYLES,
    styles: {
      ...STADIUM_TABLE_STYLES.styles,
      fontSize: bodyFontSize,
      cellPadding,
      ...(hasImageCol ? { minCellHeight: 14 } : {}),
    },
    headStyles: {
      ...STADIUM_TABLE_STYLES.headStyles,
      fontSize: Math.min(8.8, bodyFontSize + 0.5),
      cellPadding: Math.max(1.2, cellPadding),
    },
    columnStyles,
    didDrawCell: (data) => {
      if (data.section !== "body") return;
      const col = columns[data.column.index];
      if (col?.type !== "image") return;
      const row = rows[data.row.index];
      const info = thumbMap.get(imageRefKey(row?.[col.key]));
      if (!info?.dataUrl) return;
      const pad = 1.2;
      const boxW = Math.max(4, data.cell.width - pad * 2);
      const boxH = Math.max(4, data.cell.height - pad * 2);
      const boxX = data.cell.x + pad;
      const boxY = data.cell.y + pad;
      doc.setFillColor(...PDF_COLORS.cream);
      doc.roundedRect(boxX, boxY, boxW, boxH, 1, 1, "F");
      drawFittedImage(doc, info, boxX + 0.4, boxY + 0.4, boxW - 0.8, boxH - 0.8);
    },
    willDrawPage: ({ pageNumber }) => {
      drawStadiumBackground(doc, "team");
      if (pageNumber === 1) {
        drawStadiumHeader(doc, { title, pillText, logoDataUrl });
      } else {
        drawStadiumCompactHeader(doc, { title });
      }
      onPageDrawn?.(doc.getNumberOfPages());
    },
  });
};

/**
 * Bulk export (every list page): uses A4 Portrait (210 × 297 mm) with the stadium
 * poster frame, background, orange table header, and gold footer.
 */
export const exportRowsToPDF = async ({
  title = "Records",
  subtitle = "",
  columns = [],
  rows = [],
  fileBase = "Records",
  filtered = false,
  generatedBy = "",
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

  const logoDataUrl = await loadLogoDataUrl();
  const doc = newPortraitDoc();
  const pillText = [subtitle, generatedBy ? `Prepared by ${generatedBy}` : ""]
    .filter(Boolean)
    .join(" • ");

  renderRowsTable(doc, {
    title,
    pillText,
    columns,
    rows,
    thumbMap,
    logoDataUrl,
  });

  drawStadiumFooters(doc);
  if (typeof onProgress === "function") onProgress(rows.length, rows.length);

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
  generatedBy = "",
  onProgress,
  signal,
}) => {
  if (!sections.length) throw new Error("There are no teams to export.");
  throwIfAborted(signal);

  const allRefs = [];
  sections.forEach((section) => {
    (section.rows || []).forEach((row) => {
      if (row.__photo) allRefs.push(row.__photo);
    });
    (section.records || []).forEach((rec) => {
      (rec.images || []).forEach((img) => allRefs.push(img));
      (rec.meta?.players || []).forEach((player) => {
        if (player?.photo) allRefs.push(player.photo);
      });
    });
  });

  const [logoDataUrl, thumbMap] = await Promise.all([
    loadLogoDataUrl(),
    allRefs.length
      ? preloadThumbnails(allRefs, { signal, onProgress })
      : Promise.resolve(new Map()),
  ]);
  throwIfAborted(signal);

  const doc = newPortraitDoc();
  const listPages = new Set();
  const totalTeams = sections.reduce((sum, s) => sum + (s.rows?.length || 0), 0);
  let teamsDone = 0;

  for (let sIdx = 0; sIdx < sections.length; sIdx += 1) {
    throwIfAborted(signal);
    const section = sections[sIdx];
    if (sIdx > 0) doc.addPage();

    const pillText = [
      `${section.sportName} • ${section.rows.length} ${section.rows.length === 1 ? "Team" : "Teams"}`,
      generatedBy ? `Prepared by ${generatedBy}` : "",
    ]
      .filter(Boolean)
      .join(" • ");

    renderRowsTable(doc, {
      title: `${section.sportName} Teams`,
      pillText,
      columns,
      rows: section.rows,
      thumbMap,
      logoDataUrl,
      onPageDrawn: (pageNo) => listPages.add(pageNo),
    });

    for (let tIdx = 0; tIdx < section.records.length; tIdx += 1) {
      throwIfAborted(signal);
      const record = section.records[tIdx];
      doc.addPage();
      const headerRef =
        (record.images || []).find((img) => img.placement === "header") ||
        record.images?.[0] ||
        null;
      const headerPhoto = headerRef
        ? thumbMap.get(imageRefKey(headerRef)) || null
        : null;

      await renderTeamPosterPDF(doc, {
        title: record.title,
        items: record.items,
        headerPhoto,
        meta: record.meta,
        logoDataUrl,
        thumbMap,
      });

      teamsDone += 1;
      if (typeof onProgress === "function") onProgress(teamsDone, totalTeams);
    }
  }

  const totalPages = doc.getNumberOfPages();
  listPages.forEach((pageNum) => {
    doc.setPage(pageNum);
    drawStadiumFooter(doc, totalPages > 1 ? { pageNumber: pageNum, totalPages } : {});
  });

  const fileName = buildFileName(fileBase, "pdf", filtered);
  doc.save(fileName);
  return fileName;
};

/**
 * Events Schedule PDF export divided Date-wise, and within each Date divided by Sport.
 * Preserves the Spandan Stadium visual theme while organizing fixtures in the
 * schedule format (Time, Event Type, Event Name, Team 1 vs Team 2, Ground, Winner),
 * excluding Status, Check-in, Started, and Ended columns.
 */
export const exportEventSectionsToPDF = async ({
  sections = [],
  title = "Events & Fixtures Report",
  subtitle = "",
  fileBase = "Events",
  filtered = false,
  generatedBy = "",
  onProgress,
  signal,
}) => {
  if (!sections.length) throw new Error("There are no events to export.");
  throwIfAborted(signal);

  const logoDataUrl = await loadLogoDataUrl();
  throwIfAborted(signal);

  const doc = newPortraitDoc();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 8;
  const contentW = pageWidth - margin * 2;
  const maxY = pageHeight - STADIUM_BOTTOM_MARGIN;

  const totalEvents = sections.reduce((sum, s) => sum + (s.totalEvents || 0), 0);
  const pillText = [
    subtitle,
    generatedBy ? `Prepared by ${generatedBy}` : "",
  ]
    .filter(Boolean)
    .join(" • ");

  drawStadiumBackground(doc, "team");
  drawStadiumHeader(doc, { title, pillText, logoDataUrl });

  let cursorY = STADIUM_CONTENT_TOP;
  let doneCount = 0;

  const startContinuationPage = (contLabel = "") => {
    doc.addPage();
    drawStadiumBackground(doc, "team");
    drawStadiumCompactHeader(doc, { title });
    cursorY = STADIUM_COMPACT_TOP;
    if (contLabel) {
      doc.setFillColor(...PDF_COLORS.stadiumDeep);
      doc.setDrawColor(...PDF_COLORS.gold);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, cursorY, contentW, 6.5, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...PDF_COLORS.goldBright);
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
    doc.setFillColor(...PDF_COLORS.stadiumDeep);
    doc.setDrawColor(...PDF_COLORS.goldBright);
    doc.setLineWidth(0.55);
    doc.roundedRect(margin, cursorY, contentW, h, 2, 2, "FD");

    doc.setFillColor(...PDF_COLORS.goldBright);
    doc.roundedRect(margin, cursorY, 2.8, h, 1, 1, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text(
      String(section.dateHeaderLabel || section.dateTabLabel || "").toUpperCase(),
      margin + 6,
      cursorY + 6.1,
    );

    const countText = `${section.totalEvents} ${section.totalEvents === 1 ? "EVENT" : "EVENTS"}`;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(...PDF_COLORS.white);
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
    doc.setFillColor(...PDF_COLORS.orange);
    doc.setDrawColor(...PDF_COLORS.goldBright);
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
    doc.setTextColor(...PDF_COLORS.goldLight);
    doc.text(
      `${matchCount} ${matchCount === 1 ? "MATCH" : "MATCHES"}`,
      x + w - 3.2,
      y + 4.9,
      { align: "right" },
    );
  };

  const drawFixtureCard = (row, index, x, y, w) => {
    const fill = index % 2 === 0 ? PDF_COLORS.stadiumCard : PDF_COLORS.stadiumCardAlt;
    doc.setFillColor(...fill);
    doc.setDrawColor(58, 86, 150);
    doc.setLineWidth(0.28);
    doc.roundedRect(x, y, w, matchH, 1.4, 1.4, "FD");

    // Top row: # + Time (left) | Event Name (center) | Event Type (right)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    doc.setTextColor(...PDF_COLORS.goldBright);
    const leftMeta = `#${row.srNo} • ${String(row.time || "—")}`;
    doc.text(doc.splitTextToSize(leftMeta, 28)[0] || leftMeta, x + 2.5, y + 4.2);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.4);
    doc.setTextColor(215, 226, 248);
    doc.text(
      doc.splitTextToSize(String(row.eventType || "—").toUpperCase(), 16)[0] || "—",
      x + w - 2.5,
      y + 4.2,
      { align: "right" },
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.7);
    doc.setTextColor(230, 238, 255);
    doc.text(
      doc.splitTextToSize(String(row.eventName || "—"), w - 48)[0] || "—",
      x + w / 2,
      y + 4.2,
      { align: "center" },
    );

    doc.setDrawColor(45, 70, 125);
    doc.setLineWidth(0.2);
    doc.line(x + 2, y + 6.1, x + w - 2, y + 6.1);

    // Middle row: Team 1 [VS] Team 2
    const vsW = 7.4;
    const vsH = 4.6;
    const vsCenterX = x + w / 2;
    const vsY = y + 7.7;
    doc.setFillColor(...PDF_COLORS.orange);
    doc.setDrawColor(...PDF_COLORS.goldBright);
    doc.setLineWidth(0.35);
    doc.roundedRect(vsCenterX - vsW / 2, vsY, vsW, vsH, 1.6, 1.6, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.2);
    doc.setTextColor(...PDF_COLORS.white);
    doc.text("VS", vsCenterX, vsY + 3.25, { align: "center" });

    const teamMaxW = (w - vsW) / 2 - 4.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(...PDF_COLORS.white);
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

    // Bottom row: Ground (left) | Winner (right)
    doc.setDrawColor(45, 70, 125);
    doc.setLineWidth(0.2);
    doc.line(x + 2, y + 13.7, x + w - 2, y + 13.7);

    const hasWinner = row.winningTeam && row.winningTeam !== "—";
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.1);
    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text("GROUND:", x + 2.5, y + 17.3);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...PDF_COLORS.white);
    doc.text(
      doc.splitTextToSize(String(row.ground || "—"), w / 2 - 14.5)[0] || "—",
      x + 13.8,
      y + 17.3,
    );

    const winnerVal = String(row.winningTeam || "—");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.1);
    const valW = doc.getTextWidth(
      doc.splitTextToSize(winnerVal, w / 2 - 15)[0] || "—",
    );
    doc.setTextColor(...PDF_COLORS.goldBright);
    doc.text("WINNER:", x + w - 2.5 - valW - 1.2, y + 17.3, { align: "right" });
    doc.setFont("helvetica", hasWinner ? "bold" : "normal");
    doc.setTextColor(...(hasWinner ? PDF_COLORS.goldBright : [175, 192, 225]));
    doc.text(
      doc.splitTextToSize(winnerVal, w / 2 - 15)[0] || "—",
      x + w - 2.5,
      y + 17.3,
      { align: "right" },
    );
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
