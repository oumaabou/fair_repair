import type {
  CreateReportResponse,
  DiagnosisResponse,
  OutcomeResponse,
  RepairType,
  ShopSearchResponse,
} from "../types/api";

const MOCK_CREATED_AT = "2026-12-05T10:30:00Z";
const DEFAULT_DISCLAIMER =
  "This preliminary assessment is for informational purposes only and does not replace an in-person inspection by a certified mechanic.";

export const mockCreateReportResponse: CreateReportResponse = {
  reportId: "rep_01J9X4K2M8",
  status: "completed",
  createdAt: MOCK_CREATED_AT,
};

export const mockDiagnosesByRepair: Record<RepairType, DiagnosisResponse> = {
  brake_grinding: {
    reportId: "rep_01J9X4K2M8",
    status: "completed",
    repairType: "brake_grinding",
    confidenceStatus: "confident",
    safetyWarning:
      "Metal-on-metal brake grinding can rapidly increase stopping distance. Avoid highway speeds and have the brakes inspected immediately.",
    evidence: [
      "Sound: high-friction metallic grinding (84% match)",
      "Symptom: noise worsens during low-speed deceleration",
    ],
    causes: [
      {
        name: "Worn Front Brake Pads (Metal-on-Metal)",
        confidence: 0.84,
        severity: "high",
        safeToDrive: false,
        summary:
          "Friction material has likely worn down to the backing plate, scoring the rotor surface during braking.",
      },
      {
        name: "Scored or Warped Brake Rotors",
        confidence: 0.58,
        severity: "medium",
        safeToDrive: true,
        summary:
          "Uneven rotor wear or heat spots can cause grinding vibrations and reduced braking smoothness.",
      },
      {
        name: "Sticking Brake Caliper Slide Pins",
        confidence: 0.27,
        severity: "medium",
        safeToDrive: true,
        summary:
          "Corroded slide pins prevent the caliper from releasing evenly, accelerating pad wear on one side.",
      },
    ],
    questions: [
      "What is the remaining brake pad thickness in millimeters on the front and rear axles?",
      "Are the rotors thick enough to resurface, or do they need full replacement?",
      "Did you inspect the caliper slide pins and brake hardware for sticking or corrosion?",
    ],
    fairPriceHint: {
      low: 220,
      median: 345,
      high: 480,
      quoteCount: 18,
      currency: "USD",
    },
    disclaimer: DEFAULT_DISCLAIMER,
    createdAt: MOCK_CREATED_AT,
  },

  squealing_belt: {
    reportId: "rep_belt_02K8M1",
    status: "completed",
    repairType: "squealing_belt",
    confidenceStatus: "confident",
    evidence: [
      "Sound: high-pitched rhythmic chirp/squeal on cold start (81% match)",
      "Symptom: pitch rises with engine RPM",
    ],
    causes: [
      {
        name: "Glazed or Cracked Serpentine Belt",
        confidence: 0.81,
        severity: "medium",
        safeToDrive: true,
        summary:
          "Aged rubber hardens and slips across pulleys, especially when damp or under A/C compressor load.",
      },
      {
        name: "Weak Belt Tensioner or Idler Pulley Bearing",
        confidence: 0.46,
        severity: "medium",
        safeToDrive: true,
        summary:
          "A worn tensioner spring or dry pulley bearing reduces belt grip and adds chirping noise.",
      },
    ],
    questions: [
      "Do you see cracks, fraying, or glazing on the serpentine belt ribs?",
      "Is the automatic belt tensioner holding proper tension, or does the pulley bearing have play?",
      "Does the price include both the belt and tensioner if needed?",
    ],
    fairPriceHint: {
      low: 110,
      median: 175,
      high: 260,
      quoteCount: 14,
      currency: "USD",
    },
    disclaimer: DEFAULT_DISCLAIMER,
    createdAt: MOCK_CREATED_AT,
  },

  battery_starter_click: {
    reportId: "rep_batt_03L9P4",
    status: "completed",
    repairType: "battery_starter_click",
    confidenceStatus: "confident",
    evidence: [
      "Sound: rapid clicking relay when turning key (86% match)",
      "Symptom: engine fails to crank",
    ],
    causes: [
      {
        name: "Discharged or Failing 12V Battery",
        confidence: 0.86,
        severity: "medium",
        safeToDrive: false,
        summary:
          "Insufficient cold-cranking amps cause the starter solenoid to click rapidly without turning the engine.",
      },
      {
        name: "Corroded Battery Terminals or Loose Ground",
        confidence: 0.52,
        severity: "low",
        safeToDrive: false,
        summary:
          "High resistance at the battery posts blocks full starter current even if the battery holds charge.",
      },
      {
        name: "Worn Starter Motor / Solenoid",
        confidence: 0.31,
        severity: "medium",
        safeToDrive: false,
        summary:
          "If battery load-tests healthy, the starter solenoid contacts or motor brushes may be failing.",
      },
    ],
    questions: [
      "What did the battery load test show for Cold Cranking Amps (CCA) and resting voltage?",
      "Did you test the alternator charging output once jump-started?",
      "Can the terminals simply be cleaned and tightened before replacing parts?",
    ],
    fairPriceHint: {
      low: 140,
      median: 230,
      high: 420,
      quoteCount: 22,
      currency: "USD",
    },
    disclaimer: DEFAULT_DISCLAIMER,
    createdAt: MOCK_CREATED_AT,
  },

  check_engine_light: {
    reportId: "rep_cel_04M2Q7",
    status: "completed",
    repairType: "check_engine_light",
    confidenceStatus: "confident",
    evidence: [
      "Indicator: steady amber Check Engine Light",
      "Symptom: mild fuel economy drop without rough misfire",
    ],
    causes: [
      {
        name: "EVAP Leak / Loose or Worn Gas Cap",
        confidence: 0.64,
        severity: "low",
        safeToDrive: true,
        summary:
          "A failing fuel cap seal or small EVAP purge valve leak commonly triggers P0442/P0455 codes.",
      },
      {
        name: "Oxygen (O2) Sensor or Mass Airflow Sensor Fault",
        confidence: 0.51,
        severity: "medium",
        safeToDrive: true,
        summary:
          "A sluggish upstream O2 sensor skews air-fuel trim and reduces MPG over time.",
      },
    ],
    questions: [
      "What exact OBD-II diagnostic trouble codes (DTCs) were stored?",
      "Is the diagnostic scan fee credited toward the repair if I proceed?",
      "If it is an EVAP code, did you smoke-test the system before quoting parts?",
    ],
    fairPriceHint: {
      low: 85,
      median: 210,
      high: 380,
      quoteCount: 27,
      currency: "USD",
    },
    disclaimer: DEFAULT_DISCLAIMER,
    createdAt: MOCK_CREATED_AT,
  },

  oil_leak: {
    reportId: "rep_oil_05N6R2",
    status: "completed",
    repairType: "oil_leak",
    confidenceStatus: "confident",
    safetyWarning:
      "Check your engine oil dipstick before driving. Running with critically low oil pressure can cause severe engine damage.",
    evidence: [
      "Visual: dark amber oil residue beneath engine bay",
      "Symptom: faint burning oil smell after driving",
    ],
    causes: [
      {
        name: "Valve Cover Gasket Seepage",
        confidence: 0.72,
        severity: "medium",
        safeToDrive: true,
        summary:
          "Brittle rubber valve cover gaskets commonly weep oil onto hot exhaust shields.",
      },
      {
        name: "Loose Oil Drain Plug or Filter Gasket",
        confidence: 0.49,
        severity: "high",
        safeToDrive: false,
        summary:
          "A double-gasketed oil filter or worn crush washer can drip rapidly under pressure.",
      },
    ],
    questions: [
      "Did you clean the engine and use UV dye to pinpoint the exact leak source?",
      "Is the oil level currently safe, and was the drain plug/filter checked first?",
      "Does the estimate cover both the gasket kit and cleaning residual oil?",
    ],
    fairPriceHint: {
      low: 120,
      median: 290,
      high: 520,
      quoteCount: 15,
      currency: "USD",
    },
    disclaimer: DEFAULT_DISCLAIMER,
    createdAt: MOCK_CREATED_AT,
  },

  other: {
    reportId: "rep_other_06P1T9",
    status: "completed",
    repairType: "other",
    confidenceStatus: "needs_more",
    followUp: {
      question:
        "Does the issue happen while idling, accelerating, turning, or braking?",
      requestedMedia: "question",
    },
    evidence: [
      "Input: general symptom description received",
      "Additional context needed to narrow down affected system",
    ],
    causes: [
      {
        name: "Suspension / Wheel Bearing or Mount Wear",
        confidence: 0.44,
        severity: "medium",
        safeToDrive: true,
        summary:
          "Worn bushings, sway bar links, or wheel bearings often produce clunks or hums over bumps and turns.",
      },
      {
        name: "Exhaust Heat Shield Rattle",
        confidence: 0.35,
        severity: "low",
        safeToDrive: true,
        summary:
          "A loose clamp or rusted heat shield can buzz at specific engine RPMs without affecting drivability.",
      },
    ],
    questions: [
      "Can you road-test the vehicle with me or reproduce the symptom on a lift?",
      "Is this a safety-critical steering/suspension item or a minor noise?",
    ],
    fairPriceHint: {
      low: 100,
      median: 225,
      high: 400,
      quoteCount: 11,
      currency: "USD",
    },
    disclaimer: DEFAULT_DISCLAIMER,
    createdAt: MOCK_CREATED_AT,
  },
};

