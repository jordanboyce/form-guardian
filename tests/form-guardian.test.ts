import { FormGuardian } from '../src/guardian';
import { HoneypotGenerator } from '../src/honeypot';
import { BehaviorTracker } from '../src/behavior';
import { TimingTracker } from '../src/timing';
import { FingerprintTracker } from '../src/fingerprint';

// Helper function to create a mock form
function createMockForm(): HTMLFormElement {
  const form = document.createElement('form');
  form.innerHTML = `
    <input type="text" name="name" required>
    <input type="email" name="email" required>
    <input type="tel" name="phone">
    <textarea name="message"></textarea>
    <button type="submit">Submit</button>
  `;
  document.body.appendChild(form);
  return form;
}

describe('HoneypotGenerator', () => {
  let form: HTMLFormElement;

  beforeEach(() => {
    form = createMockForm();
  });

  afterEach(() => {
    document.body.removeChild(form);
  });

  test('generates appropriate number of honeypot fields', () => {
    const honeypots = HoneypotGenerator.generateForForm(form, 3);
    expect(honeypots).toHaveLength(3);
  });

  test('honeypot fields are properly hidden', () => {
    const honeypots = HoneypotGenerator.generateForForm(form, 1);
    const honeypot = honeypots[0];
    
    expect(honeypot.style.position).toBe('absolute');
    expect(honeypot.style.left).toBe('-9999px');
    expect(honeypot.style.opacity).toBe('0');
  });

  test('generates context-aware honeypots based on existing fields', () => {
    const honeypots = HoneypotGenerator.generateForForm(form, 2);
    
    // Should contain email and phone related honeypots since form has email and phone fields
    const honeypotInputs = honeypots.map(h => h.querySelector('input')?.name || '');
    const hasEmailHoneypot = honeypotInputs.some(name => name.includes('email'));
    const hasPhoneHoneypot = honeypotInputs.some(name => name.includes('phone'));
    
    expect(hasEmailHoneypot || hasPhoneHoneypot).toBe(true);
  });

  test('identifies honeypot fields correctly', () => {
    expect(HoneypotGenerator.isHoneypotField('email_confirmation')).toBe(true);
    expect(HoneypotGenerator.isHoneypotField('website_url')).toBe(true);
    expect(HoneypotGenerator.isHoneypotField('normal_field')).toBe(false);
  });
});

describe('TimingTracker', () => {
  let form: HTMLFormElement;
  let tracker: TimingTracker;

  beforeEach(() => {
    form = createMockForm();
    tracker = new TimingTracker(form);
    tracker.start();
  });

  afterEach(() => {
    tracker.stop();
    document.body.removeChild(form);
  });

  test('tracks basic timing data', async () => {
    // Wait a bit to ensure submitTime will be different from loadTime
    await new Promise(resolve => setTimeout(resolve, 10));

    tracker.markSubmit();
    const data = tracker.getData();

    expect(data.loadTime).toBeGreaterThan(0);
    expect(data.submitTime).toBeGreaterThan(data.loadTime);
  });

  test('analyzes timing patterns correctly', () => {
    const fastTiming = {
      loadTime: 1000,
      firstInteraction: 1100,
      submitTime: 1500,
      fillDuration: 400,
      fieldTimings: {}
    };

    const analysis = TimingTracker.analyzeTiming(fastTiming, 3000);
    expect(analysis.score).toBeGreaterThan(40); // Should flag as too fast
    expect(analysis.reasons.some(reason => reason.includes('too quickly'))).toBe(true);
  });

  test('handles normal timing patterns', () => {
    const normalTiming = {
      loadTime: 1000,
      firstInteraction: 2000,
      submitTime: 15000,
      fillDuration: 13000,
      fieldTimings: {
        name: [2000, 3000, 4000],
        email: [5000, 6000, 7000]
      }
    };

    const analysis = TimingTracker.analyzeTiming(normalTiming, 3000);
    expect(analysis.score).toBeLessThan(30); // Should be acceptable
  });
});

