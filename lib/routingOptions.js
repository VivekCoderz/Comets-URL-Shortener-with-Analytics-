// Choices for smart routing rules (lib/routing.js). No server-only code here,
// so the browser editor (components/RoutingEditor.jsx) can import it too.
export const RULE_TYPES = ["device", "os", "country"];
export const DEVICE_VALUES = ["mobile", "tablet", "desktop"];
export const OS_VALUES = ["iOS", "Android", "Windows", "macOS", "Linux"];
export const VARIANT_LABELS = ["A", "B", "C", "D"];
export const MAX_RULES = 10;
