interface EntryLike {
  startDate: Date | string;
  endDate: Date | string;
  severity: string;
}

interface ParticipantLike {
  id: string;
  unavailableEntries: EntryLike[];
}

export interface HourSlot {
  total: number;
  hard: number;
  soft: number;
}

export interface DayHeatmap {
  /** Weighted unavailability: sum of (hours_blocked / 24) per participant */
  total: number;
  hard: number;
  soft: number;
  /** Number of unique participants with any unavailability on this day */
  people: number;
  hardPeople: number;
  softPeople: number;
  /** Per-hour breakdown: 24 entries (index 0 = 00:00–01:00 … index 23 = 23:00–00:00) */
  hours: HourSlot[];
}

/**
 * For a given entry and calendar day, return which hours (0-23) are overlapped.
 */
function getOverlappingHours(
  entryStart: Date,
  entryEnd: Date,
  dayKey: string
): number[] {
  const year = +dayKey.slice(0, 4);
  const month = +dayKey.slice(5, 7) - 1;
  const day = +dayKey.slice(8, 10);

  const entryStartMs = entryStart.getTime();
  const entryEndMs = entryEnd.getTime();
  const result: number[] = [];

  for (let h = 0; h < 24; h++) {
    const hourStart = Date.UTC(year, month, day, h, 0, 0, 0);
    const hourEnd = hourStart + 60 * 60 * 1000;
    if (entryStartMs < hourEnd && entryEndMs > hourStart) {
      result.push(h);
    }
  }
  return result;
}

export function buildHeatmap(participants: ParticipantLike[]) {
  // Per day → per hour → Set of participant IDs
  const hourSets: Record<
    string,
    { all: Set<string>[]; hard: Set<string>[]; soft: Set<string>[] }
  > = {};

  function ensureDay(key: string) {
    if (!hourSets[key]) {
      hourSets[key] = {
        all: Array.from({ length: 24 }, () => new Set()),
        hard: Array.from({ length: 24 }, () => new Set()),
        soft: Array.from({ length: 24 }, () => new Set()),
      };
    }
  }

  for (const p of participants) {
    for (const entry of p.unavailableEntries) {
      const start = new Date(entry.startDate);
      const end = new Date(entry.endDate);

      // Walk each calendar day the entry touches
      const dayStart = new Date(start);
      dayStart.setUTCHours(0, 0, 0, 0);
      const dayEnd = new Date(end);
      dayEnd.setUTCHours(0, 0, 0, 0);

      const current = new Date(dayStart);
      while (current <= dayEnd) {
        const key = current.toISOString().split("T")[0];
        ensureDay(key);

        const overlapping = getOverlappingHours(start, end, key);
        for (const h of overlapping) {
          hourSets[key].all[h].add(p.id);
          if (entry.severity === "hard") {
            hourSets[key].hard[h].add(p.id);
          } else {
            hourSets[key].soft[h].add(p.id);
          }
        }

        current.setUTCDate(current.getUTCDate() + 1);
      }
    }
  }

  const heatmap: Record<string, DayHeatmap> = {};

  for (const [key, sets] of Object.entries(hourSets)) {
    const hours: HourSlot[] = [];
    const allPeople = new Set<string>();
    const hardPeople = new Set<string>();
    const softPeople = new Set<string>();
    let totalWeight = 0;
    let hardWeight = 0;
    let softWeight = 0;

    for (let h = 0; h < 24; h++) {
      const total = sets.all[h].size;
      const hard = sets.hard[h].size;
      const soft = sets.soft[h].size;
      hours.push({ total, hard, soft });

      // Accumulate per-participant weighted contribution (each hour = 1/24)
      for (const pid of sets.all[h]) {
        allPeople.add(pid);
        totalWeight += 1 / 24;
      }
      for (const pid of sets.hard[h]) {
        hardPeople.add(pid);
        hardWeight += 1 / 24;
      }
      for (const pid of sets.soft[h]) {
        softPeople.add(pid);
        softWeight += 1 / 24;
      }
    }

    heatmap[key] = {
      total: Math.round(totalWeight * 100) / 100,
      hard: Math.round(hardWeight * 100) / 100,
      soft: Math.round(softWeight * 100) / 100,
      people: allPeople.size,
      hardPeople: hardPeople.size,
      softPeople: softPeople.size,
      hours,
    };
  }

  return heatmap;
}
