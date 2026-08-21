import * as XLSX from "xlsx";
import { Teacher, ClassGroup, PeriodSlot, TeacherScheduleSlot, KnowledgeArea, ShiftType } from "../types";

export interface ParsedClassSchedule {
  sheetName: string;
  className: string;
  grade?: string;
  segment?: "Fundamental II" | "Ensino Médio";
  room?: string;
  slots: Array<{
    dayOfWeek: 1 | 2 | 3 | 4 | 5;
    periodNumber: number;
    subject: string;
    teacherNames: string[]; // Supports multiple teachers (e.g. VAMBERTO, ADRIANA)
    teacherName: string; // Primary teacher name for backward compatibility
    rawText: string;
  }>;
  warnings: string[];
}

export interface SpecialScheduleEntry {
  teacherName: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5;
  periodNumber: number;
  type: "planejamento" | "folga";
  rawText?: string;
}

export interface ParseResult {
  classesParsed: ParsedClassSchedule[];
  detectedTeachers: string[];
  totalSlots: number;
  planningSlotsCount: number;
  dayOffSlotsCount: number;
  planningEntries: SpecialScheduleEntry[];
  dayOffEntries: SpecialScheduleEntry[];
  warnings: string[];
}

// Guess knowledge area from subject name
export function guessKnowledgeArea(subject: string): KnowledgeArea {
  const s = subject.toLowerCase();
  if (
    s.includes("mat") ||
    s.includes("geom") ||
    s.includes("álgeb") ||
    s.includes("algeb") ||
    s.includes("racioc") ||
    s.includes("estat")
  ) {
    return "Matemática";
  }
  if (
    s.includes("portug") ||
    s.includes("liter") ||
    s.includes("reda") ||
    s.includes("ingl") ||
    s.includes("espanh") ||
    s.includes("arte") ||
    (s.includes("físic") && s.includes("educ")) ||
    s.includes("ed. f") ||
    s.includes("ed. fis") ||
    s.includes("ling") ||
    s.includes("língua")
  ) {
    return "Linguagens";
  }
  if (
    s.includes("ciên") ||
    s.includes("cien") ||
    s.includes("biol") ||
    s.includes("físic") ||
    s.includes("fisic") ||
    s.includes("quím") ||
    s.includes("quim") ||
    s.includes("natureza") ||
    s.includes("laborat") ||
    s.includes("ed. digital") ||
    s.includes("digital")
  ) {
    return "Ciências da Natureza";
  }
  if (
    s.includes("hist") ||
    s.includes("geog") ||
    s.includes("filo") ||
    s.includes("socio") ||
    s.includes("human") ||
    s.includes("atual") ||
    s.includes("huma")
  ) {
    return "Ciências Humanas";
  }
  return "Ensino Religioso e Diversificada";
}

// Clean and parse cell text: e.g. "QUÍMICA\nXAVIER", "APROF HUMA\nVAMBERTO, ADRIANA"
export function parseCellText(cellValue: any): { subject: string; teacherNames: string[] } | null {
  if (cellValue === null || cellValue === undefined) return null;
  const str = String(cellValue).trim();
  if (
    !str ||
    str === "-" ||
    str === "." ||
    str.toLowerCase() === "vago" ||
    str.toLowerCase() === "livre" ||
    str.toLowerCase() === "janela"
  ) {
    return null;
  }

  // Check if cell is an interval/lunch banner
  if (
    str.toLowerCase().includes("intervalo") ||
    str.toLowerCase().includes("almoço") ||
    str.toLowerCase().includes("almoco") ||
    str.toLowerCase().includes("recreio")
  ) {
    return null;
  }

  // Multiline string: Line 1 = Subject, Line 2 = Teachers
  if (str.includes("\n")) {
    const lines = str.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length >= 2) {
      const subject = cleanSubjectName(lines[0]);
      const teachers = splitTeachers(lines.slice(1).join(", "));
      return {
        subject,
        teacherNames: teachers,
      };
    }
  }

  // Dash separator: "QUÍMICA - XAVIER" or "APROF HUMA - VAMBERTO, ADRIANA"
  const dashMatch = str.split(/\s*[-–—]\s*/);
  if (dashMatch.length === 2) {
    return {
      subject: cleanSubjectName(dashMatch[0]),
      teacherNames: splitTeachers(dashMatch[1]),
    };
  }

  // Parentheses: "QUÍMICA (XAVIER)"
  const parenMatch = str.match(/^([^(]+)\(([^)]+)\)$/);
  if (parenMatch) {
    const p1 = parenMatch[1].trim();
    const p2 = parenMatch[2].trim();
    return {
      subject: cleanSubjectName(p1),
      teacherNames: splitTeachers(p2),
    };
  }

  // Slash separator: "QUÍMICA / XAVIER"
  const slashMatch = str.split(/\s*\/\s*/);
  if (slashMatch.length === 2) {
    return {
      subject: cleanSubjectName(slashMatch[0]),
      teacherNames: splitTeachers(slashMatch[1]),
    };
  }

  // Single word or name only
  return {
    subject: cleanSubjectName(str),
    teacherNames: [],
  };
}

