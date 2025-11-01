import { FingerprintData } from './types';

export class FingerprintTracker {
  static generate(): FingerprintData {
    return {
      userAgent: navigator.userAgent,
      screenResolution: `${screen.width}x${screen.height}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      language: navigator.language,
      cookiesEnabled: navigator.cookieEnabled,
      webdriver: this.detectWebDriver(),
      headless: this.detectHeadless()
    };
  }

  private static detectWebDriver(): boolean {
    // Check for webdriver properties that automation tools expose
    return !!(
      (window as any).webdriver ||
      (navigator as any).webdriver ||
      (window as any).__webdriver_script_fn ||
      (window as any).__selenium_unwrapped ||
      (window as any).__webdriver_unwrapped ||
      (window as any).__driver_evaluate ||
      (window as any).__webdriver_evaluate ||
      (window as any).__selenium_evaluate ||
      (window as any).__fxdriver_evaluate ||
      (window as any).__driver_unwrapped ||
      (window as any).__fxdriver_unwrapped ||
      (window as any)._phantom ||
      (window as any).callPhantom ||
      (window as any)._selenium ||
      (window as any).callSelenium ||
      (document as any).$cdc_asdjflasutopfhvcZLmcfl_ ||
      (document as any).$chrome_asyncScriptInfo ||
      (window as any).domAutomation ||
      (window as any).domAutomationController
    );
  }

  private static detectHeadless(): boolean {
    // Multiple checks for headless browsers
    const checks = [
      // Chrome headless specific
      () => /HeadlessChrome/.test(navigator.userAgent),
      
      // General headless indicators
      () => navigator.webdriver === true,
      
      // Missing window properties that should exist in real browsers
      () => !(window as any).chrome && /Chrome/.test(navigator.userAgent),
      
      // Check for missing plugins (headless browsers often have none)
      () => navigator.plugins.length === 0,
      
      // Check for suspicious window properties
      () => !window.outerHeight || !window.outerWidth,
      
      // Check for missing languages
      () => navigator.languages.length === 0,
      
      // PhantomJS detection
      () => /PhantomJS/.test(navigator.userAgent),
      
      // Check for automation-specific properties
      () => (window as any).callPhantom !== undefined,
      () => (window as any)._phantom !== undefined,
      
      // Selenium detection
      () => (document as any).documentElement.getAttribute('selenium') !== null,
      () => (document as any).documentElement.getAttribute('webdriver') !== null,
      () => (document as any).documentElement.getAttribute('driver') !== null
    ];

    return checks.some(check => {
      try {
        return check();
      } catch {
        return false;
      }
    });
  }

  // Analyze fingerprint for suspicious patterns
  static analyzeFingerprint(data: FingerprintData): { score: number; reasons: string[] } {
    const reasons: string[] = [];
    let score = 0;

    // Webdriver detection
    if (data.webdriver) {
      score += 60;
      reasons.push('WebDriver automation detected');
    }

    // Headless browser detection
    if (data.headless) {
      score += 50;
      reasons.push('Headless browser detected');
    }

    // Suspicious user agent patterns
    if (this.isSuspiciousUserAgent(data.userAgent)) {
      score += 30;
      reasons.push('Suspicious user agent pattern');
    }

    // Missing or suspicious screen resolution
    if (!data.screenResolution || data.screenResolution === '0x0') {
      score += 25;
      reasons.push('Invalid screen resolution');
    }

    // Cookies disabled (unusual for real users)
    if (!data.cookiesEnabled) {
      score += 15;
      reasons.push('Cookies disabled');
    }

    // Suspicious timezone/language combinations
    if (this.isSuspiciousLocale(data.timezone, data.language)) {
      score += 10;
      reasons.push('Suspicious timezone/language combination');
    }

    return { score, reasons };
  }

  private static isSuspiciousUserAgent(userAgent: string): boolean {
    const suspiciousPatterns = [
      /HeadlessChrome/,
      /PhantomJS/,
      /SlimerJS/,
      /HtmlUnit/,
      /Ghost/,
      /curl/,
      /wget/,
      /python/,
      /scrapy/,
      /bot/i,
      /spider/i,
      /crawl/i,
      // Empty or very short user agents
      /^.{0,10}$/,
      // Missing version info
      /Chrome\/$/,
      /Firefox\/$/,
      /Safari\/$/
    ];

    return suspiciousPatterns.some(pattern => pattern.test(userAgent));
  }

  private static isSuspiciousLocale(timezone: string, language: string): boolean {
    // Check for mismatched timezone/language combinations
    // This is a basic check - could be expanded with more sophisticated geo-language mapping
    
    if (!timezone || !language) {
      return true;
    }

    // Common mismatches that might indicate automation
    const suspiciousCombinations = [
      // English language with non-English-speaking country timezones (could be legitimate but worth flagging)
      { lang: /^en/, tz: /Asia\/Shanghai|Asia\/Tokyo|Europe\/Moscow/ },
      // Very generic timezones that automation tools might default to
      { lang: /./, tz: /^UTC$|^GMT$/ }
    ];

    return suspiciousCombinations.some(combo => 
      combo.lang.test(language) && combo.tz.test(timezone)
    );
  }

  // Generate a hash of the fingerprint for tracking repeat visitors
  static generateHash(data: FingerprintData): string {
    const fingerprint = JSON.stringify({
      ua: data.userAgent,
      screen: data.screenResolution,
      tz: data.timezone,
      lang: data.language,
      cookies: data.cookiesEnabled
    });

    // Simple hash function - could use crypto.subtle.digest in production
    let hash = 0;
    for (let i = 0; i < fingerprint.length; i++) {
      const char = fingerprint.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return Math.abs(hash).toString(36);
  }
}