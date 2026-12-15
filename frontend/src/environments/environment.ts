import { generatedEnvironment } from './environment.generated';

export interface AppEnvironment {
  production: boolean;
  apiUrl: string;
  apiHealthUrl: string;
  imageUploadMaxSizeMb: number;
  imageUploadAcceptedTypes: readonly string[];
  cloudinaryCloudName: string;
  cloudinaryUploadPreset: string;
}

export const environment: AppEnvironment = generatedEnvironment;