function splitTeachers(raw: string): string[] {
  if (!raw) return [];
  // Split by comma, semicolon or slash
  const list = raw
    .split(/[,;\/]+/)
    .map((s) => cleanTeacherName(s))
    .filter(Boolean);
  return list;
}

function cleanSubjectName(s: string): string {
  return s
    .replace(/^disc(iplina)?:?\s*/i, "")
    .replace(/^matéria:?\s*/i, "")
    .trim();
}

function cleanTeacherName(s: string): string {
  let name = s
    .replace(/^(prof\.?|profª\.?|professor\(a\)|professor|professora):?\s*/i, "")
    .replace(/^[–\-]\s*/, "")
    .trim();

  // Capitalize properly if all uppercase: "XAVIER" -> "Xavier"
  if (name.length > 2 && name === name.toUpperCase()) {
    name = name
      .split(" ")
      .map((w) => (w.length > 2 ? w.charAt(0) + w.slice(1).toLowerCase() : w))
      .join(" ");
  }

  return name;
}

// Map day string to 1-5
export function normalizeDayOfWeek(text: string): 1 | 2 | 3 | 4 | 5 | null {
  const s = text.toLowerCase().trim();
  if (s.includes("seg") || s === "1" || s.includes("mon") || s.includes("segunda")) return 1;
  if (s.includes("ter") || s === "2" || s.includes("tue") || s.includes("terça") || s.includes("terca")) return 2;
  if (s.includes("qua") || s === "3" || s.includes("wed") || s.includes("quarta")) return 3;
  if (s.includes("qui") || s === "4" || s.includes("thu") || s.includes("quinta")) return 4;
  if (s.includes("sex") || s === "5" || s.includes("fri") || s.includes("sexta")) return 5;
  return null;
}

// Map period string / time string / excel decimal to 1-7 or array of 1-7
export function normalizePeriodNumber(val: any): number | null {
  if (val === null || val === undefined) return null;

  // If number or numeric string
  if (typeof val === "number") {
    if (val >= 1 && val <= 7 && Number.isInteger(val)) {
      return val;
    }
    // Excel time fraction: 0.0 to 1.0 (portion of 24h)
    // 07:30 = 7.5 / 24 ≈ 0.3125
    // 08:20 = 8.333 / 24 ≈ 0.3472
    // 09:30 = 9.5 / 24 ≈ 0.3958
    // 10:20 = 10.333 / 24 ≈ 0.4305
    // 11:10 = 11.166 / 24 ≈ 0.4653
    // 13:20 = 13.333 / 24 ≈ 0.5555
    // 14:10 = 14.166 / 24 ≈ 0.5903
    if (val > 0 && val < 1) {
      const hours = val * 24;
      if (hours >= 7.0 && hours < 8.1) return 1;
      if (hours >= 8.1 && hours < 9.2) return 2;
      if (hours >= 9.2 && hours < 10.1) return 3;
      if (hours >= 10.1 && hours < 11.0) return 4;
      if (hours >= 11.0 && hours < 12.5) return 5;
      if (hours >= 13.0 && hours < 14.0) return 6;
      if (hours >= 14.0 && hours <= 16.0) return 7;
    }
  }

  const s = String(val).toLowerCase().trim();

  // If this is an interval/lunch row, return null
  if (
    s.includes("intervalo") ||
    s.includes("almoço") ||
    s.includes("almoco") ||
    s.includes("recreio")
  ) {
    return null;
  }

  // Exact time matches (Tempo Integral standard 7 periods):
  // 1ª: 07:30 (ou 07:00 / 07:30:00)
  if (s.includes("07:30") || s.includes("7:30") || s.includes("07:00") || s.includes("7:00")) return 1;
  // 2ª: 08:20 (ou 08:20:00)
  if (s.includes("08:20") || s.includes("8:20") || s.includes("07:50") || s.includes("7:50")) return 2;
  // 3ª: 09:30 (pós intervalo)
  if (s.includes("09:30") || s.includes("9:30") || s.includes("08:40") || s.includes("8:40")) return 3;
  // 4ª: 10:20
  if (s.includes("10:20") || s.includes("09:50") || s.includes("9:50")) return 4;
  // 5ª: 11:10
  if (s.includes("11:10") || s.includes("10:40")) return 5;
  // 6ª: 13:20 (pós almoço)
  if (s.includes("13:20") || s.includes("1:20") || s.includes("13:00") || s.includes("11:30")) return 6;
  // 7ª: 14:10
  if (s.includes("14:10") || s.includes("2:10") || s.includes("14:00") || s.includes("12:20")) return 7;

  // Ordinal text
  if (s.includes("primeira") || s.includes("1ª") || s.includes("1º") || s.includes("1a") || s === "1") return 1;
  if (s.includes("segunda") || s.includes("2ª") || s.includes("2º") || s.includes("2a") || s === "2") return 2;
  if (s.includes("terceira") || s.includes("3ª") || s.includes("3º") || s.includes("3a") || s === "3") return 3;
  if (s.includes("quarta") || s.includes("4ª") || s.includes("4º") || s.includes("4a") || s === "4") return 4;
  if (s.includes("quinta") || s.includes("5ª") || s.includes("5º") || s.includes("5a") || s === "5") return 5;
  if (s.includes("sexta") || s.includes("6ª") || s.includes("6º") || s.includes("6a") || s === "6") return 6;
  if (s.includes("sétima") || s.includes("setima") || s.includes("7ª") || s.includes("7º") || s.includes("7a") || s === "7") return 7;

  const match = s.match(/^([1-7])$/);
  if (match) {
    return parseInt(match[1], 10);
  }

  return null;
}

