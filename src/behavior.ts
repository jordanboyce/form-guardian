import { BehaviorData } from './types';

export class BehaviorTracker {
  private mouseMovements = 0;
  private keystrokes = 0;
  private focusChanges = 0;
  private copyPasteEvents = 0;
  private fieldOrder: string[] = [];
  private hasMouseMovement = false;
  private hasKeyboardInput = false;
  private lastMouseMove = 0;
  private isTracking = false;

  constructor(private form: HTMLFormElement) {
    this.setupEventListeners();
  }

  start(): void {
    this.isTracking = true;
  }

  stop(): void {
    this.isTracking = false;
    this.removeEventListeners();
  }

  getData(): BehaviorData {
    return {
      mouseMovements: this.mouseMovements,
      keystrokes: this.keystrokes,
      focusChanges: this.focusChanges,
      copyPasteEvents: this.copyPasteEvents,
      fieldOrder: [...this.fieldOrder],
      hasMouseMovement: this.hasMouseMovement,
      hasKeyboardInput: this.hasKeyboardInput
    };
  }

  private setupEventListeners(): void {
    // Mouse movement tracking
    this.form.addEventListener('mousemove', this.handleMouseMove);
    
    // Keyboard tracking
    this.form.addEventListener('keydown', this.handleKeyDown);
    this.form.addEventListener('keyup', this.handleKeyUp);
    
    // Focus tracking
    this.form.addEventListener('focusin', this.handleFocusIn);
    this.form.addEventListener('focusout', this.handleFocusOut);
    
    // Copy/paste tracking
    this.form.addEventListener('paste', this.handlePaste);
    this.form.addEventListener('cut', this.handleCut);
    this.form.addEventListener('copy', this.handleCopy);
  }

  private removeEventListeners(): void {
    this.form.removeEventListener('mousemove', this.handleMouseMove);
    this.form.removeEventListener('keydown', this.handleKeyDown);
    this.form.removeEventListener('keyup', this.handleKeyUp);
    this.form.removeEventListener('focusin', this.handleFocusIn);
    this.form.removeEventListener('focusout', this.handleFocusOut);
    this.form.removeEventListener('paste', this.handlePaste);
    this.form.removeEventListener('cut', this.handleCut);
    this.form.removeEventListener('copy', this.handleCopy);
  }

  private handleMouseMove = (event: MouseEvent): void => {
    if (!this.isTracking) return;
    
    const now = Date.now();
    // Only count significant mouse movements (not micro-movements)
    if (now - this.lastMouseMove > 100) {
      this.mouseMovements++;
      this.hasMouseMovement = true;
      this.lastMouseMove = now;
    }
  };

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.isTracking) return;
    
    // Don't count modifier keys, tab, etc.
    if (!['Control', 'Alt', 'Shift', 'Meta', 'Tab', 'Escape'].includes(event.key)) {
      this.keystrokes++;
      this.hasKeyboardInput = true;
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    // Could track typing patterns here if needed
  };

  private handleFocusIn = (event: FocusEvent): void => {
    if (!this.isTracking) return;
    
    const target = event.target as HTMLElement;
    if (this.isFormField(target)) {
      this.focusChanges++;
      
      const fieldName = (target as HTMLInputElement).name || target.id || 'unnamed';
      if (!this.fieldOrder.includes(fieldName)) {
        this.fieldOrder.push(fieldName);
      }
    }
  };

  private handleFocusOut = (event: FocusEvent): void => {
    // Could track field completion times here
  };

  private handlePaste = (event: ClipboardEvent): void => {
    if (!this.isTracking) return;
    this.copyPasteEvents++;
  };

  private handleCut = (event: ClipboardEvent): void => {
    if (!this.isTracking) return;
    this.copyPasteEvents++;
  };

  private handleCopy = (event: ClipboardEvent): void => {
    if (!this.isTracking) return;
    this.copyPasteEvents++;
  };

  private isFormField(element: HTMLElement): boolean {
    return ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName) &&
           element.getAttribute('type') !== 'hidden';
  }

  // Static method to detect suspicious behavior patterns
  static analyzeBehavior(data: BehaviorData): { score: number; reasons: string[] } {
    const reasons: string[] = [];
    let score = 0;

    // No mouse movement is highly suspicious
    if (!data.hasMouseMovement) {
      score += 40;
      reasons.push('No mouse movement detected');
    }

    // No keyboard input (only paste/autofill) is suspicious
    if (!data.hasKeyboardInput && data.keystrokes === 0) {
      score += 30;
      reasons.push('No keyboard input detected');
    }

    // Too many rapid keystrokes (copy-paste behavior)
    if (data.copyPasteEvents > data.keystrokes) {
      score += 25;
      reasons.push('Excessive copy-paste activity');
    }

    // Unnatural field order (bots often fill forms programmatically)
    if (data.fieldOrder.length > 2) {
      const expectedOrder = ['name', 'email', 'phone', 'message'];
      const actualOrder = data.fieldOrder.map(f => f.toLowerCase());
      
      if (!this.isNaturalFieldOrder(actualOrder, expectedOrder)) {
        score += 20;
        reasons.push('Unnatural field completion order');
      }
    }

    // Very few focus changes relative to fields
    if (data.focusChanges < data.fieldOrder.length) {
      score += 15;
      reasons.push('Insufficient field focus events');
    }

    return { score, reasons };
  }

  private static isNaturalFieldOrder(actual: string[], expected: string[]): boolean {
    // Allow some flexibility in field order, but check for completely unnatural patterns
    // This is a simplified check - could be made more sophisticated
    const commonFields = actual.filter(field => 
      expected.some(exp => field.includes(exp) || exp.includes(field))
    );
    
    return commonFields.length > 0;
  }
}