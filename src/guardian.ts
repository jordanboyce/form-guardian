import { FormConfig, GuardianOptions, SubmissionData } from './types';
import { HoneypotGenerator } from './honeypot';
import { BehaviorTracker } from './behavior';
import { TimingTracker } from './timing';
import { FingerprintTracker } from './fingerprint';

export class FormGuardian {
  private forms: Map<string, FormConfig> = new Map();
  private trackers: Map<string, {
    behavior?: BehaviorTracker;
    timing: TimingTracker;
  }> = new Map();
  
  private options: GuardianOptions;

  constructor(options: GuardianOptions = {}) {
    this.options = {
      autoInit: true,
      debug: false,
      globalMinTime: 3000,
      globalMaxTime: 300000,
      defaultHoneypots: 2,
      scoreThreshold: 70,
      ...options
    };

    if (this.options.autoInit) {
      this.autoInitialize();
    }
  }

  // Register a form for protection
  register(formId: string, config: Partial<FormConfig> = {}): void {
    const formElement = config.element || document.getElementById(formId) as HTMLFormElement;
    
    if (!formElement) {
      console.warn(`Form element not found: ${formId}`);
      return;
    }

    const fullConfig: FormConfig = {
      id: formId,
      element: formElement,
      minFillTime: this.options.globalMinTime,
      maxFillTime: this.options.globalMaxTime,
      behaviorTracking: true,
      fingerprintTracking: true,
      honeypotFields: [],
      ...config
    };

    this.forms.set(formId, fullConfig);
    this.setupForm(fullConfig);
  }

