import type { OfficeBridge } from '~shared/contract';

declare global {
  interface Window {
    office: OfficeBridge;
  }
}