export const mockShopsByRepair: Record<RepairType, ShopSearchResponse> = {
  brake_grinding: {
    repair: "brake_grinding",
    fairPriceRange: {
      low: 240,
      median: 345,
      high: 475,
      quoteCount: 18,
      currency: "USD",
    },
    shops: [
      {
        id: "shop_atx_01",
        name: "South Congress Brake & Alignment",
        address: "1904 S Congress Ave, Austin, TX 78704",
        phone: "(512) 555-0142",
        lat: 30.2448,
        lng: -97.7512,
        distanceMiles: 1.6,
        quotedPriceUsd: 315,
        quoteDate: "2026-11-28",
        source: "verified_driver",
      },
      {
        id: "shop_atx_02",
        name: "Lamar Certified Auto Care",
        address: "812 N Lamar Blvd, Austin, TX 78703",
        phone: "(512) 555-0188",
        lat: 30.2741,
        lng: -97.7529,
        distanceMiles: 0.9,
        quotedPriceUsd: 350,
        quoteDate: "2026-11-30",
        source: "verified_driver",
      },
      {
        id: "shop_atx_03",
        name: "Eastside Tire & Brake Works",
        address: "2410 E Cesar Chavez St, Austin, TX 78702",
        phone: "(512) 555-0197",
        lat: 30.2557,
        lng: -97.7165,
        distanceMiles: 2.3,
        quotedPriceUsd: 410,
        quoteDate: "2026-11-22",
        source: "shop_estimate",
      },
    ],
  },

  squealing_belt: {
    repair: "squealing_belt",
    fairPriceRange: {
      low: 115,
      median: 175,
      high: 255,
      quoteCount: 14,
      currency: "USD",
    },
    shops: [
      {
        id: "shop_atx_02",
        name: "Lamar Certified Auto Care",
        address: "812 N Lamar Blvd, Austin, TX 78703",
        phone: "(512) 555-0188",
        lat: 30.2741,
        lng: -97.7529,
        distanceMiles: 0.9,
        quotedPriceUsd: 165,
      },
      {
        id: "shop_atx_01",
        name: "South Congress Brake & Alignment",
        address: "1904 S Congress Ave, Austin, TX 78704",
        phone: "(512) 555-0142",
        lat: 30.2448,
        lng: -97.7512,
        distanceMiles: 1.6,
        quotedPriceUsd: 185,
      },
      {
        id: "shop_atx_04",
        name: "Barton Springs Import & Domestic",
        address: "1520 Barton Springs Rd, Austin, TX 78704",
        phone: "(512) 555-0163",
        lat: 30.2611,
        lng: -97.7618,
        distanceMiles: 1.3,
        quotedPriceUsd: 210,
      },
    ],
  },

  battery_starter_click: {
    repair: "battery_starter_click",
    fairPriceRange: {
      low: 145,
      median: 230,
      high: 410,
      quoteCount: 22,
      currency: "USD",
    },
    shops: [
      {
        id: "shop_atx_04",
        name: "Barton Springs Import & Domestic",
        address: "1520 Barton Springs Rd, Austin, TX 78704",
        phone: "(512) 555-0163",
        lat: 30.2611,
        lng: -97.7618,
        distanceMiles: 1.3,
        quotedPriceUsd: 195,
      },
      {
        id: "shop_atx_02",
        name: "Lamar Certified Auto Care",
        address: "812 N Lamar Blvd, Austin, TX 78703",
        phone: "(512) 555-0188",
        lat: 30.2741,
        lng: -97.7529,
        distanceMiles: 0.9,
        quotedPriceUsd: 235,
      },
      {
        id: "shop_atx_03",
        name: "Eastside Tire & Brake Works",
        address: "2410 E Cesar Chavez St, Austin, TX 78702",
        phone: "(512) 555-0197",
        lat: 30.2557,
        lng: -97.7165,
        distanceMiles: 2.3,
        quotedPriceUsd: 275,
      },
    ],
  },

  check_engine_light: {
    repair: "check_engine_light",
    fairPriceRange: {
      low: 85,
      median: 210,
      high: 380,
      quoteCount: 27,
      currency: "USD",
    },
    shops: [
      {
        id: "shop_atx_02",
        name: "Lamar Certified Auto Care",
        address: "812 N Lamar Blvd, Austin, TX 78703",
        phone: "(512) 555-0188",
        lat: 30.2741,
        lng: -97.7529,
        distanceMiles: 0.9,
        quotedPriceUsd: 145,
      },
      {
        id: "shop_atx_04",
        name: "Barton Springs Import & Domestic",
        address: "1520 Barton Springs Rd, Austin, TX 78704",
        phone: "(512) 555-0163",
        lat: 30.2611,
        lng: -97.7618,
        distanceMiles: 1.3,
        quotedPriceUsd: 215,
      },
      {
        id: "shop_atx_01",
        name: "South Congress Brake & Alignment",
        address: "1904 S Congress Ave, Austin, TX 78704",
        phone: "(512) 555-0142",
        lat: 30.2448,
        lng: -97.7512,
        distanceMiles: 1.6,
        quotedPriceUsd: 245,
      },
    ],
  },

  oil_leak: {
    repair: "oil_leak",
    fairPriceRange: {
      low: 120,
      median: 290,
      high: 520,
      quoteCount: 15,
      currency: "USD",
    },
    shops: [
      {
        id: "shop_atx_04",
        name: "Barton Springs Import & Domestic",
        address: "1520 Barton Springs Rd, Austin, TX 78704",
        phone: "(512) 555-0163",
        lat: 30.2611,
        lng: -97.7618,
        distanceMiles: 1.3,
        quotedPriceUsd: 265,
      },
      {
        id: "shop_atx_02",
        name: "Lamar Certified Auto Care",
        address: "812 N Lamar Blvd, Austin, TX 78703",
        phone: "(512) 555-0188",
        lat: 30.2741,
        lng: -97.7529,
        distanceMiles: 0.9,
        quotedPriceUsd: 310,
      },
      {
        id: "shop_atx_03",
        name: "Eastside Tire & Brake Works",
        address: "2410 E Cesar Chavez St, Austin, TX 78702",
        phone: "(512) 555-0197",
        lat: 30.2557,
        lng: -97.7165,
        distanceMiles: 2.3,
        quotedPriceUsd: 340,
      },
    ],
  },

  other: {
    repair: "other",
    fairPriceRange: {
      low: 100,
      median: 225,
      high: 400,
      quoteCount: 11,
      currency: "USD",
    },
    shops: [
      {
        id: "shop_atx_02",
        name: "Lamar Certified Auto Care",
        address: "812 N Lamar Blvd, Austin, TX 78703",
        phone: "(512) 555-0188",
        lat: 30.2741,
        lng: -97.7529,
        distanceMiles: 0.9,
        quotedPriceUsd: 190,
      },
      {
        id: "shop_atx_01",
        name: "South Congress Brake & Alignment",
        address: "1904 S Congress Ave, Austin, TX 78704",
        phone: "(512) 555-0142",
        lat: 30.2448,
        lng: -97.7512,
        distanceMiles: 1.6,
        quotedPriceUsd: 225,
      },
      {
        id: "shop_atx_04",
        name: "Barton Springs Import & Domestic",
        address: "1520 Barton Springs Rd, Austin, TX 78704",
        phone: "(512) 555-0163",
        lat: 30.2611,
        lng: -97.7618,
        distanceMiles: 1.3,
        quotedPriceUsd: 260,
      },
    ],
  },
};

export function getMockDiagnosis(
  reportId: string,
  repairType: RepairType = "brake_grinding"
): DiagnosisResponse {
  return {
    ...mockDiagnosesByRepair[repairType],
    reportId,
  };
}

export function getMockShops(repair: RepairType): ShopSearchResponse {
  return mockShopsByRepair[repair];
}

export function createMockOutcomeResponse(
  reportId: string,
  repairType: RepairType,
  quotedPriceUsd: number
): OutcomeResponse {
  const baseRange = mockShopsByRepair[repairType].fairPriceRange;
  return {
    outcomeId: "out_01J9X9M3K1",
    reportId,
    updatedFairPriceRange: {
      low: Math.min(baseRange.low, quotedPriceUsd),
      median: Math.round((baseRange.median + quotedPriceUsd) / 2),
      high: Math.max(baseRange.high, quotedPriceUsd),
      quoteCount: (baseRange.quoteCount ?? 10) + 1,
      currency: baseRange.currency,
    },
  };
}
