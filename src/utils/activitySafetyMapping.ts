import {
  ActivitySection,
  Worker,
  SafetyChecklistItem,
  SafetyCheckStatus,
} from './dmrLogic';

export interface ActivitySafetyRule {
  idPrefix: string;
  category: SafetyChecklistItem['category'];
  title: string;
  matchPattern: RegExp;
  requiredPpe: string[];
  safetyChecks: string[];
  defaultRemarks: string;
  areaFallback: string;
}

export const ACTIVITY_SAFETY_RULES: ActivitySafetyRule[] = [
  {
    idPrefix: 'auto-gondola',
    category: 'Working at Heights & Gondola',
    title: 'Gondola & Suspended Platform Pre-Op Check, Independent Lifeline & Harness',
    matchPattern: /gondola|suspended|sky climber|bmu|swing stage/i,
    requiredPpe: [
      'Full Body Harness (Dual Lanyard)',
      '16mm Independent Lifeline Rope Grab',
      'Safety Helmet with Chin Strap',
      'Anti-Slip Steel-Toe Boots',
      'High-Visibility Vest',
    ],
    safetyChecks: [
      'Gondola daily pre-operation checklist signed by certified operator',
      'Dual lanyards attached to independent vertical lifeline (not gondola structure)',
      'Emergency descent lever, secondary wire rope & anti-tilt safety lock operational',
      'Working load limit (WLL 500kg max) and warning signage clearly displayed',
    ],
    defaultRemarks:
      'Gondola hoist motors and anti-tilt wire locks tested; all suspended platform workers tied off to independent vertical lifelines with chin straps secured.',
    areaFallback: 'Exterior Elevation Suspended Gondola Station',
  },
  {
    idPrefix: 'auto-hotwork',
    category: 'Hot Works & Electrical',
    title: 'Hot Work Permit, Spark Catcher & 10lbs ABC Fire Extinguisher Standby',
    matchPattern: /weld|hot work|torch|spark|burning/i,
    requiredPpe: [
      'Welding Shield (Auto-Darkening Shade 10-12)',
      'Leather Welding Gauntlets & Apron',
      'Fire Retardant Long Sleeves',
      'Portable 10lbs ABC Dry Chemical Extinguisher',
    ],
    safetyChecks: [
      'Hot work permit approved and posted at designated work area',
      'Combustible materials removed or shielded within 10-meter radius',
      'Fire blanket deployed to catch molten slag & sparks from falling below',
      'Dedicated fire watch person assigned with fully charged 10lbs ABC extinguisher',
    ],
    defaultRemarks:
      'Hot work permit active; welding screen and 10lbs ABC fire extinguisher positioned within 3m; spark containment blanket secured.',
    areaFallback: 'Hot Work & Metal Joining Station',
  },
  {
    idPrefix: 'auto-grinding',
    category: 'Hot Works & Electrical',
    title: 'Portable Power Tools, Grinder Wheel Guard & Elevated Extension Cables',
    matchPattern: /grind|fabricarion|fabrication|power tool|cutting|metal saw/i,
    requiredPpe: [
      'Full Face Impact Shield (ANSI Z87.1)',
      'Safety Impact Goggles',
      'Heavy-Duty Leather Handling Gloves',
      'Ear Muffs / Noise Reduction Plugs',
    ],
    safetyChecks: [
      'Angle grinder fitted with rigid manufacturer wheel safety guard',
      'Grinding disc rated RPM matches or exceeds tool no-load RPM without cracks',
      'Industrial heavy-duty 3-prong extension cords elevated off wet walkways',
      'Power tools inspected with valid monthly color-coded electrical tag',
    ],
    defaultRemarks:
      'All grinders fitted with wheel guards; industrial extension cords elevated off wet surfaces; face shields worn during cutting.',
    areaFallback: 'ACP Cutting & Fabrication Station',
  },
  {
    idPrefix: 'auto-heights',
    category: 'Working at Heights & Gondola',
    title: 'Perimeter Edge Fall Protection & 100% Dual-Lanyard Tie-Off Compliance',
    matchPattern: /cladding|interior flashing|flashing|elevation|leading edge|33rd|34th/i,
    requiredPpe: [
      'Full Body Harness (EN 361)',
      'Double Lanyard with Shock Absorber',
      'Static Lifeline Anchor Strop (5,000 lbs)',
      'Hard Hat with Chin Strap Fastened',
      'Cut-Resistant Sheet Handling Gloves',
    ],
    safetyChecks: [
      '100% tie-off enforced for all workers within 2 meters of slab open edge',
      'Lifeline anchored to certified structural beam or approved anchorage eye',
      'Leading edge safety barricades or high-visibility caution bunting erected',
      'No loose tools on perimeter slab; tool lanyards attached to prevent drop hazards',
    ],
    defaultRemarks:
      '100% tie-off compliance observed for personnel working near leading edges; static lifelines verified; tool lanyards secured.',
    areaFallback: 'Perimeter & Interior Flashing Work Zone',
  },
  {
    idPrefix: 'auto-curtainwall',
    category: 'Working at Heights & Gondola',
    title: 'Curtain Wall Backpan Rigging, Glass Lifter & Drop Zone Barricade',
    matchPattern: /curtain wall|backpan|glass|unitized|panel installation|qrt/i,
    requiredPpe: [
      'Heavy-Grip Cut-Proof Gloves (Level 5)',
      'Full Face Safety Glasses',
      'Safety Shoes with Puncture-Proof Midsole',
      'High-Visibility Drop-Zone Marshall Vest',
    ],
    safetyChecks: [
      'Glass suction cups / vacuum lifter pressure gauges verified before hoist',
      'Taglines attached to guide panels and prevent wind swing during installation',
      'Ground-level drop zone barricaded with caution tape and dedicated spotter',
      'Backpan brackets torqued to engineer specifications without sharp burrs',
    ],
    defaultRemarks:
      'Curtain wall panel lifting perimeter barricaded below; vacuum suction cups tested; installers tied off with taglines controlling swing.',
    areaFallback: 'Curtain Wall & Backpan Zone',
  },
  {
    idPrefix: 'auto-sealant',
    category: 'Housekeeping & Material Storage',
    title: 'Silicone Sealant Application, Chemical SDS & Respiratory / Glove PPE',
    matchPattern: /sealant|silicone|caulking|chemical|punchlist/i,
    requiredPpe: [
      'Nitrile Chemical Resistant Gloves',
      'Half-Face Organic Vapor / Dust Respirator',
      'Safety Goggles / Splash Protection',
      'Chemical Waste Disposal Container',
    ],
    safetyChecks: [
      'Safety Data Sheet (SDS) for silicone weather sealant accessible on site',
      'Applicators wearing nitrile gloves to prevent dermal contact and skin sensitization',
      'Adequate cross-ventilation maintained in recessed interior flashing areas',
      'Empty sealant sausage foil tubes collected and disposed in designated hazardous bin',
    ],
    defaultRemarks:
      'Applicators equipped with nitrile gloves and safety glasses; sealant cartridges stored in ventilated container; waste bin provided.',
    areaFallback: 'Sealant Application & Punchlist Area',
  },
  {
    idPrefix: 'auto-warehouse',
    category: 'Housekeeping & Material Storage',
    title: 'Warehouse Material Storage, Tool Distribution & A-Frame Stacking',
    matchPattern: /warehouse|tools & materials|distribution|storage|inventory/i,
    requiredPpe: [
      'Cut-Resistant Gloves',
      'Steel-Toe Safety Boots',
      'High-Vis Vest',
      'Dust Mask for Dry Storage',
    ],
    safetyChecks: [
      'ACP composite panels stacked on padded A-frames with securing safety straps',
      'Warehouse aisles and emergency egress pathways clear of tripping hazards',
      'Power tools inspected, serials logged, and batteries charged on fire-safe surface',
      'PPE replenishment inventory and replacement safety gear readily available',
    ],
    defaultRemarks:
      'ACP panels stacked safely on padded A-frames; tool inspection tags up to date; warehouse aisles clear of obstruction.',
    areaFallback: 'Warehouse & Logistics Distribution Zone',
  },
  {
    idPrefix: 'auto-workplace-inspection',
    category: 'PPE & Personnel',
    title: 'Site-Wide 5-Point Mandatory PPE Compliance & Emergency Access',
    matchPattern: /inspection|daily workplace|safety officer/i,
    requiredPpe: [
      '5-Point Mandatory Site PPE',
      'First-Aid Kit with Trauma Bandages',
      'Emergency Response Contact Directory',
      'DOLE OSH Daily Inspection Log',
    ],
    safetyChecks: [
      'All on-site workers wearing approved hard hat, high-vis vest, boots, glasses & ID',
      'First aid stations stocked with Warehouseman and Safety Officer Alex',
      'Stairwell access and emergency evacuation routes free of materials or scrap',
      'DOLE OSH Rule 1050 compliance verified across all active work groups',
    ],
    defaultRemarks:
      '17 of 17 active personnel equipped with complete mandatory PPE; emergency stairwell access clear of debris.',
    areaFallback: 'Site-Wide Workplace & Access Corridors',
  },
  {
    idPrefix: 'auto-supervision',
    category: 'Fire & Emergency Preparedness',
    title: 'Pre-Start Toolbox Meeting (TBM) & Site Supervision Safety Oversight',
    matchPattern: /supervision|supervisor|project in charge/i,
    requiredPpe: [
      'Supervisor & Officer Identification',
      'Daily TBM Sign-In Register',
      'Two-Way UHF Site Radio',
      'Emergency Action Plan Card',
    ],
    safetyChecks: [
      'Daily 07:00 AM Toolbox Meeting conducted covering weather and high-risk tasks',
      'Supervisors verifying valid permits before giving work go-ahead',
      'Worker health and hydration assessed before high-elevation deployments',
      'Clear chain of command established for emergency work stoppage',
    ],
    defaultRemarks:
      'Pre-task safety talk conducted at 07:00 AM; risk assessment communicated; emergency contact numbers verified.',
    areaFallback: 'Main Site Assembly & Office',
  },
  {
    idPrefix: 'auto-scaffolding',
    category: 'Working at Heights & Gondola',
    title: 'Mobile Scaffolding Green Scafftag, Outriggers & Guardrails Check',
    matchPattern: /scaffold|staging|tower|tubular/i,
    requiredPpe: [
      'Full Body Harness',
      'Safety Helmet with Chin Strap',
      'Green Scafftag Inspection Tag',
      'Wheel Brake Locks & Outriggers',
    ],
    safetyChecks: [
      'Scaffold erected on level, sound ground with base plates and sole boards',
      'Top rail (1.0m), mid rail (0.5m) and toe board (15cm) installed on all working sides',
      'Outriggers fully extended and castor wheel brakes locked during work',
      'Valid Green Scafftag signed by DOLE accredited scaffold inspector',
    ],
    defaultRemarks:
      'Mobile towers locked with outriggers deployed and green inspection tag updated; guardrails and toe boards verified.',
    areaFallback: 'Podium & Mobile Scaffolding Work Area',
  },
];