// Parse an entire Excel workbook
export function parseExcelWorkbook(workbook: XLSX.WorkBook): ParseResult {
  const classesParsed: ParsedClassSchedule[] = [];
  const detectedTeachersSet = new Set<string>();
  const planningEntries: SpecialScheduleEntry[] = [];
  const dayOffEntries: SpecialScheduleEntry[] = [];
  const globalWarnings: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const rawSheetName = sheetName.trim();
    const sheetLower = rawSheetName.toLowerCase();

    if (
      sheetLower.startsWith("instruç") ||
      sheetLower.startsWith("config") ||
      sheetLower.startsWith("legenda")
    ) {
      continue;
    }

    const worksheet = workbook.Sheets[sheetName];
    const data: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });

    if (!data || data.length === 0) {
      continue;
    }

    // Check if this sheet is special: Planning (Hora Atividade) or Day Off (Folga)
    const isPlanningSheet =
      sheetLower.includes("planeja") ||
      sheetLower.includes("hora-ativ") ||
      sheetLower.includes("hora ativ") ||
      sheetLower.includes("htpc");

    const isDayOffSheet =
      sheetLower.includes("folga") ||
      sheetLower.includes("dia livre") ||
      sheetLower.includes("tarde livre") ||
      sheetLower.includes("descanso");

    // Special sheets handling (planejamento ou folga)
    if (isPlanningSheet || isDayOffSheet) {
      const specialType: "planejamento" | "folga" = isPlanningSheet ? "planejamento" : "folga";

      // Check if this sheet is formatted as a Grid (Days in columns, Times in rows)
      // or as a Tabular List (Columns: Professor | Dia | Horario)
      let headerRowIndex = -1;
      const dayColumnMap: Record<number, 1 | 2 | 3 | 4 | 5> = {};

      for (let r = 0; r < Math.min(data.length, 6); r++) {
        const row = data[r];
        if (!row || !Array.isArray(row)) continue;
        let dayCount = 0;
        const tempDayMap: Record<number, 1 | 2 | 3 | 4 | 5> = {};

        for (let c = 0; c < row.length; c++) {
          const cell = String(row[c] || "");
          const day = normalizeDayOfWeek(cell);
          if (day) {
            tempDayMap[c] = day;
            dayCount++;
          }
        }

        if (dayCount >= 3) {
          headerRowIndex = r;
          Object.assign(dayColumnMap, tempDayMap);
          break;
        }
      }

      if (headerRowIndex !== -1 && Object.keys(dayColumnMap).length >= 3) {
        // Grid format: Columns are days of the week
        let sequentialPeriodFallback = 1;

        for (let r = headerRowIndex + 1; r < data.length; r++) {
          const row = data[r];
          if (!row || row.length === 0) continue;

          const rowString = row.map((c) => String(c || "")).join(" ").toLowerCase();
          if (
            rowString.includes("intervalo") ||
            rowString.includes("almoço") ||
            rowString.includes("almoco") ||
            rowString.includes("recreio")
          ) {
            continue;
          }

          const periodLabel = String(row[0] || "").toLowerCase();
          const isMorningRow = periodLabel.includes("manhã") || periodLabel.includes("manha");
          const isAfternoonRow = periodLabel.includes("tarde");

          let periodNum = normalizePeriodNumber(row[0] || periodLabel);
          if (!periodNum && !isMorningRow && !isAfternoonRow) {
            if (sequentialPeriodFallback <= 7) {
              periodNum = sequentialPeriodFallback;
            }
          }

          if (periodNum) {
            sequentialPeriodFallback = periodNum + 1;
          }

          for (const [colIdxStr, dayOfWeek] of Object.entries(dayColumnMap)) {
            const colIdx = parseInt(colIdxStr, 10);
            const cellVal = String(row[colIdx] || "").trim();
            if (!cellVal || cellVal === "-" || cellVal === "." || cellVal.toLowerCase() === "nenhum") {
              continue;
            }

            const teacherNames = splitTeachers(cellVal.replace(/\n/g, ", "));
            for (const tName of teacherNames) {
              if (!tName) continue;
              detectedTeachersSet.add(tName);

              // If specific period is specified
              if (periodNum && periodNum >= 1 && periodNum <= 7) {
                const entry: SpecialScheduleEntry = {
                  teacherName: tName,
                  dayOfWeek,
                  periodNumber: periodNum,
                  type: specialType,
                  rawText: cellVal,
                };
                if (isPlanningSheet) planningEntries.push(entry);
                else dayOffEntries.push(entry);
              } else if (isMorningRow) {
                for (let p = 1; p <= 5; p++) {
                  const entry: SpecialScheduleEntry = {
                    teacherName: tName,
                    dayOfWeek,
                    periodNumber: p,
                    type: specialType,
                    rawText: cellVal,
                  };
                  if (isPlanningSheet) planningEntries.push(entry);
                  else dayOffEntries.push(entry);
                }
              } else if (isAfternoonRow) {
                for (let p = 6; p <= 7; p++) {
                  const entry: SpecialScheduleEntry = {
                    teacherName: tName,
                    dayOfWeek,
                    periodNumber: p,
                    type: specialType,
                    rawText: cellVal,
                  };
                  if (isPlanningSheet) planningEntries.push(entry);
                  else dayOffEntries.push(entry);
                }
              }
            }
          }
        }
      } else {
        // Tabular list format: [Professor | Dia | Horario] (as shown in user spreadsheet)
        let colProf = 0;
        let colDia = 1;
        let colHorario = 2;
        let startRow = 1;

        // Detect header columns dynamically
        for (let r = 0; r < Math.min(data.length, 5); r++) {
          const row = data[r];
          if (!row || !Array.isArray(row)) continue;

          let foundProf = -1;
          let foundDia = -1;
          let foundHora = -1;

          for (let c = 0; c < row.length; c++) {
            const cellText = String(row[c] || "").toLowerCase().trim();
            if (cellText.includes("prof") || cellText.includes("docente") || cellText.includes("nome")) {
              foundProf = c;
            } else if (cellText.includes("dia") || cellText.includes("semana")) {
              foundDia = c;
            } else if (
              cellText.includes("horar") ||
              cellText.includes("hora") ||
              cellText.includes("period") ||
              cellText.includes("tempo") ||
              cellText.includes("aula") ||
              cellText.includes("turno")
            ) {
              foundHora = c;
            }
          }

          if (foundProf !== -1 || foundDia !== -1) {
            if (foundProf !== -1) colProf = foundProf;
            if (foundDia !== -1) colDia = foundDia;
            if (foundHora !== -1) colHorario = foundHora;
            startRow = r + 1;
            break;
          }
        }

        // Process data rows
        for (let r = startRow; r < data.length; r++) {
          const row = data[r];
          if (!row || row.length < 2) continue;

          const teacherRaw = String(row[colProf] || "").trim();
          const dayRaw = String(row[colDia] || "").trim();
          const periodRaw = row[colHorario] !== undefined ? row[colHorario] : "";

          if (!teacherRaw || !dayRaw) continue;

          // Skip if header row repeated
          if (
            teacherRaw.toLowerCase().includes("professor") &&
            dayRaw.toLowerCase().includes("dia")
          ) {
            continue;
          }

          const dayOfWeek = normalizeDayOfWeek(dayRaw);
          const teachers = splitTeachers(teacherRaw);

          if (dayOfWeek && teachers.length > 0) {
            const periodStr = String(periodRaw).trim().toLowerCase();
            const periodNum = normalizePeriodNumber(periodRaw);
            const isMorning = periodStr.includes("manhã") || periodStr.includes("manha");
            const isAfternoon = periodStr.includes("tarde");

            for (const t of teachers) {
              if (!t) continue;
              detectedTeachersSet.add(t);

              if (periodNum && periodNum >= 1 && periodNum <= 7) {
                const entry: SpecialScheduleEntry = {
                  teacherName: t,
                  dayOfWeek,
                  periodNumber: periodNum,
                  type: specialType,
                  rawText: String(periodRaw),
                };
                if (isPlanningSheet) planningEntries.push(entry);
                else dayOffEntries.push(entry);
              } else if (isMorning) {
                for (let p = 1; p <= 5; p++) {
                  const entry: SpecialScheduleEntry = {
                    teacherName: t,
                    dayOfWeek,
                    periodNumber: p,
                    type: specialType,
                    rawText: String(periodRaw),
                  };
                  if (isPlanningSheet) planningEntries.push(entry);
                  else dayOffEntries.push(entry);
                }
              } else if (isAfternoon) {
                for (let p = 6; p <= 7; p++) {
                  const entry: SpecialScheduleEntry = {
                    teacherName: t,
                    dayOfWeek,
                    periodNumber: p,
                    type: specialType,
                    rawText: String(periodRaw),
                  };
                  if (isPlanningSheet) planningEntries.push(entry);
                  else dayOffEntries.push(entry);
                }
              } else {
                // If no specific period is indicated, allocate all periods of the day
                for (let p = 1; p <= 7; p++) {
                  const entry: SpecialScheduleEntry = {
                    teacherName: t,
                    dayOfWeek,
                    periodNumber: p,
                    type: specialType,
                    rawText: String(periodRaw),
                  };
                  if (isPlanningSheet) planningEntries.push(entry);
                  else dayOffEntries.push(entry);
                }
              }
            }
          }
        }
      }

      continue; // Skip adding special sheets as class groups
    }

    // Standard Class Group Sheet Parsing
    const className = rawSheetName;
    const isEnsinoMedio = /médio|em|1º em|2º em|3º em|1º ano|2º ano|3º ano/i.test(className);
    const segment: "Fundamental II" | "Ensino Médio" = isEnsinoMedio ? "Ensino Médio" : "Fundamental II";

    const parsedSheet: ParsedClassSchedule = {
      sheetName: rawSheetName,
      className,
      grade: className,
      segment,
      slots: [],
      warnings: [],
    };

    // Find header row with days of week
    let headerRowIndex = -1;
    const dayColumnMap: Record<number, 1 | 2 | 3 | 4 | 5> = {};

    for (let r = 0; r < Math.min(data.length, 6); r++) {
      const row = data[r];
      let dayCount = 0;
      const tempDayMap: Record<number, 1 | 2 | 3 | 4 | 5> = {};

      for (let c = 0; c < row.length; c++) {
        const cell = String(row[c] || "");
        const day = normalizeDayOfWeek(cell);
        if (day) {
          tempDayMap[c] = day;
          dayCount++;
        }
      }

      if (dayCount >= 3) {
        headerRowIndex = r;
        Object.assign(dayColumnMap, tempDayMap);
        break;
      }
    }

    if (headerRowIndex !== -1 && Object.keys(dayColumnMap).length >= 3) {
      // Columns are days of the week!
      let sequentialPeriodFallback = 1;

      for (let r = headerRowIndex + 1; r < data.length; r++) {
        const row = data[r];
        if (!row || row.length === 0) continue;

        // Check if row is Intervalo or Almoço
        const rowString = row.map((c) => String(c || "")).join(" ").toLowerCase();
        if (
          rowString.includes("intervalo") ||
          rowString.includes("almoço") ||
          rowString.includes("almoco") ||
          rowString.includes("recreio")
        ) {
          continue; // Skip banner row
        }

        const periodStr = String(row[0] || "");
        let periodNum = normalizePeriodNumber(periodStr);

        if (!periodNum) {
          if (sequentialPeriodFallback <= 7) {
            periodNum = sequentialPeriodFallback;
          }
        }

        if (!periodNum || periodNum < 1 || periodNum > 7) continue;

        sequentialPeriodFallback = periodNum + 1;

        for (const [colIdxStr, dayOfWeek] of Object.entries(dayColumnMap)) {
          const colIdx = parseInt(colIdxStr, 10);
          const cellVal = row[colIdx];
          const parsed = parseCellText(cellVal);

          if (parsed && parsed.subject) {
            for (const t of parsed.teacherNames) {
              if (t) detectedTeachersSet.add(t);
            }

            parsedSheet.slots.push({
              dayOfWeek,
              periodNumber: periodNum,
              subject: parsed.subject,
              teacherNames: parsed.teacherNames,
              teacherName: parsed.teacherNames.join(", "),
              rawText: String(cellVal || "").trim(),
            });
          }
        }
      }
    } else {
      // Tabular list format (Dia | Aula/Horário | Disciplina | Professor)
      for (let r = 1; r < data.length; r++) {
        const row = data[r];
        if (!row || row.length < 3) continue;

        const dayStr = String(row[0] || "");
        const periodStr = String(row[1] || "");
        const subjectStr = String(row[2] || "");
        const teacherStr = String(row[3] || "");

        const dayOfWeek = normalizeDayOfWeek(dayStr);
        const periodNum = normalizePeriodNumber(periodStr);

        if (dayOfWeek && periodNum && subjectStr.trim()) {
          const teachers = splitTeachers(teacherStr);
          teachers.forEach((t) => detectedTeachersSet.add(t));

          parsedSheet.slots.push({
            dayOfWeek,
            periodNumber: periodNum,
            subject: cleanSubjectName(subjectStr),
            teacherNames: teachers,
            teacherName: teachers.join(", "),
            rawText: `${subjectStr} - ${teacherStr}`,
          });
        }
      }
    }

    if (parsedSheet.slots.length === 0) {
      parsedSheet.warnings.push("Nenhuma aula foi detectada com a estrutura padrão.");
    }

    classesParsed.push(parsedSheet);
  }

  const totalSlots = classesParsed.reduce((acc, c) => acc + c.slots.length, 0);

  if (classesParsed.length === 0) {
    globalWarnings.push("Nenhuma aba de turma com dados válidos foi encontrada na planilha.");
  }

  return {
    classesParsed,
    detectedTeachers: Array.from(detectedTeachersSet).filter(Boolean),
    totalSlots,
    planningSlotsCount: planningEntries.length,
    dayOffSlotsCount: dayOffEntries.length,
    planningEntries,
    dayOffEntries,
    warnings: globalWarnings,
  };
}

