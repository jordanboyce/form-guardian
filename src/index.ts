import { FormGuardian, globalInstance} from './guardian';
export { HoneypotGenerator } from './honeypot';
export { BehaviorTracker } from './behavior';
export { TimingTracker } from './timing';
export { FingerprintTracker } from './fingerprint';
export * from './types';

// Default export for easier importing
export default FormGuardian;