/**
 * Matches an activity title / notes to applicable safety inspection rules.
 */
export function findMatchingSafetyRules(
  activity: ActivitySection
): ActivitySafetyRule[] {
  const combinedText = `${activity.title} ${activity.locationOrNote || ''}`.trim();
  const matched = ACTIVITY_SAFETY_RULES.filter((rule) =>
    rule.matchPattern.test(combinedText)
  );

  // If no specific keyword matched, default to general PPE & Height / Access protection
  if (matched.length === 0) {
    return [
      {
        idPrefix: `auto-gen-${activity.code.toLowerCase()}`,
        category: 'PPE & Personnel',
        title: `Mandatory PPE & Safe Work Procedure for Activity ${activity.code}`,
        matchPattern: /.*/,
        requiredPpe: [
          'Hard Hat with Chin Strap',
          'High-Visibility Vest',
          'Steel-Toe Safety Boots',
          'Safety Glasses',
          'Task-Appropriate Gloves',
        ],
        safetyChecks: [
          'Workers briefed on task-specific hazards before commencing',
          'Appropriate task PPE inspected for damage or excessive wear',
          'Work area inspected for slip, trip, or falling object hazards',
        ],
        defaultRemarks: `Workers equipped with required PPE for Activity ${activity.code}; task procedures aligned with site safety standards.`,
        areaFallback: activity.locationOrNote || `Activity ${activity.code} Work Area`,
      },
    ];
  }

  return matched;
}

