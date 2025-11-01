export class HoneypotGenerator {
  private static readonly FIELD_TEMPLATES = {
    email: [
      { name: 'email_confirmation', type: 'email', label: 'Confirm Email' },
      { name: 'backup_email', type: 'email', label: 'Secondary Email' },
      { name: 'contact_email', type: 'email', label: 'Contact Email' }
    ],
    phone: [
      { name: 'phone_backup', type: 'tel', label: 'Backup Phone' },
      { name: 'mobile_number', type: 'tel', label: 'Mobile' },
      { name: 'contact_phone', type: 'tel', label: 'Contact Phone' }
    ],
    text: [
      { name: 'website_url', type: 'url', label: 'Website' },
      { name: 'company_site', type: 'url', label: 'Company Website' },
      { name: 'homepage', type: 'url', label: 'Homepage' }
    ],
    generic: [
      { name: 'verification_code', type: 'text', label: 'Verification' },
      { name: 'user_id', type: 'hidden', label: '' },
      { name: 'session_token', type: 'hidden', label: '' }
    ]
  };

  static generateForForm(form: HTMLFormElement, count: number = 2): HTMLElement[] {
    const existingFields = this.analyzeFormFields(form);
    const honeypots: HTMLElement[] = [];
    let generated = 0;

    // Generate context-aware honeypots first
    for (const fieldType of existingFields) {
      if (generated >= count) break;
      
      const templates = this.FIELD_TEMPLATES[fieldType as keyof typeof this.FIELD_TEMPLATES];
      if (templates) {
        const template = templates[Math.floor(Math.random() * templates.length)];
        honeypots.push(this.createHoneypotField(template));
        generated++;
      }
    }

    // Fill remaining slots with generic honeypots
    while (generated < count) {
      const template = this.FIELD_TEMPLATES.generic[Math.floor(Math.random() * this.FIELD_TEMPLATES.generic.length)];
      honeypots.push(this.createHoneypotField(template));
      generated++;
    }

    return honeypots;
  }

  private static analyzeFormFields(form: HTMLFormElement): string[] {
    const inputs = form.querySelectorAll('input, textarea, select');
    const fieldTypes = new Set<string>();

    inputs.forEach(input => {
      const element = input as HTMLInputElement;
      const type = element.type?.toLowerCase() || 'text';
      const name = element.name?.toLowerCase() || '';

      if (type === 'email' || name.includes('email')) {
        fieldTypes.add('email');
      } else if (type === 'tel' || name.includes('phone')) {
        fieldTypes.add('phone');
      } else if (type === 'text' || type === 'textarea') {
        fieldTypes.add('text');
      }
    });

    return Array.from(fieldTypes);
  }

  private static createHoneypotField(template: { name: string; type: string; label: string }): HTMLElement {
    const container = document.createElement('div');
    container.className = 'form-field-wrapper'; // Looks like normal form styling
    container.style.cssText = `
      position: absolute !important;
      left: -9999px !important;
      top: -9999px !important;
      width: 1px !important;
      height: 1px !important;
      opacity: 0 !important;
      overflow: hidden !important;
      clip: rect(0, 0, 0, 0) !important;
      pointer-events: none !important;
    `;
    container.setAttribute('aria-hidden', 'true');
    container.setAttribute('tabindex', '-1');

    if (template.label) {
      const label = document.createElement('label');
      label.textContent = template.label;
      label.setAttribute('for', template.name);
      container.appendChild(label);
    }

    const input = document.createElement('input');
    input.type = template.type;
    input.name = template.name;
    input.id = template.name;
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('tabindex', '-1');
    input.value = ''; // Start empty

    container.appendChild(input);

    return container;
  }

  static isHoneypotField(fieldName: string): boolean {
    const allTemplates = Object.values(this.FIELD_TEMPLATES).flat();
    return allTemplates.some(template => template.name === fieldName);
  }
}