  // Protect a form by selector or element
  protect(selector: string | HTMLFormElement, config: Partial<FormConfig> = {}): void {
    const element = typeof selector === 'string' 
      ? document.querySelector(selector) as HTMLFormElement
      : selector;

    if (!element) {
      console.warn(`Form not found: ${selector}`);
      return;
    }

    const formId = element.id || `form_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    if (!element.id) {
      element.id = formId;
    }

    this.register(formId, { ...config, element });
  }

  // Auto-initialize forms with data-bot-protection attribute
  private autoInitialize(): void {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.scanForForms());
    } else {
      this.scanForForms();
    }
  }

  private scanForForms(): void {
    const forms = document.querySelectorAll('form[data-bot-protection]');
    
    forms.forEach(form => {
      const formElement = form as HTMLFormElement;
      const minTime = parseInt(formElement.dataset.minTime || '') || this.options.globalMinTime;
      const honeypotCount = parseInt(formElement.dataset.honeypotCount || '') || this.options.defaultHoneypots;
      
      this.protect(formElement, {
        minFillTime: minTime,
        honeypotFields: Array(honeypotCount).fill('').map(() => 'auto')
      });
    });
  }

  private setupForm(config: FormConfig): void {
    const form = config.element!;
    
    // Inject honeypot fields
    this.injectHoneypots(form, config);
    
    // Setup trackers
    const timing = new TimingTracker(form);
    const behavior = config.behaviorTracking ? new BehaviorTracker(form) : undefined;
    
    this.trackers.set(config.id, { timing, behavior });
    
    // Start tracking
    timing.start();
    behavior?.start();
    
    // Intercept form submission
    form.addEventListener('submit', (event) => this.handleSubmit(event, config));
    
    this.debug(`Form protection enabled: ${config.id}`);
  }

  private injectHoneypots(form: HTMLFormElement, config: FormConfig): void {
    const honeypotCount = config.honeypotFields?.length || this.options.defaultHoneypots || 2;
    const honeypots = HoneypotGenerator.generateForForm(form, honeypotCount);
    
    // Insert honeypots at random positions
    honeypots.forEach(honeypot => {
      const insertPosition = Math.floor(Math.random() * form.children.length);
      if (insertPosition === 0) {
        form.prepend(honeypot);
      } else {
        form.children[insertPosition - 1].after(honeypot);
      }
    });
  }

  private async handleSubmit(event: SubmitEvent, config: FormConfig): Promise<void> {
    event.preventDefault();
    
    const formData = new FormData(config.element!);
    const submission = await this.analyzeSubmission(config, formData);
    
    this.debug(`Submission analysis for ${config.id}:`, submission);
    
    if (submission.blocked) {
      this.debug(`Submission blocked: ${submission.reasons.join(', ')}`);
      config.onBlock?.(submission.reasons.join(', '), submission.score);
      return;
    }
    
    // Clean submission data (remove honeypots)
    const cleanedData = this.cleanFormData(formData);
    
    config.onSubmit?.(submission);
    
    // If no custom handler, allow normal form submission
    if (!config.onSubmit) {
      this.submitForm(config.element!, cleanedData);
    }
  }

  private async analyzeSubmission(config: FormConfig, formData: FormData): Promise<SubmissionData> {
    const trackers = this.trackers.get(config.id)!;
    
    // Mark submit time
    trackers.timing.markSubmit();
    
    // Gather all data
    const timingData = trackers.timing.getData();
    const behaviorData = trackers.behavior?.getData();
    const fingerprintData = config.fingerprintTracking ? FingerprintTracker.generate() : undefined;
    
    // Convert form data to object
    const dataObject: Record<string, any> = {};
    formData.forEach((value, key) => {
      dataObject[key] = value;
    });
    
    // Analyze each component
    const analyses = [
      this.analyzeHoneypots(dataObject),
      TimingTracker.analyzeTiming(timingData, config.minFillTime, config.maxFillTime),
      behaviorData ? BehaviorTracker.analyzeBehavior(behaviorData) : { score: 0, reasons: [] },
      fingerprintData ? FingerprintTracker.analyzeFingerprint(fingerprintData) : { score: 0, reasons: [] }
    ];
    
    // Calculate total score and combine reasons
    const totalScore = analyses.reduce((sum, analysis) => sum + analysis.score, 0);
    const allReasons = analyses.flatMap(analysis => analysis.reasons);
    const blocked = totalScore >= (this.options.scoreThreshold || 70);
    
    return {
      formData: dataObject,
      timing: timingData,
      behavior: behaviorData,
      fingerprint: fingerprintData,
      score: totalScore,
      blocked,
      reasons: allReasons
    };
  }

  private analyzeHoneypots(formData: Record<string, any>): { score: number; reasons: string[] } {
    const reasons: string[] = [];
    let score = 0;
    
    for (const [fieldName, value] of Object.entries(formData)) {
      if (HoneypotGenerator.isHoneypotField(fieldName) && value) {
        score += 80; // High score for honeypot interaction
        reasons.push(`Honeypot field filled: ${fieldName}`);
      }
    }
    
    return { score, reasons };
  }

  private cleanFormData(formData: FormData): FormData {
    const cleaned = new FormData();
    
    formData.forEach((value, key) => {
      if (!HoneypotGenerator.isHoneypotField(key)) {
        cleaned.append(key, value);
      }
    });
    
    return cleaned;
  }

  private submitForm(form: HTMLFormElement, cleanedData: FormData): void {
    // Create a temporary form to submit with cleaned data
    const tempForm = document.createElement('form');
    tempForm.action = form.action;
    tempForm.method = form.method;
    tempForm.style.display = 'none';
    
    cleanedData.forEach((value, key) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = value.toString();
      tempForm.appendChild(input);
    });
    
    document.body.appendChild(tempForm);
    tempForm.submit();
    document.body.removeChild(tempForm);
  }

  private debug(message: string, data?: any): void {
    if (this.options.debug) {
      console.log(`[FormGuardian] ${message}`, data || '');
    }
  }

  // Public API for manual analysis
  async analyzeForm(formId: string): Promise<SubmissionData | null> {
    const config = this.forms.get(formId);
    if (!config) return null;
    
    const formData = new FormData(config.element!);
    return this.analyzeSubmission(config, formData);
  }

  // Cleanup method
  destroy(): void {
    this.trackers.forEach(tracker => {
      tracker.timing.stop();
      tracker.behavior?.stop();
    });
    
    this.trackers.clear();
    this.forms.clear();
  }
}

// Global instance for auto-initialization
let globalInstance: FormGuardian | null = null;

// Auto-initialize if script has data-auto-init
if (typeof document !== 'undefined') {
  const script = document.currentScript as HTMLScriptElement;
  if (script?.dataset.autoInit === 'true') {
    globalInstance = new FormGuardian();
  }
}

export { globalInstance };