/**
 * Derives a SafetyChecklistItem from an ActivitySection and assigned workers.
 */
export function deriveSafetyItemFromActivity(
  activity: ActivitySection,
  workers: Worker[],
  ruleIndex = 0
): SafetyChecklistItem {
  const rules = findMatchingSafetyRules(activity);
  const rule = rules[ruleIndex % rules.length];

  const assignedWorkers = workers
    .filter((w) => w.activityCode === activity.code)
    .map((w) => (w.roleLabel ? `${w.name} (${w.roleLabel})` : `${w.name} (${w.position})`));

  const area =
    activity.locationOrNote && activity.locationOrNote.trim()
      ? activity.locationOrNote.trim()
      : rule.areaFallback;

  const titleWithCode = `[Activity ${activity.code}] ${rule.title}`;

  return {
    id: `act-safe-${activity.code.toLowerCase()}-${rule.idPrefix}`,
    category: rule.category,
    title: titleWithCode,
    area,
    status: 'pass' as SafetyCheckStatus,
    remarks: rule.defaultRemarks,
    shortLabel: `Act ${activity.code}: ${rule.category.split(' ')[0]}`,
    activityCode: activity.code,
    requiredPpe: rule.requiredPpe,
    assignedWorkers,
    isAutoGenerated: true,
    photos: [],
  };
}

