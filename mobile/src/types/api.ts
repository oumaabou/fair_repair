export type RepairType =
  | "brake_grinding"
  | "squealing_belt"
  | "battery_starter_click"
  | "check_engine_light"
  | "oil_leak"
  | "other";

export type Severity = "low" | "medium" | "high";
export type ReportStatus = "processing" | "completed" | "failed";
export type ConfidenceStatus = "confident" | "needs_more" | "inconclusive";
export type MediaType = "audio" | "image" | "video";

export interface UploadUrlRequest {
  mediaType: MediaType;
  contentType: string;
  sizeBytes: number;
}

export interface UploadUrlResponse {
  uploadUrl: string;
  blobUrl: string;
  expiresAt: string;
}

export interface CreateReportRequest {
  text?: string;
  audioUrl?: string;
  imageUrls?: string[];
  videoUrl?: string;
  lat?: number;
  lng?: number;
}

export interface CreateReportResponse {
  reportId: string;
  status: ReportStatus;
  createdAt: string;
}

export interface Cause {
  name: string;
  confidence: number;
  severity: Severity;
  safeToDrive: boolean;
  summary: string;
}

export interface FairPriceRange {
  low: number;
  high: number;
  median: number;
  quoteCount?: number;
  currency: string;
}

export type FollowUpPrompt =
  | string
  | {
      question?: string;
      prompt?: string;
      requestedMedia?: "question" | "photo" | "audio" | "video" | "any";
    };

export interface DiagnosisResponse {
  reportId: string;
  status: ReportStatus;
  repairType?: RepairType;
  causes?: Cause[];
  questions?: string[];
  fairPriceHint?: FairPriceRange;
  disclaimer: string;
  createdAt: string;
  confidenceStatus?: ConfidenceStatus;
  evidence?: string[];
  followUp?: FollowUpPrompt;
  safetyWarning?: string;
}

export interface FollowUpRequest {
  answerText?: string;
  audioUrl?: string;
  imageUrls?: string[];
  videoUrl?: string;
}

export type FollowUpResponse = DiagnosisResponse;

export interface GetShopsParams {
  repair: RepairType;
  lat: number;
  lng: number;
}

export interface ShopItem {
  id: string;
  name: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
  distanceMiles: number;
  quotedPriceUsd: number;
  quoteDate?: string;
  source?: string;
}

export interface ShopSearchResponse {
  repair: RepairType;
  fairPriceRange: FairPriceRange;
  shops: ShopItem[];
}

export interface OutcomeRequest {
  shopId?: string;
  shopName: string;
  repairType: RepairType;
  quotedPriceUsd: number;
  workPerformed?: string;
  notes?: string;
}

export interface OutcomeResponse {
  outcomeId: string;
  reportId: string;
  updatedFairPriceRange: FairPriceRange;
}
