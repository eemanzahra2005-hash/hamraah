// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  BatteryService,
  MechanicProblem,
  ServiceCode,
  TyreProblem,
  WarningSeverity,
} from '../common/enums';

// A Hamraah service the customer can book for a light, with the booking
// form's details already chosen (e.g. MECHANIC + problem OVERHEATING)
export interface ServiceSuggestion {
  code: ServiceCode;
  details: Record<string, string>;
}

// One entry of backend/data/warning-lights.json
export interface WarningLightInfo {
  key: string; // e.g. COOLANT_TEMPERATURE (also the icon key in the UI)
  name: string;
  aliases: string[];
  severity: WarningSeverity;
  meaning: string;
  whatToDo: string[];
  service: ServiceSuggestion | null; // null = nothing to book (seat belt)
}

interface CatalogueFile {
  // Day 12B: class names of the trained model that are NOT warning lights.
  // The Roboflow dataset also labels the digits 0-9 of the speedometer and
  // the odometer; a "7" must never reach the customer as a light.
  ignoredClasses?: string[];
  lights: WarningLightInfo[];
  unknown: WarningLightInfo;
}

// backend/data (from src/warning-lights or dist/warning-lights)
export const WARNING_LIGHTS_FILE = path.join(
  __dirname,
  '..',
  '..',
  'data',
  'warning-lights.json',
);

// Worst first: used to sort the lights and pick the scan's severity
export const SEVERITY_RANK: Record<WarningSeverity, number> = {
  [WarningSeverity.STOP_NOW]: 3,
  [WarningSeverity.SERVICE_SOON]: 2,
  [WarningSeverity.INFO]: 1,
};

// "Low_Tire-Pressure" / "lowTirePressure" -> "low tire pressure"
export function normaliseClassName(name: string): string {
  return name
    .replace(/([a-z])([A-Z])/g, '$1 $2') // camelCase -> two words
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const isOneOf = (values: object, value: unknown) =>
  (Object.values(values) as unknown[]).includes(value);

// Checked at START-UP for every entry of the JSON file: a typo stops the
// app with a clear message, instead of breaking a customer's scan later
export function checkWarningLight(light: WarningLightInfo): void {
  const where = `data/warning-lights.json (${light?.key ?? '?'})`;
  if (!light?.key || !light.name || !light.meaning) {
    throw new Error(`${where}: key, name and meaning are required`);
  }
  if (!isOneOf(WarningSeverity, light.severity)) {
    throw new Error(`${where}: unknown severity "${light.severity}"`);
  }
  if (!Array.isArray(light.whatToDo) || !Array.isArray(light.aliases)) {
    throw new Error(`${where}: whatToDo and aliases must be lists`);
  }
  if (light.service === null) return;
  const { code, details } = light.service ?? {};
  if (!isOneOf(ServiceCode, code) || typeof details !== 'object') {
    throw new Error(`${where}: unknown service "${code}"`);
  }
  // The prefilled booking details must be values the booking DTOs accept
  const valid =
    (code === ServiceCode.MECHANIC &&
      isOneOf(MechanicProblem, details.problem)) ||
    (code === ServiceCode.TYRE && isOneOf(TyreProblem, details.problem)) ||
    (code === ServiceCode.BATTERY &&
      isOneOf(BatteryService, details.batteryService)) ||
    code === ServiceCode.FUEL ||
    code === ServiceCode.TOWING;
  if (!valid) {
    throw new Error(`${where}: wrong booking details for ${code}`);
  }
}

// Day 12: the "knowledge" about warning lights. It is DATA, not code: the
// meanings live in backend/data/warning-lights.json (read once with fs,
// like the seed files), so a mechanic could correct a text without
// touching TypeScript.
@Injectable()
export class WarningLightCatalogue {
  private readonly lights: WarningLightInfo[];
  readonly unknown: WarningLightInfo;
  // alias -> light, e.g. "low tire pressure" -> TYRE_PRESSURE
  private readonly aliases: { alias: string; light: WarningLightInfo }[];
  // Day 12B: normalised class names that are dropped (the digits 0-9).
  // A Set: "is this name in it?" is one quick lookup.
  private readonly ignored: Set<string>;

  constructor() {
    const file = JSON.parse(
      fs.readFileSync(WARNING_LIGHTS_FILE, 'utf-8'),
    ) as CatalogueFile;
    file.lights.forEach(checkWarningLight);
    checkWarningLight(file.unknown);
    const ignored = file.ignoredClasses ?? [];
    if (
      !Array.isArray(ignored) ||
      !ignored.every((name) => typeof name === 'string')
    ) {
      throw new Error(
        'data/warning-lights.json: ignoredClasses must be a list of class names',
      );
    }
    this.ignored = new Set(ignored.map(normaliseClassName));
    this.lights = file.lights;
    this.unknown = file.unknown;
    this.aliases = this.lights.flatMap((light) =>
      [light.key, ...light.aliases].map((alias) => ({
        alias: normaliseClassName(alias),
        light,
      })),
    );
  }

  all(): WarningLightInfo[] {
    return this.lights;
  }

  // Day 12B: true for a class the customer must never see (e.g. "3")
  isIgnored(className: string): boolean {
    return this.ignored.has(normaliseClassName(className));
  }

  // The model's class name -> our light. The class names depend on the
  // Roboflow dataset ("SRS-Airbag", "Low Tire Pressure Warning Light"...),
  // so we look for our aliases INSIDE the name as whole words, and the
  // LONGEST match wins: "Engine Overheating" matches "engine" (check
  // engine) and "engine overheating" (temperature) -> temperature.
  match(className: string): WarningLightInfo | null {
    const padded = ` ${normaliseClassName(className)} `;
    let best: { alias: string; light: WarningLightInfo } | null = null;
    for (const entry of this.aliases) {
      if (
        padded.includes(` ${entry.alias} `) &&
        entry.alias.length > (best?.alias.length ?? 0)
      ) {
        best = entry;
      }
    }
    return best?.light ?? null;
  }
}
