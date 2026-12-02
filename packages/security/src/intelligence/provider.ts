import type {
  DecisionContext,
  DecisionAdvice,
  DecisionProviderConfig,
  IntelligenceStatusDto,
  ModelStatusDto,
  ModelDownloadOptions,
  ModelValidationResult,
  RecentInferenceDto,
} from "@localbridge/protocol";

export function resolveDefaultPythonPath(): string {
  return "";
}

export function resolveDefaultModelPath(): string {
  return "";
}

export interface DecisionProvider {
  getAdvice(context: DecisionContext): Promise<DecisionAdvice>;
  getStatus(): IntelligenceStatusDto;
  getModelStatus(): ModelStatusDto;
  getRecentInference(): RecentInferenceDto | null;
  recordRecentInference?(entry: RecentInferenceDto): void;
  startModelDownload(options?: ModelDownloadOptions): Promise<ModelStatusDto>;
  cancelModelDownload(): ModelStatusDto;
  validateModelPath(dir: string): ModelValidationResult;
  setModelPath(dir: string): Promise<ModelStatusDto>;
  importExistingModel(sourceDir: string, copyToManaged?: boolean): Promise<ModelStatusDto>;
  downloadAndEnable(options?: ModelDownloadOptions): Promise<IntelligenceStatusDto>;
  updateConfig(config: Partial<DecisionProviderConfig>): Promise<IntelligenceStatusDto>;
  shutdown(): Promise<void>;
}

export class DisabledDecisionProvider implements DecisionProvider {
  private recentInference: RecentInferenceDto | null = null;
  private lastInferenceAt: string | null = null;
  private lastInferenceLatencyMs: number | null = null;

  getAdvice(_context: DecisionContext): Promise<DecisionAdvice> {
    return Promise.resolve({
      provider: "disabled",
      providerUsed: "disabled",
      fallbackUsed: false,
      workerReady: false,
      modelLoaded: false,
      inferenceExecuted: false,
      risk: {
        label: "medium",
        confidence: 0.5,
      },
      approval: {
        recommended: true,
        confidence: 0.5,
      },
      category: null,
      routing: {},
      reasoningTags: ["intelligence_disabled"],
      latencyMs: 0,
      model: "none",
      advisoryOnly: true,
    });
  }

  getStatus(): IntelligenceStatusDto {
    return {
      provider: "disabled",
      status: "disabled",
      model: "Disabled",
      execution: "local",
      latencyMs: 0,
      language: "Multilingual (100+ languages)",
      modelPath: "",
      pythonPath: "",
      lastError: null,
      runtimeType: "system",
      workerStatus: "stopped",
      modelLoaded: false,
      providerClass: "DisabledDecisionProvider",
      inferenceReady: false,
      developerOverride: false,
      warmInferenceMs: null,
      startupTimeoutMs: 30000,
      inferenceTimeoutMs: 5000,
      lastInferenceAt: this.lastInferenceAt,
      lastInferenceLatencyMs: this.lastInferenceLatencyMs,
      recentInference: this.recentInference,
    };
  }

  getRecentInference(): RecentInferenceDto | null {
    return this.recentInference;
  }

  recordRecentInference(entry: RecentInferenceDto): void {
    this.recentInference = entry;
    this.lastInferenceAt = entry.timestamp;
    this.lastInferenceLatencyMs = entry.latencyMs;
  }

  getModelStatus(): ModelStatusDto {
    return {
      installed: false,
      status: "not-installed",
      modelPath: "",
      progress: null,
      error: null,
    };
  }

  validateModelPath(dir: string): ModelValidationResult {
    return {
      valid: false,
      modelPath: dir,
      missingFiles: [],
      totalBytes: 0,
      error: "Local decision model support has been removed.",
    };
  }

  setModelPath(_dir: string): Promise<ModelStatusDto> {
    return Promise.resolve(this.getModelStatus());
  }

  importExistingModel(_sourceDir: string, _copyToManaged = false): Promise<ModelStatusDto> {
    return Promise.resolve(this.getModelStatus());
  }

  startModelDownload(_options?: ModelDownloadOptions): Promise<ModelStatusDto> {
    return Promise.resolve(this.getModelStatus());
  }

  cancelModelDownload(): ModelStatusDto {
    return this.getModelStatus();
  }

  downloadAndEnable(_options?: ModelDownloadOptions): Promise<IntelligenceStatusDto> {
    return Promise.resolve(this.getStatus());
  }

  updateConfig(_config: Partial<DecisionProviderConfig>): Promise<IntelligenceStatusDto> {
    return Promise.resolve(this.getStatus());
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }
}

export class ManagedDecisionProvider implements DecisionProvider {
  private activeProvider = new DisabledDecisionProvider();

  constructor(_config: Partial<DecisionProviderConfig> = {}) {}

  getAdvice(context: DecisionContext): Promise<DecisionAdvice> {
    return this.activeProvider.getAdvice(context);
  }

  getStatus(): IntelligenceStatusDto {
    return this.activeProvider.getStatus();
  }

  getRecentInference(): RecentInferenceDto | null {
    return this.activeProvider.getRecentInference();
  }

  recordRecentInference(entry: RecentInferenceDto): void {
    this.activeProvider.recordRecentInference(entry);
  }

  getModelStatus(): ModelStatusDto {
    return this.activeProvider.getModelStatus();
  }

  startModelDownload(options?: ModelDownloadOptions): Promise<ModelStatusDto> {
    return this.activeProvider.startModelDownload(options);
  }

  cancelModelDownload(): ModelStatusDto {
    return this.activeProvider.cancelModelDownload();
  }

  validateModelPath(dir: string): ModelValidationResult {
    return this.activeProvider.validateModelPath(dir);
  }

  setModelPath(dir: string): Promise<ModelStatusDto> {
    return this.activeProvider.setModelPath(dir);
  }

  importExistingModel(sourceDir: string, copyToManaged = false): Promise<ModelStatusDto> {
    return this.activeProvider.importExistingModel(sourceDir, copyToManaged);
  }

  downloadAndEnable(options?: ModelDownloadOptions): Promise<IntelligenceStatusDto> {
    return this.activeProvider.downloadAndEnable(options);
  }

  updateConfig(config: Partial<DecisionProviderConfig>): Promise<IntelligenceStatusDto> {
    return this.activeProvider.updateConfig(config);
  }

  shutdown(): Promise<void> {
    return this.activeProvider.shutdown();
  }
}
