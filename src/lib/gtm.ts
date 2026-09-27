export type DataLayerEvent = {
  event?: string;
  [key: string]: unknown;
};

type DataLayerWindow = Window & {
  dataLayer?: DataLayerEvent[];
};

/** Queues an event until GTM is ready and safely no-ops during SSR. */
export function pushEvent(event: DataLayerEvent): void {
  if (typeof window === "undefined") return;

  const browserWindow = window as DataLayerWindow;
  if (!Array.isArray(browserWindow.dataLayer)) browserWindow.dataLayer = [];
  browserWindow.dataLayer.push(event);
}
