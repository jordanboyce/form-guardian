export interface FormConfig {
  id: string;
  element?: HTMLFormElement;
  honeypotFields?: string[];
  requiredFields?: string[];
  minFillTime?: number;
  maxFillTime?: number;
  behaviorTracking?: boolean;
  fingerprintTracking?: boolean;
  customRules?: string[];
  onSubmit?: (data: SubmissionData) => void;
  onBlock?: (reason: string, score: number) => void;
}

export interface SubmissionData {
  formData: Record<string, any>;
  timing: TimingData;
  behavior?: BehaviorData;
  fingerprint?: FingerprintData;
  score: number;
  blocked: boolean;
  reasons: string[];
}

export interface TimingData {
  loadTime: number;
  firstInteraction: number;
  submitTime: number;
  fillDuration: number;
  fieldTimings: Record<string, number[]>;
}

export interface BehaviorData {
  mouseMovements: number;
  keystrokes: number;
  focusChanges: number;
  copyPasteEvents: number;
  fieldOrder: string[];
  hasMouseMovement: boolean;
  hasKeyboardInput: boolean;
}

export interface FingerprintData {
  userAgent: string;
  screenResolution: string;
  timezone: string;
  language: string;
  cookiesEnabled: boolean;
  webdriver: boolean;
  headless: boolean;
}

export interface GuardianOptions {
  autoInit?: boolean;
  endpoint?: string;
  debug?: boolean;
  globalMinTime?: number;
  globalMaxTime?: number;
  defaultHoneypots?: number;
  scoreThreshold?: number;
}