export interface ApiConfig {
  API_BASE_URL: string;
  USE_MOCK_DATA: boolean;
}

export const API_CONFIG: ApiConfig = {
  API_BASE_URL: "http://localhost:4010",
  USE_MOCK_DATA: true,
};