/**
 * Generates an automatic, activity-driven safety checklist for all active activities.
 * Can non-destructively merge with existing items so custom remarks, photos, or
/**
 * Ensures all SafetyChecklistItems have unique, non-colliding IDs.
 * If an item has a duplicate ID, it drops duplicates to prevent React key collisions.
 */
export function deduplicateSafetyItems(
  items: SafetyChecklistItem[]
): SafetyChecklistItem[] {
  const seenIds = new Set<string>();
  const deduplicated: SafetyChecklistItem[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item) continue;
    let finalId = item.id || `sc-auto-${i}`;
    if (seenIds.has(finalId)) {
      if (item.isAutoGenerated) {
        continue;
      }
      finalId = `${finalId}-dup-${i}`;
    }
    seenIds.add(finalId);
    deduplicated.push({
      ...item,
      id: finalId,
    });
  }

  return deduplicated;
}

/**
 * Generates an automatic, activity-driven safety checklist for all active activities.
 * Can non-destructively merge with existing items so custom remarks, photos, or
 * manual inspection points are preserved, while permanently excluding any deleted target IDs!
 */
export function generateSafetyChecklistFromActivities(
  activities: ActivitySection[],
  workers: Worker[],
  existingItems: SafetyChecklistItem[] = [],
  deletedIds: string[] = []
): SafetyChecklistItem[] {
  const deletedSet = new Set(deletedIds);
  const generatedItems: SafetyChecklistItem[] = [];
  const seenIds = new Set<string>();

  activities.forEach((act) => {
    const rules = findMatchingSafetyRules(act);
    rules.forEach((rule) => {
      const targetId = `act-safe-${act.code.toLowerCase()}-${rule.idPrefix}`;
      if (seenIds.has(targetId) || deletedSet.has(targetId)) return;
      seenIds.add(targetId);

      // Only match existing by its exact targetId to prevent cross-rule ID collisions
      const existing = existingItems.find((i) => i.id === targetId);

      const assignedWorkers = workers
        .filter((w) => w.activityCode === act.code)
        .map((w) => (w.roleLabel ? `${w.name} (${w.roleLabel})` : `${w.name} (${w.position})`));

      const area =
        act.locationOrNote && act.locationOrNote.trim()
          ? act.locationOrNote.trim()
          : rule.areaFallback;

      if (existing) {
        // Preserve user edits (shortLabel, title, status, remarks, photos, correctiveAction)
        generatedItems.push({
          ...existing,
          id: targetId,
          title: existing.title || `[Activity ${act.code}] ${rule.title}`,
          area: existing.area || area,
          activityCode: act.code,
          requiredPpe: rule.requiredPpe,
          assignedWorkers,
          isAutoGenerated: true,
        });
      } else {
        generatedItems.push({
          id: targetId,
          category: rule.category,
          title: `[Activity ${act.code}] ${rule.title}`,
          area,
          status: 'pass',
          remarks: rule.defaultRemarks,
          shortLabel: `Act ${act.code}: ${rule.category.split(' ')[0]}`,
          activityCode: act.code,
          requiredPpe: rule.requiredPpe,
          assignedWorkers,
          isAutoGenerated: true,
          photos: [],
        });
      }
    });
  });

  // Keep any manual, non-activity-linked custom inspection points added by the user (unless deleted)
  const manualItems = existingItems.filter(
    (item) =>
      !item.isAutoGenerated &&
      !seenIds.has(item.id) &&
      !deletedSet.has(item.id)
  );

  return deduplicateSafetyItems([...generatedItems, ...manualItems]).filter(
    (item) => !deletedSet.has(item.id)
  );
}