// Generate ready-to-use template Excel workbook (.xlsx) exactly matching the user's school format
export function generateSchoolTemplateWorkbook(): Uint8Array {
  const wb = XLSX.utils.book_new();

  // Tab names matching the user's setup: 1A, 1B, 2A, 2B, 2C, 3A, 3B
  const classNames = ["1A", "1B", "2A", "2B", "2C", "3A", "3B"];

  // 1. Add Class Sheets
  for (const cName of classNames) {
    const wsData = [
      ["HORÁRIO", "Segunda", "Terça", "Quarta", "Quinta", "Sexta"],
      ["07:30", "QUÍMICA\nXAVIER", "ARTES\nMAYCON", "ED. FISICA\nDEYSE", "REC. APR. PORTUGUES\nTHAYNNAH", "FISICA\nGEILSON"],
      ["08:20", "QUÍMICA\nXAVIER", "INGLÊS\nHENRIQUE", "ED. FISICA\nDEYSE", "REC. APR. MATEMATICA\nLANE", "FISICA\nGEILSON"],
      ["INTERVALO (09:10 às 09:30)", "", "", "", "", ""],
      ["09:30", "SOCIOLOGIA\nDANIEL", "APROF HUMA\nVAMBERTO, ADRIANA", "", "SOCIOLOGIA\nDANIEL", "INGLÊS\nHENRIQUE"],
      ["10:20", "ED. DIGITAL\nGEILSON", "APROF HUMA\nVAMBERTO, ADRIANA", "GEOGRAFIA\nADRIANA", "GEOGRAFIA\nADRIANA", "APROF LING\nLEONARDO, MAYCON, THAYNNAH"],
      ["11:10", "APROF HUMA\nVAMBERTO, ADRIANA", "APROF LING\nLEONARDO, MAYCON, THAYNNAH", "PORTUGUES\nANTONIA", "", "APROF LING\nLEONARDO, MAYCON, THAYNNAH"],
      ["ALMOÇO (12:00 às 13:20)", "", "", "", "", ""],
      ["13:20", "MATEMATICA\nFELIPE", "PORTUGUES\nANTONIA", "BIOLOGIA\nBRUNNA", "HISTORIA\nVAMBERTO", "MATEMATICA\nFELIPE"],
      ["14:10", "MATEMATICA\nFELIPE", "PORTUGUES\nANTONIA", "BIOLOGIA\nBRUNNA", "HISTORIA\nVAMBERTO", "ESPANHOL\nLEONARDO"],
    ];

    const ws = XLSX.utils.aoa_to_sheet(wsData);
    XLSX.utils.book_append_sheet(wb, ws, cName);
  }

  // 2. Add 'planejamento' Tabular Sheet (Lowercase name, Professor | Dia | Horario)
  const planningData = [
    ["Professor", "Dia", "Horario"],
    ["Antonia", "Segunda", "07:30"],
    ["Antonia", "Segunda", "08:20"],
    ["Antonia", "Segunda", "09:30"],
    ["Antonia", "Quinta", "07:30"],
    ["Antonia", "Quinta", "08:20"],
    ["Antonia", "Quinta", "09:30"],
    ["Antonia", "Quinta", "10:20"],
    ["Antonia", "Quinta", "11:10"],
    ["Deyse", "Quinta", "07:30"],
    ["Deyse", "Quinta", "08:20"],
    ["Deyse", "Quinta", "09:30"],
    ["Leonardo", "Quinta", "07:30"],
    ["Leonardo", "Quinta", "08:20"],
    ["Leonardo", "Quinta", "09:30"],
    ["Leonardo", "Quinta", "10:20"],
    ["Leonardo", "Quinta", "11:10"],
    ["Maycon", "Quinta", "07:30"],
    ["Maycon", "Quinta", "08:20"],
    ["Maycon", "Quinta", "09:30"],
    ["Maycon", "Quinta", "10:20"],
    ["Maycon", "Quinta", "11:10"],
    ["Henrique", "Quinta", "07:30"],
    ["Henrique", "Quinta", "08:20"],
    ["Henrique", "Quinta", "09:30"],
    ["Xavier", "Terça", "07:30"],
    ["Xavier", "Terça", "08:20"],
    ["Brunna", "Terça", "09:30"],
    ["Brunna", "Terça", "10:20"],
  ];
  const wsPlanning = XLSX.utils.aoa_to_sheet(planningData);
  XLSX.utils.book_append_sheet(wb, wsPlanning, "planejamento");

  // 3. Add 'folga' Tabular Sheet (Lowercase name, Professor | Dia | Horario)
  const dayOffData = [
    ["Professor", "Dia", "Horario"],
    ["Maycon", "Sexta", "13:20"],
    ["Maycon", "Sexta", "14:10"],
    ["Deyse", "Sexta", "13:20"],
    ["Deyse", "Sexta", "14:10"],
    ["Thaynnah", "Sexta", "13:20"],
    ["Thaynnah", "Sexta", "14:10"],
    ["Henrique", "Sexta", "13:20"],
    ["Henrique", "Sexta", "14:10"],
    ["Lane", "Sexta", "13:20"],
    ["Lane", "Sexta", "14:10"],
    ["Geilson", "Sexta", "13:20"],
    ["Geilson", "Sexta", "14:10"],
    ["Xavier", "Quarta", "13:20"],
    ["Xavier", "Quarta", "14:10"],
    ["Brunna", "Quarta", "13:20"],
    ["Brunna", "Quarta", "14:10"],
    ["Felipe", "Quarta", "13:20"],
    ["Felipe", "Quarta", "14:10"],
    ["Antonia", "Quarta", "13:20"],
    ["Antonia", "Quarta", "14:10"],
    ["Vamberto", "Terça", "13:20"],
    ["Vamberto", "Terça", "14:10"],
    ["Daniel", "Terça", "13:20"],
    ["Daniel", "Terça", "14:10"],
  ];
  const wsDayOff = XLSX.utils.aoa_to_sheet(dayOffData);
  XLSX.utils.book_append_sheet(wb, wsDayOff, "folga");

  const excelBuffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Uint8Array(excelBuffer);
}

