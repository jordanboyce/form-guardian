import { TimingData } from './types';

export class TimingTracker {
  private loadTime: number;
  private firstInteraction: number = 0;
  private submitTime: number = 0;
  private fieldTimings: Record<string, number[]> = {};
  private isTracking = false;

  constructor(private form: HTMLFormElement) {
    this.loadTime = Date.now();
    this.setupEventListeners();
  }

  start(): void {
    this.isTracking = true;
  }

  stop(): void {
    this.isTracking = false;
    this.removeEventListeners();
  }

  markSubmit(): void {
    this.submitTime = Date.now();
  }

  getData(): TimingData {
    return {
      loadTime: this.loadTime,
      firstInteraction: this.firstInteraction,
      submitTime: this.submitTime,
      fillDuration: this.submitTime - (this.firstInteraction || this.loadTime),
      fieldTimings: { ...this.fieldTimings }
    };
  }

  private setupEventListeners(): void {
    // Track first interaction
    this.form.addEventListener('focusin', this.handleFirstInteraction, { once: true });
    this.form.addEventListener('input', this.handleFirstInteraction, { once: true });
    this.form.addEventListener('change', this.handleFirstInteraction, { once: true });
    
    // Track field-specific timings
    this.form.addEventListener('focusin', this.handleFieldFocus);
    this.form.addEventListener('input', this.handleFieldInput);
    this.form.addEventListener('change', this.handleFieldChange);
  }

  private removeEventListeners(): void {
    this.form.removeEventListener('focusin', this.handleFirstInteraction);
    this.form.removeEventListener('input', this.handleFirstInteraction);
    this.form.removeEventListener('change', this.handleFirstInteraction);
    this.form.removeEventListener('focusin', this.handleFieldFocus);
    this.form.removeEventListener('input', this.handleFieldInput);
    this.form.removeEventListener('change', this.handleFieldChange);
  }

  private handleFirstInteraction = (): void => {
    if (!this.firstInteraction) {
      this.firstInteraction = Date.now();
    }
  };

  private handleFieldFocus = (event: FocusEvent): void => {
    if (!this.isTracking) return;
    
    const target = event.target as HTMLInputElement;
    const fieldName = target.name || target.id || 'unnamed';
    
    if (!this.fieldTimings[fieldName]) {
      this.fieldTimings[fieldName] = [];
    }
    
    // Record focus time
    this.fieldTimings[fieldName].push(Date.now());
  };

  private handleFieldInput = (event: Event): void => {
    if (!this.isTracking) return;

    const target = event.target as HTMLInputElement;
    const fieldName = target.name || target.id || 'unnamed';

    if (!this.fieldTimings[fieldName]) {
      this.fieldTimings[fieldName] = [];
    }

    // Record input time
    this.fieldTimings[fieldName].push(Date.now());
  };

  private handleFieldChange = (event: Event): void => {
    if (!this.isTracking) return;
    
    const target = event.target as HTMLInputElement;
    const fieldName = target.name || target.id || 'unnamed';
    
    if (!this.fieldTimings[fieldName]) {
      this.fieldTimings[fieldName] = [];
    }
    
    // Record change time
    this.fieldTimings[fieldName].push(Date.now());
  };

  // Static method to analyze timing patterns
  static analyzeTiming(data: TimingData, minTime: number = 3000, maxTime: number = 300000): { score: number; reasons: string[] } {
    const reasons: string[] = [];
    let score = 0;

    // Check if form was filled too quickly (major red flag)
    if (data.fillDuration < minTime) {
      score += 50;
      reasons.push(`Form completed too quickly (${data.fillDuration}ms < ${minTime}ms)`);
    }

    // Check if form took unreasonably long (might be a bot that got stuck)
    if (data.fillDuration > maxTime) {
      score += 20;
      reasons.push(`Form took unusually long to complete (${data.fillDuration}ms)`);
    }

    // Check for instant submission after page load
    if (data.firstInteraction === 0 || (data.firstInteraction - data.loadTime) < 100) {
      score += 45;
      reasons.push('No meaningful interaction time before submission');
    }

    // Analyze field timing patterns
    const fieldAnalysis = this.analyzeFieldTimings(data.fieldTimings);
    score += fieldAnalysis.score;
    reasons.push(...fieldAnalysis.reasons);

    return { score, reasons };
  }

  private static analyzeFieldTimings(fieldTimings: Record<string, number[]>): { score: number; reasons: string[] } {
    const reasons: string[] = [];
    let score = 0;

    const fields = Object.keys(fieldTimings);
    if (fields.length === 0) {
      score += 30;
      reasons.push('No field interaction timings recorded');
      return { score, reasons };
    }

    let suspiciousFields = 0;
    let totalInteractions = 0;

    for (const [fieldName, timings] of Object.entries(fieldTimings)) {
      if (timings.length < 2) {
        // Field was touched but no meaningful interaction
        suspiciousFields++;
        continue;
      }

      totalInteractions += timings.length;

      // Check for robotic timing patterns
      const intervals = [];
      for (let i = 1; i < timings.length; i++) {
        intervals.push(timings[i] - timings[i - 1]);
      }

      // Detect overly regular intervals (bot-like behavior)
      if (intervals.length > 2) {
        const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        const variance = intervals.reduce((sum, interval) => sum + Math.pow(interval - avgInterval, 2), 0) / intervals.length;
        const stdDev = Math.sqrt(variance);

        // Very low variance suggests robotic behavior
        if (stdDev < 10 && avgInterval < 100) {
          score += 15;
          reasons.push(`Robotic timing pattern detected in field: ${fieldName}`);
        }
      }

      // Check for unrealistically fast typing
      const fastIntervals = intervals.filter(interval => interval < 50); // Less than 50ms between keystrokes
      if (fastIntervals.length > intervals.length * 0.5) {
        score += 20;
        reasons.push(`Unrealistically fast input in field: ${fieldName}`);
      }
    }

    // Too many fields with insufficient interaction
    if (suspiciousFields > fields.length * 0.3) {
      score += 25;
      reasons.push('Multiple fields show insufficient interaction patterns');
    }

    return { score, reasons };
  }
}