/**
 * Resolves the persisted safety targets across reloads and days:
 * - If the user has saved safety items, returns those exact saved items (minus any deleted IDs)
 *   without re-generating or re-adding removed targets on the next day.
 * - Only generates the initial checklist when no saved safety items exist yet.
 */
export function resolvePersistedSafetyTargets(params: {
  savedItems: SafetyChecklistItem[] | null;
  deletedIds?: string[];
  activities: ActivitySection[];
  workers: Worker[];
  fallbackInitialItems: SafetyChecklistItem[];
}): SafetyChecklistItem[] {
  const deletedList = params.deletedIds || [];
  const deletedSet = new Set(deletedList);

  if (Array.isArray(params.savedItems)) {
    return deduplicateSafetyItems(params.savedItems).filter(
      (item) => !deletedSet.has(item.id)
    );
  }

  return generateSafetyChecklistFromActivities(
    params.activities,
    params.workers,
    params.fallbackInitialItems,
    deletedList
  );
}

/**
 * Checks if an activity involves Gondola or Suspended Platforms.
 */
export function isGondolaActivity(activity: ActivitySection): boolean {
  const text = `${activity.title} ${activity.locationOrNote || ''}`;
  return /gondola|suspended|sky climber|bmu/i.test(text);
}

/**
 * Returns summary of PPE required across all active activities on site today.
 */
export function aggregateSiteRequiredPpe(
  activities: ActivitySection[]
): { ppeName: string; count: number; activities: string[] }[] {
  const ppeMap = new Map<string, { count: number; activities: Set<string> }>();

  activities.forEach((act) => {
    const rules = findMatchingSafetyRules(act);
    rules.forEach((rule) => {
      rule.requiredPpe.forEach((ppe) => {
        const entry = ppeMap.get(ppe) || { count: 0, activities: new Set() };
        entry.count += 1;
        entry.activities.add(act.code);
        ppeMap.set(ppe, entry);
      });
    });
  });

  return Array.from(ppeMap.entries()).map(([ppeName, data]) => ({
    ppeName,
    count: data.count,
    activities: Array.from(data.activities).sort(),
  }));
}
