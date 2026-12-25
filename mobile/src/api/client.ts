import { API_CONFIG } from "../config/api";
import {
  createMockOutcomeResponse,
  getMockDiagnosis,
  getMockShops,
  mockCreateReportResponse,
} from "../mocks/mockData";
import type {
  CreateReportRequest,
  CreateReportResponse,
  DiagnosisResponse,
  FollowUpRequest,
  FollowUpResponse,
  GetShopsParams,
  MediaType,
  OutcomeRequest,
  OutcomeResponse,
  RepairType,
  ShopSearchResponse,
  UploadUrlRequest,
  UploadUrlResponse,
} from "../types/api";

export interface CreateReportInput {
  text?: string;
  audioUri?: string;
  photoUri?: string;
  videoUri?: string;
  lat?: number;
  lng?: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_CONFIG.API_BASE_URL}${path}`;
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    throw new Error(
      `API request failed (${response.status} ${response.statusText}): ${errorBody}`.trim()
    );
  }

  return (await response.json()) as T;
}

function inferContentType(
  localUri: string,
  mediaType: MediaType
): string {
  const lower = localUri.toLowerCase();
  if (mediaType === "audio") {
    if (lower.endsWith(".wav")) return "audio/wav";
    if (lower.endsWith(".mp3")) return "audio/mpeg";
    return "audio/mp4";
  }
  if (mediaType === "video") {
    if (lower.endsWith(".mov")) return "video/quicktime";
    return "video/mp4";
  }
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".heic")) return "image/heic";
  return "image/jpeg";
}

export async function getUploadUrl(
  payload: UploadUrlRequest
): Promise<UploadUrlResponse> {
  if (API_CONFIG.USE_MOCK_DATA) {
    return {
      uploadUrl: `https://mock.blob.core.windows.net/uploads/${payload.mediaType}?sig=mock`,
      blobUrl: `https://mock.blob.core.windows.net/uploads/${payload.mediaType}`,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };
  }

  return request<UploadUrlResponse>("/uploads/url", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

async function uploadLocalMedia(
  localUri: string,
  mediaType: MediaType
): Promise<string> {
  const fileResponse = await fetch(localUri);
  if (!fileResponse.ok) {
    throw new Error(`Failed to read local ${mediaType} file for upload.`);
  }
  const fileBlob = await fileResponse.blob();
  const contentType = inferContentType(localUri, mediaType);

  const { uploadUrl, blobUrl } = await getUploadUrl({
    mediaType,
    contentType,
    sizeBytes: fileBlob.size || 1,
  });

  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "x-ms-blob-type": "BlockBlob",
    },
    body: fileBlob,
  });

  if (!uploadResponse.ok) {
    const errorBody = await uploadResponse.text().catch(() => "");
    throw new Error(
      `Direct upload failed (${uploadResponse.status} ${uploadResponse.statusText}): ${errorBody}`.trim()
    );
  }

  return blobUrl;
}

export async function createReport(
  input: CreateReportInput
): Promise<CreateReportResponse> {
  if (API_CONFIG.USE_MOCK_DATA) {
    return mockCreateReportResponse;
  }

  const [audioUrl, photoUrl, videoUrl] = await Promise.all([
    input.audioUri
      ? uploadLocalMedia(input.audioUri, "audio")
      : Promise.resolve(undefined),
    input.photoUri
      ? uploadLocalMedia(input.photoUri, "image")
      : Promise.resolve(undefined),
    input.videoUri
      ? uploadLocalMedia(input.videoUri, "video")
      : Promise.resolve(undefined),
  ]);

  const payload: CreateReportRequest = {
    text: input.text,
    audioUrl,
    imageUrls: photoUrl ? [photoUrl] : undefined,
    videoUrl,
    lat: input.lat,
    lng: input.lng,
  };

  return request<CreateReportResponse>("/reports", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getDiagnosis(
  reportId: string,
  repairType: RepairType = "brake_grinding"
): Promise<DiagnosisResponse> {
  if (API_CONFIG.USE_MOCK_DATA) {
    return getMockDiagnosis(reportId, repairType);
  }

  return request<DiagnosisResponse>(
    `/reports/${encodeURIComponent(reportId)}/diagnosis`,
    { method: "GET" }
  );
}

export async function pollDiagnosis(
  reportId: string,
  repairType: RepairType = "brake_grinding",
  options?: { intervalMs?: number; timeoutMs?: number }
): Promise<DiagnosisResponse> {
  if (API_CONFIG.USE_MOCK_DATA) {
    return getMockDiagnosis(reportId, repairType);
  }

  const intervalMs = options?.intervalMs ?? 1500;
  const timeoutMs = options?.timeoutMs ?? 30000;
  const startedAt = Date.now();

  while (true) {
    const diagnosis = await getDiagnosis(reportId, repairType);
    if (diagnosis.status === "completed" || diagnosis.status === "failed") {
      return diagnosis;
    }
    if (Date.now() - startedAt >= timeoutMs) {
      return diagnosis;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

export async function submitFollowUp(
  reportId: string,
  payload: FollowUpRequest,
  repairType: RepairType = "other"
): Promise<FollowUpResponse> {
  if (API_CONFIG.USE_MOCK_DATA) {
    const base = getMockDiagnosis(reportId, repairType);
    const boostedCauses = (base.causes ?? []).map((cause, index) =>
      index === 0
        ? { ...cause, confidence: Math.min(0.98, Number((cause.confidence + 0.18).toFixed(2))) }
        : cause
    );
    return {
      ...base,
      causes: boostedCauses,
      confidenceStatus: "confident",
      followUp: undefined,
      evidence: [
        ...(base.evidence ?? []),
        ...(payload.answerText ? [`Follow-up: ${payload.answerText}`] : []),
      ],
    };
  }

  return request<FollowUpResponse>(
    `/reports/${encodeURIComponent(reportId)}/follow-up`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export async function getShops(
  params: GetShopsParams
): Promise<ShopSearchResponse> {
  if (API_CONFIG.USE_MOCK_DATA) {
    return getMockShops(params.repair);
  }

  const query = new URLSearchParams({
    repair: params.repair,
    lat: String(params.lat),
    lng: String(params.lng),
  }).toString();

  return request<ShopSearchResponse>(`/shops?${query}`, { method: "GET" });
}

export async function submitOutcome(
  reportId: string,
  payload: OutcomeRequest
): Promise<OutcomeResponse> {
  if (API_CONFIG.USE_MOCK_DATA) {
    return createMockOutcomeResponse(
      reportId,
      payload.repairType,
      payload.quotedPriceUsd
    );
  }

  return request<OutcomeResponse>(
    `/reports/${encodeURIComponent(reportId)}/outcome`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}