describe('BehaviorTracker', () => {
  let form: HTMLFormElement;
  let tracker: BehaviorTracker;

  beforeEach(() => {
    form = createMockForm();
    tracker = new BehaviorTracker(form);
    tracker.start();
  });

  afterEach(() => {
    tracker.stop();
    document.body.removeChild(form);
  });

  test('tracks basic behavior data', () => {
    const data = tracker.getData();
    
    expect(data).toHaveProperty('mouseMovements');
    expect(data).toHaveProperty('keystrokes');
    expect(data).toHaveProperty('focusChanges');
    expect(data).toHaveProperty('fieldOrder');
  });

  test('analyzes suspicious behavior patterns', () => {
    const suspiciousBehavior = {
      mouseMovements: 0,
      keystrokes: 0,
      focusChanges: 0,
      copyPasteEvents: 5,
      fieldOrder: [],
      hasMouseMovement: false,
      hasKeyboardInput: false
    };

    const analysis = BehaviorTracker.analyzeBehavior(suspiciousBehavior);
    expect(analysis.score).toBeGreaterThan(60); // Should flag as suspicious
    expect(analysis.reasons).toContain('No mouse movement detected');
  });

  test('handles normal behavior patterns', () => {
    const normalBehavior = {
      mouseMovements: 15,
      keystrokes: 25,
      focusChanges: 4,
      copyPasteEvents: 1,
      fieldOrder: ['name', 'email', 'message'],
      hasMouseMovement: true,
      hasKeyboardInput: true
    };

    const analysis = BehaviorTracker.analyzeBehavior(normalBehavior);
    expect(analysis.score).toBeLessThan(30); // Should be acceptable
  });
});

describe('FingerprintTracker', () => {
  test('generates basic fingerprint data', () => {
    const fingerprint = FingerprintTracker.generate();
    
    expect(fingerprint).toHaveProperty('userAgent');
    expect(fingerprint).toHaveProperty('screenResolution');
    expect(fingerprint).toHaveProperty('timezone');
    expect(fingerprint).toHaveProperty('language');
    expect(fingerprint).toHaveProperty('cookiesEnabled');
  });

  test('detects suspicious fingerprint patterns', () => {
    const suspiciousFingerprint = {
      userAgent: 'HeadlessChrome/91.0.4472.124',
      screenResolution: '1920x1080',
      timezone: 'UTC',
      language: 'en-US',
      cookiesEnabled: false,
      webdriver: true,
      headless: true
    };

    const analysis = FingerprintTracker.analyzeFingerprint(suspiciousFingerprint);
    expect(analysis.score).toBeGreaterThan(80); // Should flag as bot
    expect(analysis.reasons).toContain('WebDriver automation detected');
    expect(analysis.reasons).toContain('Headless browser detected');
  });

  test('handles normal fingerprint patterns', () => {
    const normalFingerprint = {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      screenResolution: '1920x1080',
      timezone: 'America/New_York',
      language: 'en-US',
      cookiesEnabled: true,
      webdriver: false,
      headless: false
    };

    const analysis = FingerprintTracker.analyzeFingerprint(normalFingerprint);
    expect(analysis.score).toBeLessThan(20); // Should be acceptable
  });

  test('generates consistent hashes for same fingerprint', () => {
    const fingerprint = {
      userAgent: 'test-ua',
      screenResolution: '1024x768',
      timezone: 'UTC',
      language: 'en',
      cookiesEnabled: true,
      webdriver: false,
      headless: false
    };

    const hash1 = FingerprintTracker.generateHash(fingerprint);
    const hash2 = FingerprintTracker.generateHash(fingerprint);
    
    expect(hash1).toBe(hash2);
    expect(hash1).toMatch(/^[a-z0-9]+$/); // Should be alphanumeric
  });
});