// Convert parsed result into application state entities
export function applyParsedScheduleToAppData(
  parseResult: ParseResult,
  existingTeachers: Teacher[],
  existingClasses: ClassGroup[],
  overwriteAll: boolean = true
): {
  updatedTeachers: Teacher[];
  updatedClasses: ClassGroup[];
} {
  const updatedClasses: ClassGroup[] = [];
  const classIdMap = new Map<string, string>();

  // 1. Build or reuse Class Groups
  for (const parsedClass of parseResult.classesParsed) {
    const existing = overwriteAll
      ? undefined
      : existingClasses.find(
          (c) => c.name.toLowerCase() === parsedClass.className.toLowerCase()
        );

    const classId = existing
      ? existing.id
      : `c-${parsedClass.className.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now().toString(36)}`;

    classIdMap.set(parsedClass.className.toLowerCase(), classId);

    if (existing) {
      updatedClasses.push(existing);
    } else {
      updatedClasses.push({
        id: classId,
        name: parsedClass.className,
        grade: parsedClass.grade || parsedClass.className,
        segment: parsedClass.segment || "Ensino Médio",
        shift: "manha",
        room: `Sala ${updatedClasses.length + 101}`,
        studentsCount: 32,
      });
    }
  }

  // If not overwriting all, keep classes that were not in spreadsheet
  if (!overwriteAll) {
    for (const ec of existingClasses) {
      if (!updatedClasses.some((c) => c.id === ec.id)) {
        updatedClasses.push(ec);
      }
    }
  }

  // 2. Build Teachers
  const teacherMap = new Map<string, Teacher>();

  // If not overwriting, keep existing teachers
  if (!overwriteAll) {
    for (const t of existingTeachers) {
      teacherMap.set(t.name.toLowerCase().trim(), {
        ...t,
        schedule: [],
      });
    }
  }

  // Ensure all detected teachers in the parsed file exist
  for (const tName of parseResult.detectedTeachers) {
    const clean = tName.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();

    // Check if we can reuse an existing teacher's profile/contact info
    let matchedExisting: Teacher | undefined;
    for (const teacher of existingTeachers) {
      const existingLower = teacher.name.toLowerCase().trim();
      if (
        existingLower === lower ||
        existingLower.includes(lower) ||
        lower.includes(existingLower)
      ) {
        matchedExisting = teacher;
        break;
      }
    }

    const firstSubject =
      parseResult.classesParsed
        .flatMap((c) => c.slots)
        .find((s) => s.teacherNames.some((tn) => tn.toLowerCase() === lower))?.subject || "Geral";

    if (matchedExisting && !overwriteAll) {
      teacherMap.set(lower, {
        ...matchedExisting,
        schedule: [],
      });
    } else if (matchedExisting && overwriteAll) {
      // Reuse id & contact if available, reset schedule
      teacherMap.set(lower, {
        ...matchedExisting,
        mainSubject: firstSubject || matchedExisting.mainSubject,
        knowledgeArea: guessKnowledgeArea(firstSubject || matchedExisting.mainSubject),
        schedule: [],
      });
    } else {
      const newTeacherId = `t-${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 4)}`;

      const newTeacher: Teacher = {
        id: newTeacherId,
        name: clean.startsWith("Prof") ? clean : `Prof. ${clean}`,
        email: `${clean.toLowerCase().replace(/[^a-z0-9]/g, ".")}@escola.edu.br`,
        phone: "(11) 9" + Math.floor(10000000 + Math.random() * 90000000),
        mainSubject: firstSubject,
        secondarySubjects: [],
        knowledgeArea: guessKnowledgeArea(firstSubject),
        shift: "manha",
        weeklyHours: 35,
        substitutionsThisMonth: 0,
        substitutionsTotal: 0,
        bankHoursBalance: 0,
        status: "ativo",
        schedule: [],
      };
      teacherMap.set(lower, newTeacher);
    }
  }

  // 3. Assign schedule slots to every teacher involved in each classroom slot (support co-teaching)
  for (const parsedClass of parseResult.classesParsed) {
    const classId = classIdMap.get(parsedClass.className.toLowerCase()) || "";

    for (const slot of parsedClass.slots) {
      if (slot.teacherNames.length === 0) continue;

      for (const tName of slot.teacherNames) {
        const tLower = tName.toLowerCase().trim();
        let targetTeacher: Teacher | undefined;

        for (const [key, t] of teacherMap.entries()) {
          if (key === tLower || t.name.toLowerCase().includes(tLower) || tLower.includes(key)) {
            targetTeacher = t;
            break;
          }
        }

        if (targetTeacher) {
          targetTeacher.schedule = targetTeacher.schedule.filter(
            (s) => !(s.dayOfWeek === slot.dayOfWeek && s.periodNumber === slot.periodNumber)
          );

          targetTeacher.schedule.push({
            dayOfWeek: slot.dayOfWeek,
            periodNumber: slot.periodNumber,
            classGroupId: classId,
            classGroupName: parsedClass.className,
            subject: slot.subject,
            activityType: "aula",
            isFreeWindow: false,
            isPlanning: false,
            isDayOff: false,
          });
        }
      }
    }
  }

  // Helper matcher for special entries
  const matchesTeacher = (entryName: string, teacher: Teacher): boolean => {
    const e = entryName.toLowerCase().trim();
    const t = teacher.name.toLowerCase().trim();
    return e === t || t.includes(e) || e.includes(t);
  };

  // 4. Fill in Free Windows, Planning, or Day Off for all 5 days x 7 periods for each teacher
  const allTeachers: Teacher[] = Array.from(teacherMap.values()).map((teacher) => {
    const fullSchedule: TeacherScheduleSlot[] = [];

    for (let day = 1 as 1 | 2 | 3 | 4 | 5; day <= 5; day++) {
      for (let period = 1; period <= 7; period++) {
        const existingSlot = teacher.schedule.find(
          (s) => s.dayOfWeek === day && s.periodNumber === period
        );

        if (existingSlot && existingSlot.classGroupId) {
          fullSchedule.push({
            ...existingSlot,
            activityType: "aula",
            isFreeWindow: false,
            isPlanning: false,
            isDayOff: false,
          });
        } else {
          // Check if teacher is in Day Off (Folga)
          const hasDayOff = parseResult.dayOffEntries.some(
            (entry) =>
              entry.dayOfWeek === day &&
              entry.periodNumber === period &&
              matchesTeacher(entry.teacherName, teacher)
          );

          if (hasDayOff) {
            fullSchedule.push({
              dayOfWeek: day,
              periodNumber: period,
              activityType: "folga",
              isDayOff: true,
              isFreeWindow: false,
              isPlanning: false,
            });
            continue;
          }

          // Check if teacher is in Planning (Hora-Atividade)
          const hasPlanning = parseResult.planningEntries.some(
            (entry) =>
              entry.dayOfWeek === day &&
              entry.periodNumber === period &&
              matchesTeacher(entry.teacherName, teacher)
          );

          if (hasPlanning) {
            fullSchedule.push({
              dayOfWeek: day,
              periodNumber: period,
              activityType: "planejamento",
              isPlanning: true,
              isFreeWindow: false,
              isDayOff: false,
            });
            continue;
          }

          // Completely free window (Janela Livre)
          fullSchedule.push({
            dayOfWeek: day,
            periodNumber: period,
            activityType: "janela_livre",
            isFreeWindow: true,
            isPlanning: false,
            isDayOff: false,
          });
        }
      }
    }

    const assignedCount = fullSchedule.filter((s) => s.classGroupId).length;

    return {
      ...teacher,
      schedule: fullSchedule,
      weeklyHours: assignedCount,
    };
  });

  return {
    updatedTeachers: allTeachers,
    updatedClasses,
  };
}