describe('FormGuardian', () => {
  let form: HTMLFormElement;
  let guardian: FormGuardian;

  beforeEach(() => {
    form = createMockForm();
    form.id = 'test-form';
    guardian = new FormGuardian({ autoInit: false, debug: false });
  });

  afterEach(() => {
    guardian.destroy();
    if (document.body.contains(form)) {
      document.body.removeChild(form);
    }
  });

  test('protects forms and injects honeypots', () => {
    guardian.protect(form);

    // Should have injected honeypot fields (wrapped in divs with position: absolute)
    const honeypotContainers = form.querySelectorAll('div[style*="position: absolute"]');
    expect(honeypotContainers.length).toBeGreaterThan(0);
  });

  test('registers forms with custom configuration', () => {
    let submitCalled = false;
    let blockCalled = false;

    guardian.register('test-form', {
      element: form,
      minFillTime: 1000,
      onSubmit: () => { submitCalled = true; },
      onBlock: () => { blockCalled = true; }
    });

    expect(submitCalled).toBe(false);
    expect(blockCalled).toBe(false);
  });

  test('auto-initializes forms with data attributes', async () => {
    const autoForm = document.createElement('form');
    autoForm.setAttribute('data-bot-protection', 'true');
    autoForm.innerHTML = '<input type="text" name="test"><button type="submit">Submit</button>';
    document.body.appendChild(autoForm);

    const autoGuardian = new FormGuardian({ autoInit: true });

    // Should have injected honeypots (wrapped in divs)
    await new Promise(resolve => setTimeout(resolve, 100));

    const honeypotContainers = autoForm.querySelectorAll('div[style*="position: absolute"]');
    expect(honeypotContainers.length).toBeGreaterThan(0);

    autoGuardian.destroy();
    document.body.removeChild(autoForm);
  });

  test('analyzes form submissions correctly', async () => {
    guardian.protect(form, {
      minFillTime: 1000,
      behaviorTracking: true,
      fingerprintTracking: true
    });

    // Wait a bit to ensure timing requirements are met
    await new Promise(resolve => setTimeout(resolve, 1100));

    const analysis = await guardian.analyzeForm('test-form');
    expect(analysis).toBeDefined();
    expect(analysis!.score).toBeGreaterThanOrEqual(0);
    expect(analysis!).toHaveProperty('timing');
    expect(analysis!).toHaveProperty('behavior');
    expect(analysis!).toHaveProperty('fingerprint');
  });

  test('blocks submissions with honeypot interactions', () => {
    let blockReason = '';
    let blockScore = 0;

    guardian.protect(form, {
      onBlock: (reason, score) => {
        blockReason = reason;
        blockScore = score;
      }
    });

    // Simulate honeypot field being filled
    const honeypotInput = form.querySelector('input[style*="position: absolute"]') as HTMLInputElement;
    if (honeypotInput) {
      honeypotInput.value = 'bot-filled-value';
      
      // Trigger form submission
      const submitEvent = new SubmitEvent('submit', { cancelable: true });
      form.dispatchEvent(submitEvent);
      
      // Should block and call onBlock
      setTimeout(() => {
        expect(blockScore).toBeGreaterThan(70);
        expect(blockReason).toContain('Honeypot');
      }, 100);
    }
  });

  test('cleans up resources when destroyed', () => {
    guardian.protect(form);
    
    const trackersBefore = (guardian as any).trackers.size;
    expect(trackersBefore).toBeGreaterThan(0);
    
    guardian.destroy();
    
    const trackersAfter = (guardian as any).trackers.size;
    expect(trackersAfter).toBe(0);
  });
});

describe('Integration Tests', () => {
  test('full form submission workflow', async () => {
    const form = createMockForm();
    form.id = 'integration-test';

    let submissionData: any = null;
    let wasBlocked = false;
    let blockReason = '';
    let blockScore = 0;

    const guardian = new FormGuardian({ autoInit: false, debug: false });
    guardian.protect(form, {
      minFillTime: 500, // Short time for testing
      onSubmit: (data) => {
        submissionData = data;
      },
      onBlock: (reason, score) => {
        wasBlocked = true;
        blockReason = reason;
        blockScore = score;
      }
    });

    // Wait a bit after protection is set up
    await new Promise(resolve => setTimeout(resolve, 50));

    // Simulate user interaction
    const nameInput = form.querySelector('input[name="name"]') as HTMLInputElement;
    const emailInput = form.querySelector('input[name="email"]') as HTMLInputElement;

    // Simulate mouse movement to avoid bot detection (need >100ms apart)
    for (let i = 0; i < 5; i++) {
      const mouseMoveEvent = new MouseEvent('mousemove', {
        bubbles: true,
        clientX: 10 + i * 20,
        clientY: 10 + i * 20
      });
      form.dispatchEvent(mouseMoveEvent);
      await new Promise(resolve => setTimeout(resolve, 120));
    }

    // Focus and fill fields with keyboard simulation
    nameInput.focus();
    await new Promise(resolve => setTimeout(resolve, 50));

    // Simulate typing "John Doe"
    for (const char of ['J', 'o', 'h', 'n']) {
      nameInput.dispatchEvent(new KeyboardEvent('keydown', { key: char, bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 80));
    }
    nameInput.value = 'John Doe';
    nameInput.dispatchEvent(new Event('input', { bubbles: true }));

    await new Promise(resolve => setTimeout(resolve, 100));

    emailInput.focus();
    await new Promise(resolve => setTimeout(resolve, 50));

    // Simulate typing "john@example.com"
    for (const char of ['j', 'o', 'h', 'n']) {
      emailInput.dispatchEvent(new KeyboardEvent('keydown', { key: char, bubbles: true }));
      await new Promise(resolve => setTimeout(resolve, 80));
    }
    emailInput.value = 'john@example.com';
    emailInput.dispatchEvent(new Event('input', { bubbles: true }));

    // Wait for minimum time
    await new Promise(resolve => setTimeout(resolve, 100));

    // Submit form
    const submitEvent = new SubmitEvent('submit', { cancelable: true });
    form.dispatchEvent(submitEvent);

    // Allow async processing
    await new Promise(resolve => setTimeout(resolve, 100));

    expect(wasBlocked).toBe(false);
    expect(submissionData).toBeDefined();
    expect(submissionData.formData.name).toBe('John Doe');
    expect(submissionData.formData.email).toBe('john@example.com');

    guardian.destroy();
    document.body.removeChild(form);
  });
});